#!/usr/bin/env node

import { query, getClient, transaction } from './connection';
import { logger } from '@/utils/logger';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';

interface SeedData {
  users: Array<{
    id: string;
    email: string;
    password: string;
    first_name: string;
    last_name: string;
    role: 'user' | 'admin';
    email_verified: boolean;
    two_factor_enabled: boolean;
  }>;
}

class DatabaseSeeder {
  private seedData: SeedData;

  constructor() {
    this.seedData = {
      users: [
        {
          id: '00000000-0000-0000-0000-000000000001',
          email: 'admin@taskflow.pro',
          password: 'admin123',
          first_name: 'System',
          last_name: 'Administrator',
          role: 'admin',
          email_verified: true,
          two_factor_enabled: false,
        },
        {
          id: '00000000-0000-0000-0000-000000000002',
          email: 'john.doe@example.com',
          password: 'password123',
          first_name: 'John',
          last_name: 'Doe',
          role: 'user',
          email_verified: true,
          two_factor_enabled: false,
        },
        {
          id: '00000000-0000-0000-0000-000000000003',
          email: 'jane.smith@example.com',
          password: 'password123',
          first_name: 'Jane',
          last_name: 'Smith',
          role: 'user',
          email_verified: true,
          two_factor_enabled: false,
        },
        {
          id: '00000000-0000-0000-0000-000000000004',
          email: 'bob.wilson@example.com',
          password: 'password123',
          first_name: 'Bob',
          last_name: 'Wilson',
          role: 'user',
          email_verified: false,
          two_factor_enabled: false,
        },
        {
          id: '00000000-0000-0000-0000-000000000005',
          email: 'alice.johnson@example.com',
          password: 'password123',
          first_name: 'Alice',
          last_name: 'Johnson',
          role: 'user',
          email_verified: true,
          two_factor_enabled: true,
        },
      ],
    };
  }

  /**
   * Hash password
   */
  private async hashPassword(password: string): Promise<string> {
    const saltRounds = 12;
    return await bcrypt.hash(password, saltRounds);
  }

  /**
   * Check if data already exists
   */
  private async checkExistingData(): Promise<{
    users: number;
    sessions: number;
    passwordResets: number;
    emailVerifications: number;
    oauthAccounts: number;
    twoFactorSecrets: number;
    userSettings: number;
  }> {
    try {
      const [
        usersResult,
        sessionsResult,
        passwordResetsResult,
        emailVerificationsResult,
        oauthAccountsResult,
        twoFactorSecretsResult,
        userSettingsResult,
      ] = await Promise.all([
        query('SELECT COUNT(*) as count FROM users'),
        query('SELECT COUNT(*) as count FROM user_sessions'),
        query('SELECT COUNT(*) as count FROM password_resets'),
        query('SELECT COUNT(*) as count FROM email_verifications'),
        query('SELECT COUNT(*) as count FROM oauth_accounts'),
        query('SELECT COUNT(*) as count FROM two_factor_secrets'),
        query('SELECT COUNT(*) as count FROM user_settings'),
      ]);

      return {
        users: parseInt(usersResult.rows[0].count),
        sessions: parseInt(sessionsResult.rows[0].count),
        passwordResets: parseInt(passwordResetsResult.rows[0].count),
        emailVerifications: parseInt(emailVerificationsResult.rows[0].count),
        oauthAccounts: parseInt(oauthAccountsResult.rows[0].count),
        twoFactorSecrets: parseInt(twoFactorSecretsResult.rows[0].count),
        userSettings: parseInt(userSettingsResult.rows[0].count),
      };
    } catch (error) {
      logger.error('Error checking existing data:', error);
      throw error;
    }
  }

  /**
   * Clear all data
   */
  private async clearData(): Promise<void> {
    try {
      logger.info('Clearing existing data...');
      
      const client = await getClient();
      
      await transaction(client, async (client) => {
        // Delete in order to respect foreign key constraints
        await client.query('DELETE FROM two_factor_backup_codes');
        await client.query('DELETE FROM two_factor_secrets');
        await client.query('DELETE FROM oauth_accounts');
        await client.query('DELETE FROM user_sessions');
        await client.query('DELETE FROM password_resets');
        await client.query('DELETE FROM email_verifications');
        await client.query('DELETE FROM user_settings');
        await client.query('DELETE FROM users');
      });
      
      logger.info('Data cleared successfully');
    } catch (error) {
      logger.error('Error clearing data:', error);
      throw error;
    }
  }

