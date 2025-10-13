# Troubleshooting Guide

This guide helps you diagnose and resolve common issues with the PostgreSQL Backup API. Start with the quick diagnostics, then follow the specific troubleshooting steps for your issue.

## 🔍 Quick Diagnostics

### 1. Health Check

```bash
curl http://localhost:3000/api/health
```

**Expected Response:**

```json
{
  "status": "ok",
  "timestamp": "2024-12-01T12:00:00.000Z",
  "version": "1.0.0"
}
```

### 2. Configuration Check

```bash
curl http://localhost:3000/api/config
```

**Expected Response:**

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

### 3. Container Status

```bash
# Check if container is running
docker-compose ps

# View recent logs
docker-compose logs --tail=50 postgres-backup-api

# Follow logs in real-time
docker-compose logs -f postgres-backup-api
```

## 🚨 Common Issues & Solutions

### Issue: Service Won't Start

**Symptoms:**

- `docker-compose up` fails
- Container exits immediately
- Port 3000 not accessible

**Debug Steps:**

```bash
# Check container status
docker-compose ps

# View startup logs
docker-compose logs postgres-backup-api

# Check environment file
cat .env | grep -v SECRET

# Validate Docker Compose syntax
docker-compose config
```

**Common Causes:**

- Missing required environment variables (`API_KEY`, storage credentials)
- Invalid environment file syntax
- Port 3000 already in use
- Docker daemon not running

### Issue: API Returns 401 Unauthorized

**Symptoms:**

- API calls return `{"success": false, "error": "Unauthorized"}`
- Health check works but backup fails

**Debug Steps:**

```bash
# Check API key in environment
echo $API_KEY

# Verify API key in request
curl -H "Authorization: Bearer YOUR_API_KEY" \
     http://localhost:3000/api/health
```

**Common Causes:**

- Missing `Authorization` header
- Incorrect API key
- API key not set in environment
- Extra/missing spaces in header

### Issue: Database Connection Failed

**Symptoms:**

```json
{
  "success": false,
  "error": "Database connection failed",
  "details": ["Connection timeout"]
}
```

**Debug Steps:**

```bash
# Test database connection manually
psql "postgresql://user:pass@host:5432/dbname" -c "SELECT 1;"

# Check if PostgreSQL is running
telnet host 5432

# Verify connection string format
# Should be: postgresql://username:password@hostname:port/database
```

**Common Causes:**

- Invalid connection string format
- Database server not accessible
- Firewall blocking connections
- Incorrect credentials
- Database doesn't exist

### Issue: Storage Upload Failed

**Symptoms:**

```json
{
  "success": false,
  "error": "Storage upload failed",
  "details": ["Access denied to bucket"]
}
```

**Debug Steps:**

```bash
# Test storage credentials manually

# AWS S3
aws s3 ls s3://your-bucket/

# GCS
gsutil ls gs://your-bucket/

# Azure
az storage blob list --container-name your-container --account-name your-account
```

**Common Causes:**

- Invalid credentials
- Insufficient permissions
- Bucket/container doesn't exist
- Network connectivity issues
- Storage service down

## 🔧 Detailed Debugging

### Enable Debug Logging

Set environment variable for verbose logging:

```bash
NODE_ENV=development
```

### Check System Resources

```bash
# Check disk space
df -h

# Check memory usage
docker stats

# Check network connectivity
ping google.com
```

### PostgreSQL-Specific Issues

#### Issue: pg_dump Command Not Found

```
Error: pg_dump command failed
```

**Solutions:**

- Ensure PostgreSQL client tools are installed in container
- Use correct PostgreSQL version for your database
- Check PATH environment variable

#### Issue: Permission Denied on Database

```
ERROR: permission denied for schema public
```

**Solutions:**

- Use a database user with backup privileges
- Grant necessary permissions:

```sql
GRANT CONNECT ON DATABASE mydb TO backup_user;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO backup_user;
```

### Storage-Specific Issues

#### AWS S3 Issues

**403 Access Denied:**

```bash
# Test with AWS CLI
aws s3 ls s3://your-bucket/

# Check IAM permissions
aws sts get-caller-identity
```

