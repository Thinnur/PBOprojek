import { Request, Response } from 'express';
import { validationResult } from 'express-validator';
import passport from 'passport';
import { oauthService } from '@/services/oauthService';
import { logger } from '@/utils/logger';
import { 
  ValidationError, 
  createSuccessResponse 
} from '@/middleware/errorHandler';
import { oauthSchemas } from '@/validators';

class OAuthController {
  /**
   * Get available OAuth providers
   * GET /api/oauth/providers
   */
  async getProviders(req: Request, res: Response): Promise<void> {
    try {
      const providers = oauthService.getProviders();
      
      res.status(200).json(createSuccessResponse('Providers retrieved successfully', { providers }));
    } catch (error) {
      logger.error('Get OAuth providers controller error:', error);
      throw error;
    }
  }

  /**
   * Initiate Google OAuth
   * GET /api/oauth/google
   */
  async initiateGoogleOAuth(req: Request, res: Response): Promise<void> {
    try {
      passport.authenticate('google', { scope: ['profile', 'email'] })(req, res, (err) => {
        if (err) {
          logger.error('Google OAuth initiation error:', err);
          throw err;
        }
      });
    } catch (error) {
      logger.error('Initiate Google OAuth controller error:', error);
      throw error;
    }
  }

  /**
   * Handle Google OAuth callback
   * GET /api/oauth/google/callback
   */
  async handleGoogleCallback(req: Request, res: Response): Promise<void> {
    try {
      passport.authenticate('google', { session: false }, async (err, user, info) => {
        if (err) {
          logger.error('Google OAuth callback error:', err);
          throw err;
        }

        if (!user) {
          throw new ValidationError('Google OAuth authentication failed');
        }

        // Redirect to frontend with tokens
        const redirectUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/oauth/callback?success=true&access_token=${user.access_token}&refresh_token=${user.refresh_token}`;
        res.redirect(redirectUrl);
      })(req, res);
    } catch (error) {
      logger.error('Handle Google OAuth callback controller error:', error);
      const redirectUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/oauth/callback?success=false&error=${encodeURIComponent(error instanceof Error ? error.message : 'Unknown error')}`;
      res.redirect(redirectUrl);
    }
  }

  /**
   * Initiate GitHub OAuth
   * GET /api/oauth/github
   */
  async initiateGitHubOAuth(req: Request, res: Response): Promise<void> {
    try {
      passport.authenticate('github', { scope: ['user:email'] })(req, res, (err) => {
        if (err) {
          logger.error('GitHub OAuth initiation error:', err);
          throw err;
        }
      });
    } catch (error) {
      logger.error('Initiate GitHub OAuth controller error:', error);
      throw error;
    }
  }

  /**
   * Handle GitHub OAuth callback
   * GET /api/oauth/github/callback
   */
  async handleGitHubCallback(req: Request, res: Response): Promise<void> {
    try {
      passport.authenticate('github', { session: false }, async (err, user, info) => {
        if (err) {
          logger.error('GitHub OAuth callback error:', err);
          throw err;
        }

        if (!user) {
          throw new ValidationError('GitHub OAuth authentication failed');
        }

        // Redirect to frontend with tokens
        const redirectUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/oauth/callback?success=true&access_token=${user.access_token}&refresh_token=${user.refresh_token}`;
        res.redirect(redirectUrl);
      })(req, res);
    } catch (error) {
      logger.error('Handle GitHub OAuth callback controller error:', error);
      const redirectUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/oauth/callback?success=false&error=${encodeURIComponent(error instanceof Error ? error.message : 'Unknown error')}`;
      res.redirect(redirectUrl);
    }
  }

  /**
   * Get user's linked OAuth accounts
   * GET /api/oauth/accounts
   */
  async getUserOAuthAccounts(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        throw new ValidationError('User not authenticated');
      }

      const accounts = await oauthService.getUserOAuthAccounts(userId);
      
      res.status(200).json(createSuccessResponse('OAuth accounts retrieved successfully', { accounts }));
    } catch (error) {
      logger.error('Get user OAuth accounts controller error:', error);
      throw error;
    }
  }

  /**
   * Link OAuth account to user
   * POST /api/oauth/link/:provider
   */
  async linkOAuthAccount(req: Request, res: Response): Promise<void> {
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

      const { provider } = req.params;
      const { access_token } = oauthSchemas.linkOAuth.parse(req.body);
      
      const account = await oauthService.linkOAuthAccount(userId, provider, access_token);
      
      res.status(200).json(createSuccessResponse('OAuth account linked successfully', { account }));
    } catch (error) {
      logger.error('Link OAuth account controller error:', error);
      throw error;
    }
  }

  /**
   * Unlink OAuth account from user
   * DELETE /api/oauth/unlink/:provider
   */
  async unlinkOAuthAccount(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        throw new ValidationError('User not authenticated');
      }

      const { provider } = req.params;
      
      const unlinked = await oauthService.unlinkOAuthAccount(userId, provider);
      
      if (unlinked) {
        res.status(200).json(createSuccessResponse('OAuth account unlinked successfully'));
      } else {
        res.status(404).json(createSuccessResponse('OAuth account not found'));
      }
    } catch (error) {
      logger.error('Unlink OAuth account controller error:', error);
      throw error;
    }
  }

  /**
   * Get OAuth provider status
   * GET /api/oauth/status
   */
  async getOAuthStatus(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      if (!userId) {
        throw new ValidationError('User not authenticated');
      }

      const providers = oauthService.getProviders();
      const userAccounts = await oauthService.getUserOAuthAccounts(userId);

      // Map linked accounts to providers
      const linkedProviders = userAccounts.map(account => account.provider);
      const status = providers.map(provider => ({
        ...provider,
        linked: linkedProviders.includes(provider.name),
      }));

      res.status(200).json(createSuccessResponse('OAuth status retrieved successfully', { status }));
    } catch (error) {
      logger.error('Get OAuth status controller error:', error);
      throw error;
    }
  }

  /**
   * Health check
   * GET /api/oauth/health
   */
  async healthCheck(req: Request, res: Response): Promise<void> {
    try {
      const health = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        service: 'oauth-service',
        version: process.env.npm_package_version || '1.0.0',
        providers: oauthService.getProviders().map(p => p.name),
      };
      
      res.status(200).json(createSuccessResponse('OAuth service is healthy', health));
    } catch (error) {
      logger.error('Health check controller error:', error);
      throw error;
    }
  }
}

export const oauthController = new OAuthController();
export default oauthController;