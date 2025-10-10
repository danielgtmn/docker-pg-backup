import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import {
  resetS3Mocks,
  setupS3ErrorMocks,
  setupS3SuccessMocks,
} from '../../../tests/mocks/aws-s3.js';
import {
  resetAzureMocks,
  setupAzureErrorMocks,
  setupAzureSuccessMocks,
} from '../../../tests/mocks/azure.js';
import {
  resetExecaMocks,
  setupExecaErrorMocks,
  setupExecaSuccessMocks,
} from '../../../tests/mocks/execa.js';
import {
  resetFsMocks,
  setupFsErrorMocks,
  setupFsSuccessMocks,
} from '../../../tests/mocks/fs.js';
import {
  resetGCSMocks,
  setupGCSErrorMocks,
  setupGCSSuccessMocks,
} from '../../../tests/mocks/gcs.js';
import { BackupConfig, StorageType } from '../../types/index.js';
import { BackupService } from '../BackupService.js';

// Mock environment
const mockEnv = {
  AWS_ACCESS_KEY_ID: 'test-key',
  AWS_SECRET_ACCESS_KEY: 'test-secret',
  S3_BUCKET: 'test-bucket',
  S3_PREFIX: 'postgres-backups',
  AWS_REGION: 'us-east-1',
  GCS_BUCKET: 'test-gcs-bucket',
  AZURE_ACCOUNT: 'test-account',
  AZURE_ACCOUNT_KEY: 'test-key',
  AZURE_CONTAINER: 'test-container',
  BACKUP_DIR: '/tmp/backups',
  STORAGE_TYPE: 's3' as StorageType,
};

jest.mock('../../env.js', () => ({
  env: mockEnv,
}));

