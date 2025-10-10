import type { S3ClientConfig, _Object } from '@aws-sdk/client-s3';
import {
  GetObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  BlobClient,
  BlobSASPermissions,
  BlobServiceClient,
} from '@azure/storage-blob';
import { Storage } from '@google-cloud/storage';
import { execa } from 'execa';
import * as fsPromises from 'fs/promises';
import * as path from 'path';
import { env } from '../env.js';
import { BackupConfig, BackupResult, StorageType } from '../types/index.js';

export class BackupService {
  private s3Client: S3Client | null = null;
  private gcsClient: Storage | null = null;
  private azureClient: BlobServiceClient | null = null;

  constructor() {
    // Initialize clients based on available credentials
    this.initializeClients();
  }

  private initializeClients() {
    // S3 Client
    if (env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY) {
      const s3Config: S3ClientConfig = {
        region: env.AWS_REGION,
        credentials: {
          accessKeyId: env.AWS_ACCESS_KEY_ID,
          secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
        },
      };

      // Support for custom S3-compatible endpoints (MinIO, DigitalOcean Spaces, etc.)
      if (env.S3_ENDPOINT) {
        console.log(`[INFO] Using custom S3 endpoint: ${env.S3_ENDPOINT}`);
        s3Config.endpoint = env.S3_ENDPOINT;
        s3Config.forcePathStyle = true; // Required for most S3-compatible services
      } else {
        console.log('[INFO] Using default AWS S3 endpoint');
      }

      this.s3Client = new S3Client(s3Config);
    }

    // GCS Client
    if (env.GOOGLE_APPLICATION_CREDENTIALS) {
      this.gcsClient = new Storage({
        keyFilename: env.GOOGLE_APPLICATION_CREDENTIALS,
      });
    }

    // Azure Client
    if (env.AZURE_ACCOUNT && env.AZURE_ACCOUNT_KEY) {
      this.azureClient = BlobServiceClient.fromConnectionString(
        `DefaultEndpointsProtocol=https;AccountName=${env.AZURE_ACCOUNT};AccountKey=${env.AZURE_ACCOUNT_KEY};EndpointSuffix=core.windows.net`
      );
    }
  }

  async createBackup(config: BackupConfig): Promise<BackupResult> {
    const startTime = Date.now();
    const timestamp = new Date().toISOString();

    try {
      // Validate configuration
      this.validateConfig(config);

      // Generate backup filename
      const backupName =
        config.backupName || `${timestamp.replace(/[:.]/g, '-')}_backup.sql.gz`;
      const tempFile = `/tmp/pg_backup_${Date.now()}.sql`;

      console.log(`[INFO] Starting PostgreSQL backup...`);
      console.log(`[INFO] Database: ${this.extractDbInfo(config.databaseUrl)}`);
      console.log(`[INFO] Storage type: ${config.storageType}`);
      console.log(
        `[INFO] Destination: ${this.getDestinationInfo(config, backupName)}`
      );

      // Create the backup using pg_dump
      await this.createDatabaseBackup(config.databaseUrl, tempFile);

      const fileSize = await this.getFileSize(tempFile);

      // Upload to configured storage
      const uploadPath = await this.uploadBackup(config, tempFile, backupName);

      // Verify upload
      await this.verifyUpload(config, uploadPath);

      // Cleanup
      await fsPromises.unlink(tempFile);

      const duration = Date.now() - startTime;

      console.log(`[INFO] Backup completed successfully in ${duration}ms`);

      return {
        success: true,
        backupPath: uploadPath,
        fileSize,
        duration,
        timestamp,
      };
    } catch (error) {
      const duration = Date.now() - startTime;
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error';

      console.error(
        `[ERROR] Backup failed after ${duration}ms: ${errorMessage}`
      );

      return {
        success: false,
        error: errorMessage,
        duration,
        timestamp,
      };
    }
  }

