#!/usr/bin/env node

/**
 * Integration Test Sequencer
 * 
 * This file ensures that integration tests run in a specific order
 * to avoid conflicts and ensure proper test isolation.
 * 
 * The sequencer runs tests in the following order:
 * 1. Database connection tests
 * 2. Authentication tests (register, login, logout)
 * 3. User management tests
 * 4. OAuth tests
 * 5. Two-factor authentication tests
 * 6. Session management tests
 * 7. Password reset tests
 * 8. Email verification tests
 */

const TestSequencer = require('@jest/test-sequencer').default;

class IntegrationTestSequencer extends TestSequencer {
  sort(tests) {
    // Define test priority order
    const testOrder = [
      // 1. Database and connection tests
      'connection',
      'database',
      'health',
      
      // 2. Basic authentication tests
      'register',
      'login',
      'logout',
      'refresh',
      
      // 3. User management tests
      'profile',
      'password',
      'settings',
      'sessions',
      
      // 4. OAuth tests
      'oauth',
      'google',
      'github',
      
      // 5. Two-factor authentication tests
      '2fa',
      'two-factor',
      'totp',
      'backup-codes',
      
      // 6. Password reset tests
      'forgot-password',
      'reset-password',
      
      // 7. Email verification tests
      'verify-email',
      'email-verification',
      
      // 8. Security and validation tests
      'validation',
      'security',
      'rate-limit',
      
      // 9. Error handling tests
      'error',
      'middleware',
      
      // 10. Integration and end-to-end tests
      'integration',
      'e2e',
    ];

    // Sort tests based on priority order
    return tests.sort((testA, testB) => {
      const testAPath = testA.path.toLowerCase();
      const testBPath = testB.path.toLowerCase();
      
      // Find the highest priority match for each test
      const testAPriority = testOrder.findIndex(keyword => 
        testAPath.includes(keyword)
      );
      const testBPriority = testOrder.findIndex(keyword => 
        testBPath.includes(keyword)
      );
      
      // If both tests have the same priority, sort by path
      if (testAPriority === testBPriority) {
        return testAPath.localeCompare(testBPath);
      }
      
      // If testA has no priority match, put it at the end
      if (testAPriority === -1) {
        return 1;
      }
      
      // If testB has no priority match, put it at the end
      if (testBPriority === -1) {
        return -1;
      }
      
      // Sort by priority (lower index = higher priority)
      return testAPriority - testBPriority;
    });
  }
}

module.exports = IntegrationTestSequencer;