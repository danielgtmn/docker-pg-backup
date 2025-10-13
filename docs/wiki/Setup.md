# Setup Guide

This guide will help you get the PostgreSQL Backup API up and running in your environment.

## 📋 Prerequisites

Before you begin, ensure you have the following:

### Required Software

- **Docker** (v20.10 or later) - for containerization
- **Docker Compose** (v2.0 or later) - for orchestration
- **Git** (any recent version) - for cloning the repository

### Optional (for Development)

- **Node.js** (v18 or later) - for local development
- **pnpm** (recommended) or npm - for package management

### Cloud Storage Account

Choose one of the supported storage backends:

- **AWS S3** or S3-compatible service (MinIO, DigitalOcean Spaces, etc.)
- **Google Cloud Storage** (GCS)
- **Azure Blob Storage**
- **Local filesystem** (for development/testing only)

## 🚀 Quick Start

### 1. Clone the Repository

```bash
git clone https://github.com/danielgtmn/docker-pg-backup.git
cd docker-pg-backup
```

### 2. Configure Environment

Copy the example environment file and edit it with your settings:

```bash
cp env.example .env
```

Edit `.env` with your preferred text editor:

```bash
nano .env  # or vim .env, or code .env
```

### 3. Basic Configuration

At minimum, you need to configure:

```bash
# Required: API Authentication
API_KEY=your-secure-api-key-here

# Required: Choose one storage backend
# For AWS S3:
S3_BUCKET=my-backup-bucket
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key

# Optional: API Configuration
NODE_ENV=production
PORT=3000
HOST=0.0.0.0
```

### 4. Start the Service

```bash
# Start in background
docker-compose up -d

# View startup logs
docker-compose logs -f postgres-backup-api
```

### 5. Verify Installation

```bash
# Check if service is running
curl http://localhost:3000/api/health

# Should return:
# {"status":"ok","timestamp":"2024-01-01T12:00:00.000Z"}
```

## 🔧 Detailed Configuration

### Environment Variables Reference

| Variable   | Required | Default      | Description            |
| ---------- | -------- | ------------ | ---------------------- |
| `API_KEY`  | ✅       | -            | API authentication key |
| `NODE_ENV` | ❌       | `production` | Environment mode       |
| `PORT`     | ❌       | `3000`       | Server port            |
| `HOST`     | ❌       | `0.0.0.0`    | Server host binding    |

### Storage Backend Configuration

#### AWS S3

```bash
# Required
S3_BUCKET=my-backup-bucket
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key

# Optional
S3_PREFIX=postgres-backups  # Folder prefix in bucket
S3_ENDPOINT=                # Use default AWS endpoint
```

#### MinIO (S3-compatible)

```bash
# Required
S3_ENDPOINT=https://minio.example.com:9000
S3_BUCKET=my-backup-bucket
AWS_ACCESS_KEY_ID=minio-user
AWS_SECRET_ACCESS_KEY=minio-password

# Optional
S3_PREFIX=postgres-backups
AWS_REGION=us-east-1
```

#### DigitalOcean Spaces

```bash
# Required
S3_ENDPOINT=https://fra1.digitaloceanspaces.com
S3_BUCKET=my-spaces-bucket
AWS_REGION=fra1
AWS_ACCESS_KEY_ID=spaces-key
AWS_SECRET_ACCESS_KEY=spaces-secret

# Optional
S3_PREFIX=postgres-backups
```

#### Google Cloud Storage

```bash
# Required
GCS_BUCKET=my-gcs-bucket

# Optional
GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json
```

#### Azure Blob Storage

```bash
# Required
AZURE_ACCOUNT=my-storage-account
AZURE_ACCOUNT_KEY=account-key
AZURE_CONTAINER=my-container

# Optional
AZURE_PREFIX=postgres-backups
```

#### Local Filesystem (Development)

```bash
# Required
BACKUP_DIR=/app/backups

# Note: Only for development/testing
```

## 🧪 Testing Your Setup

### 1. Health Check

```bash
curl http://localhost:3000/api/health
```

### 2. Configuration Check

```bash
curl http://localhost:3000/api/config
```

### 3. API Documentation

Visit `http://localhost:3000/docs` in your browser for interactive API docs.

## 🔍 Troubleshooting Setup Issues

### Service Won't Start

```bash
# Check container status
docker-compose ps

# View detailed logs
docker-compose logs postgres-backup-api

# Restart service
docker-compose restart postgres-backup-api
```

### Permission Issues

- Ensure Docker daemon is running
- Check that ports 3000 is not already in use
- Verify file permissions on `.env` file

### Storage Connection Issues

- Verify credentials are correct
- Check network connectivity to storage service
- Ensure bucket/container exists and is accessible
- Test with local storage first for debugging

## 🚀 Next Steps

Once setup is complete:

1. **Test API Endpoints**: Try creating a backup (see [[API]])
2. **Configure Production**: Set up proper secrets management
3. **Set up Monitoring**: Configure health checks and logging
4. **Deploy to Production**: Use [[CI-CD]] for automated deployment

## 📚 Additional Resources

- [[Configuration Guide]] - Complete environment reference
- [[API]] - API endpoint documentation
- [[Troubleshooting]] - Common issues and solutions
- [[Security Best Practices]] - Production security guidelines
