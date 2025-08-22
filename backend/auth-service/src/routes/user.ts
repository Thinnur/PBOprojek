import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { asyncHandler } from '@/middleware/errorHandler';
import { ValidationError } from '@/middleware/errorHandler';
import { userService } from '@/services/userService';
import { logger } from '@/utils/logger';
import { createSuccessResponse } from '@/middleware/errorHandler';
import { requireUserOrAdmin } from '@/middleware/auth';

const router = Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     UserProfile:
 *       type: object
 *       properties:
 *         id:
 *           type: string
 *           format: uuid
 *         email:
 *           type: string
 *           format: email
 *         firstName:
 *           type: string
 *         lastName:
 *           type: string
 *         role:
 *           type: string
 *           enum: [user, admin]
 *         avatar:
 *           type: string
 *           format: uri
 *         emailVerified:
 *           type: boolean
 *         twoFactorEnabled:
 *           type: boolean
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 *     UpdateProfileRequest:
 *       type: object
 *       properties:
 *         firstName:
 *           type: string
 *           minLength: 1
 *           maxLength: 50
 *         lastName:
 *           type: string
 *           minLength: 1
 *           maxLength: 50
 *         avatar:
 *           type: string
 *           format: uri
 *     ChangePasswordRequest:
 *       type: object
 *       required:
 *         - currentPassword
 *         - newPassword
 *       properties:
 *         currentPassword:
 *           type: string
 *           description: Current password
 *         newPassword:
 *           type: string
 *           minLength: 8
 *           description: New password
 */

/**
 * @swagger
 * /user/me:
 *   get:
 *     summary: Get current user profile
 *     description: Retrieve the current user's profile information
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User profile retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   $ref: '#/components/schemas/UserProfile'
 *       401:
 *         description: Unauthorized
 */
router.get('/me', asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new Error('User not authenticated');
  }

  const user = await userService.getUserById(req.user.id);
  res.json(createSuccessResponse(user));
}));

/**
 * @swagger
 * /user/profile:
 *   put:
 *     summary: Update user profile
 *     description: Update the current user's profile information
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/UpdateProfileRequest'
 *     responses:
 *       200:
 *         description: Profile updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 data:
 *                   $ref: '#/components/schemas/UserProfile'
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 */
router.put('/profile', [
  body('firstName')
    .optional()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('First name must be between 1 and 50 characters'),
  body('lastName')
    .optional()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Last name must be between 1 and 50 characters'),
  body('avatar')
    .optional()
    .isURL()
    .withMessage('Avatar must be a valid URL'),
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

  const { firstName, lastName, avatar } = req.body;
  const updatedUser = await userService.updateProfile(req.user.id, {
    firstName,
    lastName,
    avatar,
  });

  logger.info('User profile updated', {
    userId: req.user.id,
    requestId: req.requestId,
  });

  res.json(createSuccessResponse(updatedUser, 'Profile updated successfully'));
}));

/**
 * @swagger
 * /user/password:
 *   put:
 *     summary: Change password
 *     description: Change the current user's password
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ChangePasswordRequest'
 *     responses:
 *       200:
 *         description: Password changed successfully
 *       400:
 *         description: Validation error or invalid current password
 *       401:
 *         description: Unauthorized
 */
router.put('/password', [
  body('currentPassword')
    .notEmpty()
    .withMessage('Current password is required'),
  body('newPassword')
    .isLength({ min: 8 })
    .withMessage('New password must be at least 8 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
    .withMessage('New password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'),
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

  const { currentPassword, newPassword } = req.body;
  await userService.changePassword(req.user.id, currentPassword, newPassword);

  logger.info('User password changed', {
    userId: req.user.id,
    requestId: req.requestId,
  });

  res.json(createSuccessResponse(null, 'Password changed successfully'));
}));

/**
 * @swagger
 * /user/settings:
 *   get:
 *     summary: Get user settings
 *     description: Retrieve the current user's settings
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User settings retrieved successfully
 *       401:
 *         description: Unauthorized
 */
