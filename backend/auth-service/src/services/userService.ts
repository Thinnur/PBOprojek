import { query, getClient, transaction } from '@/database/connection';
import { logger } from '@/utils/logger';
import { 
  AuthUser, 
  UserSettings, 
  UpdateProfileRequest, 
  UpdateSettingsRequest,
  UserQueryOptions,
  PaginatedResponse 
} from '@/types';
import { 
  NotFoundError, 
  ValidationError, 
  ConflictError 
} from '@/middleware/errorHandler';
import { cacheService } from './cacheService';

class UserService {
  /**
   * Get user by ID
   */
  async getUserById(id: string): Promise<AuthUser | null> {
    try {
      // Try cache first
      const cachedUser = await cacheService.get<AuthUser>(`user:${id}`);
      if (cachedUser) {
        return cachedUser;
      }

      const result = await query(
        'SELECT * FROM users WHERE id = $1',
        [id]
      );

      const user = result.rows[0] || null;
      
      if (user) {
        // Cache user data
        await cacheService.set(`user:${id}`, user, 300); // 5 minutes
      }

      return user;
    } catch (error) {
      logger.error('Get user by ID failed', { id, error: error instanceof Error ? error.message : 'Unknown error' });
      throw error;
    }
  }

  /**
   * Get user by email
   */
  async getUserByEmail(email: string): Promise<AuthUser | null> {
    try {
      const result = await query(
        'SELECT * FROM users WHERE email = $1',
        [email]
      );

      return result.rows[0] || null;
    } catch (error) {
      logger.error('Get user by email failed', { email, error: error instanceof Error ? error.message : 'Unknown error' });
      throw error;
    }
  }

