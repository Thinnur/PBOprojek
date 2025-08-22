import { Request, Response } from 'express';
import { createSuccessResponse } from '@/middleware/errorHandler';
import { logger } from '@/utils/logger';

export const healthCheck = async (req: Request, res: Response): Promise<void> => {
  try {
    const health = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      service: 'auth-service',
      version: process.env.npm_package_version || '1.0.0',
      environment: process.env.NODE_ENV || 'development',
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      features: {
        authentication: true,
        twoFactorAuth: true,
        rateLimiting: true,
        logging: true
      }
    };
    
    res.status(200).json(createSuccessResponse('Auth service is healthy', health));
  } catch (error) {
    logger.error('Health check error:', error);
    res.status(500).json({
      success: false,
      message: 'Health check failed',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
};