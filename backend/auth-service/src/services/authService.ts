import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomBytes } from 'crypto';
import { User } from '@/models/User';
import { logger } from '@/utils/logger';
import { ValidationError, AuthenticationError } from '@/middleware/errorHandler';
import { emailService } from './emailService';
import { redisClient } from '@/database/redis';

export interface RegisterData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}

export interface LoginResponse {
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: string;
  };
  accessToken: string;
  refreshToken: string;
  requires2FA?: boolean;
}

export interface ProfileData {
  firstName?: string;
  lastName?: string;
  email?: string;
}

class AuthService {
  /**
   * Register a new user
   */
  async register(data: RegisterData): Promise<LoginResponse> {
    try {
      // Check if user already exists
      const existingUser = await User.findOne({ email: data.email.toLowerCase() });
      if (existingUser) {
        throw new ValidationError('User with this email already exists');
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(data.password, 12);

      // Create user
      const user = await User.create({
        email: data.email.toLowerCase(),
        password: hashedPassword,
        firstName: data.firstName,
        lastName: data.lastName,
        role: 'user'
      });

      // Generate tokens
      const accessToken = this.generateAccessToken(user);
      const refreshToken = this.generateRefreshToken(user);

      // Store refresh token in Redis
      await this.storeRefreshToken(user._id.toString(), refreshToken);

      logger.info(`User registered successfully: ${user.email}`);

      return {
        user: {
          id: user._id.toString(),
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role
        },
        accessToken,
        refreshToken
      };
    } catch (error) {
      logger.error('Register service error:', error);
      throw error;
    }
  }

  /**
   * Login user
   */
  async login(email: string, password: string): Promise<LoginResponse> {
    try {
      // Find user
      const user = await User.findOne({ email: email.toLowerCase() });
      if (!user) {
        throw new AuthenticationError('Invalid email or password');
      }

      // Check password
      const isPasswordValid = await bcrypt.compare(password, user.password);
      if (!isPasswordValid) {
        throw new AuthenticationError('Invalid email or password');
      }

      // Check if user is active
      if (!user.isActive) {
        throw new AuthenticationError('Account is deactivated');
      }

      // Check if 2FA is required
      const twoFactor = await this.check2FAStatus(user._id.toString());
      const requires2FA = twoFactor?.enabled || false;

      // Generate tokens
      const accessToken = this.generateAccessToken(user);
      const refreshToken = this.generateRefreshToken(user);

      // Store refresh token in Redis
      await this.storeRefreshToken(user._id.toString(), refreshToken);

      logger.info(`User logged in successfully: ${user.email}`);

      return {
        user: {
          id: user._id.toString(),
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role
        },
        accessToken,
        refreshToken,
        requires2FA
      };
    } catch (error) {
      logger.error('Login service error:', error);
      throw error;
    }
  }

  /**
   * Forgot password
   */
  async forgotPassword(email: string): Promise<void> {
    try {
      const user = await User.findOne({ email: email.toLowerCase() });
      if (!user) {
        // Don't reveal if user exists or not
        logger.info(`Password reset requested for non-existent email: ${email}`);
        return;
      }

      // Generate reset token
      const resetToken = randomBytes(32).toString('hex');
      const resetTokenExpiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

      // Store reset token in Redis
      await redisClient.setex(`reset:${resetToken}`, 3600, user._id.toString());

      // Send reset email
      await emailService.sendPasswordResetEmail(user.email, resetToken);

      logger.info(`Password reset email sent to: ${user.email}`);
    } catch (error) {
      logger.error('Forgot password service error:', error);
      throw error;
    }
  }

  /**
   * Reset password
   */
  async resetPassword(token: string, newPassword: string): Promise<void> {
    try {
      // Get user ID from Redis
      const userId = await redisClient.get(`reset:${token}`);
      if (!userId) {
        throw new ValidationError('Invalid or expired reset token');
      }

      // Find user
      const user = await User.findById(userId);
      if (!user) {
        throw new ValidationError('User not found');
      }

      // Hash new password
      const hashedPassword = await bcrypt.hash(newPassword, 12);

      // Update password
      user.password = hashedPassword;
      await user.save();

      // Remove reset token from Redis
      await redisClient.del(`reset:${token}`);

      // Invalidate all refresh tokens for this user
      await this.invalidateUserTokens(userId);

      logger.info(`Password reset successfully for user: ${user.email}`);
    } catch (error) {
      logger.error('Reset password service error:', error);
      throw error;
    }
  }

  /**
   * Refresh access token
   */
  async refreshToken(refreshToken: string): Promise<{ accessToken: string; refreshToken: string }> {
    try {
      // Verify refresh token
      const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET || 'refresh-secret') as any;
      
      // Check if refresh token exists in Redis
      const storedToken = await redisClient.get(`refresh:${decoded.userId}`);
      if (!storedToken || storedToken !== refreshToken) {
        throw new AuthenticationError('Invalid refresh token');
      }

      // Find user
      const user = await User.findById(decoded.userId);
      if (!user || !user.isActive) {
        throw new AuthenticationError('User not found or inactive');
      }

      // Generate new tokens
      const newAccessToken = this.generateAccessToken(user);
      const newRefreshToken = this.generateRefreshToken(user);

      // Update refresh token in Redis
      await this.storeRefreshToken(user._id.toString(), newRefreshToken);

      logger.info(`Token refreshed for user: ${user.email}`);

      return {
        accessToken: newAccessToken,
        refreshToken: newRefreshToken
      };
    } catch (error) {
      logger.error('Refresh token service error:', error);
      throw error;
    }
  }

