#!/usr/bin/env node

import { query, getClient, transaction } from './connection';
import { logger } from '@/utils/logger';

interface Migration {
  id: number;
  name: string;
  sql: string;
  description: string;
}

class DatabaseMigrator {
  private migrations: Migration[];

  constructor() {
    this.migrations = [
      {
        id: 1,
        name: '001_create_users_table',
        description: 'Create users table with authentication fields',
        sql: `
          CREATE TABLE IF NOT EXISTS users (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            email VARCHAR(255) UNIQUE NOT NULL,
            password_hash VARCHAR(255) NOT NULL,
            first_name VARCHAR(100) NOT NULL,
            last_name VARCHAR(100) NOT NULL,
            role user_role DEFAULT 'user',
            email_verified BOOLEAN DEFAULT FALSE,
            two_factor_enabled BOOLEAN DEFAULT FALSE,
            avatar_url TEXT,
            bio TEXT,
            phone VARCHAR(20),
            date_of_birth DATE,
            location VARCHAR(100),
            website VARCHAR(255),
            last_login TIMESTAMP,
            login_attempts INTEGER DEFAULT 0,
            locked_until TIMESTAMP,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          );
        `,
      },
      {
        id: 2,
        name: '002_create_user_sessions_table',
        description: 'Create user sessions table for refresh tokens',
        sql: `
          CREATE TABLE IF NOT EXISTS user_sessions (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            refresh_token VARCHAR(255) UNIQUE NOT NULL,
            user_agent TEXT,
            ip_address INET,
            expires_at TIMESTAMP NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          );
          
          CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);
          CREATE INDEX IF NOT EXISTS idx_user_sessions_refresh_token ON user_sessions(refresh_token);
          CREATE INDEX IF NOT EXISTS idx_user_sessions_expires_at ON user_sessions(expires_at);
        `,
      },
      {
        id: 3,
        name: '003_create_password_resets_table',
        description: 'Create password resets table for password recovery',
        sql: `
          CREATE TABLE IF NOT EXISTS password_resets (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            email VARCHAR(255) NOT NULL,
            token VARCHAR(255) UNIQUE NOT NULL,
            expires_at TIMESTAMP NOT NULL,
            used BOOLEAN DEFAULT FALSE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          );
          
          CREATE INDEX IF NOT EXISTS idx_password_resets_email ON password_resets(email);
          CREATE INDEX IF NOT EXISTS idx_password_resets_token ON password_resets(token);
          CREATE INDEX IF NOT EXISTS idx_password_resets_expires_at ON password_resets(expires_at);
        `,
      },
      {
        id: 4,
        name: '004_create_email_verifications_table',
        description: 'Create email verifications table for email verification',
        sql: `
          CREATE TABLE IF NOT EXISTS email_verifications (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            email VARCHAR(255) NOT NULL,
            token VARCHAR(255) UNIQUE NOT NULL,
            expires_at TIMESTAMP NOT NULL,
            verified BOOLEAN DEFAULT FALSE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          );
          
          CREATE INDEX IF NOT EXISTS idx_email_verifications_email ON email_verifications(email);
          CREATE INDEX IF NOT EXISTS idx_email_verifications_token ON email_verifications(token);
          CREATE INDEX IF NOT EXISTS idx_email_verifications_expires_at ON email_verifications(expires_at);
        `,
      },
      {
        id: 5,
        name: '005_create_oauth_accounts_table',
        description: 'Create OAuth accounts table for social login',
        sql: `
          CREATE TABLE IF NOT EXISTS oauth_accounts (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            provider VARCHAR(50) NOT NULL,
            provider_user_id VARCHAR(255) NOT NULL,
            access_token TEXT,
            refresh_token TEXT,
            expires_at TIMESTAMP,
            profile_data JSONB,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(provider, provider_user_id)
          );
          
          CREATE INDEX IF NOT EXISTS idx_oauth_accounts_user_id ON oauth_accounts(user_id);
          CREATE INDEX IF NOT EXISTS idx_oauth_accounts_provider ON oauth_accounts(provider);
          CREATE INDEX IF NOT EXISTS idx_oauth_accounts_provider_user_id ON oauth_accounts(provider_user_id);
        `,
      },
      {
        id: 6,
        name: '006_create_two_factor_secrets_table',
        description: 'Create two-factor authentication secrets table',
        sql: `
          CREATE TABLE IF NOT EXISTS two_factor_secrets (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            secret VARCHAR(255) NOT NULL,
            backup_codes JSONB NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          );
          
          CREATE INDEX IF NOT EXISTS idx_two_factor_secrets_user_id ON two_factor_secrets(user_id);
        `,
      },
      {
        id: 7,
        name: '007_create_two_factor_backup_codes_table',
        description: 'Create two-factor backup codes table',
        sql: `
          CREATE TABLE IF NOT EXISTS two_factor_backup_codes (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            code VARCHAR(10) NOT NULL,
            used BOOLEAN DEFAULT FALSE,
            used_at TIMESTAMP,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          );
          
          CREATE INDEX IF NOT EXISTS idx_two_factor_backup_codes_user_id ON two_factor_backup_codes(user_id);
          CREATE INDEX IF NOT EXISTS idx_two_factor_backup_codes_code ON two_factor_backup_codes(code);
          CREATE INDEX IF NOT EXISTS idx_two_factor_backup_codes_used ON two_factor_backup_codes(used);
        `,
      },
      {
        id: 8,
        name: '008_create_user_settings_table',
        description: 'Create user settings table for user preferences',
        sql: `
          CREATE TABLE IF NOT EXISTS user_settings (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            theme VARCHAR(20) DEFAULT 'light',
            language VARCHAR(10) DEFAULT 'en',
            timezone VARCHAR(50) DEFAULT 'UTC',
            email_notifications BOOLEAN DEFAULT TRUE,
            push_notifications BOOLEAN DEFAULT TRUE,
            two_factor_method VARCHAR(20) DEFAULT 'totp',
            marketing_emails BOOLEAN DEFAULT FALSE,
            security_alerts BOOLEAN DEFAULT TRUE,
            weekly_digest BOOLEAN DEFAULT FALSE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          );
          
          CREATE INDEX IF NOT EXISTS idx_user_settings_user_id ON user_settings(user_id);
        `,
      },
      {
        id: 9,
        name: '009_create_updated_at_trigger_function',
        description: 'Create trigger function for updating updated_at timestamp',
        sql: `
          CREATE OR REPLACE FUNCTION update_updated_at_column()
          RETURNS TRIGGER AS $$
          BEGIN
            NEW.updated_at = CURRENT_TIMESTAMP;
            RETURN NEW;
          END;
          $$ language 'plpgsql';
        `,
      },
      {
        id: 10,
        name: '010_add_updated_at_triggers',
        description: 'Add updated_at triggers to all tables',
        sql: `
          -- Users table trigger
          DROP TRIGGER IF EXISTS update_users_updated_at ON users;
          CREATE TRIGGER update_users_updated_at
            BEFORE UPDATE ON users
            FOR EACH ROW
            EXECUTE FUNCTION update_updated_at_column();
          
          -- User sessions table trigger
          DROP TRIGGER IF EXISTS update_user_sessions_updated_at ON user_sessions;
          CREATE TRIGGER update_user_sessions_updated_at
            BEFORE UPDATE ON user_sessions
            FOR EACH ROW
            EXECUTE FUNCTION update_updated_at_column();
          
          -- OAuth accounts table trigger
          DROP TRIGGER IF EXISTS update_oauth_accounts_updated_at ON oauth_accounts;
          CREATE TRIGGER update_oauth_accounts_updated_at
            BEFORE UPDATE ON oauth_accounts
            FOR EACH ROW
            EXECUTE FUNCTION update_updated_at_column();
          
          -- Two factor secrets table trigger
          DROP TRIGGER IF EXISTS update_two_factor_secrets_updated_at ON two_factor_secrets;
          CREATE TRIGGER update_two_factor_secrets_updated_at
            BEFORE UPDATE ON two_factor_secrets
            FOR EACH ROW
            EXECUTE FUNCTION update_updated_at_column();
          
          -- User settings table trigger
          DROP TRIGGER IF EXISTS update_user_settings_updated_at ON user_settings;
          CREATE TRIGGER update_user_settings_updated_at
            BEFORE UPDATE ON user_settings
            FOR EACH ROW
            EXECUTE FUNCTION update_updated_at_column();
        `,
      },
      {
        id: 11,
        name: '011_add_full_text_search_indexes',
        description: 'Add full-text search indexes for better search performance',
        sql: `
          -- Users full-text search
          CREATE INDEX IF NOT EXISTS idx_users_full_text_search ON users 
            USING gin(to_tsvector('english', first_name || ' ' || last_name || ' ' || email));
          
          -- Add search function for users
          CREATE OR REPLACE FUNCTION search_users(search_term TEXT)
          RETURNS TABLE (
            id UUID,
            email VARCHAR(255),
            first_name VARCHAR(100),
            last_name VARCHAR(100),
            role user_role,
            email_verified BOOLEAN,
            two_factor_enabled BOOLEAN,
            created_at TIMESTAMP,
            rank REAL
          ) AS $$
          BEGIN
            RETURN QUERY
            SELECT 
              u.id,
              u.email,
              u.first_name,
              u.last_name,
              u.role,
              u.email_verified,
              u.two_factor_enabled,
              u.created_at,
              ts_rank(to_tsvector('english', u.first_name || ' ' || u.last_name || ' ' || u.email), plainto_tsquery('english', search_term)) as rank
            FROM users u
            WHERE to_tsvector('english', u.first_name || ' ' || u.last_name || ' ' || u.email) @@ plainto_tsquery('english', search_term)
            ORDER BY rank DESC;
          END;
          $$ LANGUAGE plpgsql;
        `,
      },
      {
        id: 12,
        name: '012_add_audit_logs_table',
        description: 'Create audit logs table for security monitoring',
        sql: `
          CREATE TABLE IF NOT EXISTS audit_logs (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID REFERENCES users(id) ON DELETE SET NULL,
            action VARCHAR(100) NOT NULL,
            resource_type VARCHAR(50),
            resource_id UUID,
            details JSONB,
            ip_address INET,
            user_agent TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          );
          
          CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);
          CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);
          CREATE INDEX IF NOT EXISTS idx_audit_logs_resource_type ON audit_logs(resource_type);
          CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);
        `,
      },
      {
        id: 13,
        name: '013_add_rate_limiting_table',
        description: 'Create rate limiting table for API rate limiting',
        sql: `
          CREATE TABLE IF NOT EXISTS rate_limits (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            key VARCHAR(255) NOT NULL,
            window_start TIMESTAMP NOT NULL,
            request_count INTEGER DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(key, window_start)
          );
          
          CREATE INDEX IF NOT EXISTS idx_rate_limits_key ON rate_limits(key);
          CREATE INDEX IF NOT EXISTS idx_rate_limits_window_start ON rate_limits(window_start);
          
          -- Rate limit trigger
          DROP TRIGGER IF EXISTS update_rate_limits_updated_at ON rate_limits;
          CREATE TRIGGER update_rate_limits_updated_at
            BEFORE UPDATE ON rate_limits
            FOR EACH ROW
            EXECUTE FUNCTION update_updated_at_column();
        `,
      },
      {
        id: 14,
        name: '014_add_user_activity_table',
        description: 'Create user activity table for tracking user actions',
        sql: `
          CREATE TABLE IF NOT EXISTS user_activities (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            activity_type VARCHAR(100) NOT NULL,
            description TEXT,
            metadata JSONB,
            ip_address INET,
            user_agent TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
          );
          
          CREATE INDEX IF NOT EXISTS idx_user_activities_user_id ON user_activities(user_id);
          CREATE INDEX IF NOT EXISTS idx_user_activities_activity_type ON user_activities(activity_type);
          CREATE INDEX IF NOT EXISTS idx_user_activities_created_at ON user_activities(created_at);
        `,
      },
      {
        id: 15,
        name: '015_add_constraints_and_validation',
        description: 'Add additional constraints and validation rules',
        sql: `
          -- Add check constraints
          ALTER TABLE users ADD CONSTRAINT chk_users_email_format 
            CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$');
          
          ALTER TABLE users ADD CONSTRAINT chk_users_phone_format 
            CHECK (phone IS NULL OR phone ~* '^\+?[\d\s\-\(\)]+$');
          
          ALTER TABLE users ADD CONSTRAINT chk_users_website_format 
            CHECK (website IS NULL OR website ~* '^https?://.+');
          
          ALTER TABLE user_settings ADD CONSTRAINT chk_user_settings_theme 
            CHECK (theme IN ('light', 'dark', 'auto'));
          
          ALTER TABLE user_settings ADD CONSTRAINT chk_user_settings_language 
            CHECK (language ~* '^[a-z]{2}(-[A-Z]{2})?$');
          
          ALTER TABLE user_settings ADD CONSTRAINT chk_user_settings_two_factor_method 
            CHECK (two_factor_method IN ('totp', 'sms', 'email'));
          
          ALTER TABLE oauth_accounts ADD CONSTRAINT chk_oauth_accounts_provider 
            CHECK (provider IN ('google', 'github', 'facebook', 'twitter', 'linkedin'));
          
          -- Add not null constraints where missing
          ALTER TABLE users ALTER COLUMN first_name SET NOT NULL;
          ALTER TABLE users ALTER COLUMN last_name SET NOT NULL;
          ALTER TABLE users ALTER COLUMN password_hash SET NOT NULL;
          
          -- Add default values
          ALTER TABLE users ALTER COLUMN role SET DEFAULT 'user';
          ALTER TABLE users ALTER COLUMN email_verified SET DEFAULT FALSE;
          ALTER TABLE users ALTER COLUMN two_factor_enabled SET DEFAULT FALSE;
          ALTER TABLE users ALTER COLUMN login_attempts SET DEFAULT 0;
        `,
      },
    ];
  }

