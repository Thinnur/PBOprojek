import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { createProxyMiddleware } from 'http-proxy-middleware';
import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';
import { config } from './config';
import { logger } from './utils/logger';
import { errorHandler } from './middleware/errorHandler';
import { authMiddleware } from './middleware/auth';
import { requestLogger } from './middleware/requestLogger';
import { healthRouter } from './routes/health';
import { authRouter } from './routes/auth';

const app = express();

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));

// CORS configuration
app.use(cors({
  origin: config.corsOrigins,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
}));

// Compression
app.use(compression());

// Request logging
app.use(morgan('combined', { stream: { write: (message) => logger.info(message.trim()) } }));
app.use(requestLogger);

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(limiter);

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Swagger documentation
const swaggerOptions = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'TaskFlow Pro API',
      version: '1.0.0',
      description: 'API documentation for TaskFlow Pro',
      contact: {
        name: 'TaskFlow Team',
        email: 'support@taskflowpro.com',
      },
    },
    servers: [
      {
        url: `http://localhost:${config.port}`,
        description: 'Development server',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
    security: [
      {
        bearerAuth: [],
      },
    ],
  },
  apis: ['./src/routes/*.ts', './src/models/*.ts'],
};

const swaggerSpec = swaggerJsdoc(swaggerOptions);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Health check route
app.use('/health', healthRouter);

// Auth routes (handled by gateway)
app.use('/api/auth', authRouter);

// Service routing with proxy
// Auth Service
app.use('/api/auth', 
  createProxyMiddleware({
    target: config.authServiceUrl,
    changeOrigin: true,
    pathRewrite: {
      '^/api/auth': '/auth',
    },
    onError: (err, req, res) => {
      logger.error('Auth service proxy error:', err);
      res.status(503).json({ error: 'Auth service unavailable' });
    },
  })
);

// Task Service
app.use('/api/tasks', 
  authMiddleware,
  createProxyMiddleware({
    target: config.taskServiceUrl,
    changeOrigin: true,
    pathRewrite: {
      '^/api/tasks': '/tasks',
    },
    onError: (err, req, res) => {
      logger.error('Task service proxy error:', err);
      res.status(503).json({ error: 'Task service unavailable' });
    },
  })
);

// Project Service (handled by task service)
app.use('/api/projects', 
  authMiddleware,
  createProxyMiddleware({
    target: config.taskServiceUrl,
    changeOrigin: true,
    pathRewrite: {
      '^/api/projects': '/projects',
    },
    onError: (err, req, res) => {
      logger.error('Project service proxy error:', err);
      res.status(503).json({ error: 'Project service unavailable' });
    },
  })
);

// Team Service (handled by task service)
app.use('/api/teams', 
  authMiddleware,
  createProxyMiddleware({
    target: config.taskServiceUrl,
    changeOrigin: true,
    pathRewrite: {
      '^/api/teams': '/teams',
    },
    onError: (err, req, res) => {
      logger.error('Team service proxy error:', err);
      res.status(503).json({ error: 'Team service unavailable' });
    },
  })
);

// Notification Service
app.use('/api/notifications', 
  authMiddleware,
  createProxyMiddleware({
    target: config.notificationServiceUrl,
    changeOrigin: true,
    pathRewrite: {
      '^/api/notifications': '/notifications',
    },
    onError: (err, req, res) => {
      logger.error('Notification service proxy error:', err);
      res.status(503).json({ error: 'Notification service unavailable' });
    },
  })
);

// File Service
app.use('/api/files', 
  authMiddleware,
  createProxyMiddleware({
    target: config.fileServiceUrl,
    changeOrigin: true,
    pathRewrite: {
      '^/api/files': '/files',
    },
    onError: (err, req, res) => {
      logger.error('File service proxy error:', err);
      res.status(503).json({ error: 'File service unavailable' });
    },
  })
);

// Dashboard routes (handled by task service)
app.use('/api/dashboard', 
  authMiddleware,
  createProxyMiddleware({
    target: config.taskServiceUrl,
    changeOrigin: true,
    pathRewrite: {
      '^/api/dashboard': '/dashboard',
    },
    onError: (err, req, res) => {
      logger.error('Dashboard service proxy error:', err);
      res.status(503).json({ error: 'Dashboard service unavailable' });
    },
  })
);

// Search routes (handled by task service)
app.use('/api/search', 
  authMiddleware,
  createProxyMiddleware({
    target: config.taskServiceUrl,
    changeOrigin: true,
    pathRewrite: {
      '^/api/search': '/search',
    },
    onError: (err, req, res) => {
      logger.error('Search service proxy error:', err);
      res.status(503).json({ error: 'Search service unavailable' });
    },
  })
);

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    path: req.originalUrl,
  });
});

// Error handling middleware
app.use(errorHandler);

// Start server
const PORT = config.port || 8000;

app.listen(PORT, () => {
  logger.info(`🚀 API Gateway server running on port ${PORT}`);
  logger.info(`📚 API Documentation available at http://localhost:${PORT}/api-docs`);
  logger.info(`🏥 Health check available at http://localhost:${PORT}/health`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  process.exit(0);
});

export default app;