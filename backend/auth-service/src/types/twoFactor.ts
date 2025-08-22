import { z } from 'zod';

// Base types
export type TwoFAMethod = 'totp' | 'sms' | 'email';

export type TwoFAStatus = 'enabled' | 'disabled' | 'pending';

// Two-factor authentication setup response
export interface TwoFactorSetupResponse {
  secret?: string;
  qrCode?: string;
  backupCodes?: string[];
  method: TwoFAMethod;
  enabled: boolean;
  message: string;
}

// Two-factor authentication verification response
export interface TwoFactorVerificationResponse {
  success: boolean;
  message: string;
  requiresBackupCode?: boolean;
}

// Two-factor authentication status
export interface TwoFactorStatus {
  enabled: boolean;
  method: TwoFAMethod | 'none';
  backupCodesCount: number;
  lastUsed?: Date;
  verifiedAt?: Date;
}

// Backup code information
export interface BackupCodeInfo {
  id: string;
  code: string;
  used: boolean;
  usedAt?: Date;
  createdAt: Date;
}

// Two-factor authentication statistics
export interface TwoFactorStats {
  totalUsers: number;
  enabled2FA: number;
  methodStats: Array<{
    method: TwoFAMethod;
    count: number;
  }>;
  backupCodesUsed: number;
  backupCodesUnused: number;
  enabledPercentage: number;
}

// Two-factor authentication request types
export interface Enable2FARequest {
  method?: TwoFAMethod;
}

export interface Verify2FARequest {
  token: string;
  method?: TwoFAMethod;
}

export interface Disable2FARequest {
  password: string;
  two_factor_token: string;
}

export interface Verify2FALoginRequest {
  email: string;
  two_factor_token: string;
}

export interface RegenerateBackupCodesRequest {
  password: string;
  two_factor_token: string;
}

export interface VerifyBackupCodeRequest {
  email: string;
  backup_code: string;
}

export interface SendSMSRequest {
  phone_number: string;
}

export interface SendEmailRequest {
  email: string;
}

// Two-factor authentication response types
export interface Enable2FAResponse {
  success: boolean;
  message: string;
  data?: TwoFactorSetupResponse;
}

export interface Verify2FAResponse {
  success: boolean;
  message: string;
}

export interface Disable2FAResponse {
  success: boolean;
  message: string;
}

export interface Verify2FALoginResponse {
  success: boolean;
  message: string;
  requiresBackupCode?: boolean;
}

export interface BackupCodesResponse {
  success: boolean;
  message: string;
  data?: {
    backupCodes: string[];
  };
}

export interface RegenerateBackupCodesResponse {
  success: boolean;
  message: string;
  data?: {
    backupCodes: string[];
  };
}

export interface VerifyBackupCodeResponse {
  success: boolean;
  message: string;
}

export interface SendSMSResponse {
  success: boolean;
  message: string;
}

export interface SendEmailResponse {
  success: boolean;
  message: string;
}

export interface TwoFactorStatusResponse {
  success: boolean;
  message: string;
  data?: TwoFactorStatus;
}

export interface TwoFactorStatsResponse {
  success: boolean;
  message: string;
  data?: TwoFactorStats;
}

// Health check response
export interface TwoFactorHealthResponse {
  success: boolean;
  message: string;
  data: {
    status: 'healthy' | 'unhealthy';
    timestamp: string;
    service: string;
    version: string;
    methods: TwoFAMethod[];
  };
}

// Error types
export interface TwoFactorError {
  code: string;
  message: string;
  details?: any;
}

// Validation error types
export interface ValidationError {
  field: string;
  message: string;
  value?: any;
}

// Rate limiting types
export interface RateLimitInfo {
  limit: number;
  remaining: number;
  reset: number;
}

// Database types
export interface TwoFactorAuthDocument {
  _id: string;
  userId: string;
  method: TwoFAMethod;
  secret: string;
  enabled: boolean;
  backupCodes: string[];
  verifiedAt?: Date;
  disabledAt?: Date;
  lastUsed?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface BackupCodeDocument {
  _id: string;
  userId: string;
  code: string;
  used: boolean;
  usedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

// Zod schemas for runtime validation
export const twoFactorSetupResponseSchema = z.object({
  secret: z.string().optional(),
  qrCode: z.string().optional(),
  backupCodes: z.array(z.string()).optional(),
  method: z.enum(['totp', 'sms', 'email']),
  enabled: z.boolean(),
  message: z.string()
});

export const twoFactorStatusSchema = z.object({
  enabled: z.boolean(),
  method: z.enum(['totp', 'sms', 'email', 'none']),
  backupCodesCount: z.number(),
  lastUsed: z.date().optional(),
  verifiedAt: z.date().optional()
});

export const twoFactorStatsSchema = z.object({
  totalUsers: z.number(),
  enabled2FA: z.number(),
  methodStats: z.array(z.object({
    method: z.enum(['totp', 'sms', 'email']),
    count: z.number()
  })),
  backupCodesUsed: z.number(),
  backupCodesUnused: z.number(),
  enabledPercentage: z.number()
});

// Type guards
export const isTwoFAMethod = (value: any): value is TwoFAMethod => {
  return ['totp', 'sms', 'email'].includes(value);
};

export const isTwoFAStatus = (value: any): value is TwoFAStatus => {
  return ['enabled', 'disabled', 'pending'].includes(value);
};

export const isValidToken = (token: string): boolean => {
  return /^\d{6,8}$/.test(token);
};

export const isValidBackupCode = (code: string): boolean => {
  return /^[A-Z0-9]{8,10}$/.test(code);
};

// Utility types
export type TwoFactorRequest = 
  | Enable2FARequest
  | Verify2FARequest
  | Disable2FARequest
  | Verify2FALoginRequest
  | RegenerateBackupCodesRequest
  | VerifyBackupCodeRequest
  | SendSMSRequest
  | SendEmailRequest;

export type TwoFactorResponse = 
  | Enable2FAResponse
  | Verify2FAResponse
  | Disable2FAResponse
  | Verify2FALoginResponse
  | BackupCodesResponse
  | RegenerateBackupCodesResponse
  | VerifyBackupCodeResponse
  | SendSMSResponse
  | SendEmailResponse
  | TwoFactorStatusResponse
  | TwoFactorStatsResponse
  | TwoFactorHealthResponse;