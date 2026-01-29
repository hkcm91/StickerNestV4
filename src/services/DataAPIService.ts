/**
 * DataAPI Service
 *
 * Unified data access layer for widgets supporting both pull (query)
 * and push (subscribe) patterns with Supabase integration.
 */

import { supabaseClient, isLocalDevMode } from './supabaseClient';
import { getSchemaRegistryService } from './SchemaRegistryService';
import type {
  DataAPI,
  DataSource,
  DataSourceType,
  QueryOptions,
  GetOptions,
  QueryResult,
  SubscribeOptions,
  Subscription,
  DataChangeEvent,
  BatchOperation,
  BatchResult,
  ParsedSource,
  DataBindingConfig,
  ResolvedData,
  BindingWarning,
  SchemaDataRow,
  DataBindingRow,
} from '../types/data-api';
import type { SchemaDefinition, FieldDefinition } from '../types/schema';
import type {
  DatabaseBridgeService,
  BridgeError,
  QueryOptions as BridgeQueryOptions,
} from './bridges/types';
import { getBridgeAccessService, BridgeAccessError } from './BridgeAccessService';

// ============================================
// DataAPI Service Implementation
// ============================================

export class DataAPIService implements DataAPI {
  private userId: string;
  private defaultLimit: number;
  private subscriptions: Map<string, () => void> = new Map();
  private subscriptionCounter = 0;
  private schemaCache: Map<string, SchemaDefinition> = new Map();
  private bridgeServices: Map<string, DatabaseBridgeService> = new Map();

  constructor(userId: string, defaultLimit = 50) {
    this.userId = userId;
    this.defaultLimit = defaultLimit;
  }

  // ============================================
  // QUERY (Pull) Methods
  // ============================================

  /**
   * Query data from a schema
   */
  async query<T = Record<string, unknown>>(
    source: DataSource,
    options: QueryOptions = {}
  ): Promise<QueryResult<T>> {
    const parsed = this.parseSource(source.schema);

    // Demo data works without Supabase - check first before local dev mode
    if (parsed.type === 'demo') {
      return this.queryDemoData<T>(parsed, options);
    }

    if (isLocalDevMode || !supabaseClient) {
      return { data: [], count: 0, hasMore: false };
    }

    if (parsed.type === 'schema') {
      return this.querySchemaData<T>(parsed, options);
    } else if (parsed.type === 'bridge') {
      return this.queryBridgeData<T>(parsed, options);
    } else {
      throw new Error(`Unsupported source type: ${parsed.type}`);
    }
  }

  /**
   * Query demo data from static datasets
   */
  private async queryDemoData<T>(
    parsed: ParsedSource,
    options: QueryOptions
  ): Promise<QueryResult<T>> {
    const { getDemoDataService } = await import('./DemoDataService');
    const demoService = getDemoDataService();

    const datasetName = parsed.name;
    if (!datasetName || !demoService.isValidDataset(datasetName)) {
      throw new Error(`Unknown demo dataset: ${datasetName}. Available: products, tasks, contacts`);
    }

    return demoService.query<T>(datasetName, options);
  }

  /**
   * Query user schema data
   */
  private async querySchemaData<T>(
    parsed: ParsedSource,
    options: QueryOptions
  ): Promise<QueryResult<T>> {
    // Resolve schema ID
    const schemaId = await this.resolveSchemaId(parsed);
    if (!schemaId) {
      throw new Error(`Schema not found: ${parsed.namespace}.${parsed.name}`);
    }

    const limit = options.limit ?? this.defaultLimit;
    const offset = options.offset ?? 0;

    // Use the database function for complex queries
    const { data, error } = await supabaseClient!.rpc('query_schema_data', {
      p_schema_id: schemaId,
      p_user_id: this.userId,
      p_filters: JSON.stringify(options.where ?? []),
      p_order_by: JSON.stringify(options.orderBy ?? []),
      p_limit: limit,
      p_offset: offset,
    });

    if (error) {
      throw new Error(`Query failed: ${error.message}`);
    }

    const rows = data as SchemaDataRow[];
    const totalCount = rows.length > 0 ? Number(rows[0].total_count) : 0;

    return {
      data: rows.map((row) => ({
        id: row.id,
        ...row.data,
        _meta: {
          schemaId: row.schema_id,
          createdAt: row.created_at,
          updatedAt: row.updated_at,
          canvasId: row.canvas_id,
        },
      })) as T[],
      count: totalCount,
      hasMore: offset + rows.length < totalCount,
    };
  }

