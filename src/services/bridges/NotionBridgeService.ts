/**
 * Notion Bridge Service
 *
 * Connects Notion databases to StickerNest's data binding system.
 * Handles OAuth, database discovery, schema inference, and data fetching with caching.
 */

import { supabaseClient, isLocalDevMode } from '../supabaseClient';
import type { SchemaDefinition, FieldDefinition, FieldType } from '../../types/schema';
import {
  BridgeService,
  DatabaseBridgeService,
  ConnectionStatus,
  UserIntegration,
  UserIntegrationRow,
  CachedData,
  BridgeCacheRow,
  NotionDatabase,
  NotionPage,
  NotionProperty,
  NotionPropertyType,
  NotionPropertyValue,
  QueryOptions,
  QueryResult,
  NotionAPIError,
  BridgeError,
  mapNotionTypeToFieldType,
  DEFAULT_CACHE_TTL_MS,
  MAX_PAGE_SIZE,
  NOTION_API_VERSION,
} from './types';

// ============================================
// Environment Configuration
// ============================================

const NOTION_CLIENT_ID = import.meta.env.VITE_NOTION_CLIENT_ID ?? '';
const NOTION_REDIRECT_URI = `${window.location.origin}/api/auth/notion/callback`;

// ============================================
// Helper Functions
// ============================================

/**
 * Generate a secure random state for OAuth.
 */
