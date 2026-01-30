/**
 * StickerNest v5 - Platform Constants
 *
 * Centralized constants for the platform layer.
 * All magic strings and configuration values should be defined here.
 *
 * @module platform/utils/constants
 * @version 5.0.0
 */

// ============================================================================
// Storage Keys
// ============================================================================

export const STORAGE_KEYS = {
  // Auth
  DEV_MODE: 'stickernest:dev-mode',
  DEV_USER: 'stickernest:dev-user',
  SIGNED_OUT: 'stickernest:signed_out',
  CURRENT_USER: 'stickernest:current-user',
  OAUTH_POPUP: 'stickernest:oauth-popup',
  OAUTH_COMPLETE: 'stickernest:oauth-complete',
  OAUTH_SESSION: 'stickernest:oauth-session',

  // Content
  CONTENT_ITEMS: 'stickernest-content-items',
  UPLOADED_STICKERS: 'stickernest-uploaded-stickers',

  // Data Sources
  DATA_SOURCES: 'stickernest-data-sources',

  // Session
  ACCESS_TOKEN: 'stickernest:access-token',
  REFRESH_TOKEN: 'stickernest:refresh-token',

  // Credentials (V5 Phase 5)
  CREDENTIALS: 'stickernest:credentials',
  CREDENTIAL_GRANTS: 'stickernest:credential-grants',
  CREDENTIAL_AUDIT_LOG: 'stickernest:credential-audit',
} as const;

// ============================================================================
// Cache Configuration
// ============================================================================

export const CACHE_CONFIG = {
  /** Default TTL for cached data (5 minutes) */
  DEFAULT_TTL_MS: 5 * 60 * 1000,

  /** TTL for session storage cache (15 minutes) */
  SESSION_TTL_MS: 15 * 60 * 1000,

  /** Maximum cache entries before eviction */
  MAX_ENTRIES: 1000,

  /** Stale-while-revalidate window */
  STALE_WINDOW_MS: 60 * 1000,
} as const;

// ============================================================================
// Rate Limiting
// ============================================================================

export const RATE_LIMITS = {
  /** Sync operations: 10 per minute */
  SYNC: { maxRequests: 10, windowMs: 60 * 1000 },

  /** Upload operations: 30 per minute */
  UPLOAD: { maxRequests: 30, windowMs: 60 * 1000 },

  /** Auth operations: 5 per minute */
  AUTH: { maxRequests: 5, windowMs: 60 * 1000 },

  /** Query operations: 100 per minute */
  QUERY: { maxRequests: 100, windowMs: 60 * 1000 },

  /** Credential proxy operations: 60 per minute per widget */
  CREDENTIAL_PROXY: { maxRequests: 60, windowMs: 60 * 1000 },

  /** Credential access requests: 10 per minute per widget */
  CREDENTIAL_ACCESS_REQUEST: { maxRequests: 10, windowMs: 60 * 1000 },
} as const;

// ============================================================================
// File Upload
// ============================================================================

export const UPLOAD_CONFIG = {
  /** Maximum file size (500MB) */
  MAX_FILE_SIZE: 500 * 1024 * 1024,

  /** Maximum sticker file size (5MB) */
  MAX_STICKER_SIZE: 5 * 1024 * 1024,

  /** Chunk size for large uploads (5MB) */
  CHUNK_SIZE: 5 * 1024 * 1024,

  /** Allowed image MIME types */
  ALLOWED_IMAGE_TYPES: [
    'image/png',
    'image/jpeg',
    'image/gif',
    'image/webp',
    'image/svg+xml',
  ],

  /** Allowed animation types */
  ALLOWED_ANIMATION_TYPES: [
    'application/json', // Lottie
  ],
} as const;

// ============================================================================
// Supabase Configuration
// ============================================================================

export const SUPABASE_CONFIG = {
  /** Content storage bucket */
  CONTENT_BUCKET: 'content-vault-blobs',

  /** User stickers bucket */
  STICKERS_BUCKET: 'UserStickers',

  /** Widget bundles bucket */
  WIDGETS_BUCKET: 'UserWidgets',

  /** Official widgets bucket */
  OFFICIAL_WIDGETS_BUCKET: 'SystemWidgets',
} as const;

// ============================================================================
// Auth Configuration
// ============================================================================

