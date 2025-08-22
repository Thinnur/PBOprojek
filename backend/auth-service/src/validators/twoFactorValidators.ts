import { z } from 'zod';

// Base schemas
const tokenSchema = z.string()
  .min(6, 'Token must be at least 6 characters')
  .max(8, 'Token must be at most 8 characters')
  .regex(/^\d+$/, 'Token must contain only digits');

const methodSchema = z.enum(['totp', 'sms', 'email'], {
  errorMap: () => ({ message: 'Method must be totp, sms, or email' })
});

const emailSchema = z.string()
  .email('Invalid email format')
  .toLowerCase()
  .trim();

const phoneNumberSchema = z.string()
  .regex(/^\+?[1-9]\d{1,14}$/, 'Invalid phone number format')
  .trim();

const passwordSchema = z.string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, 'Password must contain at least one lowercase letter, one uppercase letter, and one digit');

const backupCodeSchema = z.string()
  .min(8, 'Backup code must be at least 8 characters')
  .max(10, 'Backup code must be at most 10 characters')
  .regex(/^[A-Z0-9]+$/, 'Backup code must contain only uppercase letters and numbers');

// Two-factor authentication schemas
export const twoFactorSchemas = {
  // Enable 2FA
  enable2FA: z.object({
    method: methodSchema.optional().default('totp')
  }),

  // Verify 2FA setup
  verify2FA: z.object({
    token: tokenSchema,
    method: methodSchema.optional().default('totp')
  }),

  // Disable 2FA
  disable2FA: z.object({
    password: passwordSchema,
    two_factor_token: tokenSchema
  }),

  // Verify 2FA for login
  verify2FALogin: z.object({
    email: emailSchema,
    two_factor_token: tokenSchema
  }),

  // Regenerate backup codes
  regenerateBackupCodes: z.object({
    password: passwordSchema,
    two_factor_token: tokenSchema
  }),

  // Verify backup code
  verifyBackupCode: z.object({
    email: emailSchema,
    backup_code: backupCodeSchema
  }),

  // Send SMS verification code
  sendSMS: z.object({
    phone_number: phoneNumberSchema
  }),

  // Send email verification code
  sendEmail: z.object({
    email: emailSchema
  })
};

// Validation functions
export const validateEnable2FA = (data: unknown) => {
  return twoFactorSchemas.enable2FA.parse(data);
};

export const validateVerify2FA = (data: unknown) => {
  return twoFactorSchemas.verify2FA.parse(data);
};

export const validateDisable2FA = (data: unknown) => {
  return twoFactorSchemas.disable2FA.parse(data);
};

export const validateVerify2FALogin = (data: unknown) => {
  return twoFactorSchemas.verify2FALogin.parse(data);
};

export const validateRegenerateBackupCodes = (data: unknown) => {
  return twoFactorSchemas.regenerateBackupCodes.parse(data);
};

export const validateVerifyBackupCode = (data: unknown) => {
  return twoFactorSchemas.verifyBackupCode.parse(data);
};

export const validateSendSMS = (data: unknown) => {
  return twoFactorSchemas.sendSMS.parse(data);
};

export const validateSendEmail = (data: unknown) => {
  return twoFactorSchemas.sendEmail.parse(data);
};

// Custom validation functions
export const validateTOTPToken = (token: string): boolean => {
  return /^\d{6}$/.test(token);
};

export const validateSMSToken = (token: string): boolean => {
  return /^\d{6}$/.test(token);
};

export const validateEmailToken = (token: string): boolean => {
  return /^\d{6}$/.test(token);
};

export const validateBackupCode = (code: string): boolean => {
  return /^[A-Z0-9]{8,10}$/.test(code);
};

// Sanitization functions
export const sanitizeEmail = (email: string): string => {
  return email.toLowerCase().trim();
};

export const sanitizePhoneNumber = (phone: string): string => {
  return phone.replace(/\s+/g, '').trim();
};

export const sanitizeToken = (token: string): string => {
  return token.replace(/\s+/g, '').trim();
};

// Type exports
export type Enable2FAInput = z.infer<typeof twoFactorSchemas.enable2FA>;
export type Verify2FAInput = z.infer<typeof twoFactorSchemas.verify2FA>;
export type Disable2FAInput = z.infer<typeof twoFactorSchemas.disable2FA>;
export type Verify2FALoginInput = z.infer<typeof twoFactorSchemas.verify2FALogin>;
export type RegenerateBackupCodesInput = z.infer<typeof twoFactorSchemas.regenerateBackupCodes>;
export type VerifyBackupCodeInput = z.infer<typeof twoFactorSchemas.verifyBackupCode>;
export type SendSMSInput = z.infer<typeof twoFactorSchemas.sendSMS>;
export type SendEmailInput = z.infer<typeof twoFactorSchemas.sendEmail>;