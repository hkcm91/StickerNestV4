/**
 * StickerNest v5 - Platform Layer Types
 *
 * Core type definitions for the platform abstraction layer.
 * These types define the contracts between platform services
 * and the rest of the application.
 *
 * @module platform/types
 * @version 5.0.0
 */

// ============================================================================
// Common Types
// ============================================================================

/**
 * Standard result type for all platform operations
 */
export interface PlatformResult<T> {
  success: boolean;
  data?: T;
  error?: PlatformError;
}

/**
 * Standard error type for platform operations
 */
export interface PlatformError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
  recoverable?: boolean;
}

/**
 * Platform operation status
 */
export type PlatformStatus = 'idle' | 'loading' | 'success' | 'error';

/**
 * Cache configuration for platform services
 */
export interface CacheConfig {
  enabled: boolean;
  ttlMs: number;
  maxEntries?: number;
}

// ============================================================================
// Auth Types
// ============================================================================

/**
 * User profile from the platform layer
 */
export interface PlatformUser {
  id: string;
  email: string;
  username: string;
  displayName?: string;
  avatarUrl?: string;
  role: UserRole;
  createdAt: string;
  updatedAt?: string;
  metadata?: Record<string, unknown>;
}

export type UserRole = 'user' | 'creator' | 'admin';

/**
 * Authentication session
 */
export interface AuthSession {
  user: PlatformUser;
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
  provider: AuthProvider;
}

export type AuthProvider = 'email' | 'google' | 'github' | 'discord' | 'apple' | 'demo';

/**
 * Auth state for reactive components
 */
export interface AuthState {
  isAuthenticated: boolean;
  isLoading: boolean;
  user: PlatformUser | null;
  session: AuthSession | null;
  error: PlatformError | null;
}

/**
 * Auth service interface - contract for auth implementations
 */
export interface IAuthService {
  // State
  getState(): AuthState;
  subscribe(callback: (state: AuthState) => void): () => void;

  // Authentication
  signIn(email: string, password: string): Promise<PlatformResult<AuthSession>>;
  signUp(email: string, password: string, username: string): Promise<PlatformResult<AuthSession>>;
  signOut(): Promise<PlatformResult<void>>;
  signInWithOAuth(provider: AuthProvider): Promise<PlatformResult<AuthSession>>;

  // Session management
  refreshSession(): Promise<PlatformResult<AuthSession>>;
  getSession(): AuthSession | null;
  isSessionValid(): boolean;

  // Token management
  getAccessToken(): string | null;

  // Dev mode
  isDevModeAvailable(): boolean;
  signInDevMode(): Promise<PlatformResult<AuthSession>>;
}

// ============================================================================
// Content Types
// ============================================================================

/**
 * Content item in the platform
 */
export interface ContentItem {
  id: string;
  ownerId: string;
  type: ContentType;
  name: string;
  description?: string;
  mimeType: string;
  size: number;
  url?: string;
  thumbnailUrl?: string;
  metadata: ContentMetadata;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}

export type ContentType =
  | 'image'
  | 'sticker'
  | 'lottie'
  | 'widget'
  | 'canvas'
  | 'template'
  | 'document'
  | 'blob';

/**
 * Content metadata
 */
export interface ContentMetadata {
  width?: number;
  height?: number;
  duration?: number;
  frameCount?: number;
  version?: string;
  encrypted?: boolean;
  checksum?: string;
  [key: string]: unknown;
}

/**
 * Upload progress tracking
 */
export interface UploadProgress {
  loaded: number;
  total: number;
  percentage: number;
  status: 'pending' | 'uploading' | 'processing' | 'complete' | 'error';
}

/**
 * Content service interface - contract for content implementations
 */
export interface IContentService {
  // CRUD operations
  upload(file: File, options?: UploadOptions): Promise<PlatformResult<ContentItem>>;
  get(id: string): Promise<PlatformResult<ContentItem>>;
  list(options?: ListOptions): Promise<PlatformResult<ContentItem[]>>;
  update(id: string, updates: Partial<ContentItem>): Promise<PlatformResult<ContentItem>>;
  delete(id: string): Promise<PlatformResult<void>>;

  // URL management
  getPublicUrl(id: string): Promise<PlatformResult<string>>;
  getSignedUrl(id: string, expiresIn?: number): Promise<PlatformResult<string>>;

  // Progress tracking
  onProgress(callback: (progress: UploadProgress) => void): () => void;
}

export interface UploadOptions {
  type?: ContentType;
  name?: string;
  tags?: string[];
  metadata?: ContentMetadata;
  encrypted?: boolean;
  onProgress?: (progress: UploadProgress) => void;
}

export interface ListOptions {
  type?: ContentType | ContentType[];
  tags?: string[];
  ownerId?: string;
  limit?: number;
  offset?: number;
  orderBy?: 'createdAt' | 'updatedAt' | 'name' | 'size';
  orderDirection?: 'asc' | 'desc';
}

// ============================================================================
// Data Source Types
// ============================================================================

/**
 * External data source definition
 */
export interface DataSource {
  id: string;
  name: string;
  provider: DataProvider;
  connectionStatus: ConnectionStatus;
  schema?: DataSchema;
  metadata?: Record<string, unknown>;
  createdAt: string;
  lastSyncedAt?: string;
}

export type DataProvider =
  | 'notion'
  | 'obsidian'
  | 'airtable'
  | 'google-sheets'
  | 'json'
  | 'csv'
  | 'local';

export type ConnectionStatus = 'connected' | 'disconnected' | 'error' | 'pending';

/**
 * Data schema inferred from source
 */
