import { query, getClient, transaction } from '@/database/connection';
import { UserSettings } from '@/types';
import { logger, dbLogger } from '@/utils/logger';
import { v4 as uuidv4 } from 'uuid';

export class UserSettingsModel {
  /**
   * Create new user settings
   */
  static async create(settingsData: Partial<UserSettings>): Promise<UserSettings> {
    const startTime = Date.now();
    
    try {
      const {
        user_id,
        theme = 'light',
        language = 'en',
        timezone = 'UTC',
        email_notifications = true,
        push_notifications = true,
        two_factor_method = 'totp',
      } = settingsData;

      const id = uuidv4();
      const now = new Date();

      const result = await query(
        `INSERT INTO user_settings (
          id, user_id, theme, language, timezone, email_notifications, 
          push_notifications, two_factor_method, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING *`,
        [
          id,
          user_id,
          theme,
          language,
          timezone,
          email_notifications,
          push_notifications,
          two_factor_method,
          now,
          now,
        ]
      );

      const settings = result.rows[0];
      
      dbLogger.info('User settings created successfully', {
        settingsId: settings.id,
        userId: settings.user_id,
        duration: Date.now() - startTime,
      });

      return settings;
    } catch (error) {
      dbLogger.error('Error creating user settings', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId: settingsData.user_id,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Find user settings by ID
   */
  static async findById(id: string): Promise<UserSettings | null> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT * FROM user_settings WHERE id = $1',
        [id]
      );

      const settings = result.rows[0] || null;
      
      dbLogger.info('User settings found by ID', {
        settingsId: id,
        found: !!settings,
        duration: Date.now() - startTime,
      });

      return settings;
    } catch (error) {
      dbLogger.error('Error finding user settings by ID', {
        error: error instanceof Error ? error.message : 'Unknown error',
        settingsId: id,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Find user settings by user ID
   */
  static async findByUserId(userId: string): Promise<UserSettings | null> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT * FROM user_settings WHERE user_id = $1',
        [userId]
      );

      const settings = result.rows[0] || null;
      
      dbLogger.info('User settings found by user ID', {
        userId,
        found: !!settings,
        duration: Date.now() - startTime,
      });

      return settings;
    } catch (error) {
      dbLogger.error('Error finding user settings by user ID', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Get or create user settings
   */
  static async getOrCreate(userId: string): Promise<UserSettings> {
    const startTime = Date.now();
    
    try {
      let settings = await this.findByUserId(userId);
      
      if (!settings) {
        settings = await this.create({ user_id: userId });
      }
      
      dbLogger.info('User settings retrieved or created', {
        userId,
        duration: Date.now() - startTime,
      });

      return settings;
    } catch (error) {
      dbLogger.error('Error getting or creating user settings', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Update user settings
   */
  static async update(id: string, updateData: Partial<UserSettings>): Promise<UserSettings | null> {
    const startTime = Date.now();
    
    try {
      const client = await getClient();
      
      return await transaction(client, async (client) => {
        // Check if settings exist
        const existingSettings = await client.query(
          'SELECT * FROM user_settings WHERE id = $1',
          [id]
        );

        if (existingSettings.rows.length === 0) {
          return null;
        }

        // Build update query
        const updateFields: string[] = [];
        const params: any[] = [id];
        let paramIndex = 2;

        Object.entries(updateData).forEach(([key, value]) => {
          if (value !== undefined && key !== 'id') {
            updateFields.push(`${key} = $${paramIndex}`);
            params.push(value);
            paramIndex++;
          }
        });

        if (updateFields.length === 0) {
          return existingSettings.rows[0];
        }

        // Add updated_at
        updateFields.push(`updated_at = $${paramIndex}`);
        params.push(new Date());

        const result = await client.query(
          `UPDATE user_settings SET ${updateFields.join(', ')} WHERE id = $1 RETURNING *`,
          params
        );

        const settings = result.rows[0];
        
        dbLogger.info('User settings updated successfully', {
          settingsId: id,
          updatedFields: Object.keys(updateData),
          duration: Date.now() - startTime,
        });

        return settings;
      });
    } catch (error) {
      dbLogger.error('Error updating user settings', {
        error: error instanceof Error ? error.message : 'Unknown error',
        settingsId: id,
        updateData,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Update user settings by user ID
   */
  static async updateByUserId(userId: string, updateData: Partial<UserSettings>): Promise<UserSettings | null> {
    const startTime = Date.now();
    
    try {
      const client = await getClient();
      
      return await transaction(client, async (client) => {
        // Check if settings exist
        const existingSettings = await client.query(
          'SELECT * FROM user_settings WHERE user_id = $1',
          [userId]
        );

        if (existingSettings.rows.length === 0) {
          // Create settings if they don't exist
          return await this.create({ user_id: userId, ...updateData });
        }

        // Build update query
        const updateFields: string[] = [];
        const params: any[] = [userId];
        let paramIndex = 2;

        Object.entries(updateData).forEach(([key, value]) => {
          if (value !== undefined && key !== 'id' && key !== 'user_id') {
            updateFields.push(`${key} = $${paramIndex}`);
            params.push(value);
            paramIndex++;
          }
        });

        if (updateFields.length === 0) {
          return existingSettings.rows[0];
        }

        // Add updated_at
        updateFields.push(`updated_at = $${paramIndex}`);
        params.push(new Date());

        const result = await client.query(
          `UPDATE user_settings SET ${updateFields.join(', ')} WHERE user_id = $1 RETURNING *`,
          params
        );

        const settings = result.rows[0];
        
        dbLogger.info('User settings updated by user ID successfully', {
          userId,
          updatedFields: Object.keys(updateData),
          duration: Date.now() - startTime,
        });

        return settings;
      });
    } catch (error) {
      dbLogger.error('Error updating user settings by user ID', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        updateData,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Update specific setting
   */
  static async updateSetting(userId: string, key: keyof UserSettings, value: any): Promise<UserSettings | null> {
    const startTime = Date.now();
    
    try {
      const updateData: Partial<UserSettings> = {};
      updateData[key] = value;

      const settings = await this.updateByUserId(userId, updateData);
      
      dbLogger.info('User setting updated', {
        userId,
        key,
        value,
        duration: Date.now() - startTime,
      });

      return settings;
    } catch (error) {
      dbLogger.error('Error updating user setting', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        key,
        value,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Delete user settings by ID
   */
  static async delete(id: string): Promise<boolean> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'DELETE FROM user_settings WHERE id = $1',
        [id]
      );

      const deleted = result.rowCount > 0;
      
      dbLogger.info('User settings deleted', {
        settingsId: id,
        deleted,
        duration: Date.now() - startTime,
      });

      return deleted;
    } catch (error) {
      dbLogger.error('Error deleting user settings', {
        error: error instanceof Error ? error.message : 'Unknown error',
        settingsId: id,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Delete user settings by user ID
   */
  static async deleteByUserId(userId: string): Promise<boolean> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'DELETE FROM user_settings WHERE user_id = $1',
        [userId]
      );

      const deleted = result.rowCount > 0;
      
      dbLogger.info('User settings deleted by user ID', {
        userId,
        deleted,
        duration: Date.now() - startTime,
      });

      return deleted;
    } catch (error) {
      dbLogger.error('Error deleting user settings by user ID', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Reset user settings to defaults
   */
  static async resetToDefaults(userId: string): Promise<UserSettings | null> {
    const startTime = Date.now();
    
    try {
      const defaultSettings = {
        theme: 'light' as const,
        language: 'en',
        timezone: 'UTC',
        email_notifications: true,
        push_notifications: true,
        two_factor_method: 'totp' as const,
      };

      const settings = await this.updateByUserId(userId, defaultSettings);
      
      dbLogger.info('User settings reset to defaults', {
        userId,
        duration: Date.now() - startTime,
      });

      return settings;
    } catch (error) {
      dbLogger.error('Error resetting user settings to defaults', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Get user settings with defaults
   */
  static async getWithDefaults(userId: string): Promise<UserSettings> {
    const startTime = Date.now();
    
    try {
      const settings = await this.getOrCreate(userId);
      
      // Ensure all required fields have default values
      const defaultSettings = {
        theme: 'light' as const,
        language: 'en',
        timezone: 'UTC',
        email_notifications: true,
        push_notifications: true,
        two_factor_method: 'totp' as const,
      };

      const updatedSettings = { ...defaultSettings, ...settings };
      
      dbLogger.info('User settings retrieved with defaults', {
        userId,
        duration: Date.now() - startTime,
      });

      return updatedSettings;
    } catch (error) {
      dbLogger.error('Error getting user settings with defaults', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Get settings by theme
   */
  static async findByTheme(theme: string): Promise<UserSettings[]> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT * FROM user_settings WHERE theme = $1',
        [theme]
      );

      const settings = result.rows;
      
      dbLogger.info('User settings found by theme', {
        theme,
        count: settings.length,
        duration: Date.now() - startTime,
      });

      return settings;
    } catch (error) {
      dbLogger.error('Error finding user settings by theme', {
        error: error instanceof Error ? error.message : 'Unknown error',
        theme,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Get settings by language
   */
  static async findByLanguage(language: string): Promise<UserSettings[]> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT * FROM user_settings WHERE language = $1',
        [language]
      );

      const settings = result.rows;
      
      dbLogger.info('User settings found by language', {
        language,
        count: settings.length,
        duration: Date.now() - startTime,
      });

      return settings;
    } catch (error) {
      dbLogger.error('Error finding user settings by language', {
        error: error instanceof Error ? error.message : 'Unknown error',
        language,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Get settings by notification preference
   */
  static async findByNotificationPreference(emailNotifications: boolean, pushNotifications: boolean): Promise<UserSettings[]> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT * FROM user_settings WHERE email_notifications = $1 AND push_notifications = $2',
        [emailNotifications, pushNotifications]
      );

      const settings = result.rows;
      
      dbLogger.info('User settings found by notification preference', {
        emailNotifications,
        pushNotifications,
        count: settings.length,
        duration: Date.now() - startTime,
      });

      return settings;
    } catch (error) {
      dbLogger.error('Error finding user settings by notification preference', {
        error: error instanceof Error ? error.message : 'Unknown error',
        emailNotifications,
        pushNotifications,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Get user settings statistics
   */
  static async getStats(): Promise<{
    total: number;
    totalUsers: number;
    themeStats: Record<string, number>;
    languageStats: Record<string, number>;
    notificationStats: {
      emailEnabled: number;
      pushEnabled: number;
      bothEnabled: number;
      bothDisabled: number;
    };
  }> {
    const startTime = Date.now();
    
    try {
      const stats = await query(`
        SELECT 
          COUNT(*) as total,
          COUNT(DISTINCT user_id) as total_users,
          COUNT(CASE WHEN theme = 'light' THEN 1 END) as light_theme,
          COUNT(CASE WHEN theme = 'dark' THEN 1 END) as dark_theme,
          COUNT(CASE WHEN theme = 'auto' THEN 1 END) as auto_theme,
          COUNT(CASE WHEN language = 'en' THEN 1 END) as en_language,
          COUNT(CASE WHEN language = 'es' THEN 1 END) as es_language,
          COUNT(CASE WHEN language = 'fr' THEN 1 END) as fr_language,
          COUNT(CASE WHEN language = 'de' THEN 1 END) as de_language,
          COUNT(CASE WHEN email_notifications = true THEN 1 END) as email_enabled,
          COUNT(CASE WHEN push_notifications = true THEN 1 END) as push_enabled,
          COUNT(CASE WHEN email_notifications = true AND push_notifications = true THEN 1 END) as both_enabled,
          COUNT(CASE WHEN email_notifications = false AND push_notifications = false THEN 1 END) as both_disabled
        FROM user_settings
      `);

      const result = stats.rows[0];
      
      dbLogger.info('User settings statistics retrieved', {
        stats: result,
        duration: Date.now() - startTime,
      });

      return {
        total: parseInt(result.total),
        totalUsers: parseInt(result.total_users),
        themeStats: {
          light: parseInt(result.light_theme),
          dark: parseInt(result.dark_theme),
          auto: parseInt(result.auto_theme),
        },
        languageStats: {
          en: parseInt(result.en_language),
          es: parseInt(result.es_language),
          fr: parseInt(result.fr_language),
          de: parseInt(result.de_language),
        },
        notificationStats: {
          emailEnabled: parseInt(result.email_enabled),
          pushEnabled: parseInt(result.push_enabled),
          bothEnabled: parseInt(result.both_enabled),
          bothDisabled: parseInt(result.both_disabled),
        },
      };
    } catch (error) {
      dbLogger.error('Error getting user settings statistics', {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Get user settings with pagination
   */
  static async findMany(page: number = 1, limit: number = 20): Promise<{
    settings: UserSettings[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
      hasNext: boolean;
      hasPrev: boolean;
    };
  }> {
    const startTime = Date.now();
    
    try {
      const offset = (page - 1) * limit;

      // Get total count
      const countResult = await query(
        'SELECT COUNT(*) as total FROM user_settings'
      );
      const total = parseInt(countResult.rows[0].total);

      // Get settings
      const settingsResult = await query(
        `SELECT * FROM user_settings 
         ORDER BY created_at DESC 
         LIMIT $1 OFFSET $2`,
        [limit, offset]
      );

      const settings = settingsResult.rows;
      const totalPages = Math.ceil(total / limit);

      dbLogger.info('User settings retrieved with pagination', {
        total,
        page,
        limit,
        duration: Date.now() - startTime,
      });

      return {
        settings,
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
      dbLogger.error('Error getting user settings with pagination', {
        error: error instanceof Error ? error.message : 'Unknown error',
        page,
        limit,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }
}

export default UserSettingsModel;