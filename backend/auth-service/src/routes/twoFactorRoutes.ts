import { Router } from 'express';
import { body } from 'express-validator';
import { twoFactorController } from '@/controllers/twoFactorController';
import { authenticateToken } from '@/middleware/auth';
import { validateRequest } from '@/middleware/validation';
import { rateLimit } from '@/middleware/rateLimit';

const router = Router();

// Rate limiting for 2FA endpoints
const twoFactorRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // limit each IP to 5 requests per windowMs
  message: 'Too many 2FA attempts, please try again later'
});

const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // limit each IP to 10 requests per windowMs
  message: 'Too many login attempts, please try again later'
});

// Validation schemas
const verify2FAValidation = [
  body('token')
    .isString()
    .isLength({ min: 6, max: 8 })
    .withMessage('Token must be 6-8 characters long'),
  body('method')
    .optional()
    .isIn(['totp', 'sms', 'email'])
    .withMessage('Method must be totp, sms, or email')
];

const disable2FAValidation = [
  body('password')
    .isString()
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long'),
  body('two_factor_token')
    .isString()
    .isLength({ min: 6, max: 8 })
    .withMessage('Two-factor token must be 6-8 characters long')
];

const verify2FALoginValidation = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Valid email is required'),
  body('two_factor_token')
    .isString()
    .isLength({ min: 6, max: 8 })
    .withMessage('Two-factor token must be 6-8 characters long')
];

const regenerateBackupCodesValidation = [
  body('password')
    .isString()
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long'),
  body('two_factor_token')
    .isString()
    .isLength({ min: 6, max: 8 })
    .withMessage('Two-factor token must be 6-8 characters long')
];

const verifyBackupCodeValidation = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Valid email is required'),
  body('backup_code')
    .isString()
    .isLength({ min: 8, max: 10 })
    .withMessage('Backup code must be 8-10 characters long')
];

const sendSMSValidation = [
  body('phone_number')
    .isMobilePhone('any')
    .withMessage('Valid phone number is required')
];

const sendEmailValidation = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Valid email is required')
];

// Routes

/**
 * @route   POST /api/2fa/enable
 * @desc    Enable 2FA for user
 * @access  Private
 */
router.post(
  '/enable',
  authenticateToken,
  twoFactorRateLimit,
  twoFactorController.enable2FA
);

/**
 * @route   POST /api/2fa/verify
 * @desc    Verify 2FA setup
 * @access  Private
 */
router.post(
  '/verify',
  authenticateToken,
  twoFactorRateLimit,
  verify2FAValidation,
  validateRequest,
  twoFactorController.verify2FA
);

/**
 * @route   POST /api/2fa/disable
 * @desc    Disable 2FA for user
 * @access  Private
 */
router.post(
  '/disable',
  authenticateToken,
  twoFactorRateLimit,
  disable2FAValidation,
  validateRequest,
  twoFactorController.disable2FA
);

/**
 * @route   POST /api/2fa/verify-login
 * @desc    Verify 2FA for login
 * @access  Public
 */
router.post(
  '/verify-login',
  loginRateLimit,
  verify2FALoginValidation,
  validateRequest,
  twoFactorController.verify2FALogin
);

/**
 * @route   GET /api/2fa/backup-codes
 * @desc    Get backup codes for user
 * @access  Private
 */
router.get(
  '/backup-codes',
  authenticateToken,
  twoFactorRateLimit,
  twoFactorController.getBackupCodes
);

/**
 * @route   POST /api/2fa/regenerate-backup-codes
 * @desc    Regenerate backup codes for user
 * @access  Private
 */
router.post(
  '/regenerate-backup-codes',
  authenticateToken,
  twoFactorRateLimit,
  regenerateBackupCodesValidation,
  validateRequest,
  twoFactorController.regenerateBackupCodes
);

/**
 * @route   POST /api/2fa/verify-backup-code
 * @desc    Verify backup code for login
 * @access  Public
 */
router.post(
  '/verify-backup-code',
  loginRateLimit,
  verifyBackupCodeValidation,
  validateRequest,
  twoFactorController.verifyBackupCode
);

/**
 * @route   GET /api/2fa/status
 * @desc    Get 2FA status for user
 * @access  Private
 */
router.get(
  '/status',
  authenticateToken,
  twoFactorController.get2FAStatus
);

/**
 * @route   POST /api/2fa/send-sms
 * @desc    Send SMS verification code
 * @access  Private
 */
router.post(
  '/send-sms',
  authenticateToken,
  twoFactorRateLimit,
  sendSMSValidation,
  validateRequest,
  twoFactorController.sendSMSVerificationCode
);

/**
 * @route   POST /api/2fa/send-email
 * @desc    Send email verification code
 * @access  Private
 */
router.post(
  '/send-email',
  authenticateToken,
  twoFactorRateLimit,
  sendEmailValidation,
  validateRequest,
  twoFactorController.sendEmailVerificationCode
);

/**
 * @route   GET /api/2fa/stats
 * @desc    Get 2FA statistics (admin only)
 * @access  Private (Admin)
 */
router.get(
  '/stats',
  authenticateToken,
  twoFactorController.get2FAStats
);

/**
 * @route   GET /api/2fa/health
 * @desc    Health check for 2FA service
 * @access  Public
 */
router.get(
  '/health',
  twoFactorController.healthCheck
);

export default router;