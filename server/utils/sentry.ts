/**
 * StickerNest v2 - Sentry Error Tracking (Server)
 *
 * Server-side error tracking and performance monitoring.
 * Sentry DSN should be set in SENTRY_DSN environment variable.
 */

import type { Request, Response, NextFunction } from 'express';

// Lazy-loaded Sentry instance
let sentryInstance: typeof import('@sentry/node') | null = null;
let isInitialized = false;

/**
 * Initialize Sentry error tracking for the server
 * Should be called early in server initialization
 */
export async function initSentry(): Promise<void> {
  const dsn = process.env.SENTRY_DSN;

  if (!dsn || isInitialized) {
    return;
  }

  try {
    const Sentry = await import('@sentry/node');
    sentryInstance = Sentry;

    Sentry.init({
      dsn,
      environment: process.env.NODE_ENV || 'development',
      release: process.env.APP_VERSION || 'development',

      // Performance monitoring
      tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,

      // Filter out noisy errors
      ignoreErrors: [
        'ECONNRESET',
        'EPIPE',
        'ECONNREFUSED',
        'socket hang up',
      ],

      // Scrub sensitive data
      beforeSend(event) {
        // Remove authorization headers
        if (event.request?.headers) {
          if (event.request.headers['authorization']) {
            event.request.headers['authorization'] = '[REDACTED]';
          }
          if (event.request.headers['cookie']) {
            event.request.headers['cookie'] = '[REDACTED]';
          }
        }
        return event;
      },
    });

    isInitialized = true;
    console.log('[Sentry] Server initialized');
  } catch (error) {
    console.warn('[Sentry] Failed to initialize server tracking:', error);
  }
}

/**
 * Express middleware to capture request context
 */
export function requestHandler(): (req: Request, res: Response, next: NextFunction) => void {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!sentryInstance) {
      next();
      return;
    }

    sentryInstance.withScope((scope) => {
      scope.setTag('url', req.originalUrl);
      scope.setTag('method', req.method);

      // Add user context if authenticated
      if ((req as any).user) {
        scope.setUser({
          id: (req as any).user.userId || (req as any).user.id,
        });
      }

      next();
    });
  };
}

/**
 * Express error handler middleware
 * Should be added after all routes
 */
export function errorHandler(): (err: Error, req: Request, res: Response, next: NextFunction) => void {
  return (err: Error, req: Request, res: Response, next: NextFunction) => {
    if (sentryInstance) {
      sentryInstance.captureException(err);
    }
    next(err);
  };
}

/**
 * Capture an exception
 */
export function captureException(
  error: Error | unknown,
  context?: Record<string, unknown>
): void {
  if (!sentryInstance) {
    console.error('[Error]', error, context);
    return;
  }

  sentryInstance.withScope((scope) => {
    if (context) {
      Object.entries(context).forEach(([key, value]) => {
        scope.setExtra(key, value);
      });
    }
    sentryInstance!.captureException(error);
  });
}

/**
 * Capture a message
 */
export function captureMessage(
  message: string,
  level: 'fatal' | 'error' | 'warning' | 'info' | 'debug' = 'info'
): void {
  if (!sentryInstance) {
    console.log(`[${level}]`, message);
    return;
  }

  sentryInstance.captureMessage(message, level);
}

/**
 * Set user context
 */
export function setUser(user: { id?: string; email?: string; username?: string } | null): void {
  if (!sentryInstance) return;
  sentryInstance.setUser(user);
}

/**
 * Add a breadcrumb
 */
export function addBreadcrumb(breadcrumb: {
  category?: string;
  message?: string;
  level?: 'fatal' | 'error' | 'warning' | 'info' | 'debug';
  data?: Record<string, unknown>;
}): void {
  if (!sentryInstance) return;
  sentryInstance.addBreadcrumb(breadcrumb);
}

/**
 * Set a tag
 */
export function setTag(key: string, value: string): void {
  if (!sentryInstance) return;
  sentryInstance.setTag(key, value);
}

/**
 * Flush pending events before shutdown
 */
export async function flush(timeout: number = 2000): Promise<boolean> {
  if (!sentryInstance) return true;
  return sentryInstance.flush(timeout);
}

export default {
  init: initSentry,
  requestHandler,
  errorHandler,
  captureException,
  captureMessage,
  setUser,
  addBreadcrumb,
  setTag,
  flush,
};
