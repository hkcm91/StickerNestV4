/**
 * StickerNest v5 - Mock Data Source Fixtures
 *
 * Pre-defined data sources and sample data for testing purposes.
 *
 * @module platform/testing/fixtures/dataSources
 * @version 5.0.0
 */

import type {
  DataSource,
  DataProvider,
  DataSchema,
  DataField,
  ConnectionStatus,
  DataCredentials,
} from '../../types';

// ============================================================================
// Mock Data Sources
// ============================================================================

/**
 * Notion data source
 */
export const NOTION_DATA_SOURCE: DataSource = {
  id: 'datasource-notion-001',
  name: 'My Notion Database',
  provider: 'notion',
  connectionStatus: 'connected',
  schema: {
    fields: [
      { name: 'Name', type: 'string', required: true },
      { name: 'Status', type: 'select', required: false, options: { choices: ['Todo', 'In Progress', 'Done'] } },
      { name: 'Due Date', type: 'date', required: false },
      { name: 'Priority', type: 'number', required: false },
      { name: 'Tags', type: 'multi-select', required: false },
    ],
    primaryKey: 'id',
  },
  metadata: {
    workspaceId: 'workspace-123',
    databaseId: 'db-456',
    lastRowCount: 42,
  },
  createdAt: '2024-01-05T10:00:00.000Z',
  lastSyncedAt: '2024-01-18T14:30:00.000Z',
};

/**
 * JSON data source
 */
export const JSON_DATA_SOURCE: DataSource = {
  id: 'datasource-json-001',
  name: 'Products Data',
  provider: 'json',
  connectionStatus: 'connected',
  schema: {
    fields: [
      { name: 'id', type: 'string', required: true },
      { name: 'name', type: 'string', required: true },
      { name: 'price', type: 'number', required: true },
      { name: 'category', type: 'string', required: false },
      { name: 'inStock', type: 'boolean', required: false },
    ],
    primaryKey: 'id',
  },
  createdAt: '2024-01-10T09:00:00.000Z',
  lastSyncedAt: '2024-01-10T09:00:00.000Z',
};

/**
 * CSV data source
 */
export const CSV_DATA_SOURCE: DataSource = {
  id: 'datasource-csv-001',
  name: 'Customer List',
  provider: 'csv',
  connectionStatus: 'connected',
  schema: {
    fields: [
      { name: 'customer_id', type: 'string', required: true },
      { name: 'name', type: 'string', required: true },
      { name: 'email', type: 'email', required: true },
      { name: 'signup_date', type: 'date', required: false },
      { name: 'total_purchases', type: 'number', required: false },
    ],
    primaryKey: 'customer_id',
  },
  createdAt: '2024-01-12T11:00:00.000Z',
  lastSyncedAt: '2024-01-15T08:00:00.000Z',
};

/**
 * Local data source
 */
export const LOCAL_DATA_SOURCE: DataSource = {
  id: 'datasource-local-001',
  name: 'Local Notes',
  provider: 'local',
  connectionStatus: 'connected',
  schema: {
    fields: [
      { name: 'id', type: 'string', required: true },
      { name: 'title', type: 'string', required: true },
      { name: 'content', type: 'rich-text', required: false },
      { name: 'createdAt', type: 'datetime', required: true },
      { name: 'tags', type: 'array', required: false },
    ],
    primaryKey: 'id',
  },
  createdAt: '2024-01-01T00:00:00.000Z',
  lastSyncedAt: '2024-01-18T16:00:00.000Z',
};

/**
 * Airtable data source
 */
export const AIRTABLE_DATA_SOURCE: DataSource = {
  id: 'datasource-airtable-001',
  name: 'Team Tasks',
  provider: 'airtable',
  connectionStatus: 'connected',
  schema: {
    fields: [
      { name: 'Task Name', type: 'string', required: true },
      { name: 'Assignee', type: 'reference', required: false },
      { name: 'Status', type: 'select', required: true },
      { name: 'Due Date', type: 'date', required: false },
      { name: 'Attachments', type: 'file', required: false },
    ],
    primaryKey: 'id',
  },
  metadata: {
    baseId: 'app123456',
    tableId: 'tbl789',
  },
  createdAt: '2024-01-08T14:00:00.000Z',
  lastSyncedAt: '2024-01-17T09:30:00.000Z',
};

/**
 * Disconnected data source (for error testing)
 */
export const DISCONNECTED_DATA_SOURCE: DataSource = {
  id: 'datasource-disconnected-001',
  name: 'Old Integration',
  provider: 'notion',
  connectionStatus: 'disconnected',
  metadata: {
    disconnectedReason: 'Token expired',
  },
  createdAt: '2023-12-01T10:00:00.000Z',
  lastSyncedAt: '2024-01-01T00:00:00.000Z',
};

