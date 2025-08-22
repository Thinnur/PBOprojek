import { User, UserRole } from '@taskflow/shared';

// Extended user interface for auth service
export interface AuthUser extends User {
  password_hash: string;
  email_verified: boolean;
  two_factor_enabled: boolean;
  two_factor_secret?: string;
  last_login?: Date;
  login_attempts: number;
  locked_until?: Date;
  created_at: Date;
  updated_at: Date;
}

// User session interface
export interface UserSession {
  id: string;
  user_id: string;
  refresh_token: string;
  user_agent?: string;
  ip_address?: string;
  expires_at: Date;
  created_at: Date;
  updated_at: Date;
}

// Password reset interface
export interface PasswordReset {
  id: string;
  email: string;
  token: string;
  expires_at: Date;
  used: boolean;
  created_at: Date;
}

// Email verification interface
export interface EmailVerification {
  id: string;
  email: string;
  token: string;
  expires_at: Date;
  verified: boolean;
  created_at: Date;
}

// OAuth account interface
export interface OAuthAccount {
  id: string;
  user_id: string;
  provider: 'google' | 'github';
  provider_user_id: string;
  access_token?: string;
  refresh_token?: string;
  expires_at?: Date;
  profile_data?: Record<string, any>;
  created_at: Date;
  updated_at: Date;
}

// Two-factor authentication interfaces
export interface TwoFactorSecret {
  id: string;
  user_id: string;
  secret: string;
  backup_codes: string[];
  created_at: Date;
  updated_at: Date;
}

export interface TwoFactorBackupCode {
  id: string;
  user_id: string;
  code: string;
  used: boolean;
  used_at?: Date;
  created_at: Date;
}

// User settings interface
export interface UserSettings {
  id: string;
  user_id: string;
  theme: 'light' | 'dark' | 'auto';
  language: string;
  timezone: string;
  email_notifications: boolean;
  push_notifications: boolean;
  two_factor_method: 'totp' | 'sms' | 'email';
  created_at: Date;
  updated_at: Date;
}

// Authentication request interfaces
export interface RegisterRequest {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  role?: UserRole;
}

export interface LoginRequest {
  email: string;
  password: string;
  remember_me?: boolean;
  two_factor_token?: string;
}

export interface RefreshTokenRequest {
  refresh_token: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  password: string;
}

export interface VerifyEmailRequest {
  token: string;
}

export interface ChangePasswordRequest {
  current_password: string;
  new_password: string;
}

export interface UpdateProfileRequest {
  first_name?: string;
  last_name?: string;
  avatar_url?: string;
}

export interface UpdateSettingsRequest {
  theme?: 'light' | 'dark' | 'auto';
  language?: string;
  timezone?: string;
  email_notifications?: boolean;
  push_notifications?: boolean;
  two_factor_method?: 'totp' | 'sms' | 'email';
}

// Two-factor authentication request interfaces
export interface Enable2FARequest {
  method: 'totp' | 'sms' | 'email';
}

export interface Verify2FARequest {
  token: string;
  method: 'totp' | 'sms' | 'email';
}

export interface Verify2FALoginRequest {
  email: string;
  two_factor_token: string;
}

export interface VerifyBackupCodeRequest {
  email: string;
  backup_code: string;
}

// OAuth request interfaces
export interface LinkOAuthRequest {
  provider: 'google' | 'github';
  access_token: string;
}

export interface UnlinkOAuthRequest {
  provider: 'google' | 'github';
}

// Authentication response interfaces
export interface AuthResponse {
  user: AuthUser;
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: 'Bearer';
}

export interface RefreshResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: 'Bearer';
}

export interface TwoFactorSetupResponse {
  secret: string;
  qr_code: string;
  backup_codes: string[];
}

export interface OAuthProviderResponse {
  providers: Array<{
    name: string;
    display_name: string;
    enabled: boolean;
    linked: boolean;
  }>;
}

// JWT payload interface
export interface JWTPayload {
  id: string;
  email: string;
  role: string;
  iat: number;
  exp: number;
}

