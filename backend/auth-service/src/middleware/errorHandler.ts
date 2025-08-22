import { Request, Response, NextFunction } from 'express';
import { logger } from '@/utils/logger';

// Custom error classes
export class ApplicationError extends Error {
  public statusCode: number;
  public isOperational: boolean;

  constructor(message: string, statusCode: number = 500, isOperational: boolean = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends ApplicationError {
  constructor(message: string, public field?: string) {
    super(message, 400);
    this.name = 'ValidationError';
  }
}

export class AuthenticationError extends ApplicationError {
  constructor(message: string = 'Authentication failed') {
    super(message, 401);
    this.name = 'AuthenticationError';
  }
}

export class AuthorizationError extends ApplicationError {
  constructor(message: string = 'Access denied') {
    super(message, 403);
    this.name = 'AuthorizationError';
  }
}

export class NotFoundError extends ApplicationError {
  constructor(message: string = 'Resource not found') {
    super(message, 404);
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends ApplicationError {
  constructor(message: string = 'Resource conflict') {
    super(message, 409);
    this.name = 'ConflictError';
  }
}

export class RateLimitError extends ApplicationError {
  constructor(message: string = 'Too many requests') {
    super(message, 429);
    this.name = 'RateLimitError';
  }
}

export class ServiceUnavailableError extends ApplicationError {
  constructor(message: string = 'Service temporarily unavailable') {
    super(message, 503);
    this.name = 'ServiceUnavailableError';
  }
}

// Type for application errors
export type AppError = ApplicationError | Error;

// Error response interface
interface ErrorResponse {
  success: false;
  error: {
    message: string;
    code?: string;
    field?: string;
    details?: any;
  };
  timestamp: string;
  path: string;
  method: string;
}

// Central error handling middleware
export const errorHandler = (
  error: AppError,
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  // Log the error
  logger.error('Error occurred:', {
    message: error.message,
    stack: error.stack,
    url: req.originalUrl,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    userId: (req as any).user?.id,
  });

  // Determine status code and message
  let statusCode = 500;
  let message = 'Internal server error';
  let code: string | undefined;
  let field: string | undefined;
  let details: any = undefined;

  if (error instanceof ApplicationError) {
    statusCode = error.statusCode;
    message = error.message;
    code = error.name;

    if (error instanceof ValidationError) {
      field = error.field;
    }
  } else if (error.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation failed';
    code = 'ValidationError';
    details = error;
  } else if (error.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid ID format';
    code = 'CastError';
  } else if (error.name === 'MongoError' || error.name === 'MongoServerError') {
    if ((error as any).code === 11000) {
      statusCode = 409;
      message = 'Duplicate key error';
      code = 'DuplicateKeyError';
    } else {
      statusCode = 500;
      message = 'Database error';
      code = 'DatabaseError';
    }
  } else if (error.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid token';
    code = 'InvalidTokenError';
  } else if (error.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Token expired';
    code = 'TokenExpiredError';
  } else if (error.name === 'MulterError') {
    statusCode = 400;
    message = 'File upload error';
    code = 'FileUploadError';
    details = error;
  }

  // Create error response
  const errorResponse: ErrorResponse = {
    success: false,
    error: {
      message,
      code,
      field,
      details: process.env.NODE_ENV === 'development' ? details : undefined,
    },
    timestamp: new Date().toISOString(),
    path: req.originalUrl,
    method: req.method,
  };

  // Send error response
  res.status(statusCode).json(errorResponse);
};

// Async handler wrapper
export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// 404 handler
export const notFoundHandler = (req: Request, res: Response) => {
  const error = new NotFoundError(`Route ${req.originalUrl} not found`);
  res.status(404).json({
    success: false,
    error: {
      message: error.message,
      code: error.name,
    },
    timestamp: new Date().toISOString(),
    path: req.originalUrl,
    method: req.method,
  });
};

// Graceful shutdown handler
export const gracefulShutdown = (signal: string) => {
  logger.info(`Received ${signal}. Starting graceful shutdown...`);
  
  // Close server
  process.exit(0);
};

// Unhandled rejection handler
export const unhandledRejectionHandler = (reason: any, promise: Promise<any>) => {
  logger.error('Unhandled Rejection at:', {
    promise,
    reason,
    stack: reason?.stack,
  });
  
  // Don't exit the process, just log the error
  // process.exit(1);
};

// Uncaught exception handler
export const uncaughtExceptionHandler = (error: Error) => {
  logger.error('Uncaught Exception:', {
    message: error.message,
    stack: error.stack,
  });
  
  // Exit the process
  process.exit(1);
};

// Setup global error handlers
export const setupErrorHandlers = () => {
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  process.on('unhandledRejection', unhandledRejectionHandler);
  process.on('uncaughtException', uncaughtExceptionHandler);
};

// Validation error formatter
export const formatValidationError = (error: any) => {
  if (error.name === 'ValidationError') {
    const messages = Object.values(error.errors).map((err: any) => err.message);
    return new ValidationError(messages.join(', '));
  }
  return error;
};

// Database error formatter
export const formatDatabaseError = (error: any) => {
  if (error.name === 'MongoError' || error.name === 'MongoServerError') {
    if (error.code === 11000) {
      const field = Object.keys(error.keyValue)[0];
      return new ConflictError(`${field} already exists`);
    }
  }
  return error;
};

// JWT error formatter
export const formatJWTError = (error: any) => {
  if (error.name === 'JsonWebTokenError') {
    return new AuthenticationError('Invalid token');
  }
  if (error.name === 'TokenExpiredError') {
    return new AuthenticationError('Token expired');
  }
  return error;
};

// Rate limit error formatter
export const formatRateLimitError = (error: any) => {
  if (error.statusCode === 429) {
    return new RateLimitError('Too many requests. Please try again later.');
  }
  return error;
};

// Error response helper
export const createErrorResponse = (
  message: string,
  statusCode: number = 500,
  code?: string,
  field?: string,
  details?: any,
) => {
  return {
    success: false,
    error: {
      message,
      code,
      field,
      details,
    },
    timestamp: new Date().toISOString(),
  };
};

// Success response helper
export const createSuccessResponse = (data: any, message?: string) => {
  return {
    success: true,
    data,
    message,
    timestamp: new Date().toISOString(),
  };
};