import { query, getClient, transaction } from '@/database/connection';
import { UserSession } from '@/types';
import { logger, dbLogger } from '@/utils/logger';
import { v4 as uuidv4 } from 'uuid';

export class SessionModel {
  /**
   * Create a new user session
   */
  static async create(sessionData: Partial<UserSession>): Promise<UserSession> {
    const startTime = Date.now();
    
    try {
      const {
        user_id,
        refresh_token,
        user_agent,
        ip_address,
        expires_at,
      } = sessionData;

      const id = uuidv4();
      const now = new Date();

      const result = await query(
        `INSERT INTO user_sessions (
          id, user_id, refresh_token, user_agent, ip_address, 
          expires_at, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        RETURNING *`,
        [
          id,
          user_id,
          refresh_token,
          user_agent,
          ip_address,
          expires_at,
          now,
          now,
        ]
      );

      const session = result.rows[0];
      
      dbLogger.info('User session created successfully', {
        sessionId: session.id,
        userId: session.user_id,
        duration: Date.now() - startTime,
      });

      return session;
    } catch (error) {
      dbLogger.error('Error creating user session', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId: sessionData.user_id,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Find session by ID
   */
  static async findById(id: string): Promise<UserSession | null> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT * FROM user_sessions WHERE id = $1',
        [id]
      );

      const session = result.rows[0] || null;
      
      dbLogger.info('Session found by ID', {
        sessionId: id,
        found: !!session,
        duration: Date.now() - startTime,
      });

      return session;
    } catch (error) {
      dbLogger.error('Error finding session by ID', {
        error: error instanceof Error ? error.message : 'Unknown error',
        sessionId: id,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Find session by refresh token
   */
  static async findByRefreshToken(refreshToken: string): Promise<UserSession | null> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT * FROM user_sessions WHERE refresh_token = $1',
        [refreshToken]
      );

      const session = result.rows[0] || null;
      
      dbLogger.info('Session found by refresh token', {
        found: !!session,
        duration: Date.now() - startTime,
      });

      return session;
    } catch (error) {
      dbLogger.error('Error finding session by refresh token', {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Find all sessions for a user
   */
  static async findByUserId(userId: string): Promise<UserSession[]> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT * FROM user_sessions WHERE user_id = $1 ORDER BY created_at DESC',
        [userId]
      );

      const sessions = result.rows;
      
      dbLogger.info('User sessions found', {
        userId,
        count: sessions.length,
        duration: Date.now() - startTime,
      });

      return sessions;
    } catch (error) {
      dbLogger.error('Error finding user sessions', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Find active sessions for a user
   */
  static async findActiveByUserId(userId: string): Promise<UserSession[]> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT * FROM user_sessions WHERE user_id = $1 AND expires_at > $2 ORDER BY created_at DESC',
        [userId, new Date()]
      );

      const sessions = result.rows;
      
      dbLogger.info('Active user sessions found', {
        userId,
        count: sessions.length,
        duration: Date.now() - startTime,
      });

      return sessions;
    } catch (error) {
      dbLogger.error('Error finding active user sessions', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Update session
   */
  static async update(id: string, updateData: Partial<UserSession>): Promise<UserSession | null> {
    const startTime = Date.now();
    
    try {
      const client = await getClient();
      
      return await transaction(client, async (client) => {
        // Check if session exists
        const existingSession = await client.query(
          'SELECT * FROM user_sessions WHERE id = $1',
          [id]
        );

        if (existingSession.rows.length === 0) {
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
          return existingSession.rows[0];
        }

        // Add updated_at
        updateFields.push(`updated_at = $${paramIndex}`);
        params.push(new Date());

        const result = await client.query(
          `UPDATE user_sessions SET ${updateFields.join(', ')} WHERE id = $1 RETURNING *`,
          params
        );

        const session = result.rows[0];
        
        dbLogger.info('Session updated successfully', {
          sessionId: id,
          updatedFields: Object.keys(updateData),
          duration: Date.now() - startTime,
        });

        return session;
      });
    } catch (error) {
      dbLogger.error('Error updating session', {
        error: error instanceof Error ? error.message : 'Unknown error',
        sessionId: id,
        updateData,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Refresh session token
   */
  static async refreshToken(id: string, newRefreshToken: string, newExpiresAt: Date): Promise<boolean> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        `UPDATE user_sessions SET 
          refresh_token = $2, 
          expires_at = $3, 
          updated_at = $4
         WHERE id = $1`,
        [id, newRefreshToken, newExpiresAt, new Date()]
      );

      const updated = result.rowCount > 0;
      
      dbLogger.info('Session token refreshed', {
        sessionId: id,
        updated,
        duration: Date.now() - startTime,
      });

      return updated;
    } catch (error) {
      dbLogger.error('Error refreshing session token', {
        error: error instanceof Error ? error.message : 'Unknown error',
        sessionId: id,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Delete session by ID
   */
  static async delete(id: string): Promise<boolean> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'DELETE FROM user_sessions WHERE id = $1',
        [id]
      );

      const deleted = result.rowCount > 0;
      
      dbLogger.info('Session deleted', {
        sessionId: id,
        deleted,
        duration: Date.now() - startTime,
      });

      return deleted;
    } catch (error) {
      dbLogger.error('Error deleting session', {
        error: error instanceof Error ? error.message : 'Unknown error',
        sessionId: id,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Delete session by refresh token
   */
  static async deleteByRefreshToken(refreshToken: string): Promise<boolean> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'DELETE FROM user_sessions WHERE refresh_token = $1',
        [refreshToken]
      );

      const deleted = result.rowCount > 0;
      
      dbLogger.info('Session deleted by refresh token', {
        deleted,
        duration: Date.now() - startTime,
      });

      return deleted;
    } catch (error) {
      dbLogger.error('Error deleting session by refresh token', {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Delete all sessions for a user
   */
  static async deleteByUserId(userId: string): Promise<number> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'DELETE FROM user_sessions WHERE user_id = $1',
        [userId]
      );

      const deletedCount = result.rowCount;
      
      dbLogger.info('All user sessions deleted', {
        userId,
        deletedCount,
        duration: Date.now() - startTime,
      });

      return deletedCount;
    } catch (error) {
      dbLogger.error('Error deleting all user sessions', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Delete all sessions for a user except current session
   */
  static async deleteByUserIdExceptCurrent(userId: string, currentSessionId: string): Promise<number> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'DELETE FROM user_sessions WHERE user_id = $1 AND id != $2',
        [userId, currentSessionId]
      );

      const deletedCount = result.rowCount;
      
      dbLogger.info('User sessions deleted except current', {
        userId,
        currentSessionId,
        deletedCount,
        duration: Date.now() - startTime,
      });

      return deletedCount;
    } catch (error) {
      dbLogger.error('Error deleting user sessions except current', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        currentSessionId,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Clean up expired sessions
   */
  static async cleanupExpired(): Promise<number> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'DELETE FROM user_sessions WHERE expires_at < $1',
        [new Date()]
      );

      const deletedCount = result.rowCount;
      
      dbLogger.info('Expired sessions cleaned up', {
        deletedCount,
        duration: Date.now() - startTime,
      });

      return deletedCount;
    } catch (error) {
      dbLogger.error('Error cleaning up expired sessions', {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Check if session is expired
   */
  static async isExpired(id: string): Promise<boolean> {
    const startTime = Date.now();
    
    try {
      const result = await query(
        'SELECT expires_at FROM user_sessions WHERE id = $1',
        [id]
      );

      if (result.rows.length === 0) {
        return true; // Consider non-existent sessions as expired
      }

      const { expires_at } = result.rows[0];
      const isExpired = new Date(expires_at) < new Date();
      
      dbLogger.info('Session expiration checked', {
        sessionId: id,
        isExpired,
        duration: Date.now() - startTime,
      });

      return isExpired;
    } catch (error) {
      dbLogger.error('Error checking session expiration', {
        error: error instanceof Error ? error.message : 'Unknown error',
        sessionId: id,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Get session statistics
   */
  static async getStats(): Promise<{
    total: number;
    active: number;
    expired: number;
    totalUsers: number;
  }> {
    const startTime = Date.now();
    
    try {
      const stats = await query(`
        SELECT 
          COUNT(*) as total,
          COUNT(CASE WHEN expires_at > $1 THEN 1 END) as active,
          COUNT(CASE WHEN expires_at <= $1 THEN 1 END) as expired,
          COUNT(DISTINCT user_id) as total_users
        FROM user_sessions
      `, [new Date()]);

      const result = stats.rows[0];
      
      dbLogger.info('Session statistics retrieved', {
        stats: result,
        duration: Date.now() - startTime,
      });

      return {
        total: parseInt(result.total),
        active: parseInt(result.active),
        expired: parseInt(result.expired),
        totalUsers: parseInt(result.total_users),
      };
    } catch (error) {
      dbLogger.error('Error getting session statistics', {
        error: error instanceof Error ? error.message : 'Unknown error',
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }

  /**
   * Get sessions by user with pagination
   */
  static async getSessionsByUser(userId: string, page: number = 1, limit: number = 20): Promise<{
    sessions: UserSession[];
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
        'SELECT COUNT(*) as total FROM user_sessions WHERE user_id = $1',
        [userId]
      );
      const total = parseInt(countResult.rows[0].total);

      // Get sessions
      const sessionsResult = await query(
        `SELECT * FROM user_sessions 
         WHERE user_id = $1 
         ORDER BY created_at DESC 
         LIMIT $2 OFFSET $3`,
        [userId, limit, offset]
      );

      const sessions = sessionsResult.rows;
      const totalPages = Math.ceil(total / limit);

      dbLogger.info('User sessions retrieved with pagination', {
        userId,
        total,
        page,
        limit,
        duration: Date.now() - startTime,
      });

      return {
        sessions,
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
      dbLogger.error('Error getting user sessions with pagination', {
        error: error instanceof Error ? error.message : 'Unknown error',
        userId,
        page,
        limit,
        duration: Date.now() - startTime,
      });
      throw error;
    }
  }
}

export default SessionModel;