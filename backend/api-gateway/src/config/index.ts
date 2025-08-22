import dotenv from 'dotenv';

dotenv.config();

export const config = {
  // Server configuration
  port: process.env.PORT || 8000,
  nodeEnv: process.env.NODE_ENV || 'development',
  
  // Service URLs
  authServiceUrl: process.env.AUTH_SERVICE_URL || 'http://localhost:3001',
  taskServiceUrl: process.env.TASK_SERVICE_URL || 'http://localhost:3002',
  notificationServiceUrl: process.env.NOTIFICATION_SERVICE_URL || 'http://localhost:3003',
  fileServiceUrl: process.env.FILE_SERVICE_URL || 'http://localhost:3004',
  
  // CORS configuration
  corsOrigins: process.env.CORS_ORIGINS?.split(',') || [
    'http://localhost:3000',
    'http://localhost:3001',
    'http://localhost:3002',
    'http://localhost:3003',
    'http://localhost:3004',
  ],
  
  // JWT configuration
  jwtSecret: process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  
  // Redis configuration
  redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
  
  // Rate limiting
  rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'), // 15 minutes
  rateLimitMax: parseInt(process.env.RATE_LIMIT_MAX || '100'),
  
  // Logging
  logLevel: process.env.LOG_LEVEL || 'info',
  
  // Security
  bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS || '12'),
  
  // File upload
  maxFileSize: parseInt(process.env.MAX_FILE_SIZE || '10485760'), // 10MB
  
  // Database (for caching and sessions)
  databaseUrl: process.env.DATABASE_URL || 'postgresql://taskflow_user:taskflow_password@localhost:5432/taskflow_pro',
  
  // External services
  googleClientId: process.env.GOOGLE_CLIENT_ID || '',
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
  microsoftClientId: process.env.MICROSOFT_CLIENT_ID || '',
  microsoftClientSecret: process.env.MICROSOFT_CLIENT_SECRET || '',
  
  // Email configuration
  emailService: process.env.EMAIL_SERVICE || 'smtp',
  emailHost: process.env.EMAIL_HOST || 'localhost',
  emailPort: parseInt(process.env.EMAIL_PORT || '587'),
  emailUser: process.env.EMAIL_USER || '',
  emailPassword: process.env.EMAIL_PASSWORD || '',
  emailFrom: process.env.EMAIL_FROM || 'noreply@taskflowpro.com',
  
  // AWS S3 (for file storage)
  awsAccessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
  awsSecretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
  awsRegion: process.env.AWS_REGION || 'us-east-1',
  awsS3Bucket: process.env.AWS_S3_BUCKET || 'taskflow-files',
  
  // Monitoring
  enableMetrics: process.env.ENABLE_METRICS === 'true',
  metricsPort: parseInt(process.env.METRICS_PORT || '9090'),
  
  // Feature flags
  enableWebSocket: process.env.ENABLE_WEBSOCKET !== 'false',
  enableFileUpload: process.env.ENABLE_FILE_UPLOAD !== 'false',
  enableOAuth: process.env.ENABLE_OAUTH !== 'false',
  enableAnalytics: process.env.ENABLE_ANALYTICS !== 'false',
  
  // Development
  enableSwagger: process.env.ENABLE_SWAGGER !== 'false',
  enableCors: process.env.ENABLE_CORS !== 'false',
  
  // Timeouts
  requestTimeout: parseInt(process.env.REQUEST_TIMEOUT || '30000'), // 30 seconds
  proxyTimeout: parseInt(process.env.PROXY_TIMEOUT || '30000'), // 30 seconds
  
  // Health check
  healthCheckInterval: parseInt(process.env.HEALTH_CHECK_INTERVAL || '30000'), // 30 seconds
  
  // Cache
  cacheTtl: parseInt(process.env.CACHE_TTL || '300'), // 5 minutes
  
  // Pagination
  defaultPageSize: parseInt(process.env.DEFAULT_PAGE_SIZE || '20'),
  maxPageSize: parseInt(process.env.MAX_PAGE_SIZE || '100'),
} as const;

export type Config = typeof config;

// Validation function to ensure all required config is present
export function validateConfig(): void {
  const requiredFields = [
    'jwtSecret',
    'authServiceUrl',
    'taskServiceUrl',
    'notificationServiceUrl',
    'fileServiceUrl',
  ];
  
  for (const field of requiredFields) {
    if (!config[field as keyof Config]) {
      throw new Error(`Missing required configuration: ${field}`);
    }
  }
  
  // Validate URLs
  const urlFields = [
    'authServiceUrl',
    'taskServiceUrl',
    'notificationServiceUrl',
    'fileServiceUrl',
  ];
  
  for (const field of urlFields) {
    try {
      new URL(config[field as keyof Config] as string);
    } catch {
      throw new Error(`Invalid URL in configuration: ${field}`);
    }
  }
}

// Export default config
export default config;