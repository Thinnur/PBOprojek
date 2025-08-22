import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

/**
 * Request logging middleware
 */
export const requestLogger = (req: Request, res: Response, next: NextFunction): void => {
  const start = Date.now();
  
  // Log request details
  logger.info('Incoming request', {
    method: req.method,
    url: req.originalUrl,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    userId: (req as any).user?.id || 'anonymous',
    timestamp: new Date().toISOString(),
  });

  // Override res.end to log response details
  const originalEnd = res.end;
  res.end = function(chunk?: any, encoding?: any) {
    const duration = Date.now() - start;
    
    // Log response details
    logger.info('Response sent', {
      method: req.method,
      url: req.originalUrl,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      contentLength: res.get('Content-Length') || 0,
      userId: (req as any).user?.id || 'anonymous',
      timestamp: new Date().toISOString(),
    });

    // Call original end method
    originalEnd.call(this, chunk, encoding);
  };

  next();
};

/**
 * Performance monitoring middleware
 */
export const performanceMonitor = (req: Request, res: Response, next: NextFunction): void => {
  const start = process.hrtime();
  
  res.on('finish', () => {
    const [seconds, nanoseconds] = process.hrtime(start);
    const duration = seconds * 1000 + nanoseconds / 1000000; // Convert to milliseconds
    
    // Log slow requests
    if (duration > 1000) { // Log requests taking more than 1 second
      logger.warn('Slow request detected', {
        method: req.method,
        url: req.originalUrl,
        duration: `${duration.toFixed(2)}ms`,
        statusCode: res.statusCode,
        userId: (req as any).user?.id || 'anonymous',
      });
    }
    
    // Log performance metrics
    logger.debug('Request performance', {
      method: req.method,
      url: req.originalUrl,
      duration: `${duration.toFixed(2)}ms`,
      statusCode: res.statusCode,
    });
  });

  next();
};

/**
 * Request ID middleware for tracking requests
 */
export const requestId = (req: Request, res: Response, next: NextFunction): void => {
  const id = req.get('X-Request-ID') || generateRequestId();
  
  // Add request ID to request object
  (req as any).requestId = id;
  
  // Add request ID to response headers
  res.set('X-Request-ID', id);
  
  next();
};

/**
 * Generate a unique request ID
 */
function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Security headers middleware
 */
export const securityHeaders = (req: Request, res: Response, next: NextFunction): void => {
  // Security headers
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'X-XSS-Protection': '1; mode=block',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'geolocation=(), microphone=(), camera=()',
  });

  next();
};

/**
 * Request validation middleware
 */
export const validateRequest = (req: Request, res: Response, next: NextFunction): void => {
  // Check for required headers
  const requiredHeaders = ['Content-Type'];
  
  for (const header of requiredHeaders) {
    if (req.method !== 'GET' && req.method !== 'DELETE' && !req.get(header)) {
      logger.warn('Missing required header', {
        header,
        method: req.method,
        url: req.originalUrl,
      });
    }
  }

  // Validate content type for POST/PUT requests
  if ((req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH') && 
      req.get('Content-Type') !== 'application/json') {
    logger.warn('Invalid content type', {
      contentType: req.get('Content-Type'),
      method: req.method,
      url: req.originalUrl,
    });
  }

  next();
};

/**
 * Request size limit middleware
 */
export const requestSizeLimit = (req: Request, res: Response, next: NextFunction): void => {
  const contentLength = parseInt(req.get('Content-Length') || '0');
  const maxSize = 10 * 1024 * 1024; // 10MB
  
  if (contentLength > maxSize) {
    logger.warn('Request too large', {
      contentLength,
      maxSize,
      method: req.method,
      url: req.originalUrl,
    });
    
    res.status(413).json({
      success: false,
      error: {
        message: 'Request entity too large',
        code: 'PAYLOAD_TOO_LARGE',
      },
    });
    return;
  }

  next();
};

/**
 * API version middleware
 */
export const apiVersion = (req: Request, res: Response, next: NextFunction): void => {
  const version = req.get('X-API-Version') || 'v1';
  
  // Add version to request object
  (req as any).apiVersion = version;
  
  // Add version to response headers
  res.set('X-API-Version', version);
  
  next();
};