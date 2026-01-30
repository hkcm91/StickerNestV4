/**
 * StickerNest v5 - Platform Testing Types
 *
 * Type definitions for testing infrastructure, mock services,
 * and health check utilities.
 *
 * @module platform/testing/types
 * @version 5.0.0
 */

import type {
  PlatformResult,
  PlatformError,
  PlatformUser,
  AuthSession,
  AuthState,
  AuthProvider,
  ContentItem,
  ContentType,
  UploadProgress,
  UploadOptions,
  ListOptions,
  DataSource,
  DataProvider,
  DataSchema,
  DataQuery,
  DataQueryResult,
  DataCredentials,
  ConnectionStatus,
} from '../types';

import type {
  CredentialType,
  StoredCredential,
  DecryptedCredential,
  CredentialMetadata,
  CredentialGrant,
  CredentialGrantRequest,
  CredentialAccessCheck,
  ApiOperation,
  CredentialPermissionLevel,
  ProxyApiRequest,
  ProxyApiResponse,
  CredentialEvent,
} from '../credentials/types';

// ============================================================================
// Test Result Types
// ============================================================================

/**
 * Status of a test case execution
 */
export type TestStatus = 'pending' | 'running' | 'passed' | 'failed' | 'skipped';

/**
 * Result of a single test case
 */
export interface TestResult {
  /** Test case name */
  name: string;
  /** Test status */
  status: TestStatus;
  /** Duration in milliseconds */
  durationMs: number;
  /** Error if test failed */
  error?: TestError;
  /** Additional metadata */
  metadata?: Record<string, unknown>;
  /** Timestamp when test started */
  startedAt: string;
  /** Timestamp when test completed */
  completedAt?: string;
}

/**
 * Error information for failed tests
 */
export interface TestError {
  /** Error message */
  message: string;
  /** Stack trace */
  stack?: string;
  /** Expected value (for assertions) */
  expected?: unknown;
  /** Actual value (for assertions) */
  actual?: unknown;
  /** Error code */
  code?: string;
}

/**
 * Individual test case definition
 */
export interface TestCase {
  /** Unique test case identifier */
  id: string;
  /** Test case name */
  name: string;
  /** Test case description */
  description?: string;
  /** Test function to execute */
  fn: () => Promise<void> | void;
  /** Timeout in milliseconds */
  timeout?: number;
  /** Skip this test */
  skip?: boolean;
  /** Only run this test */
  only?: boolean;
  /** Tags for filtering */
  tags?: string[];
}

/**
 * Test suite containing multiple test cases
 */
export interface TestSuite {
  /** Suite name */
  name: string;
  /** Suite description */
  description?: string;
  /** Test cases in this suite */
  tests: TestCase[];
  /** Setup function run before each test */
  beforeEach?: () => Promise<void> | void;
  /** Teardown function run after each test */
  afterEach?: () => Promise<void> | void;
  /** Setup function run once before all tests */
  beforeAll?: () => Promise<void> | void;
  /** Teardown function run once after all tests */
  afterAll?: () => Promise<void> | void;
  /** Nested suites */
  suites?: TestSuite[];
  /** Tags for filtering */
  tags?: string[];
}

/**
 * Results of running a test suite
 */
export interface TestSuiteResult {
  /** Suite name */
  name: string;
  /** Results of individual tests */
  results: TestResult[];
  /** Results of nested suites */
  suiteResults?: TestSuiteResult[];
  /** Total tests run */
  totalTests: number;
  /** Tests passed */
  passed: number;
  /** Tests failed */
  failed: number;
  /** Tests skipped */
  skipped: number;
  /** Total duration in milliseconds */
  durationMs: number;
  /** Timestamp when suite started */
  startedAt: string;
  /** Timestamp when suite completed */
  completedAt: string;
}

// ============================================================================
// Mock Service Configuration Types
// ============================================================================

/**
 * Configuration for mock service behavior
 */
export interface MockServiceConfig {
  /** Simulated network delay in ms */
  delay?: number;
  /** Should operations fail? */
  shouldFail?: boolean;
  /** Custom error to return on failure */
  failureError?: PlatformError;
  /** Fail after N successful operations */
  failAfter?: number;
  /** Log mock operations to console */
  verbose?: boolean;
}

/**
 * Configuration specific to MockAuthService
 */
export interface MockAuthConfig extends MockServiceConfig {
  /** Initial authentication state */
  initialState?: Partial<AuthState>;
  /** Pre-configured users for login */
  users?: MockUser[];
  /** Should dev mode be available */
  devModeAvailable?: boolean;
  /** Session expiry in milliseconds */
  sessionExpiryMs?: number;
}

/**
 * Mock user for testing
 */
export interface MockUser {
  email: string;
  password: string;
  profile: PlatformUser;
}

/**
 * Configuration specific to MockContentService
 */
export interface MockContentConfig extends MockServiceConfig {
  /** Pre-populated content items */
  initialContent?: ContentItem[];
  /** Max file size in bytes */
  maxFileSize?: number;
  /** Allowed content types */
  allowedTypes?: ContentType[];
  /** Simulate upload progress callbacks */
  simulateProgress?: boolean;
}

