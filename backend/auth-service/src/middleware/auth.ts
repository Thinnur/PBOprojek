import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { jwtConfig } from '@/config';
import { AuthenticationError, AuthorizationError } from '@/middleware/errorHandler';
import { logger, securityLogger } from '@/utils/logger';

// Extend Request interface to include user
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: string;
        iat: number;
        exp: number;
      };
    }
  }
}

// JWT payload interface
interface JWTPayload {
  id: string;
  email: string;
  role: string;
  iat: number;
  exp: number;
}

// Authentication middleware
export const authMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
      throw new AuthenticationError('No authorization header');
    }

    const token = authHeader.startsWith('Bearer ')
      ? authHeader.substring(7)
      : authHeader;

    if (!token) {
      throw new AuthenticationError('No token provided');
    }

    // Verify JWT token
    const decoded = jwt.verify(token, jwtConfig.secret) as JWTPayload;
    
    // Check if token is expired
    if (decoded.exp < Date.now() / 1000) {
      throw new AuthenticationError('Token expired');
    }

    // Attach user to request
    req.user = decoded;

    // Log successful authentication
    logger.debug('User authenticated', {
      userId: decoded.id,
      email: decoded.email,
      role: decoded.role,
      requestId: req.requestId,
    });

    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      securityLogger.invalidToken('access', {
        token: req.headers.authorization ? '[REDACTED]' : 'none',
        error: error.message,
        requestId: req.requestId,
        ip: req.ip,
      });
      
      if (error.name === 'TokenExpiredError') {
        throw new AuthenticationError('Token expired');
      } else {
        throw new AuthenticationError('Invalid token');
      }
    }
    
    if (error instanceof AuthenticationError) {
      throw error;
    }
    
    logger.error('Authentication error:', error);
    throw new AuthenticationError('Authentication failed');
  }
};

// Optional authentication middleware (doesn't throw error if no token)
export const optionalAuthMiddleware = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
      return next();
    }

    const token = authHeader.startsWith('Bearer ')
      ? authHeader.substring(7)
      : authHeader;

    if (!token) {
      return next();
    }

    // Verify JWT token
    const decoded = jwt.verify(token, jwtConfig.secret) as JWTPayload;
    
    // Check if token is expired
    if (decoded.exp < Date.now() / 1000) {
      return next();
    }

    // Attach user to request
    req.user = decoded;

    logger.debug('Optional authentication successful', {
      userId: decoded.id,
      email: decoded.email,
      role: decoded.role,
      requestId: req.requestId,
    });

    next();
  } catch (error) {
    // Don't throw error for optional auth, just continue
    logger.debug('Optional authentication failed:', {
      error: error instanceof Error ? error.message : 'Unknown error',
      requestId: req.requestId,
    });
    next();
  }
};

// Role-based authorization middleware
export const requireRole = (roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new AuthenticationError('Authentication required');
    }

    if (!roles.includes(req.user.role)) {
      securityLogger.suspiciousActivity('unauthorized_role_access', {
        userId: req.user.id,
        userRole: req.user.role,
        requiredRoles: roles,
        requestId: req.requestId,
        ip: req.ip,
        url: req.originalUrl,
        method: req.method,
      });
      
      throw new AuthorizationError('Insufficient permissions');
    }

    logger.debug('Role authorization successful', {
      userId: req.user.id,
      userRole: req.user.role,
      requiredRoles: roles,
      requestId: req.requestId,
    });

    next();
  };
};

// Admin authorization middleware
export const requireAdmin = (req: Request, res: Response, next: NextFunction): void => {
  return requireRole(['admin'])(req, res, next);
};

// User authorization middleware (user can access their own resources)
export const requireUserOrAdmin = (req: Request, res: Response, next: NextFunction): void => {
  if (!req.user) {
    throw new AuthenticationError('Authentication required');
  }

  const resourceUserId = req.params.userId || req.params.id;
  
  if (req.user.role === 'admin' || req.user.id === resourceUserId) {
    logger.debug('User authorization successful', {
      userId: req.user.id,
      userRole: req.user.role,
      resourceUserId,
      requestId: req.requestId,
    });
    return next();
  }

  securityLogger.suspiciousActivity('unauthorized_resource_access', {
    userId: req.user.id,
    userRole: req.user.role,
    resourceUserId,
    requestId: req.requestId,
    ip: req.ip,
    url: req.originalUrl,
    method: req.method,
  });

  throw new AuthorizationError('Access denied');
};

// Generate JWT token
export const generateToken = (payload: {
  id: string;
  email: string;
  role: string;
}): string => {
  return jwt.sign(payload, jwtConfig.secret, {
    expiresIn: jwtConfig.expiresIn,
  });
};

// Generate refresh token
export const generateRefreshToken = (payload: {
  id: string;
  email: string;
  role: string;
}): string => {
  return jwt.sign(payload, jwtConfig.refreshSecret, {
    expiresIn: jwtConfig.refreshExpiresIn,
  });
};

// Verify refresh token
export const verifyRefreshToken = (token: string): JWTPayload => {
  try {
    return jwt.verify(token, jwtConfig.refreshSecret) as JWTPayload;
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      securityLogger.invalidToken('refresh', {
        error: error.message,
      });
      
      if (error.name === 'TokenExpiredError') {
        throw new AuthenticationError('Refresh token expired');
      } else {
        throw new AuthenticationError('Invalid refresh token');
      }
    }
    throw error;
  }
};

// Decode JWT token without verification (for logging purposes)
export const decodeToken = (token: string): any => {
  try {
    return jwt.decode(token);
  } catch (error) {
    logger.error('Token decode error:', error);
    return null;
  }
};

// Check if token is expired
export const isTokenExpired = (token: string): boolean => {
  try {
    const decoded = jwt.decode(token) as JWTPayload;
    return decoded.exp < Date.now() / 1000;
  } catch (error) {
    return true;
  }
};

// Get token expiration time
export const getTokenExpiration = (token: string): Date | null => {
  try {
    const decoded = jwt.decode(token) as JWTPayload;
    return new Date(decoded.exp * 1000);
  } catch (error) {
    return null;
  }
};

// Rate limiting for authentication endpoints
export const authRateLimit = {
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 requests per window
  message: {
    success: false,
    error: {
      message: 'Too many authentication attempts, please try again later.',
      code: 'AuthRateLimitExceeded',
    },
    timestamp: new Date().toISOString(),
  },
  skipSuccessfulRequests: false,
  standardHeaders: true,
  legacyHeaders: false,
};

// Export all authentication utilities
export default {
  authMiddleware,
  optionalAuthMiddleware,
  requireRole,
  requireAdmin,
  requireUserOrAdmin,
  generateToken,
  generateRefreshToken,
  verifyRefreshToken,
  decodeToken,
  isTokenExpired,
  getTokenExpiration,
  authRateLimit,
};