export interface DataSchema {
  fields: DataField[];
  primaryKey?: string;
  relations?: DataRelation[];
}

export interface DataField {
  name: string;
  type: DataFieldType;
  required: boolean;
  defaultValue?: unknown;
  options?: Record<string, unknown>;
}

export type DataFieldType =
  | 'string'
  | 'number'
  | 'boolean'
  | 'date'
  | 'datetime'
  | 'array'
  | 'object'
  | 'reference'
  | 'rich-text'
  | 'select'
  | 'multi-select'
  | 'url'
  | 'email'
  | 'file';

export interface DataRelation {
  field: string;
  targetSource: string;
  targetField: string;
  type: 'one-to-one' | 'one-to-many' | 'many-to-many';
}

/**
 * Query options for data sources
 */
export interface DataQuery {
  filter?: DataFilter[];
  sort?: DataSort[];
  limit?: number;
  offset?: number;
  fields?: string[];
}

export interface DataFilter {
  field: string;
  operator: FilterOperator;
  value: unknown;
}

export type FilterOperator =
  | 'eq'
  | 'ne'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'contains'
  | 'starts_with'
  | 'ends_with'
  | 'in'
  | 'not_in'
  | 'is_null'
  | 'is_not_null';

export interface DataSort {
  field: string;
  direction: 'asc' | 'desc';
}

/**
 * Query result from data source
 */
export interface DataQueryResult<T = Record<string, unknown>> {
  items: T[];
  total: number;
  hasMore: boolean;
  cursor?: string;
}

/**
 * Data source service interface - contract for data source implementations
 */
export interface IDataSourceService {
  // Connection management
  connect(provider: DataProvider, credentials: DataCredentials): Promise<PlatformResult<DataSource>>;
  disconnect(sourceId: string): Promise<PlatformResult<void>>;
  getConnectionStatus(sourceId: string): ConnectionStatus;

  // Source management
  listSources(): Promise<PlatformResult<DataSource[]>>;
  getSource(id: string): Promise<PlatformResult<DataSource>>;

  // Schema
  getSchema(sourceId: string): Promise<PlatformResult<DataSchema>>;
  inferSchema(sourceId: string): Promise<PlatformResult<DataSchema>>;

  // Data operations
  query<T = Record<string, unknown>>(sourceId: string, query?: DataQuery): Promise<PlatformResult<DataQueryResult<T>>>;
  subscribe<T = Record<string, unknown>>(sourceId: string, query: DataQuery, callback: (result: DataQueryResult<T>) => void): () => void;

  // Sync
  sync(sourceId: string): Promise<PlatformResult<void>>;
  getLastSyncTime(sourceId: string): Date | null;
}

export interface DataCredentials {
  apiKey?: string;
  accessToken?: string;
  refreshToken?: string;
  workspaceId?: string;
  databaseId?: string;
  filePath?: string;
  [key: string]: unknown;
}

// ============================================================================
// Storage Types
// ============================================================================

/**
 * Storage adapter interface for different backends
 */
export interface IStorageAdapter {
  // Key-value operations
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, options?: StorageOptions): Promise<void>;
  remove(key: string): Promise<void>;
  clear(): Promise<void>;

  // Existence check
  exists(key: string): Promise<boolean>;

  // List operations
  keys(prefix?: string): Promise<string[]>;

  // Batch operations
  getMany<T>(keys: string[]): Promise<Map<string, T | null>>;
  setMany<T>(entries: Map<string, T>, options?: StorageOptions): Promise<void>;
  removeMany(keys: string[]): Promise<void>;
}

export interface StorageOptions {
  ttlMs?: number;
  encrypt?: boolean;
}

// ============================================================================
// Platform Configuration
// ============================================================================

/**
 * Platform configuration
 */
export interface PlatformConfig {
  // Auth
  authProvider: 'supabase' | 'custom' | 'demo';

  // Storage
  storageProvider: 'supabase' | 'local' | 'indexeddb';

  // Content
  contentBucket?: string;
  maxUploadSize?: number;

  // Data sources
  enabledProviders?: DataProvider[];

  // Cache
  cache: CacheConfig;

  // Dev mode
  enableDevMode?: boolean;

  // API
  apiBaseUrl?: string;
}

/**
 * Default platform configuration
 */
export const DEFAULT_PLATFORM_CONFIG: PlatformConfig = {
  authProvider: 'supabase',
  storageProvider: 'supabase',
  contentBucket: 'content-vault-blobs',
  maxUploadSize: 500 * 1024 * 1024, // 500MB
  enabledProviders: ['notion', 'json', 'csv', 'local'],
  cache: {
    enabled: true,
    ttlMs: 5 * 60 * 1000, // 5 minutes
    maxEntries: 1000,
  },
  enableDevMode: true,
};

// ============================================================================
// Event Types
// ============================================================================

/**
 * Platform events for cross-service communication
 */
export type PlatformEvent =
  | { type: 'auth:signed-in'; payload: AuthSession }
  | { type: 'auth:signed-out'; payload: null }
  | { type: 'auth:session-refreshed'; payload: AuthSession }
  | { type: 'auth:error'; payload: PlatformError }
  | { type: 'content:uploaded'; payload: ContentItem }
  | { type: 'content:deleted'; payload: { id: string } }
  | { type: 'data:connected'; payload: DataSource }
  | { type: 'data:disconnected'; payload: { sourceId: string } }
  | { type: 'data:synced'; payload: { sourceId: string } }
  | { type: 'data:error'; payload: { sourceId: string; error: PlatformError } };

/**
 * Platform event handler
 */
export type PlatformEventHandler = (event: PlatformEvent) => void;
