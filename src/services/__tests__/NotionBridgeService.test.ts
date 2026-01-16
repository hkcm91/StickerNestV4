/**
 * NotionBridgeService Tests
 *
 * Tests for schema inference, data mapping, and cache behavior.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NotionBridgeService } from '../bridges/NotionBridgeService';
import {
  mapNotionTypeToFieldType,
  NOTION_TYPE_MAP,
  NotionPropertyType,
  NotionAPIError,
  BridgeError,
} from '../bridges/types';
import type { FieldType } from '../../types/schema';

// ============================================
// Mock Setup
// ============================================

// Mock supabaseClient
vi.mock('../supabaseClient', () => ({
  supabaseClient: {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          eq: vi.fn(() => ({
            single: vi.fn(() => Promise.resolve({ data: null, error: null })),
          })),
        })),
      })),
      delete: vi.fn(() => ({
        eq: vi.fn(() => ({
          eq: vi.fn(() => Promise.resolve({ error: null })),
        })),
      })),
      upsert: vi.fn(() => Promise.resolve({ error: null })),
    })),
    functions: {
      invoke: vi.fn(() => Promise.resolve({ data: { access_token: 'mock-token' }, error: null })),
    },
  },
  isLocalDevMode: false,
}));

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

// ============================================
// Test Data
// ============================================

const mockNotionDatabase = {
  id: 'db-123',
  title: [{ plain_text: 'Test Database' }],
  icon: { type: 'emoji', emoji: '📋' },
  properties: {
    Name: { id: 'title', name: 'Name', type: 'title' },
    Description: { id: 'desc', name: 'Description', type: 'rich_text' },
    Status: {
      id: 'status',
      name: 'Status',
      type: 'select',
      select: { options: [{ name: 'Todo' }, { name: 'Done' }] },
    },
    Count: { id: 'count', name: 'Count', type: 'number' },
    'Due Date': { id: 'due', name: 'Due Date', type: 'date' },
    Active: { id: 'active', name: 'Active', type: 'checkbox' },
    Website: { id: 'web', name: 'Website', type: 'url' },
    Contact: { id: 'contact', name: 'Contact', type: 'email' },
    Tags: {
      id: 'tags',
      name: 'Tags',
      type: 'multi_select',
      multi_select: { options: [{ name: 'urgent' }, { name: 'low' }] },
    },
    Files: { id: 'files', name: 'Files', type: 'files' },
  },
};

const mockNotionPage = {
  id: 'page-123',
  url: 'https://notion.so/page-123',
  created_time: '2024-01-01T00:00:00Z',
  last_edited_time: '2024-01-02T00:00:00Z',
  properties: {
    Name: { id: 'title', type: 'title', title: [{ plain_text: 'Test Item' }] },
    Description: {
      id: 'desc',
      type: 'rich_text',
      rich_text: [{ plain_text: 'A test ' }, { plain_text: 'description' }],
    },
    Status: { id: 'status', type: 'select', select: { name: 'Todo' } },
    Count: { id: 'count', type: 'number', number: 42 },
    'Due Date': { id: 'due', type: 'date', date: { start: '2024-12-31' } },
    Active: { id: 'active', type: 'checkbox', checkbox: true },
    Website: { id: 'web', type: 'url', url: 'https://example.com' },
    Contact: { id: 'contact', type: 'email', email: 'test@example.com' },
    Tags: {
      id: 'tags',
      type: 'multi_select',
      multi_select: [{ name: 'urgent' }, { name: 'low' }],
    },
    Files: {
      id: 'files',
      type: 'files',
      files: [{ file: { url: 'https://example.com/file.pdf' } }],
    },
  },
};

// ============================================
// Schema Inference Tests
// ============================================

describe('Schema Inference', () => {
  describe('mapNotionTypeToFieldType', () => {
    it('should map all Notion property types to StickerNest field types', () => {
      const expectedMappings: Record<NotionPropertyType, FieldType> = {
        title: 'text',
        rich_text: 'richtext',
        number: 'number',
        select: 'enum',
        multi_select: 'enum_multi',
        date: 'datetime',
        people: 'text',
        files: 'asset_ref',
        checkbox: 'boolean',
        url: 'url',
        email: 'email',
        phone_number: 'text',
        formula: 'text',
        relation: 'relation',
        rollup: 'text',
        created_time: 'datetime',
        created_by: 'text',
        last_edited_time: 'datetime',
        last_edited_by: 'text',
        status: 'enum',
        unique_id: 'text',
      };

      for (const [notionType, expectedFieldType] of Object.entries(expectedMappings)) {
        const result = mapNotionTypeToFieldType(notionType as NotionPropertyType);
        expect(result).toBe(expectedFieldType);
      }
    });

    it('should return text for unknown types', () => {
      const result = mapNotionTypeToFieldType('unknown_type' as NotionPropertyType);
      expect(result).toBe('text');
    });
  });

  describe('inferSchema', () => {
    let service: NotionBridgeService;

    beforeEach(() => {
      service = new NotionBridgeService('user-123');

      // Mock successful database fetch
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve(mockNotionDatabase),
      });
    });

    afterEach(() => {
      vi.clearAllMocks();
    });

    it('should infer schema from Notion database properties', async () => {
      // Set up mock for getConnectionStatus
      vi.mocked(require('../supabaseClient').supabaseClient.from).mockReturnValue({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            eq: vi.fn(() => ({
              single: vi.fn(() =>
                Promise.resolve({
                  data: {
                    id: 'int-123',
                    user_id: 'user-123',
                    provider: 'notion',
                    status: 'active',
                    metadata: { workspaceName: 'Test' },
                    created_at: new Date().toISOString(),
                    updated_at: new Date().toISOString(),
                  },
                  error: null,
                })
              ),
            })),
          })),
        })),
        delete: vi.fn(() => ({
          eq: vi.fn(() => ({
            eq: vi.fn(() => Promise.resolve({ error: null })),
          })),
        })),
        upsert: vi.fn(() => Promise.resolve({ error: null })),
      });

      const schema = await service.inferSchema('db-123');

      expect(schema.namespace).toBe('bridge.notion');
      expect(schema.name).toBe('db-123');
      expect(schema.displayName).toBe('Test Database');
      expect(schema.fields).toHaveLength(10);

      // Check specific field mappings
      const nameField = schema.fields.find((f) => f.name === 'name');
      expect(nameField?.type).toBe('text');

      const statusField = schema.fields.find((f) => f.name === 'status');
      expect(statusField?.type).toBe('enum');
      expect(statusField?.options).toContain('Todo');
      expect(statusField?.options).toContain('Done');

      const countField = schema.fields.find((f) => f.name === 'count');
      expect(countField?.type).toBe('number');

      const activeField = schema.fields.find((f) => f.name === 'active');
      expect(activeField?.type).toBe('boolean');
    });

    it('should slugify field names correctly', async () => {
      // Mock with a field that has spaces
      mockFetch.mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({
            ...mockNotionDatabase,
            properties: {
              'My Field Name': { id: 'test', name: 'My Field Name', type: 'text' },
            },
          }),
      });

      // Set up connection status mock
      vi.mocked(require('../supabaseClient').supabaseClient.from).mockReturnValue({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            eq: vi.fn(() => ({
              single: vi.fn(() =>
                Promise.resolve({
                  data: {
                    id: 'int-123',
                    user_id: 'user-123',
                    provider: 'notion',
                    status: 'active',
                    metadata: {},
                    created_at: new Date().toISOString(),
                    updated_at: new Date().toISOString(),
                  },
                  error: null,
                })
              ),
            })),
          })),
        })),
        delete: vi.fn(() => ({
          eq: vi.fn(() => ({
            eq: vi.fn(() => Promise.resolve({ error: null })),
          })),
        })),
        upsert: vi.fn(() => Promise.resolve({ error: null })),
      });

      const schema = await service.inferSchema('db-123');
      const field = schema.fields.find((f) => f.displayName === 'My Field Name');

      expect(field?.name).toBe('my_field_name');
    });
  });
});

// ============================================
// Data Mapping Tests
// ============================================

describe('Data Mapping', () => {
  let service: NotionBridgeService;

  beforeEach(() => {
    service = new NotionBridgeService('user-123');
  });

  describe('mapPageToRecord', () => {
    it('should extract title property value', () => {
      const record = service.mapPageToRecord(mockNotionPage);
      expect(record.name).toBe('Test Item');
    });

    it('should concatenate rich_text property values', () => {
      const record = service.mapPageToRecord(mockNotionPage);
      expect(record.description).toBe('A test description');
    });

    it('should extract number property value', () => {
      const record = service.mapPageToRecord(mockNotionPage);
      expect(record.count).toBe(42);
    });

    it('should extract select property value', () => {
      const record = service.mapPageToRecord(mockNotionPage);
      expect(record.status).toBe('Todo');
    });

    it('should extract multi_select property values as array', () => {
      const record = service.mapPageToRecord(mockNotionPage);
      expect(record.tags).toEqual(['urgent', 'low']);
    });

    it('should extract date property value', () => {
      const record = service.mapPageToRecord(mockNotionPage);
      expect(record.due_date).toBe('2024-12-31');
    });

    it('should extract checkbox property value', () => {
      const record = service.mapPageToRecord(mockNotionPage);
      expect(record.active).toBe(true);
    });

    it('should extract url property value', () => {
      const record = service.mapPageToRecord(mockNotionPage);
      expect(record.website).toBe('https://example.com');
    });

    it('should extract email property value', () => {
      const record = service.mapPageToRecord(mockNotionPage);
      expect(record.contact).toBe('test@example.com');
    });

    it('should extract files property values as array of URLs', () => {
      const record = service.mapPageToRecord(mockNotionPage);
      expect(record.files).toEqual(['https://example.com/file.pdf']);
    });

    it('should include metadata fields', () => {
      const record = service.mapPageToRecord(mockNotionPage);
      expect(record.id).toBe('page-123');
      expect(record._notion_url).toBe('https://notion.so/page-123');
      expect(record._created_at).toBe('2024-01-01T00:00:00Z');
      expect(record._updated_at).toBe('2024-01-02T00:00:00Z');
    });

    it('should handle null/empty property values', () => {
      const pageWithNulls = {
        ...mockNotionPage,
        properties: {
          Name: { id: 'title', type: 'title', title: [] },
          Description: { id: 'desc', type: 'rich_text', rich_text: [] },
          Status: { id: 'status', type: 'select', select: null },
          Count: { id: 'count', type: 'number', number: null },
        },
      };

      const record = service.mapPageToRecord(pageWithNulls);

      expect(record.name).toBe('');
      expect(record.description).toBe('');
      expect(record.status).toBeNull();
      expect(record.count).toBeNull();
    });
  });

  describe('extractPropertyValue', () => {
    it('should handle formula with string result', () => {
      const value = service.extractPropertyValue({
        id: 'formula',
        type: 'formula',
        formula: { type: 'string', string: 'Calculated Value' },
      } as any);
      expect(value).toBe('Calculated Value');
    });

    it('should handle formula with number result', () => {
      const value = service.extractPropertyValue({
        id: 'formula',
        type: 'formula',
        formula: { type: 'number', number: 100 },
      } as any);
      expect(value).toBe(100);
    });

    it('should handle relation property', () => {
      const value = service.extractPropertyValue({
        id: 'rel',
        type: 'relation',
        relation: [{ id: 'page-1' }, { id: 'page-2' }],
      } as any);
      expect(value).toEqual(['page-1', 'page-2']);
    });

    it('should handle people property', () => {
      const value = service.extractPropertyValue({
        id: 'people',
        type: 'people',
        people: [{ name: 'John' }, { id: 'user-2' }],
      } as any);
      expect(value).toEqual(['John', 'user-2']);
    });

    it('should handle unique_id with prefix', () => {
      const value = service.extractPropertyValue({
        id: 'uid',
        type: 'unique_id',
        unique_id: { prefix: 'TASK', number: 42 },
      } as any);
      expect(value).toBe('TASK-42');
    });

    it('should handle unique_id without prefix', () => {
      const value = service.extractPropertyValue({
        id: 'uid',
        type: 'unique_id',
        unique_id: { number: 42 },
      } as any);
      expect(value).toBe('42');
    });

    it('should handle status property', () => {
      const value = service.extractPropertyValue({
        id: 'status',
        type: 'status',
        status: { name: 'In Progress' },
      } as any);
      expect(value).toBe('In Progress');
    });

    it('should return null for unknown property types', () => {
      const value = service.extractPropertyValue({
        id: 'unknown',
        type: 'unknown_type' as any,
      } as any);
      expect(value).toBeNull();
    });
  });
});

// ============================================
// Cache Behavior Tests
// ============================================

describe('Cache Behavior', () => {
  let service: NotionBridgeService;

  beforeEach(() => {
    service = new NotionBridgeService('user-123');
  });

  describe('isStale', () => {
    it('should return false when staleAfter is not set', () => {
      const cached = {
        id: 'cache-1',
        userId: 'user-123',
        integrationId: 'int-123',
        sourceType: 'notion_database',
        sourceId: 'db-123',
        data: [],
        schema: {} as any,
        lastSyncedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      expect(service.isStale(cached)).toBe(false);
    });

    it('should return false when staleAfter is in the future', () => {
      const futureDate = new Date(Date.now() + 60000); // 1 minute from now
      const cached = {
        id: 'cache-1',
        userId: 'user-123',
        integrationId: 'int-123',
        sourceType: 'notion_database',
        sourceId: 'db-123',
        data: [],
        schema: {} as any,
        lastSyncedAt: new Date(),
        staleAfter: futureDate,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      expect(service.isStale(cached)).toBe(false);
    });

    it('should return true when staleAfter is in the past', () => {
      const pastDate = new Date(Date.now() - 60000); // 1 minute ago
      const cached = {
        id: 'cache-1',
        userId: 'user-123',
        integrationId: 'int-123',
        sourceType: 'notion_database',
        sourceId: 'db-123',
        data: [],
        schema: {} as any,
        lastSyncedAt: new Date(),
        staleAfter: pastDate,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      expect(service.isStale(cached)).toBe(true);
    });
  });
});

// ============================================
// Error Handling Tests
// ============================================

describe('Error Handling', () => {
  describe('NotionAPIError', () => {
    it('should map 401 to TOKEN_EXPIRED', () => {
      const error = new NotionAPIError(401, 'Unauthorized');
      expect(error.code).toBe('TOKEN_EXPIRED');
      expect(error.provider).toBe('notion');
    });

    it('should map 403 to PERMISSION_DENIED', () => {
      const error = new NotionAPIError(403, 'Forbidden');
      expect(error.code).toBe('PERMISSION_DENIED');
    });

    it('should map 429 to RATE_LIMITED', () => {
      const error = new NotionAPIError(429, 'Too Many Requests');
      expect(error.code).toBe('RATE_LIMITED');
    });

    it('should map other status codes to API_ERROR', () => {
      const error = new NotionAPIError(500, 'Internal Server Error');
      expect(error.code).toBe('API_ERROR');
    });
  });

  describe('BridgeError', () => {
    it('should create error with correct properties', () => {
      const error = new BridgeError(
        'Connection failed',
        'NOT_CONNECTED',
        'notion',
        { reason: 'timeout' }
      );

      expect(error.message).toBe('Connection failed');
      expect(error.code).toBe('NOT_CONNECTED');
      expect(error.provider).toBe('notion');
      expect(error.details).toEqual({ reason: 'timeout' });
      expect(error.name).toBe('BridgeError');
    });
  });
});

// ============================================
// Type Map Tests
// ============================================

describe('NOTION_TYPE_MAP', () => {
  it('should have mappings for all common Notion types', () => {
    const commonTypes: NotionPropertyType[] = [
      'title',
      'rich_text',
      'number',
      'select',
      'multi_select',
      'date',
      'checkbox',
      'url',
      'email',
      'files',
      'relation',
    ];

    for (const type of commonTypes) {
      expect(NOTION_TYPE_MAP[type]).toBeDefined();
    }
  });

  it('should map title to text', () => {
    expect(NOTION_TYPE_MAP.title).toBe('text');
  });

  it('should map select to enum', () => {
    expect(NOTION_TYPE_MAP.select).toBe('enum');
  });

  it('should map multi_select to enum_multi', () => {
    expect(NOTION_TYPE_MAP.multi_select).toBe('enum_multi');
  });

  it('should map files to asset_ref', () => {
    expect(NOTION_TYPE_MAP.files).toBe('asset_ref');
  });
});
