import { jest } from '@jest/globals';

// Extend global object for test utilities
declare global {
  var testUtils: {
    createMockBackupConfig: (overrides?: any) => any;
    createMockBackupResult: (overrides?: any) => any;
    createMockRequest: (overrides?: any) => any;
    createMockReply: () => any;
  };
}

// Set test environment
process.env.NODE_ENV = 'test';
process.env.API_KEY = 'test-api-key';

// Mock external services
jest.mock('@aws-sdk/client-s3');
jest.mock('@aws-sdk/s3-request-presigner');
jest.mock('@azure/storage-blob');
jest.mock('@google-cloud/storage');
jest.mock('execa');

// Mock fs/promises
jest.mock('fs/promises', () => ({
  writeFile: jest.fn(),
  readFile: jest.fn(),
  unlink: jest.fn(),
  stat: jest.fn(),
  mkdir: jest.fn(),
  readdir: jest.fn(),
  copyFile: jest.fn(),
  access: jest.fn(),
}));

// Mock path
jest.mock('path', () => ({
  join: jest.fn((...args) => args.join('/')),
}));

// Global test utilities
global.testUtils = {
  createMockBackupConfig: (overrides = {}) => ({
    databaseUrl: 'postgresql://user:pass@localhost:5432/testdb',
    storageType: 'local' as const,
    backupName: 'test-backup.sql.gz',
    backupDir: '/tmp/test-backups',
    ...overrides,
  }),

  createMockBackupResult: (overrides = {}) => ({
    success: true,
    backupPath: '/tmp/test-backup.sql.gz',
    fileSize: 1024,
    duration: 1000,
    timestamp: new Date().toISOString(),
    ...overrides,
  }),

  createMockRequest: (overrides = {}) => ({
    headers: {},
    query: {},
    body: {},
    url: '/test',
    method: 'GET',
    ...overrides,
  }),

  createMockReply: () => ({
    code: jest.fn().mockReturnThis(),
    send: jest.fn().mockReturnThis(),
    header: jest.fn().mockReturnThis(),
  }),
};

// Cleanup after each test
afterEach(() => {
  jest.clearAllMocks();
});

// Cleanup after all tests
afterAll(async () => {
  // Clean up any test files or connections
  jest.restoreAllMocks();
});