  /**
   * Query bridge data from external services (Notion, Obsidian, etc.)
   */
  private async queryBridgeData<T>(
    parsed: ParsedSource,
    options: QueryOptions
  ): Promise<QueryResult<T>> {
    // TODO: Re-enable paywall when marketplace is ready
    // const accessService = getBridgeAccessService(this.userId);
    // try {
    //   await accessService.verifyAccess(parsed.bridgeType!, parsed.bridgeId!, false);
    // } catch (error) {
    //   if (error instanceof BridgeAccessError) {
    //     throw new Error(
    //       `Access denied: ${error.message}. ` +
    //       `You need to purchase access to this ${parsed.bridgeType} data source.`
    //     );
    //   }
    //   throw error;
    // }

    // Get or create bridge service
    const bridge = await this.getBridgeService(parsed.bridgeType!);

    if (!bridge) {
      throw new Error(`Unsupported bridge type: ${parsed.bridgeType}`);
    }

    // Check connection status
    const status = await bridge.getConnectionStatus();
    if (!status.connected) {
      throw new Error(
        `${parsed.bridgeType} not connected. Please connect first.`
      );
    }

    // Transform DataAPI QueryOptions to Bridge QueryOptions
    const bridgeOptions: BridgeQueryOptions = {
      filters: options.where?.map((w) => ({
        field: w.field,
        operator: w.operator,
        value: w.value,
      })),
      orderBy: options.orderBy,
      limit: options.limit,
      offset: options.offset,
    };

    try {
      // Query the bridge (parsed.bridgeId contains the database/source ID)
      const result = await bridge.queryDatabase(parsed.bridgeId!, bridgeOptions);

      return {
        data: result.data as T[],
        count: result.count,
        hasMore: result.hasMore,
      };
    } catch (error) {
      // Handle bridge-specific errors with better messages
      const bridgeError = error as { code?: string; message?: string };

      if (bridgeError.code === 'RATE_LIMITED') {
        throw new Error(
          `${parsed.bridgeType} rate limit exceeded. Please try again later.`
        );
      }
      if (bridgeError.code === 'TOKEN_EXPIRED') {
        throw new Error(
          `${parsed.bridgeType} authentication expired. Please reconnect.`
        );
      }
      if (bridgeError.code === 'NETWORK_ERROR') {
        throw new Error(
          `Unable to reach ${parsed.bridgeType}. Please check your connection.`
        );
      }

      // Re-throw with context
      throw new Error(
        `Bridge query failed (${parsed.bridgeType}): ${bridgeError.message || 'Unknown error'}`
      );
    }
  }

  /**
   * Get or create a bridge service instance for the given type.
   * Caches instances for reuse across queries.
   */
  private async getBridgeService(
    bridgeType: string
  ): Promise<DatabaseBridgeService | null> {
    // Return cached instance if available
    if (this.bridgeServices.has(bridgeType)) {
      return this.bridgeServices.get(bridgeType)!;
    }

    // Create new bridge service based on type
    switch (bridgeType) {
      case 'notion': {
        const { createNotionBridge } = await import(
          './bridges/NotionBridgeService'
        );
        const bridge = createNotionBridge(this.userId);
        this.bridgeServices.set(bridgeType, bridge);
        return bridge;
      }
      // Future bridges can be added here:
      // case 'obsidian': { ... }
      // case 'airtable': { ... }
      default:
        return null;
    }
  }

  /**
   * Clear cached bridge service and disconnect.
   * Call this when user explicitly disconnects a bridge.
   */
  async clearBridgeService(bridgeType: string): Promise<void> {
    const bridge = this.bridgeServices.get(bridgeType);
    if (bridge) {
      try {
        await bridge.disconnect();
      } catch (error) {
        console.error(`Error disconnecting ${bridgeType} bridge:`, error);
      }
      this.bridgeServices.delete(bridgeType);
    }
  }

