import { query, getClient, transaction } from '@/database/connection';
import { PasswordReset } from '@/types';
import { logger, dbLogger } from '@/utils/logger';
import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';

export class PasswordResetModel {
  /**
   * Create a new password reset request
   */
  static async create(resetData: Partial<PasswordReset>): Promise<PasswordReset> {
    const startTime = Date.now();
    
    try {
      const {
        email,
        token,
        expires_at,
      } = resetData;

      const id = uuidv4();
      const now = new Date();

      const result = await query(
        `INSERT INTO password_resets (
          id, email, token, expires_at, used, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *`,
        [
          id,
          email?.toLowerCase(),
          token,
          expires_at,
          false, // used
          now,
        ]
      );

      const reset = result.rows[0];
      
      dbLogger.info('Password reset request created successfully', {
        resetId: reset.id,
        email: reset.email,
        duration: Date.now() - startTime,
      });

      return reset;
    } catch (error) {
      dbLogger.error('Error creating password reset request', {
        error: error instanceof Error ? error.message : 'Unknown error',
        email: resetData.email,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Find password reset by ID
   */
  static async findById(id: string): Promise<PasswordReset | null> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT * FROM password_resets WHERE id = $1',
        [id]
      );

      const reset = result.rows[0] || null;
      
      dbLogger.info('Password reset found by ID', {
        resetId: id,
        found: !!reset,
        duration: Date.now() - startTime,
      });

      return reset;
    } catch (error) {
      dbLogger.error('Error finding password reset by ID', {
        error: error instanceof Error ? error.message : 'Unknown error',
        resetId: id,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Find password reset by token
   */
  static async findByToken(token: string): Promise<PasswordReset | null> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT * FROM password_resets WHERE token = $1',
        [token]
      );

      const reset = result.rows[0] || null;
      
      dbLogger.info('Password reset found by token', {
        found: !!reset,
        duration: Date.now() - startTime,
      });

      return reset;
    } catch (error) {
      dbLogger.error('Error finding password reset by token', {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Find password reset by email
   */
  static async findByEmail(email: string): Promise<PasswordReset[]> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT * FROM password_resets WHERE email = $1 ORDER BY created_at DESC',
        [email.toLowerCase()]
      );

      const resets = result.rows;
      
      dbLogger.info('Password resets found by email', {
        email: email.toLowerCase(),
        count: resets.length,
        duration: Date.now() - startTime,
      });

      return resets;
    } catch (error) {
      dbLogger.error('Error finding password resets by email', {
        error: error instanceof Error ? error.message : 'Unknown error',
        email: email.toLowerCase(),
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Find active password reset by email
   */
  static async findActiveByEmail(email: string): Promise<PasswordReset | null> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT * FROM password_resets WHERE email = $1 AND used = false AND expires_at > $2 ORDER BY created_at DESC LIMIT 1',
        [email.toLowerCase(), new Date()]
      );

      const reset = result.rows[0] || null;
      
      dbLogger.info('Active password reset found by email', {
        email: email.toLowerCase(),
        found: !!reset,
        duration: Date.now() - startTime,
      });

      return reset;
    } catch (error) {
      dbLogger.error('Error finding active password reset by email', {
        error: error instanceof Error ? error.message : 'Unknown error',
        email: email.toLowerCase(),
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Update password reset
   */
  static async update(id: string, updateData: Partial<PasswordReset>): Promise<PasswordReset | null> {
    const startTime = Date.now();
    
    try {
      const client = await getClient();
      
      return await transaction(client, async (client) => {
        // Check if reset exists
        const existingReset = await client.query(
          'SELECT * FROM password_resets WHERE id = $1',
          [id]
        );

        if (existingReset.rows.length === 0) {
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
          return existingReset.rows[0];
        }

        const result = await client.query(
          `UPDATE password_resets SET ${updateFields.join(', ')} WHERE id = $1 RETURNING *`,
          params
        );

        const reset = result.rows[0];
        
        dbLogger.info('Password reset updated successfully', {
          resetId: id,
          updatedFields: Object.keys(updateData),
          duration: Date.now() - startTime,
        });

        return reset;
      });
    } catch (error) {
      dbLogger.error('Error updating password reset', {
        error: error instanceof Error ? error.message : 'Unknown error',
        resetId: id,
        updateData,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Mark password reset as used
   */
  static async markAsUsed(id: string): Promise<boolean> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'UPDATE password_resets SET used = true WHERE id = $1',
        [id]
      );

      const updated = result.rowCount > 0;
      
      dbLogger.info('Password reset marked as used', {
        resetId: id,
        updated,
        duration: Date.now() - startTime,
      });

      return updated;
    } catch (error) {
      dbLogger.error('Error marking password reset as used', {
        error: error instanceof Error ? error.message : 'Unknown error',
        resetId: id,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Delete password reset by ID
   */
  static async delete(id: string): Promise<boolean> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'DELETE FROM password_resets WHERE id = $1',
        [id]
      );

      const deleted = result.rowCount > 0;
      
      dbLogger.info('Password reset deleted', {
        resetId: id,
        deleted,
        duration: Date.now() - startTime,
      });

      return deleted;
    } catch (error) {
      dbLogger.error('Error deleting password reset', {
        error: error instanceof Error ? error.message : 'Unknown error',
        resetId: id,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Delete password reset by token
   */
  static async deleteByToken(token: string): Promise<boolean> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'DELETE FROM password_resets WHERE token = $1',
        [token]
      );

      const deleted = result.rowCount > 0;
      
      dbLogger.info('Password reset deleted by token', {
        deleted,
        duration: Date.now() - startTime,
      });

      return deleted;
    } catch (error) {
      dbLogger.error('Error deleting password reset by token', {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Delete all password resets for an email
   */
  static async deleteByEmail(email: string): Promise<number> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'DELETE FROM password_resets WHERE email = $1',
        [email.toLowerCase()]
      );

      const deletedCount = result.rowCount;
      
      dbLogger.info('All password resets deleted for email', {
        email: email.toLowerCase(),
        deletedCount,
        duration: Date.now() - startTime,
      });

      return deletedCount;
    } catch (error) {
      dbLogger.error('Error deleting password resets by email', {
        error: error instanceof Error ? error.message : 'Unknown error',
        email: email.toLowerCase(),
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Clean up expired password resets
   */
  static async cleanupExpired(): Promise<number> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'DELETE FROM password_resets WHERE expires_at < $1',
        [new Date()]
      );

      const deletedCount = result.rowCount;
      
      dbLogger.info('Expired password resets cleaned up', {
        deletedCount,
        duration: Date.now() - startTime,
      });

      return deletedCount;
    } catch (error) {
      dbLogger.error('Error cleaning up expired password resets', {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Clean up used password resets
   */
  static async cleanupUsed(): Promise<number> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'DELETE FROM password_resets WHERE used = true',
        []
      );

      const deletedCount = result.rowCount;
      
      dbLogger.info('Used password resets cleaned up', {
        deletedCount,
        duration: Date.now() - startTime,
      });

      return deletedCount;
    } catch (error) {
      dbLogger.error('Error cleaning up used password resets', {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Check if password reset is expired
   */
  static async isExpired(id: string): Promise<boolean> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT expires_at FROM password_resets WHERE id = $1',
        [id]
      );

      if (result.rows.length === 0) {
        return true; // Consider non-existent resets as expired
      }

      const { expires_at } = result.rows[0];
      const isExpired = new Date(expires_at) < new Date();
      
      dbLogger.info('Password reset expiration checked', {
        resetId: id,
        isExpired,
        duration: Date.now() - startTime,
      });

      return isExpired;
    } catch (error) {
      dbLogger.error('Error checking password reset expiration', {
        error: error instanceof Error ? error.message : 'Unknown error',
        resetId: id,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Check if password reset is used
   */
  static async isUsed(id: string): Promise<boolean> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT used FROM password_resets WHERE id = $1',
        [id]
      );

      if (result.rows.length === 0) {
        return true; // Consider non-existent resets as used
      }

      const { used } = result.rows[0];
      
      dbLogger.info('Password reset usage checked', {
        resetId: id,
        isUsed: used,
        duration: Date.now() - startTime,
      });

      return used;
    } catch (error) {
      dbLogger.error('Error checking password reset usage', {
        error: error instanceof Error ? error.message : 'Unknown error',
        resetId: id,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Generate a secure reset token
   */
  static generateToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Create a password reset request
   */
  static async createResetRequest(email: string, expiresInMinutes: number = 60): Promise<PasswordReset> {
    const startTime = Date.now();
    
    try {
      // Delete any existing active resets for this email
      await this.deleteByEmail(email);

      // Generate new token
      const token = this.generateToken();
      const expiresAt = new Date(Date.now() + expiresInMinutes * 60 * 1000);

      // Create new reset request
      const reset = await this.create({
        email,
        token,
        expires_at: expiresAt,
      });

      dbLogger.info('Password reset request created', {
        email: email.toLowerCase(),
        expiresInMinutes,
        duration: Date.now() - startTime,
      });

      return reset;
    } catch (error) {
      dbLogger.error('Error creating password reset request', {
        error: error instanceof Error ? error.message : 'Unknown error',
        email: email.toLowerCase(),
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Validate password reset token
   */
  static async validateToken(token: string): Promise<{
    isValid: boolean;
    reset: PasswordReset | null;
    error?: string;
  }> {
    const startTime = Date.now();
    
    try {
      const reset = await this.findByToken(token);

      if (!reset) {
        return {
          isValid: false,
          reset: null,
          error: 'Invalid reset token',
        };
      }

      if (reset.used) {
        return {
          isValid: false,
          reset: null,
          error: 'Reset token has already been used',
        };
      }

      if (new Date(reset.expires_at) < new Date()) {
        return {
          isValid: false,
          reset: null,
          error: 'Reset token has expired',
        };
      }

      dbLogger.info('Password reset token validated', {
        isValid: true,
        duration: Date.now() - startTime,
      });

      return {
        isValid: true,
        reset,
      };
    } catch (error) {
      dbLogger.error('Error validating password reset token', {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Get password reset statistics
   */
  static async getStats(): Promise<{
    total: number;
    used: number;
    unused: number;
    expired: number;
    active: number;
  }> {
    const startTime = Date.now();
    
    try {
      const stats = await query(`
        SELECT 
          COUNT(*) as total,
          COUNT(CASE WHEN used = true THEN 1 END) as used,
          COUNT(CASE WHEN used = false THEN 1 END) as unused,
          COUNT(CASE WHEN expires_at < $1 THEN 1 END) as expired,
          COUNT(CASE WHEN used = false AND expires_at > $1 THEN 1 END) as active
        FROM password_resets
      `, [new Date()]);

      const result = stats.rows[0];
      
      dbLogger.info('Password reset statistics retrieved', {
        stats: result,
        duration: Date.now() - startTime,
      });

      return {
        total: parseInt(result.total),
        used: parseInt(result.used),
        unused: parseInt(result.unused),
        expired: parseInt(result.expired),
        active: parseInt(result.active),
      };
    } catch (error) {
      dbLogger.error('Error getting password reset statistics', {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Get password resets by email with pagination
   */
  static async getResetsByEmail(email: string, page: number = 1, limit: number = 20): Promise<{
    resets: PasswordReset[];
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
        'SELECT COUNT(*) as total FROM password_resets WHERE email = $1',
        [email.toLowerCase()]
      );
      const total = parseInt(countResult.rows[0].total);

      // Get resets
      const resetsResult = await query(
        `SELECT * FROM password_resets 
         WHERE email = $1 
         ORDER BY created_at DESC 
         LIMIT $2 OFFSET $3`,
        [email.toLowerCase(), limit, offset]
      );

      const resets = resetsResult.rows;
      const totalPages = Math.ceil(total / limit);

      dbLogger.info('Password resets retrieved with pagination', {
        email: email.toLowerCase(),
        total,
        page,
        limit,
        duration: Date.now() - startTime,
      });

      return {
        resets,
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
      dbLogger.error('Error getting password resets with pagination', {
        error: error instanceof Error ? error.message : 'Unknown error',
        email: email.toLowerCase(),
        page,
        limit,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }
}

export default PasswordResetModel;