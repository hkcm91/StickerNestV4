/**
 * StickerNest v5 - Platform Data Source Service
 *
 * Unified service for connecting to and querying external data sources.
 * Abstracts over different providers (Notion, Obsidian, JSON, CSV, etc.)
 * and provides a consistent interface for data operations.
 *
 * Features:
 * - Multi-provider support
 * - Schema inference
 * - Query building and filtering
 * - Subscription-based updates
 * - Connection management
 * - Caching with TTL
 *
 * @module platform/data
 * @version 5.0.0
 */

import { supabaseClient, isLocalDevMode } from '../../services/supabaseClient';
import { checkRateLimit, generateSecureToken } from '../utils/security';
import { STORAGE_KEYS, CACHE_CONFIG, RATE_LIMITS, ERROR_CODES } from '../utils/constants';
import type {
  IDataSourceService,
  DataSource,
  DataProvider,
  ConnectionStatus,
  DataSchema,
  DataField,
  DataFieldType,
  DataQuery,
  DataQueryResult,
  DataCredentials,
  PlatformResult,
  PlatformError,
} from '../types';

// ============================================================================
// Constants
// ============================================================================

const CACHE_TTL_MS = CACHE_CONFIG.DEFAULT_TTL_MS;
const LOCAL_STORAGE_KEY = STORAGE_KEYS.DATA_SOURCES;

// ============================================================================
// Types
// ============================================================================

interface CacheEntry<T> {
  data: T;
  timestamp: number;
  etag?: string;
}

type DataSubscriber<T> = (result: DataQueryResult<T>) => void;

// ============================================================================
// Helpers
// ============================================================================

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
}

function createError(code: string, message: string, recoverable = true): PlatformError {
  return { code, message, recoverable };
}

/**
 * Infer field type from JavaScript value
 */
function inferFieldType(value: unknown): DataFieldType {
  if (value === null || value === undefined) return 'string';
  if (typeof value === 'boolean') return 'boolean';
  if (typeof value === 'number') return 'number';
  if (Array.isArray(value)) return 'array';
  if (value instanceof Date) return 'datetime';
  if (typeof value === 'object') return 'object';

  // String patterns
  const strVal = String(value);
  if (/^\d{4}-\d{2}-\d{2}T/.test(strVal)) return 'datetime';
  if (/^\d{4}-\d{2}-\d{2}$/.test(strVal)) return 'date';
  if (/^https?:\/\//.test(strVal)) return 'url';
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(strVal)) return 'email';

  return 'string';
}

/**
 * Infer schema from data array
 */
function inferSchemaFromData(data: Record<string, unknown>[]): DataSchema {
  if (!data.length) {
    return { fields: [] };
  }

  const fieldMap = new Map<string, DataFieldType>();

  // Sample multiple rows for better type inference
  const sampleSize = Math.min(data.length, 100);
  for (let i = 0; i < sampleSize; i++) {
    const row = data[i];
    for (const [key, value] of Object.entries(row)) {
      const inferred = inferFieldType(value);
      const existing = fieldMap.get(key);
      if (!existing) {
        fieldMap.set(key, inferred);
      } else if (existing !== inferred && inferred !== 'string') {
        // If types conflict, keep the more specific type
        // unless the new type is just 'string'
      }
    }
  }

  const fields: DataField[] = Array.from(fieldMap.entries()).map(([name, type]) => ({
    name,
    type,
    required: false,
  }));

  // Try to identify primary key
  const idField = fields.find(f =>
    f.name === 'id' || f.name === '_id' || f.name.endsWith('Id')
  );

  return {
    fields,
    primaryKey: idField?.name,
  };
}

// ============================================================================
// Local Storage Implementation
// ============================================================================

interface LocalStorageData {
  sources: DataSource[];
  data: Record<string, Record<string, unknown>[]>;
}

function getLocalData(): LocalStorageData {
  try {
    const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch {
    // Ignore errors
  }
  return { sources: [], data: {} };
}

function saveLocalData(data: LocalStorageData): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.error('[DataSourceService] Failed to save local data:', e);
  }
}

// ============================================================================
// DataSourceService Class
// ============================================================================

/**
 * Platform data source service
 */