/**
 * Data source with error status
 */
export const ERROR_DATA_SOURCE: DataSource = {
  id: 'datasource-error-001',
  name: 'Broken Connection',
  provider: 'airtable',
  connectionStatus: 'error',
  metadata: {
    lastError: 'Invalid API key',
    lastErrorAt: '2024-01-18T10:00:00.000Z',
  },
  createdAt: '2024-01-05T10:00:00.000Z',
  lastSyncedAt: '2024-01-10T10:00:00.000Z',
};

// ============================================================================
// Data Source Collections
// ============================================================================

/**
 * All mock data sources
 */
export const ALL_DATA_SOURCES: DataSource[] = [
  NOTION_DATA_SOURCE,
  JSON_DATA_SOURCE,
  CSV_DATA_SOURCE,
  LOCAL_DATA_SOURCE,
  AIRTABLE_DATA_SOURCE,
  DISCONNECTED_DATA_SOURCE,
  ERROR_DATA_SOURCE,
];

/**
 * Connected data sources only
 */
export const CONNECTED_DATA_SOURCES: DataSource[] = ALL_DATA_SOURCES.filter(
  source => source.connectionStatus === 'connected'
);

/**
 * Get data sources by provider
 */
export function getDataSourcesByProvider(provider: DataProvider): DataSource[] {
  return ALL_DATA_SOURCES.filter(source => source.provider === provider);
}

/**
 * Get data sources by status
 */
export function getDataSourcesByStatus(status: ConnectionStatus): DataSource[] {
  return ALL_DATA_SOURCES.filter(source => source.connectionStatus === status);
}

// ============================================================================
// Mock Data Records
// ============================================================================

/**
 * Sample products data (for JSON_DATA_SOURCE)
 */
export const PRODUCTS_DATA: Record<string, unknown>[] = [
  { id: 'prod-001', name: 'Widget Pro', price: 29.99, category: 'electronics', inStock: true },
  { id: 'prod-002', name: 'Gadget Plus', price: 49.99, category: 'electronics', inStock: true },
  { id: 'prod-003', name: 'Super Gizmo', price: 19.99, category: 'accessories', inStock: false },
  { id: 'prod-004', name: 'Mega Device', price: 99.99, category: 'electronics', inStock: true },
  { id: 'prod-005', name: 'Mini Tool', price: 9.99, category: 'accessories', inStock: true },
];

/**
 * Sample customers data (for CSV_DATA_SOURCE)
 */
export const CUSTOMERS_DATA: Record<string, unknown>[] = [
  { customer_id: 'cust-001', name: 'Alice Johnson', email: 'alice@example.com', signup_date: '2023-06-15', total_purchases: 5 },
  { customer_id: 'cust-002', name: 'Bob Smith', email: 'bob@example.com', signup_date: '2023-08-20', total_purchases: 12 },
  { customer_id: 'cust-003', name: 'Carol Williams', email: 'carol@example.com', signup_date: '2023-10-01', total_purchases: 3 },
  { customer_id: 'cust-004', name: 'David Brown', email: 'david@example.com', signup_date: '2024-01-05', total_purchases: 1 },
  { customer_id: 'cust-005', name: 'Eve Davis', email: 'eve@example.com', signup_date: '2023-07-10', total_purchases: 8 },
];

/**
 * Sample notes data (for LOCAL_DATA_SOURCE)
 */
export const NOTES_DATA: Record<string, unknown>[] = [
  { id: 'note-001', title: 'Project Ideas', content: 'List of new project ideas...', createdAt: '2024-01-10T10:00:00.000Z', tags: ['ideas', 'projects'] },
  { id: 'note-002', title: 'Meeting Notes', content: 'Notes from team meeting...', createdAt: '2024-01-12T14:30:00.000Z', tags: ['meeting', 'team'] },
  { id: 'note-003', title: 'Todo List', content: '- Task 1\n- Task 2\n- Task 3', createdAt: '2024-01-15T09:00:00.000Z', tags: ['todo'] },
  { id: 'note-004', title: 'Research', content: 'Research findings...', createdAt: '2024-01-17T11:00:00.000Z', tags: ['research'] },
];

/**
 * Sample Notion-like tasks data
 */
