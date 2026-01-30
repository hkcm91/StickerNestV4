/**
 * StickerNest v5 - Platform Testing Module
 *
 * Testing & Launch Preparation infrastructure for the V5 platform.
 * Provides mock services, health checks, diagnostics, and test fixtures
 * for ensuring production readiness.
 *
 * ## Features
 *
 * - **Mock Services**: Configurable mock implementations of all platform services
 * - **Health Checks**: Platform health monitoring and reporting
 * - **Diagnostics**: Debugging utilities and diagnostic reports
 * - **Fixtures**: Pre-defined test data for users, content, and data sources
 *
 * ## Usage
 *
 * ```typescript
 * // For testing
 * import {
 *   createMockPlatformServices,
 *   runFullHealthCheck,
 *   generateDiagnosticReport,
 * } from '@/platform/testing';
 *
 * // Create mock services
 * const mocks = createMockPlatformServices('test-user-id', {
 *   auth: { devModeAvailable: true },
 * });
 *
 * // Run health checks
 * const health = await runFullHealthCheck();
 * console.log('Platform health:', health.status);
 *
 * // Generate diagnostic report
 * const report = await generateDiagnosticReport();
 * ```
 *
 * @module platform/testing
 * @version 5.0.0
 */

// ============================================================================
// Types
// ============================================================================

export type {
  // Test types
  TestStatus,
  TestResult,
  TestError,
  TestCase,
  TestSuite,
  TestSuiteResult,

  // Mock service config types
  MockServiceConfig,
  MockAuthConfig,
  MockContentConfig,
  MockDataSourceConfig,
  MockCredentialConfig,
  MockUser,
  MockOperationCall,
  MockApiResponse,
  MockApiResponseMap,

  // Health check types
  HealthStatus,
  HealthCheckResult,
  PlatformHealthReport,
  HealthCheckFn,
  HealthCheckConfig,

  // Diagnostic types
  PlatformStateDump,
  ConfigValidationResult,
  PerformanceMetrics,
  DiagnosticReport,

  // Mock service interfaces
  IMockService,
  IMockAuthService,
  IMockContentService,
  IMockDataSourceService,
  IMockCredentialService,

  // Test runner types
  TestRunnerOptions,
  TestReporter,
} from './types';

// ============================================================================
// Mock Services
// ============================================================================

export {
  // Mock service classes
  MockAuthService,
  MockContentService,
  MockDataSourceService,
  MockCredentialService,

  // Factory functions
  createMockAuthService,
  createMockContentService,
  createMockDataSourceService,
  createMockCredentialService,
  createMockPlatformServices,
} from './MockServices';

// ============================================================================
// Health Checks
// ============================================================================

export {
  // Individual health checks
  checkAuthHealth,
  checkStorageHealth,
  checkRealtimeHealth,
  checkSupabaseHealth,
  checkRuntimeHealth,
  checkCredentialHealth,

  // Health check runner
  runHealthCheck,
  runFullHealthCheck,
  isHealthy,
  getHealthStatus,

  // Custom health check registration
  registerHealthCheck,
  unregisterHealthCheck,

  // Health monitor
  HealthMonitor,
  createHealthMonitor,
} from './HealthCheck';

// ============================================================================
// Platform Diagnostics
// ============================================================================

export {
  // State inspection
  dumpPlatformState,

  // Configuration validation
  validateConfiguration,

  // Performance measurement
  markPerformance,
  measurePerformance,
  clearPerformanceMarks,
  getPerformanceMetrics,

  // Diagnostic reports
  generateDiagnosticReport,
  downloadDiagnosticReport,
  printDiagnosticReport,

  // Debug utilities
  startStateLogger,
  stopStateLogger,
  inspectStorageKey,
  listPlatformStorageKeys,
  clearPlatformStorage,
} from './PlatformDiagnostics';

// ============================================================================
// Test Fixtures
// ============================================================================

export * from './fixtures';

// ============================================================================
// Convenience Exports
// ============================================================================

/**
 * Quick setup for testing - creates mock services and fixtures
 */
export function setupTestEnvironment(userId = 'test-user-001') {
  const { createMockPlatformServices } = require('./MockServices');
  const fixtures = require('./fixtures');

  return {
    services: createMockPlatformServices(userId, {
      auth: {
        users: fixtures.ALL_MOCK_USERS,
        devModeAvailable: true,
      },
      content: {
        initialContent: fixtures.ALL_CONTENT_ITEMS.filter(
          (item: { ownerId: string }) => item.ownerId === userId
        ),
      },
      data: {
        initialSources: fixtures.CONNECTED_DATA_SOURCES,
        initialData: fixtures.DATA_SOURCE_DATA,
      },
    }),
    fixtures,
    userId,
  };
}

/**
 * Check if we're in a test environment
 */
export function isTestEnvironment(): boolean {
  return (
    typeof process !== 'undefined' &&
    (process.env.NODE_ENV === 'test' ||
      process.env.VITEST === 'true' ||
      process.env.JEST_WORKER_ID !== undefined)
  );
}

/**
 * Check if we're in a development environment
 */
export function isDevelopmentEnvironment(): boolean {
  return (
    typeof import.meta !== 'undefined' &&
    import.meta.env?.DEV === true
  );
}

/**
 * Get appropriate services based on environment
 * In test/dev environments, returns mock services
 * In production, returns real services
 */
export async function getEnvironmentAwareServices(userId: string) {
  if (isTestEnvironment()) {
    const { createMockPlatformServices } = await import('./MockServices');
    return createMockPlatformServices(userId);
  }

  // Return real services
  const { initializePlatform } = await import('../index');
  return initializePlatform(userId);
}
