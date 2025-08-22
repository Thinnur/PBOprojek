import { config } from 'dotenv';
import { resolve } from 'path';
import { Pool } from 'pg';
import Redis from 'redis';

// Load test environment variables
config({ path: resolve(__dirname, '../../../.env.test') });

// Set test environment
process.env.NODE_ENV = 'test';

// Global test timeout for integration tests
jest.setTimeout(30000);

// Test database connection
let testDbPool: Pool;
let testRedisClient: Redis.RedisClient;

// Mock environment variables for integration testing
process.env.JWT_SECRET = 'integration-test-jwt-secret-key';
process.env.JWT_REFRESH_SECRET = 'integration-test-jwt-refresh-secret-key';
process.env.SESSION_SECRET = 'integration-test-session-secret-key';
process.env.DATABASE_URL = 'postgresql://test_user:test_pass@localhost:5432/taskflow_pro_integration_test';
process.env.REDIS_URL = 'redis://localhost:6379/2';

beforeAll(async () => {
  // Initialize test database connection
  testDbPool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 1, // Use single connection for tests
  });

  // Initialize test Redis connection
  testRedisClient = Redis.createClient({
    url: process.env.REDIS_URL,
  });

  // Wait for connections to be established
  await testDbPool.connect();
  await new Promise<void>((resolve) => {
    testRedisClient.on('ready', () => resolve());
  });

  // Clean up test database
  await cleanupTestDatabase();
  
  // Clean up test Redis
  await cleanupTestRedis();
});

afterAll(async () => {
  // Clean up test data
  await cleanupTestDatabase();
  await cleanupTestRedis();
  
  // Close connections
  await testDbPool.end();
  testRedisClient.quit();
});

beforeEach(async () => {
  // Clean up before each test
  await cleanupTestDatabase();
  await cleanupTestRedis();
  
  // Set up test data if needed
  await setupTestData();
});

afterEach(async () => {
  // Clean up after each test
  await cleanupTestDatabase();
  await cleanupTestRedis();
});

// Database cleanup function
async function cleanupTestDatabase() {
  try {
    // Delete all test data
    await testDbPool.query('DELETE FROM user_sessions');
    await testDbPool.query('DELETE FROM password_resets');
    await testDbPool.query('DELETE FROM email_verifications');
    await testDbPool.query('DELETE FROM oauth_accounts');
    await testDbPool.query('DELETE FROM two_factor_backup_codes');
    await testDbPool.query('DELETE FROM two_factor_secrets');
    await testDbPool.query('DELETE FROM user_settings');
    await testDbPool.query('DELETE FROM users');
  } catch (error) {
    console.error('Error cleaning up test database:', error);
  }
}

// Redis cleanup function
async function cleanupTestRedis() {
  try {
    await testRedisClient.flushdb();
  } catch (error) {
    console.error('Error cleaning up test Redis:', error);
  }
}

