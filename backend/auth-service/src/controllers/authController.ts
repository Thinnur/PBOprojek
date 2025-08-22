import { Request, Response } from 'express';
import { validationResult } from 'express-validator';
import { authService } from '@/services/authService';
import { logger } from '@/utils/logger';
import { 
  ValidationError, 
  createSuccessResponse 
} from '@/middleware/errorHandler';

class AuthController {
  /**
   * Register a new user
   * POST /api/auth/register
   */
  async register(req: Request, res: Response): Promise<void> {
    try {
      // Validate request body
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        throw new ValidationError('Validation failed', errors.array());
      }

      const { email, password, firstName, lastName } = req.body;
      
      const result = await authService.register({
        email,
        password,
        firstName,
        lastName
      });
      
      res.status(201).json(createSuccessResponse('User registered successfully', result));
    } catch (error) {
      logger.error('Register controller error:', error);
      throw error;
    }
  }

  /**
   * Login user
   * POST /api/auth/login
   */
  async login(req: Request, res: Response): Promise<void> {
    try {
      // Validate request body
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        throw new ValidationError('Validation failed', errors.array());
      }

      const { email, password } = req.body;
      
      const result = await authService.login(email, password);
      
      res.status(200).json(createSuccessResponse('Login successful', result));
    } catch (error) {
      logger.error('Login controller error:', error);
      throw error;
    }
  }

  /**
   * Forgot password
   * POST /api/auth/forgot-password
   */
  async forgotPassword(req: Request, res: Response): Promise<void> {
    try {
      // Validate request body
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        throw new ValidationError('Validation failed', errors.array());
      }

      const { email } = req.body;
      
      await authService.forgotPassword(email);
      
      res.status(200).json(createSuccessResponse('Password reset email sent successfully'));
    } catch (error) {
      logger.error('Forgot password controller error:', error);
      throw error;
    }
  }

  /**
   * Reset password
   * POST /api/auth/reset-password
   */
  async resetPassword(req: Request, res: Response): Promise<void> {
    try {
      // Validate request body
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        throw new ValidationError('Validation failed', errors.array());
      }

      const { token, password } = req.body;
      
      await authService.resetPassword(token, password);
      
      res.status(200).json(createSuccessResponse('Password reset successfully'));
    } catch (error) {
      logger.error('Reset password controller error:', error);
      throw error;
    }
  }

  /**
   * Refresh token
   * POST /api/auth/refresh-token
   */
  async refreshToken(req: Request, res: Response): Promise<void> {
    try {
      const { refreshToken } = req.body;
      
      if (!refreshToken) {
        throw new ValidationError('Refresh token is required');
      }
      
      const result = await authService.refreshToken(refreshToken);
      
      res.status(200).json(createSuccessResponse('Token refreshed successfully', result));
    } catch (error) {
      logger.error('Refresh token controller error:', error);
      throw error;
    }
  }

  /**
   * Logout user
   * POST /api/auth/logout
   */
  async logout(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      const { refreshToken } = req.body;
      
      if (userId) {
        await authService.logout(userId, refreshToken);
      }
      
      res.status(200).json(createSuccessResponse('Logout successful'));
    } catch (error) {
      logger.error('Logout controller error:', error);
      throw error;
    }
  }

  /**
   * Get user profile
   * GET /api/auth/me
   */
  async getProfile(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        throw new ValidationError('User not authenticated');
      }
      
      const profile = await authService.getProfile(userId);
      
      res.status(200).json(createSuccessResponse('Profile retrieved successfully', profile));
    } catch (error) {
      logger.error('Get profile controller error:', error);
      throw error;
    }
  }

  /**
   * Update user profile
   * PUT /api/auth/me
   */
  async updateProfile(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        throw new ValidationError('User not authenticated');
      }
      
      const { firstName, lastName, email } = req.body;
      
      const profile = await authService.updateProfile(userId, {
        firstName,
        lastName,
        email
      });
      
      res.status(200).json(createSuccessResponse('Profile updated successfully', profile));
    } catch (error) {
      logger.error('Update profile controller error:', error);
      throw error;
    }
  }

  /**
   * Change password
   * POST /api/auth/change-password
   */
  async changePassword(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        throw new ValidationError('User not authenticated');
      }
      
      const { currentPassword, newPassword } = req.body;
      
      await authService.changePassword(userId, currentPassword, newPassword);
      
      res.status(200).json(createSuccessResponse('Password changed successfully'));
    } catch (error) {
      logger.error('Change password controller error:', error);
      throw error;
    }
  }
}

export const authController = new AuthController();
export default authController;