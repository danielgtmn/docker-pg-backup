import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import Fastify from 'fastify';
import { backupRoutes } from '../src/routes/backup.js';
import { BackupService } from '../src/services/BackupService.js';

// Mock the BackupService
jest.mock('../src/services/BackupService.js');
const MockBackupService = BackupService as jest.MockedClass<
  typeof BackupService
>;

// Mock environment
const mockEnv: any = {
  API_KEY: 'test-api-key',
  STORAGE_TYPE: 's3' as const,
  S3_BUCKET: 'test-bucket',
  AWS_ACCESS_KEY_ID: 'test-key',
  AWS_SECRET_ACCESS_KEY: 'test-secret',
};

jest.doMock('../src/env.js', () => ({
  env: mockEnv,
}));

describe('API Routes Integration Tests', () => {
  let fastify: any;
  let mockBackupService: jest.Mocked<BackupService>;

  beforeEach(async () => {
    // Create Fastify instance
    fastify = Fastify({
      logger: false,
    });

    // Mock BackupService
    mockBackupService = {
      createBackup: jest.fn(),
      listBackups: jest.fn(),
    } as any;

    MockBackupService.mockImplementation(() => mockBackupService);

    // Register routes
    await fastify.register(backupRoutes, { prefix: '/api' });
  });

  afterEach(async () => {
    await fastify.close();
    jest.clearAllMocks();
  });

  describe('POST /api/backup', () => {
    const validPayload = {
      databaseUrl: 'postgresql://user:pass@localhost:5432/testdb',
      backupName: 'test-backup.sql.gz',
    };

    it('should create backup successfully with valid request', async () => {
      const mockResult = {
        success: true,
        backupPath: 's3://test-bucket/backups/test-backup.sql.gz',
        fileSize: 1024,
        duration: 1500,
        timestamp: '2024-01-01T00:00:00.000Z',
      };

      mockBackupService.createBackup.mockResolvedValue(mockResult);

      const response = await fastify.inject({
        method: 'POST',
        url: '/api/backup',
        headers: {
          Authorization: 'Bearer test-api-key',
          'Content-Type': 'application/json',
        },
        payload: validPayload,
      });

      expect(response.statusCode).toBe(200);
      expect(JSON.parse(response.payload)).toEqual({
        success: true,
        data: {
          backupPath: mockResult.backupPath,
          fileSize: mockResult.fileSize,
          duration: mockResult.duration,
          timestamp: mockResult.timestamp,
        },
      });
      expect(mockBackupService.createBackup).toHaveBeenCalledWith(
        expect.objectContaining({
          databaseUrl: validPayload.databaseUrl,
          backupName: validPayload.backupName,
          storageType: 's3',
        })
      );
    });

    it('should return 400 for missing Content-Type header', async () => {
      const response = await fastify.inject({
        method: 'POST',
        url: '/api/backup',
        headers: {
          Authorization: 'Bearer test-api-key',
        },
        payload: validPayload,
      });

      expect(response.statusCode).toBe(400);
      expect(JSON.parse(response.payload)).toEqual({
        success: false,
        error: 'Invalid Content-Type',
        message: 'Content-Type header must be application/json',
      });
    });

    it('should return 400 for invalid JSON body', async () => {
      const response = await fastify.inject({
        method: 'POST',
        url: '/api/backup',
        headers: {
          Authorization: 'Bearer test-api-key',
          'Content-Type': 'application/json',
        },
        payload: 'invalid json',
      });

      expect(response.statusCode).toBe(400);
      expect(JSON.parse(response.payload)).toEqual({
        success: false,
        error: 'Invalid request body',
        message:
          'Request body must be a valid JSON object with databaseUrl field',
      });
    });

    it('should return 400 for missing databaseUrl', async () => {
      const response = await fastify.inject({
        method: 'POST',
        url: '/api/backup',
        headers: {
          Authorization: 'Bearer test-api-key',
          'Content-Type': 'application/json',
        },
        payload: {},
      });

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.payload);
      expect(body.success).toBe(false);
      expect(body.error).toBe('Validation failed');
      expect(body.details).toContain('databaseUrl is required');
    });

    it('should return 400 for invalid database URL format', async () => {
      const response = await fastify.inject({
        method: 'POST',
        url: '/api/backup',
        headers: {
          Authorization: 'Bearer test-api-key',
          'Content-Type': 'application/json',
        },
        payload: {
          databaseUrl: 'invalid-url',
        },
      });

      expect(response.statusCode).toBe(400);
      const body = JSON.parse(response.payload);
      expect(body.success).toBe(false);
      expect(body.error).toBe('Validation failed');
      expect(body.details).toContain(
        'databaseUrl must start with postgresql:// or postgres://'
      );
    });

    it('should return 401 for missing API key', async () => {
      const response = await fastify.inject({
        method: 'POST',
        url: '/api/backup',
        headers: {
          'Content-Type': 'application/json',
        },
        payload: validPayload,
      });

      expect(response.statusCode).toBe(401);
      expect(JSON.parse(response.payload)).toEqual({
        error: 'Authentication required',
        message: 'API key required in Authorization header',
      });
    });

    it('should return 401 for invalid API key', async () => {
      const response = await fastify.inject({
        method: 'POST',
        url: '/api/backup',
        headers: {
          Authorization: 'Bearer invalid-key',
          'Content-Type': 'application/json',
        },
        payload: validPayload,
      });

      expect(response.statusCode).toBe(401);
      expect(JSON.parse(response.payload)).toEqual({
        error: 'Invalid API key',
        message: 'The provided API key is invalid',
      });
    });

    it('should return 500 when backup creation fails', async () => {
      mockBackupService.createBackup.mockResolvedValue({
        success: false,
        error: 'Backup creation failed',
        duration: 1000,
        timestamp: '2024-01-01T00:00:00.000Z',
      });

      const response = await fastify.inject({
        method: 'POST',
        url: '/api/backup',
        headers: {
          Authorization: 'Bearer test-api-key',
          'Content-Type': 'application/json',
        },
        payload: validPayload,
      });

      expect(response.statusCode).toBe(500);
      expect(JSON.parse(response.payload)).toEqual({
        success: false,
        error: 'Backup creation failed',
      });
    });

    it('should return 500 when S3 configuration is missing', async () => {
      // Temporarily remove S3 config from env
      const originalEnv = { ...mockEnv };
      mockEnv.S3_BUCKET = undefined;
      mockEnv.AWS_ACCESS_KEY_ID = undefined;
      mockEnv.AWS_SECRET_ACCESS_KEY = undefined;

      const response = await fastify.inject({
        method: 'POST',
        url: '/api/backup',
        headers: {
          Authorization: 'Bearer test-api-key',
          'Content-Type': 'application/json',
        },
        payload: validPayload,
      });

      expect(response.statusCode).toBe(500);
      const body = JSON.parse(response.payload);
      expect(body.success).toBe(false);
      expect(body.error).toBe('Server configuration error');

      // Restore env
      Object.assign(mockEnv, originalEnv);
    });
  });

  describe('GET /api/backups', () => {
    it('should list backups successfully', async () => {
      const mockBackups = [
        {
          name: 'backup-1.sql.gz',
          size: 1024,
          modified: '2024-01-01T00:00:00.000Z',
          downloadUrl: 'https://example.com/backup-1.sql.gz',
        },
      ];

      mockBackupService.listBackups.mockResolvedValue(mockBackups);

      const response = await fastify.inject({
        method: 'GET',
        url: '/api/backups',
        headers: {
          Authorization: 'Bearer test-api-key',
        },
      });

      expect(response.statusCode).toBe(200);
      expect(JSON.parse(response.payload)).toEqual({
        backups: mockBackups,
        storageType: 's3',
      });
      expect(mockBackupService.listBackups).toHaveBeenCalledWith(
        's3',
        10,
        undefined
      );
    });

    it('should respect limit query parameter', async () => {
      const mockBackups: any[] = [];
      mockBackupService.listBackups.mockResolvedValue(mockBackups);

      const response = await fastify.inject({
        method: 'GET',
        url: '/api/backups?limit=5',
        headers: {
          Authorization: 'Bearer test-api-key',
        },
      });

      expect(response.statusCode).toBe(200);
      expect(mockBackupService.listBackups).toHaveBeenCalledWith(
        's3',
        5,
        undefined
      );
    });

    it('should respect prefix query parameter', async () => {
      const mockBackups: any[] = [];
      mockBackupService.listBackups.mockResolvedValue(mockBackups);

      const response = await fastify.inject({
        method: 'GET',
        url: '/api/backups?prefix=custom-prefix',
        headers: {
          Authorization: 'Bearer test-api-key',
        },
      });

      expect(response.statusCode).toBe(200);
      expect(mockBackupService.listBackups).toHaveBeenCalledWith(
        's3',
        10,
        'custom-prefix'
      );
    });

    it('should return 400 for invalid limit parameter', async () => {
      const response = await fastify.inject({
        method: 'GET',
        url: '/api/backups?limit=invalid',
        headers: {
          Authorization: 'Bearer test-api-key',
        },
      });

      expect(response.statusCode).toBe(400);
    });

    it('should return 500 when listing fails', async () => {
      mockBackupService.listBackups.mockRejectedValue(new Error('List failed'));

      const response = await fastify.inject({
        method: 'GET',
        url: '/api/backups',
        headers: {
          Authorization: 'Bearer test-api-key',
        },
      });

      expect(response.statusCode).toBe(500);
      expect(JSON.parse(response.payload)).toEqual({
        error: 'List failed',
      });
    });
  });

  describe('GET /api/health', () => {
    it('should return health status without authentication', async () => {
      const response = await fastify.inject({
        method: 'GET',
        url: '/api/health',
      });

      expect(response.statusCode).toBe(200);
      const body = JSON.parse(response.payload);
      expect(body.status).toBe('healthy');
      expect(body.uptime).toBeDefined();
      expect(body.timestamp).toBeDefined();
    });
  });

  describe('GET /api/config', () => {
    it('should return configuration with authentication', async () => {
      const response = await fastify.inject({
        method: 'GET',
        url: '/api/config',
        headers: {
          Authorization: 'Bearer test-api-key',
        },
      });

      expect(response.statusCode).toBe(200);
      expect(JSON.parse(response.payload)).toEqual({
        storageTypes: ['s3', 'gcs', 'azure', 'local'],
        configuredStorage: 's3',
      });
    });

    it('should return 401 without authentication', async () => {
      const response = await fastify.inject({
        method: 'GET',
        url: '/api/config',
      });

      expect(response.statusCode).toBe(401);
    });
  });
});
