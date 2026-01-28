/**
 * StickerNest v2 - Sentry Error Tracking
 *
 * Client-side error tracking and performance monitoring.
 * Sentry DSN should be set in VITE_SENTRY_DSN environment variable.
 */

// Sentry types (minimal definition for tree-shaking when not used)
interface SentryBreadcrumb {
  category?: string;
  message?: string;
  level?: 'fatal' | 'error' | 'warning' | 'info' | 'debug';
  data?: Record<string, unknown>;
}

interface SentryUser {
  id?: string;
  email?: string;
  username?: string;
}

interface SentryScope {
  setUser(user: SentryUser | null): void;
  setTag(key: string, value: string): void;
  setExtra(key: string, value: unknown): void;
  addBreadcrumb(breadcrumb: SentryBreadcrumb): void;
}

// Lazy-loaded Sentry instance
let sentryInstance: typeof import('@sentry/react') | null = null;
let isInitialized = false;

/**
 * Initialize Sentry error tracking
 * Should be called early in app initialization
 */
export async function initSentry(): Promise<void> {
  const dsn = import.meta.env.VITE_SENTRY_DSN;

  if (!dsn || isInitialized) {
    return;
  }

  try {
    // Dynamic import for tree-shaking when Sentry is not configured
    const Sentry = await import('@sentry/react');
    sentryInstance = Sentry;

    Sentry.init({
      dsn,
      environment: import.meta.env.MODE,
      release: import.meta.env.VITE_APP_VERSION || 'development',

      // Performance monitoring
      tracesSampleRate: import.meta.env.PROD ? 0.1 : 1.0,

      // Session replay for debugging (sampled)
      replaysSessionSampleRate: 0.01,
      replaysOnErrorSampleRate: 0.1,

      // Filter out noisy errors
      ignoreErrors: [
        // Browser extensions
        'ResizeObserver loop limit exceeded',
        'ResizeObserver loop completed with undelivered notifications',
        // Network errors that users can't control
        'Network request failed',
        'Failed to fetch',
        'Load failed',
        // Third-party script errors
        /^Script error\.?$/,
      ],

      // Don't send PII
      beforeSend(event) {
        // Remove sensitive data from errors
        if (event.request?.cookies) {
          delete event.request.cookies;
        }
        if (event.request?.headers?.['Authorization']) {
          event.request.headers['Authorization'] = '[REDACTED]';
        }
        return event;
      },

      // Integrations
      integrations: [
        Sentry.browserTracingIntegration(),
        Sentry.replayIntegration({
          // Mask all text content for privacy
          maskAllText: true,
          blockAllMedia: true,
        }),
      ],
    });

    isInitialized = true;
    console.log('[Sentry] Initialized');
  } catch (error) {
    // Sentry failed to load - continue without it
    console.warn('[Sentry] Failed to initialize:', error);
  }
}

/**
 * Capture an exception and send to Sentry
 */
export function captureException(
  error: Error | unknown,
  context?: Record<string, unknown>
): void {
  if (!sentryInstance) {
    console.error('[Error]', error, context);
    return;
  }

  sentryInstance.withScope((scope: SentryScope) => {
    if (context) {
      Object.entries(context).forEach(([key, value]) => {
        scope.setExtra(key, value);
      });
    }
    sentryInstance!.captureException(error);
  });
}

/**
 * Capture a message/log and send to Sentry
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
 * Set the current user context for error tracking
 */
export function setUser(user: SentryUser | null): void {
  if (!sentryInstance) return;
  sentryInstance.setUser(user);
}

/**
 * Add a breadcrumb for debugging
 */
export function addBreadcrumb(breadcrumb: SentryBreadcrumb): void {
  if (!sentryInstance) return;
  sentryInstance.addBreadcrumb(breadcrumb);
}

/**
 * Set a tag that will be attached to all errors
 */
export function setTag(key: string, value: string): void {
  if (!sentryInstance) return;
  sentryInstance.setTag(key, value);
}

/**
 * Start a performance transaction
 */
export function startTransaction(
  name: string,
  op: string
): { finish: () => void } | null {
  if (!sentryInstance) return null;

  const transaction = sentryInstance.startInactiveSpan({
    name,
    op,
    forceTransaction: true,
  });

  return {
    finish: () => transaction?.end(),
  };
}

/**
 * Error boundary wrapper for React components
 */
export function withErrorBoundary<P extends object>(
  Component: React.ComponentType<P>,
  fallback?: React.ReactNode
): React.ComponentType<P> {
  if (!sentryInstance) {
    // Return component as-is if Sentry not available
    return Component;
  }

  return sentryInstance.withErrorBoundary(Component, {
    fallback: fallback || <div>Something went wrong</div>,
    showDialog: import.meta.env.DEV,
  }) as React.ComponentType<P>;
}

/**
 * React hook for error boundary
 */
export function useErrorHandler(): (error: Error) => void {
  return (error: Error) => {
    captureException(error);
  };
}

export default {
  init: initSentry,
  captureException,
  captureMessage,
  setUser,
  addBreadcrumb,
  setTag,
  startTransaction,
  withErrorBoundary,
  useErrorHandler,
};