  /**
   * Clear all cached bridge services.
   * Call this on user logout or service destruction.
   */
  async clearAllBridgeServices(): Promise<void> {
    const disconnectPromises = Array.from(this.bridgeServices.entries()).map(
      async ([bridgeType, bridge]) => {
        try {
          await bridge.disconnect();
        } catch (error) {
          console.error(`Error disconnecting ${bridgeType} bridge:`, error);
        }
      }
    );
    await Promise.all(disconnectPromises);
    this.bridgeServices.clear();
  }

  /**
   * Get a single record by ID
   */
  async get<T = Record<string, unknown>>(
    source: DataSource,
    id: string,
    options: GetOptions = {}
  ): Promise<T | null> {
    const parsed = this.parseSource(source.schema);

    // Demo data works without Supabase
    if (parsed.type === 'demo') {
      const { getDemoDataService } = await import('./DemoDataService');
      const demoService = getDemoDataService();
      if (parsed.name && demoService.isValidDataset(parsed.name)) {
        return demoService.get<T>(parsed.name, id);
      }
      return null;
    }

    if (isLocalDevMode || !supabaseClient) {
      return null;
    }

    const { data, error } = await supabaseClient
      .from('widget_schema_data')
      .select('*')
      .eq('id', id)
      .eq('user_id', this.userId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      throw new Error(`Get failed: ${error.message}`);
    }

    return {
      id: data.id,
      ...data.data,
      _meta: {
        schemaId: data.schema_id,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
        canvasId: data.canvas_id,
      },
    } as T;
  }

  // ============================================
  // SUBSCRIBE (Push) Methods
  // ============================================