  /**
   * Get users with pagination and filters
   */
  async getUsers(options: UserQueryOptions = {}): Promise<PaginatedResponse<AuthUser>> {
    try {
      const {
        page = 1,
        limit = 10,
        role,
        email_verified,
        two_factor_enabled,
        search,
        orderBy = 'created_at',
        orderDirection = 'DESC',
      } = options;

      const offset = (page - 1) * limit;
      
      // Build WHERE clause
      const whereConditions: string[] = [];
      const queryParams: any[] = [];
      let paramIndex = 1;

      if (role) {
        whereConditions.push(`role = $${paramIndex++}`);
        queryParams.push(role);
      }

      if (email_verified !== undefined) {
        whereConditions.push(`email_verified = $${paramIndex++}`);
        queryParams.push(email_verified);
      }

      if (two_factor_enabled !== undefined) {
        whereConditions.push(`two_factor_enabled = $${paramIndex++}`);
        queryParams.push(two_factor_enabled);
      }

      if (search) {
        whereConditions.push(`(
          first_name ILIKE $${paramIndex} OR 
          last_name ILIKE $${paramIndex} OR 
          email ILIKE $${paramIndex}
        )`);
        queryParams.push(`%${search}%`);
        paramIndex++;
      }

      const whereClause = whereConditions.length > 0 
        ? `WHERE ${whereConditions.join(' AND ')}` 
        : '';

      // Get total count
      const countQuery = `SELECT COUNT(*) FROM users ${whereClause}`;
      const countResult = await query(countQuery, queryParams);
      const total = parseInt(countResult.rows[0].count);

      // Get users
      const usersQuery = `
        SELECT * FROM users 
        ${whereClause}
        ORDER BY ${orderBy} ${orderDirection}
        LIMIT $${paramIndex++} OFFSET $${paramIndex++}
      `;
      
      const usersResult = await query(usersQuery, [...queryParams, limit, offset]);
      const users = usersResult.rows;

      // Remove sensitive data
      const sanitizedUsers = users.map(user => {
        const { password_hash, ...sanitizedUser } = user;
        return sanitizedUser;
      });

      const totalPages = Math.ceil(total / limit);

      return {
        data: sanitizedUsers,
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1,
        },
      };
    } catch (error) {
      logger.error('Get users failed', { options, error: error instanceof Error ? error.message : 'Unknown error' });
      throw error;
    }
  }

  /**
   * Update user profile
   */
  async updateProfile(userId: string, profileData: UpdateProfileRequest): Promise<AuthUser> {
    try {
      logger.info('Updating user profile', { userId });

      // Check if user exists
      const existingUser = await this.getUserById(userId);
      if (!existingUser) {
        throw new NotFoundError('User not found');
      }

      // Validate email uniqueness if email is being updated
      if (profileData.email && profileData.email !== existingUser.email) {
        const emailExists = await this.getUserByEmail(profileData.email);
        if (emailExists) {
          throw new ConflictError('Email already exists');
        }
      }

      // Build update query
      const updateFields: string[] = [];
      const queryParams: any[] = [];
      let paramIndex = 1;

      Object.entries(profileData).forEach(([key, value]) => {
        if (value !== undefined) {
          updateFields.push(`${key} = $${paramIndex++}`);
          queryParams.push(value);
        }
      });

      if (updateFields.length === 0) {
        return existingUser;
      }

      updateFields.push(`updated_at = CURRENT_TIMESTAMP`);
      queryParams.push(userId);

      const updateQuery = `
        UPDATE users 
        SET ${updateFields.join(', ')}
        WHERE id = $${paramIndex}
        RETURNING *
      `;

      const result = await query(updateQuery, queryParams);
      const updatedUser = result.rows[0];

      // Clear cache
      await cacheService.delete(`user:${userId}`);

      logger.info('User profile updated successfully', { userId });

      return updatedUser;
    } catch (error) {
      logger.error('Update profile failed', { userId, error: error instanceof Error ? error.message : 'Unknown error' });
      throw error;
    }
  }

  /**
   * Get user settings
   */
  async getUserSettings(userId: string): Promise<UserSettings | null> {
    try {
      const result = await query(
        'SELECT * FROM user_settings WHERE user_id = $1',
        [userId]
      );

      return result.rows[0] || null;
    } catch (error) {
      logger.error('Get user settings failed', { userId, error: error instanceof Error ? error.message : 'Unknown error' });
      throw error;
    }
  }

  /**
   * Update user settings
   */
  async updateUserSettings(userId: string, settingsData: UpdateSettingsRequest): Promise<UserSettings> {
    try {
      logger.info('Updating user settings', { userId });

      // Check if user exists
      const existingUser = await this.getUserById(userId);
      if (!existingUser) {
        throw new NotFoundError('User not found');
      }

      // Get existing settings
      const existingSettings = await this.getUserSettings(userId);
      
      if (existingSettings) {
        // Update existing settings
        const updateFields: string[] = [];
        const queryParams: any[] = [];
        let paramIndex = 1;

        Object.entries(settingsData).forEach(([key, value]) => {
          if (value !== undefined) {
            updateFields.push(`${key} = $${paramIndex++}`);
            queryParams.push(value);
          }
        });

        if (updateFields.length === 0) {
          return existingSettings;
        }

        updateFields.push(`updated_at = CURRENT_TIMESTAMP`);
        queryParams.push(userId);

        const updateQuery = `
          UPDATE user_settings 
          SET ${updateFields.join(', ')}
          WHERE user_id = $${paramIndex}
          RETURNING *
        `;

        const result = await query(updateQuery, queryParams);
        return result.rows[0];
      } else {
        // Create new settings
        const insertQuery = `
          INSERT INTO user_settings (
            user_id, theme, language, timezone, email_notifications, 
            push_notifications, two_factor_method, marketing_emails, 
            security_alerts, weekly_digest, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
          RETURNING *
        `;

        const result = await query(insertQuery, [
          userId,
          settingsData.theme || 'light',
          settingsData.language || 'en',
          settingsData.timezone || 'UTC',
          settingsData.email_notifications !== undefined ? settingsData.email_notifications : true,
          settingsData.push_notifications !== undefined ? settingsData.push_notifications : true,
          settingsData.two_factor_method || 'totp',
          settingsData.marketing_emails !== undefined ? settingsData.marketing_emails : false,
          settingsData.security_alerts !== undefined ? settingsData.security_alerts : true,
          settingsData.weekly_digest !== undefined ? settingsData.weekly_digest : false,
          new Date(),
          new Date(),
        ]);

        return result.rows[0];
      }
    } catch (error) {
      logger.error('Update user settings failed', { userId, error: error instanceof Error ? error.message : 'Unknown error' });
      throw error;
    }
  }

  /**
   * Get user sessions
   */
  async getUserSessions(userId: string): Promise<any[]> {
    try {
      const result = await query(
        `SELECT 
          id, user_agent, ip_address, expires_at, created_at, updated_at
         FROM user_sessions 
         WHERE user_id = $1 
         ORDER BY created_at DESC`,
        [userId]
      );

      return result.rows;
    } catch (error) {
      logger.error('Get user sessions failed', { userId, error: error instanceof Error ? error.message : 'Unknown error' });
      throw error;
    }
  }

  /**
   * Revoke user session
   */
  async revokeSession(sessionId: string, userId: string): Promise<boolean> {
    try {
      const result = await query(
        'DELETE FROM user_sessions WHERE id = $1 AND user_id = $2',
        [sessionId, userId]
      );

      return result.rowCount > 0;
    } catch (error) {
      logger.error('Revoke session failed', { sessionId, userId, error: error instanceof Error ? error.message : 'Unknown error' });
      throw error;
    }
  }

  /**
   * Revoke all user sessions
   */
  async revokeAllSessions(userId: string): Promise<number> {
    try {
      const result = await query(
        'DELETE FROM user_sessions WHERE user_id = $1',
        [userId]
      );

      return result.rowCount;
    } catch (error) {
      logger.error('Revoke all sessions failed', { userId, error: error instanceof Error ? error.message : 'Unknown error' });
      throw error;
    }
  }

  /**
   * Search users
   */
  async searchUsers(searchTerm: string, options: UserQueryOptions = {}): Promise<PaginatedResponse<AuthUser>> {
    try {
      const {
        page = 1,
        limit = 10,
        orderBy = 'created_at',
        orderDirection = 'DESC',
      } = options;

      const offset = (page - 1) * limit;

      // Use full-text search if available, otherwise use ILIKE
      const searchQuery = `
        SELECT * FROM users 
        WHERE to_tsvector('english', first_name || ' ' || last_name || ' ' || email) @@ plainto_tsquery('english', $1)
        ORDER BY ${orderBy} ${orderDirection}
        LIMIT $2 OFFSET $3
      `;

      const countQuery = `
        SELECT COUNT(*) FROM users 
        WHERE to_tsvector('english', first_name || ' ' || last_name || ' ' || email) @@ plainto_tsquery('english', $1)
      `;

      const [usersResult, countResult] = await Promise.all([
        query(searchQuery, [searchTerm, limit, offset]),
        query(countQuery, [searchTerm]),
      ]);

      const users = usersResult.rows;
      const total = parseInt(countResult.rows[0].count);

      // Remove sensitive data
      const sanitizedUsers = users.map(user => {
        const { password_hash, ...sanitizedUser } = user;
        return sanitizedUser;
      });

      const totalPages = Math.ceil(total / limit);

      return {
        data: sanitizedUsers,
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasNext: page < totalPages,
          hasPrev: page > 1,
        },
      };
    } catch (error) {
      logger.error('Search users failed', { searchTerm, options, error: error instanceof Error ? error.message : 'Unknown error' });
      throw error;
    }
  }

  /**
   * Get user statistics
   */
  async getUserStats(): Promise<{
    total: number;
    active: number;
    verified: number;
    with2FA: number;
    byRole: Record<string, number>;
  }> {
    try {
      const [
        totalResult,
        activeResult,
        verifiedResult,
        twoFactorResult,
        roleResult,
      ] = await Promise.all([
        query('SELECT COUNT(*) as count FROM users'),
        query('SELECT COUNT(*) as count FROM users WHERE last_login > NOW() - INTERVAL \'30 days\''),
        query('SELECT COUNT(*) as count FROM users WHERE email_verified = true'),
        query('SELECT COUNT(*) as count FROM users WHERE two_factor_enabled = true'),
        query('SELECT role, COUNT(*) as count FROM users GROUP BY role'),
      ]);

      const byRole: Record<string, number> = {};
      roleResult.rows.forEach((row: any) => {
        byRole[row.role] = parseInt(row.count);
      });

      return {
        total: parseInt(totalResult.rows[0].count),
        active: parseInt(activeResult.rows[0].count),
        verified: parseInt(verifiedResult.rows[0].count),
        with2FA: parseInt(twoFactorResult.rows[0].count),
        byRole,
      };
    } catch (error) {
      logger.error('Get user stats failed', { error: error instanceof Error ? error.message : 'Unknown error' });
      throw error;
    }
  }

  /**
   * Delete user
   */
  async deleteUser(userId: string): Promise<boolean> {
    try {
      logger.info('Deleting user', { userId });

      const client = await getClient();
      
      return await transaction(client, async (client) => {
        // Delete user and all related data
        const result = await client.query(
          'DELETE FROM users WHERE id = $1',
          [userId]
        );

        if (result.rowCount > 0) {
          // Clear cache
          await cacheService.delete(`user:${userId}`);
          
          logger.info('User deleted successfully', { userId });
          return true;
        }

        return false;
      });
    } catch (error) {
      logger.error('Delete user failed', { userId, error: error instanceof Error ? error.message : 'Unknown error' });
      throw error;
    }
  }

  /**
   * Bulk update users
   */
  async bulkUpdateUsers(userIds: string[], updates: Partial<AuthUser>): Promise<number> {
    try {
      logger.info('Bulk updating users', { count: userIds.length });

      const client = await getClient();
      
      return await transaction(client, async (client) => {
        const updateFields: string[] = [];
        const queryParams: any[] = [];
        let paramIndex = 1;

        Object.entries(updates).forEach(([key, value]) => {
          if (value !== undefined && key !== 'id' && key !== 'password_hash') {
            updateFields.push(`${key} = $${paramIndex++}`);
            queryParams.push(value);
          }
        });

        if (updateFields.length === 0) {
          return 0;
        }

        updateFields.push(`updated_at = CURRENT_TIMESTAMP`);
        
        // Add user IDs to params
        const userIdParams = userIds.map((_, index) => `$${paramIndex + index}`);
        queryParams.push(...userIds);

        const updateQuery = `
          UPDATE users 
          SET ${updateFields.join(', ')}
          WHERE id IN (${userIdParams.join(', ')})
        `;

        const result = await client.query(updateQuery, queryParams);

        // Clear cache for updated users
        await Promise.all(
          userIds.map(userId => cacheService.delete(`user:${userId}`))
        );

        logger.info('Bulk update completed', { updated: result.rowCount });
        return result.rowCount;
      });
    } catch (error) {
      logger.error('Bulk update users failed', { userIds, error: error instanceof Error ? error.message : 'Unknown error' });
      throw error;
    }
  }

  /**
   * Export users data
   */
  async exportUsers(options: UserQueryOptions = {}): Promise<AuthUser[]> {
    try {
      const { role, email_verified, two_factor_enabled } = options;
      
      // Build WHERE clause
      const whereConditions: string[] = [];
      const queryParams: any[] = [];
      let paramIndex = 1;

      if (role) {
        whereConditions.push(`role = $${paramIndex++}`);
        queryParams.push(role);
      }

      if (email_verified !== undefined) {
        whereConditions.push(`email_verified = $${paramIndex++}`);
        queryParams.push(email_verified);
      }

      if (two_factor_enabled !== undefined) {
        whereConditions.push(`two_factor_enabled = $${paramIndex++}`);
        queryParams.push(two_factor_enabled);
      }

      const whereClause = whereConditions.length > 0 
        ? `WHERE ${whereConditions.join(' AND ')}` 
        : '';

      const exportQuery = `
        SELECT 
          id, email, first_name, last_name, role, email_verified, 
          two_factor_enabled, avatar_url, bio, phone, date_of_birth, 
          location, website, last_login, created_at, updated_at
        FROM users 
        ${whereClause}
        ORDER BY created_at DESC
      `;

      const result = await query(exportQuery, queryParams);
      
      return result.rows;
    } catch (error) {
      logger.error('Export users failed', { options, error: error instanceof Error ? error.message : 'Unknown error' });
      throw error;
    }
  }
}

export const userService = new UserService();
export default userService;