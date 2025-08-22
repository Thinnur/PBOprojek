import Redis from 'redis';
import { logger } from '@/utils/logger';
import { redisConfig } from '@/config';

interface CacheOptions {
  ttl?: number;
  prefix?: string;
}

interface CacheData<T = any> {
  key: string;
  value: T;
  ttl: number;
  created_at: Date;
  expires_at: Date;
}

class CacheService {
  private client: Redis.RedisClient;
  private defaultTTL: number = 3600; // 1 hour
  private defaultPrefix: string = 'auth:';

  constructor() {
    this.client = Redis.createClient({
      url: redisConfig.url,
      retry_strategy: (options) => {
        if (options.error && options.error.code === 'ECONNREFUSED') {
          // End reconnecting on a specific error and flush all commands with a individual error
          return new Error('The server refused the connection');
        }
        if (options.total_retry_time > 1000 * 60 * 60) {
          // End reconnecting after a specific timeout and flush all commands with a individual error
          return new Error('Retry time exhausted');
        }
        if (options.attempt > 10) {
          // End reconnecting with built in error
          return undefined;
        }
        // Reconnect after
        return Math.min(options.attempt * 100, 3000);
      },
    });

    this.setupEventHandlers();
  }

  /**
   * Setup Redis event handlers
   */
  private setupEventHandlers(): void {
    this.client.on('connect', () => {
      logger.info('Redis client connected');
    });

    this.client.on('ready', () => {
      logger.info('Redis client ready');
    });

    this.client.on('error', (error) => {
      logger.error('Redis client error:', error);
    });

    this.client.on('end', () => {
      logger.info('Redis client disconnected');
    });

    this.client.on('reconnecting', () => {
      logger.info('Redis client reconnecting');
    });
  }

  /**
   * Generate cache key with prefix
   */
  private generateKey(key: string, prefix?: string): string {
    const keyPrefix = prefix || this.defaultPrefix;
    return `${keyPrefix}${key}`;
  }

  /**
   * Set cache value
   */
  async set<T>(key: string, value: T, ttl?: number, options?: CacheOptions): Promise<void> {
    try {
      const cacheKey = this.generateKey(key, options?.prefix);
      const cacheTTL = ttl || options?.ttl || this.defaultTTL;
      
      const cacheData: CacheData<T> = {
        key: cacheKey,
        value,
        ttl: cacheTTL,
        created_at: new Date(),
        expires_at: new Date(Date.now() + cacheTTL * 1000),
      };

      const serializedData = JSON.stringify(cacheData);
      
      await this.client.setex(cacheKey, cacheTTL, serializedData);
      
      logger.debug('Cache set', { key: cacheKey, ttl: cacheTTL });
    } catch (error) {
      logger.error('Cache set failed', { key, error: error instanceof Error ? error.message : 'Unknown error' });
      throw error;
    }
  }

  /**
   * Get cache value
   */
  async get<T>(key: string, options?: CacheOptions): Promise<T | null> {
    try {
      const cacheKey = this.generateKey(key, options?.prefix);
      
      const data = await this.client.get(cacheKey);
      
      if (!data) {
        logger.debug('Cache miss', { key: cacheKey });
        return null;
      }

      const cacheData: CacheData<T> = JSON.parse(data);
      
      // Check if data is expired
      if (cacheData.expires_at < new Date()) {
        await this.delete(key, options);
        logger.debug('Cache expired', { key: cacheKey });
        return null;
      }

      logger.debug('Cache hit', { key: cacheKey });
      return cacheData.value;
    } catch (error) {
      logger.error('Cache get failed', { key, error: error instanceof Error ? error.message : 'Unknown error' });
      return null;
    }
  }

  /**
   * Delete cache value
   */
  async delete(key: string, options?: CacheOptions): Promise<boolean> {
    try {
      const cacheKey = this.generateKey(key, options?.prefix);
      
      const result = await this.client.del(cacheKey);
      
      logger.debug('Cache deleted', { key: cacheKey, result });
      return result > 0;
    } catch (error) {
      logger.error('Cache delete failed', { key, error: error instanceof Error ? error.message : 'Unknown error' });
      return false;
    }
  }

