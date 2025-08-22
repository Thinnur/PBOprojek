import { query, getClient, transaction } from '@/database/connection';
import { EmailVerification } from '@/types';
import { logger, dbLogger } from '@/utils/logger';
import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';

export class EmailVerificationModel {
  /**
   * Create a new email verification request
   */
  static async create(verificationData: Partial<EmailVerification>): Promise<EmailVerification> {
    const startTime = Date.now();
    
    try {
      const {
        email,
        token,
        expires_at,
      } = verificationData;

      const id = uuidv4();
      const now = new Date();

      const result = await query(
        `INSERT INTO email_verifications (
          id, email, token, expires_at, verified, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *`,
        [
          id,
          email?.toLowerCase(),
          token,
          expires_at,
          false, // verified
          now,
        ]
      );

      const verification = result.rows[0];
      
      dbLogger.info('Email verification request created successfully', {
        verificationId: verification.id,
        email: verification.email,
        duration: Date.now() - startTime,
      });

      return verification;
    } catch (error) {
      dbLogger.error('Error creating email verification request', {
        error: error instanceof Error ? error.message : 'Unknown error',
        email: verificationData.email,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Find email verification by ID
   */
  static async findById(id: string): Promise<EmailVerification | null> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT * FROM email_verifications WHERE id = $1',
        [id]
      );

      const verification = result.rows[0] || null;
      
      dbLogger.info('Email verification found by ID', {
        verificationId: id,
        found: !!verification,
        duration: Date.now() - startTime,
      });

      return verification;
    } catch (error) {
      dbLogger.error('Error finding email verification by ID', {
        error: error instanceof Error ? error.message : 'Unknown error',
        verificationId: id,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Find email verification by token
   */
  static async findByToken(token: string): Promise<EmailVerification | null> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT * FROM email_verifications WHERE token = $1',
        [token]
      );

      const verification = result.rows[0] || null;
      
      dbLogger.info('Email verification found by token', {
        found: !!verification,
        duration: Date.now() - startTime,
      });

      return verification;
    } catch (error) {
      dbLogger.error('Error finding email verification by token', {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Find email verification by email
   */
  static async findByEmail(email: string): Promise<EmailVerification[]> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT * FROM email_verifications WHERE email = $1 ORDER BY created_at DESC',
        [email.toLowerCase()]
      );

      const verifications = result.rows;
      
      dbLogger.info('Email verifications found by email', {
        email: email.toLowerCase(),
        count: verifications.length,
        duration: Date.now() - startTime,
      });

      return verifications;
    } catch (error) {
      dbLogger.error('Error finding email verifications by email', {
        error: error instanceof Error ? error.message : 'Unknown error',
        email: email.toLowerCase(),
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Find active email verification by email
   */
  static async findActiveByEmail(email: string): Promise<EmailVerification | null> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT * FROM email_verifications WHERE email = $1 AND verified = false AND expires_at > $2 ORDER BY created_at DESC LIMIT 1',
        [email.toLowerCase(), new Date()]
      );

      const verification = result.rows[0] || null;
      
      dbLogger.info('Active email verification found by email', {
        email: email.toLowerCase(),
        found: !!verification,
        duration: Date.now() - startTime,
      });

      return verification;
    } catch (error) {
      dbLogger.error('Error finding active email verification by email', {
        error: error instanceof Error ? error.message : 'Unknown error',
        email: email.toLowerCase(),
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Update email verification
   */
  static async update(id: string, updateData: Partial<EmailVerification>): Promise<EmailVerification | null> {
    const startTime = Date.now();
    
    try {
      const client = await getClient();
      
      return await transaction(client, async (client) => {
        // Check if verification exists
        const existingVerification = await client.query(
          'SELECT * FROM email_verifications WHERE id = $1',
          [id]
        );

        if (existingVerification.rows.length === 0) {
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
          return existingVerification.rows[0];
        }

        const result = await client.query(
          `UPDATE email_verifications SET ${updateFields.join(', ')} WHERE id = $1 RETURNING *`,
          params
        );

        const verification = result.rows[0];
        
        dbLogger.info('Email verification updated successfully', {
          verificationId: id,
          updatedFields: Object.keys(updateData),
          duration: Date.now() - startTime,
        });

        return verification;
      });
    } catch (error) {
      dbLogger.error('Error updating email verification', {
        error: error instanceof Error ? error.message : 'Unknown error',
        verificationId: id,
        updateData,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Mark email verification as verified
   */
  static async markAsVerified(id: string): Promise<boolean> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'UPDATE email_verifications SET verified = true WHERE id = $1',
        [id]
      );

      const updated = result.rowCount > 0;
      
      dbLogger.info('Email verification marked as verified', {
        verificationId: id,
        updated,
        duration: Date.now() - startTime,
      });

      return updated;
    } catch (error) {
      dbLogger.error('Error marking email verification as verified', {
        error: error instanceof Error ? error.message : 'Unknown error',
        verificationId: id,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Delete email verification by ID
   */
  static async delete(id: string): Promise<boolean> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'DELETE FROM email_verifications WHERE id = $1',
        [id]
      );

      const deleted = result.rowCount > 0;
      
      dbLogger.info('Email verification deleted', {
        verificationId: id,
        deleted,
        duration: Date.now() - startTime,
      });

      return deleted;
    } catch (error) {
      dbLogger.error('Error deleting email verification', {
        error: error instanceof Error ? error.message : 'Unknown error',
        verificationId: id,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Delete email verification by token
   */
  static async deleteByToken(token: string): Promise<boolean> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'DELETE FROM email_verifications WHERE token = $1',
        [token]
      );

      const deleted = result.rowCount > 0;
      
      dbLogger.info('Email verification deleted by token', {
        deleted,
        duration: Date.now() - startTime,
      });

      return deleted;
    } catch (error) {
      dbLogger.error('Error deleting email verification by token', {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Delete all email verifications for an email
   */
  static async deleteByEmail(email: string): Promise<number> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'DELETE FROM email_verifications WHERE email = $1',
        [email.toLowerCase()]
      );

      const deletedCount = result.rowCount;
      
      dbLogger.info('All email verifications deleted for email', {
        email: email.toLowerCase(),
        deletedCount,
        duration: Date.now() - startTime,
      });

      return deletedCount;
    } catch (error) {
      dbLogger.error('Error deleting email verifications by email', {
        error: error instanceof Error ? error.message : 'Unknown error',
        email: email.toLowerCase(),
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Clean up expired email verifications
   */
  static async cleanupExpired(): Promise<number> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'DELETE FROM email_verifications WHERE expires_at < $1',
        [new Date()]
      );

      const deletedCount = result.rowCount;
      
      dbLogger.info('Expired email verifications cleaned up', {
        deletedCount,
        duration: Date.now() - startTime,
      });

      return deletedCount;
    } catch (error) {
      dbLogger.error('Error cleaning up expired email verifications', {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Clean up verified email verifications
   */
  static async cleanupVerified(): Promise<number> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'DELETE FROM email_verifications WHERE verified = true',
        []
      );

      const deletedCount = result.rowCount;
      
      dbLogger.info('Verified email verifications cleaned up', {
        deletedCount,
        duration: Date.now() - startTime,
      });

      return deletedCount;
    } catch (error) {
      dbLogger.error('Error cleaning up verified email verifications', {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Check if email verification is expired
   */
  static async isExpired(id: string): Promise<boolean> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT expires_at FROM email_verifications WHERE id = $1',
        [id]
      );

      if (result.rows.length === 0) {
        return true; // Consider non-existent verifications as expired
      }

      const { expires_at } = result.rows[0];
      const isExpired = new Date(expires_at) < new Date();
      
      dbLogger.info('Email verification expiration checked', {
        verificationId: id,
        isExpired,
        duration: Date.now() - startTime,
      });

      return isExpired;
    } catch (error) {
      dbLogger.error('Error checking email verification expiration', {
        error: error instanceof Error ? error.message : 'Unknown error',
        verificationId: id,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Check if email verification is verified
   */
  static async isVerified(id: string): Promise<boolean> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT verified FROM email_verifications WHERE id = $1',
        [id]
      );

      if (result.rows.length === 0) {
        return false; // Consider non-existent verifications as not verified
      }

      const { verified } = result.rows[0];
      
      dbLogger.info('Email verification status checked', {
        verificationId: id,
        isVerified: verified,
        duration: Date.now() - startTime,
      });

      return verified;
    } catch (error) {
      dbLogger.error('Error checking email verification status', {
        error: error instanceof Error ? error.message : 'Unknown error',
        verificationId: id,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Generate a secure verification token
   */
  static generateToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Create an email verification request
   */
  static async createVerificationRequest(email: string, expiresInMinutes: number = 1440): Promise<EmailVerification> {
    const startTime = Date.now();
    
    try {
      // Delete any existing active verifications for this email
      await this.deleteByEmail(email);

      // Generate new token
      const token = this.generateToken();
      const expiresAt = new Date(Date.now() + expiresInMinutes * 60 * 1000);

      // Create new verification request
      const verification = await this.create({
        email,
        token,
        expires_at: expiresAt,
      });

      dbLogger.info('Email verification request created', {
        email: email.toLowerCase(),
        expiresInMinutes,
        duration: Date.now() - startTime,
      });

      return verification;
    } catch (error) {
      dbLogger.error('Error creating email verification request', {
        error: error instanceof Error ? error.message : 'Unknown error',
        email: email.toLowerCase(),
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Validate email verification token
   */
  static async validateToken(token: string): Promise<{
    isValid: boolean;
    verification: EmailVerification | null;
    error?: string;
  }> {
    const startTime = Date.now();
    
    try {
      const verification = await this.findByToken(token);

      if (!verification) {
        return {
          isValid: false,
          verification: null,
          error: 'Invalid verification token',
        };
      }

      if (verification.verified) {
        return {
          isValid: false,
          verification: null,
          error: 'Email has already been verified',
        };
      }

      if (new Date(verification.expires_at) < new Date()) {
        return {
          isValid: false,
          verification: null,
          error: 'Verification token has expired',
        };
      }

      dbLogger.info('Email verification token validated', {
        isValid: true,
        duration: Date.now() - startTime,
      });

      return {
        isValid: true,
        verification,
      };
    } catch (error) {
      dbLogger.error('Error validating email verification token', {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Get email verification statistics
   */
  static async getStats(): Promise<{
    total: number;
    verified: number;
    unverified: number;
    expired: number;
    active: number;
  }> {
    const startTime = Date.now();
    
    try {
      const stats = await query(`
        SELECT 
          COUNT(*) as total,
          COUNT(CASE WHEN verified = true THEN 1 END) as verified,
          COUNT(CASE WHEN verified = false THEN 1 END) as unverified,
          COUNT(CASE WHEN expires_at < $1 THEN 1 END) as expired,
          COUNT(CASE WHEN verified = false AND expires_at > $1 THEN 1 END) as active
        FROM email_verifications
      `, [new Date()]);

      const result = stats.rows[0];
      
      dbLogger.info('Email verification statistics retrieved', {
        stats: result,
        duration: Date.now() - startTime,
      });

      return {
        total: parseInt(result.total),
        verified: parseInt(result.verified),
        unverified: parseInt(result.unverified),
        expired: parseInt(result.expired),
        active: parseInt(result.active),
      };
    } catch (error) {
      dbLogger.error('Error getting email verification statistics', {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Get email verifications by email with pagination
   */
  static async getVerificationsByEmail(email: string, page: number = 1, limit: number = 20): Promise<{
    verifications: EmailVerification[];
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
        'SELECT COUNT(*) as total FROM email_verifications WHERE email = $1',
        [email.toLowerCase()]
      );
      const total = parseInt(countResult.rows[0].total);

      // Get verifications
      const verificationsResult = await query(
        `SELECT * FROM email_verifications 
         WHERE email = $1 
         ORDER BY created_at DESC 
         LIMIT $2 OFFSET $3`,
        [email.toLowerCase(), limit, offset]
      );

      const verifications = verificationsResult.rows;
      const totalPages = Math.ceil(total / limit);

      dbLogger.info('Email verifications retrieved with pagination', {
        email: email.toLowerCase(),
        total,
        page,
        limit,
        duration: Date.now() - startTime,
      });

      return {
        verifications,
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
      dbLogger.error('Error getting email verifications with pagination', {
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

export default EmailVerificationModel;