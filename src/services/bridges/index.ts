/**
 * Bridge Services Index
 *
 * Re-exports all bridge-related types, services, and utilities.
 */

// Types
export type {
  // Connection
  ConnectionStatus,
  IntegrationStatus,
  UserIntegration,
  UserIntegrationRow,
  IntegrationMetadata,

  // Cache
  CachedData,
  BridgeCacheRow,

  // Notion-specific
  NotionDatabase,
  NotionIcon,
  NotionCover,
  NotionProperty,
  NotionPropertyType,
  NotionPage,
  NotionPropertyValue,

  // Query
  QueryOptions,
  QueryFilter,
  OrderByClause,
  QueryResult,

  // Service interfaces
  BridgeService,
  DatabaseBridgeService,

  // Error codes
  BridgeErrorCode,
} from './types';

// Classes and errors
export {
  BridgeError,
  NotionAPIError,
  mapNotionTypeToFieldType,
  NOTION_TYPE_MAP,
  DEFAULT_CACHE_TTL_MS,
  MAX_PAGE_SIZE,
  NOTION_API_VERSION,
} from './types';

// Notion Bridge Service
export {
  NotionBridgeService,
  createNotionBridge,
  initiateNotionOAuth,
} from './NotionBridgeService';
