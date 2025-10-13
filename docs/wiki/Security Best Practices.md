# Security Best Practices

This guide covers security best practices for deploying and operating the PostgreSQL Backup API in production environments.

## 🔐 API Security

### API Key Management

#### Generate Secure API Keys

```bash
# Generate a cryptographically secure API key
openssl rand -hex 32

# Output: 4a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f

# Use in environment
API_KEY=4a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f
```

#### API Key Rotation

```bash
# 1. Generate new API key
NEW_API_KEY=$(openssl rand -hex 32)

# 2. Update environment
sed -i "s/API_KEY=.*/API_KEY=$NEW_API_KEY/" .env

# 3. Update all clients
# - Update scripts, cron jobs, CI/CD pipelines
# - Update application configurations

# 4. Restart service
docker-compose down
docker-compose up -d

# 5. Verify new key works
curl -H "Authorization: Bearer $NEW_API_KEY" http://localhost:3000/api/health
```

### Authentication Best Practices

- **Use HTTPS**: Always deploy behind HTTPS in production
- **API Key Storage**: Store API keys in secure secret management systems
- **Key Rotation**: Rotate API keys regularly (quarterly)
- **Principle of Least Privilege**: API keys should only allow backup operations

## 🛡️ Network Security

### Reverse Proxy Configuration

#### Nginx Configuration

```nginx
# /etc/nginx/sites-available/postgres-backup-api
server {
    listen 443 ssl http2;
    server_name backup-api.yourdomain.com;

    # SSL Configuration
    ssl_certificate /path/to/ssl/cert.pem;
    ssl_certificate_key /path/to/ssl/key.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512:ECDHE-RSA-AES256-GCM-SHA384;

    # Security headers
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains";

    # Rate limiting
    limit_req zone=api_zone burst=10 nodelay;

    location / {
        proxy_pass http://localhost:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # Timeout settings
        proxy_connect_timeout 30s;
        proxy_send_timeout 30s;
        proxy_read_timeout 30s;
    }
}

# Rate limiting zone
limit_req_zone $binary_remote_addr zone=api_zone:10m rate=10r/s;
```

#### Apache Configuration

```apache
# /etc/apache2/sites-available/postgres-backup-api.conf
<VirtualHost *:443>
    ServerName backup-api.yourdomain.com

    SSLEngine on
    SSLCertificateFile /path/to/ssl/cert.pem
    SSLCertificateKeyFile /path/to/ssl/key.pem

    # Security headers
    Header always set X-Frame-Options DENY
    Header always set X-Content-Type-Options nosniff
    Header always set X-XSS-Protection "1; mode=block"
    Header always set Strict-Transport-Security "max-age=31536000; includeSubDomains"

    # Rate limiting
    <Location />
        SetEnvIf Remote_Addr "." ratelimit=1
        CustomLog ${APACHE_LOG_DIR}/ratelimit.log ratelimit env=ratelimit
    </Location>

    ProxyPass / http://localhost:3000/
    ProxyPassReverse / http://localhost:3000/

    # Timeout settings
    ProxyTimeout 30
</VirtualHost>
```

### Firewall Configuration

```bash
# UFW (Ubuntu/Debian)
sudo ufw allow ssh
sudo ufw allow 'Nginx Full'
sudo ufw --force enable

# Firewalld (CentOS/RHEL)
sudo firewall-cmd --permanent --add-service=http
sudo firewall-cmd --permanent --add-service=https
sudo firewall-cmd --permanent --add-port=3000/tcp  # Only if exposing directly
sudo firewall-cmd --reload
```

### Private Networking

Deploy the API in a private subnet:

```yaml
# docker-compose.yml for private network
version: '3.8'
services:
  postgres-backup-api:
    image: postgres-backup-api
    networks:
      - private
    ports: [] # No external ports
    environment:
      - API_KEY=${API_KEY}

networks:
  private:
    driver: bridge
    internal: true
```

## 💾 Database Security

### Database User Permissions

Create a dedicated backup user with minimal privileges:

```sql
-- Create backup user
CREATE USER backup_user WITH PASSWORD 'secure-password';

-- Grant minimal permissions
GRANT CONNECT ON DATABASE mydb TO backup_user;
GRANT USAGE ON SCHEMA public TO backup_user;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO backup_user;
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO backup_user;

-- For PostgreSQL 15+
-- Grant permissions on future tables
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO backup_user;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON SEQUENCES TO backup_user;
```

### Connection Security

```bash
# Use secure connection strings
postgresql://backup_user:secure-password@db-host:5432/mydb?sslmode=require

# Or with additional SSL parameters
postgresql://backup_user:secure-password@db-host:5432/mydb?sslmode=verify-full&sslcert=/path/to/client.crt&sslkey=/path/to/client.key&sslrootcert=/path/to/ca.crt
```

### Database Firewall Rules

Configure PostgreSQL to only accept connections from trusted sources:

```postgresql
-- pg_hba.conf
# Allow local connections
local   all             postgres                                peer
local   all             backup_user                             md5

# Allow connections from backup API server
host    mydb            backup_user     10.0.0.100/32          md5

# Reject all other connections
host    all             all             0.0.0.0/0               reject
```

## ☁️ Storage Security

### AWS S3 Security

#### IAM Policy (Least Privilege)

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
        "arn:aws:s3:::my-backup-bucket",
        "arn:aws:s3:::my-backup-bucket/*"
      ],
      "Condition": {
        "StringEquals": {
          "s3:prefix": "backups/"
        }
      }
    }
  ]
}
```

#### S3 Bucket Policy

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:*",
      "Resource": [
        "arn:aws:s3:::my-backup-bucket",
        "arn:aws:s3:::my-backup-bucket/*"
      ],
      "Condition": {
        "Bool": {
          "aws:SecureTransport": "false"
        }
      }
    }
  ]
}
```

