# Deployment Guide

## Overview

This guide covers deploying V-GREEN to production environments.

## Prerequisites

- Linux server (Ubuntu 22.04+ recommended)
- Docker 24+ and Docker Compose v2
- Domain name with SSL certificate
- PostgreSQL 16+ (or use Docker)
- Redis 7+ (or use Docker)

## Deployment Options

### Option 1: Docker (Recommended)

#### 1. Clone and configure

```bash
git clone https://github.com/vgreen/Smart-EV-Charging-Network-Management.git
cd Smart-EV-Charging-Network-Management

# Create .env file
cp .env.example .env
nano .env  # Configure your secrets
```

#### 2. Start services

```bash
# Start all services
docker compose up -d

# Check status
docker compose ps

# View logs
docker compose logs -f app
```

#### 3. Initialize database

```bash
# Run migrations
docker compose exec app npx prisma migrate deploy

# Seed database
docker compose exec app npx prisma db seed
```

#### 4. Configure SSL

```bash
# Install certbot
sudo apt install certbot

# Get certificate
sudo certbot certonly --standalone -d api.vgreen.vn

# Copy certificates
mkdir -p nginx/certs
cp /etc/letsencrypt/live/api.vgreen.vn/fullchain.pem nginx/certs/
cp /etc/letsencrypt/live/api.vgreen.vn/privkey.pem nginx/certs/

# Restart nginx
docker compose restart nginx
```

### Option 2: Manual Deployment

#### 1. Install dependencies

```bash
# Install Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PostgreSQL
sudo apt install postgresql-16

# Install Redis
sudo apt install redis-server
```

#### 2. Configure database

```bash
# Create database
sudo -u postgres createdb ev_charging

# Create user
sudo -u postgres psql -c "CREATE USER vgreen WITH PASSWORD 'your_password';"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE ev_charging TO vgreen;"

# Run migrations
npx prisma migrate deploy

# Seed database
npx prisma db seed
```

#### 3. Build and start

```bash
# Build
npm run build

# Start with PM2
npm install -g pm2
pm2 start npm --name "vgreen" -- start
pm2 save
pm2 startup
```

#### 4. Configure Nginx

```nginx
server {
    listen 80;
    server_name api.vgreen.vn;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name api.vgreen.vn;

    ssl_certificate /etc/letsencrypt/live/api.vgreen.vn/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.vgreen.vn/privkey.pem;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    location /ocpp {
        proxy_pass http://localhost:8080;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 86400;
    }
}
```

## Monitoring

### Prometheus + Grafana

```bash
# Access Grafana
http://your-server:3001
Username: admin
Password: (from GRAFANA_PASSWORD env)

# Access Prometheus
http://your-server:9090
```

### Health Checks

```bash
# Liveness
curl http://localhost:3000/api/health

# Readiness
curl http://localhost:3000/api/health/ready
```

## Backup

### Automated Backup

```bash
# Add to crontab
crontab -e

# Run daily at 2 AM
0 2 * * * /opt/vgreen/scripts/backup.sh
```

### Manual Backup

```bash
# PostgreSQL
pg_dump -h localhost -U vgreen ev_charging | gzip > backup_$(date +%Y%m%d).sql.gz

# Redis
redis-cli BGSAVE
cp /data/dump.rdb backup_redis_$(date +%Y%m%d).rdb
```

## Scaling

### Horizontal Scaling

```bash
# Scale app instances
docker compose up -d --scale app=3

# Update nginx upstream
# Add load balancing in nginx.conf
```

### Database Scaling

```yaml
# docker-compose.yml
db:
  image: postgres:16-alpine
  command: >
    postgres
    -c max_connections=200
    -c shared_buffers=256MB
    -c effective_cache_size=1GB
```

## Troubleshooting

### Common Issues

1. **Database connection refused**
   ```bash
   docker compose logs db
   docker compose exec db psql -U vgreen -d ev_charging
   ```

2. **Redis connection refused**
   ```bash
   docker compose logs redis
   docker compose exec redis redis-cli ping
   ```

3. **OCPP connection failed**
   ```bash
   docker compose logs ocpp
   curl http://localhost:8080/ocpp/health
   ```

### Logs

```bash
# App logs
docker compose logs -f app

# All services
docker compose logs -f

# Specific time range
docker compose logs --since 2024-01-01T00:00:00 app
```

## Security Checklist

- [ ] JWT_SECRET is at least 16 characters
- [ ] Database password is strong
- [ ] Redis is not exposed to public
- [ ] SSL certificate is valid
- [ ] Firewall is configured
- [ ] Regular backups are running
- [ ] Monitoring alerts are configured
- [ ] Log aggregation is set up
