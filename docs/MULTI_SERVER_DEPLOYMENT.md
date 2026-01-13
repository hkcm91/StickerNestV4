# Multi-Server Deployment Guide

This guide explains how to deploy StickerNest with horizontal scaling support for real-time collaboration.

## Overview

StickerNest supports multi-server deployments using Redis as the pub/sub backbone for cross-instance communication. This enables:

- **Real-time collaboration** across multiple server instances
- **Load balancing** for WebSocket connections
- **High availability** with automatic failover
- **Horizontal scaling** for handling more concurrent users

## Architecture

```
                    ┌──────────────┐
                    │   Load       │
                    │   Balancer   │
                    └──────┬───────┘
                           │
          ┌────────────────┼────────────────┐
          │                │                │
    ┌─────▼─────┐    ┌─────▼─────┐    ┌─────▼─────┐
    │  Server 1 │    │  Server 2 │    │  Server 3 │
    │  (WS/API) │    │  (WS/API) │    │  (WS/API) │
    └─────┬─────┘    └─────┬─────┘    └─────┬─────┘
          │                │                │
          └────────────────┼────────────────┘
                           │
                    ┌──────▼───────┐
                    │    Redis     │
                    │  (Pub/Sub)   │
                    └──────────────┘
                           │
                    ┌──────▼───────┐
                    │  PostgreSQL  │
                    │  (Supabase)  │
                    └──────────────┘
```

## Configuration

### Environment Variables

```bash
# Enable distributed mode
SCALING_MODE=distributed

# Redis connection URL
REDIS_URL=redis://your-redis-host:6379

# Optional: Redis password
REDIS_URL=redis://:password@your-redis-host:6379

# Optional: Redis TLS
REDIS_URL=rediss://your-redis-host:6379
```

### Auto-Detection

If `SCALING_MODE` is not set, the system auto-detects based on the Redis URL:
- URLs with `localhost` or `127.0.0.1` → Local mode
- Remote Redis URLs → Distributed mode

## Components

### 1. Pub/Sub Adapter

Handles cross-instance message broadcasting:

```typescript
// The system automatically selects the appropriate adapter
import { getPubSubAdapter } from './lib/pubsub';

const pubsub = await getPubSubAdapter();
await pubsub.publish('canvas:123', { type: 'widget:update', ... });
```

### 2. Scalable WebSocket Server

The `ScalableCanvasWebSocketServer` automatically:
- Broadcasts messages to local clients
- Publishes to Redis for cross-instance sync
- Receives remote messages and delivers to local clients

### 3. Health Endpoints

Monitor your deployment with Kubernetes-compatible endpoints:

```bash
# Basic health check
GET /api/health

# Detailed status with all components
GET /api/health/detailed

# Scaling configuration
GET /api/health/scaling

# Readiness probe (checks Redis in distributed mode)
GET /api/health/ready

# Liveness probe
GET /api/health/live
```

## Kubernetes Deployment

### Example Deployment

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: stickernest-api
spec:
  replicas: 3
  selector:
    matchLabels:
      app: stickernest
  template:
    spec:
      containers:
      - name: api
        image: stickernest:latest
        ports:
        - containerPort: 3001
        env:
        - name: SCALING_MODE
          value: "distributed"
        - name: REDIS_URL
          valueFrom:
            secretKeyRef:
              name: stickernest-secrets
              key: redis-url
        readinessProbe:
          httpGet:
            path: /api/health/ready
            port: 3001
          initialDelaySeconds: 5
          periodSeconds: 10
        livenessProbe:
          httpGet:
            path: /api/health/live
            port: 3001
          initialDelaySeconds: 10
          periodSeconds: 30
```

### WebSocket Sticky Sessions

For WebSocket connections, configure your load balancer for sticky sessions:

```yaml
# Nginx Ingress example
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  annotations:
    nginx.ingress.kubernetes.io/affinity: "cookie"
    nginx.ingress.kubernetes.io/session-cookie-name: "SERVERID"
    nginx.ingress.kubernetes.io/upstream-hash-by: "$remote_addr"
```

## Docker Compose Example

```yaml
version: '3.8'

services:
  api-1:
    build: .
    environment:
      - SCALING_MODE=distributed
      - REDIS_URL=redis://redis:6379
    depends_on:
      - redis
      - postgres

  api-2:
    build: .
    environment:
      - SCALING_MODE=distributed
      - REDIS_URL=redis://redis:6379
    depends_on:
      - redis
      - postgres

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
    depends_on:
      - api-1
      - api-2
```

## Monitoring

### Server Statistics

Each server instance exposes statistics:

```bash
GET /api/stats
```

Response includes:
- Active WebSocket connections
- Room counts per canvas
- Queue statistics
- Memory usage

### Redis Pub/Sub Channels

Monitor Redis channels:

```bash
redis-cli psubscribe 'stickernest:pubsub:*'
```

Channel patterns:
- `stickernest:pubsub:canvas:*` - Canvas collaboration messages
- `stickernest:queue:*` - Background job queues
- `stickernest:cache:*` - Distributed cache

## Troubleshooting

### Common Issues

1. **Messages not syncing across servers**
   - Check Redis connectivity: `redis-cli ping`
   - Verify `REDIS_URL` environment variable
   - Check `/api/health/scaling` for adapter status

2. **High latency on collaboration**
   - Check Redis latency: `redis-cli --latency`
   - Consider Redis Cluster for larger deployments
   - Enable Redis persistence if needed

3. **Connection drops during deployment**
   - Use rolling deployments
   - Configure proper health check timings
   - Implement client-side reconnection (already built-in)

### Debug Logging

Enable verbose logging:

```bash
DEBUG=stickernest:* npm start
```

## Performance Tuning

### Redis Configuration

```conf
# redis.conf
maxclients 10000
tcp-backlog 511
timeout 0
tcp-keepalive 300
```

### Node.js Settings

```bash
# Increase event loop capacity
UV_THREADPOOL_SIZE=16

# Memory limits
NODE_OPTIONS="--max-old-space-size=4096"
```

## Security Considerations

1. **Redis Authentication**: Always use a password in production
2. **TLS**: Use `rediss://` for encrypted connections
3. **Network Isolation**: Keep Redis in a private network
4. **Access Control**: Use Redis ACLs for fine-grained permissions
