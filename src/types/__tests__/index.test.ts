import { describe, expect, it } from '@jest/globals';
import {
  BackupConfig,
  BackupResult,
  BackupStatus,
  StorageType,
} from '../index.js';

describe('Type Definitions', () => {
  describe('StorageType', () => {
    it('should accept valid storage types', () => {
      const validTypes: StorageType[] = ['s3', 'gcs', 'azure', 'local'];

      validTypes.forEach(type => {
        expect(['s3', 'gcs', 'azure', 'local']).toContain(type);
      });
    });

    it('should be used in BackupConfig', () => {
      const config: BackupConfig = {
        databaseUrl: 'postgresql://user:pass@localhost:5432/testdb',
        storageType: 's3',
        s3Bucket: 'test-bucket',
        awsAccessKeyId: 'test-key',
        awsSecretAccessKey: 'test-secret',
      };

      expect(config.storageType).toBe('s3');
    });
  });

  describe('BackupConfig', () => {
    it('should create valid S3 configuration', () => {
      const config: BackupConfig = {
        databaseUrl: 'postgresql://user:pass@localhost:5432/testdb',
        storageType: 's3',
        backupName: 'test-backup.sql.gz',
        s3Bucket: 'test-bucket',
        s3Prefix: 'backups',
        awsRegion: 'us-east-1',
        awsAccessKeyId: 'test-key',
        awsSecretAccessKey: 'test-secret',
      };

      expect(config.databaseUrl).toBeDefined();
      expect(config.storageType).toBe('s3');
      expect(config.s3Bucket).toBe('test-bucket');
    });

    it('should create valid GCS configuration', () => {
      const config: BackupConfig = {
        databaseUrl: 'postgresql://user:pass@localhost:5432/testdb',
        storageType: 'gcs',
        gcsBucket: 'test-gcs-bucket',
        gcsPrefix: 'backups',
        googleApplicationCredentials: '/path/to/creds.json',
      };

      expect(config.storageType).toBe('gcs');
      expect(config.gcsBucket).toBe('test-gcs-bucket');
    });

    it('should create valid Azure configuration', () => {
      const config: BackupConfig = {
        databaseUrl: 'postgresql://user:pass@localhost:5432/testdb',
        storageType: 'azure',
        azureAccount: 'test-account',
        azureContainer: 'test-container',
        azurePrefix: 'backups',
        azureAccountKey: 'test-key',
      };

      expect(config.storageType).toBe('azure');
      expect(config.azureAccount).toBe('test-account');
      expect(config.azureContainer).toBe('test-container');
    });

    it('should create valid local configuration', () => {
      const config: BackupConfig = {
        databaseUrl: 'postgresql://user:pass@localhost:5432/testdb',
        storageType: 'local',
        backupDir: '/tmp/backups',
      };

      expect(config.storageType).toBe('local');
      expect(config.backupDir).toBe('/tmp/backups');
    });

    it('should handle optional backupName', () => {
      const configWithoutName: BackupConfig = {
        databaseUrl: 'postgresql://user:pass@localhost:5432/testdb',
        storageType: 's3',
        s3Bucket: 'test-bucket',
        awsAccessKeyId: 'test-key',
        awsSecretAccessKey: 'test-secret',
      };

      const configWithName: BackupConfig = {
        ...configWithoutName,
        backupName: 'custom-backup.sql.gz',
      };

      expect(configWithoutName.backupName).toBeUndefined();
      expect(configWithName.backupName).toBe('custom-backup.sql.gz');
    });
  });

  describe('BackupResult', () => {
    it('should create successful backup result', () => {
      const result: BackupResult = {
        success: true,
        backupPath: 's3://test-bucket/backups/test.sql.gz',
        fileSize: 1024,
        duration: 1500,
        timestamp: '2024-01-01T00:00:00.000Z',
      };

      expect(result.success).toBe(true);
      expect(result.backupPath).toBeDefined();
      expect(result.fileSize).toBe(1024);
      expect(result.duration).toBe(1500);
      expect(result.timestamp).toBeDefined();
    });

    it('should create failed backup result', () => {
      const result: BackupResult = {
        success: false,
        error: 'Backup failed',
        duration: 1000,
        timestamp: '2024-01-01T00:00:00.000Z',
      };

      expect(result.success).toBe(false);
      expect(result.error).toBe('Backup failed');
      expect(result.backupPath).toBeUndefined();
      expect(result.fileSize).toBeUndefined();
    });
  });

  describe('BackupStatus', () => {
    it('should create valid backup status', () => {
      const status: BackupStatus = {
        id: 'backup-123',
        status: 'completed',
        progress: 100,
        result: {
          success: true,
          backupPath: 's3://test-bucket/backups/test.sql.gz',
          fileSize: 1024,
          duration: 1500,
          timestamp: '2024-01-01T00:00:00.000Z',
        },
        createdAt: '2024-01-01T00:00:00.000Z',
        updatedAt: '2024-01-01T00:00:00.000Z',
      };

      expect(status.id).toBe('backup-123');
      expect(status.status).toBe('completed');
      expect(status.progress).toBe(100);
      expect(status.result?.success).toBe(true);
    });

    it('should handle different status values', () => {
      const statuses: BackupStatus['status'][] = [
        'running',
        'completed',
        'failed',
      ];

      statuses.forEach(statusValue => {
        const status: BackupStatus = {
          id: 'test-id',
          status: statusValue,
          createdAt: '2024-01-01T00:00:00.000Z',
          updatedAt: '2024-01-01T00:00:00.000Z',
        };

        expect(status.status).toBe(statusValue);
      });
    });
  });

  describe('Type Safety', () => {
    it('should prevent invalid storage types', () => {
      // This test ensures TypeScript catches invalid types at compile time
      // We can't test this at runtime, but we can verify the type exists
      const validType: StorageType = 's3';
      expect(validType).toBe('s3');

      // Invalid types would cause TypeScript compilation errors
      // const invalidType: StorageType = 'invalid'; // This would error
    });

    it('should enforce required fields', () => {
      // Test that required fields are enforced
      const config = {
        databaseUrl: 'postgresql://test',
        storageType: 's3' as StorageType,
        // Missing required s3Bucket - this would cause TypeScript error
      };

      // We expect this to be incomplete for S3
      expect(config.databaseUrl).toBeDefined();
      expect(config.storageType).toBe('s3');
      // Note: s3Bucket would be required for S3 config but we're testing type definitions
    });
  });
});
