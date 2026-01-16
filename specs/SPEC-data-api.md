# SPEC: DataAPI

## Overview
A unified data access layer that widgets use to read and write data. Supports both pull-based queries and push-based realtime subscriptions. Integrates with existing Supabase Realtime.

## Requirements Summary
- **Data Flow**: Both pull (query) and push (subscribe)
- **Relationships**: Support cross-schema queries with relations
- **Realtime**: Use existing Supabase Realtime (postgres_changes)
- **Schema Changes**: Graceful degradation for missing fields

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                         WIDGET                               │
│                    (via WidgetAPI)                           │
└─────────────────────────┬───────────────────────────────────┘
                          │
                          ▼
┌─────────────────────────────────────────────────────────────┐
│                       DataAPI                                │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐          │
│  │   Query     │  │  Subscribe  │  │   Mutate    │          │
│  │  (pull)     │  │   (push)    │  │ (write)     │          │
│  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘          │
│         │                │                │                  │
│         └────────────────┼────────────────┘                  │
│                          ▼                                   │
│              ┌─────────────────────┐                         │
│              │  Schema Validator   │                         │
│              └──────────┬──────────┘                         │
│                         │                                    │
└─────────────────────────┼───────────────────────────────────┘
                          │
          ┌───────────────┼───────────────┐
          ▼               ▼               ▼
   ┌────────────┐  ┌────────────┐  ┌────────────┐
   │  Core DB   │  │  User      │  │  External  │
   │  Tables    │  │  Schemas   │  │  Bridges   │
   └────────────┘  └────────────┘  └────────────┘
```

---

## DataAPI Interface

```typescript
// src/runtime/DataAPI.ts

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

// === TYPES ===

export interface DataSource {
  // For user schemas: "namespace.schema_name"
  // For core tables: "core.stickers", "core.widgets", etc.
  // For bridges: "bridge.notion.database_id"
  schema: string;
}

export interface QueryOptions {
  // Filtering
  where?: WhereClause[];

  // Sorting
  orderBy?: OrderByClause[];

  // Pagination
  limit?: number;
  offset?: number;

  // Relations
  include?: IncludeClause[];

  // Field selection
  select?: string[];
}

export interface WhereClause {
  field: string;
  operator: 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'contains' | 'ilike';
  value: unknown;
}

export interface OrderByClause {
  field: string;
  direction: 'asc' | 'desc';
}

export interface IncludeClause {
  relation: string;           // Relationship name from schema
  select?: string[];          // Fields to include from related records
  where?: WhereClause[];      // Filter related records
}

export interface QueryResult<T> {
  data: T[];
  count: number;              // Total count (for pagination)
  hasMore: boolean;
}

export interface DataChangeEvent {
  type: 'insert' | 'update' | 'delete';
  old?: Record<string, unknown>;
  new?: Record<string, unknown>;
  timestamp: number;
}

export interface Subscription {
  unsubscribe: () => void;
  id: string;
}

export interface SubscribeOptions extends QueryOptions {
  // Initial data fetch
  fetchInitial?: boolean;     // Default: true
}
```

---

## Widget Integration

### WidgetAPI Extensions

```typescript
// Add to WidgetAPI.ts

export interface WidgetAPI {
  // ... existing methods ...

  /**
   * Data access for bound data sources
   */
  data: {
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
    update: (id: string, data: Record<string, unknown>) => Promise<Record<string, unknown>>;

    /**
     * Delete record in bound source (if permitted)
     */
    delete: (id: string) => Promise<void>;
  };
}
```

### Lifecycle Integration

```typescript
// Widget receives data through lifecycle hooks

// Called when data subscription updates
onDataChange(data: Record<string, unknown>[], event: DataChangeEvent): void;

// Called when data binding is configured
onBindingChange(binding: DataBindingConfig): void;
```

---

## Data Binding Configuration

```typescript
// Stored per widget instance

export interface DataBindingConfig {
  // Data source
  source: DataSource;

  // Field mappings: widget role → schema field
  mappings: Record<string, string>;

  // Query options (saved with widget)
  defaultQuery?: QueryOptions;

  // Write permissions
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}

// Example binding config for a wiki widget
const exampleBinding: DataBindingConfig = {
  source: { schema: 'author.story_characters' },
  mappings: {
    title: 'name',           // Widget's "title" role → schema's "name" field
    content: 'backstory',    // Widget's "content" role → schema's "backstory" field
    image: 'portrait',       // Widget's "image" role → schema's "portrait" field
  },
  defaultQuery: {
    orderBy: [{ field: 'name', direction: 'asc' }],
    limit: 50,
  },
  canCreate: true,
  canUpdate: true,
  canDelete: false,
};
```

---

## Realtime Integration

```typescript
// src/services/DataRealtimeService.ts

import { supabase } from '@/lib/supabase';

export class DataRealtimeService {
  private subscriptions = new Map<string, RealtimeChannel>();