  /**
   * Create migrations table if it doesn't exist
   */
  private async createMigrationsTable(): Promise<void> {
    try {
      await query(`
        CREATE TABLE IF NOT EXISTS migrations (
          id SERIAL PRIMARY KEY,
          name VARCHAR(255) UNIQUE NOT NULL,
          description TEXT,
          executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
      `);
      logger.info('Migrations table created or already exists');
    } catch (error) {
      logger.error('Error creating migrations table:', error);
      throw error;
    }
  }

  /**
   * Get executed migrations
   */
  private async getExecutedMigrations(): Promise<string[]> {
    try {
      const result = await query('SELECT name FROM migrations ORDER BY id');
      return result.rows.map(row => row.name);
    } catch (error) {
      logger.error('Error getting executed migrations:', error);
      throw error;
    }
  }

  /**
   * Record migration as executed
   */
  private async recordMigration(migration: Migration): Promise<void> {
    try {
      await query(
        'INSERT INTO migrations (name, description) VALUES ($1, $2)',
        [migration.name, migration.description]
      );
      logger.info(`Migration recorded: ${migration.name}`);
    } catch (error) {
      logger.error('Error recording migration:', error);
      throw error;
    }
  }

  /**
   * Execute a single migration
   */
  private async executeMigration(migration: Migration): Promise<void> {
    try {
      logger.info(`Executing migration: ${migration.name}`);
      logger.info(`Description: ${migration.description}`);
      
      const client = await getClient();
      
      await transaction(client, async (client) => {
        // Execute the migration SQL
        await client.query(migration.sql);
        
        // Record the migration
        await client.query(
          'INSERT INTO migrations (name, description) VALUES ($1, $2)',
          [migration.name, migration.description]
        );
      });
      
      logger.info(`Migration completed: ${migration.name}`);
    } catch (error) {
      logger.error(`Migration failed: ${migration.name}`, error);
      throw error;
    }
  }