  /**
   * Seed users
   */
  private async seedUsers(): Promise<void> {
    try {
      logger.info('Seeding users...');
      
      const client = await getClient();
      
      await transaction(client, async (client) => {
        for (const userData of this.seedData.users) {
          const passwordHash = await this.hashPassword(userData.password);
          
          await client.query(
            `INSERT INTO users (
              id, email, password_hash, first_name, last_name, role, 
              email_verified, two_factor_enabled, created_at, updated_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            ON CONFLICT (id) DO UPDATE SET
              email = EXCLUDED.email,
              password_hash = EXCLUDED.password_hash,
              first_name = EXCLUDED.first_name,
              last_name = EXCLUDED.last_name,
              role = EXCLUDED.role,
              email_verified = EXCLUDED.email_verified,
              two_factor_enabled = EXCLUDED.two_factor_enabled,
              updated_at = CURRENT_TIMESTAMP`,
            [
              userData.id,
              userData.email,
              passwordHash,
              userData.first_name,
              userData.last_name,
              userData.role,
              userData.email_verified,
              userData.two_factor_enabled,
              new Date(),
              new Date(),
            ]
          );
          
          logger.info(`User seeded: ${userData.email}`);
        }
      });
      
      logger.info('Users seeded successfully');
    } catch (error) {
      logger.error('Error seeding users:', error);
      throw error;
    }
  }

  /**
   * Seed user settings
   */
  private async seedUserSettings(): Promise<void> {
    try {
      logger.info('Seeding user settings...');
      
      const client = await getClient();
      
      await transaction(client, async (client) => {
        for (const userData of this.seedData.users) {
          const settings = {
            theme: 'light' as const,
            language: 'en',
            timezone: 'UTC',
            email_notifications: true,
            push_notifications: true,
            two_factor_method: 'totp' as const,
            marketing_emails: false,
            security_alerts: true,
            weekly_digest: false,
          };
          
          await client.query(
            `INSERT INTO user_settings (
              user_id, theme, language, timezone, email_notifications, 
              push_notifications, two_factor_method, marketing_emails, 
              security_alerts, weekly_digest, created_at, updated_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
            ON CONFLICT (user_id) DO UPDATE SET
              theme = EXCLUDED.theme,
              language = EXCLUDED.language,
              timezone = EXCLUDED.timezone,
              email_notifications = EXCLUDED.email_notifications,
              push_notifications = EXCLUDED.push_notifications,
              two_factor_method = EXCLUDED.two_factor_method,
              marketing_emails = EXCLUDED.marketing_emails,
              security_alerts = EXCLUDED.security_alerts,
              weekly_digest = EXCLUDED.weekly_digest,
              updated_at = CURRENT_TIMESTAMP`,
            [
              userData.id,
              settings.theme,
              settings.language,
              settings.timezone,
              settings.email_notifications,
              settings.push_notifications,
              settings.two_factor_method,
              settings.marketing_emails,
              settings.security_alerts,
              settings.weekly_digest,
              new Date(),
              new Date(),
            ]
          );
          
          logger.info(`User settings seeded for: ${userData.email}`);
        }
      });
      
      logger.info('User settings seeded successfully');
    } catch (error) {
      logger.error('Error seeding user settings:', error);
      throw error;
    }
  }

  /**
   * Seed two-factor secrets for users with 2FA enabled
   */
  private async seedTwoFactorSecrets(): Promise<void> {
    try {
      logger.info('Seeding two-factor secrets...');
      
      const client = await getClient();
      
      await transaction(client, async (client) => {
        const twoFactorUsers = this.seedData.users.filter(user => user.two_factor_enabled);
        
        for (const userData of twoFactorUsers) {
          const secret = this.generateSecret();
          const backupCodes = this.generateBackupCodes();
          
          await client.query(
            `INSERT INTO two_factor_secrets (
              user_id, secret, backup_codes, created_at, updated_at
            ) VALUES ($1, $2, $3, $4, $5)
            ON CONFLICT (user_id) DO UPDATE SET
              secret = EXCLUDED.secret,
              backup_codes = EXCLUDED.backup_codes,
              updated_at = CURRENT_TIMESTAMP`,
            [
              userData.id,
              secret,
              JSON.stringify(backupCodes),
              new Date(),
              new Date(),
            ]
          );
          
          logger.info(`Two-factor secret seeded for: ${userData.email}`);
          logger.info(`Backup codes for ${userData.email}: ${backupCodes.join(', ')}`);
        }
      });
      
      logger.info('Two-factor secrets seeded successfully');
    } catch (error) {
      logger.error('Error seeding two-factor secrets:', error);
      throw error;
    }
  }

