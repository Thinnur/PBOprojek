import { z } from 'zod';
import { schemas } from '@taskflow/shared';

// Import shared schemas
const { register, login, createTask, createProject, createTeam } = schemas;

// Auth-specific validation schemas
export const authSchemas = {
  // Registration validation
  register: z.object({
    email: z.string().email('Invalid email address'),
    password: z.string()
      .min(8, 'Password must be at least 8 characters long')
      .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, 
        'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'),
    first_name: z.string().min(1, 'First name is required').max(50, 'First name must be less than 50 characters'),
    last_name: z.string().min(1, 'Last name is required').max(50, 'Last name must be less than 50 characters'),
    role: z.enum(['user', 'admin']).optional().default('user'),
    accept_terms: z.boolean().refine(val => val === true, 'You must accept the terms and conditions'),
    accept_privacy: z.boolean().refine(val => val === true, 'You must accept the privacy policy'),
  }),

  // Login validation
  login: z.object({
    email: z.string().email('Invalid email address'),
    password: z.string().min(1, 'Password is required'),
    remember_me: z.boolean().optional().default(false),
    two_factor_token: z.string().optional(),
  }),

  // Refresh token validation
  refreshToken: z.object({
    refresh_token: z.string().min(1, 'Refresh token is required'),
  }),

  // Logout validation
  logout: z.object({
    refresh_token: z.string().optional(),
    all_sessions: z.boolean().optional().default(false),
  }),

  // Forgot password validation
  forgotPassword: z.object({
    email: z.string().email('Invalid email address'),
  }),

  // Reset password validation
  resetPassword: z.object({
    token: z.string().min(1, 'Reset token is required'),
    password: z.string()
      .min(8, 'Password must be at least 8 characters long')
      .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, 
        'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'),
    confirm_password: z.string().min(1, 'Password confirmation is required'),
  }).refine((data) => data.password === data.confirm_password, {
    message: "Passwords don't match",
    path: ["confirm_password"],
  }),

  // Email verification validation
  verifyEmail: z.object({
    token: z.string().min(1, 'Verification token is required'),
  }),

  // Change password validation
  changePassword: z.object({
    current_password: z.string().min(1, 'Current password is required'),
    new_password: z.string()
      .min(8, 'Password must be at least 8 characters long')
      .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, 
        'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'),
    confirm_password: z.string().min(1, 'Password confirmation is required'),
  }).refine((data) => data.new_password === data.confirm_password, {
    message: "Passwords don't match",
    path: ["confirm_password"],
  }),

  // Update profile validation
  updateProfile: z.object({
    first_name: z.string().min(1, 'First name is required').max(50, 'First name must be less than 50 characters').optional(),
    last_name: z.string().min(1, 'Last name is required').max(50, 'Last name must be less than 50 characters').optional(),
    avatar_url: z.string().url('Invalid avatar URL').optional(),
    bio: z.string().max(500, 'Bio must be less than 500 characters').optional(),
    phone: z.string().regex(/^\+?[\d\s\-\(\)]+$/, 'Invalid phone number format').optional(),
    date_of_birth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date format (YYYY-MM-DD)').optional(),
    location: z.string().max(100, 'Location must be less than 100 characters').optional(),
    website: z.string().url('Invalid website URL').optional(),
  }),

  // Update settings validation
  updateSettings: z.object({
    theme: z.enum(['light', 'dark', 'auto']).optional(),
    language: z.string().min(2, 'Language code must be at least 2 characters').max(5, 'Language code must be less than 5 characters').optional(),
    timezone: z.string().min(1, 'Timezone is required').optional(),
    email_notifications: z.boolean().optional(),
    push_notifications: z.boolean().optional(),
    two_factor_method: z.enum(['totp', 'sms', 'email']).optional(),
    marketing_emails: z.boolean().optional(),
    security_alerts: z.boolean().optional(),
    weekly_digest: z.boolean().optional(),
  }),

  // Two-factor authentication validation
  enable2FA: z.object({
    method: z.enum(['totp', 'sms', 'email']),
    phone: z.string().regex(/^\+?[\d\s\-\(\)]+$/, 'Invalid phone number format').optional(),
  }),

  verify2FA: z.object({
    token: z.string().min(6, 'Token must be at least 6 characters').max(8, 'Token must be less than 8 characters'),
    method: z.enum(['totp', 'sms', 'email']),
  }),

  verify2FALogin: z.object({
    email: z.string().email('Invalid email address'),
    two_factor_token: z.string().min(6, 'Token must be at least 6 characters').max(8, 'Token must be less than 8 characters'),
  }),

  disable2FA: z.object({
    password: z.string().min(1, 'Password is required'),
    two_factor_token: z.string().min(6, 'Token must be at least 6 characters').max(8, 'Token must be less than 8 characters'),
  }),

  verifyBackupCode: z.object({
    email: z.string().email('Invalid email address'),
    backup_code: z.string().length(10, 'Backup code must be exactly 10 characters'),
  }),

  regenerateBackupCodes: z.object({
    password: z.string().min(1, 'Password is required'),
    two_factor_token: z.string().min(6, 'Token must be at least 6 characters').max(8, 'Token must be less than 8 characters'),
  }),

  // OAuth validation
  linkOAuth: z.object({
    provider: z.enum(['google', 'github']),
    access_token: z.string().min(1, 'Access token is required'),
    code: z.string().optional(),
    state: z.string().optional(),
  }),

  unlinkOAuth: z.object({
    provider: z.enum(['google', 'github']),
    password: z.string().min(1, 'Password is required'),
  }),

  // Session management validation
  revokeSession: z.object({
    session_id: z.string().uuid('Invalid session ID'),
  }),

  revokeAllSessions: z.object({
    password: z.string().min(1, 'Password is required'),
    current_session: z.boolean().optional().default(false),
  }),

  // User management validation (admin only)
  createUser: z.object({
    email: z.string().email('Invalid email address'),
    password: z.string()
      .min(8, 'Password must be at least 8 characters long')
      .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, 
        'Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'),
    first_name: z.string().min(1, 'First name is required').max(50, 'First name must be less than 50 characters'),
    last_name: z.string().min(1, 'Last name is required').max(50, 'Last name must be less than 50 characters'),
    role: z.enum(['user', 'admin']).default('user'),
    email_verified: z.boolean().default(false),
    two_factor_enabled: z.boolean().default(false),
  }),

  updateUser: z.object({
    first_name: z.string().min(1, 'First name is required').max(50, 'First name must be less than 50 characters').optional(),
    last_name: z.string().min(1, 'Last name is required').max(50, 'Last name must be less than 50 characters').optional(),
    role: z.enum(['user', 'admin']).optional(),
    email_verified: z.boolean().optional(),
    two_factor_enabled: z.boolean().optional(),
    locked_until: z.string().datetime().optional(),
    login_attempts: z.number().min(0).max(10).optional(),
  }),

  // Query parameters validation
  userQuery: z.object({
    page: z.string().transform(Number).pipe(z.number().min(1).max(1000)).optional().default(1),
    limit: z.string().transform(Number).pipe(z.number().min(1).max(100)).optional().default(20),
    search: z.string().min(1).max(100).optional(),
    role: z.enum(['user', 'admin']).optional(),
    email_verified: z.string().transform(val => val === 'true').optional(),
    two_factor_enabled: z.string().transform(val => val === 'true').optional(),
    sort_by: z.enum(['created_at', 'updated_at', 'email', 'first_name', 'last_name', 'role']).optional().default('created_at'),
    sort_order: z.enum(['asc', 'desc']).optional().default('desc'),
  }),

  // Pagination validation
  pagination: z.object({
    page: z.number().min(1).max(1000).optional().default(1),
    limit: z.number().min(1).max(100).optional().default(20),
    sort_by: z.string().optional(),
    sort_order: z.enum(['asc', 'desc']).optional().default('desc'),
  }),

  // ID parameter validation
  idParam: z.object({
    id: z.string().uuid('Invalid ID format'),
  }),

  // Email parameter validation
  emailParam: z.object({
    email: z.string().email('Invalid email address'),
  }),

  // Token parameter validation
  tokenParam: z.object({
    token: z.string().min(1, 'Token is required'),
  }),

  // Provider parameter validation
  providerParam: z.object({
    provider: z.enum(['google', 'github']),
  }),

  // Session ID parameter validation
  sessionIdParam: z.object({
    sessionId: z.string().uuid('Invalid session ID'),
  }),
};