router.get('/settings', asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new Error('User not authenticated');
  }

  const settings = await userService.getUserSettings(req.user.id);
  res.json(createSuccessResponse(settings));
}));

/**
 * @swagger
 * /user/settings:
 *   put:
 *     summary: Update user settings
 *     description: Update the current user's settings
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               theme:
 *                 type: string
 *                 enum: [light, dark, auto]
 *               language:
 *                 type: string
 *                 example: "en"
 *               timezone:
 *                 type: string
 *                 example: "UTC"
 *               emailNotifications:
 *                 type: object
 *                 properties:
 *                   taskReminders:
 *                     type: boolean
 *                   projectUpdates:
 *                     type: boolean
 *                   teamInvites:
 *                     type: boolean
 *     responses:
 *       200:
 *         description: Settings updated successfully
 *       400:
 *         description: Validation error
 *       401:
 *         description: Unauthorized
 */
router.put('/settings', [
  body('theme')
    .optional()
    .isIn(['light', 'dark', 'auto'])
    .withMessage('Theme must be light, dark, or auto'),
  body('language')
    .optional()
    .isLength({ min: 2, max: 5 })
    .withMessage('Language must be between 2 and 5 characters'),
  body('timezone')
    .optional()
    .isLength({ min: 1, max: 50 })
    .withMessage('Timezone must be between 1 and 50 characters'),
  body('emailNotifications')
    .optional()
    .isObject()
    .withMessage('Email notifications must be an object'),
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

  const settings = await userService.updateUserSettings(req.user.id, req.body);

  logger.info('User settings updated', {
    userId: req.user.id,
    requestId: req.requestId,
  });

  res.json(createSuccessResponse(settings, 'Settings updated successfully'));
}));

/**
 * @swagger
 * /user/sessions:
 *   get:
 *     summary: Get user sessions
 *     description: Retrieve the current user's active sessions
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User sessions retrieved successfully
 *       401:
 *         description: Unauthorized
 */
router.get('/sessions', asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new Error('User not authenticated');
  }

  const sessions = await userService.getUserSessions(req.user.id);
  res.json(createSuccessResponse(sessions));
}));

/**
 * @swagger
 * /user/sessions/{sessionId}:
 *   delete:
 *     summary: Revoke user session
 *     description: Revoke a specific user session
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: sessionId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: Session ID to revoke
 *     responses:
 *       200:
 *         description: Session revoked successfully
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: Session not found
 */
router.delete('/sessions/:sessionId', asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new Error('User not authenticated');
  }

  const { sessionId } = req.params;
  await userService.revokeSession(req.user.id, sessionId);

  logger.info('User session revoked', {
    userId: req.user.id,
    sessionId,
    requestId: req.requestId,
  });

  res.json(createSuccessResponse(null, 'Session revoked successfully'));
}));

/**
 * @swagger
 * /user/sessions:
 *   delete:
 *     summary: Revoke all user sessions
 *     description: Revoke all user sessions except the current one
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: All sessions revoked successfully
 *       401:
 *         description: Unauthorized
 */
router.delete('/sessions', asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new Error('User not authenticated');
  }

  await userService.revokeAllSessions(req.user.id);

  logger.info('All user sessions revoked', {
    userId: req.user.id,
    requestId: req.requestId,
  });

  res.json(createSuccessResponse(null, 'All sessions revoked successfully'));
}));

/**
 * @swagger
 * /user/{userId}:
 *   get:
 *     summary: Get user by ID (Admin only)
 *     description: Retrieve a user's profile by ID (admin only)
 *     tags: [User]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: User ID
 *     responses:
 *       200:
 *         description: User profile retrieved successfully
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden (not admin)
 *       404:
 *         description: User not found
 */
router.get('/:userId', requireUserOrAdmin, asyncHandler(async (req: Request, res: Response) => {
  const { userId } = req.params;
  const user = await userService.getUserById(userId);
  res.json(createSuccessResponse(user));
}));

export { router as userRouter };