  /**
   * Generate a secure secret
   */
  private generateSecret(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    let secret = '';
    for (let i = 0; i < 32; i++) {
      secret += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return secret;
  }

  /**
   * Generate backup codes
   */
  private generateBackupCodes(count: number = 10): string[] {
    const codes: string[] = [];
    for (let i = 0; i < count; i++) {
      const code = Math.random().toString(36).substring(2, 12).toUpperCase();
      codes.push(code);
    }
    return codes;
  }

  /**
   * Seed sample sessions
   */
  private async seedSessions(): Promise<void> {
    try {
      logger.info('Seeding sample sessions...');
      
      const client = await getClient();
      
      await transaction(client, async (client) => {
        for (const userData of this.seedData.users.slice(0, 3)) { // Only first 3 users
          const sessionData = {
            id: uuidv4(),
            user_id: userData.id,
            refresh_token: `refresh_${userData.id}_${Date.now()}`,
            user_agent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            ip_address: '127.0.0.1',
            expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
          };
          
          await client.query(
            `INSERT INTO user_sessions (
              id, user_id, refresh_token, user_agent, ip_address, 
              expires_at, created_at, updated_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
            [
              sessionData.id,
              sessionData.user_id,
              sessionData.refresh_token,
              sessionData.user_agent,
              sessionData.ip_address,
              sessionData.expires_at,
              new Date(),
              new Date(),
            ]
          );
          
          logger.info(`Session seeded for: ${userData.email}`);
        }
      });
      
      logger.info('Sessions seeded successfully');
    } catch (error) {
      logger.error('Error seeding sessions:', error);
      throw error;
    }
  }

  /**
   * Run all seeders
   */
  async run(): Promise<void> {
    try {
      logger.info('Starting database seeding...');
      
      // Check existing data
      const existingData = await this.checkExistingData();
      logger.info('Existing data count:', existingData);
      
      // Clear existing data if force flag is set
      if (process.argv.includes('--force')) {
        await this.clearData();
      } else if (existingData.users > 0) {
        logger.warn('Database already contains data. Use --force to clear and reseed.');
        return;
      }
      
      // Run seeders
      await this.seedUsers();
      await this.seedUserSettings();
      await this.seedTwoFactorSecrets();
      await this.seedSessions();
      
      logger.info('Database seeding completed successfully');
      
      // Log seeded data summary
      const finalData = await this.checkExistingData();
      logger.info('Final data count:', finalData);
      
    } catch (error) {
      logger.error('Database seeding failed:', error);
      throw error;
    }
  }

  /**
   * Get seed data summary
   */
  async getSummary(): Promise<{
    users: Array<{
      id: string;
      email: string;
      role: string;
      email_verified: boolean;
      two_factor_enabled: boolean;
    }>;
    totalUsers: number;
    totalSessions: number;
    totalSettings: number;
    totalTwoFactorSecrets: number;
  }> {
    try {
      const usersResult = await query(`
        SELECT id, email, role, email_verified, two_factor_enabled 
        FROM users 
        ORDER BY created_at
      `);
      
      const [sessionsResult, settingsResult, twoFactorSecretsResult] = await Promise.all([
        query('SELECT COUNT(*) as count FROM user_sessions'),
        query('SELECT COUNT(*) as count FROM user_settings'),
        query('SELECT COUNT(*) as count FROM two_factor_secrets'),
      ]);
      
      return {
        users: usersResult.rows,
        totalUsers: usersResult.rows.length,
        totalSessions: parseInt(sessionsResult.rows[0].count),
        totalSettings: parseInt(settingsResult.rows[0].count),
        totalTwoFactorSecrets: parseInt(twoFactorSecretsResult.rows[0].count),
      };
    } catch (error) {
      logger.error('Error getting seed summary:', error);
      throw error;
    }
  }
}

// CLI interface
async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const command = args[0];
  
  const seeder = new DatabaseSeeder();
  
  try {
    switch (command) {
      case 'run':
        await seeder.run();
        break;
        
      case 'summary':
        const summary = await seeder.getSummary();
        console.log('\nSeed Data Summary:');
        console.log(`Total Users: ${summary.totalUsers}`);
        console.log(`Total Sessions: ${summary.totalSessions}`);
        console.log(`Total Settings: ${summary.totalSettings}`);
        console.log(`Total 2FA Secrets: ${summary.totalTwoFactorSecrets}`);
        console.log('\nUsers:');
        summary.users.forEach(user => {
          const verified = user.email_verified ? '✓' : '✗';
          const twoFactor = user.two_factor_enabled ? '✓' : '✗';
          console.log(`${verified} ${user.email} (${user.role}) [2FA: ${twoFactor}]`);
        });
        break;
        
      default:
        console.log('Usage: npm run seed [run|summary]');
        console.log('');
        console.log('Commands:');
        console.log('  run      - Run database seeding');
        console.log('  summary  - Show seed data summary');
        console.log('');
        console.log('Options:');
        console.log('  --force  - Clear existing data before seeding');
        process.exit(1);
    }
  } catch (error) {
    logger.error('Seed command failed:', error);
    process.exit(1);
  }
}

// Run if called directly
if (require.main === module) {
  main();
}

export default DatabaseSeeder;