export const AUTH_CONFIG = {
  /** Token refresh buffer (30 seconds before expiry) */
  REFRESH_BUFFER_MS: 30 * 1000,

  /** Session expiry (1 hour default) */
  SESSION_EXPIRY_MS: 60 * 60 * 1000,

  /** Dev mode session expiry (1 year) */
  DEV_SESSION_EXPIRY_MS: 365 * 24 * 60 * 60 * 1000,

  /** Supported OAuth providers */
  OAUTH_PROVIDERS: ['google', 'github', 'discord', 'apple'] as const,
} as const;

// ============================================================================
// Data Source Configuration
// ============================================================================

export const DATA_SOURCE_CONFIG = {
  /** Supported data providers */
  PROVIDERS: ['notion', 'obsidian', 'airtable', 'google-sheets', 'json', 'csv', 'local'] as const,

  /** Default query limit */
  DEFAULT_QUERY_LIMIT: 50,

  /** Maximum query limit */
  MAX_QUERY_LIMIT: 1000,

  /** Schema inference sample size */
  SCHEMA_SAMPLE_SIZE: 100,
} as const;

// ============================================================================
// Error Codes
// ============================================================================

export const ERROR_CODES = {
  // Auth
  NO_AUTH_CLIENT: 'NO_AUTH_CLIENT',
  NO_USER: 'NO_USER',
  NO_SESSION: 'NO_SESSION',
  DEV_MODE_UNAVAILABLE: 'DEV_MODE_UNAVAILABLE',
  INVALID_PROVIDER: 'INVALID_PROVIDER',
  AUTH_ERROR: 'AUTH_ERROR',

  // Content
  INVALID_FILE: 'INVALID_FILE',
  EMPTY_FILE: 'EMPTY_FILE',
  FILE_TOO_LARGE: 'FILE_TOO_LARGE',
  INVALID_FILENAME: 'INVALID_FILENAME',
  INVALID_TAGS: 'INVALID_TAGS',
  UPLOAD_FAILED: 'UPLOAD_FAILED',
  NOT_FOUND: 'NOT_FOUND',
  FETCH_FAILED: 'FETCH_FAILED',
  UPDATE_FAILED: 'UPDATE_FAILED',
  DELETE_FAILED: 'DELETE_FAILED',
  URL_GENERATION_FAILED: 'URL_GENERATION_FAILED',

  // Data Source
  UNSUPPORTED_PROVIDER: 'UNSUPPORTED_PROVIDER',
  NO_BACKEND: 'NO_BACKEND',
  CONNECTION_FAILED: 'CONNECTION_FAILED',
  DISCONNECT_FAILED: 'DISCONNECT_FAILED',
  QUERY_FAILED: 'QUERY_FAILED',
  SYNC_FAILED: 'SYNC_FAILED',
  INFERENCE_FAILED: 'INFERENCE_FAILED',
  RATE_LIMITED: 'RATE_LIMITED',

  // Credentials (V5 Phase 5)
  CREDENTIAL_NOT_FOUND: 'CREDENTIAL_NOT_FOUND',
  CREDENTIAL_ALREADY_EXISTS: 'CREDENTIAL_ALREADY_EXISTS',
  CREDENTIAL_ENCRYPTION_FAILED: 'CREDENTIAL_ENCRYPTION_FAILED',
  CREDENTIAL_DECRYPTION_FAILED: 'CREDENTIAL_DECRYPTION_FAILED',
  CREDENTIAL_INVALID_DATA: 'CREDENTIAL_INVALID_DATA',
  CREDENTIAL_NO_ACCESS: 'CREDENTIAL_NO_ACCESS',
  GRANT_NOT_FOUND: 'GRANT_NOT_FOUND',
  GRANT_EXPIRED: 'GRANT_EXPIRED',
  DAILY_LIMIT_EXCEEDED: 'DAILY_LIMIT_EXCEEDED',
  OPERATION_NOT_ALLOWED: 'OPERATION_NOT_ALLOWED',
  PROXY_FAILED: 'PROXY_FAILED',
} as const;

// ============================================================================
// Type Exports
// ============================================================================

export type StorageKey = typeof STORAGE_KEYS[keyof typeof STORAGE_KEYS];
export type ErrorCode = typeof ERROR_CODES[keyof typeof ERROR_CODES];
export type OAuthProvider = typeof AUTH_CONFIG.OAUTH_PROVIDERS[number];
export type DataProviderType = typeof DATA_SOURCE_CONFIG.PROVIDERS[number];
