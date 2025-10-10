# PostgreSQL Backup API

[![Docker Image](https://img.shields.io/badge/docker-ready-blue.svg)](https://hub.docker.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Fastify](https://img.shields.io/badge/Fastify-000000?logo=fastify&logoColor=white)](https://fastify.dev/)

A modern REST API for PostgreSQL database backups to S3-compatible storage (AWS S3, MinIO, DigitalOcean Spaces, etc.) with API key authentication, built with TypeScript and Fastify.

## 🚀 Features

- **REST API** - Simple HTTP endpoints for backup operations
- **S3-Compatible Storage** - Support for AWS S3 and S3-compatible services (MinIO, DigitalOcean Spaces, etc.)
- **API Key Authentication** - Secure access with API key authentication
- **TypeScript** - Full type safety and excellent developer experience
- **OpenAPI/Swagger** - Auto-generated API documentation
- **Health Checks** - Built-in health monitoring
- **Docker Ready** - Production-ready containerization
- **Backup Verification** - Automatic verification of successful uploads
- **Compressed Backups** - Automatic gzip compression

## 📋 Prerequisites

- Docker and Docker Compose
- Node.js 18+ (for development)
- S3-compatible storage (AWS S3, MinIO, DigitalOcean Spaces, etc.)
- API key for authentication
- PostgreSQL database connection details (provided per backup request)

## 🏃 Quick Start

1. **Clone the repository**
   ```bash
   git clone https://github.com/danielgtmn/docker-pg-backup.git
   cd docker-pg-backup
   ```

2. **Configure environment**
   ```bash
   cp env.example .env
   # Edit .env with your storage configuration
   ```

3. **Start the API server**
   ```bash
   docker-compose up -d
   ```

4. **Access the API**
   - API: http://localhost:3000
   - Documentation: http://localhost:3000/docs
   - Health check: http://localhost:3000/api/health

## 🚀 CI/CD & Container Registry

This project uses GitHub Actions for automated CI/CD. Docker images are automatically built and published to the GitHub Container Registry (ghcr.io).

### **Automated Builds**
- **Push to main**: Triggers full CI pipeline with container build and push
- **Pull Requests**: Runs tests and linting without container push
- **Version Tags**: Pushing `v*` tags creates versioned releases

### **Using Published Images**
```bash
# Latest version from main branch
docker pull ghcr.io/danielgtmn/docker-pg-backup:latest

# Specific version
docker pull ghcr.io/danielgtmn/docker-pg-backup:v1.0.0

# Commit-based version
docker pull ghcr.io/danielgtmn/docker-pg-backup:main-<commit-sha>
```

### **Multi-Platform Support**
Images are built for both `linux/amd64` and `linux/arm64` architectures.

## 🔧 Configuration

Create a `.env` file based on `env.example`:

```bash
# API Configuration
NODE_ENV=production
PORT=3000
HOST=0.0.0.0

# API Authentication (required)
API_KEY=your-secure-api-key-here

# PostgreSQL Connection String (optional - provided per backup request)
# DATABASE_URL=postgresql://username:password@hostname:port/database

# ================= AWS S3 Storage =================
S3_BUCKET=my-backup-bucket
S3_PREFIX=postgres-backups
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key

# ================= MinIO / Custom S3 =================
# S3_ENDPOINT=https://minio.example.com:9000
# S3_BUCKET=my-backup-bucket
# S3_PREFIX=postgres-backups
# AWS_ACCESS_KEY_ID=minio-access-key
# AWS_SECRET_ACCESS_KEY=minio-secret-key

# ================= DigitalOcean Spaces =================
# S3_ENDPOINT=https://fra1.digitaloceanspaces.com
# S3_BUCKET=my-spaces-bucket
# S3_PREFIX=postgres-backups
# AWS_REGION=fra1
# AWS_ACCESS_KEY_ID=spaces-access-key
# AWS_SECRET_ACCESS_KEY=spaces-secret-key
```

## ☁️ S3-Compatible Storage Support

This API supports various S3-compatible storage services:

### **AWS S3** (Standard)
```bash
S3_ENDPOINT=               # (optional, uses AWS default)
S3_BUCKET=my-bucket
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
```

### **MinIO** (Self-hosted S3)
```bash
S3_ENDPOINT=https://minio.example.com:9000
S3_BUCKET=my-bucket
AWS_ACCESS_KEY_ID=minio-user
AWS_SECRET_ACCESS_KEY=minio-password
```

### **DigitalOcean Spaces**
```bash
S3_ENDPOINT=https://fra1.digitaloceanspaces.com
S3_BUCKET=my-spaces-bucket
AWS_REGION=fra1
AWS_ACCESS_KEY_ID=spaces-key
AWS_SECRET_ACCESS_KEY=spaces-secret
```

### **Other S3-compatible services**
- **Linode Object Storage**: `S3_ENDPOINT=https://us-east-1.linodeobjects.com`
- **Wasabi**: `S3_ENDPOINT=https://s3.wasabisys.com`
- **Backblaze B2**: `S3_ENDPOINT=https://s3.us-west-002.backblazeb2.com`

## 📡 API Endpoints

> **Note:** All API endpoints require authentication via API key in the `Authorization` header.

### 📋 Interactive API Documentation
Visit `http://localhost:3000/docs` for the complete interactive Swagger documentation with:
- ✅ Detailed request/response schemas
- ✅ Schema validation details
- ✅ Try-it-out functionality
- ✅ Authentication setup

### Create Backup
```http
POST /api/backup
Authorization: Bearer your-api-key-here
Content-Type: application/json

{
  "databaseUrl": "postgresql://user:pass@host:5432/mydb",
  "backupName": "my-backup.sql.gz"  // optional
}
```

**Required headers:**
- `Authorization: Bearer <your-api-key>`
- `Content-Type: application/json`

**Required fields:**
- `databaseUrl`: PostgreSQL connection string (must start with `postgresql://`)

**Optional fields:**
- `backupName`: Custom backup filename (defaults to timestamp)

**Response:**
```json
{
  "success": true,
  "data": {
    "backupPath": "s3://my-backup-bucket/postgres-backups/20241201_120000_backup.sql.gz",
    "fileSize": 1048576,
    "duration": 2500,
    "timestamp": "2024-12-01T12:00:00.000Z"
  }
}
```

### List Backups (Local Storage)
```http
GET /api/backups?storageType=local&limit=10
```

### Health Check
```http
GET /api/health
```

### Configuration Info
```http
GET /api/config
```

## 🐳 Docker Usage

### Development
```bash
# Build and run
docker-compose up --build

# Run in background
docker-compose up -d

# View logs
docker-compose logs -f postgres-backup-api

# Stop
docker-compose down
```

### Production
```bash
# Build for production
docker build -t postgres-backup-api .

# Run with .env file (recommended)
docker run -d \
  --name postgres-backup-api \
  --env-file .env \
  -p 3000:3000 \
  postgres-backup-api

# Or run with manual environment variables
docker run -d \
  --name postgres-backup-api \
  -p 3000:3000 \
  -e S3_BUCKET="my-bucket" \
  -e AWS_ACCESS_KEY_ID="..." \
  -e AWS_SECRET_ACCESS_KEY="..." \
  -e API_KEY="your-secure-api-key" \
  postgres-backup-api
```

## 🔒 Security

- **Environment Variables** - Never commit sensitive credentials
- **Non-root Container** - Runs as limited user
- **CORS Configured** - Properly configured cross-origin requests
- **Input Validation** - Zod schema validation for all inputs
- **Error Handling** - Graceful error responses without information leakage

## 🏗️ Development

```bash
# Install dependencies
pnpm install

# Development mode with hot reload
pnpm dev

# Build for production
pnpm build

# Run tests
pnpm test

# Lint code
pnpm lint
```

## 📚 API Documentation

When running, visit http://localhost:3000/docs for interactive API documentation with:

- Request/response schemas
- Example requests
- Authentication details
- Error codes

## 🔧 Supported Storage Backends

| Storage | Configuration | Verification | Notes |
|---------|---------------|--------------|-------|
| **AWS S3** | `S3_BUCKET`, `AWS_ACCESS_KEY_ID` | ✅ HeadObject | Most common choice |
| **Google Cloud Storage** | `GCS_BUCKET`, `GOOGLE_APPLICATION_CREDENTIALS` | ✅ File exists | Requires service account |
| **Azure Blob Storage** | `AZURE_ACCOUNT`, `AZURE_CONTAINER` | ✅ Blob exists | Requires storage account |
| **Local Filesystem** | `BACKUP_DIR` | ✅ File exists | For development/testing |

## 🚨 Error Handling

The API returns structured error responses:

```json
{
  "success": false,
  "error": "Validation failed",
  "details": ["databaseUrl is required"]
}
```

Common HTTP status codes:
- `200` - Success
- `400` - Bad Request (validation errors)
- `500` - Internal Server Error

## 📊 Monitoring

- Health check endpoint at `/api/health`
- Detailed logging in container logs
- Docker health checks configured
- API metrics available in logs

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if needed
5. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details.