  /**
   * Check if key exists
   */
  async exists(key: string, options?: CacheOptions): Promise<boolean> {
    try {
      const cacheKey = this.generateKey(key, options?.prefix);
      
      const result = await this.client.exists(cacheKey);
      
      return result === 1;
    } catch (error) {
      logger.error('Cache exists check failed', { key, error: error instanceof Error ? error.message : 'Unknown error' });
      return false;
    }
  }

  /**
   * Get cache TTL
   */
  async getTTL(key: string, options?: CacheOptions): Promise<number> {
    try {
      const cacheKey = this.generateKey(key, options?.prefix);
      
      const ttl = await this.client.ttl(cacheKey);
      
      return ttl;
    } catch (error) {
      logger.error('Cache TTL check failed', { key, error: error instanceof Error ? error.message : 'Unknown error' });
      return -1;
    }
  }

  /**
   * Set cache TTL
   */
  async setTTL(key: string, ttl: number, options?: CacheOptions): Promise<boolean> {
    try {
      const cacheKey = this.generateKey(key, options?.prefix);
      
      const result = await this.client.expire(cacheKey, ttl);
      
      return result === 1;
    } catch (error) {
      logger.error('Cache TTL set failed', { key, error: error instanceof Error ? error.message : 'Unknown error' });
      return false;
    }
  }

  /**
   * Increment counter
   */
  async increment(key: string, amount: number = 1, options?: CacheOptions): Promise<number> {
    try {
      const cacheKey = this.generateKey(key, options?.prefix);
      
      const result = await this.client.incrby(cacheKey, amount);
      
      // Set TTL if not already set
      const ttl = await this.getTTL(key, options);
      if (ttl === -1) {
        await this.setTTL(key, this.defaultTTL, options);
      }
      
      return result;
    } catch (error) {
      logger.error('Cache increment failed', { key, error: error instanceof Error ? error.message : 'Unknown error' });
      throw error;
    }
  }

  /**
   * Decrement counter
   */
  async decrement(key: string, amount: number = 1, options?: CacheOptions): Promise<number> {
    try {
      const cacheKey = this.generateKey(key, options?.prefix);
      
      const result = await this.client.decrby(cacheKey, amount);
      
      // Set TTL if not already set
      const ttl = await this.getTTL(key, options);
      if (ttl === -1) {
        await this.setTTL(key, this.defaultTTL, options);
      }
      
      return result;
    } catch (error) {
      logger.error('Cache decrement failed', { key, error: error instanceof Error ? error.message : 'Unknown error' });
      throw error;
    }
  }

  /**
   * Get multiple cache values
   */
  async mget<T>(keys: string[], options?: CacheOptions): Promise<(T | null)[]> {
    try {
      const cacheKeys = keys.map(key => this.generateKey(key, options?.prefix));
      
      const results = await this.client.mget(cacheKeys);
      
      return results.map((data, index) => {
        if (!data) {
          return null;
        }
        
        try {
          const cacheData: CacheData<T> = JSON.parse(data);
          
          // Check if data is expired
          if (cacheData.expires_at < new Date()) {
            this.delete(keys[index], options);
            return null;
          }
          
          return cacheData.value;
        } catch {
          return null;
        }
      });
    } catch (error) {
      logger.error('Cache mget failed', { keys, error: error instanceof Error ? error.message : 'Unknown error' });
      return keys.map(() => null);
    }
  }

  /**
   * Set multiple cache values
   */
  async mset<T>(data: Array<{ key: string; value: T; ttl?: number }>, options?: CacheOptions): Promise<void> {
    try {
      const pipeline = this.client.pipeline();
      
      for (const item of data) {
        const cacheKey = this.generateKey(item.key, options?.prefix);
        const cacheTTL = item.ttl || options?.ttl || this.defaultTTL;
        
        const cacheData: CacheData<T> = {
          key: cacheKey,
          value: item.value,
          ttl: cacheTTL,
          created_at: new Date(),
          expires_at: new Date(Date.now() + cacheTTL * 1000),
        };

        const serializedData = JSON.stringify(cacheData);
        pipeline.setex(cacheKey, cacheTTL, serializedData);
      }
      
      await pipeline.exec();
      
      logger.debug('Cache mset completed', { count: data.length });
    } catch (error) {
      logger.error('Cache mset failed', { error: error instanceof Error ? error.message : 'Unknown error' });
      throw error;
    }
  }