/**
 * Configuration specific to MockDataSourceService
 */
export interface MockDataSourceConfig extends MockServiceConfig {
  /** Pre-configured data sources */
  initialSources?: DataSource[];
  /** Pre-populated data for sources (sourceId -> records) */
  initialData?: Record<string, Record<string, unknown>[]>;
  /** Supported providers */
  supportedProviders?: DataProvider[];
}

/**
 * Configuration specific to MockCredentialService
 */
export interface MockCredentialConfig extends MockServiceConfig {
  /** Pre-stored credentials */
  initialCredentials?: StoredCredential[];
  /** Pre-configured grants */
  initialGrants?: CredentialGrant[];
  /** Mock API responses by credential type and operation */
  mockApiResponses?: MockApiResponseMap;
}

/**
 * Map of mock API responses
 */
export type MockApiResponseMap = {
  [K in CredentialType]?: {
    [O in ApiOperation]?: MockApiResponse;
  };
};

/**
 * Mock API response configuration
 */
export interface MockApiResponse<T = unknown> {
  /** Response data */
  data?: T;
  /** HTTP status code */
  status?: number;
  /** Should the request fail */
  shouldFail?: boolean;
  /** Error to return */
  error?: string;
  /** Simulated latency in ms */
  latencyMs?: number;
  /** Token usage (for AI APIs) */
  tokensUsed?: {
    prompt?: number;
    completion?: number;
    total?: number;
  };
}

// ============================================================================
// Health Check Types
// ============================================================================

/**
 * Status of a health check
 */
export type HealthStatus = 'healthy' | 'degraded' | 'unhealthy' | 'unknown';

/**
 * Result of a single health check
 */
export interface HealthCheckResult {
  /** Name of the service/component checked */
  name: string;
  /** Health status */
  status: HealthStatus;
  /** Check duration in milliseconds */
  durationMs: number;
  /** Human-readable message */
  message?: string;
  /** Error details if unhealthy */
  error?: string;
  /** Additional details */
  details?: Record<string, unknown>;
  /** Timestamp of the check */
  timestamp: string;
}

/**
 * Full platform health report
 */
export interface PlatformHealthReport {
  /** Overall platform status */
  status: HealthStatus;
  /** Individual check results */
  checks: HealthCheckResult[];
  /** Total checks performed */
  totalChecks: number;
  /** Healthy checks count */
  healthyCount: number;
  /** Degraded checks count */
  degradedCount: number;
  /** Unhealthy checks count */
  unhealthyCount: number;
  /** Total duration of all checks */
  totalDurationMs: number;
  /** Timestamp of the report */
  timestamp: string;
  /** Platform version */
  version: string;
  /** Environment (dev/staging/production) */
  environment: string;
}

/**
 * Health check function signature
 */
export type HealthCheckFn = () => Promise<HealthCheckResult>;

/**
 * Health check configuration
 */
export interface HealthCheckConfig {
  /** Name of the check */
  name: string;
  /** Check function */
  check: HealthCheckFn;
  /** Timeout in milliseconds */
  timeout?: number;
  /** Check is critical (affects overall status) */
  critical?: boolean;
  /** Tags for filtering */
  tags?: string[];
}

// ============================================================================
// Diagnostics Types
// ============================================================================

/**
 * Platform state dump
 */
export interface PlatformStateDump {
  /** Timestamp of the dump */
  timestamp: string;
  /** Auth state (sanitized) */
  auth: {
    isAuthenticated: boolean;
    userId?: string;
    username?: string;
    sessionValid: boolean;
    provider?: AuthProvider;
  };
  /** Content state */
  content: {
    itemCount: number;
    totalSizeBytes: number;
    typeDistribution: Record<ContentType, number>;
  };
  /** Data sources state */
  dataSources: {
    sourceCount: number;
    connectedCount: number;
    providerDistribution: Record<DataProvider, number>;
  };
  /** Credentials state (sanitized) */
  credentials: {
    credentialCount: number;
    grantCount: number;
    typeDistribution: Record<CredentialType, number>;
  };
  /** Storage state */
  storage: {
    localStorage: {
      usedKeys: number;
      totalSizeBytes: number;
    };
    sessionStorage: {
      usedKeys: number;
      totalSizeBytes: number;
    };
  };
}

/**
 * Configuration validation result
 */
export interface ConfigValidationResult {
  /** Is configuration valid */
  valid: boolean;
  /** Missing required variables */
  missingRequired: string[];
  /** Missing optional variables */
  missingOptional: string[];
  /** Invalid variable values */
  invalidValues: Array<{
    name: string;
    value: string;
    reason: string;
  }>;
  /** Warnings (non-fatal issues) */
  warnings: string[];
  /** Environment detected */
  environment: 'development' | 'staging' | 'production' | 'unknown';
}

/**
 * Performance metrics
 */