  private validateConfig(config: BackupConfig): void {
    if (!config.databaseUrl) {
      throw new Error('DATABASE_URL is required');
    }

    switch (config.storageType) {
      case 's3':
        if (!config.s3Bucket) {
          throw new Error('S3_BUCKET is required for S3 storage');
        }
        break;
      case 'gcs':
        if (!config.gcsBucket) {
          throw new Error('GCS_BUCKET is required for Google Cloud Storage');
        }
        break;
      case 'azure':
        if (!config.azureContainer) {
          throw new Error('AZURE_CONTAINER is required for Azure Blob Storage');
        }
        break;
      case 'local':
        if (!config.backupDir) {
          throw new Error('BACKUP_DIR is required for local storage');
        }
        break;
    }
  }

  private extractDbInfo(databaseUrl: string): string {
    try {
      const url = new URL(databaseUrl);
      return `${url.hostname}:${url.port || 5432}${url.pathname}`;
    } catch {
      return databaseUrl;
    }
  }

  private getDestinationInfo(config: BackupConfig, backupName: string): string {
    switch (config.storageType) {
      case 's3':
        return `s3://${config.s3Bucket}/${config.s3Prefix || 'postgres-backups'}/${backupName}`;
      case 'gcs':
        return `gs://${config.gcsBucket}/${config.gcsPrefix || 'postgres-backups'}/${backupName}`;
      case 'azure':
        return `https://${config.azureAccount}.blob.core.windows.net/${config.azureContainer}/${config.azurePrefix || 'postgres-backups'}/${backupName}`;
      case 'local':
        return `${config.backupDir}/${backupName}`;
      default:
        return 'unknown';
    }
  }

  private async createDatabaseBackup(
    databaseUrl: string,
    outputPath: string
  ): Promise<void> {
    // Use pg_dump with built-in compression
    // pg_dump can compress directly with -Z option (0-9, 9 being maximum compression)
    // Use --format=custom for better compatibility across versions
    const result = await execa('pg_dump', [
      databaseUrl,
      '--format=custom',
      '-Z',
      '6',
      '--no-password',
      '--clean',
      '--if-exists',
    ]);

    // Write the compressed output to file
    await fsPromises.writeFile(outputPath, result.stdout);
  }

  private async getFileSize(filePath: string): Promise<number> {
    const stats = await fsPromises.stat(filePath);
    return stats.size;
  }

  private async uploadBackup(
    config: BackupConfig,
    tempFile: string,
    backupName: string
  ): Promise<string> {
    switch (config.storageType) {
      case 's3':
        return await this.uploadToS3(config, tempFile, backupName);
      case 'gcs':
        return await this.uploadToGCS(config, tempFile, backupName);
      case 'azure':
        return await this.uploadToAzure(config, tempFile, backupName);
      case 'local':
        return await this.uploadToLocal(config, tempFile, backupName);
      default:
        throw new Error(`Unsupported storage type: ${config.storageType}`);
    }
  }

  private async uploadToS3(
    config: BackupConfig,
    tempFile: string,
    backupName: string
  ): Promise<string> {
    if (!this.s3Client || !config.s3Bucket) {
      throw new Error('S3 client not initialized or bucket not specified');
    }

    const fileContent = await fsPromises.readFile(tempFile);
    const key = `${config.s3Prefix || 'postgres-backups'}/${backupName}`;

    await this.s3Client.send(
      new PutObjectCommand({
        Bucket: config.s3Bucket,
        Key: key,
        Body: fileContent,
      })
    );

    return `s3://${config.s3Bucket}/${key}`;
  }

  private async uploadToGCS(
    config: BackupConfig,
    tempFile: string,
    backupName: string
  ): Promise<string> {
    if (!this.gcsClient || !config.gcsBucket) {
      throw new Error('GCS client not initialized or bucket not specified');
    }

    const bucket = this.gcsClient.bucket(config.gcsBucket);
    const file = bucket.file(
      `${config.gcsPrefix || 'postgres-backups'}/${backupName}`
    );

    await file.save(await fsPromises.readFile(tempFile));

    return `gs://${config.gcsBucket}/${config.gcsPrefix || 'postgres-backups'}/${backupName}`;
  }