  /**
   * Delete multiple cache values
   */
  async mdelete(keys: string[], options?: CacheOptions): Promise<number> {
    try {
      const cacheKeys = keys.map(key => this.generateKey(key, options?.prefix));
      
      const result = await this.client.del(cacheKeys);
      
      logger.debug('Cache mdelete completed', { keys: cacheKeys, deleted: result });
      return result;
    } catch (error) {
      logger.error('Cache mdelete failed', { keys, error: error instanceof Error ? error.message : 'Unknown error' });
      return 0;
    }
  }

  /**
   * Get cache keys by pattern
   */
  async getKeys(pattern: string, options?: CacheOptions): Promise<string[]> {
    try {
      const keyPattern = this.generateKey(pattern, options?.prefix);
      
      const keys = await this.client.keys(keyPattern);
      
      // Remove prefix from keys
      const prefix = options?.prefix || this.defaultPrefix;
      return keys.map(key => key.replace(prefix, ''));
    } catch (error) {
      logger.error('Cache getKeys failed', { pattern, error: error instanceof Error ? error.message : 'Unknown error' });
      return [];
    }
  }

  /**
   * Clear cache by pattern
   */
  async clear(pattern: string = '*', options?: CacheOptions): Promise<number> {
    try {
      const keys = await this.getKeys(pattern, options);
      
      if (keys.length === 0) {
        return 0;
      }
      
      const result = await this.mdelete(keys, options);
      
      logger.info('Cache cleared', { pattern, deleted: result });
      return result;
    } catch (error) {
      logger.error('Cache clear failed', { pattern, error: error instanceof Error ? error.message : 'Unknown error' });
      return 0;
    }
  }

  /**
   * Get cache statistics
   */
  async getStats(): Promise<{
    connected: boolean;
    memory: any;
    info: any;
    keyspace: any;
  }> {
    try {
      const info = await this.client.info();
      const memory = await this.client.info('memory');
      const keyspace = await this.client.info('keyspace');
      
      // Parse Redis info
      const parseInfo = (infoStr: string) => {
        const lines = infoStr.split('\r\n');
        const result: any = {};
        
        for (const line of lines) {
          if (line.includes(':')) {
            const [key, value] = line.split(':');
            result[key] = value;
          }
        }
        
        return result;
      };
      
      return {
        connected: this.client.connected,
        memory: parseInfo(memory),
        info: parseInfo(info),
        keyspace: parseInfo(keyspace),
      };
    } catch (error) {
      logger.error('Cache stats failed', { error: error instanceof Error ? error.message : 'Unknown error' });
      return {
        connected: this.client.connected,
        memory: {},
        info: {},
        keyspace: {},
      };
    }
  }

  /**
   * Health check
   */
  async healthCheck(): Promise<boolean> {
    try {
      await this.client.ping();
      return true;
    } catch (error) {
      logger.error('Cache health check failed', { error: error instanceof Error ? error.message : 'Unknown error' });
      return false;
    }
  }

  /**
   * Close Redis connection
   */
  async close(): Promise<void> {
    try {
      await this.client.quit();
      logger.info('Cache service closed');
    } catch (error) {
      logger.error('Cache service close failed', { error: error instanceof Error ? error.message : 'Unknown error' });
    }
  }

  /**
   * Flush all data (use with caution)
   */
  async flushAll(): Promise<void> {
    try {
      await this.client.flushall();
      logger.warn('Cache flushed all data');
    } catch (error) {
      logger.error('Cache flushAll failed', { error: error instanceof Error ? error.message : 'Unknown error' });
      throw error;
    }
  }

  /**
   * Get cache size (approximate)
   */
  async getSize(): Promise<number> {
    try {
      const info = await this.client.info('keyspace');
      const lines = info.split('\r\n');
      
      let totalKeys = 0;
      for (const line of lines) {
        if (line.startsWith('db')) {
          const match = line.match(/keys=(\d+)/);
          if (match) {
            totalKeys += parseInt(match[1]);
          }
        }
      }
      
      return totalKeys;
    } catch (error) {
      logger.error('Cache size check failed', { error: error instanceof Error ? error.message : 'Unknown error' });
      return 0;
    }
  }
}

export const cacheService = new CacheService();
export default cacheService;