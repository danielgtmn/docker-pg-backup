export type StorageType = 's3' | 'gcs' | 'azure' | 'local';

export interface BackupConfig {
  databaseUrl: string;
  storageType: StorageType;
  backupName?: string;

  // S3 Configuration
  s3Bucket?: string;
  s3Prefix?: string;
  awsRegion?: string;
  awsAccessKeyId?: string;
  awsSecretAccessKey?: string;

  // GCS Configuration
  gcsBucket?: string;
  gcsPrefix?: string;
  googleApplicationCredentials?: string;

  // Azure Configuration
  azureAccount?: string;
  azureContainer?: string;
  azurePrefix?: string;
  azureAccountKey?: string;

  // Local Configuration
  backupDir?: string;
}

export interface BackupResult {
  success: boolean;
  backupPath?: string;
  fileSize?: number;
  duration?: number;
  error?: string;
  timestamp: string;
}

export interface BackupStatus {
  id: string;
  status: 'running' | 'completed' | 'failed';
  progress?: number;
  result?: BackupResult;
  createdAt: string;
  updatedAt: string;
}
