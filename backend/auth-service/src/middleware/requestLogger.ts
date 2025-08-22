import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { logger, performanceLogger } from '@/utils/logger';

// Extend Request interface to include request ID
declare global {
  namespace Express {
    interface Request {
      requestId: string;
      startTime: number;
    }
  }
}

// Request logger middleware
export const requestLogger = (req: Request, res: Response, next: NextFunction): void => {
  // Generate unique request ID
  req.requestId = uuidv4();
  req.startTime = Date.now();

  // Log incoming request
  logger.info('Incoming request', {
    requestId: req.requestId,
    method: req.method,
    url: req.originalUrl,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    userId: (req as any).user?.id,
    headers: {
      'content-type': req.get('Content-Type'),
      'accept': req.get('Accept'),
      'authorization': req.get('Authorization') ? '[REDACTED]' : undefined,
    },
  });

  // Override res.end to log response
  const originalEnd = res.end;
  res.end = function(chunk?: any, encoding?: any) {
    const duration = Date.now() - req.startTime;
    const contentLength = res.get('Content-Length') || 0;

    // Log response
    logger.info('Response sent', {
      requestId: req.requestId,
      method: req.method,
      url: req.originalUrl,
      statusCode: res.statusCode,
      duration: `${duration}ms`,
      contentLength,
      userId: (req as any).user?.id,
    });

    // Log slow requests
    if (duration > 1000) {
      performanceLogger.slowRequest(req.method, req.originalUrl, duration, {
        requestId: req.requestId,
        userId: (req as any).user?.id,
      });
    }

    // Call original end method
    originalEnd.call(this, chunk, encoding);
  };

  next();
};

// Request ID middleware (standalone)
export const requestIdMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  req.requestId = req.get('X-Request-ID') || uuidv4();
  res.setHeader('X-Request-ID', req.requestId);
  next();
};

// Security headers middleware
export const securityHeaders = (req: Request, res: Response, next: NextFunction): void => {
  // Remove server information
  res.removeHeader('X-Powered-By');
  
  // Add security headers
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  
  next();
};

// Request validation middleware
export const requestValidation = (req: Request, res: Response, next: NextFunction): void => {
  // Check content type for POST/PUT/PATCH requests
  if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
    const contentType = req.get('Content-Type');
    if (!contentType || !contentType.includes('application/json')) {
      logger.warn('Invalid content type', {
        requestId: req.requestId,
        method: req.method,
        url: req.originalUrl,
        contentType,
      });
    }
  }

  // Check request size
  const contentLength = parseInt(req.get('Content-Length') || '0', 10);
  const maxSize = 10 * 1024 * 1024; // 10MB
  
  if (contentLength > maxSize) {
    logger.warn('Request too large', {
      requestId: req.requestId,
      method: req.method,
      url: req.originalUrl,
      contentLength,
      maxSize,
    });
  }

  next();
};

// Request size limit middleware
export const requestSizeLimit = (limit: string = '10mb') => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const contentLength = parseInt(req.get('Content-Length') || '0', 10);
    const limitBytes = parseSizeLimit(limit);
    
    if (contentLength > limitBytes) {
      logger.warn('Request size limit exceeded', {
        requestId: req.requestId,
        method: req.method,
        url: req.originalUrl,
        contentLength,
        limitBytes,
        limit,
      });
      
      return res.status(413).json({
        success: false,
        error: {
          message: 'Request entity too large',
          code: 'RequestTooLarge',
        },
        timestamp: new Date().toISOString(),
      });
    }
    
    next();
  };
};

// Parse size limit string (e.g., '10mb', '1gb')
const parseSizeLimit = (limit: string): number => {
  const units: { [key: string]: number } = {
    b: 1,
    kb: 1024,
    mb: 1024 * 1024,
    gb: 1024 * 1024 * 1024,
  };
  
  const match = limit.toLowerCase().match(/^(\d+(?:\.\d+)?)\s*(b|kb|mb|gb)$/);
  if (!match) {
    return 10 * 1024 * 1024; // Default to 10MB
  }
  
  const [, size, unit] = match;
  return Math.floor(parseFloat(size) * units[unit]);
};

// Request sanitization middleware
export const requestSanitization = (req: Request, res: Response, next: NextFunction): void => {
  // Sanitize request body (remove sensitive fields from logs)
  if (req.body) {
    const sanitizedBody = { ...req.body };
    
    // Remove sensitive fields
    const sensitiveFields = ['password', 'token', 'secret', 'key', 'authorization'];
    sensitiveFields.forEach(field => {
      if (sanitizedBody[field]) {
        sanitizedBody[field] = '[REDACTED]';
      }
    });
    
    // Log sanitized body for debugging
    if (process.env.NODE_ENV === 'development') {
      logger.debug('Request body', {
        requestId: req.requestId,
        method: req.method,
        url: req.originalUrl,
        body: sanitizedBody,
      });
    }
  }
  
  next();
};

// Response time middleware
export const responseTime = (req: Request, res: Response, next: NextFunction): void => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    res.setHeader('X-Response-Time', `${duration}ms`);
  });
  
  next();
};

// Memory usage monitoring middleware
export const memoryMonitoring = (req: Request, res: Response, next: NextFunction): void => {
  const startMemory = process.memoryUsage();
  
  res.on('finish', () => {
    const endMemory = process.memoryUsage();
    const memoryDiff = {
      rss: endMemory.rss - startMemory.rss,
      heapUsed: endMemory.heapUsed - startMemory.heapUsed,
      heapTotal: endMemory.heapTotal - startMemory.heapTotal,
      external: endMemory.external - startMemory.external,
    };
    
    // Log significant memory usage
    if (Math.abs(memoryDiff.heapUsed) > 1024 * 1024) { // 1MB
      performanceLogger.memoryUsage(endMemory);
    }
  });
  
  next();
};

// Export all middleware
export default {
  requestLogger,
  requestIdMiddleware,
  securityHeaders,
  requestValidation,
  requestSizeLimit,
  requestSanitization,
  responseTime,
  memoryMonitoring,
};