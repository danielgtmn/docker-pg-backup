import { execa } from 'execa';
import { S3Client, PutObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';
import { Storage } from '@google-cloud/storage';
import { BlobServiceClient } from '@azure/storage-blob';
import * as fsPromises from 'fs/promises';
import * as path from 'path';
export class BackupService {
    s3Client = null;
    gcsClient = null;
    azureClient = null;
    constructor() {
        this.initializeClients();
    }
    initializeClients() {
        if (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY) {
            const s3Config = {
                region: process.env.AWS_REGION || 'us-east-1',
                credentials: {
                    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
                    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
                },
            };
            if (process.env.S3_ENDPOINT) {
                s3Config.endpoint = process.env.S3_ENDPOINT;
                s3Config.forcePathStyle = true;
            }
            this.s3Client = new S3Client(s3Config);
        }
        if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
            this.gcsClient = new Storage({
                keyFilename: process.env.GOOGLE_APPLICATION_CREDENTIALS,
            });
        }
        if (process.env.AZURE_ACCOUNT && process.env.AZURE_ACCOUNT_KEY) {
            this.azureClient = BlobServiceClient.fromConnectionString(`DefaultEndpointsProtocol=https;AccountName=${process.env.AZURE_ACCOUNT};AccountKey=${process.env.AZURE_ACCOUNT_KEY};EndpointSuffix=core.windows.net`);
        }
    }
    async createBackup(config) {
        const startTime = Date.now();
        const timestamp = new Date().toISOString();
        try {
            this.validateConfig(config);
            const backupName = config.backupName || `${timestamp.replace(/[:.]/g, '-')}_backup.sql.gz`;
            const tempFile = `/tmp/pg_backup_${Date.now()}.sql`;
            console.log(`[INFO] Starting PostgreSQL backup...`);
            console.log(`[INFO] Database: ${this.extractDbInfo(config.databaseUrl)}`);
            console.log(`[INFO] Storage type: ${config.storageType}`);
            console.log(`[INFO] Destination: ${this.getDestinationInfo(config, backupName)}`);
            await this.createDatabaseBackup(config.databaseUrl, tempFile);
            const fileSize = await this.getFileSize(tempFile);
            const uploadPath = await this.uploadBackup(config, tempFile, backupName);
            await this.verifyUpload(config, uploadPath);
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
        }
        catch (error) {
            const duration = Date.now() - startTime;
            const errorMessage = error instanceof Error ? error.message : 'Unknown error';
            console.error(`[ERROR] Backup failed after ${duration}ms: ${errorMessage}`);
            return {
                success: false,
                error: errorMessage,
                duration,
                timestamp,
            };
        }
    }
    validateConfig(config) {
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
    extractDbInfo(databaseUrl) {
        try {
            const url = new URL(databaseUrl);
            return `${url.hostname}:${url.port || 5432}${url.pathname}`;
        }
        catch {
            return databaseUrl;
        }
    }
    getDestinationInfo(config, backupName) {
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
    async createDatabaseBackup(databaseUrl, outputPath) {
        const fs = await import('fs');
        const pgDump = execa('pg_dump', [databaseUrl]);
        const gzip = execa('gzip', [], {
            stdout: fs.createWriteStream(outputPath),
        });
        pgDump.stdout?.pipe(gzip.stdin);
        await Promise.all([
            pgDump,
            gzip,
        ]);
    }
    async getFileSize(filePath) {
        const stats = await fsPromises.stat(filePath);
        return stats.size;
    }
    async uploadBackup(config, tempFile, backupName) {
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
    async uploadToS3(config, tempFile, backupName) {
        if (!this.s3Client || !config.s3Bucket) {
            throw new Error('S3 client not initialized or bucket not specified');
        }
        const fileContent = await fsPromises.readFile(tempFile);
        const key = `${config.s3Prefix || 'postgres-backups'}/${backupName}`;
        await this.s3Client.send(new PutObjectCommand({
            Bucket: config.s3Bucket,
            Key: key,
            Body: fileContent,
        }));
        return `s3://${config.s3Bucket}/${key}`;
    }
    async uploadToGCS(config, tempFile, backupName) {
        if (!this.gcsClient || !config.gcsBucket) {
            throw new Error('GCS client not initialized or bucket not specified');
        }
        const bucket = this.gcsClient.bucket(config.gcsBucket);
        const file = bucket.file(`${config.gcsPrefix || 'postgres-backups'}/${backupName}`);
        await file.save(await fsPromises.readFile(tempFile));
        return `gs://${config.gcsBucket}/${config.gcsPrefix || 'postgres-backups'}/${backupName}`;
    }
    async uploadToAzure(config, tempFile, backupName) {
        if (!this.azureClient || !config.azureAccount || !config.azureContainer) {
            throw new Error('Azure client not initialized or account/container not specified');
        }
        const containerClient = this.azureClient.getContainerClient(config.azureContainer);
        const blockBlobClient = containerClient.getBlockBlobClient(`${config.azurePrefix || 'postgres-backups'}/${backupName}`);
        await blockBlobClient.uploadFile(tempFile);
        return `https://${config.azureAccount}.blob.core.windows.net/${config.azureContainer}/${config.azurePrefix || 'postgres-backups'}/${backupName}`;
    }
    async uploadToLocal(config, tempFile, backupName) {
        if (!config.backupDir) {
            throw new Error('Backup directory not specified');
        }
        await fsPromises.mkdir(config.backupDir, { recursive: true });
        const destinationPath = path.join(config.backupDir, backupName);
        await fsPromises.copyFile(tempFile, destinationPath);
        return destinationPath;
    }
    async verifyUpload(config, uploadPath) {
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
    async verifyS3Upload(config, uploadPath) {
        if (!this.s3Client || !config.s3Bucket)
            return;
        const url = new URL(uploadPath);
        const key = url.pathname.substring(1);
        await this.s3Client.send(new HeadObjectCommand({
            Bucket: config.s3Bucket,
            Key: key,
        }));
    }
    async verifyGCSUpload(config, uploadPath) {
        if (!this.gcsClient || !config.gcsBucket)
            return;
        const bucket = this.gcsClient.bucket(config.gcsBucket);
        const url = new URL(uploadPath);
        const filePath = url.pathname.substring(1);
        const file = bucket.file(filePath);
        const [exists] = await file.exists();
        if (!exists) {
            throw new Error('Backup verification failed - file not found in GCS');
        }
    }
    async verifyAzureUpload(config, uploadPath) {
        if (!this.azureClient || !config.azureAccount || !config.azureContainer)
            return;
        const containerClient = this.azureClient.getContainerClient(config.azureContainer);
        const url = new URL(uploadPath);
        const blobPath = url.pathname.split('/').slice(3).join('/');
        const blobClient = containerClient.getBlobClient(blobPath);
        const exists = await blobClient.exists();
        if (!exists) {
            throw new Error('Backup verification failed - blob not found in Azure');
        }
    }
    async verifyLocalUpload(uploadPath) {
        const exists = await fsPromises.access(uploadPath).then(() => true).catch(() => false);
        if (!exists) {
            throw new Error('Backup verification failed - file not found locally');
        }
    }
}
