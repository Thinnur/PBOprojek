import { Router, Request, Response } from 'express';
import { asyncHandler } from '@/middleware/errorHandler';
import { oauthService } from '@/services/oauthService';
import { logger, authLogger } from '@/utils/logger';
import { createSuccessResponse } from '@/middleware/errorHandler';

const router = Router();

/**
 * @swagger
 * /oauth/google:
 *   get:
 *     summary: Initiate Google OAuth flow
 *     description: Redirect user to Google OAuth authorization page
 *     tags: [OAuth]
 *     responses:
 *       302:
 *         description: Redirect to Google OAuth
 */
router.get('/google', asyncHandler(async (req: Request, res: Response) => {
  const authUrl = await oauthService.getGoogleAuthUrl();
  
  logger.info('Google OAuth initiated', {
    requestId: req.requestId,
    ip: req.ip,
  });
  
  res.redirect(authUrl);
}));

/**
 * @swagger
 * /oauth/google/callback:
 *   get:
 *     summary: Google OAuth callback
 *     description: Handle Google OAuth callback and authenticate user
 *     tags: [OAuth]
 *     parameters:
 *       - in: query
 *         name: code
 *         schema:
 *           type: string
 *         description: Authorization code from Google
 *       - in: query
 *         name: state
 *         schema:
 *           type: string
 *         description: State parameter for CSRF protection
 *     responses:
 *       200:
 *         description: OAuth authentication successful
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: object
 *                   properties:
 *                     user:
 *                       type: object
 *                     accessToken:
 *                       type: string
 *                     refreshToken:
 *                       type: string
 *       400:
 *         description: OAuth error
 *       401:
 *         description: Authentication failed
 */
