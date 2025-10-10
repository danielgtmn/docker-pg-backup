import { BackupConfig, BackupResult, StorageType } from '../types/index.js';
export declare class BackupService {
    private s3Client;
    private gcsClient;
    private azureClient;
    constructor();
    private initializeClients;
    createBackup(config: BackupConfig): Promise<BackupResult>;
    private validateConfig;
    private extractDbInfo;
    private getDestinationInfo;
    private createDatabaseBackup;
    private getFileSize;
    private uploadBackup;
    private uploadToS3;
    private uploadToGCS;
    private uploadToAzure;
    private uploadToLocal;
    private verifyUpload;
    private verifyS3Upload;
    private verifyGCSUpload;
    private verifyAzureUpload;
    private verifyLocalUpload;
    listBackups(storageType: StorageType, limit?: number, prefix?: string): Promise<{
        name: string;
        size?: number;
        modified?: string;
        downloadUrl?: string;
    }[]>;
    private listLocalBackups;
    private listS3Backups;
    private listGCSBackups;
    private listAzureBackups;
}