**NoSuchBucket:**

```bash
# Verify bucket exists and region
aws s3api get-bucket-location --bucket your-bucket
```

#### Google Cloud Storage Issues

**Authentication Failed:**

```bash
# Verify service account
gcloud auth list

# Test GCS access
gsutil ls gs://your-bucket/
```

#### Azure Blob Issues

**Container Not Found:**

```bash
# List containers
az storage container list --account-name your-account

# Create container if missing
az storage container create --name your-container --account-name your-account
```

## 🧪 Testing & Validation

### Test Database Connection

```bash
# Create test database (optional)
createdb test_backup_db

# Test backup API
curl -X POST http://localhost:3000/api/backup \
  -H "Authorization: Bearer your-api-key" \
  -H "Content-Type: application/json" \
  -d '{
    "databaseUrl": "postgresql://user:pass@localhost:5432/test_backup_db",
    "backupName": "test-backup.sql.gz"
  }'
```

### Validate Backup File

```bash
# Download and inspect backup
# (Commands depend on your storage backend)

# Extract and check PostgreSQL dump
gunzip test-backup.sql.gz
head -20 test-backup.sql

# Should start with:
# -- PostgreSQL database dump
# -- Dumped by pg_dump version X.X
```

## 📊 Performance Issues

### Slow Backups

**Symptoms:**

- Backup takes longer than expected
- API response delayed

**Debug Steps:**

```bash
# Check database size
psql -c "SELECT pg_size_pretty(pg_database_size('your_db'));"

# Monitor backup progress (if possible)
docker stats postgres-backup-api

# Check network bandwidth
speedtest-cli
```

**Optimizations:**

- Use faster storage regions
- Increase network bandwidth
- Schedule backups during off-peak hours
- Consider database optimization

### High Memory Usage

**Symptoms:**

- Container restarts due to OOM
- System becomes unresponsive

**Solutions:**

- Increase Docker memory limits
- Use smaller batch sizes for large databases
- Monitor memory usage during backups
- Consider horizontal scaling

## 🔄 Recovery Procedures

### Restore from Backup

```bash
# Download backup from storage
# Extract backup file
gunzip backup.sql.gz

# Restore to PostgreSQL
psql -d target_database < backup.sql
```

### Rollback Failed Deployment

```bash
# Stop current container
docker-compose down

# Revert to previous version
git checkout previous-commit
docker-compose build
docker-compose up -d
```

## 📞 Getting Help

### Log Analysis

Collect diagnostic information:

```bash
# System information
uname -a
docker --version
docker-compose --version

# Environment (redact secrets)
env | grep -v SECRET | grep -v KEY

# Recent logs
docker-compose logs --since "1 hour ago" postgres-backup-api
```

### Community Support

- 🐛 **Bug Reports**: [GitHub Issues](https://github.com/danielgtmn/docker-pg-backup/issues)
- 💬 **Discussions**: [GitHub Discussions](https://github.com/danielgtmn/docker-pg-backup/discussions)
- 📖 **Documentation**: Check this wiki first

## ❓ Frequently Asked Questions

### Q: Can I backup multiple databases?

**A:** Yes, make separate API calls with different `databaseUrl` parameters.

### Q: How do I schedule automated backups?

**A:** Use cron jobs, GitHub Actions, or your CI/CD pipeline. See [[CI-CD]].

### Q: Is the backup encrypted?

**A:** Backups are compressed with gzip. Cloud providers offer server-side encryption.

### Q: Can I restore backups directly?

**A:** Yes, download the `.sql.gz` file, extract it, and restore with `psql < backup.sql`.

### Q: What's the maximum database size supported?

**A:** Limited by available memory and storage bandwidth. Test with your specific setup.

### Q: Can I use custom pg_dump options?

**A:** Currently not supported. The API uses standard pg_dump with compression.

## 📋 Related Documentation

- [[Setup]] - Installation and basic configuration
- [[API]] - Complete API reference
- [[Backups]] - Storage backend configuration
- [[Monitoring]] - Health checks and observability
- [[Security Best Practices]] - Production security guidelines