router.get('/google/callback', asyncHandler(async (req: Request, res: Response) => {
  const { code, state } = req.query;
  
  if (!code || typeof code !== 'string') {
    throw new Error('Authorization code is required');
  }
  
  try {
    const result = await oauthService.handleGoogleCallback(code, state as string);
    
    // Log successful OAuth
    authLogger.oauth('google', result.user.id, true, {
      requestId: req.requestId,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
    });
    
    // Redirect to frontend with tokens
    const redirectUrl = new URL(process.env.FRONTEND_URL || 'http://localhost:3000');
    redirectUrl.searchParams.set('access_token', result.accessToken);
    redirectUrl.searchParams.set('refresh_token', result.refreshToken);
    redirectUrl.searchParams.set('provider', 'google');
    
    res.redirect(redirectUrl.toString());
  } catch (error) {
    // Log failed OAuth
    authLogger.oauth('google', 'unknown', false, {
      requestId: req.requestId,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    
    // Redirect to frontend with error
    const redirectUrl = new URL(process.env.FRONTEND_URL || 'http://localhost:3000');
    redirectUrl.searchParams.set('error', 'oauth_failed');
    redirectUrl.searchParams.set('message', error instanceof Error ? error.message : 'OAuth authentication failed');
    
    res.redirect(redirectUrl.toString());
  }
}));

/**
 * @swagger
 * /oauth/github:
 *   get:
 *     summary: Initiate GitHub OAuth flow
 *     description: Redirect user to GitHub OAuth authorization page
 *     tags: [OAuth]
 *     responses:
 *       302:
 *         description: Redirect to GitHub OAuth
 */
router.get('/github', asyncHandler(async (req: Request, res: Response) => {
  const authUrl = await oauthService.getGitHubAuthUrl();
  
  logger.info('GitHub OAuth initiated', {
    requestId: req.requestId,
    ip: req.ip,
  });
  
  res.redirect(authUrl);
}));

/**
 * @swagger
 * /oauth/github/callback:
 *   get:
 *     summary: GitHub OAuth callback
 *     description: Handle GitHub OAuth callback and authenticate user
 *     tags: [OAuth]
 *     parameters:
 *       - in: query
 *         name: code
 *         schema:
 *           type: string
 *         description: Authorization code from GitHub
 *       - in: query
 *         name: state
 *         schema:
 *           type: string
 *         description: State parameter for CSRF protection
 *     responses:
 *       200:
 *         description: OAuth authentication successful
 *       400:
 *         description: OAuth error
 *       401:
 *         description: Authentication failed
 */
router.get('/github/callback', asyncHandler(async (req: Request, res: Response) => {
  const { code, state } = req.query;
  
  if (!code || typeof code !== 'string') {
    throw new Error('Authorization code is required');
  }
  
  try {
    const result = await oauthService.handleGitHubCallback(code, state as string);
    
    // Log successful OAuth
    authLogger.oauth('github', result.user.id, true, {
      requestId: req.requestId,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
    });
    
    // Redirect to frontend with tokens
    const redirectUrl = new URL(process.env.FRONTEND_URL || 'http://localhost:3000');
    redirectUrl.searchParams.set('access_token', result.accessToken);
    redirectUrl.searchParams.set('refresh_token', result.refreshToken);
    redirectUrl.searchParams.set('provider', 'github');
    
    res.redirect(redirectUrl.toString());
  } catch (error) {
    // Log failed OAuth
    authLogger.oauth('github', 'unknown', false, {
      requestId: req.requestId,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    
    // Redirect to frontend with error
    const redirectUrl = new URL(process.env.FRONTEND_URL || 'http://localhost:3000');
    redirectUrl.searchParams.set('error', 'oauth_failed');
    redirectUrl.searchParams.set('message', error instanceof Error ? error.message : 'OAuth authentication failed');
    
    res.redirect(redirectUrl.toString());
  }
}));

/**
 * @swagger
 * /oauth/providers:
 *   get:
 *     summary: Get available OAuth providers
 *     description: Get list of available OAuth providers and their configuration
 *     tags: [OAuth]
 *     responses:
 *       200:
 *         description: OAuth providers retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       name:
 *                         type: string
 *                         example: "google"
 *                       displayName:
 *                         type: string
 *                         example: "Google"
 *                       enabled:
 *                         type: boolean
 *                         example: true
 *                       authUrl:
 *                         type: string
 *                         format: uri
 *                         example: "/oauth/google"
 */
router.get('/providers', asyncHandler(async (req: Request, res: Response) => {
  const providers = await oauthService.getAvailableProviders();
  res.json(createSuccessResponse(providers));
}));

/**
 * @swagger
 * /oauth/link/{provider}:
 *   post:
 *     summary: Link OAuth account
 *     description: Link an OAuth provider account to existing user account
 *     tags: [OAuth]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: provider
 *         required: true
 *         schema:
 *           type: string
 *           enum: [google, github]
 *         description: OAuth provider name
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - code
 *             properties:
 *               code:
 *                 type: string
 *                 description: Authorization code from OAuth provider
 *     responses:
 *       200:
 *         description: OAuth account linked successfully
 *       400:
 *         description: Invalid authorization code
 *       401:
 *         description: Unauthorized
 *       409:
 *         description: OAuth account already linked
 */
router.post('/link/:provider', asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new Error('User not authenticated');
  }
  
  const { provider } = req.params;
  const { code } = req.body;
  
  if (!code) {
    throw new Error('Authorization code is required');
  }
  
  try {
    await oauthService.linkAccount(req.user.id, provider, code);
    
    logger.info('OAuth account linked', {
      userId: req.user.id,
      provider,
      requestId: req.requestId,
    });
    
    res.json(createSuccessResponse(null, 'OAuth account linked successfully'));
  } catch (error) {
    logger.warn('OAuth account linking failed', {
      userId: req.user.id,
      provider,
      requestId: req.requestId,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    throw error;
  }
}));

/**
 * @swagger
 * /oauth/unlink/{provider}:
 *   delete:
 *     summary: Unlink OAuth account
 *     description: Unlink an OAuth provider account from user account
 *     tags: [OAuth]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: provider
 *         required: true
 *         schema:
 *           type: string
 *           enum: [google, github]
 *         description: OAuth provider name
 *     responses:
 *       200:
 *         description: OAuth account unlinked successfully
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: OAuth account not found
 */
router.delete('/unlink/:provider', asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new Error('User not authenticated');
  }
  
  const { provider } = req.params;
  
  try {
    await oauthService.unlinkAccount(req.user.id, provider);
    
    logger.info('OAuth account unlinked', {
      userId: req.user.id,
      provider,
      requestId: req.requestId,
    });
    
    res.json(createSuccessResponse(null, 'OAuth account unlinked successfully'));
  } catch (error) {
    logger.warn('OAuth account unlinking failed', {
      userId: req.user.id,
      provider,
      requestId: req.requestId,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    throw error;
  }
}));

/**
 * @swagger
 * /oauth/accounts:
 *   get:
 *     summary: Get linked OAuth accounts
 *     description: Get list of OAuth accounts linked to user account
 *     tags: [OAuth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Linked OAuth accounts retrieved successfully
 *       401:
 *         description: Unauthorized
 */
router.get('/accounts', asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new Error('User not authenticated');
  }
  
  const accounts = await oauthService.getLinkedAccounts(req.user.id);
  res.json(createSuccessResponse(accounts));
}));

export { router as oauthRouter };