// Rate limiting interfaces
export interface RateLimitConfig {
  windowMs: number;
  max: number;
  message: string;
  standardHeaders: boolean;
  legacyHeaders: boolean;
}

export interface RateLimitInfo {
  limit: number;
  remaining: number;
  reset: Date;
  retryAfter: number;
}

// Email template interfaces
export interface EmailTemplate {
  subject: string;
  html: string;
  text: string;
}

export interface EmailData {
  to: string;
  subject: string;
  html: string;
  text: string;
  from?: string;
}

// Validation error interface
export interface ValidationError {
  field: string;
  message: string;
  value?: any;
}

// API response interfaces
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  errors?: ValidationError[];
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

// Database query interfaces
export interface QueryOptions {
  limit?: number;
  offset?: number;
  orderBy?: string;
  orderDirection?: 'ASC' | 'DESC';
}

export interface UserQueryOptions extends QueryOptions {
  role?: UserRole;
  email_verified?: boolean;
  two_factor_enabled?: boolean;
  search?: string;
}

// Cache interfaces
export interface CacheOptions {
  ttl?: number;
  prefix?: string;
}

export interface CacheData<T = any> {
  key: string;
  value: T;
  ttl: number;
  created_at: Date;
  expires_at: Date;
}

// Event interfaces
export interface AuthEvent {
  type: 'user_registered' | 'user_logged_in' | 'user_logged_out' | 'password_changed' | 'email_verified' | '2fa_enabled' | '2fa_disabled';
  user_id: string;
  email: string;
  timestamp: Date;
  metadata?: Record<string, any>;
}

export interface SecurityEvent {
  type: 'failed_login' | 'password_reset_requested' | 'suspicious_activity' | 'account_locked' | 'account_unlocked';
  user_id?: string;
  email?: string;
  ip_address?: string;
  user_agent?: string;
  timestamp: Date;
  metadata?: Record<string, any>;
}

// Health check interfaces
export interface HealthStatus {
  status: 'healthy' | 'unhealthy' | 'degraded';
  timestamp: Date;
  uptime: number;
  version: string;
  environment: string;
}

export interface ServiceHealth {
  name: string;
  status: 'healthy' | 'unhealthy' | 'degraded';
  response_time?: number;
  error?: string;
  last_check: Date;
}

export interface HealthCheckResponse extends HealthStatus {
  services: ServiceHealth[];
  database: ServiceHealth;
  redis: ServiceHealth;
}

// Metrics interfaces
export interface MetricsData {
  timestamp: Date;
  requests_per_minute: number;
  average_response_time: number;
  error_rate: number;
  active_users: number;
  total_users: number;
  memory_usage: number;
  cpu_usage: number;
}

// Export all types
export type {
  AuthUser,
  UserSession,
  PasswordReset,
  EmailVerification,
  OAuthAccount,
  TwoFactorSecret,
  TwoFactorBackupCode,
  UserSettings,
  RegisterRequest,
  LoginRequest,
  RefreshTokenRequest,
  ForgotPasswordRequest,
  ResetPasswordRequest,
  VerifyEmailRequest,
  ChangePasswordRequest,
  UpdateProfileRequest,
  UpdateSettingsRequest,
  Enable2FARequest,
  Verify2FARequest,
  Verify2FALoginRequest,
  VerifyBackupCodeRequest,
  LinkOAuthRequest,
  UnlinkOAuthRequest,
  AuthResponse,
  RefreshResponse,
  TwoFactorSetupResponse,
  OAuthProviderResponse,
  JWTPayload,
  RateLimitConfig,
  RateLimitInfo,
  EmailTemplate,
  EmailData,
  ValidationError,
  ApiResponse,
  PaginatedResponse,
  QueryOptions,
  UserQueryOptions,
  CacheOptions,
  CacheData,
  AuthEvent,
  SecurityEvent,
  HealthStatus,
  ServiceHealth,
  HealthCheckResponse,
  MetricsData,
};

export * from './twoFactor';