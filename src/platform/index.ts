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

/**
 * Platform services bundle for a user
 */
export interface PlatformServices {
  auth: ReturnType<typeof getAuthService>;
  content: ReturnType<typeof getContentService>;
  data: ReturnType<typeof getDataSourceService>;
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
  };
}
