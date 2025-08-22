import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { asyncHandler } from '@/middleware/errorHandler';
import { ValidationError } from '@/middleware/errorHandler';
import { twoFactorService } from '@/services/twoFactorService';
import { logger, authLogger } from '@/utils/logger';
import { createSuccessResponse } from '@/middleware/errorHandler';

const router = Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     TwoFactorSetup:
 *       type: object
 *       properties:
 *         secret:
 *           type: string
 *           description: TOTP secret key
 *         qrCode:
 *           type: string
 *           format: uri
 *           description: QR code data URL
 *         backupCodes:
 *           type: array
 *           items:
 *             type: string
 *           description: Backup codes for account recovery
 *     TwoFactorVerify:
 *       type: object
 *       required:
 *         - token
 *       properties:
 *         token:
 *           type: string
 *           minLength: 6
 *           maxLength: 6
 *           description: 6-digit TOTP token
 */

/**
 * @swagger
 * /2fa/enable:
 *   post:
 *     summary: Enable two-factor authentication
 *     description: Generate 2FA secret and QR code for user setup
 *     tags: [Two-Factor Authentication]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: 2FA setup initiated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   $ref: '#/components/schemas/TwoFactorSetup'
 *       401:
 *         description: Unauthorized
 *       409:
 *         description: 2FA already enabled
 */
router.post('/enable', asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new Error('User not authenticated');
  }

  try {
    const setup = await twoFactorService.enable(req.user.id);
    
    logger.info('2FA setup initiated', {
      userId: req.user.id,
      requestId: req.requestId,
    });
    
    res.json(createSuccessResponse(setup, '2FA setup initiated'));
  } catch (error) {
    logger.warn('2FA setup failed', {
      userId: req.user.id,
      requestId: req.requestId,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    throw error;
  }
}));

/**
 * @swagger
 * /2fa/verify:
 *   post:
 *     summary: Verify two-factor authentication
 *     description: Verify 2FA token and complete setup
 *     tags: [Two-Factor Authentication]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/TwoFactorVerify'
 *     responses:
 *       200:
 *         description: 2FA verified and enabled successfully
 *       400:
 *         description: Invalid token
 *       401:
 *         description: Unauthorized
 *       409:
 *         description: 2FA already enabled
 */
router.post('/verify', [
  body('token')
    .isLength({ min: 6, max: 6 })
    .isNumeric()
    .withMessage('Token must be a 6-digit number'),
], asyncHandler(async (req: Request, res: Response) => {
  // Check for validation errors
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map(err => err.msg).join(', ');
    throw new ValidationError(errorMessages);
  }

  if (!req.user) {
    throw new Error('User not authenticated');
  }

  const { token } = req.body;

  try {
    await twoFactorService.verifyAndEnable(req.user.id, token);
    
    // Log successful 2FA verification
    authLogger.twoFactorAuth(req.user.id, 'enable', true, {
      requestId: req.requestId,
      ip: req.ip,
    });
    
    res.json(createSuccessResponse(null, '2FA enabled successfully'));
  } catch (error) {
    // Log failed 2FA verification
    authLogger.twoFactorAuth(req.user.id, 'enable', false, {
      requestId: req.requestId,
      ip: req.ip,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    throw error;
  }
}));

/**
 * @swagger
 * /2fa/disable:
 *   post:
 *     summary: Disable two-factor authentication
 *     description: Disable 2FA for user account
 *     tags: [Two-Factor Authentication]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/TwoFactorVerify'
 *     responses:
 *       200:
 *         description: 2FA disabled successfully
 *       400:
 *         description: Invalid token
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: 2FA not enabled
 */
router.post('/disable', [
  body('token')
    .isLength({ min: 6, max: 6 })
    .isNumeric()
    .withMessage('Token must be a 6-digit number'),
], asyncHandler(async (req: Request, res: Response) => {
  // Check for validation errors
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map(err => err.msg).join(', ');
    throw new ValidationError(errorMessages);
  }

  if (!req.user) {
    throw new Error('User not authenticated');
  }

  const { token } = req.body;

  try {
    await twoFactorService.disable(req.user.id, token);
    
    // Log successful 2FA disable
    authLogger.twoFactorAuth(req.user.id, 'disable', true, {
      requestId: req.requestId,
      ip: req.ip,
    });
    
    res.json(createSuccessResponse(null, '2FA disabled successfully'));
  } catch (error) {
    // Log failed 2FA disable
    authLogger.twoFactorAuth(req.user.id, 'disable', false, {
      requestId: req.requestId,
      ip: req.ip,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    throw error;
  }
}));

/**
 * @swagger
 * /2fa/verify-login:
 *   post:
 *     summary: Verify 2FA for login
 *     description: Verify 2FA token during login process
 *     tags: [Two-Factor Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - userId
 *               - token
 *             properties:
 *               userId:
 *                 type: string
 *                 format: uuid
 *                 description: User ID
 *               token:
 *                 type: string
 *                 minLength: 6
 *                 maxLength: 6
 *                 description: 6-digit TOTP token
 *     responses:
 *       200:
 *         description: 2FA verification successful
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
 *         description: Invalid token
 *       401:
 *         description: Authentication failed
 */
router.post('/verify-login', [
  body('userId')
    .isUUID()
    .withMessage('Valid user ID is required'),
  body('token')
    .isLength({ min: 6, max: 6 })
    .isNumeric()
    .withMessage('Token must be a 6-digit number'),
], asyncHandler(async (req: Request, res: Response) => {
  // Check for validation errors
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map(err => err.msg).join(', ');
    throw new ValidationError(errorMessages);
  }

  const { userId, token } = req.body;

  try {
    const result = await twoFactorService.verifyLogin(userId, token);
    
    // Log successful 2FA login verification
    authLogger.twoFactorAuth(userId, 'login_verify', true, {
      requestId: req.requestId,
      ip: req.ip,
    });
    
    res.json(createSuccessResponse(result, '2FA verification successful'));
  } catch (error) {
    // Log failed 2FA login verification
    authLogger.twoFactorAuth(userId, 'login_verify', false, {
      requestId: req.requestId,
      ip: req.ip,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    throw error;
  }
}));

/**
 * @swagger
 * /2fa/backup-codes:
 *   get:
 *     summary: Get backup codes
 *     description: Get list of backup codes for 2FA recovery
 *     tags: [Two-Factor Authentication]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Backup codes retrieved successfully
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: 2FA not enabled
 */
router.get('/backup-codes', asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new Error('User not authenticated');
  }

  const backupCodes = await twoFactorService.getBackupCodes(req.user.id);
  res.json(createSuccessResponse(backupCodes));
}));