function generateSecureState(): string {
  const array = new Uint8Array(32);
  crypto.getRandomValues(array);
  return Array.from(array, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/**
 * Convert a string to a slug (snake_case).
 */
function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

/**
 * Convert database row to UserIntegration object.
 */
function rowToUserIntegration(row: UserIntegrationRow): UserIntegration {
  return {
    id: row.id,
    userId: row.user_id,
    provider: row.provider,
    accessToken: row.access_token ?? undefined,
    refreshToken: row.refresh_token ?? undefined,
    metadata: row.metadata,
    status: row.status,
    lastSyncAt: row.last_sync_at ? new Date(row.last_sync_at) : undefined,
    errorMessage: row.error_message ?? undefined,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

/**
 * Convert database row to CachedData object.
 */
function rowToCachedData(row: BridgeCacheRow): CachedData {
  return {
    id: row.id,
    userId: row.user_id,
    integrationId: row.integration_id,
    sourceType: row.source_type,
    sourceId: row.source_id,
    data: row.data,
    schema: row.schema,
    lastSyncedAt: new Date(row.last_synced_at),
    etag: row.etag ?? undefined,
    staleAfter: row.stale_after ? new Date(row.stale_after) : undefined,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

// ============================================
// NotionBridgeService Class
// ============================================

export class NotionBridgeService implements DatabaseBridgeService {
  readonly provider = 'notion';
  private userId: string;
  private integration: UserIntegration | null = null;

  constructor(userId: string) {
    this.userId = userId;
  }

  // ============================================
  // OAuth Connection
  // ============================================

  /**
   * Initiate Notion OAuth flow.
   * Redirects the user to Notion's authorization page.
   */
  async connect(): Promise<void> {
    if (!NOTION_CLIENT_ID) {
      throw new BridgeError(
        'Notion client ID not configured',
        'API_ERROR',
        this.provider
      );
    }

    const randomState = generateSecureState();

    // Include user ID in state for callback identification
    // Format: "randomState:userId" - the callback handler will extract the user ID
    const state = `${randomState}:${this.userId}`;

    // Store state for verification on callback (client-side CSRF check)
    sessionStorage.setItem('notion_oauth_state', state);

    const authUrl = new URL('https://api.notion.com/v1/oauth/authorize');
    authUrl.searchParams.set('client_id', NOTION_CLIENT_ID);
    authUrl.searchParams.set('redirect_uri', NOTION_REDIRECT_URI);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('owner', 'user');
    authUrl.searchParams.set('state', state);

    // Redirect to Notion
    window.location.href = authUrl.toString();
  }

  /**
   * Disconnect Notion integration.
   * Removes tokens and clears cache.
   */
  async disconnect(): Promise<void> {
    if (!supabaseClient) {
      console.warn('[NotionBridge] Supabase client missing - disconnect skipped');
      return;
    }

    // Delete cache entries first (foreign key constraint)
    if (this.integration) {
      await supabaseClient
        .from('bridge_cache')
        .delete()
        .eq('integration_id', this.integration.id);
    }

    // Delete the integration
    const { error } = await supabaseClient
      .from('user_integrations')
      .delete()
      .eq('user_id', this.userId)
      .eq('provider', this.provider);

    if (error) {
      throw new BridgeError(
        `Failed to disconnect: ${error.message}`,
        'API_ERROR',
        this.provider,
        error
      );
    }

    this.integration = null;
  }

  /**
   * Get the current connection status.
   * Uses server API first (works with dev mode), falls back to direct Supabase.
   */
  async getConnectionStatus(): Promise<ConnectionStatus> {
    // Try server API first (works with dev mode auth)
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };

      // In dev mode, include the dev user header
      const isDevMode = typeof window !== 'undefined' &&
        localStorage.getItem('stickernest:dev-mode') === 'true';
      if (isDevMode) {
        headers['X-Dev-User-Id'] = this.userId;
      }

      const response = await fetch('/api/notion/status', {
        headers,
        credentials: 'include',
      });

      if (response.ok) {
        const result = await response.json();
        if (result.success) {
          // Cache the connection info if connected
          if (result.connected && result.workspaceName) {
            this.integration = {
              id: '', // Not needed for API-based flow
              userId: this.userId,
              provider: this.provider,
              metadata: {
                workspaceName: result.workspaceName,
                workspaceIcon: result.workspaceIcon,
              },
              status: result.expired ? 'expired' : (result.status || 'active'),
              createdAt: result.connectedAt ? new Date(result.connectedAt) : new Date(),
              updatedAt: new Date(),
            } as UserIntegration;
          }

          return {
            connected: result.connected && !result.expired,
            workspaceName: result.workspaceName,
            status: result.status,
            errorMessage: result.expired ? 'Token expired - please reconnect' : undefined,
          };
        }
      }
    } catch (err) {
      console.warn('[NotionBridge] Server API unavailable, trying direct Supabase:', err);
    }

    // Fallback to direct Supabase query (production with real auth)
    if (!supabaseClient) {
      return { connected: false };
    }

    try {
      const { data, error } = await supabaseClient
        .from('user_integrations')
        .select('*')
        .eq('user_id', this.userId)
        .eq('provider', this.provider)
        .single();

      if (error || !data) {
        return { connected: false };
      }

      const integration = rowToUserIntegration(data as UserIntegrationRow);
      this.integration = integration;

      return {
        connected: integration.status === 'active',
        workspaceName: integration.metadata.workspaceName,
        workspaceId: integration.metadata.workspaceId,
        lastSyncAt: integration.lastSyncAt,
        status: integration.status,
        errorMessage: integration.errorMessage,
      };
    } catch (err) {
      console.error('[NotionBridge] Error checking connection status:', err);
      return { connected: false };
    }
  }

  /**
   * Check if the service is currently connected.
   */
  async isConnected(): Promise<boolean> {
    const status = await this.getConnectionStatus();
    return status.connected;
  }

  // ============================================
  // Database Discovery
  // ============================================

  /**
   * List all databases the user has shared with the integration.
   */
  async listDatabases(): Promise<NotionDatabase[]> {
    const response = await this.notionRequest('/v1/search', {
      method: 'POST',
      body: JSON.stringify({
        filter: { property: 'object', value: 'database' },
        page_size: MAX_PAGE_SIZE,
      }),
    });

    return response.results.map((db: any) => this.mapDatabase(db));
  }

  /**
   * Get a specific database by ID.
   */
  async getDatabase(databaseId: string): Promise<NotionDatabase> {
    const response = await this.notionRequest(`/v1/databases/${databaseId}`);
    return this.mapDatabase(response);
  }

  /**
   * Map Notion API response to NotionDatabase type.
   */
  private mapDatabase(db: any): NotionDatabase {
    return {
      id: db.id,
      title: db.title?.[0]?.plain_text ?? 'Untitled',
      icon: db.icon,
      cover: db.cover,
      properties: db.properties ?? {},
      url: db.url,
      createdTime: db.created_time,
      lastEditedTime: db.last_edited_time,
    };
  }

  // ============================================
  // Schema Inference
  // ============================================

  /**
   * Infer a StickerNest schema from a Notion database.
   * Maps Notion property types to StickerNest field types.
   */
  async inferSchema(databaseId: string): Promise<SchemaDefinition> {
    const db = await this.getDatabase(databaseId);

    const fields: FieldDefinition[] = Object.entries(db.properties).map(
      ([name, prop]: [string, NotionProperty]) => {
        const field: FieldDefinition = {
          name: slugify(name),
          type: this.mapNotionType(prop.type),
          required: false,
          displayName: name,
        };

        // Add options for select/multi_select fields
        if (prop.type === 'select' || prop.type === 'multi_select') {
          const selectProp = prop as any;
          field.options = selectProp.select?.options?.map((o: any) => o.name) ||
            selectProp.multi_select?.options?.map((o: any) => o.name) || [];
        }

        // Add options for status fields
        if (prop.type === 'status') {
          const statusProp = prop as any;
          field.options = statusProp.status?.options?.map((o: any) => o.name) || [];
        }

        return field;
      }
    );

    return {
      namespace: 'bridge.notion',
      name: databaseId,
      version: 1,
      displayName: db.title,
      fields,
      relationships: [],
      visibility: 'private',
    };
  }

  /**
   * Map a Notion property type to a StickerNest field type.
   */
  private mapNotionType(notionType: NotionPropertyType): FieldType {
    return mapNotionTypeToFieldType(notionType);
  }

  // ============================================
  // Data Fetching
  // ============================================

  /**
   * Query a Notion database with optional caching.
   * Filters and sorts are applied server-side via Notion API.
   * Cached results use client-side filtering as a fallback.
   */
  async queryDatabase(
    databaseId: string,
    options?: QueryOptions
  ): Promise<QueryResult> {
    // Check cache first
    const cached = await this.getCached(databaseId);
    if (cached && !this.isStale(cached)) {
      // Apply filters client-side for cached data
      return this.filterCached(cached.data, options);
    }

    // Fetch from Notion API with server-side filters and sorts
    const response = await this.notionRequest(
      `/v1/databases/${databaseId}/query`,
      {
        method: 'POST',
        body: JSON.stringify(this.buildNotionQuery(options)),
      }
    );

    const data = response.results.map((page: any) => this.mapPageToRecord(page));

    // Update cache with filtered results
    await this.updateCache(databaseId, data);

    return {
      data,
      count: data.length,
      hasMore: response.has_more,
      nextCursor: response.next_cursor,
    };
  }

  /**
   * Build a Notion query object from QueryOptions.
   */
  private buildNotionQuery(options?: QueryOptions): Record<string, unknown> {
    const query: Record<string, unknown> = {
      page_size: Math.min(options?.limit ?? MAX_PAGE_SIZE, MAX_PAGE_SIZE),
    };

    if (options?.startCursor) {
      query.start_cursor = options.startCursor;
    }

    // Add sorts
    if (options?.orderBy?.length) {
      query.sorts = options.orderBy.map((o) => ({
        property: o.field,
        direction: o.direction === 'desc' ? 'descending' : 'ascending',
      }));
    }

    // Add filters - translate to Notion's filter format
    if (options?.filters?.length) {
      query.filter = this.translateFiltersToNotion(options.filters);
    }

    return query;
  }

  /**
   * Translate QueryFilter array to Notion's filter format.
   * Notion filters use property-type-specific operators.
   *
   * @see https://developers.notion.com/reference/post-database-query-filter
   */
  private translateFiltersToNotion(filters: QueryFilter[]): Record<string, unknown> {
    if (filters.length === 0) {
      return {};
    }

    // Single filter - return directly
    if (filters.length === 1) {
      return this.translateSingleFilter(filters[0]);
    }

    // Multiple filters - use AND compound filter
    return {
      and: filters.map((f) => this.translateSingleFilter(f)),
    };
  }

  /**
   * Translate a single QueryFilter to Notion filter format.
   * Maps generic operators to property-type-specific Notion operators.
   */
  private translateSingleFilter(filter: QueryFilter): Record<string, unknown> {
    const { field, operator, value } = filter;

    // Detect property type from value to determine appropriate Notion filter structure
    const isNumber = typeof value === 'number';
    const isBoolean = typeof value === 'boolean';
    const isArray = Array.isArray(value);
    const isEmpty = value === null || value === undefined || value === '';

    // Handle special operators
    switch (operator) {
      case 'eq':
        if (isEmpty) {
          // Empty check
          return {
            property: field,
            rich_text: { is_empty: true },
          };
        }
        if (isBoolean) {
          return {
            property: field,
            checkbox: { equals: value },
          };
        }
        if (isNumber) {
          return {
            property: field,
            number: { equals: value },
          };
        }
        // String/select - try both rich_text and select
        return {
          or: [
            { property: field, rich_text: { equals: String(value) } },
            { property: field, select: { equals: String(value) } },
            { property: field, status: { equals: String(value) } },
          ],
        };

      case 'neq':
        if (isEmpty) {
          return {
            property: field,
            rich_text: { is_not_empty: true },
          };
        }
        if (isBoolean) {
          return {
            property: field,
            checkbox: { equals: !value },
          };
        }
        if (isNumber) {
          return {
            property: field,
            number: { does_not_equal: value },
          };
        }
        return {
          and: [
            { property: field, rich_text: { does_not_equal: String(value) } },
            { property: field, select: { does_not_equal: String(value) } },
          ],
        };

      case 'gt':
        return {
          property: field,
          number: { greater_than: value as number },
        };

      case 'gte':
        return {
          property: field,
          number: { greater_than_or_equal_to: value as number },
        };

      case 'lt':
        return {
          property: field,
          number: { less_than: value as number },
        };

      case 'lte':
        return {
          property: field,
          number: { less_than_or_equal_to: value as number },
        };

      case 'in':
        // Multi-select contains any of the values
        if (isArray) {
          return {
            or: (value as unknown[]).map((v) => ({
              property: field,
              select: { equals: String(v) },
            })),
          };
        }
        return {
          property: field,
          select: { equals: String(value) },
        };

      case 'contains':
        return {
          property: field,
          rich_text: { contains: String(value) },
        };

      case 'ilike':
        // Case-insensitive search - Notion's contains is case-insensitive by default
        return {
          property: field,
          rich_text: { contains: String(value) },
        };

      default:
        // Fallback - treat as string equality
        return {
          property: field,
          rich_text: { equals: String(value) },
        };
    }
  }

  /**
   * Map a Notion page to a record with extracted property values.
   */
  mapPageToRecord(page: any): Record<string, unknown> {
    const record: Record<string, unknown> = {
      id: page.id,
      _notion_url: page.url,
      _created_at: page.created_time,
      _updated_at: page.last_edited_time,
    };

    for (const [key, prop] of Object.entries(page.properties)) {
      record[slugify(key)] = this.extractPropertyValue(prop as NotionPropertyValue);
    }

    return record;
  }

  /**
   * Extract the actual value from a Notion property.
   */
  extractPropertyValue(prop: NotionPropertyValue): unknown {
    switch (prop.type) {
      case 'title': {
        const titleProp = prop as any;
        return titleProp.title?.[0]?.plain_text ?? '';
      }
      case 'rich_text': {
        const textProp = prop as any;
        return textProp.rich_text?.map((t: any) => t.plain_text).join('') ?? '';
      }
      case 'number': {
        const numProp = prop as any;
        return numProp.number;
      }
      case 'select': {
        const selectProp = prop as any;
        return selectProp.select?.name ?? null;
      }
      case 'multi_select': {
        const multiProp = prop as any;
        return multiProp.multi_select?.map((s: any) => s.name) ?? [];
      }
      case 'status': {
        const statusProp = prop as any;
        return statusProp.status?.name ?? null;
      }
      case 'date': {
        const dateProp = prop as any;
        return dateProp.date?.start ?? null;
      }
      case 'checkbox': {
        const checkProp = prop as any;
        return checkProp.checkbox ?? false;
      }
      case 'url': {
        const urlProp = prop as any;
        return urlProp.url ?? null;
      }
      case 'email': {
        const emailProp = prop as any;
        return emailProp.email ?? null;
      }
      case 'phone_number': {
        const phoneProp = prop as any;
        return phoneProp.phone_number ?? null;
      }
      case 'files': {
        const filesProp = prop as any;
        return filesProp.files?.map(
          (f: any) => f.file?.url ?? f.external?.url
        ) ?? [];
      }
      case 'people': {
        const peopleProp = prop as any;
        return peopleProp.people?.map((p: any) => p.name ?? p.id) ?? [];
      }
      case 'created_time': {
        const createdProp = prop as any;
        return createdProp.created_time ?? null;
      }
      case 'created_by': {
        const createdByProp = prop as any;
        return createdByProp.created_by?.name ?? createdByProp.created_by?.id ?? null;
      }
      case 'last_edited_time': {
        const editedProp = prop as any;
        return editedProp.last_edited_time ?? null;
      }
      case 'last_edited_by': {
        const editedByProp = prop as any;
        return editedByProp.last_edited_by?.name ?? editedByProp.last_edited_by?.id ?? null;
      }
      case 'formula': {
        const formulaProp = prop as any;
        const formula = formulaProp.formula;
        if (!formula) return null;
        return formula.string ?? formula.number ?? formula.boolean ?? formula.date?.start ?? null;
      }
      case 'rollup': {
        const rollupProp = prop as any;
        const rollup = rollupProp.rollup;
        if (!rollup) return null;
        if (rollup.type === 'array') {
          return rollup.array?.map((item: any) => this.extractPropertyValue(item)) ?? [];
        }
        return rollup.number ?? rollup.date?.start ?? null;
      }
      case 'relation': {
        const relationProp = prop as any;
        return relationProp.relation?.map((r: any) => r.id) ?? [];
      }
      case 'unique_id': {
        const uniqueIdProp = prop as any;
        const uid = uniqueIdProp.unique_id;
        if (!uid) return null;
        return uid.prefix ? `${uid.prefix}-${uid.number}` : String(uid.number);
      }
      default:
        return null;
    }
  }

  // ============================================
  // Caching
  // ============================================

  /**
   * Get cached data for a database.
   */
  async getCached(databaseId: string): Promise<CachedData | null> {
    if (!supabaseClient || !this.integration) {
      return null;
    }

    const { data, error } = await supabaseClient
      .from('bridge_cache')
      .select('*')
      .eq('integration_id', this.integration.id)
      .eq('source_type', 'notion_database')
      .eq('source_id', databaseId)
      .single();

    if (error || !data) {
      return null;
    }

    return rowToCachedData(data as BridgeCacheRow);
  }

  /**
   * Update the cache with fresh data.
   */
  async updateCache(
    databaseId: string,
    data: Record<string, unknown>[]
  ): Promise<void> {
    if (!supabaseClient || !this.integration) {
      return;
    }

    const staleAfter = new Date(Date.now() + DEFAULT_CACHE_TTL_MS);
    const schema = await this.inferSchema(databaseId);

    await supabaseClient.from('bridge_cache').upsert(
      {
        integration_id: this.integration.id,
        user_id: this.userId,
        source_type: 'notion_database',
        source_id: databaseId,
        data,
        schema,
        last_synced_at: new Date().toISOString(),
        stale_after: staleAfter.toISOString(),
      },
      {
        onConflict: 'integration_id,source_type,source_id',
      }
    );
  }

  /**
   * Check if cached data is stale.
   */
  isStale(cached: CachedData): boolean {
    if (!cached.staleAfter) {
      return false;
    }
    return cached.staleAfter < new Date();
  }

  /**
   * Invalidate cache for a database.
   */
  async invalidateCache(databaseId: string): Promise<void> {
    if (!supabaseClient || !this.integration) {
      return;
    }

    await supabaseClient
      .from('bridge_cache')
      .update({ stale_after: new Date().toISOString() })
      .eq('integration_id', this.integration.id)
      .eq('source_id', databaseId);
  }

  /**
   * Filter cached data client-side based on query options.
   */
  private filterCached(
    data: Record<string, unknown>[],
    options?: QueryOptions
  ): QueryResult {
    let filtered = [...data];

    // Apply filters
    if (options?.filters?.length) {
      for (const filter of options.filters) {
        filtered = filtered.filter((record) => {
          const value = record[filter.field];
          switch (filter.operator) {
            case 'eq':
              return value === filter.value;
            case 'neq':
              return value !== filter.value;
            case 'gt':
              return typeof value === 'number' && value > (filter.value as number);
            case 'gte':
              return typeof value === 'number' && value >= (filter.value as number);
            case 'lt':
              return typeof value === 'number' && value < (filter.value as number);
            case 'lte':
              return typeof value === 'number' && value <= (filter.value as number);
            case 'in':
              return Array.isArray(filter.value) && filter.value.includes(value);
            case 'contains':
              return typeof value === 'string' && value.includes(filter.value as string);
            case 'ilike':
              return (
                typeof value === 'string' &&
                value.toLowerCase().includes((filter.value as string).toLowerCase())
              );
            default:
              return true;
          }
        });
      }
    }

    // Apply ordering
    if (options?.orderBy?.length) {
      filtered.sort((a, b) => {
        for (const order of options.orderBy!) {
          const aVal = a[order.field];
          const bVal = b[order.field];
          if (aVal < bVal) return order.direction === 'asc' ? -1 : 1;
          if (aVal > bVal) return order.direction === 'asc' ? 1 : -1;
        }
        return 0;
      });
    }

    const totalCount = filtered.length;

    // Apply pagination
    const offset = options?.offset ?? 0;
    const limit = options?.limit ?? MAX_PAGE_SIZE;
    filtered = filtered.slice(offset, offset + limit);

    return {
      data: filtered,
      count: totalCount,
      hasMore: offset + limit < totalCount,
    };
  }

  // ============================================
  // API Helpers
  // ============================================

  /**
   * Make an authenticated request to the Notion API.
   * Token is retrieved securely via our API endpoint.
   */
  private async notionRequest(
    path: string,
    options: RequestInit = {}
  ): Promise<any> {
    // Ensure we have an integration
    if (!this.integration) {
      await this.getConnectionStatus();
    }

    if (!this.integration) {
      throw new BridgeError(
        'Not connected to Notion',
        'NOT_CONNECTED',
        this.provider
      );
    }

    if (!supabaseClient) {
      throw new BridgeError(
        'Supabase not configured',
        'API_ERROR',
        this.provider
      );
    }

    // Get access token via our secure API endpoint
    const tokenData = await this.getNotionToken();

    if (!tokenData?.access_token) {
      throw new BridgeError(
        'Failed to retrieve Notion token',
        'TOKEN_EXPIRED',
        this.provider
      );
    }

    const response = await fetch(`https://api.notion.com${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        'Notion-Version': NOTION_API_VERSION,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new NotionAPIError(response.status, errorText);
    }

    return response.json();
  }

  /**
   * Retrieve the Notion access token from our secure API endpoint.
   * The endpoint verifies the user's session and returns the token.
   * Supports both real Supabase auth and dev mode.
   */
  private async getNotionToken(): Promise<{ access_token: string; workspace_id: string; workspace_name: string } | null> {
    try {
      // Build headers - include auth token if available
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };

      // Try to get Supabase session for auth header (production flow)
      if (supabaseClient) {
        const { data: { session } } = await supabaseClient.auth.getSession();
        if (session?.access_token) {
          headers['Authorization'] = `Bearer ${session.access_token}`;
        }
      }

      // In dev mode, include the dev user header
      const isDevMode = typeof window !== 'undefined' &&
        localStorage.getItem('stickernest:dev-mode') === 'true';
      if (isDevMode) {
        headers['X-Dev-User-Id'] = this.userId;
      }

      // Call our API endpoint to get the Notion token
      const response = await fetch('/api/notion/token', {
        method: 'GET',
        headers,
        credentials: 'include', // Include cookies for session auth
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));

        // Handle specific error cases
        if (response.status === 401) {
          throw new BridgeError(
            'Authentication expired',
            'TOKEN_EXPIRED',
            this.provider,
            errorData
          );
        }

        if (response.status === 404) {
          throw new BridgeError(
            'Notion not connected',
            'NOT_CONNECTED',
            this.provider,
            errorData
          );
        }

        if (response.status === 403) {
          throw new BridgeError(
            'Notion integration inactive',
            'TOKEN_EXPIRED',
            this.provider,
            errorData
          );
        }

        throw new BridgeError(
          errorData.error || 'Failed to retrieve token',
          'API_ERROR',
          this.provider,
          errorData
        );
      }

      return await response.json();
    } catch (err) {
      if (err instanceof BridgeError) {
        throw err;
      }

      console.error('[NotionBridge] Token retrieval failed:', err);
      throw new BridgeError(
        'Failed to retrieve Notion token',
        'API_ERROR',
        this.provider,
        err
      );
    }
  }
}

// ============================================
// OAuth Initiation Helper
// ============================================

/**
 * Static helper to initiate Notion OAuth.
 * Used from static contexts or components that don't have a NotionBridgeService instance.
 *
 * @param userId - Optional user ID to include in state for callback identification.
 *                 If not provided, callback will need to get user from session.
 * @throws BridgeError if NOTION_CLIENT_ID is not configured
 */
export function initiateNotionOAuth(userId?: string): void {
  if (!NOTION_CLIENT_ID) {
    console.error('[NotionBridge] VITE_NOTION_CLIENT_ID not configured');
    throw new BridgeError(
      'Notion integration not configured. Please contact the administrator.',
      'API_ERROR',
      'notion'
    );
  }

  const randomState = generateSecureState();

  // Include user ID in state if provided
  // Format: "randomState:userId" - the callback handler will extract the user ID
  const state = userId ? `${randomState}:${userId}` : randomState;
  sessionStorage.setItem('notion_oauth_state', state);

  const authUrl = new URL('https://api.notion.com/v1/oauth/authorize');
  authUrl.searchParams.set('client_id', NOTION_CLIENT_ID);
  authUrl.searchParams.set('redirect_uri', NOTION_REDIRECT_URI);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('owner', 'user');
  authUrl.searchParams.set('state', state);

  window.location.href = authUrl.toString();
}

// ============================================
// Factory Function
// ============================================

/**
 * Create a new NotionBridgeService instance.
 */
export function createNotionBridge(userId: string): NotionBridgeService {
  return new NotionBridgeService(userId);
}
