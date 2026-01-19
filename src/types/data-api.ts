/**
 * DataAPI Type Definitions
 *
 * Types for the unified data access layer that widgets use to
 * read and write data with both pull (query) and push (subscribe) patterns.
 */

import type { SchemaDefinition, FieldDefinition } from './schema';

// ============================================
// Data Source
// ============================================

export type DataSourceType = 'schema' | 'core' | 'bridge' | 'demo';

export interface DataSource {
  /**
   * Source identifier:
   * - For user schemas: "namespace.schema_name"
   * - For core tables: "core.stickers", "core.widgets", etc.
   * - For bridges: "bridge.notion.database_id"
   */
  schema: string;
  /** Resolved source type */
  type?: DataSourceType;
}

// ============================================
// Query Types
// ============================================

export type WhereOperator =
  | 'eq'
  | 'neq'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'in'
  | 'contains'
  | 'ilike';

export interface WhereClause {
  field: string;
  operator: WhereOperator;
  value: unknown;
}

export interface OrderByClause {
  field: string;
  direction: 'asc' | 'desc';
}

export interface IncludeClause {
  /** Relationship name from schema */
  relation: string;
  /** Fields to include from related records */
  select?: string[];
  /** Filter related records */
  where?: WhereClause[];
}

export interface QueryOptions {
  /** Filter conditions */
  where?: WhereClause[];
  /** Sort order */
  orderBy?: OrderByClause[];
  /** Maximum records to return */
  limit?: number;
  /** Records to skip (for pagination) */
  offset?: number;
  /** Related records to include */
  include?: IncludeClause[];
  /** Specific fields to select */
  select?: string[];
}

export interface GetOptions {
  /** Related records to include */
  include?: IncludeClause[];
  /** Specific fields to select */
  select?: string[];
}

// ============================================
// Query Results
// ============================================

export interface QueryResult<T = Record<string, unknown>> {
  /** The data records */
  data: T[];
  /** Total count (for pagination) */
  count: number;
  /** Whether more records exist */
  hasMore: boolean;
}

// ============================================
// Subscription Types
// ============================================

export type DataChangeType = 'insert' | 'update' | 'delete';

export interface DataChangeEvent {
  type: DataChangeType;
  /** Record before change (for update/delete) */
  old?: Record<string, unknown>;
  /** Record after change (for insert/update) */
  new?: Record<string, unknown>;
  /** Event timestamp */
  timestamp: number;
}

export interface Subscription {
  /** Unique subscription ID */
  id: string;
  /** Call to stop listening */
  unsubscribe: () => void;
}

export interface SubscribeOptions extends QueryOptions {
  /** Whether to fetch initial data (default: true) */
  fetchInitial?: boolean;
}

// ============================================
// Mutation Types
// ============================================

export type BatchOperationType = 'create' | 'update' | 'delete';

export interface BatchOperation {
  type: BatchOperationType;
  /** Source for create operations */
  source?: DataSource;
  /** Record ID for update/delete */
  id?: string;
  /** Data for create/update */
  data?: Record<string, unknown>;
}

export interface BatchResult {
  success: boolean;
  results: Array<{
    type: BatchOperationType;
    success: boolean;
    id?: string;
    error?: string;
  }>;
}

// ============================================
// DataAPI Interface
// ============================================

export interface DataAPI {
  // === QUERY (Pull) ===

  /**
   * Query data from a schema
   */
  query<T = Record<string, unknown>>(
    source: DataSource,
    options?: QueryOptions
  ): Promise<QueryResult<T>>;

  /**
   * Get a single record by ID
   */
  get<T = Record<string, unknown>>(
    source: DataSource,
    id: string,
    options?: GetOptions
  ): Promise<T | null>;

  // === SUBSCRIBE (Push) ===

  /**
   * Subscribe to data changes
   */
  subscribe<T = Record<string, unknown>>(
    source: DataSource,
    callback: (data: T[], event: DataChangeEvent) => void,
    options?: SubscribeOptions
  ): Subscription;