  /**
   * Logout user
   */
  async logout(userId: string, refreshToken?: string): Promise<void> {
    try {
      if (refreshToken) {
        // Remove specific refresh token
        await redisClient.del(`refresh:${userId}:${refreshToken}`);
      } else {
        // Remove all refresh tokens for user
        await this.invalidateUserTokens(userId);
      }

      logger.info(`User logged out: ${userId}`);
    } catch (error) {
      logger.error('Logout service error:', error);
      throw error;
    }
  }

  /**
   * Get user profile
   */
  async getProfile(userId: string): Promise<any> {
    try {
      const user = await User.findById(userId).select('-password');
      if (!user) {
        throw new ValidationError('User not found');
      }

      return {
        id: user._id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
        isActive: user.isActive,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
      };
    } catch (error) {
      logger.error('Get profile service error:', error);
      throw error;
    }
  }

  /**
   * Update user profile
   */
  async updateProfile(userId: string, data: ProfileData): Promise<any> {
    try {
      const user = await User.findById(userId);
      if (!user) {
        throw new ValidationError('User not found');
      }

      // Check if email is being changed and if it's already taken
      if (data.email && data.email !== user.email) {
        const existingUser = await User.findOne({ email: data.email.toLowerCase() });
        if (existingUser) {
          throw new ValidationError('Email is already taken');
        }
        user.email = data.email.toLowerCase();
      }

      // Update other fields
      if (data.firstName) user.firstName = data.firstName;
      if (data.lastName) user.lastName = data.lastName;

      await user.save();

      logger.info(`Profile updated for user: ${user.email}`);

      return this.getProfile(userId);
    } catch (error) {
      logger.error('Update profile service error:', error);
      throw error;
    }
  }

  /**
   * Change password
   */
  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    try {
      const user = await User.findById(userId);
      if (!user) {
        throw new ValidationError('User not found');
      }

      // Verify current password
      const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.password);
      if (!isCurrentPasswordValid) {
        throw new ValidationError('Current password is incorrect');
      }

      // Hash new password
      const hashedNewPassword = await bcrypt.hash(newPassword, 12);

      // Update password
      user.password = hashedNewPassword;
      await user.save();

      // Invalidate all refresh tokens for this user
      await this.invalidateUserTokens(userId);

      logger.info(`Password changed for user: ${user.email}`);
    } catch (error) {
      logger.error('Change password service error:', error);
      throw error;
    }
  }

  /**
   * Check 2FA status for user
   */
  private async check2FAStatus(userId: string): Promise<any> {
    try {
      const { TwoFactorAuth } = await import('@/models/TwoFactorAuth');
      return await TwoFactorAuth.findOne({ userId, enabled: true });
    } catch (error) {
      logger.error('Check 2FA status error:', error);
      return null;
    }
  }

  /**
   * Generate access token
   */
  private generateAccessToken(user: any): string {
    return jwt.sign(
      {
        id: user._id,
        email: user.email,
        role: user.role
      },
      process.env.JWT_SECRET || 'secret',
      { expiresIn: '15m' }
    );
  }

  /**
   * Generate refresh token
   */
  private generateRefreshToken(user: any): string {
    return jwt.sign(
      {
        userId: user._id,
        email: user.email
      },
      process.env.JWT_REFRESH_SECRET || 'refresh-secret',
      { expiresIn: '7d' }
    );
  }

  /**
   * Store refresh token in Redis
   */
  private async storeRefreshToken(userId: string, refreshToken: string): Promise<void> {
    const key = `refresh:${userId}:${refreshToken}`;
    await redisClient.setex(key, 7 * 24 * 60 * 60, '1'); // 7 days
  }

  /**
   * Invalidate all tokens for user
   */
  private async invalidateUserTokens(userId: string): Promise<void> {
    const pattern = `refresh:${userId}:*`;
    const keys = await redisClient.keys(pattern);
    if (keys.length > 0) {
      await redisClient.del(...keys);
    }
  }
}

export const authService = new AuthService();
export default authService;