// Custom validation functions
export const customValidators = {
  // Password strength validation
  validatePasswordStrength: (password: string): { isValid: boolean; errors: string[] } => {
    const errors: string[] = [];
    
    if (password.length < 8) {
      errors.push('Password must be at least 8 characters long');
    }
    
    if (!/(?=.*[a-z])/.test(password)) {
      errors.push('Password must contain at least one lowercase letter');
    }
    
    if (!/(?=.*[A-Z])/.test(password)) {
      errors.push('Password must contain at least one uppercase letter');
    }
    
    if (!/(?=.*\d)/.test(password)) {
      errors.push('Password must contain at least one number');
    }
    
    if (!/(?=.*[@$!%*?&])/.test(password)) {
      errors.push('Password must contain at least one special character (@$!%*?&)');
    }
    
    return {
      isValid: errors.length === 0,
      errors,
    };
  },

  // Email domain validation
  validateEmailDomain: (email: string, allowedDomains?: string[]): boolean => {
    if (!allowedDomains || allowedDomains.length === 0) {
      return true;
    }
    
    const domain = email.split('@')[1];
    return allowedDomains.includes(domain);
  },

  // Phone number validation
  validatePhoneNumber: (phone: string): boolean => {
    const phoneRegex = /^\+?[\d\s\-\(\)]+$/;
    return phoneRegex.test(phone) && phone.replace(/[\s\-\(\)]/g, '').length >= 10;
  },

  // Username validation
  validateUsername: (username: string): { isValid: boolean; errors: string[] } => {
    const errors: string[] = [];
    
    if (username.length < 3) {
      errors.push('Username must be at least 3 characters long');
    }
    
    if (username.length > 30) {
      errors.push('Username must be less than 30 characters long');
    }
    
    if (!/^[a-zA-Z0-9_-]+$/.test(username)) {
      errors.push('Username can only contain letters, numbers, underscores, and hyphens');
    }
    
    if (/^[0-9]/.test(username)) {
      errors.push('Username cannot start with a number');
    }
    
    return {
      isValid: errors.length === 0,
      errors,
    };
  },

  // URL validation
  validateURL: (url: string): boolean => {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  },

  // Date validation
  validateDate: (date: string): boolean => {
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(date)) {
      return false;
    }
    
    const dateObj = new Date(date);
    return !isNaN(dateObj.getTime()) && dateObj.toISOString().split('T')[0] === date;
  },

  // Age validation
  validateAge: (dateOfBirth: string, minAge: number = 13, maxAge: number = 120): boolean => {
    const birthDate = new Date(dateOfBirth);
    const today = new Date();
    const age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      return age - 1 >= minAge && age - 1 <= maxAge;
    }
    
    return age >= minAge && age <= maxAge;
  },
};

