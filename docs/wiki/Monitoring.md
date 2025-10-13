# Monitoring Guide

This guide covers monitoring, observability, and alerting for the PostgreSQL Backup API in production environments.

## 📊 Health Checks

### Built-in Health Endpoints

#### Basic Health Check

```bash
curl http://localhost:3000/api/health
```

**Response:**

```json
{
  "status": "ok",
  "timestamp": "2024-12-01T12:00:00.000Z",
  "version": "1.0.0"
}
```

#### Configuration Health Check

```bash
curl http://localhost:3000/api/config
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

### Docker Health Checks

```yaml
# docker-compose.yml with health checks
version: '3.8'
services:
  postgres-backup-api:
    image: postgres-backup-api
    healthcheck:
      test: ['CMD', 'curl', '-f', 'http://localhost:3000/api/health']
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 40s
    ports:
      - '3000:3000'
```

## 📈 Key Metrics to Monitor

### Application Metrics

#### Backup Success Rate

```bash
# Monitor successful vs failed backups
docker-compose logs postgres-backup-api | grep "backup completed\|backup failed" | tail -20
```

#### Backup Duration

Track how long backups take:

```bash
# Extract backup durations from logs
docker-compose logs postgres-backup-api | grep "duration" | tail -10
```

#### API Response Times

Monitor API endpoint performance:

```bash
# Test response time
curl -w "@curl-format.txt" -o /dev/null -s http://localhost:3000/api/health

# curl-format.txt
# time_namelookup:  %{time_namelookup}\n
# time_connect: %{time_connect}\n
# time_appconnect: %{time_appconnect}\n
# time_pretransfer: %{time_pretransfer}\n
# time_redirect: %{time_redirect}\n
# time_starttransfer: %{time_starttransfer}\n
# ----------\n
# time_total: %{time_total}\n
```

### System Metrics

#### Container Resource Usage

```bash
# Monitor CPU and memory usage
docker stats postgres-backup-api

# Get detailed container info
docker inspect postgres-backup-api
```

#### Disk Usage

```bash
# Monitor backup storage usage
df -h /path/to/backups

# Monitor Docker disk usage
docker system df
```

#### Network I/O

```bash
# Monitor network traffic
docker stats --no-stream postgres-backup-api
```

### Storage Metrics

#### AWS S3 Monitoring

```bash
# Check bucket size
aws s3 ls s3://my-bucket --recursive --summarize

# Monitor S3 requests (requires CloudWatch)
aws cloudwatch get-metric-statistics \
  --namespace AWS/S3 \
  --metric-name NumberOfObjects \
  --start-time 2024-01-01T00:00:00Z \
  --end-time 2024-01-02T00:00:00Z \
  --period 3600 \
  --statistics Maximum \
  --dimensions Name=BucketName,Value=my-bucket
```

#### Google Cloud Storage Monitoring

```bash
# Check bucket size
gsutil du -s gs://my-bucket

# Monitor GCS metrics via Cloud Monitoring
gcloud monitoring metrics list --filter="resource.type=gcs_bucket"
```

#### Azure Storage Monitoring

```bash
# Check container size
az storage blob list \
  --account-name myaccount \
  --container-name mycontainer \
  --query "[].properties.contentLength" \
  --output tsv | awk '{sum+=$1} END {print sum/1024/1024 " MB"}'
```

## 🚨 Alerting Setup

### Log-Based Alerting

#### Failed Backup Alerts

```bash
# Script to check for failed backups
#!/bin/bash
FAILED_BACKUPS=$(docker-compose logs --since "1 hour ago" postgres-backup-api | grep -c "backup failed")

if [ "$FAILED_BACKUPS" -gt 0 ]; then
    echo "Alert: $FAILED_BACKUPS backup(s) failed in the last hour"
    # Send alert via email, Slack, PagerDuty, etc.
fi
```

#### Health Check Monitoring

```bash
#!/bin/bash
HEALTH_STATUS=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/api/health)

if [ "$HEALTH_STATUS" != "200" ]; then
    echo "Alert: Health check failed with status $HEALTH_STATUS"
    # Send alert
fi
```

### Prometheus & Grafana Setup

#### Prometheus Configuration

```yaml
# prometheus.yml
global:
  scrape_interval: 15s

scrape_configs:
  - job_name: 'postgres-backup-api'
    static_configs:
      - targets: ['localhost:3000']
    metrics_path: '/metrics' # Requires metrics endpoint
```

#### Custom Metrics Endpoint

Add a metrics endpoint to the API (requires code modification):

```typescript
// Add to Fastify app
app.get('/metrics', async (request, reply) => {
  const metrics = {
    backups_total: backupCount,
    backups_failed: failedBackupCount,
    backup_duration_seconds: lastBackupDuration,
    health_status: 1,
  };

  reply.send(metrics);
});
```

### Nagios/Icinga Monitoring

```bash
# Nagios check command
define command {
    command_name check_postgres_backup_api
    command_line $USER1$/check_http -H localhost -p 3000 -u /api/health -s '"status":"ok"'
}
```

## 📊 Log Management

### Log Levels

```bash
# Set log level via environment
NODE_ENV=development  # More verbose logging
NODE_ENV=production   # Less verbose logging
```

### Log Rotation

```bash
# Docker Compose log rotation
docker-compose logs --no-color postgres-backup-api > backup-api.log

