import { config } from 'dotenv';
import { resolve } from 'path';

// Load test environment variables
config({ path: resolve(__dirname, '../../../.env.test') });

// Set test environment
process.env.NODE_ENV = 'test';

// Mock console methods to reduce noise in tests
const originalConsole = {
  log: console.log,
  error: console.error,
  warn: console.warn,
  info: console.info,
  debug: console.debug,
};

beforeAll(() => {
  // Suppress console output during tests
  console.log = jest.fn();
  console.error = jest.fn();
  console.warn = jest.fn();
  console.info = jest.fn();
  console.debug = jest.fn();
});

afterAll(() => {
  // Restore console methods
  console.log = originalConsole.log;
  console.error = originalConsole.error;
  console.warn = originalConsole.warn;
  console.info = originalConsole.info;
  console.debug = originalConsole.debug;
});

// Global test timeout
jest.setTimeout(10000);

// Mock environment variables for testing
process.env.JWT_SECRET = 'test-jwt-secret-key-for-testing-only';
process.env.JWT_REFRESH_SECRET = 'test-jwt-refresh-secret-key-for-testing-only';
process.env.SESSION_SECRET = 'test-session-secret-key-for-testing-only';
process.env.DATABASE_URL = 'postgresql://test_user:test_pass@localhost:5432/taskflow_pro_test';
process.env.REDIS_URL = 'redis://localhost:6379/1';

// Global test utilities
global.testUtils = {
  // Generate test user data
  createTestUser: (overrides = {}) => ({
    id: 'test-user-id',
    email: 'test@example.com',
    password: 'TestPassword123!',
    firstName: 'Test',
    lastName: 'User',
    role: 'user',
    emailVerified: true,
    twoFactorEnabled: false,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  }),

  // Generate test JWT payload
  createTestJWTPayload: (overrides = {}) => ({
    id: 'test-user-id',
    email: 'test@example.com',
    role: 'user',
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 3600,
    ...overrides,
  }),

  // Generate test request object
  createTestRequest: (overrides = {}) => ({
    method: 'GET',
    url: '/test',
    originalUrl: '/test',
    headers: {
      'content-type': 'application/json',
      'authorization': 'Bearer test-token',
    },
    body: {},
    params: {},
    query: {},
    ip: '127.0.0.1',
    requestId: 'test-request-id',
    user: undefined,
    ...overrides,
  }),

  // Generate test response object
  createTestResponse: () => {
    const res: any = {};
    res.status = jest.fn().mockReturnValue(res);
    res.json = jest.fn().mockReturnValue(res);
    res.send = jest.fn().mockReturnValue(res);
    res.redirect = jest.fn().mockReturnValue(res);
    res.setHeader = jest.fn().mockReturnValue(res);
    res.get = jest.fn().mockReturnValue('test-header');
    res.on = jest.fn().mockReturnValue(res);
    res.end = jest.fn().mockReturnValue(res);
    return res;
  },

  // Generate test next function
  createTestNext: () => jest.fn(),

  // Mock database query
  mockDatabaseQuery: (result: any) => {
    return jest.fn().mockResolvedValue({
      rows: Array.isArray(result) ? result : [result],
      rowCount: Array.isArray(result) ? result.length : 1,
    });
  },

  // Mock Redis operations
  mockRedisOperations: () => ({
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
    exists: jest.fn(),
    expire: jest.fn(),
    ttl: jest.fn(),
  }),

  // Generate test email data
  createTestEmail: (overrides = {}) => ({
    to: 'test@example.com',
    subject: 'Test Email',
    template: 'test-template',
    context: {},
    ...overrides,
  }),

  // Generate test OAuth data
  createTestOAuthData: (provider: string, overrides = {}) => ({
    provider,
    providerId: `test-${provider}-id`,
    email: 'test@example.com',
    firstName: 'Test',
    lastName: 'User',
    avatar: 'https://example.com/avatar.jpg',
    ...overrides,
  }),

  // Generate test 2FA data
  createTest2FAData: (overrides = {}) => ({
    secret: 'test-secret-key',
    qrCode: 'data:image/png;base64,test-qr-code',
    backupCodes: ['code1', 'code2', 'code3', 'code4', 'code5'],
    ...overrides,
  }),

  // Wait for async operations
  wait: (ms: number) => new Promise(resolve => setTimeout(resolve, ms)),

  // Clean up test data
  cleanup: async () => {
    // Add cleanup logic here if needed
    await global.testUtils.wait(100);
  },
};

// Extend global types
declare global {
  namespace NodeJS {
    interface Global {
      testUtils: {
        createTestUser: (overrides?: any) => any;
        createTestJWTPayload: (overrides?: any) => any;
        createTestRequest: (overrides?: any) => any;
        createTestResponse: () => any;
        createTestNext: () => jest.Mock;
        mockDatabaseQuery: (result: any) => jest.Mock;
        mockRedisOperations: () => any;
        createTestEmail: (overrides?: any) => any;
        createTestOAuthData: (provider: string, overrides?: any) => any;
        createTest2FAData: (overrides?: any) => any;
        wait: (ms: number) => Promise<void>;
        cleanup: () => Promise<void>;
      };
    }
  }
}

// Export test utilities for use in test files
export const testUtils = global.testUtils;