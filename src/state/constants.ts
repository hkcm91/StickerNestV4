/**
 * StickerNest State Constants
 *
 * Shared constants for cache limits, timeouts, and other magic numbers
 * used across Zustand stores. Import these instead of hardcoding values.
 */

// ============================================================================
// Cache Limits
// ============================================================================

/** Maximum entries in feed cache before eviction */
export const MAX_FEED_CACHE_ENTRIES = 10;

/** Maximum seen IDs to track (older entries are evicted) */
export const MAX_SEEN_IDS = 1000;

/** Maximum notifications to keep in store */
export const MAX_NOTIFICATIONS = 200;

/** Maximum AI evaluation records to persist */
export const MAX_AI_EVALUATIONS_PERSIST = 50;

/** Maximum AI evaluation records in memory */
export const MAX_AI_EVALUATIONS_MEMORY = 100;

/** Maximum AI suggestion records */
export const MAX_AI_SUGGESTIONS = 100;

/** Maximum AI reflection runs to persist */
export const MAX_AI_RUNS_PERSIST = 20;

/** Maximum AI reflection runs in memory */
export const MAX_AI_RUNS_MEMORY = 50;

/** Maximum generation metrics records to persist */
export const MAX_METRICS_PERSIST = 500;

/** Maximum generation metrics records in memory */
export const MAX_METRICS_MEMORY = 1000;

// ============================================================================
// Cache Timeouts (in milliseconds)
// ============================================================================

/** Feed cache staleness threshold (5 minutes) */
export const FEED_CACHE_MAX_AGE_MS = 5 * 60 * 1000;

/** Notification cache staleness threshold (1 minute) */
export const NOTIFICATION_CACHE_MAX_AGE_MS = 60 * 1000;

/** Default cache staleness threshold (5 minutes) */
export const DEFAULT_CACHE_MAX_AGE_MS = 5 * 60 * 1000;

/** Keyboard shortcut debounce timeout */
export const KEYBOARD_DEBOUNCE_MS = 1000;

// ============================================================================
// Timeouts (in milliseconds)
// ============================================================================

/** Default API request timeout */
export const API_TIMEOUT_MS = 30 * 1000;

/** Mock API delay for development */
export const MOCK_API_DELAY_MS = 200;

/** Animation frame timeout */
export const ANIMATION_FRAME_MS = 16;

// ============================================================================
// Pagination
// ============================================================================

/** Default page size for lists */
export const DEFAULT_PAGE_SIZE = 20;

/** Maximum items per page */
export const MAX_PAGE_SIZE = 100;

// ============================================================================
// History/Undo Limits
// ============================================================================

/** Maximum undo history entries */
export const MAX_UNDO_HISTORY = 50;

// ============================================================================
// Time Periods (in days)
// ============================================================================

/** Default metrics retention period */
export const METRICS_RETENTION_DAYS = 30;

/** Short-term cache retention */
export const SHORT_CACHE_RETENTION_DAYS = 7;
