import passport from 'passport';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { Strategy as GitHubStrategy } from 'passport-github2';
import { query, getClient, transaction } from '@/database/connection';
import { logger, authLogger } from '@/utils/logger';
import { oauthConfig } from '@/config';
import { 
  OAuthAccount, 
  AuthUser, 
  AuthResponse,
  JWTPayload 
} from '@/types';
import { 
  AuthenticationError, 
  NotFoundError, 
  ConflictError 
} from '@/middleware/errorHandler';
import { authService } from './authService';
import { emailService } from './emailService';

class OAuthService {
  private providers: Map<string, any> = new Map();

  constructor() {
    this.initializeStrategies();
  }

  /**
   * Initialize OAuth strategies
   */
  private initializeStrategies(): void {
    // Google OAuth Strategy
    if (oauthConfig.google.clientID && oauthConfig.google.clientSecret) {
      passport.use(new GoogleStrategy({
        clientID: oauthConfig.google.clientID,
        clientSecret: oauthConfig.google.clientSecret,
        callbackURL: oauthConfig.google.callbackURL,
        scope: ['profile', 'email'],
      }, this.handleGoogleCallback.bind(this)));

      this.providers.set('google', {
        name: 'Google',
        displayName: 'Google',
        enabled: true,
        clientID: oauthConfig.google.clientID,
        callbackURL: oauthConfig.google.callbackURL,
      });
    }

    // GitHub OAuth Strategy
    if (oauthConfig.github.clientID && oauthConfig.github.clientSecret) {
      passport.use(new GitHubStrategy({
        clientID: oauthConfig.github.clientID,
        clientSecret: oauthConfig.github.clientSecret,
        callbackURL: oauthConfig.github.callbackURL,
        scope: ['user:email'],
      }, this.handleGitHubCallback.bind(this)));

      this.providers.set('github', {
        name: 'GitHub',
        displayName: 'GitHub',
        enabled: true,
        clientID: oauthConfig.github.clientID,
        callbackURL: oauthConfig.github.callbackURL,
      });
    }

    logger.info('OAuth strategies initialized', { 
      providers: Array.from(this.providers.keys()) 
    });
  }

  /**
   * Handle Google OAuth callback
   */
  private async handleGoogleCallback(
    accessToken: string,
    refreshToken: string,
    profile: any,
    done: any
  ): Promise<void> {
    try {
      const email = profile.emails?.[0]?.value;
      if (!email) {
        return done(new AuthenticationError('Email not provided by Google'));
      }

      const oauthData = {
        provider: 'google',
        providerUserId: profile.id,
        email,
        firstName: profile.name?.givenName || '',
        lastName: profile.name?.familyName || '',
        avatarUrl: profile.photos?.[0]?.value,
        accessToken,
        refreshToken,
        profileData: profile._json,
      };

      const result = await this.processOAuthCallback(oauthData);
      done(null, result);
    } catch (error) {
      logger.error('Google OAuth callback failed', { error: error instanceof Error ? error.message : 'Unknown error' });
      done(error);
    }
  }

  /**
   * Handle GitHub OAuth callback
   */
  private async handleGitHubCallback(
    accessToken: string,
    refreshToken: string,
    profile: any,
    done: any
  ): Promise<void> {
    try {
      const email = profile.emails?.[0]?.value;
      if (!email) {
        return done(new AuthenticationError('Email not provided by GitHub'));
      }

      const oauthData = {
        provider: 'github',
        providerUserId: profile.id,
        email,
        firstName: profile.displayName?.split(' ')[0] || '',
        lastName: profile.displayName?.split(' ').slice(1).join(' ') || '',
        avatarUrl: profile.photos?.[0]?.value,
        accessToken,
        refreshToken,
        profileData: profile._json,
      };

      const result = await this.processOAuthCallback(oauthData);
      done(null, result);
    } catch (error) {
      logger.error('GitHub OAuth callback failed', { error: error instanceof Error ? error.message : 'Unknown error' });
      done(error);
    }
  }

