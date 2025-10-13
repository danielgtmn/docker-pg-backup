# Configuration Guide

This guide provides a comprehensive reference for all configuration options available in the PostgreSQL Backup API.

## 📋 Environment Variables Reference

### Core Configuration

| Variable   | Required | Default      | Description                                    |
| ---------- | -------- | ------------ | ---------------------------------------------- |
| `NODE_ENV` | ❌       | `production` | Environment mode (`development`, `production`) |
| `PORT`     | ❌       | `3000`       | Server port number                             |
| `HOST`     | ❌       | `0.0.0.0`    | Server bind address                            |
| `API_KEY`  | ✅       | -            | API authentication key                         |

### Storage Backend Configuration

#### AWS S3 & S3-Compatible

| Variable                | Required | Description                                             |
| ----------------------- | -------- | ------------------------------------------------------- |
| `S3_BUCKET`             | ✅       | S3 bucket name                                          |
| `S3_PREFIX`             | ❌       | Folder prefix within bucket (e.g., `backups/database/`) |
| `AWS_REGION`            | ✅       | AWS region (e.g., `us-east-1`)                          |
| `AWS_ACCESS_KEY_ID`     | ✅       | AWS access key ID                                       |
| `AWS_SECRET_ACCESS_KEY` | ✅       | AWS secret access key                                   |
| `S3_ENDPOINT`           | ❌       | Custom S3 endpoint URL                                  |

#### Google Cloud Storage

| Variable                         | Required | Description                       |
| -------------------------------- | -------- | --------------------------------- |
| `GCS_BUCKET`                     | ✅       | GCS bucket name                   |
| `GOOGLE_APPLICATION_CREDENTIALS` | ❌       | Path to service account JSON file |

#### Azure Blob Storage

| Variable            | Required | Description             |
| ------------------- | -------- | ----------------------- |
| `AZURE_ACCOUNT`     | ✅       | Storage account name    |
| `AZURE_ACCOUNT_KEY` | ✅       | Storage account key     |
| `AZURE_CONTAINER`   | ✅       | Blob container name     |
| `AZURE_PREFIX`      | ❌       | Blob prefix/folder path |

#### Local Filesystem

| Variable     | Required | Description                      |
| ------------ | -------- | -------------------------------- |
| `BACKUP_DIR` | ✅       | Local directory path for backups |

## 🔧 Detailed Configuration Examples

### Minimal AWS S3 Setup

```bash
# Required variables only
API_KEY=your-secure-api-key-here
S3_BUCKET=my-postgres-backups
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=secret...
```

### Production AWS S3 Setup

```bash
# Core API settings
NODE_ENV=production
PORT=3000
HOST=0.0.0.0
API_KEY=your-secure-api-key-here

# AWS S3 with organization
S3_BUCKET=my-company-postgres-backups
S3_PREFIX=production/database/
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=secret...
```

### MinIO Self-Hosted Setup

```bash
API_KEY=your-api-key
S3_ENDPOINT=https://minio.company.com:9000
S3_BUCKET=postgres-backups
AWS_ACCESS_KEY_ID=minio-user
AWS_SECRET_ACCESS_KEY=minio-password
AWS_REGION=us-east-1
```

### DigitalOcean Spaces Setup

```bash
API_KEY=your-api-key
S3_ENDPOINT=https://nyc3.digitaloceanspaces.com
S3_BUCKET=my-spaces-bucket
AWS_REGION=nyc3
AWS_ACCESS_KEY_ID=spaces-key
AWS_SECRET_ACCESS_KEY=spaces-secret
```

### Google Cloud Storage Setup

```bash
API_KEY=your-api-key
GCS_BUCKET=my-postgres-backups
GOOGLE_APPLICATION_CREDENTIALS=/app/service-account.json
```

### Azure Blob Storage Setup

```bash
API_KEY=your-api-key
AZURE_ACCOUNT=my-storage-account
AZURE_ACCOUNT_KEY=account-key-here
AZURE_CONTAINER=postgres-backups
AZURE_PREFIX=backups/
```

### Development Local Setup

```bash
NODE_ENV=development
PORT=3000
HOST=127.0.0.1
API_KEY=dev-api-key-for-testing
BACKUP_DIR=/app/backups
```

## 🔐 Security Configuration

### API Key Security

```bash
# Generate a secure API key
openssl rand -hex 32

# Use in environment
API_KEY=your-generated-secure-key-here
```

### File Permissions

```bash
# Secure environment file
chmod 600 .env

# Secure service account files
chmod 600 service-account.json
```

### Network Security

```bash
# Bind to localhost for development
HOST=127.0.0.1

# Bind to all interfaces for production (behind reverse proxy)
HOST=0.0.0.0
```

## 📊 Performance Configuration