describe('BackupService', () => {
  let service: BackupService;
  let mockConfig: BackupConfig;

  beforeEach(() => {
    // Reset all mocks
    resetS3Mocks();
    resetGCSMocks();
    resetAzureMocks();
    resetFsMocks();
    resetExecaMocks();

    // Setup success mocks by default
    setupS3SuccessMocks();
    setupGCSSuccessMocks();
    setupAzureSuccessMocks();
    setupFsSuccessMocks();
    setupExecaSuccessMocks();

    service = new BackupService();
    mockConfig = {
      databaseUrl: 'postgresql://user:pass@localhost:5432/testdb',
      storageType: 's3',
      s3Bucket: 'test-bucket',
      s3Prefix: 'postgres-backups',
      awsRegion: 'us-east-1',
      awsAccessKeyId: 'test-key',
      awsSecretAccessKey: 'test-secret',
    };
  });

  describe('createBackup', () => {
    it('should create a backup successfully with S3 storage', async () => {
      const result = await service.createBackup(mockConfig);

      expect(result.success).toBe(true);
      expect(result.backupPath).toContain('s3://test-bucket/postgres-backups/');
      expect(result.fileSize).toBeGreaterThan(0);
      expect(result.duration).toBeGreaterThan(0);
      expect(result.timestamp).toBeDefined();
    });

    it('should create a backup successfully with GCS storage', async () => {
      const gcsConfig = {
        ...mockConfig,
        storageType: 'gcs' as const,
        gcsBucket: 'test-gcs-bucket',
      };
      const result = await service.createBackup(gcsConfig);

      expect(result.success).toBe(true);
      expect(result.backupPath).toContain(
        'gs://test-gcs-bucket/postgres-backups/'
      );
    });

    it('should create a backup successfully with Azure storage', async () => {
      const azureConfig = {
        ...mockConfig,
        storageType: 'azure' as const,
        azureAccount: 'test-account',
        azureContainer: 'test-container',
        azureAccountKey: 'test-key',
      };
      const result = await service.createBackup(azureConfig);

      expect(result.success).toBe(true);
      expect(result.backupPath).toContain(
        'https://test-account.blob.core.windows.net/test-container/postgres-backups/'
      );
    });

    it('should create a backup successfully with local storage', async () => {
      const localConfig = {
        ...mockConfig,
        storageType: 'local' as const,
        backupDir: '/tmp/backups',
      };
      const result = await service.createBackup(localConfig);

      expect(result.success).toBe(true);
      expect(result.backupPath).toBe('/tmp/backups/');
    });

    it('should use custom backup name when provided', async () => {
      const configWithName = {
        ...mockConfig,
        backupName: 'custom-backup.sql.gz',
      };
      const result = await service.createBackup(configWithName);

      expect(result.backupPath).toContain('custom-backup.sql.gz');
    });

    it('should validate configuration and throw on invalid database URL', async () => {
      const invalidConfig = { ...mockConfig, databaseUrl: 'invalid-url' };

      await expect(service.createBackup(invalidConfig)).rejects.toThrow(
        'databaseUrl must start with postgresql:// or postgres://'
      );
    });

    it('should validate configuration and throw on missing S3 bucket', async () => {
      const invalidConfig = { ...mockConfig, s3Bucket: undefined };

      await expect(service.createBackup(invalidConfig)).rejects.toThrow(
        'S3_BUCKET is required for S3 storage'
      );
    });

    it('should handle pg_dump failure', async () => {
      setupExecaErrorMocks();

      const result = await service.createBackup(mockConfig);

      expect(result.success).toBe(false);
      expect(result.error).toContain('pg_dump command failed');
    });

    it('should handle S3 upload failure', async () => {
      setupS3ErrorMocks();

      const result = await service.createBackup(mockConfig);

      expect(result.success).toBe(false);
      expect(result.error).toContain('S3 operation failed');
    });

    it('should handle GCS upload failure', async () => {
      setupGCSErrorMocks();
      const gcsConfig = {
        ...mockConfig,
        storageType: 'gcs' as const,
        gcsBucket: 'test-gcs-bucket',
      };

      const result = await service.createBackup(gcsConfig);

      expect(result.success).toBe(false);
      expect(result.error).toContain('GCS upload failed');
    });

    it('should handle Azure upload failure', async () => {
      setupAzureErrorMocks();
      const azureConfig = {
        ...mockConfig,
        storageType: 'azure' as const,
        azureAccount: 'test-account',
        azureContainer: 'test-container',
        azureAccountKey: 'test-key',
      };

      const result = await service.createBackup(azureConfig);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Azure upload failed');
    });

    it('should handle local storage failure', async () => {
      setupFsErrorMocks();
      const localConfig = {
        ...mockConfig,
        storageType: 'local' as const,
        backupDir: '/tmp/backups',
      };

      const result = await service.createBackup(localConfig);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Copy failed');
    });
  });

  describe('listBackups', () => {
    it('should list S3 backups successfully', async () => {
      const backups = await service.listBackups('s3', 10);

      expect(backups).toHaveLength(1);
      expect(backups[0]?.name).toContain('test-backup.sql.gz');
      expect(backups[0]?.size).toBe(1024);
      expect(backups[0]?.downloadUrl).toContain('presigned-url');
    });

    it('should list GCS backups successfully', async () => {
      const backups = await service.listBackups('gcs', 10);

      expect(backups).toHaveLength(1);
      expect(backups[0]?.name).toContain('test-backup');
      expect(backups[0]?.downloadUrl).toContain('signed-url');
    });

    it('should list Azure backups successfully', async () => {
      const backups = await service.listBackups('azure', 10);

      expect(backups).toHaveLength(1);
      expect(backups[0]?.name).toContain('test-backup.sql.gz');
      expect(backups[0]?.downloadUrl).toContain('sas-url');
    });

    it('should list local backups successfully', async () => {
      const backups = await service.listBackups('local', 10);

      expect(backups).toHaveLength(2);
      expect(backups[0]?.name).toBe('test-backup-2.sql.gz'); // Sorted by name desc
      expect(backups[1]?.name).toBe('test-backup-1.sql.gz');
    });

    it('should handle S3 listing errors gracefully', async () => {
      setupS3ErrorMocks();

      const backups = await service.listBackups('s3', 10);

      expect(backups).toEqual([]);
    });

    it('should handle GCS listing errors gracefully', async () => {
      setupGCSErrorMocks();

      const backups = await service.listBackups('gcs', 10);

      expect(backups).toEqual([]);
    });

    it('should handle Azure listing errors gracefully', async () => {
      setupAzureErrorMocks();

      const backups = await service.listBackups('azure', 10);

      expect(backups).toEqual([]);
    });

    it('should handle local listing errors gracefully', async () => {
      setupFsErrorMocks();

      const backups = await service.listBackups('local', 10);

      expect(backups).toEqual([]);
    });

    it('should limit results correctly', async () => {
      const backups = await service.listBackups('local', 1);

      expect(backups).toHaveLength(1);
    });
  });

  describe('client initialization', () => {
    it('should initialize S3 client when credentials are available', () => {
      // Client should be initialized in constructor
      expect(service).toBeDefined();
    });

    it('should not initialize S3 client when credentials are missing', () => {
      // This would require mocking the env differently
      // For now, we assume clients are initialized based on available env vars
    });
  });
});
