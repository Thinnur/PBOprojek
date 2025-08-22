import { Router, Request, Response } from 'express';
import { asyncHandler } from '@/middleware/errorHandler';
import { healthCheck as dbHealthCheck } from '@/database/connection';
import { logger } from '@/utils/logger';

const router = Router();

/**
 * @swagger
 * /health:
 *   get:
 *     summary: Basic health check
 *     description: Returns basic service health information
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Service is healthy
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: "healthy"
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                 uptime:
 *                   type: number
 *                   description: Service uptime in seconds
 *                 version:
 *                   type: string
 *                   example: "1.0.0"
 *                 environment:
 *                   type: string
 *                   example: "development"
 */
router.get('/', asyncHandler(async (req: Request, res: Response) => {
  const uptime = process.uptime();
  const memoryUsage = process.memoryUsage();
  
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: Math.floor(uptime),
    version: process.env.npm_package_version || '1.0.0',
    environment: process.env.NODE_ENV || 'development',
    memory: {
      rss: Math.round(memoryUsage.rss / 1024 / 1024 * 100) / 100,
      heapTotal: Math.round(memoryUsage.heapTotal / 1024 / 1024 * 100) / 100,
      heapUsed: Math.round(memoryUsage.heapUsed / 1024 / 1024 * 100) / 100,
      external: Math.round(memoryUsage.external / 1024 / 1024 * 100) / 100,
    },
  });
}));

/**
 * @swagger
 * /health/ready:
 *   get:
 *     summary: Readiness check
 *     description: Checks if the service is ready to handle requests
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Service is ready
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: "ready"
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                 checks:
 *                   type: object
 *                   properties:
 *                     database:
 *                       type: object
 *                       properties:
 *                         status:
 *                           type: string
 *                           example: "healthy"
 *       503:
 *         description: Service is not ready
 */
router.get('/ready', asyncHandler(async (req: Request, res: Response) => {
  const checks: any = {};
  let allHealthy = true;
  let statusCode = 200;

  // Check database
  try {
    const dbStatus = await dbHealthCheck();
    checks.database = dbStatus;
    
    if (dbStatus.status !== 'healthy') {
      allHealthy = false;
      statusCode = 503;
    }
  } catch (error) {
    logger.error('Database health check failed:', error);
    checks.database = {
      status: 'unhealthy',
      error: error instanceof Error ? error.message : 'Unknown error',
    };
    allHealthy = false;
    statusCode = 503;
  }

  // Check Redis (if configured)
  try {
    // TODO: Add Redis health check when Redis service is implemented
    checks.redis = {
      status: 'healthy',
      message: 'Redis check not implemented yet',
    };
  } catch (error) {
    logger.error('Redis health check failed:', error);
    checks.redis = {
      status: 'unhealthy',
      error: error instanceof Error ? error.message : 'Unknown error',
    };
    allHealthy = false;
    statusCode = 503;
  }

  const response = {
    status: allHealthy ? 'ready' : 'not ready',
    timestamp: new Date().toISOString(),
    checks,
  };

  res.status(statusCode).json(response);
}));

/**
 * @swagger
 * /health/live:
 *   get:
 *     summary: Liveness check
 *     description: Checks if the service is alive and running
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Service is alive
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: "alive"
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                 pid:
 *                   type: number
 *                   example: 12345
 */
router.get('/live', asyncHandler(async (req: Request, res: Response) => {
  res.json({
    status: 'alive',
    timestamp: new Date().toISOString(),
    pid: process.pid,
  });
}));

/**
 * @swagger
 * /health/metrics:
 *   get:
 *     summary: Service metrics
 *     description: Returns detailed service metrics and performance data
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Service metrics
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                 process:
 *                   type: object
 *                   properties:
 *                     pid:
 *                       type: number
 *                     uptime:
 *                       type: number
 *                     memory:
 *                       type: object
 *                     cpu:
 *                       type: object
 *                 system:
 *                   type: object
 *                   properties:
 *                     platform:
 *                       type: string
 *                     arch:
 *                       type: string
 *                     nodeVersion:
 *                       type: string
 */
router.get('/metrics', asyncHandler(async (req: Request, res: Response) => {
  const memoryUsage = process.memoryUsage();
  const cpuUsage = process.cpuUsage();
  
  // Get database pool metrics
  const dbMetrics = await dbHealthCheck();
  
  res.json({
    timestamp: new Date().toISOString(),
    process: {
      pid: process.pid,
      uptime: process.uptime(),
      memory: {
        rss: Math.round(memoryUsage.rss / 1024 / 1024 * 100) / 100,
        heapTotal: Math.round(memoryUsage.heapTotal / 1024 / 1024 * 100) / 100,
        heapUsed: Math.round(memoryUsage.heapUsed / 1024 / 1024 * 100) / 100,
        external: Math.round(memoryUsage.external / 1024 / 1024 * 100) / 100,
      },
      cpu: {
        user: Math.round(cpuUsage.user / 1000 * 100) / 100,
        system: Math.round(cpuUsage.system / 1000 * 100) / 100,
      },
    },
    system: {
      platform: process.platform,
      arch: process.arch,
      nodeVersion: process.version,
      env: process.env.NODE_ENV || 'development',
    },
    database: dbMetrics,
    version: process.env.npm_package_version || '1.0.0',
  });
}));

export { router as healthRouter };