// Validation middleware factory
export const createValidationMiddleware = (schema: z.ZodSchema) => {
  return (req: any, res: any, next: any) => {
    try {
      const validatedData = schema.parse(req.body);
      req.body = validatedData;
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errors = error.errors.map(err => ({
          field: err.path.join('.'),
          message: err.message,
          value: err.input,
        }));
        
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors,
        });
      }
      
      next(error);
    }
  };
};

// Query validation middleware factory
export const createQueryValidationMiddleware = (schema: z.ZodSchema) => {
  return (req: any, res: any, next: any) => {
    try {
      const validatedData = schema.parse(req.query);
      req.query = validatedData;
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errors = error.errors.map(err => ({
          field: err.path.join('.'),
          message: err.message,
          value: err.input,
        }));
        
        return res.status(400).json({
          success: false,
          message: 'Query validation failed',
          errors,
        });
      }
      
      next(error);
    }
  };
};

// Params validation middleware factory
export const createParamsValidationMiddleware = (schema: z.ZodSchema) => {
  return (req: any, res: any, next: any) => {
    try {
      const validatedData = schema.parse(req.params);
      req.params = validatedData;
      next();
    } catch (error) {
      if (error instanceof z.ZodError) {
        const errors = error.errors.map(err => ({
          field: err.path.join('.'),
          message: err.message,
          value: err.input,
        }));
        
        return res.status(400).json({
          success: false,
          message: 'Parameter validation failed',
          errors,
        });
      }
      
      next(error);
    }
  };
};

// Export all schemas and validators
export default {
  schemas: authSchemas,
  validators: customValidators,
  createValidationMiddleware,
  createQueryValidationMiddleware,
  createParamsValidationMiddleware,
};

export * from './twoFactorValidators';