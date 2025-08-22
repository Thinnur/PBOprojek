import { authenticator } from 'otplib';
import { randomBytes, randomInt } from 'crypto';
import bcrypt from 'bcryptjs';
import { User } from '@/models/User';
import { TwoFactorAuth } from '@/models/TwoFactorAuth';
import { BackupCode } from '@/models/BackupCode';
import { logger } from '@/utils/logger';
import { ValidationError, DatabaseError } from '@/middleware/errorHandler';
import { emailService } from './emailService';
import { smsService } from './smsService';
import { redisClient } from '@/database/redis';

export interface TwoFactorResult {
  secret?: string;
  qrCode?: string;
  backupCodes?: string[];
  method: string;
  enabled: boolean;
}

export interface TwoFAStatus {
  enabled: boolean;
  method: string;
  backupCodesCount: number;
  lastUsed?: Date;
}

class TwoFactorService {
  /**
   * Enable 2FA for user
   */
  async enable2FA(userId: string, method: string = 'totp'): Promise<TwoFactorResult> {
    try {
      // Check if user exists
      const user = await User.findById(userId);
      if (!user) {
        throw new ValidationError('User not found');
      }

      // Check if 2FA is already enabled
      const existing2FA = await TwoFactorAuth.findOne({ userId });
      if (existing2FA && existing2FA.enabled) {
        throw new ValidationError('2FA is already enabled');
      }

      let secret: string;
      let qrCode: string | undefined;
      let backupCodes: string[] = [];

      switch (method) {
        case 'totp':
          // Generate TOTP secret
          secret = authenticator.generateSecret();
          qrCode = authenticator.keyuri(user.email, 'Auth Service', secret);
          
          // Generate backup codes
          backupCodes = this.generateBackupCodes();
          break;

        case 'sms':
          // For SMS, we'll use a different approach
          secret = this.generateSMSCode();
          break;

        case 'email':
          // For email, we'll use a different approach
          secret = this.generateEmailCode();
          break;

        default:
          throw new ValidationError('Invalid 2FA method');
      }

      // Save or update 2FA record
      const twoFactorData = {
        userId,
        method,
        secret: await bcrypt.hash(secret, 12),
        enabled: false, // Will be enabled after verification
        backupCodes: backupCodes.length > 0 ? await Promise.all(
          backupCodes.map(code => bcrypt.hash(code, 12))
        ) : [],
        createdAt: new Date()
      };

      if (existing2FA) {
        await TwoFactorAuth.findByIdAndUpdate(existing2FA._id, twoFactorData);
      } else {
        await TwoFactorAuth.create(twoFactorData);
      }

      // Save backup codes separately for easier management
      if (backupCodes.length > 0) {
        await BackupCode.deleteMany({ userId }); // Remove old backup codes
        await BackupCode.insertMany(
          backupCodes.map(code => ({
            userId,
            code: bcrypt.hashSync(code, 12),
            used: false
          }))
        );
      }

      logger.info(`2FA setup initiated for user ${userId} with method ${method}`);

      return {
        secret: method === 'totp' ? secret : undefined,
        qrCode: method === 'totp' ? qrCode : undefined,
        backupCodes: backupCodes.length > 0 ? backupCodes : undefined,
        method,
        enabled: false
      };
    } catch (error) {
      logger.error('Enable 2FA service error:', error);
      throw error;
    }
  }

  /**
   * Verify 2FA setup
   */
  async verify2FA(userId: string, token: string, method: string = 'totp'): Promise<boolean> {
    try {
      const twoFactor = await TwoFactorAuth.findOne({ userId });
      if (!twoFactor) {
        throw new ValidationError('2FA not set up');
      }

      if (twoFactor.method !== method) {
        throw new ValidationError('2FA method mismatch');
      }

      let isValid = false;

      switch (method) {
        case 'totp':
          // Verify TOTP token
          isValid = authenticator.verify({
            token,
            secret: twoFactor.secret
          });
          break;

        case 'sms':
        case 'email':
          // Verify stored code
          const storedCode = await redisClient.get(`2fa:${userId}:${method}`);
          if (storedCode && storedCode === token) {
            isValid = true;
            await redisClient.del(`2fa:${userId}:${method}`);
          }
          break;

        default:
          throw new ValidationError('Invalid 2FA method');
      }

      if (isValid) {
        // Enable 2FA
        twoFactor.enabled = true;
        twoFactor.verifiedAt = new Date();
        await twoFactor.save();

        logger.info(`2FA verified and enabled for user ${userId}`);
      }

      return isValid;
    } catch (error) {
      logger.error('Verify 2FA service error:', error);
      throw error;
    }
  }