  /**
   * Run all pending migrations
   */
  async migrate(): Promise<void> {
    try {
      logger.info('Starting database migration...');
      
      // Create migrations table
      await this.createMigrationsTable();
      
      // Get executed migrations
      const executedMigrations = await this.getExecutedMigrations();
      logger.info('Executed migrations:', executedMigrations);
      
      // Find pending migrations
      const pendingMigrations = this.migrations.filter(
        migration => !executedMigrations.includes(migration.name)
      );
      
      if (pendingMigrations.length === 0) {
        logger.info('No pending migrations found');
        return;
      }
      
      logger.info(`Found ${pendingMigrations.length} pending migrations`);
      
      // Execute pending migrations in order
      for (const migration of pendingMigrations) {
        await this.executeMigration(migration);
      }
      
      logger.info('Database migration completed successfully');
      
    } catch (error) {
      logger.error('Database migration failed:', error);
      throw error;
    }
  }

  /**
   * Rollback last migration
   */
  async rollback(): Promise<void> {
    try {
      logger.info('Starting migration rollback...');
      
      // Get last executed migration
      const result = await query(
        'SELECT name FROM migrations ORDER BY id DESC LIMIT 1'
      );
      
      if (result.rows.length === 0) {
        logger.info('No migrations to rollback');
        return;
      }
      
      const lastMigrationName = result.rows[0].name;
      logger.info(`Rolling back migration: ${lastMigrationName}`);
      
      // Find the migration
      const migration = this.migrations.find(m => m.name === lastMigrationName);
      if (!migration) {
        throw new Error(`Migration not found: ${lastMigrationName}`);
      }
      
      // For now, we'll just remove the migration record
      // In a real implementation, you'd want to have rollback SQL
      await query('DELETE FROM migrations WHERE name = $1', [lastMigrationName]);
      
      logger.info(`Migration rolled back: ${lastMigrationName}`);
      
    } catch (error) {
      logger.error('Migration rollback failed:', error);
      throw error;
    }
  }