#### S3 Encryption

```bash
# Enable server-side encryption (automatic with AWS SDK)
# All backups are encrypted at rest by default
```

### Google Cloud Storage Security

#### Service Account Permissions

```bash
# Create service account
gcloud iam service-accounts create postgres-backup \
  --description="PostgreSQL backup service account" \
  --display-name="PostgreSQL Backup"

# Grant minimal permissions
gcloud projects add-iam-policy-binding my-project \
  --member="serviceAccount:postgres-backup@my-project.iam.gserviceaccount.com" \
  --role="roles/storage.objectAdmin"

# Create and download key
gcloud iam service-accounts keys create service-account.json \
  --iam-account=postgres-backup@my-project.iam.gserviceaccount.com
```

#### Bucket Security

```bash
# Enable uniform bucket-level access
gsutil uniformbucketlevelaccess set on gs://my-backup-bucket

# Set retention policy
gsutil retention set 30d gs://my-backup-bucket
```

### Azure Blob Storage Security

#### Storage Account Configuration

```bash
# Create storage account with minimal permissions
az storage account create \
  --name mybackupstorage \
  --resource-group my-resource-group \
  --sku Standard_LRS \
  --kind StorageV2 \
  --access-tier Hot \
  --allow-blob-public-access false \
  --minimum-tls-version TLS1_2

# Create container
az storage container create \
  --account-name mybackupstorage \
  --name postgres-backups \
  --public-access off
```

#### SAS Token (Alternative to Access Keys)

```bash
# Generate SAS token with limited permissions
az storage container generate-sas \
  --account-name mybackupstorage \
  --name postgres-backups \
  --permissions rwdl \
  --expiry 2025-12-31T23:59Z \
  --https-only \
  --output tsv
```

## 🔒 Container Security

### Docker Security Best Practices

```yaml
# docker-compose.yml with security settings
version: '3.8'
services:
  postgres-backup-api:
    image: postgres-backup-api:latest
    user: '1000:1000' # Non-root user
    read_only: true
    security_opt:
      - no-new-privileges:true
    cap_drop:
      - ALL
    cap_add:
      - NET_BIND_SERVICE
    tmpfs:
      - /tmp
    volumes:
      - ./backups:/app/backups:ro # Read-only if possible
      - /tmp # For temporary files
```

### Image Security

```bash
# Scan for vulnerabilities
docker scan postgres-backup-api

# Use specific image tags (not latest)
docker pull ghcr.io/danielgtmn/docker-pg-backup:v1.0.0

# Verify image signature (if available)
cosign verify ghcr.io/danielgtmn/docker-pg-backup:v1.0.0
```

## 📊 Monitoring & Logging

### Security Monitoring

```bash
# Monitor failed authentication attempts
docker-compose logs postgres-backup-api | grep "401"

# Monitor API usage
docker-compose logs postgres-backup-api | grep "POST /api/backup"

# Set up alerts for suspicious activity
# - High number of failed requests
# - Access from unusual IP addresses
# - Large backup files (potential data exfiltration)
```

### Audit Logging

Enable detailed logging for security events:

```bash
# Set log level to debug for security monitoring
NODE_ENV=development

# Or use external logging
docker-compose logs -f postgres-backup-api | tee backup-api.log
```

## 🔐 Secret Management

### Environment Variable Security

```bash
# Use .env files with restricted permissions
chmod 600 .env

# Never commit secrets to version control
echo ".env" >> .gitignore

# Use secret management services
# - AWS Secrets Manager
# - Google Secret Manager
# - Azure Key Vault
# - HashiCorp Vault
```

### Docker Secrets

```yaml
# docker-compose.yml with secrets
version: '3.8'
services:
  postgres-backup-api:
    image: postgres-backup-api
    secrets:
      - api_key
      - aws_access_key
      - aws_secret_key

secrets:
  api_key:
    file: ./secrets/api_key.txt
  aws_access_key:
    file: ./secrets/aws_access_key.txt
  aws_secret_key:
    file: ./secrets/aws_secret_key.txt
```

## 🚨 Incident Response

### Security Incident Checklist

1. **Immediate Actions**
   - Rotate compromised API keys
   - Revoke compromised storage credentials
   - Stop the service if breach suspected

2. **Investigation**
   - Review access logs for suspicious activity
   - Check backup file integrity
   - Verify database access patterns

3. **Recovery**
   - Deploy with new credentials
   - Restore from clean backup if needed
   - Update security configurations

4. **Prevention**
   - Implement additional security measures
   - Update incident response procedures
   - Conduct security review

## 📋 Security Checklist

### Pre-Deployment Security Checklist

- [ ] API keys are cryptographically secure and rotated regularly
- [ ] HTTPS is enabled with valid SSL certificates
- [ ] Database user has minimal required permissions
- [ ] Storage credentials follow principle of least privilege
- [ ] Container runs as non-root user
- [ ] Environment variables are not logged
- [ ] Network access is restricted via firewall rules
- [ ] Monitoring and alerting are configured

### Ongoing Security Maintenance

- [ ] Security updates applied regularly
- [ ] Access logs reviewed periodically
- [ ] Penetration testing performed annually
- [ ] Security training provided to team members
- [ ] Incident response plan tested and updated

## 📚 Related Documentation

- [[Configuration Guide]] - Environment variable configuration
- [[Troubleshooting]] - Security-related issues
- [[Monitoring]] - Security monitoring setup
- [[API]] - Authentication and authorization
