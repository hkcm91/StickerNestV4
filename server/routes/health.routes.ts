/**
 * Health Check Routes
 * Endpoints for monitoring server health, scaling status, and collaboration metrics
 */

import { Router, Request, Response } from 'express';
import { getScalingConfig, getScalingMode } from '../config/scaling.js';
import { getPubSubAdapter } from '../lib/pubsub/index.js';

const router = Router();

/**
 * Basic health check
 * GET /health
 */
router.get('/', (_req: Request, res: Response) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

/**
 * Detailed health check with component status
 * GET /health/detailed
 */
router.get('/detailed', async (_req: Request, res: Response) => {
  const scalingConfig = getScalingConfig();
  const components: Record<string, { status: string; details?: Record<string, unknown> }> = {};

  // Check pub/sub adapter
  try {
    const pubsub = await getPubSubAdapter();
    components.pubsub = {
      status: pubsub.isReady() ? 'healthy' : 'degraded',
      details: {
        adapter: pubsub.getName(),
        ready: pubsub.isReady(),
      },
    };
  } catch {
    components.pubsub = {
      status: 'unhealthy',
      details: { error: 'Failed to get adapter' },
    };
  }

  // Database check would go here
  components.database = {
    status: 'healthy', // Would check actual DB connection
  };

  // Overall status
  const overallStatus = Object.values(components).every(c => c.status === 'healthy')
    ? 'healthy'
    : Object.values(components).some(c => c.status === 'unhealthy')
      ? 'unhealthy'
      : 'degraded';

  res.json({
    status: overallStatus,
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    scaling: {
      mode: scalingConfig.mode,
      features: scalingConfig.features,
    },
    components,
    memory: {
      heapUsed: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
      heapTotal: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),
      rss: Math.round(process.memoryUsage().rss / 1024 / 1024),
    },
  });
});

/**
 * Scaling status
 * GET /health/scaling
 */
router.get('/scaling', (_req: Request, res: Response) => {
  const config = getScalingConfig();

  res.json({
    mode: config.mode,
    adapters: {
      pubsub: config.pubsub.adapter,
      queue: config.queue.adapter,
      cache: config.cache.adapter,
    },
    features: config.features,
    environment: {
      scalingMode: process.env.SCALING_MODE || 'auto',
      redisConfigured: !!process.env.REDIS_URL,
    },
  });
});

/**
 * Readiness check (for Kubernetes/Docker)
 * GET /health/ready
 */
router.get('/ready', async (_req: Request, res: Response) => {
  const mode = getScalingMode();

  // In distributed mode, verify Redis is connected
  if (mode === 'distributed') {
    try {
      const pubsub = await getPubSubAdapter();
      if (!pubsub.isReady()) {
        res.status(503).json({
          ready: false,
          reason: 'PubSub adapter not ready',
        });
        return;
      }
    } catch {
      res.status(503).json({
        ready: false,
        reason: 'Failed to check PubSub adapter',
      });
      return;
    }
  }

  res.json({
    ready: true,
    mode,
    timestamp: new Date().toISOString(),
  });
});

/**
 * Liveness check (for Kubernetes/Docker)
 * GET /health/live
 */
router.get('/live', (_req: Request, res: Response) => {
  res.json({
    alive: true,
    timestamp: new Date().toISOString(),
  });
});

/**
 * Dev status endpoint for developer dashboard
 * GET /health/dev
 */
router.get('/dev', async (_req: Request, res: Response) => {
  const scalingConfig = getScalingConfig();

  // Collect comprehensive dev stats
  const devStatus = {
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),

    // Server info
    server: {
      nodeVersion: process.version,
      platform: process.platform,
      pid: process.pid,
      scalingMode: scalingConfig.mode,
    },

    // Memory
    memory: {
      heapUsed: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
      heapTotal: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),
      rss: Math.round(process.memoryUsage().rss / 1024 / 1024),
      external: Math.round(process.memoryUsage().external / 1024 / 1024),
    },

    // Adapters status
    adapters: {
      pubsub: scalingConfig.pubsub.adapter,
      queue: scalingConfig.queue.adapter,
      cache: scalingConfig.cache.adapter,
    },

    // Features enabled
    features: scalingConfig.features,

    // Environment indicators
    environment: {
      nodeEnv: process.env.NODE_ENV || 'development',
      scalingMode: process.env.SCALING_MODE || 'auto',
      redisConfigured: !!process.env.REDIS_URL,
      stripeConfigured: !!process.env.STRIPE_SECRET_KEY,
      storageConfigured: !!process.env.STORAGE_ACCESS_KEY_ID,
      aiConfigured: !!(process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY),
    },

    // CPU usage (snapshot)
    cpu: process.cpuUsage(),
  };

  res.json(devStatus);
});

export default router;
