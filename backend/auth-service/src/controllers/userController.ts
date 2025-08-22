import { Request, Response } from 'express';
import { validationResult } from 'express-validator';
import { userService } from '@/services/userService';
import { logger } from '@/utils/logger';
import { 
  ValidationError, 
  createSuccessResponse 
} from '@/middleware/errorHandler';
import { userSchemas } from '@/validators';

class UserController {
  /**
   * Get current user
   * GET /api/user/me
   */
  async getCurrentUser(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        throw new ValidationError('User not authenticated');
      }

      const user = await userService.getUserById(userId);
      
      res.status(200).json(createSuccessResponse('User retrieved successfully', { user }));
    } catch (error) {
      logger.error('Get current user controller error:', error);
      throw error;
    }
  }

  /**
   * Update user profile
   * PUT /api/user/profile
   */
  async updateProfile(req: Request, res: Response): Promise<void> {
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

      const profileData = userSchemas.updateProfile.parse(req.body);
      
      const user = await userService.updateProfile(userId, profileData);
      
      res.status(200).json(createSuccessResponse('Profile updated successfully', { user }));
    } catch (error) {
      logger.error('Update profile controller error:', error);
      throw error;
    }
  }

  /**
   * Change password
   * PUT /api/user/password
   */
  async changePassword(req: Request, res: Response): Promise<void> {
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

      const { current_password, new_password } = userSchemas.changePassword.parse(req.body);
      
      await userService.changePassword(userId, current_password, new_password);
      
      res.status(200).json(createSuccessResponse('Password changed successfully'));
    } catch (error) {
      logger.error('Change password controller error:', error);
      throw error;
    }
  }

  /**
   * Get user settings
   * GET /api/user/settings
   */
  async getUserSettings(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        throw new ValidationError('User not authenticated');
      }

      const settings = await userService.getUserSettings(userId);
      
      res.status(200).json(createSuccessResponse('Settings retrieved successfully', { settings }));
    } catch (error) {
      logger.error('Get user settings controller error:', error);
      throw error;
    }
  }

  /**
   * Update user settings
   * PUT /api/user/settings
   */
  async updateUserSettings(req: Request, res: Response): Promise<void> {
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

      const settingsData = userSchemas.updateSettings.parse(req.body);
      
      const settings = await userService.updateUserSettings(userId, settingsData);
      
      res.status(200).json(createSuccessResponse('Settings updated successfully', { settings }));
    } catch (error) {
      logger.error('Update user settings controller error:', error);
      throw error;
    }
  }

  /**
   * Get user sessions
   * GET /api/user/sessions
   */
  async getUserSessions(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        throw new ValidationError('User not authenticated');
      }

      const sessions = await userService.getUserSessions(userId);
      
      res.status(200).json(createSuccessResponse('Sessions retrieved successfully', { sessions }));
    } catch (error) {
      logger.error('Get user sessions controller error:', error);
      throw error;
    }
  }

  /**
   * Revoke session
   * DELETE /api/user/sessions/:sessionId
   */
  async revokeSession(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        throw new ValidationError('User not authenticated');
      }

      const { sessionId } = req.params;
      
      const revoked = await userService.revokeSession(sessionId, userId);
      
      if (revoked) {
        res.status(200).json(createSuccessResponse('Session revoked successfully'));
      } else {
        res.status(404).json(createSuccessResponse('Session not found'));
      }
    } catch (error) {
      logger.error('Revoke session controller error:', error);
      throw error;
    }
  }

  /**
   * Revoke all sessions
   * DELETE /api/user/sessions
   */
  async revokeAllSessions(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        throw new ValidationError('User not authenticated');
      }

      const count = await userService.revokeAllSessions(userId);
      
      res.status(200).json(createSuccessResponse('All sessions revoked successfully', { revokedCount: count }));
    } catch (error) {
      logger.error('Revoke all sessions controller error:', error);
      throw error;
    }
  }

  /**
   * Get user by ID (admin only)
   * GET /api/user/:userId
   */
  async getUserById(req: Request, res: Response): Promise<void> {
    try {
      const currentUserId = req.user?.id;
      const currentUserRole = req.user?.role;
      const targetUserId = req.params.userId;

      if (!currentUserId) {
        throw new ValidationError('User not authenticated');
      }

      // Allow users to access their own data or admins to access any user
      if (currentUserId !== targetUserId && currentUserRole !== 'admin') {
        throw new ValidationError('Access denied');
      }

      const user = await userService.getUserById(targetUserId);
      
      if (!user) {
        res.status(404).json(createSuccessResponse('User not found'));
        return;
      }
      
      res.status(200).json(createSuccessResponse('User retrieved successfully', { user }));
    } catch (error) {
      logger.error('Get user by ID controller error:', error);
      throw error;
    }
  }

  /**
   * Get users with pagination and filters (admin only)
   * GET /api/user
   */
  async getUsers(req: Request, res: Response): Promise<void> {
    try {
      const currentUserRole = req.user?.role;
      if (currentUserRole !== 'admin') {
        throw new ValidationError('Access denied');
      }

      const {
        page = 1,
        limit = 10,
        role,
        email_verified,
        two_factor_enabled,
        search,
        orderBy = 'created_at',
        orderDirection = 'DESC',
      } = req.query;

      const options = {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        role: role as string,
        email_verified: email_verified === 'true' ? true : email_verified === 'false' ? false : undefined,
        two_factor_enabled: two_factor_enabled === 'true' ? true : two_factor_enabled === 'false' ? false : undefined,
        search: search as string,
        orderBy: orderBy as string,
        orderDirection: orderDirection as 'ASC' | 'DESC',
      };

      const result = await userService.getUsers(options);
      
      res.status(200).json(createSuccessResponse('Users retrieved successfully', result));
    } catch (error) {
      logger.error('Get users controller error:', error);
      throw error;
    }
  }

  /**
   * Search users (admin only)
   * GET /api/user/search
   */
  async searchUsers(req: Request, res: Response): Promise<void> {
    try {
      const currentUserRole = req.user?.role;
      if (currentUserRole !== 'admin') {
        throw new ValidationError('Access denied');
      }

      const { q: searchTerm } = req.query;
      if (!searchTerm || typeof searchTerm !== 'string') {
        throw new ValidationError('Search term is required');
      }

      const {
        page = 1,
        limit = 10,
        orderBy = 'created_at',
        orderDirection = 'DESC',
      } = req.query;

      const options = {
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        orderBy: orderBy as string,
        orderDirection: orderDirection as 'ASC' | 'DESC',
      };

      const result = await userService.searchUsers(searchTerm, options);
      
      res.status(200).json(createSuccessResponse('Users search completed successfully', result));
    } catch (error) {
      logger.error('Search users controller error:', error);
      throw error;
    }
  }

  /**
   * Get user statistics (admin only)
   * GET /api/user/stats
   */
  async getUserStats(req: Request, res: Response): Promise<void> {
    try {
      const currentUserRole = req.user?.role;
      if (currentUserRole !== 'admin') {
        throw new ValidationError('Access denied');
      }

      const stats = await userService.getUserStats();
      
      res.status(200).json(createSuccessResponse('User statistics retrieved successfully', { stats }));
    } catch (error) {
      logger.error('Get user stats controller error:', error);
      throw error;
    }
  }

  /**
   * Delete user (admin only)
   * DELETE /api/user/:userId
   */
  async deleteUser(req: Request, res: Response): Promise<void> {
    try {
      const currentUserRole = req.user?.role;
      if (currentUserRole !== 'admin') {
        throw new ValidationError('Access denied');
      }

      const { userId } = req.params;
      
      const deleted = await userService.deleteUser(userId);
      
      if (deleted) {
        res.status(200).json(createSuccessResponse('User deleted successfully'));
      } else {
        res.status(404).json(createSuccessResponse('User not found'));
      }
    } catch (error) {
      logger.error('Delete user controller error:', error);
      throw error;
    }
  }

  /**
   * Bulk update users (admin only)
   * PUT /api/user/bulk-update
   */
  async bulkUpdateUsers(req: Request, res: Response): Promise<void> {
    try {
      const currentUserRole = req.user?.role;
      if (currentUserRole !== 'admin') {
        throw new ValidationError('Access denied');
      }

      const { userIds, updates } = req.body;
      
      if (!Array.isArray(userIds) || userIds.length === 0) {
        throw new ValidationError('User IDs array is required');
      }

      if (!updates || typeof updates !== 'object') {
        throw new ValidationError('Updates object is required');
      }

      const updatedCount = await userService.bulkUpdateUsers(userIds, updates);
      
      res.status(200).json(createSuccessResponse('Users updated successfully', { updatedCount }));
    } catch (error) {
      logger.error('Bulk update users controller error:', error);
      throw error;
    }
  }

  /**
   * Export users (admin only)
   * GET /api/user/export
   */
  async exportUsers(req: Request, res: Response): Promise<void> {
    try {
      const currentUserRole = req.user?.role;
      if (currentUserRole !== 'admin') {
        throw new ValidationError('Access denied');
      }

      const {
        role,
        email_verified,
        two_factor_enabled,
      } = req.query;

      const options = {
        role: role as string,
        email_verified: email_verified === 'true' ? true : email_verified === 'false' ? false : undefined,
        two_factor_enabled: two_factor_enabled === 'true' ? true : two_factor_enabled === 'false' ? false : undefined,
      };

      const users = await userService.exportUsers(options);
      
      res.status(200).json(createSuccessResponse('Users exported successfully', { users }));
    } catch (error) {
      logger.error('Export users controller error:', error);
      throw error;
    }
  }

  /**
   * Health check
   * GET /api/user/health
   */
  async healthCheck(req: Request, res: Response): Promise<void> {
    try {
      const health = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        service: 'user-service',
        version: process.env.npm_package_version || '1.0.0',
      };
      
      res.status(200).json(createSuccessResponse('User service is healthy', health));
    } catch (error) {
      logger.error('Health check controller error:', error);
      throw error;
    }
  }
}

export const userController = new UserController();
export default userController;