export interface PerformanceMetrics {
  /** Timestamp of measurement */
  timestamp: string;
  /** Memory usage */
  memory?: {
    usedJSHeapSize: number;
    totalJSHeapSize: number;
    jsHeapSizeLimit: number;
    usagePercent: number;
  };
  /** Navigation timing */
  navigation?: {
    domContentLoaded: number;
    loadComplete: number;
    firstPaint?: number;
    firstContentfulPaint?: number;
  };
  /** Custom timing marks */
  marks: Record<string, number>;
  /** Custom timing measures */
  measures: Array<{
    name: string;
    durationMs: number;
    startTime: number;
  }>;
}

/**
 * Full diagnostic report
 */
export interface DiagnosticReport {
  /** Report timestamp */
  timestamp: string;
  /** Report ID */
  id: string;
  /** Platform state */
  platformState: PlatformStateDump;
  /** Configuration validation */
  configuration: ConfigValidationResult;
  /** Health report */
  health: PlatformHealthReport;
  /** Performance metrics */
  performance: PerformanceMetrics;
  /** Browser/runtime info */
  runtime: {
    userAgent: string;
    platform: string;
    language: string;
    cookiesEnabled: boolean;
    onLine: boolean;
    deviceMemory?: number;
    hardwareConcurrency?: number;
  };
  /** Any errors encountered during report generation */
  errors: string[];
}

// ============================================================================
// Mock Service Interfaces
// ============================================================================

/**
 * Base mock service interface
 */
export interface IMockService {
  /** Reset the mock to initial state */
  reset(): void;
  /** Get operation call history */
  getCallHistory(): MockOperationCall[];
  /** Clear call history */
  clearHistory(): void;
  /** Update configuration */
  configure(config: MockServiceConfig): void;
}

/**
 * Record of a mock operation call
 */
export interface MockOperationCall {
  /** Operation name */
  operation: string;
  /** Arguments passed */
  args: unknown[];
  /** Result returned */
  result?: unknown;
  /** Error thrown */
  error?: unknown;
  /** Call timestamp */
  timestamp: string;
  /** Call duration in ms */
  durationMs: number;
}

/**
 * Mock auth service interface
 */
export interface IMockAuthService extends IMockService {
  /** Set the current auth state */
  setAuthState(state: Partial<AuthState>): void;
  /** Add a user for authentication */
  addUser(user: MockUser): void;
  /** Remove a user */
  removeUser(email: string): void;
  /** Force a session expiry */
  expireSession(): void;
  /** Simulate an auth error */
  simulateError(error: PlatformError): void;
}

/**
 * Mock content service interface
 */
export interface IMockContentService extends IMockService {
  /** Add content items */
  addContent(items: ContentItem[]): void;
  /** Remove content by ID */
  removeContent(id: string): void;
  /** Get all content */
  getAllContent(): ContentItem[];
  /** Simulate upload progress */
  simulateUploadProgress(progress: UploadProgress): void;
}

/**
 * Mock data source service interface
 */
export interface IMockDataSourceService extends IMockService {
  /** Add a data source */
  addSource(source: DataSource, data?: Record<string, unknown>[]): void;
  /** Remove a data source */
  removeSource(sourceId: string): void;
  /** Update source data */
  setSourceData(sourceId: string, data: Record<string, unknown>[]): void;
  /** Set connection status */
  setConnectionStatus(sourceId: string, status: ConnectionStatus): void;
}

/**
 * Mock credential service interface
 */
export interface IMockCredentialService extends IMockService {
  /** Add a credential */
  addCredential(credential: StoredCredential): void;
  /** Remove a credential */
  removeCredential(credentialId: string): void;
  /** Add a grant */
  addGrant(grant: CredentialGrant): void;
  /** Remove a grant */
  removeGrant(grantId: string): void;
  /** Set mock API response */
  setMockApiResponse(
    credentialType: CredentialType,
    operation: ApiOperation,
    response: MockApiResponse
  ): void;
}

// ============================================================================
// Test Runner Types
// ============================================================================

/**
 * Test runner options
 */
export interface TestRunnerOptions {
  /** Run tests in parallel */
  parallel?: boolean;
  /** Maximum parallel tests */
  maxParallel?: number;
  /** Global timeout for all tests */
  timeout?: number;
  /** Filter tests by tags */
  tags?: string[];
  /** Filter tests by name pattern */
  pattern?: string;
  /** Stop on first failure */
  bail?: boolean;
  /** Report format */
  reporter?: 'console' | 'json' | 'silent';
}

/**
 * Test reporter interface
 */
export interface TestReporter {
  /** Called when test starts */
  onTestStart(test: TestCase): void;
  /** Called when test completes */
  onTestComplete(test: TestCase, result: TestResult): void;
  /** Called when suite starts */
  onSuiteStart(suite: TestSuite): void;
  /** Called when suite completes */
  onSuiteComplete(suite: TestSuite, result: TestSuiteResult): void;
  /** Called when all tests complete */
  onComplete(results: TestSuiteResult[]): void;
}
