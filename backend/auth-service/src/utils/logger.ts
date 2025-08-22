import winston from 'winston';
import { loggingConfig } from '@/config';

// Define log levels
const levels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4,
};

// Define colors for each level
const colors = {
  error: 'red',
  warn: 'yellow',
  info: 'green',
  http: 'magenta',
  debug: 'white',
};

// Tell winston that you want to link the colors
winston.addColors(colors);

// Define which level to log based on environment
const level = () => {
  const env = process.env.NODE_ENV || 'development';
  const isDevelopment = env === 'development';
  return isDevelopment ? 'debug' : loggingConfig.level;
};

// Define format for logs
const format = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss:ms' }),
  winston.format.colorize({ all: true }),
  winston.format.printf(
    (info) => `${info.timestamp} ${info.level}: ${info.message}`,
  ),
);

// Define format for file logs (without colors)
const fileFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss:ms' }),
  winston.format.errors({ stack: true }),
  winston.format.json(),
);

// Define transports
const transports = [
  // Console transport
  new winston.transports.Console({
    format,
  }),
  // Error log file
  new winston.transports.File({
    filename: `${loggingConfig.filePath}/error.log`,
    level: 'error',
    format: fileFormat,
    maxsize: loggingConfig.maxSize,
    maxFiles: loggingConfig.maxFiles,
  }),
  // Combined log file
  new winston.transports.File({
    filename: `${loggingConfig.filePath}/combined.log`,
    format: fileFormat,
    maxsize: loggingConfig.maxSize,
    maxFiles: loggingConfig.maxFiles,
  }),
];

// Create the logger
export const logger = winston.createLogger({
  level: level(),
  levels,
  format,
  transports,
  exitOnError: false,
});

// Create a stream object for Morgan
export const stream = {
  write: (message: string) => {
    logger.http(message.trim());
  },
};

// Logger utility functions
export const logError = (error: Error, context?: string) => {
  logger.error(`${context ? `[${context}] ` : ''}${error.message}`, {
    stack: error.stack,
    name: error.name,
  });
};

export const logInfo = (message: string, meta?: any) => {
  logger.info(message, meta);
};

export const logWarn = (message: string, meta?: any) => {
  logger.warn(message, meta);
};

export const logDebug = (message: string, meta?: any) => {
  logger.debug(message, meta);
};

export const logHttp = (message: string, meta?: any) => {
  logger.http(message, meta);
};

// Request logger middleware
export const requestLogger = (req: any, res: any, next: any) => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    const logMessage = `${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`;
    
    if (res.statusCode >= 400) {
      logger.warn(logMessage, {
        method: req.method,
        url: req.originalUrl,
        statusCode: res.statusCode,
        duration,
        userAgent: req.get('User-Agent'),
        ip: req.ip,
      });
    } else {
      logger.http(logMessage, {
        method: req.method,
        url: req.originalUrl,
        statusCode: res.statusCode,
        duration,
        userAgent: req.get('User-Agent'),
        ip: req.ip,
      });
    }
  });
  
  next();
};

// Authentication event logger
export const authLogger = {
  login: (userId: string, method: string, success: boolean, meta?: any) => {
    const level = success ? 'info' : 'warn';
    logger[level](`User login attempt: ${method}`, {
      userId,
      method,
      success,
      timestamp: new Date().toISOString(),
      ...meta,
    });
  },

  register: (email: string, success: boolean, meta?: any) => {
    const level = success ? 'info' : 'warn';
    logger[level](`User registration attempt`, {
      email,
      success,
      timestamp: new Date().toISOString(),
      ...meta,
    });
  },

  logout: (userId: string, meta?: any) => {
    logger.info(`User logout`, {
      userId,
      timestamp: new Date().toISOString(),
      ...meta,
    });
  },

  passwordReset: (email: string, success: boolean, meta?: any) => {
    const level = success ? 'info' : 'warn';
    logger[level](`Password reset attempt`, {
      email,
      success,
      timestamp: new Date().toISOString(),
      ...meta,
    });
  },

  twoFactorAuth: (userId: string, action: string, success: boolean, meta?: any) => {
    const level = success ? 'info' : 'warn';
    logger[level](`2FA ${action}`, {
      userId,
      action,
      success,
      timestamp: new Date().toISOString(),
      ...meta,
    });
  },

  oauth: (provider: string, userId: string, success: boolean, meta?: any) => {
    const level = success ? 'info' : 'warn';
    logger[level](`OAuth ${provider} attempt`, {
      provider,
      userId,
      success,
      timestamp: new Date().toISOString(),
      ...meta,
    });
  },
};

// Security event logger
export const securityLogger = {
  suspiciousActivity: (type: string, details: any) => {
    logger.warn(`Suspicious activity detected: ${type}`, {
      type,
      details,
      timestamp: new Date().toISOString(),
      ip: details.ip,
      userAgent: details.userAgent,
    });
  },

  rateLimitExceeded: (ip: string, endpoint: string) => {
    logger.warn(`Rate limit exceeded`, {
      ip,
      endpoint,
      timestamp: new Date().toISOString(),
    });
  },

  invalidToken: (tokenType: string, details: any) => {
    logger.warn(`Invalid ${tokenType} token`, {
      tokenType,
      details,
      timestamp: new Date().toISOString(),
    });
  },

  accountLocked: (userId: string, reason: string) => {
    logger.warn(`Account locked`, {
      userId,
      reason,
      timestamp: new Date().toISOString(),
    });
  },
};

// Database logger
export const dbLogger = {
  query: (query: string, duration: number, meta?: any) => {
    if (duration > 1000) {
      logger.warn(`Slow database query`, {
        query,
        duration,
        timestamp: new Date().toISOString(),
        ...meta,
      });
    } else {
      logger.debug(`Database query`, {
        query,
        duration,
        timestamp: new Date().toISOString(),
        ...meta,
      });
    }
  },

  connection: (action: string, success: boolean, meta?: any) => {
    const level = success ? 'info' : 'error';
    logger[level](`Database ${action}`, {
      action,
      success,
      timestamp: new Date().toISOString(),
      ...meta,
    });
  },
};

// Email logger
export const emailLogger = {
  sent: (to: string, subject: string, success: boolean, meta?: any) => {
    const level = success ? 'info' : 'error';
    logger[level](`Email sent`, {
      to,
      subject,
      success,
      timestamp: new Date().toISOString(),
      ...meta,
    });
  },

  failed: (to: string, subject: string, error: Error, meta?: any) => {
    logger.error(`Email failed to send`, {
      to,
      subject,
      error: error.message,
      stack: error.stack,
      timestamp: new Date().toISOString(),
      ...meta,
    });
  },
};

// Performance logger
export const performanceLogger = {
  slowRequest: (method: string, url: string, duration: number, meta?: any) => {
    logger.warn(`Slow request detected`, {
      method,
      url,
      duration,
      timestamp: new Date().toISOString(),
      ...meta,
    });
  },

  memoryUsage: (usage: NodeJS.MemoryUsage) => {
    logger.debug(`Memory usage`, {
      rss: usage.rss,
      heapTotal: usage.heapTotal,
      heapUsed: usage.heapUsed,
      external: usage.external,
      timestamp: new Date().toISOString(),
    });
  },
};

// Export default logger instance
export default logger;