  /**
   * Disable 2FA for user
   */
  async disable2FA(userId: string, password: string, twoFactorToken: string): Promise<void> {
    try {
      const user = await User.findById(userId);
      if (!user) {
        throw new ValidationError('User not found');
      }

      // Verify password
      const isPasswordValid = await bcrypt.compare(password, user.password);
      if (!isPasswordValid) {
        throw new ValidationError('Invalid password');
      }

      const twoFactor = await TwoFactorAuth.findOne({ userId });
      if (!twoFactor || !twoFactor.enabled) {
        throw new ValidationError('2FA is not enabled');
      }

      // Verify 2FA token
      let isTokenValid = false;

      switch (twoFactor.method) {
        case 'totp':
          isTokenValid = authenticator.verify({
            token: twoFactorToken,
            secret: twoFactor.secret
          });
          break;

        case 'sms':
        case 'email':
          const storedCode = await redisClient.get(`2fa:${userId}:${twoFactor.method}`);
          isTokenValid = storedCode && storedCode === twoFactorToken;
          if (isTokenValid) {
            await redisClient.del(`2fa:${userId}:${twoFactor.method}`);
          }
          break;

        default:
          throw new ValidationError('Invalid 2FA method');
      }

      if (!isTokenValid) {
        throw new ValidationError('Invalid 2FA token');
      }

      // Disable 2FA
      twoFactor.enabled = false;
      twoFactor.disabledAt = new Date();
      await twoFactor.save();

      // Remove backup codes
      await BackupCode.deleteMany({ userId });

      logger.info(`2FA disabled for user ${userId}`);
    } catch (error) {
      logger.error('Disable 2FA service error:', error);
      throw error;
    }
  }

  /**
   * Verify 2FA for login
   */
  async verify2FALogin(email: string, twoFactorToken: string): Promise<boolean> {
    try {
      const user = await User.findOne({ email });
      if (!user) {
        throw new ValidationError('User not found');
      }

      const twoFactor = await TwoFactorAuth.findOne({ userId: user._id });
      if (!twoFactor || !twoFactor.enabled) {
        throw new ValidationError('2FA is not enabled for this user');
      }

      let isValid = false;

      switch (twoFactor.method) {
        case 'totp':
          isValid = authenticator.verify({
            token: twoFactorToken,
            secret: twoFactor.secret
          });
          break;

        case 'sms':
        case 'email':
          const storedCode = await redisClient.get(`2fa:${user._id}:${twoFactor.method}`);
          isValid = storedCode && storedCode === twoFactorToken;
          if (isValid) {
            await redisClient.del(`2fa:${user._id}:${twoFactor.method}`);
          }
          break;

        default:
          throw new ValidationError('Invalid 2FA method');
      }

      if (isValid) {
        // Update last used timestamp
        twoFactor.lastUsed = new Date();
        await twoFactor.save();
      }

      return isValid;
    } catch (error) {
      logger.error('Verify 2FA login service error:', error);
      throw error;
    }
  }

  /**
   * Get backup codes for user
   */
  async getBackupCodes(userId: string): Promise<string[]> {
    try {
      const backupCodes = await BackupCode.find({ userId, used: false });
      return backupCodes.map(code => code.code); // Note: These are hashed, should return masked versions
    } catch (error) {
      logger.error('Get backup codes service error:', error);
      throw error;
    }
  }

  /**
   * Regenerate backup codes
   */
  async regenerateBackupCodes(userId: string, password: string, twoFactorToken: string): Promise<string[]> {
    try {
      const user = await User.findById(userId);
      if (!user) {
        throw new ValidationError('User not found');
      }

      // Verify password
      const isPasswordValid = await bcrypt.compare(password, user.password);
      if (!isPasswordValid) {
        throw new ValidationError('Invalid password');
      }

      const twoFactor = await TwoFactorAuth.findOne({ userId });
      if (!twoFactor || !twoFactor.enabled) {
        throw new ValidationError('2FA is not enabled');
      }

      // Verify 2FA token
      let isTokenValid = false;

      switch (twoFactor.method) {
        case 'totp':
          isTokenValid = authenticator.verify({
            token: twoFactorToken,
            secret: twoFactor.secret
          });
          break;

        case 'sms':
        case 'email':
          const storedCode = await redisClient.get(`2fa:${userId}:${twoFactor.method}`);
          isTokenValid = storedCode && storedCode === twoFactorToken;
          if (isTokenValid) {
            await redisClient.del(`2fa:${userId}:${twoFactor.method}`);
          }
          break;

        default:
          throw new ValidationError('Invalid 2FA method');
      }

      if (!isTokenValid) {
        throw new ValidationError('Invalid 2FA token');
      }

      // Generate new backup codes
      const newBackupCodes = this.generateBackupCodes();

      // Remove old backup codes
      await BackupCode.deleteMany({ userId });

      // Save new backup codes
      await BackupCode.insertMany(
        newBackupCodes.map(code => ({
          userId,
          code: bcrypt.hashSync(code, 12),
          used: false
        }))
      );

      // Update 2FA record
      twoFactor.backupCodes = await Promise.all(
        newBackupCodes.map(code => bcrypt.hash(code, 12))
      );
      await twoFactor.save();

      logger.info(`Backup codes regenerated for user ${userId}`);

      return newBackupCodes;
    } catch (error) {
      logger.error('Regenerate backup codes service error:', error);
      throw error;
    }
  }

