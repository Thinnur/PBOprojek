# TaskFlow Pro Deployment Guide

This guide covers deploying TaskFlow Pro to various environments, from development to production.

## Table of Contents

- [Prerequisites](#prerequisites)
- [Environment Setup](#environment-setup)
- [Development Deployment](#development-deployment)
- [Staging Deployment](#staging-deployment)
- [Production Deployment](#production-deployment)
- [Docker Deployment](#docker-deployment)
- [Kubernetes Deployment](#kubernetes-deployment)
- [Monitoring and Logging](#monitoring-and-logging)
- [Backup and Recovery](#backup-and-recovery)
- [Security Considerations](#security-considerations)
- [Troubleshooting](#troubleshooting)

## Prerequisites

### System Requirements

- **CPU**: 2+ cores (4+ for production)
- **RAM**: 4GB+ (8GB+ for production)
- **Storage**: 20GB+ (50GB+ for production)
- **OS**: Linux (Ubuntu 20.04+ recommended)

### Software Requirements

- **Docker**: 20.10+
- **Docker Compose**: 2.0+
- **Node.js**: 18+ (for development)
- **PostgreSQL**: 14+
- **Redis**: 6+
- **Nginx**: 1.18+ (for production)

### Cloud Services (Optional)

- **AWS**: EC2, RDS, ElastiCache, S3, CloudFront
- **Google Cloud**: Compute Engine, Cloud SQL, Memorystore, Cloud Storage
- **Azure**: Virtual Machines, Azure Database, Redis Cache, Blob Storage

## Environment Setup

### Environment Variables

Create environment-specific `.env` files:

#### Development (.env.development)
```bash
NODE_ENV=development
DATABASE_URL=postgresql://taskflow_user:taskflow_password@localhost:5432/taskflow_pro
REDIS_URL=redis://localhost:6379
JWT_SECRET=dev-secret-key-change-in-production
CORS_ORIGINS=http://localhost:3000,http://localhost:3001
```

#### Staging (.env.staging)
```bash
NODE_ENV=staging
DATABASE_URL=postgresql://taskflow_user:password@staging-db:5432/taskflow_pro
REDIS_URL=redis://staging-redis:6379
JWT_SECRET=staging-secret-key
CORS_ORIGINS=https://staging.taskflowpro.com
```

#### Production (.env.production)
```bash
NODE_ENV=production
DATABASE_URL=postgresql://taskflow_user:secure_password@prod-db:5432/taskflow_pro
REDIS_URL=redis://prod-redis:6379
JWT_SECRET=your-super-secure-production-jwt-secret
CORS_ORIGINS=https://taskflowpro.com,https://app.taskflowpro.com
```

### SSL Certificates

For production, obtain SSL certificates:

```bash
# Using Let's Encrypt
sudo certbot --nginx -d taskflowpro.com -d www.taskflowpro.com

# Or using self-signed for development
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout nginx/ssl/nginx.key -out nginx/ssl/nginx.crt
```

## Development Deployment

### Local Development

1. **Clone the repository:**
```bash
git clone https://github.com/taskflow/taskflow-pro.git
cd taskflow-pro
```

2. **Run setup script:**
```bash
chmod +x scripts/dev-setup.sh
./scripts/dev-setup.sh
```

3. **Start services:**
```bash
docker-compose up -d
```

4. **Access the application:**
- Frontend: http://localhost:3000
- API Gateway: http://localhost:8000
- API Docs: http://localhost:8000/api-docs

### Development with Hot Reload

```bash
# Terminal 1: Start backend services
docker-compose up -d postgres redis

# Terminal 2: Start API Gateway
cd backend/api-gateway
npm run dev

# Terminal 3: Start Auth Service
cd backend/auth-service
npm run dev

# Terminal 4: Start Task Service
cd backend/task-service
npm run dev

# Terminal 5: Start Frontend
cd frontend
npm run dev
```

## Staging Deployment

### Docker Compose Staging

1. **Create staging configuration:**
```bash
cp docker-compose.yml docker-compose.staging.yml
```

2. **Update staging compose file:**
```yaml
version: '3.8'
services:
  postgres:
    image: postgres:14-alpine
    environment:
      POSTGRES_DB: taskflow_pro_staging
      POSTGRES_USER: taskflow_user
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - postgres_staging_data:/var/lib/postgresql/data
    networks:
      - taskflow-staging-network

  redis:
    image: redis:7-alpine
    volumes:
      - redis_staging_data:/data
    networks:
      - taskflow-staging-network

  api-gateway:
    build:
      context: ./backend/api-gateway
      dockerfile: Dockerfile.staging
    environment:
      NODE_ENV: staging
      DATABASE_URL: postgresql://taskflow_user:${DB_PASSWORD}@postgres:5432/taskflow_pro_staging
    networks:
      - taskflow-staging-network

  # ... other services
```

3. **Deploy to staging:**
```bash
docker-compose -f docker-compose.staging.yml up -d --build
```

### Staging with CI/CD

Create `.github/workflows/staging.yml`:

```yaml
name: Deploy to Staging

on:
  push:
    branches: [develop]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Set up Docker Buildx
        uses: docker/setup-buildx-action@v2
      
      - name: Build and push images
        uses: docker/build-push-action@v4
        with:
          context: .
          push: true
          tags: taskflow/staging:latest
      
      - name: Deploy to staging server
        run: |
          ssh user@staging-server "cd /opt/taskflow && \
          docker-compose -f docker-compose.staging.yml pull && \
          docker-compose -f docker-compose.staging.yml up -d"
```

## Production Deployment

### Production Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Load Balancer │    │   CDN/CloudFront│    │   Monitoring    │
│   (Nginx/ALB)   │    │                 │    │   (Prometheus)  │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         ▼                       ▼                       ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   API Gateway   │    │   Frontend      │    │   Logging       │
│   (Auto-scaling)│    │   (S3/CloudFront)│   │   (ELK Stack)   │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │
         ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Auth Service  │    │   Task Service  │    │   File Service  │
│   (Microservice)│    │   (Microservice)│    │   (Microservice)│
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         └───────────────────────┼───────────────────────┘
                                 ▼
                    ┌─────────────────┐    ┌─────────────────┐
                    │   PostgreSQL    │    │   Redis         │
                    │   (RDS/CloudSQL)│    │   (ElastiCache) │
                    └─────────────────┘    └─────────────────┘
```

### Production Docker Compose

```yaml
version: '3.8'

services:
  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf
      - ./nginx/ssl:/etc/nginx/ssl
      - ./logs/nginx:/var/log/nginx
    depends_on:
      - api-gateway
      - frontend
    networks:
      - taskflow-network

  api-gateway:
    build:
      context: ./backend/api-gateway
      dockerfile: Dockerfile.production
    environment:
      NODE_ENV: production
      DATABASE_URL: ${DATABASE_URL}
      REDIS_URL: ${REDIS_URL}
      JWT_SECRET: ${JWT_SECRET}
    deploy:
      replicas: 3
      resources:
        limits:
          cpus: '1'
          memory: 1G
        reservations:
          cpus: '0.5'
          memory: 512M
    networks:
      - taskflow-network

  auth-service:
    build:
      context: ./backend/auth-service
      dockerfile: Dockerfile.production
    environment:
      NODE_ENV: production
      DATABASE_URL: ${DATABASE_URL}
      REDIS_URL: ${REDIS_URL}
      JWT_SECRET: ${JWT_SECRET}
    deploy:
      replicas: 2
    networks:
      - taskflow-network

  task-service:
    build:
      context: ./backend/task-service
      dockerfile: Dockerfile.production
    environment:
      NODE_ENV: production
      DATABASE_URL: ${DATABASE_URL}
      REDIS_URL: ${REDIS_URL}
    deploy:
      replicas: 3
    networks:
      - taskflow-network

  notification-service:
    build:
      context: ./backend/notification-service
      dockerfile: Dockerfile.production
    environment:
      NODE_ENV: production
      REDIS_URL: ${REDIS_URL}
    deploy:
      replicas: 2
    networks:
      - taskflow-network

  file-service:
    build:
      context: ./backend/file-service
      dockerfile: Dockerfile.production
    environment:
      NODE_ENV: production
      AWS_ACCESS_KEY_ID: ${AWS_ACCESS_KEY_ID}
      AWS_SECRET_ACCESS_KEY: ${AWS_SECRET_ACCESS_KEY}
      AWS_REGION: ${AWS_REGION}
      AWS_S3_BUCKET: ${AWS_S3_BUCKET}
    deploy:
      replicas: 2
    networks:
      - taskflow-network

  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile.production
    environment:
      NODE_ENV: production
      REACT_APP_API_URL: ${API_URL}
    deploy:
      replicas: 2
    networks:
      - taskflow-network

  prometheus:
    image: prom/prometheus
    ports:
      - "9090:9090"
    volumes:
      - ./monitoring/prometheus.yml:/etc/prometheus/prometheus.yml
    networks:
      - taskflow-network

  grafana:
    image: grafana/grafana
    ports:
      - "3001:3000"
    environment:
      GF_SECURITY_ADMIN_PASSWORD: ${GRAFANA_PASSWORD}
    volumes:
      - grafana_data:/var/lib/grafana
    networks:
      - taskflow-network

networks:
  taskflow-network:
    driver: overlay

volumes:
  grafana_data:
```

### Production Nginx Configuration

```nginx
# nginx/nginx.conf
events {
    worker_connections 1024;
}

http {
    upstream api_gateway {
        server api-gateway:8000;
    }

    upstream frontend {
        server frontend:3000;
    }

    # Rate limiting
    limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;
    limit_req_zone $binary_remote_addr zone=login:10m rate=1r/s;

    # Gzip compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/plain text/css text/xml text/javascript application/javascript application/xml+rss application/json;

    # Security headers
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains";

    server {
        listen 80;
        server_name taskflowpro.com www.taskflowpro.com;
        return 301 https://$server_name$request_uri;
    }

    server {
        listen 443 ssl http2;
        server_name taskflowpro.com www.taskflowpro.com;

        ssl_certificate /etc/nginx/ssl/nginx.crt;
        ssl_certificate_key /etc/nginx/ssl/nginx.key;
        ssl_protocols TLSv1.2 TLSv1.3;
        ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512:ECDHE-RSA-AES256-GCM-SHA384:DHE-RSA-AES256-GCM-SHA384;
        ssl_prefer_server_ciphers off;

        # API routes
        location /api/ {
            limit_req zone=api burst=20 nodelay;
            proxy_pass http://api_gateway;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        # Auth routes with stricter rate limiting
        location /api/auth/login {
            limit_req zone=login burst=5 nodelay;
            proxy_pass http://api_gateway;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        # Frontend routes
        location / {
            proxy_pass http://frontend;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        # Health check
        location /health {
            access_log off;
            return 200 "healthy\n";
            add_header Content-Type text/plain;
        }
    }
}
```

## Docker Deployment

### Production Dockerfile Examples

#### API Gateway (Dockerfile.production)
```dockerfile
FROM node:18-alpine AS builder

WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production

COPY . .
RUN npm run build

FROM node:18-alpine AS production

WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY package*.json ./

RUN addgroup -g 1001 -S nodejs
RUN adduser -S nodejs -u 1001

USER nodejs

EXPOSE 8000
CMD ["node", "dist/index.js"]
```

#### Frontend (Dockerfile.production)
```dockerfile
FROM node:18-alpine AS builder

WORKDIR /app
COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:alpine AS production

COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx/nginx.conf /etc/nginx/nginx.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
```

### Docker Swarm Deployment

```bash
# Initialize swarm
docker swarm init

# Deploy stack
docker stack deploy -c docker-compose.production.yml taskflow

# Check services
docker service ls

# Scale services
docker service scale taskflow_api-gateway=5
```

## Kubernetes Deployment

### Kubernetes Manifests

#### Namespace
```yaml
# k8s/namespace.yaml
apiVersion: v1
kind: Namespace
metadata:
  name: taskflow-pro
```

#### ConfigMap
```yaml
# k8s/configmap.yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: taskflow-config
  namespace: taskflow-pro
data:
  NODE_ENV: "production"
  CORS_ORIGINS: "https://taskflowpro.com"
  LOG_LEVEL: "info"
```

#### Secret
```yaml
# k8s/secret.yaml
apiVersion: v1
kind: Secret
metadata:
  name: taskflow-secrets
  namespace: taskflow-pro
type: Opaque
data:
  JWT_SECRET: <base64-encoded-jwt-secret>
  DATABASE_URL: <base64-encoded-database-url>
  REDIS_URL: <base64-encoded-redis-url>
```

#### Deployment
```yaml
# k8s/api-gateway-deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api-gateway
  namespace: taskflow-pro
spec:
  replicas: 3
  selector:
    matchLabels:
      app: api-gateway
  template:
    metadata:
      labels:
        app: api-gateway
    spec:
      containers:
      - name: api-gateway
        image: taskflow/api-gateway:latest
        ports:
        - containerPort: 8000
        env:
        - name: NODE_ENV
          valueFrom:
            configMapKeyRef:
              name: taskflow-config
              key: NODE_ENV
        - name: JWT_SECRET
          valueFrom:
            secretKeyRef:
              name: taskflow-secrets
              key: JWT_SECRET
        resources:
          requests:
            memory: "256Mi"
            cpu: "250m"
          limits:
            memory: "512Mi"
            cpu: "500m"
        livenessProbe:
          httpGet:
            path: /health
            port: 8000
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /health/ready
            port: 8000
          initialDelaySeconds: 5
          periodSeconds: 5
```

#### Service
```yaml
# k8s/api-gateway-service.yaml
apiVersion: v1
kind: Service
metadata:
  name: api-gateway-service
  namespace: taskflow-pro
spec:
  selector:
    app: api-gateway
  ports:
  - protocol: TCP
    port: 80
    targetPort: 8000
  type: ClusterIP
```

#### Ingress
```yaml
# k8s/ingress.yaml
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: taskflow-ingress
  namespace: taskflow-pro
  annotations:
    kubernetes.io/ingress.class: nginx
    cert-manager.io/cluster-issuer: letsencrypt-prod
    nginx.ingress.kubernetes.io/ssl-redirect: "true"
    nginx.ingress.kubernetes.io/rate-limit: "100"
spec:
  tls:
  - hosts:
    - taskflowpro.com
    - www.taskflowpro.com
    secretName: taskflow-tls
  rules:
  - host: taskflowpro.com
    http:
      paths:
      - path: /api
        pathType: Prefix
        backend:
          service:
            name: api-gateway-service
            port:
              number: 80
      - path: /
        pathType: Prefix
        backend:
          service:
            name: frontend-service
            port:
              number: 80
```

### Deploy to Kubernetes

```bash
# Apply manifests
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/configmap.yaml
kubectl apply -f k8s/secret.yaml
kubectl apply -f k8s/

# Check deployment
kubectl get pods -n taskflow-pro
kubectl get services -n taskflow-pro
kubectl get ingress -n taskflow-pro

# View logs
kubectl logs -f deployment/api-gateway -n taskflow-pro
```

## Monitoring and Logging

### Prometheus Configuration

```yaml
# monitoring/prometheus.yml
global:
  scrape_interval: 15s

scrape_configs:
  - job_name: 'api-gateway'
    static_configs:
      - targets: ['api-gateway:8000']
    metrics_path: '/metrics'

  - job_name: 'auth-service'
    static_configs:
      - targets: ['auth-service:3001']
    metrics_path: '/metrics'

  - job_name: 'task-service'
    static_configs:
      - targets: ['task-service:3002']
    metrics_path: '/metrics'
```

### Grafana Dashboards

Create dashboards for:
- API response times
- Error rates
- Database performance
- System resources
- User activity

### ELK Stack for Logging

```yaml
# docker-compose.logging.yml
version: '3.8'
services:
  elasticsearch:
    image: docker.elastic.co/elasticsearch/elasticsearch:8.0.0
    environment:
      - discovery.type=single-node
    volumes:
      - elasticsearch_data:/usr/share/elasticsearch/data

  logstash:
    image: docker.elastic.co/logstash/logstash:8.0.0
    volumes:
      - ./logstash/pipeline:/usr/share/logstash/pipeline

  kibana:
    image: docker.elastic.co/kibana/kibana:8.0.0
    ports:
      - "5601:5601"
    depends_on:
      - elasticsearch
```

## Backup and Recovery

### Database Backup

```bash
#!/bin/bash
# scripts/backup.sh

DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/backups"
DB_NAME="taskflow_pro"

# Create backup
pg_dump $DATABASE_URL > $BACKUP_DIR/backup_$DATE.sql

# Compress backup
gzip $BACKUP_DIR/backup_$DATE.sql

# Upload to S3
aws s3 cp $BACKUP_DIR/backup_$DATE.sql.gz s3://taskflow-backups/

# Clean old backups (keep 30 days)
find $BACKUP_DIR -name "backup_*.sql.gz" -mtime +30 -delete
```

### Automated Backup with Cron

```bash
# Add to crontab
0 2 * * * /opt/taskflow/scripts/backup.sh
```

### Recovery Process

```bash
# Restore from backup
gunzip -c backup_20240101_020000.sql.gz | psql $DATABASE_URL
```

## Security Considerations

### Security Headers

```nginx
# Add to nginx configuration
add_header X-Frame-Options DENY;
add_header X-Content-Type-Options nosniff;
add_header X-XSS-Protection "1; mode=block";
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains";
add_header Referrer-Policy "strict-origin-when-cross-origin";
add_header Permissions-Policy "geolocation=(), microphone=(), camera=()";
```

### Network Security

```bash
# Configure firewall
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw deny 3306/tcp  # MySQL
ufw deny 5432/tcp  # PostgreSQL
ufw enable
```

### SSL/TLS Configuration

```nginx
# Modern SSL configuration
ssl_protocols TLSv1.2 TLSv1.3;
ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512;
ssl_prefer_server_ciphers off;
ssl_session_cache shared:SSL:10m;
ssl_session_timeout 10m;
```

## Troubleshooting

### Common Issues

#### Service Won't Start
```bash
# Check logs
docker-compose logs service-name

# Check resource usage
docker stats

# Restart service
docker-compose restart service-name
```

#### Database Connection Issues
```bash
# Test database connection
psql $DATABASE_URL -c "SELECT 1;"

# Check database status
docker-compose exec postgres pg_isready
```

#### Memory Issues
```bash
# Check memory usage
free -h
docker stats

# Increase swap if needed
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
```

### Performance Tuning

#### Database Optimization
```sql
-- Analyze tables
ANALYZE;

-- Check slow queries
SELECT query, calls, total_time, mean_time
FROM pg_stat_statements
ORDER BY mean_time DESC
LIMIT 10;
```

#### Application Optimization
```bash
# Enable Node.js profiling
NODE_OPTIONS="--prof" npm start

# Monitor with clinic
npm install -g clinic
clinic doctor -- node app.js
```

### Health Checks

```bash
# Check all services
curl -f http://localhost:8000/health

# Check individual services
curl -f http://localhost:3001/health
curl -f http://localhost:3002/health
curl -f http://localhost:3003/health
```

## Support

For deployment support:

- **Documentation**: https://docs.taskflowpro.com/deployment
- **Email**: deployment-support@taskflowpro.com
- **GitHub Issues**: https://github.com/taskflow/taskflow-pro/issues