  private async uploadToAzure(
    config: BackupConfig,
    tempFile: string,
    backupName: string
  ): Promise<string> {
    if (!this.azureClient || !config.azureAccount || !config.azureContainer) {
      throw new Error(
        'Azure client not initialized or account/container not specified'
      );
    }

    const containerClient = this.azureClient.getContainerClient(
      config.azureContainer
    );
    const blockBlobClient = containerClient.getBlockBlobClient(
      `${config.azurePrefix || 'postgres-backups'}/${backupName}`
    );

    await blockBlobClient.uploadFile(tempFile);

    return `https://${config.azureAccount}.blob.core.windows.net/${config.azureContainer}/${config.azurePrefix || 'postgres-backups'}/${backupName}`;
  }

  private async uploadToLocal(
    config: BackupConfig,
    tempFile: string,
    backupName: string
  ): Promise<string> {
    if (!config.backupDir) {
      throw new Error('Backup directory not specified');
    }

    // Ensure directory exists
    await fsPromises.mkdir(config.backupDir, { recursive: true });

    const destinationPath = path.join(config.backupDir, backupName);
    await fsPromises.copyFile(tempFile, destinationPath);

    return destinationPath;
  }

  private async verifyUpload(
    config: BackupConfig,
    uploadPath: string
  ): Promise<void> {
    switch (config.storageType) {
      case 's3':
        await this.verifyS3Upload(config, uploadPath);
        break;
      case 'gcs':
        await this.verifyGCSUpload(config, uploadPath);
        break;
      case 'azure':
        await this.verifyAzureUpload(config, uploadPath);
        break;
      case 'local':
        await this.verifyLocalUpload(uploadPath);
        break;
    }
  }

  private async verifyS3Upload(
    config: BackupConfig,
    uploadPath: string
  ): Promise<void> {
    if (!this.s3Client || !config.s3Bucket) return;

    const url = new URL(uploadPath);
    const key = url.pathname.substring(1); // Remove leading slash

    await this.s3Client.send(
      new HeadObjectCommand({
        Bucket: config.s3Bucket,
        Key: key,
      })
    );
  }

  private async verifyGCSUpload(
    config: BackupConfig,
    uploadPath: string
  ): Promise<void> {
    if (!this.gcsClient || !config.gcsBucket) return;

    const bucket = this.gcsClient.bucket(config.gcsBucket);
    const url = new URL(uploadPath);
    const filePath = url.pathname.substring(1);

    const file = bucket.file(filePath);
    const [exists] = await file.exists();

    if (!exists) {
      throw new Error('Backup verification failed - file not found in GCS');
    }
  }

  private async verifyAzureUpload(
    config: BackupConfig,
    uploadPath: string
  ): Promise<void> {
    if (!this.azureClient || !config.azureAccount || !config.azureContainer)
      return;

    const containerClient = this.azureClient.getContainerClient(
      config.azureContainer
    );
    const url = new URL(uploadPath);
    const blobPath = url.pathname.split('/').slice(3).join('/'); // Extract blob path

    const blobClient = containerClient.getBlobClient(blobPath);
    const exists = await blobClient.exists();

    if (!exists) {
      throw new Error('Backup verification failed - blob not found in Azure');
    }
  }

  private async verifyLocalUpload(uploadPath: string): Promise<void> {
    const exists = await fsPromises
      .access(uploadPath)
      .then(() => true)
      .catch(() => false);

    if (!exists) {
      throw new Error('Backup verification failed - file not found locally');
    }
  }