export class DataSourceService implements IDataSourceService {
  private userId: string;
  private cache = new Map<string, CacheEntry<DataQueryResult<Record<string, unknown>>>>();
  private subscribers = new Map<string, Set<DataSubscriber<Record<string, unknown>>>>();
  private connectionStatuses = new Map<string, ConnectionStatus>();
  private lastSyncTimes = new Map<string, Date>();

  constructor(userId: string) {
    this.userId = userId;
  }

  // ============================================================================
  // Connection Management
  // ============================================================================

  async connect(provider: DataProvider, credentials: DataCredentials): Promise<PlatformResult<DataSource>> {
    console.log(`[DataSourceService] Connecting to ${provider}...`);

    // For now, only support JSON and local providers in local mode
    if (isLocalDevMode || !supabaseClient) {
      return this.connectLocal(provider, credentials);
    }

    // Delegate to provider-specific connection logic
    switch (provider) {
      case 'notion':
        return this.connectNotion(credentials);
      case 'json':
        return this.connectJSON(credentials);
      case 'csv':
        return this.connectCSV(credentials);
      case 'local':
        return this.connectLocal(provider, credentials);
      default:
        return {
          success: false,
          error: createError('UNSUPPORTED_PROVIDER', `Provider '${provider}' is not supported yet`),
        };
    }
  }

  private async connectLocal(provider: DataProvider, credentials: DataCredentials): Promise<PlatformResult<DataSource>> {
    const id = generateId();
    const source: DataSource = {
      id,
      name: credentials.name as string || `${provider} source`,
      provider,
      connectionStatus: 'connected',
      createdAt: new Date().toISOString(),
    };

    // Store data if provided
    if (credentials.data) {
      const storage = getLocalData();
      storage.sources.push(source);
      storage.data[id] = credentials.data as Record<string, unknown>[];
      saveLocalData(storage);

      // Infer schema
      source.schema = inferSchemaFromData(credentials.data as Record<string, unknown>[]);
    }

    this.connectionStatuses.set(id, 'connected');
    return { success: true, data: source };
  }

  private async connectJSON(credentials: DataCredentials): Promise<PlatformResult<DataSource>> {
    try {
      const data = credentials.data as Record<string, unknown>[] || [];
      return this.connectLocal('json', { ...credentials, data });
    } catch (error) {
      return {
        success: false,
        error: createError('CONNECTION_FAILED', error instanceof Error ? error.message : 'Failed to connect'),
      };
    }
  }

  private async connectCSV(credentials: DataCredentials): Promise<PlatformResult<DataSource>> {
    // For CSV, we expect the data to be pre-parsed
    try {
      const data = credentials.data as Record<string, unknown>[] || [];
      return this.connectLocal('csv', { ...credentials, data });
    } catch (error) {
      return {
        success: false,
        error: createError('CONNECTION_FAILED', error instanceof Error ? error.message : 'Failed to connect'),
      };
    }
  }

  private async connectNotion(credentials: DataCredentials): Promise<PlatformResult<DataSource>> {
    if (!supabaseClient) {
      return {
        success: false,
        error: createError('NO_BACKEND', 'Notion requires Supabase backend'),
      };
    }

    try {
      // Store integration credentials
      const { data: integration, error } = await supabaseClient
        .from('user_integrations')
        .upsert({
          user_id: this.userId,
          provider: 'notion',
          access_token: credentials.accessToken,
          metadata: {
            workspaceId: credentials.workspaceId,
            databaseId: credentials.databaseId,
          },
          status: 'active',
        })
        .select()
        .single();

      if (error) {
        return {
          success: false,
          error: createError('CONNECTION_FAILED', error.message),
        };
      }

      const source: DataSource = {
        id: integration.id,
        name: `Notion Database`,
        provider: 'notion',
        connectionStatus: 'connected',
        metadata: integration.metadata,
        createdAt: integration.created_at,
      };

      this.connectionStatuses.set(source.id, 'connected');
      return { success: true, data: source };
    } catch (error) {
      return {
        success: false,
        error: createError('CONNECTION_FAILED', error instanceof Error ? error.message : 'Failed to connect'),
      };
    }
  }

