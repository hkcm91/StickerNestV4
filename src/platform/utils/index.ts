/**
 * StickerNest v5 - Platform Utilities
 *
 * Exports security utilities, constants, and helpers for the platform layer.
 *
 * @module platform/utils
 * @version 5.0.0
 */

// Security utilities
export {
  generateSecureToken,
  generateDevSessionToken,
  isValidDevToken,
  obfuscate,
  deobfuscate,
  checkRateLimit,
  resetRateLimit,
  clearAllRateLimits,
  debounceAsync,
  cancelDebounce,
  sanitizeString,
  isValidEmail,
  isValidUrl,
} from './security';

// Constants
export {
  STORAGE_KEYS,
  CACHE_CONFIG,
  RATE_LIMITS,
  UPLOAD_CONFIG,
  SUPABASE_CONFIG,
  AUTH_CONFIG,
  DATA_SOURCE_CONFIG,
  ERROR_CODES,
} from './constants';

// Types from constants
export type {
  StorageKey,
  ErrorCode,
  OAuthProvider,
  DataProviderType,
} from './constants';
