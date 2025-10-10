import { createEnv } from '@t3-oss/env-core';
import { z } from 'zod';

export const env = createEnv({
  server: {
    // API Configuration
    NODE_ENV: z
      .enum(['development', 'production', 'test'])
      .default('development'),
    PORT: z.coerce.number().int().positive().default(3000),
    HOST: z.string().default('0.0.0.0'),

    // API Authentication
    API_KEY: z.string().min(1, 'API_KEY is required'),

    // Storage Configuration
    STORAGE_TYPE: z.enum(['s3', 'gcs', 'azure', 'local']).default('s3'),

    // S3 Storage
    S3_BUCKET: z.string().optional(),
    S3_PREFIX: z.string().default('postgres-backups'),
    AWS_REGION: z.string().default('us-east-1'),
    AWS_ACCESS_KEY_ID: z.string().optional(),
    AWS_SECRET_ACCESS_KEY: z.string().optional(),
    S3_ENDPOINT: z.string().url().optional(),

    // GCS Storage
    GCS_BUCKET: z.string().optional(),
    GCS_PREFIX: z.string().default('postgres-backups'),
    GOOGLE_APPLICATION_CREDENTIALS: z.string().optional(),

    // Azure Storage
    AZURE_ACCOUNT: z.string().optional(),
    AZURE_CONTAINER: z.string().optional(),
    AZURE_PREFIX: z.string().default('postgres-backups'),
    AZURE_ACCOUNT_KEY: z.string().optional(),

    // Local Storage
    BACKUP_DIR: z.string().default('/backups'),

    // Backup Name
    BACKUP_NAME: z.string().optional(),
  },

  runtimeEnv: process.env,

  emptyStringAsUndefined: true,
});
