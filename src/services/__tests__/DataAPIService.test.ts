/**
 * DataAPI Service Tests
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { DataAPIService, QueryBuilder, dataSource } from '../DataAPIService';

// Mock supabase client
vi.mock('../supabaseClient', () => ({
  supabaseClient: {
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: null, error: null }),
    })),
    rpc: vi.fn().mockResolvedValue({ data: [], error: null }),
    channel: vi.fn(() => ({
      on: vi.fn().mockReturnThis(),
      subscribe: vi.fn().mockReturnValue({
        unsubscribe: vi.fn(),
      }),
    })),
  },
  isLocalDevMode: false,
}));

// Mock SchemaRegistryService
vi.mock('../SchemaRegistryService', () => ({
  getSchemaRegistryService: vi.fn(() => ({
    getSchema: vi.fn().mockResolvedValue({
      id: 'test-schema-id',
      namespace: 'test',
      name: 'characters',
      fields: [
        { name: 'name', type: 'text', required: true },
        { name: 'age', type: 'number', required: false },
      ],
    }),
  })),
}));

describe('DataAPIService', () => {
  let service: DataAPIService;
  const testUserId = 'test-user-123';

  beforeEach(() => {
    service = new DataAPIService(testUserId);
    vi.clearAllMocks();
  });

  afterEach(() => {
    service.destroy();
  });

  describe('constructor', () => {
    it('creates service with user ID', () => {
      expect(service).toBeInstanceOf(DataAPIService);
    });

    it('accepts custom default limit', () => {
      const customService = new DataAPIService(testUserId, 100);
      expect(customService).toBeInstanceOf(DataAPIService);
      customService.destroy();
    });
  });

  describe('query', () => {
    it('queries data from user schema', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      (supabaseClient!.rpc as any).mockResolvedValueOnce({
        data: [
          {
            id: 'record-1',
            schema_id: 'test-schema-id',
            user_id: testUserId,
            data: { name: 'Hero', age: 25 },
            canvas_id: null,
            created_at: '2024-01-01T00:00:00Z',
            updated_at: '2024-01-01T00:00:00Z',
            total_count: 1,
          },
        ],
        error: null,
      });

      const result = await service.query(dataSource('test.characters'));

      expect(result.data).toHaveLength(1);
      expect(result.data[0]).toHaveProperty('name', 'Hero');
      expect(result.count).toBe(1);
      expect(result.hasMore).toBe(false);
    });

    it('applies where filters correctly', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      (supabaseClient!.rpc as any).mockResolvedValueOnce({
        data: [],
        error: null,
      });

      await service.query(dataSource('test.characters'), {
        where: [{ field: 'age', operator: 'gt', value: 18 }],
      });

      expect(supabaseClient!.rpc).toHaveBeenCalledWith(
        'query_schema_data',
        expect.objectContaining({
          p_filters: expect.stringContaining('age'),
        })
      );
    });

    it('handles pagination', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      (supabaseClient!.rpc as any).mockResolvedValueOnce({
        data: [
          {
            id: 'record-1',
            data: { name: 'Hero 1' },
            total_count: 100,
            schema_id: 'test-schema-id',
            user_id: testUserId,
            canvas_id: null,
            created_at: '2024-01-01T00:00:00Z',
            updated_at: '2024-01-01T00:00:00Z',
          },
        ],
        error: null,
      });

      const result = await service.query(dataSource('test.characters'), {
        limit: 10,
        offset: 0,
      });

      expect(result.hasMore).toBe(true);
      expect(result.count).toBe(100);
    });

    it('handles query errors', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      (supabaseClient!.rpc as any).mockResolvedValueOnce({
        data: null,
        error: { message: 'Query failed' },
      });

      await expect(
        service.query(dataSource('test.characters'))
      ).rejects.toThrow('Query failed');
    });
  });

  describe('get', () => {
    it('retrieves a single record by ID', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      const mockFrom = supabaseClient!.from as any;
      mockFrom.mockReturnValueOnce({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: {
            id: 'record-1',
            schema_id: 'test-schema-id',
            user_id: testUserId,
            data: { name: 'Hero', age: 25 },
            canvas_id: null,
            created_at: '2024-01-01T00:00:00Z',
            updated_at: '2024-01-01T00:00:00Z',
          },
          error: null,
        }),
      });

      const result = await service.get(dataSource('test.characters'), 'record-1');

      expect(result).not.toBeNull();
      expect(result).toHaveProperty('name', 'Hero');
    });

    it('returns null for non-existent record', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      const mockFrom = supabaseClient!.from as any;
      mockFrom.mockReturnValueOnce({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: null,
          error: { code: 'PGRST116', message: 'No rows' },
        }),
      });

      const result = await service.get(dataSource('test.characters'), 'nonexistent');

      expect(result).toBeNull();
    });
  });

  describe('subscribe', () => {
    it('creates a subscription and returns unsubscribe function', () => {
      const callback = vi.fn();
      const subscription = service.subscribe(
        dataSource('test.characters'),
        callback
      );

      expect(subscription).toHaveProperty('id');
      expect(subscription).toHaveProperty('unsubscribe');
      expect(typeof subscription.unsubscribe).toBe('function');
    });

    it('fetches initial data when fetchInitial is true', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      (supabaseClient!.rpc as any).mockResolvedValueOnce({
        data: [{ id: 'record-1', data: { name: 'Hero' }, total_count: 1 }],
        error: null,
      });

      const callback = vi.fn();
      service.subscribe(dataSource('test.characters'), callback, {
        fetchInitial: true,
      });

      // Wait for async initial fetch
      await new Promise((resolve) => setTimeout(resolve, 10));

      expect(callback).toHaveBeenCalled();
    });
  });

  describe('subscribeOne', () => {
    it('subscribes to a single record', () => {
      const callback = vi.fn();
      const subscription = service.subscribeOne(
        dataSource('test.characters'),
        'record-1',
        callback
      );

      expect(subscription).toHaveProperty('id');
      expect(subscription).toHaveProperty('unsubscribe');
    });
  });

  describe('create', () => {
    it('creates a new record with validation', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      (supabaseClient!.rpc as any).mockResolvedValueOnce({
        data: {
          id: 'new-record-id',
          schema_id: 'test-schema-id',
          user_id: testUserId,
          data: { name: 'New Hero', age: 30 },
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-01T00:00:00Z',
        },
        error: null,
      });

      const result = await service.create(dataSource('test.characters'), {
        name: 'New Hero',
        age: 30,
      });

      expect(result).toHaveProperty('id', 'new-record-id');
      expect(result).toHaveProperty('name', 'New Hero');
    });

    it('handles validation errors', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      (supabaseClient!.rpc as any).mockResolvedValueOnce({
        data: null,
        error: { message: 'Validation failed: name is required' },
      });

      await expect(
        service.create(dataSource('test.characters'), { age: 30 })
      ).rejects.toThrow('Validation failed');
    });
  });

  describe('update', () => {
    it('updates an existing record', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      (supabaseClient!.rpc as any).mockResolvedValueOnce({
        data: {
          id: 'record-1',
          schema_id: 'test-schema-id',
          user_id: testUserId,
          data: { name: 'Updated Hero', age: 35 },
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-02T00:00:00Z',
        },
        error: null,
      });

      const result = await service.update(
        dataSource('test.characters'),
        'record-1',
        { age: 35 }
      );

      expect(result).toHaveProperty('age', 35);
    });

    it('handles update errors', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      (supabaseClient!.rpc as any).mockResolvedValueOnce({
        data: null,
        error: { message: 'Record not found' },
      });

      await expect(
        service.update(dataSource('test.characters'), 'nonexistent', { age: 35 })
      ).rejects.toThrow('Record not found');
    });
  });

  describe('delete', () => {
    it('deletes a record', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      const mockFrom = supabaseClient!.from as any;
      mockFrom.mockReturnValueOnce({
        delete: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        then: vi.fn().mockResolvedValue({ error: null }),
      });

      await expect(
        service.delete(dataSource('test.characters'), 'record-1')
      ).resolves.not.toThrow();
    });
  });

  describe('batch', () => {
    it('executes multiple operations', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      (supabaseClient!.rpc as any).mockResolvedValueOnce({
        data: [
          { type: 'create', success: true, id: 'new-1' },
          { type: 'update', success: true, id: 'record-1' },
        ],
        error: null,
      });

      const result = await service.batch([
        {
          type: 'create',
          source: dataSource('test.characters'),
          data: { name: 'Batch Hero' },
        },
        {
          type: 'update',
          id: 'record-1',
          data: { age: 40 },
        },
      ]);

      expect(result.success).toBe(true);
      expect(result.results).toHaveLength(2);
    });

    it('handles batch errors', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      (supabaseClient!.rpc as any).mockResolvedValueOnce({
        data: null,
        error: { message: 'Batch operation failed' },
      });

      const result = await service.batch([
        { type: 'create', source: dataSource('test.characters'), data: {} },
      ]);

      expect(result.success).toBe(false);
    });
  });

  describe('resolveBindings', () => {
    it('maps widget roles to schema fields', () => {
      const data = { name: 'Hero', age: 25 };
      const mappings = { title: 'name', value: 'age' };
      const fields = [
        { name: 'name', type: 'text' as const, required: true },
        { name: 'age', type: 'number' as const, required: false },
      ];

      const result = service.resolveBindings(data, mappings, fields);

      expect(result.values).toEqual({ title: 'Hero', value: 25 });
      expect(result.warnings).toHaveLength(0);
    });

    it('handles missing fields gracefully', () => {
      const data = { name: 'Hero' };
      const mappings = { title: 'name', value: 'removed_field' };
      const fields = [{ name: 'name', type: 'text' as const, required: true }];

      const result = service.resolveBindings(data, mappings, fields);

      expect(result.values.title).toBe('Hero');
      expect(result.values.value).toBeNull();
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].code).toBe('FIELD_MISSING');
    });

    it('uses default values for missing data', () => {
      const data = {};
      const mappings = { title: 'name' };
      const fields = [
        {
          name: 'name',
          type: 'text' as const,
          required: false,
          defaultValue: 'Unknown',
        },
      ];

      const result = service.resolveBindings(data, mappings, fields);

      expect(result.values.title).toBe('Unknown');
    });
  });

  describe('destroy', () => {
    it('cleans up subscriptions and cache', () => {
      const callback = vi.fn();
      service.subscribe(dataSource('test.characters'), callback);
      service.subscribe(dataSource('test.items'), callback);

      service.destroy();

      // Service should be safe to destroy multiple times
      expect(() => service.destroy()).not.toThrow();
    });
  });
});

describe('QueryBuilder', () => {
  it('builds query with where clause', () => {
    const query = new QueryBuilder()
      .where('age', 'gt', 18)
      .where('name', 'ilike', 'hero')
      .build();

    expect(query.where).toHaveLength(2);
    expect(query.where![0]).toEqual({ field: 'age', operator: 'gt', value: 18 });
  });

  it('builds query with ordering', () => {
    const query = new QueryBuilder()
      .orderBy('name', 'asc')
      .orderBy('age', 'desc')
      .build();

    expect(query.orderBy).toHaveLength(2);
    expect(query.orderBy![0]).toEqual({ field: 'name', direction: 'asc' });
  });

  it('builds query with pagination', () => {
    const query = new QueryBuilder().limit(10).offset(20).build();

    expect(query.limit).toBe(10);
    expect(query.offset).toBe(20);
  });

  it('builds query with includes', () => {
    const query = new QueryBuilder()
      .include('author', ['name', 'avatar'])
      .include('tags')
      .build();

    expect(query.include).toHaveLength(2);
    expect(query.include![0]).toEqual({
      relation: 'author',
      select: ['name', 'avatar'],
    });
  });

  it('builds query with field selection', () => {
    const query = new QueryBuilder().select('id', 'name', 'age').build();

    expect(query.select).toEqual(['id', 'name', 'age']);
  });

  it('chains all options together', () => {
    const query = new QueryBuilder()
      .where('status', 'eq', 'active')
      .orderBy('created_at', 'desc')
      .limit(50)
      .offset(0)
      .select('id', 'name')
      .build();

    expect(query.where).toHaveLength(1);
    expect(query.orderBy).toHaveLength(1);
    expect(query.limit).toBe(50);
    expect(query.offset).toBe(0);
    expect(query.select).toEqual(['id', 'name']);
  });
});

describe('dataSource helper', () => {
  it('creates DataSource from string', () => {
    const source = dataSource('test.characters');
    expect(source).toEqual({ schema: 'test.characters' });
  });
});
