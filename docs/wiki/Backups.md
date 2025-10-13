# Storage Backends & Backup Configuration

The PostgreSQL Backup API supports multiple cloud storage backends for storing your database backups. This guide covers all supported storage options, configuration details, and best practices.

## 📦 Supported Storage Backends

| Backend                  | Status         | Setup Complexity | Cost          | Use Case               |
| ------------------------ | -------------- | ---------------- | ------------- | ---------------------- |
| **AWS S3**               | ✅ Production  | Medium           | Pay-as-you-go | Most popular, reliable |
| **Google Cloud Storage** | ✅ Production  | Medium           | Pay-as-you-go | GCP ecosystem          |
| **Azure Blob Storage**   | ✅ Production  | Medium           | Pay-as-you-go | Azure ecosystem        |
| **MinIO**                | ✅ Production  | Medium           | Self-hosted   | Private cloud          |
| **DigitalOcean Spaces**  | ✅ Production  | Easy             | Predictable   | Simple S3-compatible   |
| **Local Filesystem**     | ⚠️ Development | Easy             | Free          | Testing only           |

## 🏗️ Backup Process Overview

```mermaid
sequenceDiagram
    participant Client
    participant API
    participant PostgreSQL
    participant Storage

    Client->>API: POST /api/backup
    API->>API: Authenticate request
    API->>PostgreSQL: Connect & run pg_dump
    PostgreSQL-->>API: SQL dump stream
    API->>API: Compress (gzip)
    API->>Storage: Upload backup file
    Storage-->>API: Confirm upload
    API-->>Client: Success response
```

### Backup File Details

- **Format**: PostgreSQL SQL dump compressed with gzip
- **Naming**: `YYYYMMDD_HHMMSS_backup.sql.gz` (customizable)
- **Compression**: Automatic gzip compression
- **Verification**: File existence checked after upload

## ☁️ AWS S3 Configuration

### Basic Setup

```bash
# Required environment variables
S3_BUCKET=my-postgres-backups
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=secret...

# Optional
S3_PREFIX=backups/database  # Folder path within bucket
```

### IAM Policy (Least Privilege)

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:HeadObject",
        "s3:ListBucket"
      ],
      "Resource": [
        "arn:aws:s3:::my-postgres-backups",
        "arn:aws:s3:::my-postgres-backups/*"
      ]
    }
  ]
}
```

### S3-Compatible Services

#### MinIO

```bash
S3_ENDPOINT=https://minio.example.com:9000
S3_BUCKET=my-bucket
AWS_ACCESS_KEY_ID=minio-user
AWS_SECRET_ACCESS_KEY=minio-password
AWS_REGION=us-east-1
```

#### DigitalOcean Spaces

```bash
S3_ENDPOINT=https://nyc3.digitaloceanspaces.com
S3_BUCKET=my-spaces-bucket
AWS_REGION=nyc3
AWS_ACCESS_KEY_ID=spaces-key
AWS_SECRET_ACCESS_KEY=spaces-secret
```

#### Other S3-Compatible

- **Linode Object Storage**: `S3_ENDPOINT=https://us-east-1.linodeobjects.com`
- **Wasabi**: `S3_ENDPOINT=https://s3.wasabisys.com`
- **Backblaze B2**: `S3_ENDPOINT=https://s3.us-west-002.backblazeb2.com`

## ☁️ Google Cloud Storage (GCS)

### Service Account Setup

1. Create a GCP project
2. Enable Cloud Storage API
3. Create a service account with `Storage Object Admin` role
4. Download JSON key file

### Configuration

```bash
# Required
GCS_BUCKET=my-postgres-backups

# Optional - defaults to GOOGLE_APPLICATION_CREDENTIALS env var
GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json
```

### Mounting Credentials in Docker

```yaml
# docker-compose.yml
services:
  postgres-backup-api:
    image: postgres-backup-api
    volumes:
      - ./service-account.json:/app/service-account.json:ro
    environment:
      - GCS_BUCKET=my-postgres-backups
      - GOOGLE_APPLICATION_CREDENTIALS=/app/service-account.json
```

## ☁️ Azure Blob Storage

### Storage Account Setup

1. Create Azure Storage Account
2. Get account name and access key
3. Create a container for backups

### Configuration

```bash
# Required
AZURE_ACCOUNT=my-storage-account
AZURE_ACCOUNT_KEY=account-key-here
AZURE_CONTAINER=postgres-backups

# Optional
AZURE_PREFIX=backups/database  # Virtual folder path
```

### Azure CLI Setup (Alternative)

```bash
# Login and get credentials
az login
az storage account keys list --account-name my-storage-account
```

## 🖥️ Local Filesystem (Development Only)

### Configuration

```bash
BACKUP_DIR=/app/backups
```

### Docker Volume Mount

```yaml
# docker-compose.yml
services:
  postgres-backup-api:
    volumes:
      - ./backups:/app/backups
    environment:
      - BACKUP_DIR=/app/backups
```

> ⚠️ **Warning**: Local storage is only suitable for development and testing. Use cloud storage for production backups.

## 🔧 Advanced Configuration

### Custom Backup Naming

```json
// API request with custom name
{
  "databaseUrl": "postgresql://...",
  "backupName": "production-daily-2024-12-01.sql.gz"
}
```

### Environment Variable Reference

