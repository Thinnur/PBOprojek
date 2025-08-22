import { query, getClient, transaction } from '@/database/connection';
import { TwoFactorSecret, TwoFactorBackupCode } from '@/types';
import { logger, dbLogger } from '@/utils/logger';
import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';

export class TwoFactorSecretModel {
  /**
   * Create a new two-factor secret
   */
  static async create(secretData: Partial<TwoFactorSecret>): Promise<TwoFactorSecret> {
    const startTime = Date.now();
    
    try {
      const {
        user_id,
        secret,
        backup_codes,
      } = secretData;

      const id = uuidv4();
      const now = new Date();

      const result = await query(
        `INSERT INTO two_factor_secrets (
          id, user_id, secret, backup_codes, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *`,
        [
          id,
          user_id,
          secret,
          JSON.stringify(backup_codes || []),
          now,
          now,
        ]
      );

      const twoFactorSecret = result.rows[0];
      
      // Parse backup_codes back to array
      if (twoFactorSecret.backup_codes) {
        twoFactorSecret.backup_codes = JSON.parse(twoFactorSecret.backup_codes);
      }
      
      dbLogger.info('Two-factor secret created successfully', {
        secretId: twoFactorSecret.id,
        userId: twoFactorSecret.user_id,
        duration: Date.now() - startTime,
      });

      return twoFactorSecret;
    } catch (error) {
      dbLogger.error('Error creating two-factor secret', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId: secretData.user_id,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Find two-factor secret by ID
   */
  static async findById(id: string): Promise<TwoFactorSecret | null> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT * FROM two_factor_secrets WHERE id = $1',
        [id]
      );

      const twoFactorSecret = result.rows[0] || null;
      
      // Parse backup_codes if exists
      if (twoFactorSecret?.backup_codes) {
        twoFactorSecret.backup_codes = JSON.parse(twoFactorSecret.backup_codes);
      }
      
      dbLogger.info('Two-factor secret found by ID', {
        secretId: id,
        found: !!twoFactorSecret,
        duration: Date.now() - startTime,
      });

      return twoFactorSecret;
    } catch (error) {
      dbLogger.error('Error finding two-factor secret by ID', {
        error: error instanceof Error ? error.message : 'Unknown error',
        secretId: id,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Find two-factor secret by user ID
   */
  static async findByUserId(userId: string): Promise<TwoFactorSecret | null> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT * FROM two_factor_secrets WHERE user_id = $1',
        [userId]
      );

      const twoFactorSecret = result.rows[0] || null;
      
      // Parse backup_codes if exists
      if (twoFactorSecret?.backup_codes) {
        twoFactorSecret.backup_codes = JSON.parse(twoFactorSecret.backup_codes);
      }
      
      dbLogger.info('Two-factor secret found by user ID', {
        userId,
        found: !!twoFactorSecret,
        duration: Date.now() - startTime,
      });

      return twoFactorSecret;
    } catch (error) {
      dbLogger.error('Error finding two-factor secret by user ID', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Update two-factor secret
   */
  static async update(id: string, updateData: Partial<TwoFactorSecret>): Promise<TwoFactorSecret | null> {
    const startTime = Date.now();
    
    try {
      const client = await getClient();
      
      return await transaction(client, async (client) => {
        // Check if secret exists
        const existingSecret = await client.query(
          'SELECT * FROM two_factor_secrets WHERE id = $1',
          [id]
        );

        if (existingSecret.rows.length === 0) {
          return null;
        }

        // Build update query
        const updateFields: string[] = [];
        const params: any[] = [id];
        let paramIndex = 2;

        Object.entries(updateData).forEach(([key, value]) => {
          if (value !== undefined && key !== 'id') {
            if (key === 'backup_codes' && Array.isArray(value)) {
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
          const existing = existingSecret.rows[0];
          if (existing.backup_codes) {
            existing.backup_codes = JSON.parse(existing.backup_codes);
          }
          return existing;
        }

        // Add updated_at
        updateFields.push(`updated_at = $${paramIndex}`);
        params.push(new Date());

        const result = await client.query(
          `UPDATE two_factor_secrets SET ${updateFields.join(', ')} WHERE id = $1 RETURNING *`,
          params
        );

        const twoFactorSecret = result.rows[0];
        
        // Parse backup_codes if exists
        if (twoFactorSecret.backup_codes) {
          twoFactorSecret.backup_codes = JSON.parse(twoFactorSecret.backup_codes);
        }
        
        dbLogger.info('Two-factor secret updated successfully', {
          secretId: id,
          updatedFields: Object.keys(updateData),
          duration: Date.now() - startTime,
        });

        return twoFactorSecret;
      });
    } catch (error) {
      dbLogger.error('Error updating two-factor secret', {
        error: error instanceof Error ? error.message : 'Unknown error',
        secretId: id,
        updateData,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Update backup codes
   */
  static async updateBackupCodes(id: string, backupCodes: string[]): Promise<boolean> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        `UPDATE two_factor_secrets SET 
          backup_codes = $2, 
          updated_at = $3
         WHERE id = $1`,
        [id, JSON.stringify(backupCodes), new Date()]
      );

      const updated = result.rowCount > 0;
      
      dbLogger.info('Two-factor backup codes updated', {
        secretId: id,
        updated,
        codesCount: backupCodes.length,
        duration: Date.now() - startTime,
      });

      return updated;
    } catch (error) {
      dbLogger.error('Error updating two-factor backup codes', {
        error: error instanceof Error ? error.message : 'Unknown error',
        secretId: id,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Delete two-factor secret by ID
   */
  static async delete(id: string): Promise<boolean> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'DELETE FROM two_factor_secrets WHERE id = $1',
        [id]
      );

      const deleted = result.rowCount > 0;
      
      dbLogger.info('Two-factor secret deleted', {
        secretId: id,
        deleted,
        duration: Date.now() - startTime,
      });

      return deleted;
    } catch (error) {
      dbLogger.error('Error deleting two-factor secret', {
        error: error instanceof Error ? error.message : 'Unknown error',
        secretId: id,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Delete two-factor secret by user ID
   */
  static async deleteByUserId(userId: string): Promise<boolean> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'DELETE FROM two_factor_secrets WHERE user_id = $1',
        [userId]
      );

      const deleted = result.rowCount > 0;
      
      dbLogger.info('Two-factor secret deleted by user ID', {
        userId,
        deleted,
        duration: Date.now() - startTime,
      });

      return deleted;
    } catch (error) {
      dbLogger.error('Error deleting two-factor secret by user ID', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Check if two-factor secret exists for user
   */
  static async exists(userId: string): Promise<boolean> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT id FROM two_factor_secrets WHERE user_id = $1',
        [userId]
      );

      const exists = result.rows.length > 0;
      
      dbLogger.info('Two-factor secret existence checked', {
        userId,
        exists,
        duration: Date.now() - startTime,
      });

      return exists;
    } catch (error) {
      dbLogger.error('Error checking two-factor secret existence', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Generate a secure secret
   */
  static generateSecret(): string {
    return crypto.randomBytes(32).toString('base32');
  }

  /**
   * Generate backup codes
   */
  static generateBackupCodes(count: number = 10): string[] {
    const codes: string[] = [];
    for (let i = 0; i < count; i++) {
      const code = crypto.randomBytes(5).toString('hex').toUpperCase();
      codes.push(code);
    }
    return codes;
  }

  /**
   * Create two-factor secret with backup codes
   */
  static async createWithBackupCodes(userId: string, secret?: string): Promise<TwoFactorSecret> {
    const startTime = Date.now();
    
    try {
      // Delete any existing secret for this user
      await this.deleteByUserId(userId);

      // Generate secret and backup codes
      const generatedSecret = secret || this.generateSecret();
      const backupCodes = this.generateBackupCodes();

      // Create new secret
      const twoFactorSecret = await this.create({
        user_id: userId,
        secret: generatedSecret,
        backup_codes: backupCodes,
      });

      dbLogger.info('Two-factor secret created with backup codes', {
        userId,
        codesCount: backupCodes.length,
        duration: Date.now() - startTime,
      });

      return twoFactorSecret;
    } catch (error) {
      dbLogger.error('Error creating two-factor secret with backup codes', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Regenerate backup codes
   */
  static async regenerateBackupCodes(userId: string, count: number = 10): Promise<string[]> {
    const startTime = Date.now();
    
    try {
      const secret = await this.findByUserId(userId);
      if (!secret) {
        throw new Error('Two-factor secret not found for user');
      }

      const newBackupCodes = this.generateBackupCodes(count);
      await this.updateBackupCodes(secret.id, newBackupCodes);

      dbLogger.info('Two-factor backup codes regenerated', {
        userId,
        codesCount: newBackupCodes.length,
        duration: Date.now() - startTime,
      });

      return newBackupCodes;
    } catch (error) {
      dbLogger.error('Error regenerating two-factor backup codes', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Validate backup code
   */
  static async validateBackupCode(userId: string, code: string): Promise<boolean> {
    const startTime = Date.now();
    
    try {
      const secret = await this.findByUserId(userId);
      if (!secret) {
        return false;
      }

      const isValid = secret.backup_codes.includes(code.toUpperCase());
      
      dbLogger.info('Two-factor backup code validated', {
        userId,
        isValid,
        duration: Date.now() - startTime,
      });

      return isValid;
    } catch (error) {
      dbLogger.error('Error validating two-factor backup code', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Use backup code (remove it from the list)
   */
  static async useBackupCode(userId: string, code: string): Promise<boolean> {
    const startTime = Date.now();
    
    try {
      const secret = await this.findByUserId(userId);
      if (!secret) {
        return false;
      }

      const codeIndex = secret.backup_codes.indexOf(code.toUpperCase());
      if (codeIndex === -1) {
        return false;
      }

      // Remove the used code
      const updatedCodes = secret.backup_codes.filter((_, index) => index !== codeIndex);
      await this.updateBackupCodes(secret.id, updatedCodes);

      dbLogger.info('Two-factor backup code used', {
        userId,
        remainingCodes: updatedCodes.length,
        duration: Date.now() - startTime,
      });

      return true;
    } catch (error) {
      dbLogger.error('Error using two-factor backup code', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Get two-factor secret statistics
   */
  static async getStats(): Promise<{
    total: number;
    totalUsers: number;
  }> {
    const startTime = Date.now();
    
    try {
      const stats = await query(`
        SELECT 
          COUNT(*) as total,
          COUNT(DISTINCT user_id) as total_users
        FROM two_factor_secrets
      `);

      const result = stats.rows[0];
      
      dbLogger.info('Two-factor secret statistics retrieved', {
        stats: result,
        duration: Date.now() - startTime,
      });

      return {
        total: parseInt(result.total),
        totalUsers: parseInt(result.total_users),
      };
    } catch (error) {
      dbLogger.error('Error getting two-factor secret statistics', {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }
}

export default TwoFactorSecretModel;