### Memory and CPU

The API runs in a Docker container with default resource limits. Adjust as needed:

```yaml
# docker-compose.yml
services:
  postgres-backup-api:
    deploy:
      resources:
        limits:
          memory: 1G
          cpus: '0.5'
        reservations:
          memory: 512M
          cpus: '0.25'
```

### Timeout Configuration

Currently, the API doesn't have configurable timeouts. For large databases, ensure:

- Sufficient memory allocation
- Fast network connectivity to storage
- Database server performance

## 🐳 Docker Configuration

### Custom Docker Compose

```yaml
version: '3.8'
services:
  postgres-backup-api:
    image: ghcr.io/danielgtmn/docker-pg-backup:latest
    ports:
      - '3000:3000'
    environment:
      - NODE_ENV=production
      - API_KEY=${API_KEY}
      - S3_BUCKET=${S3_BUCKET}
      - AWS_REGION=${AWS_REGION}
      - AWS_ACCESS_KEY_ID=${AWS_ACCESS_KEY_ID}
      - AWS_SECRET_ACCESS_KEY=${AWS_SECRET_ACCESS_KEY}
    volumes:
      - ./backups:/app/backups # For local storage
      - ./service-account.json:/app/service-account.json:ro # For GCS
    restart: unless-stopped
    healthcheck:
      test: ['CMD', 'curl', '-f', 'http://localhost:3000/api/health']
      interval: 30s
      timeout: 10s
      retries: 3
```

### Environment File Management

```bash
# Create environment file
touch .env

# Edit with your favorite editor
nano .env

# Validate syntax
docker-compose config

# Test configuration
docker-compose up -d
docker-compose logs -f postgres-backup-api
```

## 🔄 Configuration Validation

### Test Configuration

```bash
# Start service and check logs
docker-compose up -d
docker-compose logs postgres-backup-api

# Test health endpoint
curl http://localhost:3000/api/health

# Test configuration endpoint
curl http://localhost:3000/api/config
```

### Validate Storage Access

```bash
# AWS S3
aws s3 ls s3://your-bucket/

# GCS
gsutil ls gs://your-bucket/

# Azure
az storage container list --account-name your-account
```

## 🌍 Multi-Environment Setup

### Development Environment

```bash
# .env.dev
NODE_ENV=development
PORT=3000
HOST=127.0.0.1
API_KEY=dev-api-key
BACKUP_DIR=/app/backups
```

### Staging Environment

```bash
# .env.staging
NODE_ENV=production
PORT=3000
HOST=0.0.0.0
API_KEY=staging-api-key
S3_BUCKET=my-staging-backups
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
```

### Production Environment

```bash
# .env.prod
NODE_ENV=production
PORT=3000
HOST=0.0.0.0
API_KEY=prod-api-key
S3_BUCKET=my-prod-backups
S3_PREFIX=production/
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
```

### Environment Switching

```bash
# Development
cp .env.dev .env
docker-compose up -d

# Production
cp .env.prod .env
docker-compose up -d
```

## 🔧 Advanced Configuration

### Custom Storage Prefixes

```bash
# Organize by environment and date
S3_PREFIX=backups/production/2024/

# Organize by database
S3_PREFIX=backups/database-name/

# Organize by application
S3_PREFIX=myapp/database/backups/
```

### Multiple Storage Backends

Currently, only one storage backend can be active at a time. To use multiple backends:

1. Deploy separate instances
2. Use different API keys
3. Configure different storage backends
4. Route requests accordingly

### Backup Retention Policies

While the API doesn't manage retention directly, you can implement it:

```bash
# AWS S3 Lifecycle policy (via AWS Console or CLI)
# Delete backups older than 30 days
aws s3api put-bucket-lifecycle-configuration \
  --bucket my-bucket \
  --lifecycle-configuration file://lifecycle-policy.json
```

## 📋 Configuration Checklist

### Pre-Deployment Checklist

- [ ] API key generated and stored securely
- [ ] Storage backend credentials configured
- [ ] Storage bucket/container exists
- [ ] Storage credentials tested
- [ ] Environment file syntax validated
- [ ] Docker Compose configuration tested
- [ ] Health check endpoint responds
- [ ] Configuration endpoint shows correct storage backend
- [ ] Test backup creation works

### Production Checklist

- [ ] Environment variables use production values
- [ ] Sensitive data not logged
- [ ] HTTPS enabled (if applicable)
- [ ] Resource limits configured
- [ ] Monitoring and alerting set up
- [ ] Backup testing performed
- [ ] Rollback plan documented

## 📚 Related Documentation

- [[Setup]] - Basic installation steps
- [[Backups]] - Storage backend details
- [[Security Best Practices]] - Production security
- [[Troubleshooting]] - Common configuration issues