  async disconnect(sourceId: string): Promise<PlatformResult<void>> {
    this.connectionStatuses.set(sourceId, 'disconnected');

    // Clean up all cache entries for this source
    const cacheKeys = Array.from(this.cache.keys());
    for (const key of cacheKeys) {
      if (key === sourceId || key.startsWith(sourceId + ':')) {
        this.cache.delete(key);
      }
    }

    // Clean up all subscribers for this source
    const subscriberKeys = Array.from(this.subscribers.keys());
    for (const key of subscriberKeys) {
      if (key === sourceId || key.startsWith(sourceId + ':')) {
        this.subscribers.delete(key);
      }
    }

    if (isLocalDevMode || !supabaseClient) {
      const storage = getLocalData();
      storage.sources = storage.sources.filter(s => s.id !== sourceId);
      delete storage.data[sourceId];
      saveLocalData(storage);
      return { success: true };
    }

    try {
      await supabaseClient
        .from('user_integrations')
        .update({ status: 'revoked' })
        .eq('id', sourceId)
        .eq('user_id', this.userId);

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: createError('DISCONNECT_FAILED', error instanceof Error ? error.message : 'Failed to disconnect'),
      };
    }
  }

  getConnectionStatus(sourceId: string): ConnectionStatus {
    return this.connectionStatuses.get(sourceId) || 'disconnected';
  }

  // ============================================================================
  // Source Management
  // ============================================================================

  async listSources(): Promise<PlatformResult<DataSource[]>> {
    if (isLocalDevMode || !supabaseClient) {
      const storage = getLocalData();
      return { success: true, data: storage.sources };
    }

    try {
      const { data, error } = await supabaseClient
        .from('user_integrations')
        .select('*')
        .eq('user_id', this.userId)
        .eq('status', 'active');

      if (error) {
        return {
          success: false,
          error: createError('FETCH_FAILED', error.message),
        };
      }

      const sources: DataSource[] = (data || []).map(row => ({
        id: row.id,
        name: `${row.provider} connection`,
        provider: row.provider as DataProvider,
        connectionStatus: row.status === 'active' ? 'connected' : 'disconnected',
        metadata: row.metadata,
        createdAt: row.created_at,
        lastSyncedAt: row.last_sync_at,
      }));

      return { success: true, data: sources };
    } catch (error) {
      return {
        success: false,
        error: createError('FETCH_FAILED', error instanceof Error ? error.message : 'Failed to list sources'),
      };
    }
  }

  async getSource(id: string): Promise<PlatformResult<DataSource>> {
    if (isLocalDevMode || !supabaseClient) {
      const storage = getLocalData();
      const source = storage.sources.find(s => s.id === id);
      if (!source) {
        return {
          success: false,
          error: createError('NOT_FOUND', `Data source ${id} not found`),
        };
      }
      return { success: true, data: source };
    }

    try {
      const { data, error } = await supabaseClient
        .from('user_integrations')
        .select('*')
        .eq('id', id)
        .eq('user_id', this.userId)
        .single();

      if (error || !data) {
        return {
          success: false,
          error: createError('NOT_FOUND', `Data source ${id} not found`),
        };
      }

      const source: DataSource = {
        id: data.id,
        name: `${data.provider} connection`,
        provider: data.provider as DataProvider,
        connectionStatus: data.status === 'active' ? 'connected' : 'disconnected',
        metadata: data.metadata,
        createdAt: data.created_at,
        lastSyncedAt: data.last_sync_at,
      };

      return { success: true, data: source };
    } catch (error) {
      return {
        success: false,
        error: createError('FETCH_FAILED', error instanceof Error ? error.message : 'Failed to get source'),
      };
    }
  }

  // ============================================================================
  // Schema
  // ============================================================================

  async getSchema(sourceId: string): Promise<PlatformResult<DataSchema>> {
    const sourceResult = await this.getSource(sourceId);
    if (!sourceResult.success || !sourceResult.data) {
      return {
        success: false,
        error: sourceResult.error || createError('NOT_FOUND', 'Source not found'),
      };
    }

    if (sourceResult.data.schema) {
      return { success: true, data: sourceResult.data.schema };
    }

    // Infer schema from data
    return this.inferSchema(sourceId);
  }

  async inferSchema(sourceId: string): Promise<PlatformResult<DataSchema>> {
    // Query a sample of data to infer schema
    const result = await this.query(sourceId, { limit: 100 });
    if (!result.success || !result.data) {
      return {
        success: false,
        error: result.error || createError('INFERENCE_FAILED', 'Could not infer schema'),
      };
    }

    const schema = inferSchemaFromData(result.data.items);
    return { success: true, data: schema };
  }

  // ============================================================================
  // Data Operations
  // ============================================================================

  async query<T = Record<string, unknown>>(
    sourceId: string,
    query?: DataQuery
  ): Promise<PlatformResult<DataQueryResult<T>>> {
    // Check cache
    const cacheKey = `${sourceId}:${JSON.stringify(query || {})}`;
    const cached = this.cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return { success: true, data: cached.data as DataQueryResult<T> };
    }

    if (isLocalDevMode || !supabaseClient) {
      return this.queryLocal<T>(sourceId, query);
    }

    return this.queryRemote<T>(sourceId, query);
  }

  private async queryLocal<T>(
    sourceId: string,
    query?: DataQuery
  ): Promise<PlatformResult<DataQueryResult<T>>> {
    const storage = getLocalData();
    let items = storage.data[sourceId] || [];

    // Apply filters
    if (query?.filter?.length) {
      items = items.filter(item => {
        return query.filter!.every(f => {
          const value = item[f.field];
          switch (f.operator) {
            case 'eq': return value === f.value;
            case 'ne': return value !== f.value;
            case 'gt': return (value as number) > (f.value as number);
            case 'gte': return (value as number) >= (f.value as number);
            case 'lt': return (value as number) < (f.value as number);
            case 'lte': return (value as number) <= (f.value as number);
            case 'contains': return String(value).includes(String(f.value));
            case 'starts_with': return String(value).startsWith(String(f.value));
            case 'ends_with': return String(value).endsWith(String(f.value));
            case 'in': return (f.value as unknown[]).includes(value);
            case 'not_in': return !(f.value as unknown[]).includes(value);
            case 'is_null': return value === null || value === undefined;
            case 'is_not_null': return value !== null && value !== undefined;
            default: return true;
          }
        });
      });
    }

    // Apply sorting
    if (query?.sort?.length) {
      items = [...items].sort((a, b) => {
        for (const s of query.sort!) {
          const aVal = a[s.field];
          const bVal = b[s.field];
          const cmp = String(aVal).localeCompare(String(bVal));
          if (cmp !== 0) {
            return s.direction === 'desc' ? -cmp : cmp;
          }
        }
        return 0;
      });
    }

    const total = items.length;

    // Apply pagination
    const offset = query?.offset || 0;
    const limit = query?.limit || 50;
    items = items.slice(offset, offset + limit);

    // Select fields
    if (query?.fields?.length) {
      items = items.map(item => {
        const filtered: Record<string, unknown> = {};
        for (const field of query.fields!) {
          filtered[field] = item[field];
        }
        return filtered;
      });
    }

    const result: DataQueryResult<T> = {
      items: items as T[],
      total,
      hasMore: offset + items.length < total,
    };

    // Cache result
    this.cache.set(`${sourceId}:${JSON.stringify(query || {})}`, {
      data: result as DataQueryResult<Record<string, unknown>>,
      timestamp: Date.now(),
    });

    return { success: true, data: result };
  }

  private async queryRemote<T>(
    sourceId: string,
    query?: DataQuery
  ): Promise<PlatformResult<DataQueryResult<T>>> {
    try {
      // Get source to determine provider
      const sourceResult = await this.getSource(sourceId);
      if (!sourceResult.success || !sourceResult.data) {
        return {
          success: false,
          error: sourceResult.error || createError('NOT_FOUND', 'Source not found'),
        };
      }

      // Check cache for remote data
      const { data: cacheData } = await supabaseClient!
        .from('bridge_cache')
        .select('data, last_synced_at')
        .eq('source_id', sourceId)
        .eq('user_id', this.userId)
        .single();

      if (cacheData?.data) {
        // Apply query to cached data (for now, simple approach)
        return this.queryLocal<T>(sourceId, query);
      }

      // No cached data - return empty
      return {
        success: true,
        data: {
          items: [],
          total: 0,
          hasMore: false,
        },
      };
    } catch (error) {
      return {
        success: false,
        error: createError('QUERY_FAILED', error instanceof Error ? error.message : 'Query failed'),
      };
    }
  }

  subscribe<T = Record<string, unknown>>(
    sourceId: string,
    query: DataQuery,
    callback: (result: DataQueryResult<T>) => void
  ): () => void {
    const key = `${sourceId}:${JSON.stringify(query)}`;

    if (!this.subscribers.has(key)) {
      this.subscribers.set(key, new Set());
    }

    this.subscribers.get(key)!.add(callback as DataSubscriber<Record<string, unknown>>);

    // Initial query
    this.query<T>(sourceId, query).then(result => {
      if (result.success && result.data) {
        callback(result.data);
      }
    });

    return () => {
      this.subscribers.get(key)?.delete(callback as DataSubscriber<Record<string, unknown>>);
    };
  }

  // ============================================================================
  // Sync
  // ============================================================================

  async sync(sourceId: string): Promise<PlatformResult<void>> {
    console.log(`[DataSourceService] Syncing source ${sourceId}...`);

    // Check rate limit
    const rateLimitKey = `sync:${this.userId}:${sourceId}`;
    const rateCheck = checkRateLimit(rateLimitKey, RATE_LIMITS.SYNC.maxRequests, RATE_LIMITS.SYNC.windowMs);
    if (!rateCheck.allowed) {
      return {
        success: false,
        error: createError(
          ERROR_CODES.RATE_LIMITED,
          `Rate limit exceeded. Try again in ${Math.ceil((rateCheck.retryAfterMs || 0) / 1000)} seconds`,
          true
        ),
      };
    }

    // For local sources, just update local sync time
    if (isLocalDevMode || !supabaseClient) {
      this.lastSyncTimes.set(sourceId, new Date());
      return { success: true };
    }

    try {
      const sourceResult = await this.getSource(sourceId);
      if (!sourceResult.success || !sourceResult.data) {
        return {
          success: false,
          error: sourceResult.error || createError(ERROR_CODES.NOT_FOUND, 'Source not found'),
        };
      }

      // Clear cache to force fresh fetch
      const cacheKeys = Array.from(this.cache.keys());
      for (const key of cacheKeys) {
        if (key.startsWith(sourceId)) {
          this.cache.delete(key);
        }
      }

      // Update last sync time (both local and remote)
      const syncTime = new Date();
      this.lastSyncTimes.set(sourceId, syncTime);

      await supabaseClient
        .from('user_integrations')
        .update({ last_sync_at: syncTime.toISOString() })
        .eq('id', sourceId);

      // Notify subscribers
      const subscriberEntries = Array.from(this.subscribers.entries());
      for (const [key, subs] of subscriberEntries) {
        if (key.startsWith(sourceId + ':')) {
          try {
            const query = JSON.parse(key.slice(sourceId.length + 1));
            const result = await this.query(sourceId, query);
            if (result.success && result.data) {
              subs.forEach(cb => cb(result.data as DataQueryResult<Record<string, unknown>>));
            }
          } catch (parseError) {
            console.error('[DataSourceService] Failed to parse subscriber query:', parseError);
          }
        }
      }

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: createError('SYNC_FAILED', error instanceof Error ? error.message : 'Sync failed'),
      };
    }
  }

  getLastSyncTime(sourceId: string): Date | null {
    return this.lastSyncTimes.get(sourceId) || null;
  }

  // ============================================================================
  // Cleanup
  // ============================================================================

  /**
   * Clear all cached data
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Dispose of all resources
   */
  dispose(): void {
    this.cache.clear();
    this.subscribers.clear();
    this.connectionStatuses.clear();
    this.lastSyncTimes.clear();
  }
}

// ============================================================================
// Singleton Factory
// ============================================================================

const dataSourceServiceInstances = new Map<string, DataSourceService>();

/**
 * Get a DataSourceService instance for a user
 */
export function getDataSourceService(userId: string): DataSourceService {
  if (!dataSourceServiceInstances.has(userId)) {
    dataSourceServiceInstances.set(userId, new DataSourceService(userId));
  }
  return dataSourceServiceInstances.get(userId)!;
}

/**
 * Clear all DataSourceService instances (for testing)
 */
export function clearDataSourceServices(): void {
  dataSourceServiceInstances.forEach(service => service.dispose());
  dataSourceServiceInstances.clear();
}
