/**
 * StickerNest v5 - Platform Health Check
 *
 * Health monitoring utilities for verifying platform service health
 * and reporting status. Used for launch preparation and ongoing
 * platform monitoring.
 *
 * @module platform/testing/HealthCheck
 * @version 5.0.0
 */

import type {
  HealthStatus,
  HealthCheckResult,
  PlatformHealthReport,
  HealthCheckFn,
  HealthCheckConfig,
} from './types';

// ============================================================================
// Constants
// ============================================================================

/**
 * Default timeout for health checks (10 seconds)
 */
const DEFAULT_HEALTH_CHECK_TIMEOUT = 10000;

/**
 * Platform version
 */
const PLATFORM_VERSION = '5.0.0';

// ============================================================================
// Helpers
// ============================================================================

/**
 * Get current environment
 */
function getEnvironment(): string {
  if (typeof window === 'undefined') return 'server';
  const hostname = window.location.hostname;
  if (hostname === 'localhost' || hostname === '127.0.0.1') return 'development';
  if (hostname.includes('staging') || hostname.includes('test')) return 'staging';
  return 'production';
}

/**
 * Create a timeout promise
 */
function timeout<T>(promise: Promise<T>, ms: number, name: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`Health check '${name}' timed out after ${ms}ms`)), ms)
    ),
  ]);
}

/**
 * Determine overall status from individual results
 */
function determineOverallStatus(results: HealthCheckResult[]): HealthStatus {
  const hasUnhealthy = results.some(r => r.status === 'unhealthy');
  const hasDegraded = results.some(r => r.status === 'degraded');
  const hasUnknown = results.some(r => r.status === 'unknown');

  if (hasUnhealthy) return 'unhealthy';
  if (hasDegraded) return 'degraded';
  if (hasUnknown) return 'degraded';
  return 'healthy';
}

// ============================================================================
// Individual Health Checks
// ============================================================================

/**
 * Check auth service health
 */
