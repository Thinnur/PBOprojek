import { Router, Request, Response } from 'express';
import { asyncHandler } from '../middleware/errorHandler';
import { logger } from '../utils/logger';
import { config } from '../config';

const router = Router();

/**
 * @swagger
 * /health:
 *   get:
 *     summary: Health check endpoint
 *     description: Returns the health status of the API Gateway
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: API Gateway is healthy
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: API Gateway is healthy
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                 uptime:
 *                   type: number
 *                   description: Server uptime in seconds
 *                 version:
 *                   type: string
 *                   example: 1.0.0
 *                 environment:
 *                   type: string
 *                   example: development
 */
router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const uptime = process.uptime();
  const memoryUsage = process.memoryUsage();
  
  logger.debug('Health check requested', {
    uptime,
    memoryUsage,
    timestamp: new Date().toISOString(),
  });

  res.status(200).json({
    success: true,
    message: 'API Gateway is healthy',
    timestamp: new Date().toISOString(),
    uptime: Math.floor(uptime),
    version: process.env.npm_package_version || '1.0.0',
    environment: config.nodeEnv,
    memory: {
      rss: Math.round(memoryUsage.rss / 1024 / 1024), // MB
      heapTotal: Math.round(memoryUsage.heapTotal / 1024 / 1024), // MB
      heapUsed: Math.round(memoryUsage.heapUsed / 1024 / 1024), // MB
      external: Math.round(memoryUsage.external / 1024 / 1024), // MB
    },
  });
}));

/**
 * @swagger
 * /health/ready:
 *   get:
 *     summary: Readiness check endpoint
 *     description: Returns the readiness status of the API Gateway and its dependencies
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: API Gateway is ready to serve requests
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: API Gateway is ready
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                 services:
 *                   type: object
 *                   properties:
 *                     auth:
 *                       type: object
 *                       properties:
 *                         status:
 *                           type: string
 *                           example: healthy
 *                         responseTime:
 *                           type: number
 *                           example: 45
 *                     task:
 *                       type: object
 *                       properties:
 *                         status:
 *                           type: string
 *                           example: healthy
 *                         responseTime:
 *                           type: number
 *                           example: 32
 *       503:
 *         description: API Gateway is not ready
 */
router.get('/ready', asyncHandler(async (req: Request, res: Response) => {
  const services = {
    auth: { status: 'unknown', responseTime: 0 },
    task: { status: 'unknown', responseTime: 0 },
    notification: { status: 'unknown', responseTime: 0 },
    file: { status: 'unknown', responseTime: 0 },
  };

  let allHealthy = true;

  // Check auth service
  try {
    const authStart = Date.now();
    const authResponse = await fetch(`${config.authServiceUrl}/health`, {
      method: 'GET',
      timeout: 5000,
    });
    const authResponseTime = Date.now() - authStart;
    
    services.auth = {
      status: authResponse.ok ? 'healthy' : 'unhealthy',
      responseTime: authResponseTime,
    };
    
    if (!authResponse.ok) allHealthy = false;
  } catch (error) {
    services.auth = { status: 'unreachable', responseTime: 0 };
    allHealthy = false;
  }

  // Check task service
  try {
    const taskStart = Date.now();
    const taskResponse = await fetch(`${config.taskServiceUrl}/health`, {
      method: 'GET',
      timeout: 5000,
    });
    const taskResponseTime = Date.now() - taskStart;
    
    services.task = {
      status: taskResponse.ok ? 'healthy' : 'unhealthy',
      responseTime: taskResponseTime,
    };
    
    if (!taskResponse.ok) allHealthy = false;
  } catch (error) {
    services.task = { status: 'unreachable', responseTime: 0 };
    allHealthy = false;
  }

  // Check notification service
  try {
    const notificationStart = Date.now();
    const notificationResponse = await fetch(`${config.notificationServiceUrl}/health`, {
      method: 'GET',
      timeout: 5000,
    });
    const notificationResponseTime = Date.now() - notificationStart;
    
    services.notification = {
      status: notificationResponse.ok ? 'healthy' : 'unhealthy',
      responseTime: notificationResponseTime,
    };
    
    if (!notificationResponse.ok) allHealthy = false;
  } catch (error) {
    services.notification = { status: 'unreachable', responseTime: 0 };
    allHealthy = false;
  }

  // Check file service
  try {
    const fileStart = Date.now();
    const fileResponse = await fetch(`${config.fileServiceUrl}/health`, {
      method: 'GET',
      timeout: 5000,
    });
    const fileResponseTime = Date.now() - fileStart;
    
    services.file = {
      status: fileResponse.ok ? 'healthy' : 'unhealthy',
      responseTime: fileResponseTime,
    };
    
    if (!fileResponse.ok) allHealthy = false;
  } catch (error) {
    services.file = { status: 'unreachable', responseTime: 0 };
    allHealthy = false;
  }

  const statusCode = allHealthy ? 200 : 503;
  const message = allHealthy ? 'API Gateway is ready' : 'API Gateway is not ready';

  logger.info('Readiness check completed', {
    allHealthy,
    services,
    timestamp: new Date().toISOString(),
  });

  res.status(statusCode).json({
    success: allHealthy,
    message,
    timestamp: new Date().toISOString(),
    services,
  });
}));

/**
 * @swagger
 * /health/live:
 *   get:
 *     summary: Liveness check endpoint
 *     description: Returns the liveness status of the API Gateway
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: API Gateway is alive
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 message:
 *                   type: string
 *                   example: API Gateway is alive
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                 pid:
 *                   type: number
 *                   example: 12345
 */
router.get('/live', asyncHandler(async (req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: 'API Gateway is alive',
    timestamp: new Date().toISOString(),
    pid: process.pid,
  });
}));

/**
 * @swagger
 * /health/metrics:
 *   get:
 *     summary: Metrics endpoint
 *     description: Returns basic metrics about the API Gateway
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: API Gateway metrics
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 metrics:
 *                   type: object
 *                   properties:
 *                     uptime:
 *                       type: number
 *                       example: 3600
 *                     memory:
 *                       type: object
 *                       properties:
 *                         rss:
 *                           type: number
 *                           example: 50
 *                         heapTotal:
 *                           type: number
 *                           example: 30
 *                         heapUsed:
 *                           type: number
 *                           example: 20
 *                     cpu:
 *                       type: object
 *                       properties:
 *                         usage:
 *                           type: number
 *                           example: 0.5
 */
router.get('/metrics', asyncHandler(async (req: Request, res: Response) => {
  const uptime = process.uptime();
  const memoryUsage = process.memoryUsage();
  const cpuUsage = process.cpuUsage();

  const metrics = {
    uptime: Math.floor(uptime),
    memory: {
      rss: Math.round(memoryUsage.rss / 1024 / 1024), // MB
      heapTotal: Math.round(memoryUsage.heapTotal / 1024 / 1024), // MB
      heapUsed: Math.round(memoryUsage.heapUsed / 1024 / 1024), // MB
      external: Math.round(memoryUsage.external / 1024 / 1024), // MB
    },
    cpu: {
      user: Math.round(cpuUsage.user / 1000), // ms
      system: Math.round(cpuUsage.system / 1000), // ms
    },
    process: {
      pid: process.pid,
      version: process.version,
      platform: process.platform,
      arch: process.arch,
    },
  };

  logger.debug('Metrics requested', {
    metrics,
    timestamp: new Date().toISOString(),
  });

  res.status(200).json({
    success: true,
    metrics,
    timestamp: new Date().toISOString(),
  });
}));

export { router as healthRouter };