  /**
   * Get migration status
   */
  async getStatus(): Promise<{
    total: number;
    executed: number;
    pending: number;
    migrations: Array<{
      name: string;
      description: string;
      executed: boolean;
      executedAt?: Date;
    }>;
  }> {
    try {
      const executedMigrations = await this.getExecutedMigrations();
      
      const migrations = this.migrations.map(migration => ({
        name: migration.name,
        description: migration.description,
        executed: executedMigrations.includes(migration.name),
        executedAt: undefined, // Could be enhanced to include execution time
      }));
      
      return {
        total: this.migrations.length,
        executed: executedMigrations.length,
        pending: this.migrations.length - executedMigrations.length,
        migrations,
      };
    } catch (error) {
      logger.error('Error getting migration status:', error);
      throw error;
    }
  }

  /**
   * Reset database (drop all tables)
   */
  async reset(): Promise<void> {
    try {
      logger.warn('Resetting database - this will drop all tables!');
      
      const client = await getClient();
      
      await transaction(client, async (client) => {
        // Drop tables in reverse order to respect foreign key constraints
        await client.query('DROP TABLE IF EXISTS user_activities CASCADE');
        await client.query('DROP TABLE IF EXISTS rate_limits CASCADE');
        await client.query('DROP TABLE IF EXISTS audit_logs CASCADE');
        await client.query('DROP TABLE IF EXISTS two_factor_backup_codes CASCADE');
        await client.query('DROP TABLE IF EXISTS two_factor_secrets CASCADE');
        await client.query('DROP TABLE IF EXISTS oauth_accounts CASCADE');
        await client.query('DROP TABLE IF EXISTS email_verifications CASCADE');
        await client.query('DROP TABLE IF EXISTS password_resets CASCADE');
        await client.query('DROP TABLE IF EXISTS user_sessions CASCADE');
        await client.query('DROP TABLE IF EXISTS user_settings CASCADE');
        await client.query('DROP TABLE IF EXISTS users CASCADE');
        await client.query('DROP TABLE IF EXISTS migrations CASCADE');
        
        // Drop functions
        await client.query('DROP FUNCTION IF EXISTS update_updated_at_column() CASCADE');
        await client.query('DROP FUNCTION IF EXISTS search_users(TEXT) CASCADE');
      });
      
      logger.info('Database reset completed');
      
    } catch (error) {
      logger.error('Database reset failed:', error);
      throw error;
    }
  }
}