  /**
   * Subscribe to a single record
   */
  subscribeOne<T = Record<string, unknown>>(
    source: DataSource,
    id: string,
    callback: (data: T | null, event: DataChangeEvent) => void
  ): Subscription;

  // === MUTATE (Write) ===

  /**
   * Create a new record
   */
  create<T = Record<string, unknown>>(
    source: DataSource,
    data: Partial<T>
  ): Promise<T>;

  /**
   * Update an existing record
   */
  update<T = Record<string, unknown>>(
    source: DataSource,
    id: string,
    data: Partial<T>
  ): Promise<T>;

  /**
   * Delete a record
   */
  delete(source: DataSource, id: string): Promise<void>;

  /**
   * Batch operations
   */
  batch(operations: BatchOperation[]): Promise<BatchResult>;
}

// ============================================
// Data Binding Configuration
// ============================================

export interface DataBindingConfig {
  /** Data source */
  source: DataSource;
  /** Field mappings: widget role → schema field */
  mappings: Record<string, string>;
  /** Default query options (saved with widget) */
  defaultQuery?: QueryOptions;
  /** Permission flags */
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}

// ============================================
// Resolved Data Types
// ============================================

export interface BindingWarning {
  role: string;
  field: string;
  message: string;
  code: 'FIELD_MISSING' | 'TYPE_MISMATCH' | 'FIELD_REMOVED';
}

export interface ResolvedData {
  /** Mapped values keyed by widget role */
  values: Record<string, unknown>;
  /** Warnings for missing/incompatible fields */
  warnings: BindingWarning[];
}

// ============================================
// Database Row Types
// ============================================

export interface DataBindingRow {
  id: string;
  user_id: string;
  widget_instance_id: string;
  canvas_id: string | null;
  source_type: DataSourceType;
  source_schema_id: string | null;
  source_identifier: string | null;
  mappings: Record<string, string>;
  default_query: QueryOptions | null;
  can_create: boolean;
  can_update: boolean;
  can_delete: boolean;
  created_at: string;
  updated_at: string;
}

export interface SchemaDataRow {
  id: string;
  schema_id: string;
  user_id: string;
  data: Record<string, unknown>;
  canvas_id: string | null;
  created_at: string;
  updated_at: string;
  total_count?: number;
}

// ============================================
// Widget Data Integration
// ============================================

/**
 * Data access methods exposed to widgets via WidgetAPI
 */
export interface WidgetDataAPI {
  /**
   * Query the widget's bound data source
   */
  query: (options?: QueryOptions) => Promise<QueryResult>;

  /**
   * Get current data (from last query/subscription)
   */
  current: () => Record<string, unknown>[] | null;

  /**
   * Subscribe to data changes (auto-calls onDataChange)
   */
  subscribe: (options?: SubscribeOptions) => Subscription;

  /**
   * Create record in bound source (if permitted)
   */
  create: (data: Record<string, unknown>) => Promise<Record<string, unknown>>;

  /**
   * Update record in bound source (if permitted)
   */
  update: (
    id: string,
    data: Record<string, unknown>
  ) => Promise<Record<string, unknown>>;

  /**
   * Delete record in bound source (if permitted)
   */
  delete: (id: string) => Promise<void>;
}

// ============================================
// Service Types
// ============================================

export interface DataAPIServiceOptions {
  /** User ID for queries */
  userId: string;
  /** Default page size */
  defaultLimit?: number;
}

export interface ParsedSource {
  type: DataSourceType;
  namespace?: string;
  name?: string;
  bridgeType?: string;
  bridgeId?: string;
  schemaId?: string;
}

// ============================================
// Type Guards
// ============================================

export function isWhereOperator(op: string): op is WhereOperator {
  return [
    'eq',
    'neq',
    'gt',
    'gte',
    'lt',
    'lte',
    'in',
    'contains',
    'ilike',
  ].includes(op);
}

export function isDataChangeType(type: string): type is DataChangeType {
  return ['insert', 'update', 'delete'].includes(type);
}

export function isDataSourceType(type: string): type is DataSourceType {
  return ['schema', 'core', 'bridge', 'demo'].includes(type);
}
