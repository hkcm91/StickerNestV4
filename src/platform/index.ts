/**
 * StickerNest v5 - Platform Layer
 *
 * The platform layer provides unified abstractions over backend services,
 * external integrations, and storage operations. This layer separates
 * platform concerns from application domain logic.
 *
 * ## Modules
 *
 * - **auth**: Authentication and session management
 * - **content**: Content upload, storage, and retrieval
 * - **data**: External data source connections and querying
 * - **storage**: Key-value storage adapters
 * - **credentials**: API credential management (V5 Phase 5)
 * - **collaboration**: Real-time collaboration infrastructure (V5 Phase 7)
 *
 * ## Usage
 *
 * ```typescript
 * import { getAuthService, getContentService, getDataSourceService } from '@/platform';
 *
 * // Authentication
 * const auth = getAuthService();
 * const result = await auth.signIn(email, password);
 *
 * // Content management
 * const content = getContentService(userId);
 * await content.upload(file, { tags: ['sticker'] });
 *
 * // Data sources
 * const data = getDataSourceService(userId);
 * await data.connect('notion', { accessToken: '...' });
 *
 * // Collaboration (V5 Phase 7)
 * import { CollaborationProvider, useCollaboration } from '@/platform';
 * <CollaborationProvider canvasId={id} user={user}>
 *   <Canvas />
 * </CollaborationProvider>
 * ```
 *
 * @module platform
 * @version 5.0.0
 */

// ============================================================================
// Auth Module
// ============================================================================

export {
  AuthService,
  getAuthService,
  resetAuthService,
} from './auth';

// ============================================================================
// Content Module
// ============================================================================

export {
  ContentService,
  getContentService,
  clearContentServices,
} from './content';

// ============================================================================
// Data Module
// ============================================================================

export {
  DataSourceService,
  getDataSourceService,
  clearDataSourceServices,
} from './data';

// ============================================================================
// Storage Module
// ============================================================================

export {
  LocalStorageAdapter,
  SessionStorageAdapter,
  MemoryStorageAdapter,
  getStorageAdapter,
  setStorageAdapter,
} from './storage';

// ============================================================================
// Credentials Module (V5 Phase 5)
// ============================================================================

export {
  // Service
  SecureCredentialService,
  getCredentialService,
  clearCredentialServices,
  CREDENTIAL_ERROR_CODES,

  // Handler for WidgetSandboxHost
  handleCredentialRequest,
  isCredentialRequest,
  getCredentialTypeFromRequest,

  // Registry
  CREDENTIAL_TYPE_REGISTRY,
  getCredentialTypeInfo,
  listCredentialTypes,
} from './credentials';

export type {
  // Core types
  CredentialType,
  CredentialTypeInfo,
  ApiOperation,
  CredentialPermissionLevel,

  // Storage types
  StoredCredential,
  DecryptedCredential,
  CredentialMetadata,

  // Grant types
  CredentialGrant,
  CredentialGrantRequest,
  CredentialAccessCheck,

  // Proxy types
  ProxyApiRequest,
  ProxyApiResponse,

  // Widget API types
  WidgetCredentialRequest,
  WidgetCredentialAPI,
  CredentialHandlerContext,

  // Events
  CredentialEvent,
} from './credentials';

// ============================================================================
// Collaboration Module (V5 Phase 7)
// ============================================================================

export {
  // Services
  PresenceService,
  getPresenceService,
  resetPresenceService,
  PRESENCE_ERROR_CODES,

  CursorService,
  getCursorService,
  resetCursorService,

  SyncService,
  getSyncService,
  resetSyncService,
  SYNC_ERROR_CODES,

  // React Provider & Hooks
  CollaborationProvider,
  CollaborationContext,
  useCollaboration,
  usePresence,
  useCursors,
  useCollaborativeEdit,
  useParticipant,
  useWidgetEditors,
  useIsWidgetLocked,

  // Utilities
  initializeCollaborationServices,
  resetCollaborationServices,

  // Constants
  DEFAULT_SESSION_CONFIG,
  DEFAULT_PRESENCE_STATE,
  DEFAULT_COLLABORATION_CONFIG,
  COLLABORATOR_COLORS,
  getParticipantColor,
  generateOperationId,
  generateSessionId,
  compareVectorClocks,
  mergeVectorClocks,
  incrementVectorClock,
} from './collaboration';