# Rotate logs daily
logrotate -f /etc/logrotate.d/docker-postgres-backup
```

#### Logrotate Configuration

```bash
# /etc/logrotate.d/docker-postgres-backup
/var/log/docker/postgres-backup/*.log {
    daily
    rotate 30
    compress
    delaycompress
    missingok
    notifempty
    create 0644 root root
    postrotate
        docker-compose logs -f postgres-backup-api > /dev/null 2>&1 || true
    endscript
}
```

### Centralized Logging

#### ELK Stack (Elasticsearch, Logstash, Kibana)

```yaml
# docker-compose.yml for ELK
version: '3.8'
services:
  elasticsearch:
    image: docker.elastic.co/elasticsearch/elasticsearch:7.17.0
    # ... config

  logstash:
    image: docker.elastic.co/logstash/logstash:7.17.0
    volumes:
      - ./logstash.conf:/usr/share/logstash/pipeline/logstash.conf

  kibana:
    image: docker.elastic.co/kibana/kibana:7.17.0
    # ... config
```

#### Logstash Configuration

```conf
# logstash.conf
input {
  docker {
    docker_logs {
      include_containers => ["postgres-backup-api"]
    }
  }
}

filter {
  json {
    source => "message"
  }
}

output {
  elasticsearch {
    hosts => ["elasticsearch:9200"]
    index => "postgres-backup-%{+YYYY.MM.dd}"
  }
}
```

## 📈 Performance Monitoring

### Backup Performance Metrics

```bash
# Monitor backup sizes over time
du -sh /path/to/backups/* | sort -h

# Monitor backup frequency
find /path/to/backups -name "*.sql.gz" -mtime -1 | wc -l

# Monitor backup compression ratio
ls -lh /path/to/backups/*.sql.gz | awk '{print $5, $9}'
```

### Database Performance Impact

```sql
-- Monitor backup impact on database
SELECT
  client_addr,
  state,
  wait_event_type,
  wait_event,
  query_start,
  now() - query_start as duration
FROM pg_stat_activity
WHERE query LIKE '%pg_dump%'
ORDER BY query_start;
```

### Network Performance

```bash
# Monitor network throughput during backups
iftop -i eth0

# Monitor bandwidth usage
nload
```

## 🔍 Troubleshooting with Monitoring

### High Memory Usage

```bash
# Check memory usage
docker stats postgres-backup-api

# Check for memory leaks
docker-compose logs postgres-backup-api | grep "heap"

# Restart if necessary
docker-compose restart postgres-backup-api
```

### Slow Backups

**Debug Steps:**

1. Check database size and performance
2. Monitor network throughput
3. Check storage backend performance
4. Review backup compression settings

```bash
# Check database size
psql -c "SELECT pg_size_pretty(pg_database_size('mydb'));"

# Check network speed
speedtest-cli

# Check storage performance
# (Use cloud provider monitoring tools)
```

### Failed Health Checks

```bash
# Debug health check failures
curl -v http://localhost:3000/api/health

# Check container status
docker-compose ps

# Check container logs
docker-compose logs --tail=20 postgres-backup-api

# Restart if needed
docker-compose restart postgres-backup-api
```

## 📊 Dashboards

### Grafana Dashboard

```json
// Grafana dashboard JSON
{
  "dashboard": {
    "title": "PostgreSQL Backup API",
    "panels": [
      {
        "title": "Backup Success Rate",
        "type": "stat",
        "targets": [
          {
            "expr": "rate(backups_total[5m]) / rate(backups_total[5m]) * 100",
            "legendFormat": "Success Rate"
          }
        ]
      },
      {
        "title": "Backup Duration",
        "type": "graph",
        "targets": [
          {
            "expr": "backup_duration_seconds",
            "legendFormat": "Duration"
          }
        ]
      }
    ]
  }
}
```

### Custom Monitoring Script

```bash
#!/bin/bash
# backup-monitor.sh

API_URL="http://localhost:3000"
LOG_FILE="/var/log/backup-monitor.log"

# Check health
HEALTH=$(curl -s -w "%{http_code}" -o /dev/null $API_URL/api/health)
if [ "$HEALTH" != "200" ]; then
    echo "$(date): Health check failed - $HEALTH" >> $LOG_FILE
fi

# Check recent backups
RECENT_BACKUPS=$(find /path/to/backups -name "*.sql.gz" -mtime -1 | wc -l)
if [ "$RECENT_BACKUPS" -eq 0 ]; then
    echo "$(date): No backups in last 24 hours" >> $LOG_FILE
fi

# Check disk space
DISK_USAGE=$(df /path/to/backups | tail -1 | awk '{print $5}' | sed 's/%//')
if [ "$DISK_USAGE" -gt 90 ]; then
    echo "$(date): Disk usage high - $DISK_USAGE%" >> $LOG_FILE
fi
```

## 📋 Monitoring Checklist

### Basic Monitoring Setup

- [ ] Health check endpoints configured
- [ ] Docker health checks enabled
- [ ] Log rotation configured
- [ ] Basic alerting for failures
- [ ] Resource monitoring (CPU, memory, disk)

### Advanced Monitoring Setup

- [ ] Centralized logging configured
- [ ] Metrics collection (Prometheus)
- [ ] Dashboard visualization (Grafana)
- [ ] Performance monitoring
- [ ] Automated alerting rules

### Backup-Specific Monitoring

- [ ] Backup success/failure rates
- [ ] Backup duration trends
- [ ] Storage usage monitoring
- [ ] Database performance impact
- [ ] Backup file integrity checks

## 📚 Related Documentation

- [[Troubleshooting]] - Common issues and debugging
- [[Security Best Practices]] - Security monitoring
- [[Configuration Guide]] - Environment setup
- [[CI-CD]] - Deployment monitoring
