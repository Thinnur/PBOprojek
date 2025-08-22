import { Pool } from 'pg';
import { dbConfig } from '@/config';
import { logger, dbLogger } from '@/utils/logger';

// Create database connection pool
const pool = new Pool({
  connectionString: dbConfig.url,
  ...dbConfig.pool,
});

// Test database connection
pool.on('connect', () => {
  logger.info('Connected to PostgreSQL database');
});

pool.on('error', (err) => {
  logger.error('Unexpected error on idle client', err);
  process.exit(-1);
});

// Graceful shutdown
process.on('SIGINT', async () => {
  logger.info('Closing database pool...');
  await pool.end();
  process.exit(0);
});

// Database query wrapper with logging
export const query = async (text: string, params?: any[]) => {
  const start = Date.now();
  
  try {
    const result = await pool.query(text, params);
    const duration = Date.now() - start;
    
    // Log query performance
    dbLogger.query(text, duration, { rowCount: result.rowCount });
    
    return result;
  } catch (error) {
    const duration = Date.now() - start;
    logger.error('Database query error:', {
      query: text,
      params,
      duration,
      error: error.message,
    });
    throw error;
  }
};

// Get client for transactions
export const getClient = async () => {
  const client = await pool.connect();
  
  // Log connection
  dbLogger.connection('acquired', true, { clientId: client.processID });
  
  return client;
};

// Transaction wrapper
export const transaction = async (callback: (client: any) => Promise<any>) => {
  const client = await getClient();
  
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    dbLogger.connection('released', true, { clientId: client.processID });
  }
};

// Health check
export const healthCheck = async () => {
  try {
    const result = await query('SELECT NOW()');
    return {
      status: 'healthy',
      timestamp: result.rows[0].now,
      pool: {
        totalCount: pool.totalCount,
        idleCount: pool.idleCount,
        waitingCount: pool.waitingCount,
      },
    };
  } catch (error) {
    logger.error('Database health check failed:', error);
    return {
      status: 'unhealthy',
      error: error.message,
    };
  }
};

// Export pool for direct access if needed
export { pool };

export default {
  query,
  getClient,
  transaction,
  healthCheck,
  pool,
};