export type {
  // Session types
  SessionId,
  ParticipantId,
  CollaborationSession,
  SessionConfig,
  SessionState,

  // Participant types
  Participant,
  ParticipantUser,
  ParticipantRole,
  ParticipantConnectionState,
  DeviceInfo,

  // Presence types
  PresenceState,
  PresenceStatus,

  // Cursor types
  CursorPosition,
  CursorWithTrail,
  CursorRenderHint,

  // Selection types
  Selection,
  SelectionBounds,
  Viewport,

  // Edit operation types
  EditOperationType,
  EditOperation,
  EditOperationPayload,
  VectorClock,

  // Conflict types
  Conflict,
  ConflictType,
  ConflictResolution,
  ConflictResolutionStrategy,

  // Undo/Redo types
  UndoEntry,
  UndoRedoState,

  // Configuration
  CollaborationConfig,
  CollaborationContextValue,
  CollaborationProviderProps,
  CollaborationServices,
} from './collaboration';

// ============================================================================
// Utilities
// ============================================================================

export {
  // Security utilities
  generateSecureToken,
  generateDevSessionToken,
  isValidDevToken,
  obfuscate,
  deobfuscate,
  checkRateLimit,
  resetRateLimit,
  debounceAsync,
  cancelDebounce,
  sanitizeString,
  isValidEmail,
  isValidUrl,
  // Constants
  STORAGE_KEYS,
  CACHE_CONFIG,
  RATE_LIMITS,
  UPLOAD_CONFIG,
  AUTH_CONFIG,
  DATA_SOURCE_CONFIG,
  ERROR_CODES,
} from './utils';

// ============================================================================
// Types
// ============================================================================

export * from './types';

// ============================================================================
// Platform Configuration
// ============================================================================

export { DEFAULT_PLATFORM_CONFIG } from './types';

// ============================================================================
// Convenience Initializer
// ============================================================================

import { getAuthService } from './auth';
import { getContentService } from './content';
import { getDataSourceService } from './data';
import { getCredentialService } from './credentials';
import { initializeCollaborationServices, type CollaborationServices } from './collaboration';

/**
 * Platform services bundle for a user
 */
export interface PlatformServices {
  auth: ReturnType<typeof getAuthService>;
  content: ReturnType<typeof getContentService>;
  data: ReturnType<typeof getDataSourceService>;
  /** V5 Phase 5: Credential management service */
  credentials: ReturnType<typeof getCredentialService>;
  /** V5 Phase 7: Collaboration services */
  collaboration: CollaborationServices;
}

/**
 * Initialize all platform services for a user
 *
 * @param userId - The user ID to initialize services for
 * @returns Bundle of all platform services
 */
export function initializePlatform(userId: string): PlatformServices {
  return {
    auth: getAuthService(),
    content: getContentService(userId),
    data: getDataSourceService(userId),
    credentials: getCredentialService(userId),
    collaboration: initializeCollaborationServices(),
  };
}

// ============================================================================
// Testing Module (V5 Phase 8)
// ============================================================================

/**
 * Testing utilities are exported from a separate module to allow
 * tree-shaking in production builds. Import directly from
 * '@/platform/testing' for full access to testing features including:
 *
 * - Mock services for unit testing
 * - Health check functions for platform monitoring
 * - Diagnostic utilities for debugging
 * - Test fixtures for sample data
 *
 * The exports below provide commonly-used testing utilities that are
 * useful in all environments (including production for health monitoring).
 */
export {
  // Health checks - useful in all environments for monitoring
  runFullHealthCheck,
  isHealthy,
  getHealthStatus,
  createHealthMonitor,
  checkAuthHealth,
  checkStorageHealth,
  checkRealtimeHealth,

  // Diagnostics - useful for debugging in all environments
  dumpPlatformState,
  validateConfiguration,
  generateDiagnosticReport,
  printDiagnosticReport,

  // Environment detection
  isTestEnvironment,
  isDevelopmentEnvironment,
} from './testing';

export type {
  // Health check types
  HealthStatus,
  HealthCheckResult,
  PlatformHealthReport,

  // Diagnostic types
  PlatformStateDump,
  ConfigValidationResult,
  DiagnosticReport,
  PerformanceMetrics,
} from './testing';