  /**
   * Process OAuth callback
   */
  private async processOAuthCallback(oauthData: {
    provider: string;
    providerUserId: string;
    email: string;
    firstName: string;
    lastName: string;
    avatarUrl?: string;
    accessToken: string;
    refreshToken?: string;
    profileData: any;
  }): Promise<AuthResponse> {
    const client = await getClient();
    
    return await transaction(client, async (client) => {
      // Check if OAuth account already exists
      const existingOAuthAccount = await this.getOAuthAccount(
        oauthData.provider, 
        oauthData.providerUserId
      );

      if (existingOAuthAccount) {
        // Update OAuth account
        await this.updateOAuthAccount(existingOAuthAccount.id, {
          access_token: oauthData.accessToken,
          refresh_token: oauthData.refreshToken,
          profile_data: oauthData.profileData,
          updated_at: new Date(),
        });

        // Get user
        const user = await this.getUserById(existingOAuthAccount.user_id);
        if (!user) {
          throw new NotFoundError('User not found');
        }

        // Generate tokens
        const { accessToken, refreshToken } = await this.generateTokens(user);

        // Create session
        await this.createSession(user.id, refreshToken);

        authLogger.info('OAuth login successful', {
          userId: user.id,
          email: user.email,
          provider: oauthData.provider,
        });

        return {
          user: this.sanitizeUser(user),
          access_token: accessToken,
          refresh_token: refreshToken,
          expires_in: 3600, // 1 hour
          token_type: 'Bearer',
        };
      }

      // Check if user with this email exists
      const existingUser = await this.getUserByEmail(oauthData.email);
      
      if (existingUser) {
        // Link OAuth account to existing user
        await this.createOAuthAccount({
          user_id: existingUser.id,
          provider: oauthData.provider,
          provider_user_id: oauthData.providerUserId,
          access_token: oauthData.accessToken,
          refresh_token: oauthData.refreshToken,
          profile_data: oauthData.profileData,
        });

        // Generate tokens
        const { accessToken, refreshToken } = await this.generateTokens(existingUser);

        // Create session
        await this.createSession(existingUser.id, refreshToken);

        authLogger.info('OAuth account linked to existing user', {
          userId: existingUser.id,
          email: existingUser.email,
          provider: oauthData.provider,
        });

        return {
          user: this.sanitizeUser(existingUser),
          access_token: accessToken,
          refresh_token: refreshToken,
          expires_in: 3600, // 1 hour
          token_type: 'Bearer',
        };
      }

      // Create new user
      const newUser = await this.createUser({
        email: oauthData.email,
        first_name: oauthData.firstName,
        last_name: oauthData.lastName,
        avatar_url: oauthData.avatarUrl,
        email_verified: true, // OAuth emails are typically verified
        two_factor_enabled: false,
        role: 'user',
      });

      // Create OAuth account
      await this.createOAuthAccount({
        user_id: newUser.id,
        provider: oauthData.provider,
        provider_user_id: oauthData.providerUserId,
        access_token: oauthData.accessToken,
        refresh_token: oauthData.refreshToken,
        profile_data: oauthData.profileData,
      });

      // Generate tokens
      const { accessToken, refreshToken } = await this.generateTokens(newUser);

      // Create session
      await this.createSession(newUser.id, refreshToken);

      // Send welcome email
      await emailService.sendWelcomeEmail(newUser.email, newUser.first_name);

      authLogger.info('New user created via OAuth', {
        userId: newUser.id,
        email: newUser.email,
        provider: oauthData.provider,
      });

      return {
        user: this.sanitizeUser(newUser),
        access_token: accessToken,
        refresh_token: refreshToken,
        expires_in: 3600, // 1 hour
        token_type: 'Bearer',
      };
    });
  }

  /**
   * Get available OAuth providers
   */
  getProviders(): Array<{
    name: string;
    displayName: string;
    enabled: boolean;
    linked?: boolean;
  }> {
    return Array.from(this.providers.values()).map(provider => ({
      name: provider.name,
      displayName: provider.displayName,
      enabled: provider.enabled,
    }));
  }

  /**
   * Get user's linked OAuth accounts
   */
  async getUserOAuthAccounts(userId: string): Promise<OAuthAccount[]> {
    try {
      const result = await query(
        'SELECT * FROM oauth_accounts WHERE user_id = $1 ORDER BY created_at DESC',
        [userId]
      );

      return result.rows;
    } catch (error) {
      logger.error('Get user OAuth accounts failed', { userId, error: error instanceof Error ? error.message : 'Unknown error' });
      throw error;
    }
  }

  /**
   * Link OAuth account to user
   */
  async linkOAuthAccount(userId: string, provider: string, accessToken: string): Promise<OAuthAccount> {
    try {
      logger.info('Linking OAuth account', { userId, provider });

      // Verify user exists
      const user = await this.getUserById(userId);
      if (!user) {
        throw new NotFoundError('User not found');
      }

      // Get provider profile
      const profile = await this.getProviderProfile(provider, accessToken);
      
      // Check if OAuth account already exists
      const existingAccount = await this.getOAuthAccount(provider, profile.id);
      if (existingAccount) {
        throw new ConflictError('OAuth account already linked to another user');
      }

      // Create OAuth account
      const oauthAccount = await this.createOAuthAccount({
        user_id: userId,
        provider,
        provider_user_id: profile.id,
        access_token: accessToken,
        profile_data: profile,
      });

      authLogger.info('OAuth account linked successfully', {
        userId,
        provider,
        providerUserId: profile.id,
      });

      return oauthAccount;
    } catch (error) {
      logger.error('Link OAuth account failed', { userId, provider, error: error instanceof Error ? error.message : 'Unknown error' });
      throw error;
    }
  }