  /**
   * Subscribe to data changes
   */
  subscribe<T = Record<string, unknown>>(
    source: DataSource,
    callback: (data: T[], event: DataChangeEvent) => void,
    options: SubscribeOptions = {}
  ): Subscription {
    const parsed = this.parseSource(source.schema);

    // Demo data - return static data immediately (no real-time updates)
    if (parsed.type === 'demo') {
      const subscriptionId = `demo_sub_${++this.subscriptionCounter}_${Date.now()}`;
      // Fetch initial data
      if (options.fetchInitial !== false) {
        this.query<T>(source, options).then((result) => {
          callback(result.data, {
            type: 'insert',
            timestamp: Date.now(),
          });
        });
      }
      return {
        id: subscriptionId,
        unsubscribe: () => {},
      };
    }

    if (isLocalDevMode || !supabaseClient) {
      return {
        id: 'local-dev-sub',
        unsubscribe: () => {},
      };
    }

    const subscriptionId = `sub_${++this.subscriptionCounter}_${Date.now()}`;

    // Initial data fetch if requested
    if (options.fetchInitial !== false) {
      this.query<T>(source, options).then((result) => {
        callback(result.data, {
          type: 'insert',
          timestamp: Date.now(),
        });
      });
    }

    // Set up realtime subscription
    const channel = supabaseClient!
      .channel(subscriptionId)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'widget_schema_data',
          filter: `user_id=eq.${this.userId}`,
        },
        async (payload) => {
          // Re-query to get updated data
          const result = await this.query<T>(source, options);
          callback(result.data, {
            type: payload.eventType as 'insert' | 'update' | 'delete',
            old: payload.old as Record<string, unknown>,
            new: payload.new as Record<string, unknown>,
            timestamp: Date.now(),
          });
        }
      )
      .subscribe();

    const unsubscribe = () => {
      channel.unsubscribe();
      this.subscriptions.delete(subscriptionId);
    };

    this.subscriptions.set(subscriptionId, unsubscribe);

    return {
      id: subscriptionId,
      unsubscribe,
    };
  }

  /**
   * Subscribe to a single record
   */
  subscribeOne<T = Record<string, unknown>>(
    source: DataSource,
    id: string,
    callback: (data: T | null, event: DataChangeEvent) => void
  ): Subscription {
    if (isLocalDevMode || !supabaseClient) {
      return {
        id: 'local-dev-sub',
        unsubscribe: () => {},
      };
    }

    const subscriptionId = `sub_one_${++this.subscriptionCounter}_${Date.now()}`;

    // Initial fetch
    this.get<T>(source, id).then((data) => {
      callback(data, {
        type: 'insert',
        timestamp: Date.now(),
      });
    });

    // Set up realtime subscription
    const channel = supabaseClient!
      .channel(subscriptionId)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'widget_schema_data',
          filter: `id=eq.${id}`,
        },
        async (payload) => {
          if (payload.eventType === 'DELETE') {
            callback(null, {
              type: 'delete',
              old: payload.old as Record<string, unknown>,
              timestamp: Date.now(),
            });
          } else {
            const data = await this.get<T>(source, id);
            callback(data, {
              type: payload.eventType as 'insert' | 'update',
              new: payload.new as Record<string, unknown>,
              timestamp: Date.now(),
            });
          }
        }
      )
      .subscribe();

    const unsubscribe = () => {
      channel.unsubscribe();
      this.subscriptions.delete(subscriptionId);
    };

    this.subscriptions.set(subscriptionId, unsubscribe);

    return {
      id: subscriptionId,
      unsubscribe,
    };
  }

  // ============================================
  // MUTATE (Write) Methods
  // ============================================

  /**
   * Create a new record
   */
  async create<T = Record<string, unknown>>(
    source: DataSource,
    data: Partial<T>
  ): Promise<T> {
    if (isLocalDevMode || !supabaseClient) {
      throw new Error('Cannot create records in local dev mode');
    }

    const parsed = this.parseSource(source.schema);
    const schemaId = await this.resolveSchemaId(parsed);

    if (!schemaId) {
      throw new Error(`Schema not found: ${parsed.namespace}.${parsed.name}`);
    }

    // Use the database function for validation
    const { data: result, error } = await supabaseClient.rpc(
      'create_schema_data',
      {
        p_schema_id: schemaId,
        p_user_id: this.userId,
        p_data: data,
        p_canvas_id: null,
      }
    );

    if (error) {
      throw new Error(`Create failed: ${error.message}`);
    }

    return {
      id: result.id,
      ...result.data,
      _meta: {
        schemaId: result.schema_id,
        createdAt: result.created_at,
        updatedAt: result.updated_at,
      },
    } as T;
  }

  /**
   * Update an existing record
   */
  async update<T = Record<string, unknown>>(
    source: DataSource,
    id: string,
    data: Partial<T>
  ): Promise<T> {
    if (isLocalDevMode || !supabaseClient) {
      throw new Error('Cannot update records in local dev mode');
    }

    // Use the database function for validation and merging
    const { data: result, error } = await supabaseClient.rpc(
      'update_schema_data',
      {
        p_id: id,
        p_user_id: this.userId,
        p_data: data,
      }
    );

    if (error) {
      throw new Error(`Update failed: ${error.message}`);
    }

    return {
      id: result.id,
      ...result.data,
      _meta: {
        schemaId: result.schema_id,
        createdAt: result.created_at,
        updatedAt: result.updated_at,
      },
    } as T;
  }

  /**
   * Delete a record
   */
  async delete(source: DataSource, id: string): Promise<void> {
    if (isLocalDevMode || !supabaseClient) {
      throw new Error('Cannot delete records in local dev mode');
    }

    const { error } = await supabaseClient
      .from('widget_schema_data')
      .delete()
      .eq('id', id)
      .eq('user_id', this.userId);

    if (error) {
      throw new Error(`Delete failed: ${error.message}`);
    }
  }

  /**
   * Batch operations
   */
  async batch(operations: BatchOperation[]): Promise<BatchResult> {
    if (isLocalDevMode || !supabaseClient) {
      return {
        success: false,
        results: operations.map((op) => ({
          type: op.type,
          success: false,
          error: 'Local dev mode - batch operations disabled',
        })),
      };
    }

    // Transform operations for the database function
    const dbOperations = await Promise.all(
      operations.map(async (op) => {
        if (op.type === 'create' && op.source) {
          const parsed = this.parseSource(op.source.schema);
          const schemaId = await this.resolveSchemaId(parsed);
          return {
            type: op.type,
            schemaId,
            data: op.data,
          };
        }
        return {
          type: op.type,
          id: op.id,
          data: op.data,
        };
      })
    );

    const { data, error } = await supabaseClient.rpc('batch_schema_data', {
      p_user_id: this.userId,
      p_operations: dbOperations,
    });

    if (error) {
      return {
        success: false,
        results: [
          {
            type: 'create',
            success: false,
            error: error.message,
          },
        ],
      };
    }

    // Handle both array and object responses
    if (Array.isArray(data)) {
      return {
        success: data.every((r: any) => r.success),
        results: data,
      };
    }

    return {
      success: data.success ?? false,
      results: data.results ?? [data],
    };
  }

  // ============================================
  // Data Binding Methods
  // ============================================

  /**
   * Get binding configuration for a widget instance
   */
  async getBinding(widgetInstanceId: string): Promise<DataBindingConfig | null> {
    if (isLocalDevMode || !supabaseClient) {
      return null;
    }

    const { data, error } = await supabaseClient
      .from('widget_data_bindings')
      .select('*, widget_schema_registry(*)')
      .eq('widget_instance_id', widgetInstanceId)
      .eq('user_id', this.userId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      throw new Error(`Failed to get binding: ${error.message}`);
    }

    return this.rowToBindingConfig(data);
  }

  /**
   * Set binding configuration for a widget instance
   */
  async setBinding(
    widgetInstanceId: string,
    canvasId: string | null,
    config: DataBindingConfig
  ): Promise<void> {
    if (isLocalDevMode || !supabaseClient) {
      return;
    }

    const parsed = this.parseSource(config.source.schema);
    const schemaId = parsed.type === 'schema' ? await this.resolveSchemaId(parsed) : null;

    const { error } = await supabaseClient.rpc('set_widget_binding', {
      p_widget_instance_id: widgetInstanceId,
      p_user_id: this.userId,
      p_canvas_id: canvasId,
      p_source_type: parsed.type,
      p_source_schema_id: schemaId,
      p_source_identifier:
        parsed.type === 'bridge'
          ? `${parsed.bridgeType}.${parsed.bridgeId}`
          : null,
      p_mappings: config.mappings,
      p_default_query: config.defaultQuery ?? {},
      p_can_create: config.canCreate,
      p_can_update: config.canUpdate,
      p_can_delete: config.canDelete,
    });

    if (error) {
      throw new Error(`Failed to set binding: ${error.message}`);
    }
  }

  /**
   * Resolve field mappings with graceful degradation
   */
  resolveBindings(
    data: Record<string, unknown>,
    mappings: Record<string, string>,
    schemaFields: FieldDefinition[]
  ): ResolvedData {
    const values: Record<string, unknown> = {};
    const warnings: BindingWarning[] = [];

    for (const [role, fieldName] of Object.entries(mappings)) {
      const field = schemaFields.find((f) => f.name === fieldName);

      if (!field) {
        // Field was removed from schema
        warnings.push({
          role,
          field: fieldName,
          message: `Field "${fieldName}" no longer exists in schema`,
          code: 'FIELD_MISSING',
        });
        values[role] = null;
      } else if (!(fieldName in data)) {
        // Field exists but no value
        values[role] = field.defaultValue ?? null;
      } else {
        values[role] = data[fieldName];
      }
    }

    return { values, warnings };
  }

  // ============================================
  // Helper Methods
  // ============================================

  /**
   * Parse a source string into components
   */
  private parseSource(sourceString: string): ParsedSource {
    // Demo data sources: "demo.products", "demo.tasks", "demo.contacts"
    if (sourceString.startsWith('demo.')) {
      return {
        type: 'demo',
        name: sourceString.substring(5),
      };
    }

    // Core tables: "core.stickers"
    if (sourceString.startsWith('core.')) {
      return {
        type: 'core',
        name: sourceString.substring(5),
      };
    }

    // Bridge sources: "bridge.notion.database_id"
    if (sourceString.startsWith('bridge.')) {
      const parts = sourceString.split('.');
      return {
        type: 'bridge',
        bridgeType: parts[1],
        bridgeId: parts.slice(2).join('.'),
      };
    }

    // User schemas: "namespace.schema_name"
    const parts = sourceString.split('.');
    return {
      type: 'schema',
      namespace: parts[0],
      name: parts.slice(1).join('.'),
    };
  }

  /**
   * Resolve schema ID from namespace.name
   */
  private async resolveSchemaId(parsed: ParsedSource): Promise<string | null> {
    if (parsed.schemaId) {
      return parsed.schemaId;
    }

    const cacheKey = `${parsed.namespace}.${parsed.name}`;
    let schema = this.schemaCache.get(cacheKey);

    if (!schema) {
      const schemaService = getSchemaRegistryService(this.userId);
      schema = await schemaService.getSchema(
        parsed.namespace!,
        parsed.name!
      );

      if (schema) {
        this.schemaCache.set(cacheKey, schema);
      }
    }

    return schema?.id ?? null;
  }

  /**
   * Convert database row to binding config
   */
  private rowToBindingConfig(row: DataBindingRow & { widget_schema_registry?: any }): DataBindingConfig {
    const sourceType = row.source_type as DataSourceType;
    let sourceSchema: string;

    if (sourceType === 'schema' && row.widget_schema_registry) {
      sourceSchema = `${row.widget_schema_registry.namespace}.${row.widget_schema_registry.name}`;
    } else if (sourceType === 'bridge' && row.source_identifier) {
      sourceSchema = `bridge.${row.source_identifier}`;
    } else {
      sourceSchema = row.source_identifier ?? '';
    }

    return {
      source: { schema: sourceSchema, type: sourceType },
      mappings: row.mappings,
      defaultQuery: row.default_query ?? undefined,
      canCreate: row.can_create,
      canUpdate: row.can_update,
      canDelete: row.can_delete,
    };
  }

  /**
   * Clean up all subscriptions and bridge services
   */
  destroy(): void {
    for (const unsubscribe of this.subscriptions.values()) {
      unsubscribe();
    }
    this.subscriptions.clear();
    this.schemaCache.clear();
    // Clear bridge services (async but we don't wait)
    this.clearAllBridgeServices().catch((err) =>
      console.error('Error clearing bridge services:', err)
    );
  }
}