| Variable                         | Backend       | Required | Description                  |
| -------------------------------- | ------------- | -------- | ---------------------------- |
| `S3_BUCKET`                      | AWS S3        | ✅       | S3 bucket name               |
| `S3_PREFIX`                      | AWS S3        | ❌       | Folder prefix in bucket      |
| `AWS_REGION`                     | AWS S3        | ✅       | AWS region                   |
| `AWS_ACCESS_KEY_ID`              | AWS S3        | ✅       | AWS access key               |
| `AWS_SECRET_ACCESS_KEY`          | AWS S3        | ✅       | AWS secret key               |
| `S3_ENDPOINT`                    | S3-compatible | ❌       | Custom S3 endpoint           |
| `GCS_BUCKET`                     | GCS           | ✅       | GCS bucket name              |
| `GOOGLE_APPLICATION_CREDENTIALS` | GCS           | ❌       | Path to service account JSON |
| `AZURE_ACCOUNT`                  | Azure         | ✅       | Storage account name         |
| `AZURE_ACCOUNT_KEY`              | Azure         | ✅       | Storage account key          |
| `AZURE_CONTAINER`                | Azure         | ✅       | Blob container name          |
| `AZURE_PREFIX`                   | Azure         | ❌       | Blob prefix/folder           |
| `BACKUP_DIR`                     | Local         | ✅       | Local backup directory       |

## 🧪 Testing Storage Configuration

### 1. Health Check

```bash
curl http://localhost:3000/api/health
```

### 2. Configuration Check

```bash
curl http://localhost:3000/api/config
```

### 3. Test Backup

```bash
curl -X POST http://localhost:3000/api/backup \
  -H "Authorization: Bearer your-api-key" \
  -H "Content-Type: application/json" \
  -d '{"databaseUrl": "postgresql://user:pass@host:5432/testdb"}'
```

## 📊 Backup Verification & Monitoring

### Automatic Verification

- **Upload Confirmation**: API checks file existence after upload
- **Size Validation**: Compares uploaded file size with local file
- **Error Handling**: Fails fast on upload errors

### Manual Verification

#### S3/AWS CLI

```bash
# List backups
aws s3 ls s3://my-bucket/backups/ --recursive

# Download and verify
aws s3 cp s3://my-bucket/backups/20241201_120000_backup.sql.gz .
gunzip 20241201_120000_backup.sql.gz
head -20 20241201_120000_backup.sql  # Check PostgreSQL dump header
```

#### GCS/gsutil

```bash
# List backups
gsutil ls gs://my-bucket/backups/

# Download and verify
gsutil cp gs://my-bucket/backups/20241201_120000_backup.sql.gz .
gunzip 20241201_120000_backup.sql.gz
```

#### Azure/azcopy

```bash
# List blobs
azcopy list "https://myaccount.blob.core.windows.net/mycontainer"

# Download and verify
azcopy copy "https://myaccount.blob.core.windows.net/mycontainer/backup.sql.gz" .
```

## 💰 Cost Optimization

### S3 Storage Classes

```bash
# Use cheaper storage classes for older backups
aws s3 cp s3://bucket/old-backup.sql.gz s3://bucket/old-backup.sql.gz \
  --storage-class STANDARD_IA
```

### Lifecycle Policies

- Configure automatic deletion of old backups
- Move backups to cheaper storage classes over time
- Set up cross-region replication for disaster recovery

### Azure Storage Tiers

- **Hot**: Frequently accessed backups
- **Cool**: Monthly backups (cheaper)
- **Archive**: Long-term retention (cheapest)

## 🔒 Security Best Practices

### Access Control

- Use IAM roles/service accounts with minimal permissions
- Rotate access keys regularly
- Enable MFA for cloud console access

### Encryption

- All backups are compressed (gzip)
- Cloud providers offer server-side encryption at rest
- Consider client-side encryption for sensitive data

### Network Security

- Use VPC endpoints/private networking
- Enable HTTPS-only access
- Configure firewall rules appropriately

## 🚨 Backup Reliability

### Retry Logic

- Automatic retries on transient failures
- Exponential backoff for repeated failures
- Circuit breaker pattern for storage outages

### Monitoring & Alerting

- Monitor backup success/failure rates
- Set up alerts for failed backups
- Track backup sizes and durations

### Disaster Recovery

- Store backups in multiple regions
- Test backup restoration regularly
- Document recovery procedures

## 📚 Troubleshooting Storage Issues

### Common Problems

#### S3: Access Denied

```json
{ "error": "Access denied to bucket" }
```

**Solutions:**

- Check IAM permissions
- Verify bucket exists and is in correct region
- Ensure credentials are correct

#### GCS: Authentication Failed

```json
{ "error": "Authentication failed" }
```

**Solutions:**

- Verify service account JSON is valid
- Check service account has correct permissions
- Ensure GOOGLE_APPLICATION_CREDENTIALS path is correct

#### Azure: Container Not Found

```json
{ "error": "Container does not exist" }
```

**Solutions:**

- Create the container first
- Check container name spelling
- Verify storage account credentials

## 📋 Related Documentation

- [[Setup]] - Basic storage configuration
- [[API]] - Backup API endpoints
- [[Security Best Practices]] - Production security guidelines
- [[Troubleshooting]] - Common storage issues
- [[Monitoring]] - Backup monitoring and alerting