  /**
   * Subscribe to schema data changes using Supabase Realtime
   */
  subscribe(
    schemaId: string,
    userId: string,
    callback: (event: DataChangeEvent) => void
  ): Subscription {
    const channelKey = `schema:${schemaId}:${userId}`;

    // Use existing Supabase Realtime
    const channel = supabase
      .channel(channelKey)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'widget_schema_data',
          filter: `schema_id=eq.${schemaId}`,
        },
        (payload) => {
          callback({
            type: payload.eventType as 'insert' | 'update' | 'delete',
            old: payload.old as Record<string, unknown>,
            new: payload.new as Record<string, unknown>,
            timestamp: Date.now(),
          });
        }
      )
      .subscribe();

    this.subscriptions.set(channelKey, channel);

    return {
      id: channelKey,
      unsubscribe: () => {
        channel.unsubscribe();
        this.subscriptions.delete(channelKey);
      },
    };
  }
}
```

---

## Graceful Degradation

When schema changes and fields are missing:

```typescript
// src/services/DataBindingResolver.ts

export function resolveBindings(
  data: Record<string, unknown>,
  mappings: Record<string, string>,
  schemaFields: FieldDefinition[]
): ResolvedData {
  const resolved: ResolvedData = {
    values: {},
    warnings: [],
  };

  for (const [role, fieldName] of Object.entries(mappings)) {
    const field = schemaFields.find(f => f.name === fieldName);

    if (!field) {
      // Field was removed from schema
      resolved.warnings.push({
        role,
        field: fieldName,
        message: `Field "${fieldName}" no longer exists in schema`,
        code: 'FIELD_MISSING',
      });
      resolved.values[role] = null;
    } else if (!(fieldName in data)) {
      // Field exists but no value
      resolved.values[role] = field.defaultValue ?? null;
    } else {
      resolved.values[role] = data[fieldName];
    }
  }

  return resolved;
}

export interface ResolvedData {
  values: Record<string, unknown>;
  warnings: Array<{
    role: string;
    field: string;
    message: string;
    code: string;
  }>;
}
```

---

## Query Builder (Cross-Schema Relations)

```typescript
// src/services/QueryBuilder.ts

export class QueryBuilder {
  /**
   * Build Supabase query with relation includes
   */
  buildQuery(
    source: DataSource,
    options: QueryOptions,
    schemas: Map<string, SchemaDefinition>
  ): PostgrestFilterBuilder {
    const schema = schemas.get(source.schema);
    if (!schema) throw new Error(`Schema not found: ${source.schema}`);

    let query = supabase
      .from('widget_schema_data')
      .select(this.buildSelect(options, schema));

    // Apply filters
    for (const where of options.where ?? []) {
      query = this.applyWhere(query, where);
    }

    // Apply ordering
    for (const order of options.orderBy ?? []) {
      query = query.order(`data->${order.field}`, { ascending: order.direction === 'asc' });
    }

    // Apply pagination
    if (options.limit) {
      query = query.limit(options.limit);
    }
    if (options.offset) {
      query = query.range(options.offset, options.offset + (options.limit ?? 50) - 1);
    }

    return query;
  }

  private buildSelect(options: QueryOptions, schema: SchemaDefinition): string {
    // Build select with relation includes
    const parts = ['id', 'data', 'created_at', 'updated_at'];

    for (const include of options.include ?? []) {
      const relation = schema.relationships.find(r => r.name === include.relation);
      if (relation) {
        // Add relation subquery
        parts.push(`${include.relation}:widget_schema_data!${relation.foreignKey}(${include.select?.join(',') ?? '*'})`);
      }
    }

    return parts.join(',');
  }
}
```

---

## Files to Create

1. `src/runtime/DataAPI.ts` - Core DataAPI implementation
2. `src/services/DataRealtimeService.ts` - Supabase Realtime integration
3. `src/services/DataBindingResolver.ts` - Field mapping + graceful degradation
4. `src/services/QueryBuilder.ts` - Cross-schema query builder
5. `src/types/data-api.ts` - Type definitions
6. `src/hooks/useDataQuery.ts` - React hook for queries
7. `src/hooks/useDataSubscription.ts` - React hook for subscriptions
8. `src/stores/dataStore.ts` - Zustand store for cached data
9. `src/tests/DataAPI.test.ts` - Tests

---

## Test Cases

```typescript
describe('DataAPI', () => {
  describe('query', () => {
    it('queries data from user schema', async () => {});
    it('applies where filters correctly', async () => {});
    it('includes related records', async () => {});
    it('paginates results', async () => {});
  });

  describe('subscribe', () => {
    it('receives insert events', async () => {});
    it('receives update events', async () => {});
    it('receives delete events', async () => {});
    it('fetches initial data when requested', async () => {});
  });

  describe('mutations', () => {
    it('creates records with validation', async () => {});
    it('updates records', async () => {});
    it('deletes records', async () => {});
    it('executes batch operations', async () => {});
  });

  describe('graceful degradation', () => {
    it('handles missing fields with warnings', async () => {});
    it('uses default values for missing data', async () => {});
  });
});
```
