/**
 * StickerNest v5 - Platform Diagnostics
 *
 * Debugging and diagnostic utilities for the platform layer.
 * Provides tools for examining platform state, validating configuration,
 * measuring performance, and generating diagnostic reports.
 *
 * @module platform/testing/PlatformDiagnostics
 * @version 5.0.0
 */

import type {
  PlatformStateDump,
  ConfigValidationResult,
  PerformanceMetrics,
  DiagnosticReport,
} from './types';

import type {
  ContentType,
  DataProvider,
} from '../types';

import type {
  CredentialType,
} from '../credentials/types';

import { runFullHealthCheck } from './HealthCheck';

// ============================================================================
// Constants
// ============================================================================

/**
 * Required environment variables
 */
const REQUIRED_ENV_VARS = [
  'VITE_SUPABASE_URL',
  'VITE_SUPABASE_ANON_KEY',
];

/**
 * Optional environment variables
 */
const OPTIONAL_ENV_VARS = [
  'VITE_APP_URL',
  'VITE_API_URL',
  'VITE_ENABLE_DEV_MODE',
  'VITE_SENTRY_DSN',
  'VITE_ANALYTICS_ID',
  'VITE_ENABLE_DEBUG',
];

/**
 * Platform version
 */
const PLATFORM_VERSION = '5.0.0';

// ============================================================================
// Helpers
// ============================================================================

/**
 * Generate a unique report ID
 */