  async listBackups(
    storageType: StorageType,
    limit: number = 10,
    prefix?: string
  ): Promise<
    { name: string; size?: number; modified?: string; downloadUrl?: string }[]
  > {
    switch (storageType) {
      case 'local':
        return await this.listLocalBackups(limit);
      case 's3':
        return await this.listS3Backups(limit, prefix);
      case 'gcs':
        return await this.listGCSBackups(limit, prefix);
      case 'azure':
        return await this.listAzureBackups(limit, prefix);
      default:
        throw new Error(`Unsupported storage type for listing: ${storageType}`);
    }
  }

  private async listLocalBackups(
    limit: number
  ): Promise<
    { name: string; size?: number; modified?: string; downloadUrl?: string }[]
  > {
    const backupDir = env.BACKUP_DIR;

    try {
      const files = await fsPromises.readdir(backupDir);

      const backupFiles = await Promise.all(
        files
          .filter(file => file.endsWith('.sql.gz') || file.endsWith('.sql'))
          .sort((a, b) => b.localeCompare(a)) // Sort by name (newest first)
          .slice(0, limit)
          .map(async file => {
            const filePath = path.join(backupDir, file);
            const stats = await fsPromises.stat(filePath);

            return {
              name: file,
              size: stats.size,
              modified: stats.mtime.toISOString(),
              downloadUrl: `/backups/${file}`, // Relative URL for local files
            };
          })
      );

      return backupFiles;
    } catch (error) {
      console.error('Error listing local backups:', error);
      return [];
    }
  }

  private async listS3Backups(
    limit: number,
    prefix?: string
  ): Promise<
    { name: string; size?: number; modified?: string; downloadUrl?: string }[]
  > {
    if (!this.s3Client) {
      throw new Error('S3 client not initialized');
    }

    const bucket = env.S3_BUCKET;
    if (!bucket) {
      throw new Error('S3_BUCKET environment variable not configured');
    }

    const s3Prefix = prefix || env.S3_PREFIX;

    try {
      const command = new ListObjectsV2Command({
        Bucket: bucket,
        Prefix: s3Prefix,
        MaxKeys: limit,
      });

      const response = await this.s3Client.send(command);

      if (!response.Contents) {
        return [];
      }

      // Filter and sort backups (newest first)
      const filteredObjects = response
        .Contents!.filter(
          (obj: _Object) =>
            obj.Key && (obj.Key.endsWith('.sql.gz') || obj.Key.endsWith('.sql'))
        )
        .sort((a: _Object, b: _Object) => {
          const aTime = a.LastModified?.getTime() || 0;
          const bTime = b.LastModified?.getTime() || 0;
          return bTime - aTime; // Newest first
        })
        .slice(0, limit);

      // Generate presigned URLs for each backup
      const backups = await Promise.all(
        filteredObjects.map(async (obj: _Object) => {
          const key = obj.Key!;
          let downloadUrl: string | undefined;

          try {
            // Generate presigned URL valid for 1 hour
            const command = new GetObjectCommand({
              Bucket: bucket,
              Key: key,
            });
            downloadUrl = await getSignedUrl(this.s3Client!, command, {
              expiresIn: 3600,
            });
          } catch (error) {
            console.warn(`Failed to generate presigned URL for ${key}:`, error);
          }

          return {
            name: key.split('/').pop() || key, // Get filename from key
            size: obj.Size,
            modified: obj.LastModified?.toISOString(),
            downloadUrl,
          };
        })
      );

      return backups;
    } catch (error) {
      console.error('Error listing S3 backups:', error);
      return [];
    }
  }