// CLI interface
async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const command = args[0];
  
  const migrator = new DatabaseMigrator();
  
  try {
    switch (command) {
      case 'migrate':
        await migrator.migrate();
        break;
        
      case 'rollback':
        await migrator.rollback();
        break;
        
      case 'status':
        const status = await migrator.getStatus();
        console.log('\nMigration Status:');
        console.log(`Total: ${status.total}`);
        console.log(`Executed: ${status.executed}`);
        console.log(`Pending: ${status.pending}`);
        console.log('\nMigrations:');
        status.migrations.forEach(migration => {
          const status = migration.executed ? '✓' : '✗';
          console.log(`${status} ${migration.name} - ${migration.description}`);
        });
        break;
        
      case 'reset':
        if (process.argv.includes('--force')) {
          await migrator.reset();
        } else {
          console.log('Use --force to confirm database reset');
          process.exit(1);
        }
        break;
        
      default:
        console.log('Usage: npm run migrate [migrate|rollback|status|reset]');
        console.log('');
        console.log('Commands:');
        console.log('  migrate  - Run pending migrations');
        console.log('  rollback - Rollback last migration');
        console.log('  status   - Show migration status');
        console.log('  reset    - Reset database (drop all tables)');
        console.log('');
        console.log('Options:');
        console.log('  --force  - Force reset (required for reset command)');
        process.exit(1);
    }
  } catch (error) {
    logger.error('Migration command failed:', error);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

export default DatabaseMigrator;