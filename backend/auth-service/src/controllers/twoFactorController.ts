import { Request, Response } from 'express';
import { validationResult } from 'express-validator';
import { twoFactorService } from '@/services/twoFactorService';
import { logger } from '@/utils/logger';
import { 
  ValidationError, 
  createSuccessResponse 
} from '@/middleware/errorHandler';
import { twoFactorSchemas } from '@/validators';

class TwoFactorController {
  /**
   * Enable 2FA
   * POST /api/2fa/enable
   */
  async enable2FA(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        throw new ValidationError('User not authenticated');
      }

      const { method = 'totp' } = req.body;
      
      const result = await twoFactorService.enable2FA(userId, method);
      
      res.status(200).json(createSuccessResponse('2FA enabled successfully', result));
    } catch (error) {
      logger.error('Enable 2FA controller error:', error);
      throw error;
    }
  }

  /**
   * Verify 2FA setup
   * POST /api/2fa/verify
   */
  async verify2FA(req: Request, res: Response): Promise<void> {
    try {
      // Validate request body
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        throw new ValidationError('Validation failed', errors.array());
      }

      const userId = req.user?.id;
      if (!userId) {
        throw new ValidationError('User not authenticated');
      }

      const { token, method = 'totp' } = twoFactorSchemas.verify2FA.parse(req.body);
      
      const isValid = await twoFactorService.verify2FA(userId, token, method);
      
      if (isValid) {
        res.status(200).json(createSuccessResponse('2FA verification successful'));
      } else {
        res.status(400).json(createSuccessResponse('2FA verification failed'));
      }
    } catch (error) {
      logger.error('Verify 2FA controller error:', error);
      throw error;
    }
  }

  /**
   * Disable 2FA
   * POST /api/2fa/disable
   */
  async disable2FA(req: Request, res: Response): Promise<void> {
    try {
      // Validate request body
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        throw new ValidationError('Validation failed', errors.array());
      }

      const userId = req.user?.id;
      if (!userId) {
        throw new ValidationError('User not authenticated');
      }

      const { password, two_factor_token } = twoFactorSchemas.disable2FA.parse(req.body);
      
      await twoFactorService.disable2FA(userId, password, two_factor_token);
      
      res.status(200).json(createSuccessResponse('2FA disabled successfully'));
    } catch (error) {
      logger.error('Disable 2FA controller error:', error);
      throw error;
    }
  }

  /**
   * Verify 2FA for login
   * POST /api/2fa/verify-login
   */
  async verify2FALogin(req: Request, res: Response): Promise<void> {
    try {
      // Validate request body
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        throw new ValidationError('Validation failed', errors.array());
      }

      const { email, two_factor_token } = twoFactorSchemas.verify2FALogin.parse(req.body);
      
      const isValid = await twoFactorService.verify2FALogin(email, two_factor_token);
      
      if (isValid) {
        res.status(200).json(createSuccessResponse('2FA login verification successful'));
      } else {
        res.status(400).json(createSuccessResponse('2FA login verification failed'));
      }
    } catch (error) {
      logger.error('Verify 2FA login controller error:', error);
      throw error;
    }
  }

  /**
   * Get backup codes
   * GET /api/2fa/backup-codes
   */
  async getBackupCodes(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        throw new ValidationError('User not authenticated');
      }

      const backupCodes = await twoFactorService.getBackupCodes(userId);
      
      res.status(200).json(createSuccessResponse('Backup codes retrieved successfully', { backupCodes }));
    } catch (error) {
      logger.error('Get backup codes controller error:', error);
      throw error;
    }
  }

  /**
   * Regenerate backup codes
   * POST /api/2fa/regenerate-backup-codes
   */
  async regenerateBackupCodes(req: Request, res: Response): Promise<void> {
    try {
      // Validate request body
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        throw new ValidationError('Validation failed', errors.array());
      }

      const userId = req.user?.id;
      if (!userId) {
        throw new ValidationError('User not authenticated');
      }

      const { password, two_factor_token } = twoFactorSchemas.regenerateBackupCodes.parse(req.body);
      
      const backupCodes = await twoFactorService.regenerateBackupCodes(userId, password, two_factor_token);
      
      res.status(200).json(createSuccessResponse('Backup codes regenerated successfully', { backupCodes }));
    } catch (error) {
      logger.error('Regenerate backup codes controller error:', error);
      throw error;
    }
  }

  /**
   * Verify backup code
   * POST /api/2fa/verify-backup-code
   */
  async verifyBackupCode(req: Request, res: Response): Promise<void> {
    try {
      // Validate request body
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        throw new ValidationError('Validation failed', errors.array());
      }

      const { email, backup_code } = twoFactorSchemas.verifyBackupCode.parse(req.body);
      
      const isValid = await twoFactorService.verifyBackupCode(email, backup_code);
      
      if (isValid) {
        res.status(200).json(createSuccessResponse('Backup code verification successful'));
      } else {
        res.status(400).json(createSuccessResponse('Backup code verification failed'));
      }
    } catch (error) {
      logger.error('Verify backup code controller error:', error);
      throw error;
    }
  }

  /**
   * Get 2FA status
   * GET /api/2fa/status
   */
  async get2FAStatus(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        throw new ValidationError('User not authenticated');
      }

      const status = await twoFactorService.get2FAStatus(userId);
      
      res.status(200).json(createSuccessResponse('2FA status retrieved successfully', { status }));
    } catch (error) {
      logger.error('Get 2FA status controller error:', error);
      throw error;
    }
  }

  /**
   * Send SMS verification code
   * POST /api/2fa/send-sms
   */
  async sendSMSVerificationCode(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        throw new ValidationError('User not authenticated');
      }

      const { phone_number } = req.body;
      if (!phone_number) {
        throw new ValidationError('Phone number is required');
      }

      await twoFactorService.sendSMSVerificationCode(userId, phone_number);
      
      res.status(200).json(createSuccessResponse('SMS verification code sent successfully'));
    } catch (error) {
      logger.error('Send SMS verification code controller error:', error);
      throw error;
    }
  }

  /**
   * Send email verification code
   * POST /api/2fa/send-email
   */
  async sendEmailVerificationCode(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        throw new ValidationError('User not authenticated');
      }

      const { email } = req.body;
      if (!email) {
        throw new ValidationError('Email is required');
      }

      await twoFactorService.sendEmailVerificationCode(userId, email);
      
      res.status(200).json(createSuccessResponse('Email verification code sent successfully'));
    } catch (error) {
      logger.error('Send email verification code controller error:', error);
      throw error;
    }
  }

  /**
   * Get 2FA statistics (admin only)
   * GET /api/2fa/stats
   */
  async get2FAStats(req: Request, res: Response): Promise<void> {
    try {
      const currentUserRole = req.user?.role;
      if (currentUserRole !== 'admin') {
        throw new ValidationError('Access denied');
      }

      const stats = await twoFactorService.get2FAStats();
      
      res.status(200).json(createSuccessResponse('2FA statistics retrieved successfully', { stats }));
    } catch (error) {
      logger.error('Get 2FA stats controller error:', error);
      throw error;
    }
  }

  /**
   * Health check
   * GET /api/2fa/health
   */
  async healthCheck(req: Request, res: Response): Promise<void> {
    try {
      const health = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        service: '2fa-service',
        version: process.env.npm_package_version || '1.0.0',
        methods: ['totp', 'sms', 'email'],
      };
      
      res.status(200).json(createSuccessResponse('2FA service is healthy', health));
    } catch (error) {
      logger.error('Health check controller error:', error);
      throw error;
    }
  }
}

export const twoFactorController = new TwoFactorController();
export default twoFactorController;