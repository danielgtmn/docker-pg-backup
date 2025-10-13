# API Reference

The PostgreSQL Backup API provides REST endpoints for creating database backups to configured cloud storage backends.

## 🔐 Authentication

All API endpoints require authentication using an API key in the `Authorization` header:

```
Authorization: Bearer your-api-key-here
```

Configure your API key in the `API_KEY` environment variable during [[Setup]].

## 📋 Interactive Documentation

Visit `http://localhost:3000/docs` when the service is running for:

- ✅ Complete OpenAPI/Swagger documentation
- ✅ Interactive "Try it out" functionality
- ✅ Request/response schemas and validation
- ✅ Authentication setup

## 🚀 Endpoints

### Health Check

Get the current health status of the API service.

```http
GET /api/health
```

**Response:**

```json
{
  "status": "ok",
  "timestamp": "2024-12-01T12:00:00.000Z",
  "version": "1.0.0"
}
```

### Configuration Info

Get current configuration status (storage backends, etc.).

```http
GET /api/config
```

**Response:**

```json
{
  "storage": {
    "s3": true,
    "gcs": false,
    "azure": false,
    "local": false
  },
  "timestamp": "2024-12-01T12:00:00.000Z"
}
```

### Create Backup

Create a new PostgreSQL database backup.

```http
POST /api/backup
Authorization: Bearer your-api-key-here
Content-Type: application/json
```

**Request Body:**

```json
{
  "databaseUrl": "postgresql://username:password@hostname:port/database",
  "backupName": "optional-custom-backup-name.sql.gz"
}
```

**Required Fields:**

- `databaseUrl`: PostgreSQL connection string (must start with `postgresql://`)

**Optional Fields:**

- `backupName`: Custom filename for the backup (defaults to timestamp)

**Success Response (200):**

```json
{
  "success": true,
  "data": {
    "backupPath": "s3://my-bucket/postgres-backups/20241201_120000_backup.sql.gz",
    "fileSize": 1048576,
    "duration": 2500,
    "timestamp": "2024-12-01T12:00:00.000Z"
  }
}
```

**Error Response (400/500):**

```json
{
  "success": false,
  "error": "Validation failed",
  "details": ["databaseUrl is required"]
}
```

### List Backups (Local Storage Only)

List backups stored in local filesystem.

```http
GET /api/backups?storageType=local&limit=10
```

**Query Parameters:**

- `storageType`: Must be `local` (required)
- `limit`: Maximum number of results (optional, default: 50)

**Response:**

```json
{
  "success": true,
  "data": [
    {
      "filename": "20241201_120000_backup.sql.gz",
      "path": "/app/backups/20241201_120000_backup.sql.gz",
      "size": 1048576,
      "created": "2024-12-01T12:00:00.000Z"
    }
  ]
}
```

## 🧪 Testing Examples

### Using curl

```bash
# Health check
curl http://localhost:3000/api/health

# Create backup
curl -X POST http://localhost:3000/api/backup \
  -H "Authorization: Bearer your-api-key-here" \
  -H "Content-Type: application/json" \
  -d '{
    "databaseUrl": "postgresql://user:pass@localhost:5432/mydb",
    "backupName": "test-backup.sql.gz"
  }'

# List local backups
curl "http://localhost:3000/api/backups?storageType=local&limit=5"
```

### Using JavaScript (Node.js)

```javascript
const response = await fetch('http://localhost:3000/api/backup', {
  method: 'POST',
  headers: {
    Authorization: 'Bearer your-api-key-here',
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    databaseUrl: 'postgresql://user:pass@host:5432/mydb',
    backupName: 'my-backup.sql.gz',
  }),
});

const result = await response.json();
console.log(result);
```

### Using Python

```python
import requests
import json

url = 'http://localhost:3000/api/backup'
headers = {
    'Authorization': 'Bearer your-api-key-here',
    'Content-Type': 'application/json'
}
data = {
    'databaseUrl': 'postgresql://user:pass@host:5432/mydb',
    'backupName': 'python-backup.sql.gz'
}

response = requests.post(url, headers=headers, data=json.dumps(data))
print(response.json())
```

## 🚨 Error Handling

The API returns structured error responses with appropriate HTTP status codes:

### Common HTTP Status Codes

| Status Code | Meaning                                |
| ----------- | -------------------------------------- |
| `200`       | Success                                |
| `400`       | Bad Request (validation errors)        |
| `401`       | Unauthorized (invalid/missing API key) |
| `500`       | Internal Server Error                  |

### Error Response Format

```json
{
  "success": false,
  "error": "Error description",
  "details": ["Specific error details"],
  "timestamp": "2024-12-01T12:00:00.000Z"
}
```

### Common Error Scenarios

#### Database Connection Issues

```json
{
  "success": false,
  "error": "Database connection failed",
  "details": ["Connection timeout", "Invalid credentials"]
}
```

#### Storage Upload Failures

```json
{
  "success": false,
  "error": "Storage upload failed",
  "details": ["Access denied to bucket", "Insufficient permissions"]
}
```

#### Validation Errors

```json
{
  "success": false,
  "error": "Validation failed",
  "details": [
    "databaseUrl must start with postgresql://",
    "backupName must not contain special characters"
  ]
}
```

## 🔒 Security Considerations

- **API Key Protection**: Never expose your API key in client-side code or logs
- **HTTPS Only**: Always use HTTPS in production environments
- **Input Validation**: All inputs are validated using Zod schemas
- **Rate Limiting**: Consider implementing rate limiting for production use
- **Database URLs**: Ensure database URLs contain read-only credentials for backup operations

## 📊 Rate Limits & Quotas

- No built-in rate limiting (consider adding middleware for production)
- Backup operations are synchronous and may take time for large databases
- Monitor resource usage during backup operations

## 🔧 API Versioning

- Current API version: v1
- Base path: `/api/`
- All endpoints are versioned under the `/api/` prefix

## 📚 Related Documentation

- [[Setup]] - Initial API setup and configuration
- [[Backups]] - Storage backend configuration
- [[Troubleshooting]] - Common API issues and solutions
- [[Security Best Practices]] - Production security guidelines
