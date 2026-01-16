/**
 * Bridge Service Type Definitions
 *
 * Core types for external service integrations (Notion, Obsidian, etc.)
 * Part of the data bridge architecture for pulling external data into StickerNest.
 */

import type { SchemaDefinition, FieldDefinition, FieldType } from '../../types/schema';

// ============================================
// Connection Status
// ============================================

export type IntegrationStatus = 'active' | 'expired' | 'revoked' | 'error';

export interface ConnectionStatus {
  /** Whether the integration is connected */
  connected: boolean;
  /** Workspace or account name */
  workspaceName?: string;
  /** Workspace or account ID */
  workspaceId?: string;
  /** Last successful sync timestamp */
  lastSyncAt?: Date;
  /** Current integration status */
  status?: IntegrationStatus;
  /** Error message if status is 'error' */
  errorMessage?: string;
}

// ============================================
// User Integration (Database Row)
// ============================================

export interface UserIntegration {
  id: string;
  userId: string;
  provider: string;
  accessToken?: string; // Never exposed to client directly
  refreshToken?: string;
  metadata: IntegrationMetadata;
  status: IntegrationStatus;
  lastSyncAt?: Date;
  errorMessage?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IntegrationMetadata {
  workspaceId?: string;
  workspaceName?: string;
  workspaceIcon?: string;
  botId?: string;
  [key: string]: unknown;
}

export interface UserIntegrationRow {
  id: string;
  user_id: string;
  provider: string;
  access_token: string | null;
  refresh_token: string | null;
  metadata: IntegrationMetadata;
  status: IntegrationStatus;
  last_sync_at: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

// ============================================
// Bridge Cache (Database Row)
// ============================================

export interface CachedData {
  id: string;
  userId: string;
  integrationId: string;
  sourceType: string;
  sourceId: string;
  data: Record<string, unknown>[];
  schema: SchemaDefinition;
  lastSyncedAt: Date;
  etag?: string;
  staleAfter?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface BridgeCacheRow {
  id: string;
  user_id: string;
  integration_id: string;
  source_type: string;
  source_id: string;
  data: Record<string, unknown>[];
  schema: SchemaDefinition;
  last_synced_at: string;
  etag: string | null;
  stale_after: string | null;
  created_at: string;
  updated_at: string;
}

// ============================================
// Notion-Specific Types
// ============================================

export interface NotionDatabase {
  id: string;
  title: string;
  icon?: NotionIcon;
  cover?: NotionCover;
  properties: Record<string, NotionProperty>;
  url?: string;
  createdTime?: string;
  lastEditedTime?: string;
}

export interface NotionIcon {
  type: 'emoji' | 'external' | 'file';
  emoji?: string;
  external?: { url: string };
  file?: { url: string };
}

export interface NotionCover {
  type: 'external' | 'file';
  external?: { url: string };
  file?: { url: string };
}

export interface NotionProperty {
  id: string;
  name: string;
  type: NotionPropertyType;
  [key: string]: unknown;
}

export type NotionPropertyType =
  | 'title'
  | 'rich_text'
  | 'number'
  | 'select'
  | 'multi_select'
  | 'date'
  | 'people'
  | 'files'
  | 'checkbox'
  | 'url'
  | 'email'
  | 'phone_number'
  | 'formula'
  | 'relation'
  | 'rollup'
  | 'created_time'
  | 'created_by'
  | 'last_edited_time'
  | 'last_edited_by'
  | 'status'
  | 'unique_id';

export interface NotionPage {
  id: string;
  object: 'page';
  createdTime: string;
  lastEditedTime: string;
  properties: Record<string, NotionPropertyValue>;
  url: string;
  icon?: NotionIcon;
  cover?: NotionCover;
}

export interface NotionPropertyValue {
  id: string;
  type: NotionPropertyType;
  [key: string]: unknown;
}

// ============================================
// Query Types
// ============================================

export interface QueryOptions {
  filters?: QueryFilter[];
  orderBy?: OrderByClause[];
  limit?: number;
  offset?: number;
  startCursor?: string;
}

export interface QueryFilter {
  field: string;
  operator: 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'contains' | 'ilike';
  value: unknown;
}

export interface OrderByClause {
  field: string;
  direction: 'asc' | 'desc';
}

export interface QueryResult<T = Record<string, unknown>> {
  data: T[];
  count: number;
  hasMore: boolean;
  nextCursor?: string;
}

// ============================================
// Bridge Service Interface
// ============================================

/**
 * Base interface for all bridge services.
 * Each external integration (Notion, Obsidian, etc.) implements this interface.
 */
export interface BridgeService {
  /** Provider identifier (e.g., 'notion', 'obsidian') */
  readonly provider: string;