  /**
   * Unlink OAuth account
   */
  async unlinkOAuthAccount(userId: string, provider: string): Promise<boolean> {
    try {
      logger.info('Unlinking OAuth account', { userId, provider });

      const result = await query(
        'DELETE FROM oauth_accounts WHERE user_id = $1 AND provider = $2',
        [userId, provider]
      );

      if (result.rowCount > 0) {
        authLogger.info('OAuth account unlinked successfully', { userId, provider });
        return true;
      }

      return false;
    } catch (error) {
      logger.error('Unlink OAuth account failed', { userId, provider, error: error instanceof Error ? error.message : 'Unknown error' });
      throw error;
    }
  }

  /**
   * Get provider profile
   */
  private async getProviderProfile(provider: string, accessToken: string): Promise<any> {
    // This is a simplified implementation
    // In a real application, you would make API calls to the provider
    // to get the user profile information
    
    switch (provider) {
      case 'google':
        // Make API call to Google
        return { id: 'google_user_id', email: 'user@gmail.com' };
      case 'github':
        // Make API call to GitHub
        return { id: 'github_user_id', email: 'user@github.com' };
      default:
        throw new Error(`Unsupported provider: ${provider}`);
    }
  }

  // Database operations

  private async getOAuthAccount(provider: string, providerUserId: string): Promise<OAuthAccount | null> {
    const result = await query(
      'SELECT * FROM oauth_accounts WHERE provider = $1 AND provider_user_id = $2',
      [provider, providerUserId]
    );

    return result.rows[0] || null;
  }

  private async createOAuthAccount(data: {
    user_id: string;
    provider: string;
    provider_user_id: string;
    access_token?: string;
    refresh_token?: string;
    profile_data?: any;
  }): Promise<OAuthAccount> {
    const result = await query(
      `INSERT INTO oauth_accounts (
        user_id, provider, provider_user_id, access_token, refresh_token, 
        profile_data, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *`,
      [
        data.user_id,
        data.provider,
        data.provider_user_id,
        data.access_token,
        data.refresh_token,
        data.profile_data ? JSON.stringify(data.profile_data) : null,
        new Date(),
        new Date(),
      ]
    );

    return result.rows[0];
  }

  private async updateOAuthAccount(id: string, updates: Partial<OAuthAccount>): Promise<void> {
    const updateFields: string[] = [];
    const queryParams: any[] = [];
    let paramIndex = 1;

    Object.entries(updates).forEach(([key, value]) => {
      if (value !== undefined) {
        updateFields.push(`${key} = $${paramIndex++}`);
        queryParams.push(value);
      }
    });

    if (updateFields.length === 0) {
      return;
    }

    updateFields.push(`updated_at = CURRENT_TIMESTAMP`);
    queryParams.push(id);

    await query(
      `UPDATE oauth_accounts 
       SET ${updateFields.join(', ')}
       WHERE id = $${paramIndex}`,
      queryParams
    );
  }

  private async getUserById(id: string): Promise<AuthUser | null> {
    const result = await query('SELECT * FROM users WHERE id = $1', [id]);
    return result.rows[0] || null;
  }

  private async getUserByEmail(email: string): Promise<AuthUser | null> {
    const result = await query('SELECT * FROM users WHERE email = $1', [email]);
    return result.rows[0] || null;
  }

  private async createUser(userData: Partial<AuthUser>): Promise<AuthUser> {
    const result = await query(
      `INSERT INTO users (
        email, first_name, last_name, avatar_url, email_verified, 
        two_factor_enabled, role, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *`,
      [
        userData.email,
        userData.first_name,
        userData.last_name,
        userData.avatar_url,
        userData.email_verified,
        userData.two_factor_enabled,
        userData.role,
        new Date(),
        new Date(),
      ]
    );

    return result.rows[0];
  }

  private async generateTokens(user: AuthUser): Promise<{ accessToken: string; refreshToken: string }> {
    // This would use the same token generation logic as authService
    // For now, returning placeholder tokens
    return {
      accessToken: 'access_token_placeholder',
      refreshToken: 'refresh_token_placeholder',
    };
  }

  private async createSession(userId: string, refreshToken: string): Promise<void> {
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
    
    await query(
      `INSERT INTO user_sessions (user_id, refresh_token, expires_at, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [userId, refreshToken, expiresAt, new Date(), new Date()]
    );
  }

  private sanitizeUser(user: AuthUser): Omit<AuthUser, 'password_hash'> {
    const { password_hash, ...sanitizedUser } = user;
    return sanitizedUser;
  }
}

export const oauthService = new OAuthService();
export default oauthService;