// Setup test data function
async function setupTestData() {
  try {
    // Create test users if needed
    const testUsers = [
      {
        id: 'test-user-1',
        email: 'test1@example.com',
        password_hash: '$2b$12$test.hash.here',
        first_name: 'Test',
        last_name: 'User1',
        role: 'user',
        email_verified: true,
        two_factor_enabled: false,
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: 'test-user-2',
        email: 'test2@example.com',
        password_hash: '$2b$12$test.hash.here',
        first_name: 'Test',
        last_name: 'User2',
        role: 'admin',
        email_verified: true,
        two_factor_enabled: false,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ];

    for (const user of testUsers) {
      await testDbPool.query(`
        INSERT INTO users (id, email, password_hash, first_name, last_name, role, email_verified, two_factor_enabled, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        ON CONFLICT (id) DO NOTHING
      `, [
        user.id,
        user.email,
        user.password_hash,
        user.first_name,
        user.last_name,
        user.role,
        user.email_verified,
        user.two_factor_enabled,
        user.created_at,
        user.updated_at,
      ]);
    }
  } catch (error) {
    console.error('Error setting up test data:', error);
  }
}

// Global integration test utilities
global.integrationTestUtils = {
  // Get test database pool
  getTestDbPool: () => testDbPool,

  // Get test Redis client
  getTestRedisClient: () => testRedisClient,

  // Create test user in database
  createTestUser: async (userData: any) => {
    const user = {
      id: `test-user-${Date.now()}`,
      email: `test${Date.now()}@example.com`,
      password_hash: '$2b$12$test.hash.here',
      first_name: 'Test',
      last_name: 'User',
      role: 'user',
      email_verified: true,
      two_factor_enabled: false,
      created_at: new Date(),
      updated_at: new Date(),
      ...userData,
    };

    await testDbPool.query(`
      INSERT INTO users (id, email, password_hash, first_name, last_name, role, email_verified, two_factor_enabled, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    `, [
      user.id,
      user.email,
      user.password_hash,
      user.first_name,
      user.last_name,
      user.role,
      user.email_verified,
      user.two_factor_enabled,
      user.created_at,
      user.updated_at,
    ]);

    return user;
  },

  // Get user from database
  getUserById: async (userId: string) => {
    const result = await testDbPool.query('SELECT * FROM users WHERE id = $1', [userId]);
    return result.rows[0] || null;
  },

  // Get user by email
  getUserByEmail: async (email: string) => {
    const result = await testDbPool.query('SELECT * FROM users WHERE email = $1', [email]);
    return result.rows[0] || null;
  },

  // Create test session
  createTestSession: async (userId: string, sessionData: any = {}) => {
    const session = {
      id: `test-session-${Date.now()}`,
      user_id: userId,
      refresh_token: 'test-refresh-token',
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
      created_at: new Date(),
      ...sessionData,
    };

    await testDbPool.query(`
      INSERT INTO user_sessions (id, user_id, refresh_token, expires_at, created_at)
      VALUES ($1, $2, $3, $4, $5)
    `, [
      session.id,
      session.user_id,
      session.refresh_token,
      session.expires_at,
      session.created_at,
    ]);

    return session;
  },

  // Create test password reset
  createTestPasswordReset: async (email: string, resetData: any = {}) => {
    const reset = {
      id: `test-reset-${Date.now()}`,
      email,
      token: 'test-reset-token',
      expires_at: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
      created_at: new Date(),
      ...resetData,
    };

    await testDbPool.query(`
      INSERT INTO password_resets (id, email, token, expires_at, created_at)
      VALUES ($1, $2, $3, $4, $5)
    `, [
      reset.id,
      reset.email,
      reset.token,
      reset.expires_at,
      reset.created_at,
    ]);

    return reset;
  },

  // Create test email verification
  createTestEmailVerification: async (email: string, verificationData: any = {}) => {
    const verification = {
      id: `test-verification-${Date.now()}`,
      email,
      token: 'test-verification-token',
      expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
      created_at: new Date(),
      ...verificationData,
    };

    await testDbPool.query(`
      INSERT INTO email_verifications (id, email, token, expires_at, created_at)
      VALUES ($1, $2, $3, $4, $5)
    `, [
      verification.id,
      verification.email,
      verification.token,
      verification.expires_at,
      verification.created_at,
    ]);

    return verification;
  },

  // Set Redis key
  setRedisKey: async (key: string, value: string, ttl?: number) => {
    if (ttl) {
      await testRedisClient.setex(key, ttl, value);
    } else {
      await testRedisClient.set(key, value);
    }
  },

  // Get Redis key
  getRedisKey: async (key: string) => {
    return await testRedisClient.get(key);
  },

  // Delete Redis key
  deleteRedisKey: async (key: string) => {
    return await testRedisClient.del(key);
  },

  // Wait for async operations
  wait: (ms: number) => new Promise(resolve => setTimeout(resolve, ms)),

  // Clean up specific test data
  cleanup: async () => {
    await cleanupTestDatabase();
    await cleanupTestRedis();
  },
};

// Extend global types
declare global {
  namespace NodeJS {
    interface Global {
      integrationTestUtils: {
        getTestDbPool: () => Pool;
        getTestRedisClient: () => Redis.RedisClient;
        createTestUser: (userData?: any) => Promise<any>;
        getUserById: (userId: string) => Promise<any>;
        getUserByEmail: (email: string) => Promise<any>;
        createTestSession: (userId: string, sessionData?: any) => Promise<any>;
        createTestPasswordReset: (email: string, resetData?: any) => Promise<any>;
        createTestEmailVerification: (email: string, verificationData?: any) => Promise<any>;
        setRedisKey: (key: string, value: string, ttl?: number) => Promise<void>;
        getRedisKey: (key: string) => Promise<string | null>;
        deleteRedisKey: (key: string) => Promise<number>;
        wait: (ms: number) => Promise<void>;
        cleanup: () => Promise<void>;
      };
    }
  }
}

// Export integration test utilities
export const integrationTestUtils = global.integrationTestUtils;