  private async listGCSBackups(
    limit: number,
    prefix?: string
  ): Promise<
    { name: string; size?: number; modified?: string; downloadUrl?: string }[]
  > {
    if (!this.gcsClient) {
      throw new Error('GCS client not initialized');
    }

    const bucket = env.GCS_BUCKET;
    if (!bucket) {
      throw new Error('GCS_BUCKET environment variable not configured');
    }

    const gcsPrefix = prefix || env.GCS_PREFIX;

    try {
      const [files] = await this.gcsClient.bucket(bucket).getFiles({
        prefix: gcsPrefix,
        maxResults: limit,
      });

      const filteredFiles = files
        .filter(
          file => file.name.endsWith('.sql.gz') || file.name.endsWith('.sql')
        )
        .sort((a, b) => {
          const aTime = a.metadata.updated
            ? new Date(a.metadata.updated).getTime()
            : 0;
          const bTime = b.metadata.updated
            ? new Date(b.metadata.updated).getTime()
            : 0;
          return bTime - aTime; // Newest first
        })
        .slice(0, limit);

      // Generate signed URLs for each backup
      const backups = await Promise.all(
        filteredFiles.map(async file => {
          let downloadUrl: string | undefined;

          try {
            // Generate signed URL valid for 1 hour
            const [url] = await file.getSignedUrl({
              version: 'v4',
              action: 'read',
              expires: Date.now() + 60 * 60 * 1000, // 1 hour
            });
            downloadUrl = url;
          } catch (error) {
            console.warn(
              `Failed to generate signed URL for GCS file ${file.name}:`,
              error
            );
          }

          return {
            name: file.name.split('/').pop() || file.name,
            size: file.metadata.size
              ? parseInt(String(file.metadata.size))
              : undefined,
            modified: file.metadata.updated,
            downloadUrl,
          };
        })
      );

      return backups;
    } catch (error) {
      console.error('Error listing GCS backups:', error);
      return [];
    }
  }

  private async listAzureBackups(
    limit: number,
    prefix?: string
  ): Promise<
    { name: string; size?: number; modified?: string; downloadUrl?: string }[]
  > {
    if (!this.azureClient) {
      throw new Error('Azure client not initialized');
    }

    const container = env.AZURE_CONTAINER;
    const account = env.AZURE_ACCOUNT;
    if (!container || !account) {
      throw new Error(
        'AZURE_CONTAINER or AZURE_ACCOUNT environment variables not configured'
      );
    }

    const azurePrefix = prefix || env.AZURE_PREFIX;

    try {
      const containerClient = this.azureClient.getContainerClient(container);
      const blobs = containerClient.listBlobsFlat({
        prefix: azurePrefix,
        includeMetadata: true,
      });

      const backupBlobs: {
        name: string;
        size?: number;
        modified?: string;
        blobClient?: BlobClient;
      }[] = [];

      for await (const blob of blobs) {
        if (backupBlobs.length >= limit) break;

        if (blob.name.endsWith('.sql.gz') || blob.name.endsWith('.sql')) {
          const blobClient = containerClient.getBlobClient(blob.name);
          backupBlobs.push({
            name: blob.name.split('/').pop() || blob.name,
            size: blob.properties.contentLength,
            modified: blob.properties.lastModified?.toISOString(),
            blobClient,
          });
        }
      }

      // Generate SAS URLs for each backup
      const backups = await Promise.all(
        backupBlobs.map(async blob => {
          let downloadUrl: string | undefined;

          try {
            // Generate SAS token valid for 1 hour
            const sasToken = await blob.blobClient!.generateSasUrl({
              expiresOn: new Date(Date.now() + 60 * 60 * 1000), // 1 hour
              permissions: BlobSASPermissions.parse('r'), // read permission
            });
            downloadUrl = sasToken;
          } catch (error) {
            console.warn(
              `Failed to generate SAS URL for Azure blob ${blob.name}:`,
              error
            );
          }

          const { ...backupData } = blob;
          return {
            ...backupData,
            downloadUrl,
          };
        })
      );

      // Sort by last modified (newest first)
      return backups.sort((a, b) => {
        const aTime = a.modified ? new Date(a.modified).getTime() : 0;
        const bTime = b.modified ? new Date(b.modified).getTime() : 0;
        return bTime - aTime;
      });
    } catch (error) {
      console.error('Error listing Azure backups:', error);
      return [];
    }
  }
}
