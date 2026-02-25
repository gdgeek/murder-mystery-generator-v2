# Docker Setup Guide

## Overview

This project uses Docker and Docker Compose to orchestrate three services:
- **Backend**: Node.js + TypeScript application
- **MySQL**: Relational database for persistent storage
- **Redis**: In-memory cache for performance optimization

## Prerequisites

- Docker Engine 20.10+
- Docker Compose 2.0+

## Quick Start

1. **Copy environment file**:
   ```bash
   cp .env.example .env
   ```

2. **Edit `.env` file** with your configuration (optional, defaults work for development)

3. **Start all services**:
   ```bash
   docker-compose up -d
   ```

4. **Check service status**:
   ```bash
   docker-compose ps
   ```

5. **View logs**:
   ```bash
   docker-compose logs -f backend
   ```

6. **Stop all services**:
   ```bash
   docker-compose down
   ```

7. **Stop and remove volumes** (WARNING: deletes all data):
   ```bash
   docker-compose down -v
   ```

## Service URLs

- **Backend API**: http://localhost:3000
- **MySQL**: localhost:3306
- **Redis**: localhost:6379

## Database Initialization

The MySQL schema is automatically initialized on first startup using `backend/src/db/schema.sql`.

To manually run the schema:
```bash
docker-compose exec mysql mysql -u mmuser -pmmpassword murder_mystery < backend/src/db/schema.sql
```

## Development Workflow

### Backend Development

1. **Install dependencies locally** (for IDE support):
   ```bash
   cd backend
   npm install
   ```

2. **Run backend in development mode** (with hot reload):
   ```bash
   cd backend
   npm run dev
   ```

3. **Connect to local MySQL and Redis**:
   - Ensure MySQL and Redis are running via Docker Compose
   - Backend will connect to them automatically

### Rebuild Backend Image

After code changes:
```bash
docker-compose up -d --build backend
```

## Troubleshooting

### MySQL Connection Issues

Check MySQL is healthy:
```bash
docker-compose exec mysql mysqladmin ping -h localhost -u root -prootpassword
```

Connect to MySQL shell:
```bash
docker-compose exec mysql mysql -u mmuser -pmmpassword murder_mystery
```

### Redis Connection Issues

Check Redis is running:
```bash
docker-compose exec redis redis-cli ping
```

Connect to Redis CLI:
```bash
docker-compose exec redis redis-cli -a redispassword
```

### Backend Issues

View backend logs:
```bash
docker-compose logs -f backend
```

Restart backend:
```bash
docker-compose restart backend
```

### Clean Slate

Remove all containers, volumes, and images:
```bash
docker-compose down -v --rmi all
docker-compose up -d
```

## Production Deployment

1. **Set production environment variables** in `.env`:
   ```
   NODE_ENV=production
   MYSQL_ROOT_PASSWORD=<strong-password>
   MYSQL_PASSWORD=<strong-password>
   REDIS_PASSWORD=<strong-password>
   ```

2. **Use secrets management** for sensitive values (e.g., Docker Secrets, Kubernetes Secrets)

3. **Enable SSL/TLS** for MySQL and Redis connections

4. **Configure backup strategy** for MySQL data volume

5. **Set up monitoring** (e.g., Prometheus, Grafana)

## CI/CD Integration

GitHub Actions workflow (`.github/workflows/ci.yml`) automatically:
- Runs tests with MySQL and Redis services
- Builds Docker image
- Pushes to GitHub Container Registry (on main branch)

To pull the latest image:
```bash
docker pull ghcr.io/<your-org>/murder-mystery-generator:main
```

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                     Docker Network                       │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │   Backend    │  │    MySQL     │  │    Redis     │  │
│  │  (Node.js)   │──│  (Database)  │  │   (Cache)    │  │
│  │   Port 3000  │  │   Port 3306  │  │   Port 6379  │  │
│  └──────────────┘  └──────────────┘  └──────────────┘  │
│         │                  │                  │          │
└─────────┼──────────────────┼──────────────────┼──────────┘
          │                  │                  │
          └──────────────────┴──────────────────┘
                    Host Machine
```

## Health Checks

All services have health checks configured:
- **MySQL**: `mysqladmin ping`
- **Redis**: `redis-cli ping`
- **Backend**: HTTP GET `/health`

Docker Compose waits for MySQL and Redis to be healthy before starting the backend.

## Volumes

- `mysql_data`: Persists MySQL database files
- `redis_data`: Persists Redis snapshots (optional, Redis is primarily in-memory)

## Network

All services communicate via the `murder-mystery-network` bridge network.