export async function checkAuthHealth(): Promise<HealthCheckResult> {
  const startTime = Date.now();
  const name = 'auth-service';

  try {
    // Dynamically import to avoid circular dependencies
    const { getAuthService } = await import('../auth');
    const authService = getAuthService();

    // Check if we can get state
    const state = authService.getState();

    // Verify the state structure
    const hasRequiredFields =
      typeof state.isAuthenticated === 'boolean' &&
      typeof state.isLoading === 'boolean' &&
      'user' in state &&
      'session' in state;

    if (!hasRequiredFields) {
      return {
        name,
        status: 'degraded',
        durationMs: Date.now() - startTime,
        message: 'Auth state structure is incomplete',
        timestamp: new Date().toISOString(),
      };
    }

    // Check if loading is stuck
    if (state.isLoading) {
      return {
        name,
        status: 'degraded',
        durationMs: Date.now() - startTime,
        message: 'Auth service is still loading',
        timestamp: new Date().toISOString(),
      };
    }

    // Check for errors in state
    if (state.error) {
      return {
        name,
        status: 'degraded',
        durationMs: Date.now() - startTime,
        message: 'Auth service has an error state',
        error: state.error.message,
        timestamp: new Date().toISOString(),
      };
    }

    return {
      name,
      status: 'healthy',
      durationMs: Date.now() - startTime,
      message: state.isAuthenticated
        ? `Authenticated as ${state.user?.username || 'user'}`
        : 'Not authenticated (normal)',
      details: {
        isAuthenticated: state.isAuthenticated,
        hasUser: !!state.user,
        hasSession: !!state.session,
      },
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    return {
      name,
      status: 'unhealthy',
      durationMs: Date.now() - startTime,
      message: 'Failed to check auth service',
      error: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * Check storage health (localStorage and sessionStorage)
 */
export async function checkStorageHealth(): Promise<HealthCheckResult> {
  const startTime = Date.now();
  const name = 'storage';

  try {
    // Test localStorage
    const testKey = '__stickernest_health_check__';
    const testValue = Date.now().toString();

    localStorage.setItem(testKey, testValue);
    const retrieved = localStorage.getItem(testKey);
    localStorage.removeItem(testKey);

    if (retrieved !== testValue) {
      return {
        name,
        status: 'unhealthy',
        durationMs: Date.now() - startTime,
        message: 'localStorage read/write failed',
        timestamp: new Date().toISOString(),
      };
    }

    // Test sessionStorage
    sessionStorage.setItem(testKey, testValue);
    const sessionRetrieved = sessionStorage.getItem(testKey);
    sessionStorage.removeItem(testKey);

    if (sessionRetrieved !== testValue) {
      return {
        name,
        status: 'degraded',
        durationMs: Date.now() - startTime,
        message: 'sessionStorage read/write failed',
        timestamp: new Date().toISOString(),
      };
    }

    // Calculate storage usage
    let localStorageSize = 0;
    let sessionStorageSize = 0;

    for (const key in localStorage) {
      if (Object.prototype.hasOwnProperty.call(localStorage, key)) {
        localStorageSize += key.length + (localStorage.getItem(key)?.length || 0);
      }
    }

    for (const key in sessionStorage) {
      if (Object.prototype.hasOwnProperty.call(sessionStorage, key)) {
        sessionStorageSize += key.length + (sessionStorage.getItem(key)?.length || 0);
      }
    }

    // Estimate available space (typically 5-10MB)
    const estimatedLimit = 5 * 1024 * 1024; // 5MB estimate
    const usagePercent = (localStorageSize / estimatedLimit) * 100;

    let status: HealthStatus = 'healthy';
    let message = 'Storage is functioning normally';

    if (usagePercent > 90) {
      status = 'degraded';
      message = 'Storage usage is very high (>90%)';
    } else if (usagePercent > 75) {
      status = 'degraded';
      message = 'Storage usage is high (>75%)';
    }

    return {
      name,
      status,
      durationMs: Date.now() - startTime,
      message,
      details: {
        localStorageBytes: localStorageSize,
        sessionStorageBytes: sessionStorageSize,
        localStorageKeys: localStorage.length,
        sessionStorageKeys: sessionStorage.length,
        estimatedUsagePercent: Math.round(usagePercent),
      },
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    return {
      name,
      status: 'unhealthy',
      durationMs: Date.now() - startTime,
      message: 'Storage access failed',
      error: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * Check realtime/WebSocket connection health
 */
export async function checkRealtimeHealth(): Promise<HealthCheckResult> {
  const startTime = Date.now();
  const name = 'realtime';

  try {
    // Check if we have a Supabase client with realtime
    const { supabaseClient } = await import('../../services/supabaseClient');

    if (!supabaseClient) {
      return {
        name,
        status: 'degraded',
        durationMs: Date.now() - startTime,
        message: 'Supabase client not available (may be in dev mode)',
        timestamp: new Date().toISOString(),
      };
    }

    // Check if realtime is available
    const realtime = supabaseClient.realtime;

    if (!realtime) {
      return {
        name,
        status: 'degraded',
        durationMs: Date.now() - startTime,
        message: 'Realtime service not initialized',
        timestamp: new Date().toISOString(),
      };
    }

    // Get connection state
    const connectionState = realtime.connectionState();

    const stateMap: Record<string, HealthStatus> = {
      connected: 'healthy',
      connecting: 'degraded',
      disconnected: 'unhealthy',
      error: 'unhealthy',
    };

    return {
      name,
      status: stateMap[connectionState] || 'unknown',
      durationMs: Date.now() - startTime,
      message: `Realtime connection state: ${connectionState}`,
      details: {
        connectionState,
      },
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    return {
      name,
      status: 'unknown',
      durationMs: Date.now() - startTime,
      message: 'Could not check realtime health',
      error: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * Check Supabase connection health
 */
export async function checkSupabaseHealth(): Promise<HealthCheckResult> {
  const startTime = Date.now();
  const name = 'supabase';

  try {
    const { supabaseClient, isLocalDevMode } = await import('../../services/supabaseClient');

    if (isLocalDevMode) {
      return {
        name,
        status: 'healthy',
        durationMs: Date.now() - startTime,
        message: 'Running in local dev mode (no Supabase connection)',
        details: { isLocalDevMode: true },
        timestamp: new Date().toISOString(),
      };
    }

    if (!supabaseClient) {
      return {
        name,
        status: 'unhealthy',
        durationMs: Date.now() - startTime,
        message: 'Supabase client not initialized',
        timestamp: new Date().toISOString(),
      };
    }

    // Try a simple operation to verify connection
    const { error } = await supabaseClient.from('health_check').select('count').limit(1).maybeSingle();

    // If table doesn't exist, that's still a healthy connection
    if (error && !error.message.includes('does not exist')) {
      return {
        name,
        status: 'unhealthy',
        durationMs: Date.now() - startTime,
        message: 'Supabase connection failed',
        error: error.message,
        timestamp: new Date().toISOString(),
      };
    }

    return {
      name,
      status: 'healthy',
      durationMs: Date.now() - startTime,
      message: 'Supabase connection is healthy',
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    return {
      name,
      status: 'unhealthy',
      durationMs: Date.now() - startTime,
      message: 'Failed to check Supabase health',
      error: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * Check browser/runtime capabilities
 */
export async function checkRuntimeHealth(): Promise<HealthCheckResult> {
  const startTime = Date.now();
  const name = 'runtime';

  try {
    const checks: Record<string, boolean> = {
      localStorage: typeof localStorage !== 'undefined',
      sessionStorage: typeof sessionStorage !== 'undefined',
      fetch: typeof fetch !== 'undefined',
      crypto: typeof crypto !== 'undefined' && typeof crypto.subtle !== 'undefined',
      indexedDB: typeof indexedDB !== 'undefined',
      webSocket: typeof WebSocket !== 'undefined',
      serviceWorker: 'serviceWorker' in navigator,
      onLine: navigator.onLine,
    };

    const failedChecks = Object.entries(checks)
      .filter(([, value]) => !value)
      .map(([key]) => key);

    const criticalMissing = ['localStorage', 'fetch', 'crypto'].filter(
      key => failedChecks.includes(key)
    );

    let status: HealthStatus = 'healthy';
    let message = 'All runtime capabilities available';

    if (criticalMissing.length > 0) {
      status = 'unhealthy';
      message = `Missing critical capabilities: ${criticalMissing.join(', ')}`;
    } else if (failedChecks.length > 0) {
      status = 'degraded';
      message = `Some capabilities unavailable: ${failedChecks.join(', ')}`;
    }

    return {
      name,
      status,
      durationMs: Date.now() - startTime,
      message,
      details: {
        capabilities: checks,
        userAgent: navigator.userAgent,
        platform: navigator.platform,
        language: navigator.language,
      },
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    return {
      name,
      status: 'unhealthy',
      durationMs: Date.now() - startTime,
      message: 'Failed to check runtime health',
      error: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * Check credential service health
 */
export async function checkCredentialHealth(): Promise<HealthCheckResult> {
  const startTime = Date.now();
  const name = 'credentials';

  try {
    const { getAuthService } = await import('../auth');
    const authService = getAuthService();
    const state = authService.getState();

    if (!state.isAuthenticated || !state.user) {
      return {
        name,
        status: 'healthy',
        durationMs: Date.now() - startTime,
        message: 'Not authenticated (credential service not active)',
        timestamp: new Date().toISOString(),
      };
    }

    const { getCredentialService } = await import('../credentials');
    const credentialService = getCredentialService(state.user.id);

    // Try to list credentials
    const result = await credentialService.listCredentials();

    if (!result.success) {
      return {
        name,
        status: 'degraded',
        durationMs: Date.now() - startTime,
        message: 'Failed to list credentials',
        error: result.error?.message,
        timestamp: new Date().toISOString(),
      };
    }

    return {
      name,
      status: 'healthy',
      durationMs: Date.now() - startTime,
      message: `Credential service healthy (${result.data?.length || 0} credentials)`,
      details: {
        credentialCount: result.data?.length || 0,
      },
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    return {
      name,
      status: 'unhealthy',
      durationMs: Date.now() - startTime,
      message: 'Failed to check credential service',
      error: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString(),
    };
  }
}

// ============================================================================
// Health Check Runner
// ============================================================================

/**
 * Built-in health checks
 */
const BUILT_IN_CHECKS: HealthCheckConfig[] = [
  { name: 'runtime', check: checkRuntimeHealth, critical: true },
  { name: 'storage', check: checkStorageHealth, critical: true },
  { name: 'auth-service', check: checkAuthHealth, critical: true },
  { name: 'supabase', check: checkSupabaseHealth, critical: false },
  { name: 'realtime', check: checkRealtimeHealth, critical: false },
  { name: 'credentials', check: checkCredentialHealth, critical: false },
];

/**
 * Custom health checks registry
 */
const customChecks: Map<string, HealthCheckConfig> = new Map();

/**
 * Register a custom health check
 */
export function registerHealthCheck(config: HealthCheckConfig): void {
  customChecks.set(config.name, config);
}

/**
 * Unregister a custom health check
 */
export function unregisterHealthCheck(name: string): void {
  customChecks.delete(name);
}

/**
 * Run a single health check with timeout
 */
async function runCheck(config: HealthCheckConfig): Promise<HealthCheckResult> {
  const checkTimeout = config.timeout || DEFAULT_HEALTH_CHECK_TIMEOUT;

  try {
    return await timeout(config.check(), checkTimeout, config.name);
  } catch (error) {
    return {
      name: config.name,
      status: 'unhealthy',
      durationMs: checkTimeout,
      message: 'Health check failed',
      error: error instanceof Error ? error.message : String(error),
      timestamp: new Date().toISOString(),
    };
  }
}

/**
 * Run a specific health check by name
 */
export async function runHealthCheck(name: string): Promise<HealthCheckResult> {
  const builtIn = BUILT_IN_CHECKS.find(c => c.name === name);
  const custom = customChecks.get(name);
  const config = builtIn || custom;

  if (!config) {
    return {
      name,
      status: 'unknown',
      durationMs: 0,
      message: `Health check '${name}' not found`,
      timestamp: new Date().toISOString(),
    };
  }

  return runCheck(config);
}

/**
 * Run all health checks and generate a report
 */
export async function runFullHealthCheck(options?: {
  /** Filter checks by tags */
  tags?: string[];
  /** Include custom checks */
  includeCustom?: boolean;
  /** Timeout for each check */
  timeout?: number;
  /** Run checks in parallel */
  parallel?: boolean;
}): Promise<PlatformHealthReport> {
  const startTime = Date.now();
  const timestamp = new Date().toISOString();

  // Gather all checks to run
  let checks = [...BUILT_IN_CHECKS];

  if (options?.includeCustom !== false) {
    checks = [...checks, ...Array.from(customChecks.values())];
  }

  // Filter by tags if specified
  if (options?.tags?.length) {
    checks = checks.filter(c =>
      c.tags?.some(t => options.tags!.includes(t)) ?? true
    );
  }

  // Apply custom timeout
  if (options?.timeout) {
    checks = checks.map(c => ({ ...c, timeout: options.timeout }));
  }

  // Run checks
  let results: HealthCheckResult[];

  if (options?.parallel !== false) {
    // Run in parallel (default)
    results = await Promise.all(checks.map(runCheck));
  } else {
    // Run sequentially
    results = [];
    for (const check of checks) {
      results.push(await runCheck(check));
    }
  }

  // Calculate counts
  const healthyCount = results.filter(r => r.status === 'healthy').length;
  const degradedCount = results.filter(r => r.status === 'degraded').length;
  const unhealthyCount = results.filter(r => r.status === 'unhealthy').length;

  // Determine overall status
  const status = determineOverallStatus(results);

  return {
    status,
    checks: results,
    totalChecks: results.length,
    healthyCount,
    degradedCount,
    unhealthyCount,
    totalDurationMs: Date.now() - startTime,
    timestamp,
    version: PLATFORM_VERSION,
    environment: getEnvironment(),
  };
}

/**
 * Quick health check - returns true if platform is healthy
 */
export async function isHealthy(): Promise<boolean> {
  const report = await runFullHealthCheck();
  return report.status === 'healthy';
}

/**
 * Get a simple health status string
 */
export async function getHealthStatus(): Promise<HealthStatus> {
  const report = await runFullHealthCheck();
  return report.status;
}

// ============================================================================
// Health Monitor
// ============================================================================

/**
 * Health monitor for continuous health checking
 */
export class HealthMonitor {
  private intervalId: NodeJS.Timeout | null = null;
  private lastReport: PlatformHealthReport | null = null;
  private listeners: Set<(report: PlatformHealthReport) => void> = new Set();
  private intervalMs: number;

  constructor(intervalMs = 60000) {
    this.intervalMs = intervalMs;
  }

  /**
   * Start monitoring
   */
  start(): void {
    if (this.intervalId) return;

    // Run immediately
    this.check();

    // Then run on interval
    this.intervalId = setInterval(() => this.check(), this.intervalMs);
  }

  /**
   * Stop monitoring
   */
  stop(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  /**
   * Run a health check
   */
  async check(): Promise<PlatformHealthReport> {
    const report = await runFullHealthCheck();
    this.lastReport = report;
    this.notifyListeners(report);
    return report;
  }

  /**
   * Get the last health report
   */
  getLastReport(): PlatformHealthReport | null {
    return this.lastReport;
  }

  /**
   * Subscribe to health updates
   */
  subscribe(callback: (report: PlatformHealthReport) => void): () => void {
    this.listeners.add(callback);
    if (this.lastReport) {
      callback(this.lastReport);
    }
    return () => {
      this.listeners.delete(callback);
    };
  }

  /**
   * Check if monitoring is active
   */
  isMonitoring(): boolean {
    return this.intervalId !== null;
  }

  private notifyListeners(report: PlatformHealthReport): void {
    this.listeners.forEach(callback => {
      try {
        callback(report);
      } catch (error) {
        console.error('[HealthMonitor] Listener error:', error);
      }
    });
  }
}

/**
 * Create a health monitor instance
 */
export function createHealthMonitor(intervalMs?: number): HealthMonitor {
  return new HealthMonitor(intervalMs);
}