  /**
   * Initialize OAuth flow to connect the service.
   * Typically redirects to the provider's auth page.
   */
  connect(): Promise<void>;

  /**
   * Disconnect the integration and clean up.
   * Removes tokens and cached data.
   */
  disconnect(): Promise<void>;

  /**
   * Get the current connection status.
   */
  getConnectionStatus(): Promise<ConnectionStatus>;

  /**
   * Check if the service is currently connected.
   */
  isConnected(): Promise<boolean>;
}

/**
 * Extended interface for services that expose databases/collections.
 */
export interface DatabaseBridgeService extends BridgeService {
  /**
   * List available databases/collections from the external service.
   */
  listDatabases(): Promise<NotionDatabase[]>;

  /**
   * Get a specific database by ID.
   */
  getDatabase(databaseId: string): Promise<NotionDatabase>;

  /**
   * Infer a StickerNest schema from an external database.
   */
  inferSchema(databaseId: string): Promise<SchemaDefinition>;

  /**
   * Query data from an external database with optional caching.
   */
  queryDatabase(databaseId: string, options?: QueryOptions): Promise<QueryResult>;
}

// ============================================
// Type Mapping Helpers
// ============================================

/**
 * Mapping from Notion property types to StickerNest field types.
 */
export const NOTION_TYPE_MAP: Record<NotionPropertyType, FieldType> = {
  title: 'text',
  rich_text: 'richtext',
  number: 'number',
  select: 'enum',
  multi_select: 'enum_multi',
  date: 'datetime',
  people: 'text', // Map to text (user names)
  files: 'asset_ref',
  checkbox: 'boolean',
  url: 'url',
  email: 'email',
  phone_number: 'text',
  formula: 'text', // Formula results as text
  relation: 'relation',
  rollup: 'text', // Rollup results as text
  created_time: 'datetime',
  created_by: 'text',
  last_edited_time: 'datetime',
  last_edited_by: 'text',
  status: 'enum',
  unique_id: 'text',
};

/**
 * Convert a Notion property type to a StickerNest field type.
 */
export function mapNotionTypeToFieldType(notionType: NotionPropertyType): FieldType {
  return NOTION_TYPE_MAP[notionType] ?? 'text';
}

// ============================================
// Error Types
// ============================================

export class BridgeError extends Error {
  constructor(
    message: string,
    public readonly code: BridgeErrorCode,
    public readonly provider: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'BridgeError';
  }
}

export type BridgeErrorCode =
  | 'NOT_CONNECTED'
  | 'TOKEN_EXPIRED'
  | 'RATE_LIMITED'
  | 'API_ERROR'
  | 'NETWORK_ERROR'
  | 'INVALID_DATABASE'
  | 'PERMISSION_DENIED'
  | 'CACHE_MISS';

export class NotionAPIError extends BridgeError {
  constructor(
    public readonly status: number,
    message: string,
    details?: unknown
  ) {
    super(message, NotionAPIError.getErrorCode(status), 'notion', details);
    this.name = 'NotionAPIError';
  }

  private static getErrorCode(status: number): BridgeErrorCode {
    switch (status) {
      case 401:
        return 'TOKEN_EXPIRED';
      case 403:
        return 'PERMISSION_DENIED';
      case 429:
        return 'RATE_LIMITED';
      default:
        return 'API_ERROR';
    }
  }
}

// ============================================
// Constants
// ============================================

/** Default cache TTL in milliseconds (5 minutes) */
export const DEFAULT_CACHE_TTL_MS = 5 * 60 * 1000;

/** Maximum records to fetch per request */
export const MAX_PAGE_SIZE = 100;

/** Notion API version */
export const NOTION_API_VERSION = '2022-06-28';