/**
 * @swagger
 * /2fa/regenerate-backup-codes:
 *   post:
 *     summary: Regenerate backup codes
 *     description: Generate new backup codes for 2FA recovery
 *     tags: [Two-Factor Authentication]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/TwoFactorVerify'
 *     responses:
 *       200:
 *         description: Backup codes regenerated successfully
 *       400:
 *         description: Invalid token
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: 2FA not enabled
 */
router.post('/regenerate-backup-codes', [
  body('token')
    .isLength({ min: 6, max: 6 })
    .isNumeric()
    .withMessage('Token must be a 6-digit number'),
], asyncHandler(async (req: Request, res: Response) => {
  // Check for validation errors
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map(err => err.msg).join(', ');
    throw new ValidationError(errorMessages);
  }

  if (!req.user) {
    throw new Error('User not authenticated');
  }

  const { token } = req.body;

  try {
    const backupCodes = await twoFactorService.regenerateBackupCodes(req.user.id, token);
    
    logger.info('Backup codes regenerated', {
      userId: req.user.id,
      requestId: req.requestId,
    });
    
    res.json(createSuccessResponse(backupCodes, 'Backup codes regenerated successfully'));
  } catch (error) {
    logger.warn('Backup codes regeneration failed', {
      userId: req.user.id,
      requestId: req.requestId,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    throw error;
  }
}));

/**
 * @swagger
 * /2fa/verify-backup-code:
 *   post:
 *     summary: Verify backup code
 *     description: Verify backup code for 2FA recovery
 *     tags: [Two-Factor Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - userId
 *               - backupCode
 *             properties:
 *               userId:
 *                 type: string
 *                 format: uuid
 *                 description: User ID
 *               backupCode:
 *                 type: string
 *                 minLength: 8
 *                 maxLength: 8
 *                 description: 8-character backup code
 *     responses:
 *       200:
 *         description: Backup code verification successful
 *       400:
 *         description: Invalid backup code
 *       401:
 *         description: Authentication failed
 */
router.post('/verify-backup-code', [
  body('userId')
    .isUUID()
    .withMessage('Valid user ID is required'),
  body('backupCode')
    .isLength({ min: 8, max: 8 })
    .withMessage('Backup code must be 8 characters long'),
], asyncHandler(async (req: Request, res: Response) => {
  // Check for validation errors
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map(err => err.msg).join(', ');
    throw new ValidationError(errorMessages);
  }

  const { userId, backupCode } = req.body;

  try {
    const result = await twoFactorService.verifyBackupCode(userId, backupCode);
    
    // Log successful backup code verification
    authLogger.twoFactorAuth(userId, 'backup_code_verify', true, {
      requestId: req.requestId,
      ip: req.ip,
    });
    
    res.json(createSuccessResponse(result, 'Backup code verification successful'));
  } catch (error) {
    // Log failed backup code verification
    authLogger.twoFactorAuth(userId, 'backup_code_verify', false, {
      requestId: req.requestId,
      ip: req.ip,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    throw error;
  }
}));

/**
 * @swagger
 * /2fa/status:
 *   get:
 *     summary: Get 2FA status
 *     description: Get current 2FA status for user
 *     tags: [Two-Factor Authentication]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: 2FA status retrieved successfully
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
 *                     enabled:
 *                       type: boolean
 *                       description: Whether 2FA is enabled
 *                     backupCodesRemaining:
 *                       type: number
 *                       description: Number of unused backup codes
 *       401:
 *         description: Unauthorized
 */
router.get('/status', asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new Error('User not authenticated');
  }

  const status = await twoFactorService.getStatus(req.user.id);
  res.json(createSuccessResponse(status));
}));

export { router as twoFactorRouter };