export const NOTION_TASKS_DATA: Record<string, unknown>[] = [
  { id: 'task-001', Name: 'Design homepage', Status: 'Done', 'Due Date': '2024-01-15', Priority: 1, Tags: ['design', 'urgent'] },
  { id: 'task-002', Name: 'Implement auth', Status: 'In Progress', 'Due Date': '2024-01-20', Priority: 2, Tags: ['development'] },
  { id: 'task-003', Name: 'Write tests', Status: 'Todo', 'Due Date': '2024-01-25', Priority: 3, Tags: ['testing'] },
  { id: 'task-004', Name: 'Deploy to staging', Status: 'Todo', 'Due Date': '2024-01-28', Priority: 2, Tags: ['deployment'] },
  { id: 'task-005', Name: 'User feedback review', Status: 'In Progress', 'Due Date': '2024-01-22', Priority: 1, Tags: ['feedback', 'urgent'] },
];

/**
 * Map of source IDs to their data
 */
export const DATA_SOURCE_DATA: Record<string, Record<string, unknown>[]> = {
  [JSON_DATA_SOURCE.id]: PRODUCTS_DATA,
  [CSV_DATA_SOURCE.id]: CUSTOMERS_DATA,
  [LOCAL_DATA_SOURCE.id]: NOTES_DATA,
  [NOTION_DATA_SOURCE.id]: NOTION_TASKS_DATA,
};

// ============================================================================
// Credential Templates
// ============================================================================

/**
 * Mock Notion credentials
 */
export const NOTION_CREDENTIALS: DataCredentials = {
  accessToken: 'secret_mock_notion_token_abc123',
  workspaceId: 'workspace-123',
  databaseId: 'db-456',
};

/**
 * Mock Airtable credentials
 */
export const AIRTABLE_CREDENTIALS: DataCredentials = {
  apiKey: 'pat_mock_airtable_key_xyz789',
  workspaceId: 'app123456',
};

/**
 * Mock JSON data credentials (inline data)
 */
export const JSON_DATA_CREDENTIALS: DataCredentials = {
  name: 'Inline JSON Data',
  data: PRODUCTS_DATA,
};

/**
 * Mock CSV data credentials (inline data)
 */
export const CSV_DATA_CREDENTIALS: DataCredentials = {
  name: 'Inline CSV Data',
  data: CUSTOMERS_DATA,
};

// ============================================================================
// Data Generators
// ============================================================================

/**
 * Generate a random data source
 */
export function generateRandomDataSource(
  provider: DataProvider = 'json',
  overrides?: Partial<DataSource>
): DataSource {
  const id = `datasource-${provider}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const now = new Date().toISOString();

  return {
    id,
    name: `${provider} Data Source ${id.slice(-4)}`,
    provider,
    connectionStatus: 'connected',
    createdAt: now,
    lastSyncedAt: now,
    ...overrides,
  };
}

/**
 * Generate random data records
 */
export function generateRandomRecords(
  count: number,
  schema?: DataSchema
): Record<string, unknown>[] {
  const records: Record<string, unknown>[] = [];

  for (let i = 0; i < count; i++) {
    const record: Record<string, unknown> = {
      id: `record-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    };

    if (schema?.fields) {
      for (const field of schema.fields) {
        record[field.name] = generateFieldValue(field);
      }
    } else {
      // Default fields
      record.name = `Item ${i + 1}`;
      record.value = Math.floor(Math.random() * 100);
      record.active = Math.random() > 0.5;
      record.createdAt = new Date().toISOString();
    }

    records.push(record);
  }

  return records;
}

/**
 * Generate a value for a data field
 */
function generateFieldValue(field: DataField): unknown {
  switch (field.type) {
    case 'string':
      return `${field.name}_${Math.random().toString(36).substring(2, 8)}`;
    case 'number':
      return Math.floor(Math.random() * 1000);
    case 'boolean':
      return Math.random() > 0.5;
    case 'date':
      return new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    case 'datetime':
      return new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000).toISOString();
    case 'array':
      return ['tag1', 'tag2'].slice(0, Math.floor(Math.random() * 3));
    case 'select':
      const choices = field.options?.choices as string[] || ['option1', 'option2', 'option3'];
      return choices[Math.floor(Math.random() * choices.length)];
    case 'email':
      return `user${Math.floor(Math.random() * 1000)}@test.com`;
    case 'url':
      return `https://example.com/${Math.random().toString(36).substring(2, 8)}`;
    case 'object':
      return { nested: 'value' };
    default:
      return null;
  }
}

/**
 * Create a complete mock data source setup
 */
export function createMockDataSourceSetup(
  provider: DataProvider,
  recordCount = 10
): { source: DataSource; data: Record<string, unknown>[]; credentials: DataCredentials } {
  const source = generateRandomDataSource(provider);
  const data = generateRandomRecords(recordCount, source.schema);
  const credentials: DataCredentials = {
    name: source.name,
    data,
  };

  return { source, data, credentials };
}
