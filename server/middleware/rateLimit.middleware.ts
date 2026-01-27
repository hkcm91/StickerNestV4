import rateLimit, { RateLimitRequestHandler, Options, Store } from 'express-rate-limit';
import { Request, Response } from 'express';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

/**
 * Redis store for distributed rate limiting
 * Falls back to memory store if Redis is unavailable
 */
let redisStore: Store | undefined;

/**
 * Initialize Redis store for rate limiting (call once at startup)
 */
export async function initRateLimitStore(): Promise<void> {
  if (env.REDIS_URL && env.SCALING_MODE === 'distributed') {
    try {
      // Dynamic import to avoid issues when Redis is not needed
      // @ts-expect-error - rate-limit-redis types may not be installed
      const { RedisStore } = await import('rate-limit-redis');
      const { createClient } = await import('redis');

      const client = createClient({ url: env.REDIS_URL });
      await client.connect();

      redisStore = new RedisStore({
        sendCommand: (...args: string[]) => client.sendCommand(args),
        prefix: 'stickernest:rl:',
      });

      logger.info('Rate limiting using Redis store');
    } catch (error) {
      logger.warn({ error }, 'Failed to initialize Redis rate limit store, using memory');
    }
  } else {
    logger.info('Rate limiting using memory store (local mode)');
  }
}

/**
 * Key generator - uses user ID if authenticated, IP otherwise
 */
function keyGenerator(req: Request): string {
  if (req.user?.userId) {
    return `user:${req.user.userId}`;
  }
  return `ip:${req.ip || req.socket.remoteAddress || 'unknown'}`;
}

/**
 * Default rate limit options
 */
function getDefaultOptions(): Partial<Options> {
  return {
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.RATE_LIMIT_MAX_REQUESTS,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator,
    // Use Redis store if initialized, otherwise memory (default)
    ...(redisStore ? { store: redisStore } : {}),
    handler: (req: Request, res: Response) => {
      logger.warn({
        key: keyGenerator(req),
        path: req.path,
      }, 'Rate limit exceeded');
      res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests, please try again later',
          retryAfter: Math.ceil(env.RATE_LIMIT_WINDOW_MS / 1000),
        },
      });
    },
    skip: (req: Request) => {
      // Skip rate limiting for health checks
      return req.path === '/health' || req.path === '/api/health';
    },
  };
}

/**
 * Default rate limiter for general API endpoints
 */
export function getDefaultLimiter(): RateLimitRequestHandler {
  return rateLimit(getDefaultOptions());
}

/**
 * Strict rate limiter for authentication endpoints
 * 5 requests per minute
 */
export function getAuthLimiter(): RateLimitRequestHandler {
  return rateLimit({
    ...getDefaultOptions(),
    windowMs: 60 * 1000, // 1 minute
    max: 5,
    message: 'Too many authentication attempts, please try again later',
    handler: (req: Request, res: Response) => {
      logger.warn({
        key: keyGenerator(req),
        path: req.path,
      }, 'Auth rate limit exceeded');
      res.status(429).json({
        success: false,
        error: {
          code: 'AUTH_RATE_LIMIT_EXCEEDED',
          message: 'Too many authentication attempts, please try again later',
          retryAfter: 60,
        },
      });
    },
  });
}

/**
 * AI generation rate limiter
 * 10 requests per minute for AI operations
 */
export function getAiLimiter(): RateLimitRequestHandler {
  return rateLimit({
    ...getDefaultOptions(),
    windowMs: 60 * 1000, // 1 minute
    max: 10,
    handler: (req: Request, res: Response) => {
      logger.warn({
        key: keyGenerator(req),
        path: req.path,
      }, 'AI rate limit exceeded');
      res.status(429).json({
        success: false,
        error: {
          code: 'AI_RATE_LIMIT_EXCEEDED',
          message: 'Too many AI generation requests, please try again later',
          retryAfter: 60,
        },
      });
    },
  });
}

/**
 * Upload rate limiter
 * 30 uploads per minute
 */
export function getUploadLimiter(): RateLimitRequestHandler {
  return rateLimit({
    ...getDefaultOptions(),
    windowMs: 60 * 1000, // 1 minute
    max: 30,
    handler: (req: Request, res: Response) => {
      logger.warn({
        key: keyGenerator(req),
        path: req.path,
      }, 'Upload rate limit exceeded');
      res.status(429).json({
        success: false,
        error: {
          code: 'UPLOAD_RATE_LIMIT_EXCEEDED',
          message: 'Too many upload requests, please try again later',
          retryAfter: 60,
        },
      });
    },
  });
}

/**
 * Marketplace browsing rate limiter
 * More lenient - 200 requests per minute
 */
export function getBrowseLimiter(): RateLimitRequestHandler {
  return rateLimit({
    ...getDefaultOptions(),
    windowMs: 60 * 1000, // 1 minute
    max: 200,
  });
}

/**
 * Create a custom rate limiter
 */
export function createLimiter(
  windowMs: number,
  max: number,
  message?: string
): RateLimitRequestHandler {
  return rateLimit({
    ...getDefaultOptions(),
    windowMs,
    max,
    handler: (req: Request, res: Response) => {
      logger.warn({
        key: keyGenerator(req),
        path: req.path,
        windowMs,
        max,
      }, 'Custom rate limit exceeded');
      res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: message || 'Too many requests, please try again later',
          retryAfter: Math.ceil(windowMs / 1000),
        },
      });
    },
  });
}

// Backward compatibility exports (call once after initRateLimitStore)
// These will use memory store unless initRateLimitStore was called first
export const defaultLimiter = getDefaultLimiter();
export const authLimiter = getAuthLimiter();
export const aiLimiter = getAiLimiter();
export const uploadLimiter = getUploadLimiter();
export const browseLimiter = getBrowseLimiter();