  /**
   * Verify backup code
   */
  async verifyBackupCode(email: string, backupCode: string): Promise<boolean> {
    try {
      const user = await User.findOne({ email });
      if (!user) {
        throw new ValidationError('User not found');
      }

      const twoFactor = await TwoFactorAuth.findOne({ userId: user._id });
      if (!twoFactor || !twoFactor.enabled) {
        throw new ValidationError('2FA is not enabled for this user');
      }

      // Find and verify backup code
      const backupCodeDoc = await BackupCode.findOne({ userId: user._id, used: false });
      if (!backupCodeDoc) {
        return false;
      }

      const isValid = await bcrypt.compare(backupCode, backupCodeDoc.code);
      if (isValid) {
        // Mark backup code as used
        backupCodeDoc.used = true;
        backupCodeDoc.usedAt = new Date();
        await backupCodeDoc.save();

        // Update last used timestamp
        twoFactor.lastUsed = new Date();
        await twoFactor.save();

        logger.info(`Backup code used for user ${user._id}`);
      }

      return isValid;
    } catch (error) {
      logger.error('Verify backup code service error:', error);
      throw error;
    }
  }

  /**
   * Get 2FA status for user
   */
  async get2FAStatus(userId: string): Promise<TwoFAStatus> {
    try {
      const twoFactor = await TwoFactorAuth.findOne({ userId });
      const backupCodesCount = await BackupCode.countDocuments({ userId, used: false });

      return {
        enabled: twoFactor?.enabled || false,
        method: twoFactor?.method || 'none',
        backupCodesCount,
        lastUsed: twoFactor?.lastUsed
      };
    } catch (error) {
      logger.error('Get 2FA status service error:', error);
      throw error;
    }
  }

  /**
   * Send SMS verification code
   */
  async sendSMSVerificationCode(userId: string, phoneNumber: string): Promise<void> {
    try {
      const code = this.generateSMSCode();
      
      // Store code in Redis with expiration (5 minutes)
      await redisClient.setex(`2fa:${userId}:sms`, 300, code);
      
      // Send SMS
      await smsService.sendVerificationCode(phoneNumber, code);
      
      logger.info(`SMS verification code sent to user ${userId}`);
    } catch (error) {
      logger.error('Send SMS verification code service error:', error);
      throw error;
    }
  }

  /**
   * Send email verification code
   */
  async sendEmailVerificationCode(userId: string, email: string): Promise<void> {
    try {
      const code = this.generateEmailCode();
      
      // Store code in Redis with expiration (5 minutes)
      await redisClient.setex(`2fa:${userId}:email`, 300, code);
      
      // Send email
      await emailService.sendVerificationCode(email, code);
      
      logger.info(`Email verification code sent to user ${userId}`);
    } catch (error) {
      logger.error('Send email verification code service error:', error);
      throw error;
    }
  }

  /**
   * Get 2FA statistics (admin only)
   */
  async get2FAStats(): Promise<any> {
    try {
      const totalUsers = await User.countDocuments();
      const enabled2FA = await TwoFactorAuth.countDocuments({ enabled: true });
      const methodStats = await TwoFactorAuth.aggregate([
        { $match: { enabled: true } },
        { $group: { _id: '$method', count: { $sum: 1 } } }
      ]);

      const backupCodesUsed = await BackupCode.countDocuments({ used: true });
      const backupCodesUnused = await BackupCode.countDocuments({ used: false });

      return {
        totalUsers,
        enabled2FA,
        methodStats,
        backupCodesUsed,
        backupCodesUnused,
        enabledPercentage: totalUsers > 0 ? (enabled2FA / totalUsers) * 100 : 0
      };
    } catch (error) {
      logger.error('Get 2FA stats service error:', error);
      throw error;
    }
  }

  /**
   * Generate backup codes
   */
  private generateBackupCodes(count: number = 10): string[] {
    const codes: string[] = [];
    for (let i = 0; i < count; i++) {
      codes.push(randomBytes(4).toString('hex').toUpperCase());
    }
    return codes;
  }

  /**
   * Generate SMS verification code
   */
  private generateSMSCode(): string {
    return randomInt(100000, 999999).toString();
  }

  /**
   * Generate email verification code
   */
  private generateEmailCode(): string {
    return randomInt(100000, 999999).toString();
  }
}

export const twoFactorService = new TwoFactorService();
export default twoFactorService;