// ============================================
// Service Factory
// ============================================

let serviceInstance: DataAPIService | null = null;

export function getDataAPIService(userId: string): DataAPIService {
  if (!serviceInstance || (serviceInstance as any).userId !== userId) {
    serviceInstance?.destroy();
    serviceInstance = new DataAPIService(userId);
  }
  return serviceInstance;
}

// ============================================
// Convenience Functions
// ============================================

/**
 * Create a DataSource object from a string
 */
export function dataSource(schema: string): DataSource {
  return { schema };
}

/**
 * Build query options with fluent API
 */
export class QueryBuilder {
  private options: QueryOptions = {};

  where(
    field: string,
    operator: QueryOptions['where'][0]['operator'],
    value: unknown
  ): this {
    if (!this.options.where) {
      this.options.where = [];
    }
    this.options.where.push({ field, operator, value });
    return this;
  }

  orderBy(field: string, direction: 'asc' | 'desc' = 'asc'): this {
    if (!this.options.orderBy) {
      this.options.orderBy = [];
    }
    this.options.orderBy.push({ field, direction });
    return this;
  }

  limit(count: number): this {
    this.options.limit = count;
    return this;
  }

  offset(count: number): this {
    this.options.offset = count;
    return this;
  }

  include(relation: string, select?: string[]): this {
    if (!this.options.include) {
      this.options.include = [];
    }
    this.options.include.push({ relation, select });
    return this;
  }

  select(...fields: string[]): this {
    this.options.select = fields;
    return this;
  }

  build(): QueryOptions {
    return this.options;
  }
}

export function query(): QueryBuilder {
  return new QueryBuilder();
}
