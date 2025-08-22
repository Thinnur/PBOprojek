import request from 'supertest';
import { app } from '../app';
import { connectTestDB, disconnectTestDB, clearTestDB } from '../database/testConnection';
import { User } from '../models/User';
import { TwoFactorAuth } from '../models/TwoFactorAuth';
import { BackupCode } from '../models/BackupCode';
import { authenticator } from 'otplib';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

describe('Two-Factor Authentication', () => {
  let testUser: any;
  let authToken: string;
  let twoFactorSecret: string;

  beforeAll(async () => {
    await connectTestDB();
  });

  afterAll(async () => {
    await disconnectTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
    
    // Create test user
    const hashedPassword = await bcrypt.hash('TestPassword123!', 12);
    testUser = await User.create({
      email: 'test@example.com',
      password: hashedPassword,
      firstName: 'Test',
      lastName: 'User',
      role: 'user'
    });

    // Generate auth token
    authToken = jwt.sign(
      { id: testUser._id, email: testUser.email, role: testUser.role },
      process.env.JWT_SECRET || 'test-secret',
      { expiresIn: '1h' }
    );
  });

  describe('POST /api/2fa/enable', () => {
    it('should enable 2FA for user', async () => {
      const response = await request(app)
        .post('/api/2fa/enable')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ method: 'totp' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('2FA enabled successfully');
      expect(response.body.data).toHaveProperty('secret');
      expect(response.body.data).toHaveProperty('qrCode');
      expect(response.body.data).toHaveProperty('backupCodes');
      expect(response.body.data.method).toBe('totp');
      expect(response.body.data.enabled).toBe(false);

      // Store secret for later tests
      twoFactorSecret = response.body.data.secret;
    });

    it('should return error if user not authenticated', async () => {
      const response = await request(app)
        .post('/api/2fa/enable')
        .send({ method: 'totp' });

      expect(response.status).toBe(401);
    });

    it('should return error if 2FA already enabled', async () => {
      // First enable 2FA
      await request(app)
        .post('/api/2fa/enable')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ method: 'totp' });

      // Try to enable again
      const response = await request(app)
        .post('/api/2fa/enable')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ method: 'totp' });

      expect(response.status).toBe(400);
      expect(response.body.message).toContain('2FA is already enabled');
    });
  });

  describe('POST /api/2fa/verify', () => {
    beforeEach(async () => {
      // Enable 2FA first
      const enableResponse = await request(app)
        .post('/api/2fa/enable')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ method: 'totp' });
      
      twoFactorSecret = enableResponse.body.data.secret;
    });

    it('should verify 2FA setup and enable it', async () => {
      const token = authenticator.generate(twoFactorSecret);

      const response = await request(app)
        .post('/api/2fa/verify')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ token, method: 'totp' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('2FA verification successful');

      // Check if 2FA is now enabled
      const twoFactor = await TwoFactorAuth.findOne({ userId: testUser._id });
      expect(twoFactor?.enabled).toBe(true);
    });

    it('should return error for invalid token', async () => {
      const response = await request(app)
        .post('/api/2fa/verify')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ token: '123456', method: 'totp' });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('2FA verification failed');
    });

    it('should return error for invalid method', async () => {
      const token = authenticator.generate(twoFactorSecret);

      const response = await request(app)
        .post('/api/2fa/verify')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ token, method: 'invalid' });

      expect(response.status).toBe(400);
    });
  });

  describe('POST /api/2fa/disable', () => {
    beforeEach(async () => {
      // Enable and verify 2FA first
      const enableResponse = await request(app)
        .post('/api/2fa/enable')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ method: 'totp' });
      
      twoFactorSecret = enableResponse.body.data.secret;
      
      const token = authenticator.generate(twoFactorSecret);
      await request(app)
        .post('/api/2fa/verify')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ token, method: 'totp' });
    });

    it('should disable 2FA for user', async () => {
      const token = authenticator.generate(twoFactorSecret);

      const response = await request(app)
        .post('/api/2fa/disable')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ 
          password: 'TestPassword123!',
          two_factor_token: token 
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('2FA disabled successfully');

      // Check if 2FA is now disabled
      const twoFactor = await TwoFactorAuth.findOne({ userId: testUser._id });
      expect(twoFactor?.enabled).toBe(false);
    });

    it('should return error for invalid password', async () => {
      const token = authenticator.generate(twoFactorSecret);

      const response = await request(app)
        .post('/api/2fa/disable')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ 
          password: 'WrongPassword123!',
          two_factor_token: token 
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toContain('Invalid password');
    });

    it('should return error for invalid 2FA token', async () => {
      const response = await request(app)
        .post('/api/2fa/disable')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ 
          password: 'TestPassword123!',
          two_factor_token: '123456' 
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toContain('Invalid 2FA token');
    });
  });

  describe('POST /api/2fa/verify-login', () => {
    beforeEach(async () => {
      // Enable and verify 2FA first
      const enableResponse = await request(app)
        .post('/api/2fa/enable')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ method: 'totp' });
      
      twoFactorSecret = enableResponse.body.data.secret;
      
      const token = authenticator.generate(twoFactorSecret);
      await request(app)
        .post('/api/2fa/verify')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ token, method: 'totp' });
    });

    it('should verify 2FA for login', async () => {
      const token = authenticator.generate(twoFactorSecret);

      const response = await request(app)
        .post('/api/2fa/verify-login')
        .send({ 
          email: 'test@example.com',
          two_factor_token: token 
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('2FA login verification successful');
    });

    it('should return error for invalid token', async () => {
      const response = await request(app)
        .post('/api/2fa/verify-login')
        .send({ 
          email: 'test@example.com',
          two_factor_token: '123456' 
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('2FA login verification failed');
    });

    it('should return error for non-existent user', async () => {
      const token = authenticator.generate(twoFactorSecret);

      const response = await request(app)
        .post('/api/2fa/verify-login')
        .send({ 
          email: 'nonexistent@example.com',
          two_factor_token: token 
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toContain('User not found');
    });
  });

  describe('GET /api/2fa/backup-codes', () => {
    beforeEach(async () => {
      // Enable and verify 2FA first
      const enableResponse = await request(app)
        .post('/api/2fa/enable')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ method: 'totp' });
      
      twoFactorSecret = enableResponse.body.data.secret;
      
      const token = authenticator.generate(twoFactorSecret);
      await request(app)
        .post('/api/2fa/verify')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ token, method: 'totp' });
    });

    it('should get backup codes for user', async () => {
      const response = await request(app)
        .get('/api/2fa/backup-codes')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Backup codes retrieved successfully');
      expect(response.body.data).toHaveProperty('backupCodes');
      expect(Array.isArray(response.body.data.backupCodes)).toBe(true);
    });

    it('should return error if user not authenticated', async () => {
      const response = await request(app)
        .get('/api/2fa/backup-codes');

      expect(response.status).toBe(401);
    });
  });

  describe('POST /api/2fa/regenerate-backup-codes', () => {
    beforeEach(async () => {
      // Enable and verify 2FA first
      const enableResponse = await request(app)
        .post('/api/2fa/enable')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ method: 'totp' });
      
      twoFactorSecret = enableResponse.body.data.secret;
      
      const token = authenticator.generate(twoFactorSecret);
      await request(app)
        .post('/api/2fa/verify')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ token, method: 'totp' });
    });

    it('should regenerate backup codes', async () => {
      const token = authenticator.generate(twoFactorSecret);

      const response = await request(app)
        .post('/api/2fa/regenerate-backup-codes')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ 
          password: 'TestPassword123!',
          two_factor_token: token 
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Backup codes regenerated successfully');
      expect(response.body.data).toHaveProperty('backupCodes');
      expect(Array.isArray(response.body.data.backupCodes)).toBe(true);
    });

    it('should return error for invalid password', async () => {
      const token = authenticator.generate(twoFactorSecret);

      const response = await request(app)
        .post('/api/2fa/regenerate-backup-codes')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ 
          password: 'WrongPassword123!',
          two_factor_token: token 
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toContain('Invalid password');
    });
  });

  describe('POST /api/2fa/verify-backup-code', () => {
    let backupCodes: string[];

    beforeEach(async () => {
      // Enable and verify 2FA first
      const enableResponse = await request(app)
        .post('/api/2fa/enable')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ method: 'totp' });
      
      twoFactorSecret = enableResponse.body.data.secret;
      backupCodes = enableResponse.body.data.backupCodes;
      
      const token = authenticator.generate(twoFactorSecret);
      await request(app)
        .post('/api/2fa/verify')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ token, method: 'totp' });
    });

    it('should verify backup code for login', async () => {
      const response = await request(app)
        .post('/api/2fa/verify-backup-code')
        .send({ 
          email: 'test@example.com',
          backup_code: backupCodes[0] 
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Backup code verification successful');
    });

    it('should return error for invalid backup code', async () => {
      const response = await request(app)
        .post('/api/2fa/verify-backup-code')
        .send({ 
          email: 'test@example.com',
          backup_code: 'INVALID123' 
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('Backup code verification failed');
    });

    it('should mark backup code as used after verification', async () => {
      const backupCode = backupCodes[0];

      await request(app)
        .post('/api/2fa/verify-backup-code')
        .send({ 
          email: 'test@example.com',
          backup_code: backupCode 
        });

      // Try to use the same backup code again
      const response = await request(app)
        .post('/api/2fa/verify-backup-code')
        .send({ 
          email: 'test@example.com',
          backup_code: backupCode 
        });

      expect(response.status).toBe(400);
      expect(response.body.message).toBe('Backup code verification failed');
    });
  });

  describe('GET /api/2fa/status', () => {
    it('should get 2FA status for user', async () => {
      const response = await request(app)
        .get('/api/2fa/status')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('2FA status retrieved successfully');
      expect(response.body.data).toHaveProperty('enabled');
      expect(response.body.data).toHaveProperty('method');
      expect(response.body.data).toHaveProperty('backupCodesCount');
    });

    it('should return error if user not authenticated', async () => {
      const response = await request(app)
        .get('/api/2fa/status');

      expect(response.status).toBe(401);
    });
  });

  describe('GET /api/2fa/health', () => {
    it('should return health check', async () => {
      const response = await request(app)
        .get('/api/2fa/health');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('2FA service is healthy');
      expect(response.body.data).toHaveProperty('status', 'healthy');
      expect(response.body.data).toHaveProperty('service', '2fa-service');
      expect(response.body.data).toHaveProperty('methods');
      expect(Array.isArray(response.body.data.methods)).toBe(true);
    });
  });

  describe('Rate limiting', () => {
    it('should limit 2FA attempts', async () => {
      // Make multiple requests to trigger rate limiting
      const requests = Array(6).fill(null).map(() =>
        request(app)
          .post('/api/2fa/enable')
          .set('Authorization', `Bearer ${authToken}`)
          .send({ method: 'totp' })
      );

      const responses = await Promise.all(requests);
      const lastResponse = responses[responses.length - 1];

      expect(lastResponse.status).toBe(429);
      expect(lastResponse.body.message).toContain('Too many 2FA attempts');
    });
  });
});