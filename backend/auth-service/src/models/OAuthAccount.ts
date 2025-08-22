import { query, getClient, transaction } from '@/database/connection';
import { OAuthAccount } from '@/types';
import { logger, dbLogger } from '@/utils/logger';
import { v4 as uuidv4 } from 'uuid';

export class OAuthAccountModel {
  /**
   * Create a new OAuth account
   */
  static async create(oauthData: Partial<OAuthAccount>): Promise<OAuthAccount> {
    const startTime = Date.now();
    
    try {
      const {
        user_id,
        provider,
        provider_user_id,
        access_token,
        refresh_token,
        expires_at,
        profile_data,
      } = oauthData;

      const id = uuidv4();
      const now = new Date();

      const result = await query(
        `INSERT INTO oauth_accounts (
          id, user_id, provider, provider_user_id, access_token, 
          refresh_token, expires_at, profile_data, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING *`,
        [
          id,
          user_id,
          provider,
          provider_user_id,
          access_token,
          refresh_token,
          expires_at,
          profile_data ? JSON.stringify(profile_data) : null,
          now,
          now,
        ]
      );

      const oauthAccount = result.rows[0];
      
      // Parse profile_data back to object
      if (oauthAccount.profile_data) {
        oauthAccount.profile_data = JSON.parse(oauthAccount.profile_data);
      }
      
      dbLogger.info('OAuth account created successfully', {
        oauthId: oauthAccount.id,
        userId: oauthAccount.user_id,
        provider: oauthAccount.provider,
        duration: Date.now() - startTime,
      });

      return oauthAccount;
    } catch (error) {
      dbLogger.error('Error creating OAuth account', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId: oauthData.user_id,
        provider: oauthData.provider,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Find OAuth account by ID
   */
  static async findById(id: string): Promise<OAuthAccount | null> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT * FROM oauth_accounts WHERE id = $1',
        [id]
      );

      const oauthAccount = result.rows[0] || null;
      
      // Parse profile_data if exists
      if (oauthAccount?.profile_data) {
        oauthAccount.profile_data = JSON.parse(oauthAccount.profile_data);
      }
      
      dbLogger.info('OAuth account found by ID', {
        oauthId: id,
        found: !!oauthAccount,
        duration: Date.now() - startTime,
      });

      return oauthAccount;
    } catch (error) {
      dbLogger.error('Error finding OAuth account by ID', {
        error: error instanceof Error ? error.message : 'Unknown error',
        oauthId: id,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Find OAuth account by provider and provider user ID
   */
  static async findByProviderAndProviderUserId(provider: string, providerUserId: string): Promise<OAuthAccount | null> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT * FROM oauth_accounts WHERE provider = $1 AND provider_user_id = $2',
        [provider, providerUserId]
      );

      const oauthAccount = result.rows[0] || null;
      
      // Parse profile_data if exists
      if (oauthAccount?.profile_data) {
        oauthAccount.profile_data = JSON.parse(oauthAccount.profile_data);
      }
      
      dbLogger.info('OAuth account found by provider and provider user ID', {
        provider,
        providerUserId,
        found: !!oauthAccount,
        duration: Date.now() - startTime,
      });

      return oauthAccount;
    } catch (error) {
      dbLogger.error('Error finding OAuth account by provider and provider user ID', {
        error: error instanceof Error ? error.message : 'Unknown error',
        provider,
        providerUserId,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Find OAuth accounts by user ID
   */
  static async findByUserId(userId: string): Promise<OAuthAccount[]> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT * FROM oauth_accounts WHERE user_id = $1 ORDER BY created_at DESC',
        [userId]
      );

      const oauthAccounts = result.rows.map(account => {
        if (account.profile_data) {
          account.profile_data = JSON.parse(account.profile_data);
        }
        return account;
      });
      
      dbLogger.info('OAuth accounts found by user ID', {
        userId,
        count: oauthAccounts.length,
        duration: Date.now() - startTime,
      });

      return oauthAccounts;
    } catch (error) {
      dbLogger.error('Error finding OAuth accounts by user ID', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Find OAuth account by user ID and provider
   */
  static async findByUserIdAndProvider(userId: string, provider: string): Promise<OAuthAccount | null> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT * FROM oauth_accounts WHERE user_id = $1 AND provider = $2',
        [userId, provider]
      );

      const oauthAccount = result.rows[0] || null;
      
      // Parse profile_data if exists
      if (oauthAccount?.profile_data) {
        oauthAccount.profile_data = JSON.parse(oauthAccount.profile_data);
      }
      
      dbLogger.info('OAuth account found by user ID and provider', {
        userId,
        provider,
        found: !!oauthAccount,
        duration: Date.now() - startTime,
      });

      return oauthAccount;
    } catch (error) {
      dbLogger.error('Error finding OAuth account by user ID and provider', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        provider,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Update OAuth account
   */
  static async update(id: string, updateData: Partial<OAuthAccount>): Promise<OAuthAccount | null> {
    const startTime = Date.now();
    
    try {
      const client = await getClient();
      
      return await transaction(client, async (client) => {
        // Check if OAuth account exists
        const existingOAuth = await client.query(
          'SELECT * FROM oauth_accounts WHERE id = $1',
          [id]
        );

        if (existingOAuth.rows.length === 0) {
          return null;
        }

        // Build update query
        const updateFields: string[] = [];
        const params: any[] = [id];
        let paramIndex = 2;

        Object.entries(updateData).forEach(([key, value]) => {
          if (value !== undefined && key !== 'id') {
            if (key === 'profile_data' && value) {
              updateFields.push(`${key} = $${paramIndex}`);
              params.push(JSON.stringify(value));
            } else {
              updateFields.push(`${key} = $${paramIndex}`);
              params.push(value);
            }
            paramIndex++;
          }
        });

        if (updateFields.length === 0) {
          const existing = existingOAuth.rows[0];
          if (existing.profile_data) {
            existing.profile_data = JSON.parse(existing.profile_data);
          }
          return existing;
        }

        // Add updated_at
        updateFields.push(`updated_at = $${paramIndex}`);
        params.push(new Date());

        const result = await client.query(
          `UPDATE oauth_accounts SET ${updateFields.join(', ')} WHERE id = $1 RETURNING *`,
          params
        );

        const oauthAccount = result.rows[0];
        
        // Parse profile_data if exists
        if (oauthAccount.profile_data) {
          oauthAccount.profile_data = JSON.parse(oauthAccount.profile_data);
        }
        
        dbLogger.info('OAuth account updated successfully', {
          oauthId: id,
          updatedFields: Object.keys(updateData),
          duration: Date.now() - startTime,
        });

        return oauthAccount;
      });
    } catch (error) {
      dbLogger.error('Error updating OAuth account', {
        error: error instanceof Error ? error.message : 'Unknown error',
        oauthId: id,
        updateData,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Update OAuth tokens
   */
  static async updateTokens(id: string, accessToken: string, refreshToken?: string, expiresAt?: Date): Promise<boolean> {
    const startTime = Date.now();
    
    try {
      const updateFields: string[] = ['access_token = $2', 'updated_at = $3'];
      const params: any[] = [id, accessToken, new Date()];
      let paramIndex = 4;

      if (refreshToken) {
        updateFields.push(`refresh_token = $${paramIndex}`);
        params.push(refreshToken);
        paramIndex++;
      }

      if (expiresAt) {
        updateFields.push(`expires_at = $${paramIndex}`);
        params.push(expiresAt);
        paramIndex++;
      }

      const result = await query(
        `UPDATE oauth_accounts SET ${updateFields.join(', ')} WHERE id = $1`,
        params
      );

      const updated = result.rowCount > 0;
      
      dbLogger.info('OAuth tokens updated', {
        oauthId: id,
        updated,
        duration: Date.now() - startTime,
      });

      return updated;
    } catch (error) {
      dbLogger.error('Error updating OAuth tokens', {
        error: error instanceof Error ? error.message : 'Unknown error',
        oauthId: id,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Delete OAuth account by ID
   */
  static async delete(id: string): Promise<boolean> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'DELETE FROM oauth_accounts WHERE id = $1',
        [id]
      );

      const deleted = result.rowCount > 0;
      
      dbLogger.info('OAuth account deleted', {
        oauthId: id,
        deleted,
        duration: Date.now() - startTime,
      });

      return deleted;
    } catch (error) {
      dbLogger.error('Error deleting OAuth account', {
        error: error instanceof Error ? error.message : 'Unknown error',
        oauthId: id,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Delete OAuth account by user ID and provider
   */
  static async deleteByUserIdAndProvider(userId: string, provider: string): Promise<boolean> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'DELETE FROM oauth_accounts WHERE user_id = $1 AND provider = $2',
        [userId, provider]
      );

      const deleted = result.rowCount > 0;
      
      dbLogger.info('OAuth account deleted by user ID and provider', {
        userId,
        provider,
        deleted,
        duration: Date.now() - startTime,
      });

      return deleted;
    } catch (error) {
      dbLogger.error('Error deleting OAuth account by user ID and provider', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        provider,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Delete all OAuth accounts for a user
   */
  static async deleteByUserId(userId: string): Promise<number> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'DELETE FROM oauth_accounts WHERE user_id = $1',
        [userId]
      );

      const deletedCount = result.rowCount;
      
      dbLogger.info('All OAuth accounts deleted for user', {
        userId,
        deletedCount,
        duration: Date.now() - startTime,
      });

      return deletedCount;
    } catch (error) {
      dbLogger.error('Error deleting OAuth accounts by user ID', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Check if OAuth account exists
   */
  static async exists(userId: string, provider: string): Promise<boolean> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT id FROM oauth_accounts WHERE user_id = $1 AND provider = $2',
        [userId, provider]
      );

      const exists = result.rows.length > 0;
      
      dbLogger.info('OAuth account existence checked', {
        userId,
        provider,
        exists,
        duration: Date.now() - startTime,
      });

      return exists;
    } catch (error) {
      dbLogger.error('Error checking OAuth account existence', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        provider,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Check if OAuth account is linked
   */
  static async isLinked(userId: string, provider: string): Promise<boolean> {
    return await this.exists(userId, provider);
  }

  /**
   * Get OAuth account statistics
   */
  static async getStats(): Promise<{
    total: number;
    google: number;
    github: number;
    totalUsers: number;
  }> {
    const startTime = Date.now();
    
    try {
      const stats = await query(`
        SELECT 
          COUNT(*) as total,
          COUNT(CASE WHEN provider = 'google' THEN 1 END) as google,
          COUNT(CASE WHEN provider = 'github' THEN 1 END) as github,
          COUNT(DISTINCT user_id) as total_users
        FROM oauth_accounts
      `);

      const result = stats.rows[0];
      
      dbLogger.info('OAuth account statistics retrieved', {
        stats: result,
        duration: Date.now() - startTime,
      });

      return {
        total: parseInt(result.total),
        google: parseInt(result.google),
        github: parseInt(result.github),
        totalUsers: parseInt(result.total_users),
      };
    } catch (error) {
      dbLogger.error('Error getting OAuth account statistics', {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Get OAuth accounts by user with pagination
   */
  static async getOAuthAccountsByUser(userId: string, page: number = 1, limit: number = 20): Promise<{
    oauthAccounts: OAuthAccount[];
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
        'SELECT COUNT(*) as total FROM oauth_accounts WHERE user_id = $1',
        [userId]
      );
      const total = parseInt(countResult.rows[0].total);

      // Get OAuth accounts
      const oauthAccountsResult = await query(
        `SELECT * FROM oauth_accounts 
         WHERE user_id = $1 
         ORDER BY created_at DESC 
         LIMIT $2 OFFSET $3`,
        [userId, limit, offset]
      );

      const oauthAccounts = oauthAccountsResult.rows.map(account => {
        if (account.profile_data) {
          account.profile_data = JSON.parse(account.profile_data);
        }
        return account;
      });
      
      const totalPages = Math.ceil(total / limit);

      dbLogger.info('OAuth accounts retrieved with pagination', {
        userId,
        total,
        page,
        limit,
        duration: Date.now() - startTime,
      });

      return {
        oauthAccounts,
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
      dbLogger.error('Error getting OAuth accounts with pagination', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        page,
        limit,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Get linked providers for a user
   */
  static async getLinkedProviders(userId: string): Promise<string[]> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT provider FROM oauth_accounts WHERE user_id = $1',
        [userId]
      );

      const providers = result.rows.map(row => row.provider);
      
      dbLogger.info('Linked providers retrieved', {
        userId,
        providers,
        duration: Date.now() - startTime,
      });

      return providers;
    } catch (error) {
      dbLogger.error('Error getting linked providers', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }
}

export default OAuthAccountModel;