function generateReportId(): string {
  return `diag-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Get current environment
 */
function detectEnvironment(): 'development' | 'staging' | 'production' | 'unknown' {
  if (typeof window === 'undefined') return 'unknown';

  const hostname = window.location.hostname;
  if (hostname === 'localhost' || hostname === '127.0.0.1') return 'development';
  if (hostname.includes('staging') || hostname.includes('test')) return 'staging';
  if (hostname.includes('stickernest') || hostname.includes('app.')) return 'production';
  return 'unknown';
}

/**
 * Calculate storage size in bytes
 */
function calculateStorageSize(storage: Storage): number {
  let size = 0;
  for (const key in storage) {
    if (Object.prototype.hasOwnProperty.call(storage, key)) {
      const value = storage.getItem(key);
      if (value) {
        size += key.length + value.length;
      }
    }
  }
  // Each character is 2 bytes in JavaScript strings
  return size * 2;
}

/**
 * Safely parse JSON from storage
 */
function safeParseJSON<T>(data: string | null): T | null {
  if (!data) return null;
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
}

// ============================================================================
// Platform State
// ============================================================================

/**
 * Dump current platform state for debugging
 *
 * Returns a sanitized snapshot of all platform service states.
 * Sensitive data (passwords, tokens, etc.) is redacted.
 */
export async function dumpPlatformState(): Promise<PlatformStateDump> {
  const timestamp = new Date().toISOString();

  // Auth state
  let authState: PlatformStateDump['auth'] = {
    isAuthenticated: false,
    sessionValid: false,
  };

  try {
    const { getAuthService } = await import('../auth');
    const authService = getAuthService();
    const state = authService.getState();

    authState = {
      isAuthenticated: state.isAuthenticated,
      userId: state.user?.id,
      username: state.user?.username,
      sessionValid: authService.isSessionValid(),
      provider: state.session?.provider,
    };
  } catch (error) {
    console.warn('[Diagnostics] Failed to get auth state:', error);
  }

  // Content state
  let contentState: PlatformStateDump['content'] = {
    itemCount: 0,
    totalSizeBytes: 0,
    typeDistribution: {} as Record<ContentType, number>,
  };

  try {
    if (authState.isAuthenticated && authState.userId) {
      const { getContentService } = await import('../content');
      const contentService = getContentService(authState.userId);
      const result = await contentService.list({ limit: 1000 });

      if (result.success && result.data) {
        const items = result.data;
        contentState = {
          itemCount: items.length,
          totalSizeBytes: items.reduce((sum, item) => sum + item.size, 0),
          typeDistribution: items.reduce((acc, item) => {
            acc[item.type] = (acc[item.type] || 0) + 1;
            return acc;
          }, {} as Record<ContentType, number>),
        };
      }
    }
  } catch (error) {
    console.warn('[Diagnostics] Failed to get content state:', error);
  }

  // Data sources state
  let dataSourcesState: PlatformStateDump['dataSources'] = {
    sourceCount: 0,
    connectedCount: 0,
    providerDistribution: {} as Record<DataProvider, number>,
  };

  try {
    if (authState.isAuthenticated && authState.userId) {
      const { getDataSourceService } = await import('../data');
      const dataService = getDataSourceService(authState.userId);
      const result = await dataService.listSources();

      if (result.success && result.data) {
        const sources = result.data;
        dataSourcesState = {
          sourceCount: sources.length,
          connectedCount: sources.filter(s => s.connectionStatus === 'connected').length,
          providerDistribution: sources.reduce((acc, source) => {
            acc[source.provider] = (acc[source.provider] || 0) + 1;
            return acc;
          }, {} as Record<DataProvider, number>),
        };
      }
    }
  } catch (error) {
    console.warn('[Diagnostics] Failed to get data sources state:', error);
  }

  // Credentials state
  let credentialsState: PlatformStateDump['credentials'] = {
    credentialCount: 0,
    grantCount: 0,
    typeDistribution: {} as Record<CredentialType, number>,
  };

  try {
    if (authState.isAuthenticated && authState.userId) {
      const { getCredentialService } = await import('../credentials');
      const credentialService = getCredentialService(authState.userId);
      const result = await credentialService.listCredentials();

      if (result.success && result.data) {
        const credentials = result.data;

        // Count grants
        let totalGrants = 0;
        for (const cred of credentials) {
          const grantsResult = await credentialService.getCredentialGrants(cred.id);
          if (grantsResult.success && grantsResult.data) {
            totalGrants += grantsResult.data.length;
          }
        }

        credentialsState = {
          credentialCount: credentials.length,
          grantCount: totalGrants,
          typeDistribution: credentials.reduce((acc, cred) => {
            acc[cred.type] = (acc[cred.type] || 0) + 1;
            return acc;
          }, {} as Record<CredentialType, number>),
        };
      }
    }
  } catch (error) {
    console.warn('[Diagnostics] Failed to get credentials state:', error);
  }

  // Storage state
  const storageState: PlatformStateDump['storage'] = {
    localStorage: {
      usedKeys: localStorage.length,
      totalSizeBytes: calculateStorageSize(localStorage),
    },
    sessionStorage: {
      usedKeys: sessionStorage.length,
      totalSizeBytes: calculateStorageSize(sessionStorage),
    },
  };

  return {
    timestamp,
    auth: authState,
    content: contentState,
    dataSources: dataSourcesState,
    credentials: credentialsState,
    storage: storageState,
  };
}

// ============================================================================
// Configuration Validation
// ============================================================================

/**
 * Validate platform configuration and environment variables
 */
export function validateConfiguration(): ConfigValidationResult {
  const missingRequired: string[] = [];
  const missingOptional: string[] = [];
  const invalidValues: Array<{ name: string; value: string; reason: string }> = [];
  const warnings: string[] = [];

  // Check required env vars
  for (const envVar of REQUIRED_ENV_VARS) {
    const value = import.meta.env[envVar];
    if (!value) {
      missingRequired.push(envVar);
    }
  }

  // Check optional env vars
  for (const envVar of OPTIONAL_ENV_VARS) {
    const value = import.meta.env[envVar];
    if (!value) {
      missingOptional.push(envVar);
    }
  }

  // Validate Supabase URL format
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  if (supabaseUrl) {
    try {
      const url = new URL(supabaseUrl);
      if (!url.hostname.includes('supabase')) {
        warnings.push('Supabase URL does not contain "supabase" in hostname');
      }
    } catch {
      invalidValues.push({
        name: 'VITE_SUPABASE_URL',
        value: supabaseUrl,
        reason: 'Invalid URL format',
      });
    }
  }

  // Validate Supabase anon key format
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (anonKey) {
    if (anonKey.length < 100) {
      invalidValues.push({
        name: 'VITE_SUPABASE_ANON_KEY',
        value: anonKey.substring(0, 10) + '...',
        reason: 'Key appears too short for a valid Supabase anon key',
      });
    }
    if (!anonKey.startsWith('eyJ')) {
      warnings.push('Supabase anon key does not appear to be a JWT');
    }
  }

  // Check dev mode configuration
  const devModeEnabled = import.meta.env.VITE_ENABLE_DEV_MODE === 'true';
  const environment = detectEnvironment();

  if (devModeEnabled && environment === 'production') {
    warnings.push('Dev mode is enabled in production environment');
  }

  // Check debug mode
  const debugEnabled = import.meta.env.VITE_ENABLE_DEBUG === 'true';
  if (debugEnabled && environment === 'production') {
    warnings.push('Debug mode is enabled in production environment');
  }

  const valid = missingRequired.length === 0 && invalidValues.length === 0;

  return {
    valid,
    missingRequired,
    missingOptional,
    invalidValues,
    warnings,
    environment,
  };
}

// ============================================================================
// Performance Metrics
// ============================================================================

/**
 * Performance timing marks
 */
const performanceMarks = new Map<string, number>();

/**
 * Mark a performance timing point
 */
export function markPerformance(name: string): void {
  performanceMarks.set(name, performance.now());

  // Also use browser Performance API if available
  if (typeof performance.mark === 'function') {
    try {
      performance.mark(`stickernest:${name}`);
    } catch {
      // Ignore errors from Performance API
    }
  }
}

/**
 * Measure time between two marks
 */
export function measurePerformance(name: string, startMark: string, endMark: string): number {
  const start = performanceMarks.get(startMark);
  const end = performanceMarks.get(endMark);

  if (start === undefined || end === undefined) {
    console.warn(`[Diagnostics] Missing performance mark: ${!start ? startMark : endMark}`);
    return 0;
  }

  const duration = end - start;

  // Also use browser Performance API if available
  if (typeof performance.measure === 'function') {
    try {
      performance.measure(
        `stickernest:${name}`,
        `stickernest:${startMark}`,
        `stickernest:${endMark}`
      );
    } catch {
      // Ignore errors from Performance API
    }
  }

  return duration;
}

/**
 * Clear all performance marks
 */
export function clearPerformanceMarks(): void {
  performanceMarks.clear();

  if (typeof performance.clearMarks === 'function') {
    try {
      performance.clearMarks();
    } catch {
      // Ignore errors
    }
  }

  if (typeof performance.clearMeasures === 'function') {
    try {
      performance.clearMeasures();
    } catch {
      // Ignore errors
    }
  }
}

/**
 * Get current performance metrics
 */
export function getPerformanceMetrics(): PerformanceMetrics {
  const timestamp = new Date().toISOString();
  const marks: Record<string, number> = {};
  const measures: Array<{ name: string; durationMs: number; startTime: number }> = [];

  // Copy internal marks
  performanceMarks.forEach((value, key) => {
    marks[key] = value;
  });

  // Get memory info if available
  let memory: PerformanceMetrics['memory'];
  if (typeof performance !== 'undefined' && 'memory' in performance) {
    const memInfo = (performance as Performance & { memory?: {
      usedJSHeapSize: number;
      totalJSHeapSize: number;
      jsHeapSizeLimit: number;
    } }).memory;
    if (memInfo) {
      memory = {
        usedJSHeapSize: memInfo.usedJSHeapSize,
        totalJSHeapSize: memInfo.totalJSHeapSize,
        jsHeapSizeLimit: memInfo.jsHeapSizeLimit,
        usagePercent: Math.round((memInfo.usedJSHeapSize / memInfo.jsHeapSizeLimit) * 100),
      };
    }
  }

  // Get navigation timing if available
  let navigation: PerformanceMetrics['navigation'];
  if (typeof performance !== 'undefined' && typeof performance.getEntriesByType === 'function') {
    try {
      const navEntries = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
      if (navEntries.length > 0) {
        const nav = navEntries[0];
        navigation = {
          domContentLoaded: nav.domContentLoadedEventEnd - nav.startTime,
          loadComplete: nav.loadEventEnd - nav.startTime,
        };
      }

      // Get paint timing
      const paintEntries = performance.getEntriesByType('paint');
      for (const entry of paintEntries) {
        if (entry.name === 'first-paint' && navigation) {
          navigation.firstPaint = entry.startTime;
        }
        if (entry.name === 'first-contentful-paint' && navigation) {
          navigation.firstContentfulPaint = entry.startTime;
        }
      }

      // Get custom measures
      const measureEntries = performance.getEntriesByType('measure');
      for (const entry of measureEntries) {
        if (entry.name.startsWith('stickernest:')) {
          measures.push({
            name: entry.name.replace('stickernest:', ''),
            durationMs: entry.duration,
            startTime: entry.startTime,
          });
        }
      }
    } catch {
      // Ignore errors from Performance API
    }
  }

  return {
    timestamp,
    memory,
    navigation,
    marks,
    measures,
  };
}

// ============================================================================
// Diagnostic Report
// ============================================================================

/**
 * Generate a comprehensive diagnostic report
 */
export async function generateDiagnosticReport(): Promise<DiagnosticReport> {
  const errors: string[] = [];
  const timestamp = new Date().toISOString();
  const id = generateReportId();

  // Gather platform state
  let platformState: PlatformStateDump;
  try {
    platformState = await dumpPlatformState();
  } catch (error) {
    errors.push(`Failed to dump platform state: ${error instanceof Error ? error.message : String(error)}`);
    platformState = {
      timestamp,
      auth: { isAuthenticated: false, sessionValid: false },
      content: { itemCount: 0, totalSizeBytes: 0, typeDistribution: {} as Record<ContentType, number> },
      dataSources: { sourceCount: 0, connectedCount: 0, providerDistribution: {} as Record<DataProvider, number> },
      credentials: { credentialCount: 0, grantCount: 0, typeDistribution: {} as Record<CredentialType, number> },
      storage: {
        localStorage: { usedKeys: 0, totalSizeBytes: 0 },
        sessionStorage: { usedKeys: 0, totalSizeBytes: 0 },
      },
    };
  }

  // Validate configuration
  let configuration: ConfigValidationResult;
  try {
    configuration = validateConfiguration();
  } catch (error) {
    errors.push(`Failed to validate configuration: ${error instanceof Error ? error.message : String(error)}`);
    configuration = {
      valid: false,
      missingRequired: [],
      missingOptional: [],
      invalidValues: [],
      warnings: ['Configuration validation failed'],
      environment: 'unknown',
    };
  }

  // Run health checks
  let health;
  try {
    health = await runFullHealthCheck();
  } catch (error) {
    errors.push(`Failed to run health checks: ${error instanceof Error ? error.message : String(error)}`);
    health = {
      status: 'unknown' as const,
      checks: [],
      totalChecks: 0,
      healthyCount: 0,
      degradedCount: 0,
      unhealthyCount: 0,
      totalDurationMs: 0,
      timestamp,
      version: PLATFORM_VERSION,
      environment: configuration.environment,
    };
  }

  // Get performance metrics
  let performance: PerformanceMetrics;
  try {
    performance = getPerformanceMetrics();
  } catch (error) {
    errors.push(`Failed to get performance metrics: ${error instanceof Error ? error.message : String(error)}`);
    performance = {
      timestamp,
      marks: {},
      measures: [],
    };
  }

  // Get runtime info
  const runtime = {
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
    platform: typeof navigator !== 'undefined' ? navigator.platform : 'unknown',
    language: typeof navigator !== 'undefined' ? navigator.language : 'unknown',
    cookiesEnabled: typeof navigator !== 'undefined' ? navigator.cookieEnabled : false,
    onLine: typeof navigator !== 'undefined' ? navigator.onLine : true,
    deviceMemory: typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory : undefined,
    hardwareConcurrency: typeof navigator !== 'undefined' ? navigator.hardwareConcurrency : undefined,
  };

  return {
    timestamp,
    id,
    platformState,
    configuration,
    health,
    performance,
    runtime,
    errors,
  };
}

/**
 * Export diagnostic report as downloadable JSON
 */
export async function downloadDiagnosticReport(): Promise<void> {
  const report = await generateDiagnosticReport();

  const blob = new Blob([JSON.stringify(report, null, 2)], {
    type: 'application/json',
  });

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `stickernest-diagnostic-${report.id}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Print diagnostic report to console
 */
export async function printDiagnosticReport(): Promise<void> {
  const report = await generateDiagnosticReport();

  console.group('%cStickerNest Platform Diagnostic Report', 'font-weight: bold; font-size: 14px;');
  console.log('Report ID:', report.id);
  console.log('Timestamp:', report.timestamp);

  console.group('Configuration');
  console.log('Environment:', report.configuration.environment);
  console.log('Valid:', report.configuration.valid);
  if (report.configuration.missingRequired.length > 0) {
    console.warn('Missing Required:', report.configuration.missingRequired);
  }
  if (report.configuration.warnings.length > 0) {
    console.warn('Warnings:', report.configuration.warnings);
  }
  console.groupEnd();

  console.group('Health');
  console.log('Status:', report.health.status);
  console.log(`Checks: ${report.health.healthyCount}/${report.health.totalChecks} healthy`);
  report.health.checks.forEach(check => {
    const icon = check.status === 'healthy' ? '✓' : check.status === 'degraded' ? '!' : '✗';
    console.log(`  ${icon} ${check.name}: ${check.status} - ${check.message}`);
  });
  console.groupEnd();

  console.group('Platform State');
  console.log('Auth:', report.platformState.auth.isAuthenticated ? `Authenticated (${report.platformState.auth.username})` : 'Not authenticated');
  console.log('Content Items:', report.platformState.content.itemCount);
  console.log('Data Sources:', report.platformState.dataSources.sourceCount);
  console.log('Credentials:', report.platformState.credentials.credentialCount);
  console.groupEnd();

  if (report.performance.memory) {
    console.group('Memory');
    console.log('Used:', `${Math.round(report.performance.memory.usedJSHeapSize / 1024 / 1024)}MB`);
    console.log('Total:', `${Math.round(report.performance.memory.totalJSHeapSize / 1024 / 1024)}MB`);
    console.log('Usage:', `${report.performance.memory.usagePercent}%`);
    console.groupEnd();
  }

  if (report.errors.length > 0) {
    console.group('Errors');
    report.errors.forEach(error => console.error(error));
    console.groupEnd();
  }

  console.groupEnd();
}

// ============================================================================
// Debug Utilities
// ============================================================================

/**
 * Log platform state changes
 */
let stateLoggerUnsubscribe: (() => void) | null = null;

/**
 * Start logging platform state changes
 */
export async function startStateLogger(): Promise<void> {
  if (stateLoggerUnsubscribe) {
    console.warn('[Diagnostics] State logger already running');
    return;
  }

  try {
    const { getAuthService } = await import('../auth');
    const authService = getAuthService();

    stateLoggerUnsubscribe = authService.subscribe((state) => {
      console.log('[StateLogger] Auth state changed:', {
        isAuthenticated: state.isAuthenticated,
        isLoading: state.isLoading,
        userId: state.user?.id,
        hasError: !!state.error,
      });
    });

    console.log('[Diagnostics] State logger started');
  } catch (error) {
    console.error('[Diagnostics] Failed to start state logger:', error);
  }
}

/**
 * Stop logging platform state changes
 */
export function stopStateLogger(): void {
  if (stateLoggerUnsubscribe) {
    stateLoggerUnsubscribe();
    stateLoggerUnsubscribe = null;
    console.log('[Diagnostics] State logger stopped');
  }
}

/**
 * Inspect a specific storage key
 */
export function inspectStorageKey(key: string, storage: 'local' | 'session' = 'local'): unknown {
  const storageObj = storage === 'local' ? localStorage : sessionStorage;
  const value = storageObj.getItem(key);

  if (value === null) {
    console.log(`[Diagnostics] Key '${key}' not found in ${storage}Storage`);
    return null;
  }

  const parsed = safeParseJSON(value);
  if (parsed !== null) {
    console.log(`[Diagnostics] ${storage}Storage['${key}']:`, parsed);
    return parsed;
  }

  console.log(`[Diagnostics] ${storage}Storage['${key}']:`, value);
  return value;
}

/**
 * List all StickerNest storage keys
 */
export function listPlatformStorageKeys(): { local: string[]; session: string[] } {
  const stickerNestPrefixes = ['stickernest', 'sn-', '__stickernest'];

  const localKeys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && stickerNestPrefixes.some(prefix => key.toLowerCase().includes(prefix.toLowerCase()))) {
      localKeys.push(key);
    }
  }

  const sessionKeys: string[] = [];
  for (let i = 0; i < sessionStorage.length; i++) {
    const key = sessionStorage.key(i);
    if (key && stickerNestPrefixes.some(prefix => key.toLowerCase().includes(prefix.toLowerCase()))) {
      sessionKeys.push(key);
    }
  }

  console.log('[Diagnostics] Platform storage keys:', { local: localKeys, session: sessionKeys });

  return { local: localKeys, session: sessionKeys };
}

/**
 * Clear all StickerNest storage data
 */
export function clearPlatformStorage(confirm = false): boolean {
  if (!confirm) {
    console.warn('[Diagnostics] Call clearPlatformStorage(true) to confirm clearing all platform data');
    return false;
  }

  const keys = listPlatformStorageKeys();

  keys.local.forEach(key => localStorage.removeItem(key));
  keys.session.forEach(key => sessionStorage.removeItem(key));

  console.log(`[Diagnostics] Cleared ${keys.local.length + keys.session.length} platform storage keys`);

  return true;
}
