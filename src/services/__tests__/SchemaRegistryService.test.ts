/**
 * Schema Registry Service Tests
 *
 * TDD tests for the SchemaRegistryService covering:
 * - Schema CRUD operations
 * - Field validation
 * - Data validation against schemas
 * - Field compatibility checking for widget binding
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import type {
  SchemaDefinition,
  FieldDefinition,
  CreateSchemaInput,
  ValidationResult,
  CompatibilityResult,
} from '../../types/schema';

// Mock Supabase client
const mockFrom = vi.fn();
const mockSelect = vi.fn();
const mockInsert = vi.fn();
const mockUpdate = vi.fn();
const mockDelete = vi.fn();
const mockEq = vi.fn();
const mockSingle = vi.fn();
const mockOrder = vi.fn();

const mockSupabaseClient = {
  from: mockFrom,
};

vi.mock('../supabaseClient', () => ({
  get supabaseClient() {
    return mockSupabaseClient;
  },
}));

// Import after mocking
const { SchemaRegistryService } = await import('../SchemaRegistryService');

describe('SchemaRegistryService', () => {
  let service: InstanceType<typeof SchemaRegistryService>;
  const mockUserId = 'user-123';

  beforeEach(() => {
    vi.clearAllMocks();
    service = new SchemaRegistryService(mockUserId);

    // Setup default mock chain
    mockFrom.mockReturnValue({
      select: mockSelect,
      insert: mockInsert,
      update: mockUpdate,
      delete: mockDelete,
    });
    mockSelect.mockReturnValue({
      eq: mockEq,
      order: mockOrder,
    });
    mockInsert.mockReturnValue({
      select: mockSelect,
    });
    mockUpdate.mockReturnValue({
      eq: mockEq,
    });
    mockDelete.mockReturnValue({
      eq: mockEq,
    });
    mockEq.mockReturnValue({
      eq: mockEq,
      single: mockSingle,
      select: mockSelect,
    });
    mockOrder.mockReturnValue({
      eq: mockEq,
    });
  });

  // ============================================
  // Schema Creation Tests
  // ============================================

  describe('createSchema', () => {
    const validInput: CreateSchemaInput = {
      namespace: 'author',
      name: 'story_characters',
      displayName: 'Story Characters',
      description: 'Characters in my stories',
      fields: [
        { name: 'name', type: 'text', required: true },
        { name: 'role', type: 'enum', required: true, options: ['protagonist', 'antagonist', 'supporting'] },
        { name: 'backstory', type: 'richtext', required: false },
      ],
      visibility: 'private',
    };

    it('creates a schema with valid fields', async () => {
      const mockDbRow = {
        id: 'schema-123',
        user_id: mockUserId,
        namespace: validInput.namespace,
        name: validInput.name,
        version: 1,
        fields: validInput.fields,
        relationships: [],
        display_name: validInput.displayName,
        description: validInput.description,
        icon: null,
        visibility: validInput.visibility,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      mockSingle.mockResolvedValue({ data: mockDbRow, error: null });

      const result = await service.createSchema(validInput);

      expect(result).toBeDefined();
      expect(result.namespace).toBe(validInput.namespace);
      expect(result.name).toBe(validInput.name);
      expect(result.fields).toHaveLength(3);
      expect(result.version).toBe(1);
      expect(mockFrom).toHaveBeenCalledWith('widget_schema_registry');
    });

    it('rejects schema with invalid field types', async () => {
      const invalidInput = {
        ...validInput,
        fields: [
          { name: 'bad_field', type: 'invalid_type' as any, required: true },
        ],
      };

      await expect(service.createSchema(invalidInput)).rejects.toThrow(
        /invalid field type/i
      );
    });

    it('rejects schema with invalid field names', async () => {
      const invalidInput = {
        ...validInput,
        fields: [
          { name: 'Bad Field Name', type: 'text', required: true }, // Should be snake_case
        ],
      };

      await expect(service.createSchema(invalidInput)).rejects.toThrow(
        /invalid field name/i
      );
    });

    it('rejects enum fields without options', async () => {
      const invalidInput = {
        ...validInput,
        fields: [
          { name: 'status', type: 'enum', required: true }, // Missing options
        ],
      };

      await expect(service.createSchema(invalidInput)).rejects.toThrow(
        /enum.*options/i
      );
    });

    it('rejects relation fields without target schema', async () => {
      const invalidInput = {
        ...validInput,
        fields: [
          { name: 'parent', type: 'relation', required: false }, // Missing relationSchema
        ],
      };

      await expect(service.createSchema(invalidInput)).rejects.toThrow(
        /relation.*target/i
      );
    });

    it('enforces unique namespace+name per user', async () => {
      mockSingle.mockResolvedValue({
        data: null,
        error: { code: '23505', message: 'duplicate key value' },
      });

      await expect(service.createSchema(validInput)).rejects.toThrow(
        /already exists/i
      );
    });
  });

  // ============================================
  // Schema Query Tests
  // ============================================

  describe('getSchema', () => {
    it('retrieves schema by namespace and name', async () => {
      const mockSchema = {
        id: 'schema-123',
        user_id: mockUserId,
        namespace: 'author',
        name: 'story_characters',
        version: 1,
        fields: [{ name: 'name', type: 'text', required: true }],
        relationships: [],
        display_name: 'Story Characters',
        description: null,
        icon: null,
        visibility: 'private',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      mockSingle.mockResolvedValue({ data: mockSchema, error: null });

      const result = await service.getSchema('author', 'story_characters');

      expect(result).toBeDefined();
      expect(result?.namespace).toBe('author');
      expect(result?.name).toBe('story_characters');
    });

    it('returns null for non-existent schema', async () => {
      mockSingle.mockResolvedValue({ data: null, error: null });

      const result = await service.getSchema('nonexistent', 'schema');

      expect(result).toBeNull();
    });
  });

  describe('listSchemas', () => {
    it('lists all schemas for user', async () => {
      const mockSchemas = [
        { id: '1', namespace: 'author', name: 'characters', version: 1, fields: [], relationships: [] },
        { id: '2', namespace: 'author', name: 'locations', version: 1, fields: [], relationships: [] },
      ];

      mockEq.mockResolvedValue({ data: mockSchemas, error: null });

      const result = await service.listSchemas();

      expect(result).toHaveLength(2);
    });

    it('filters schemas by namespace', async () => {
      const mockSchemas = [
        { id: '1', namespace: 'game', name: 'inventory', version: 1, fields: [], relationships: [] },
      ];

      mockEq.mockResolvedValue({ data: mockSchemas, error: null });

      const result = await service.listSchemas({ namespace: 'game' });

      expect(result).toHaveLength(1);
      expect(result[0].namespace).toBe('game');
    });
  });

  // ============================================
  // Schema Update Tests
  // ============================================

  describe('updateSchema', () => {
    it('updates schema and increments version', async () => {
      const existingSchema = {
        id: 'schema-123',
        version: 1,
        fields: [{ name: 'name', type: 'text', required: true }],
      };

      const updatedSchema = {
        ...existingSchema,
        version: 2,
        fields: [
          { name: 'name', type: 'text', required: true },
          { name: 'age', type: 'number', required: false },
        ],
      };

      mockSingle.mockResolvedValueOnce({ data: existingSchema, error: null });
      mockSingle.mockResolvedValueOnce({ data: updatedSchema, error: null });

      const result = await service.updateSchema('schema-123', {
        fields: updatedSchema.fields,
      });

      expect(result.version).toBe(2);
      expect(result.fields).toHaveLength(2);
    });

    it('validates new fields on update', async () => {
      const existingSchema = {
        id: 'schema-123',
        version: 1,
        fields: [{ name: 'name', type: 'text', required: true }],
      };

      mockSingle.mockResolvedValue({ data: existingSchema, error: null });

      await expect(
        service.updateSchema('schema-123', {
          fields: [{ name: 'bad field', type: 'invalid' as any, required: true }],
        })
      ).rejects.toThrow();
    });
  });

  // ============================================
  // Schema Deletion Tests
  // ============================================

  describe('deleteSchema', () => {
    it('deletes schema and cascades to data', async () => {
      mockEq.mockResolvedValue({ data: null, error: null });

      await service.deleteSchema('schema-123');

      expect(mockFrom).toHaveBeenCalledWith('widget_schema_registry');
      expect(mockDelete).toHaveBeenCalled();
    });

    it('throws error if schema not found', async () => {
      mockEq.mockResolvedValue({
        data: null,
        error: { code: 'PGRST116', message: 'not found' },
      });

      await expect(service.deleteSchema('nonexistent')).rejects.toThrow();
    });
  });

  // ============================================
  // Data Validation Tests
  // ============================================

  describe('validateData', () => {
    const schema: SchemaDefinition = {
      namespace: 'author',
      name: 'characters',
      version: 1,
      fields: [
        { name: 'name', type: 'text', required: true },
        { name: 'age', type: 'number', required: false, min: 0, max: 200 },
        { name: 'email', type: 'email', required: false },
        { name: 'role', type: 'enum', required: true, options: ['hero', 'villain'] },
      ],
      relationships: [],
      visibility: 'private',
    };

    it('validates correct data successfully', () => {
      const data = {
        name: 'John',
        age: 30,
        role: 'hero',
      };

      const result = service.validateData(schema, data);

      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('reports missing required fields', () => {
      const data = {
        age: 30,
        // Missing 'name' and 'role' which are required
      };

      const result = service.validateData(schema, data);

      expect(result.valid).toBe(false);
      expect(result.errors).toContainEqual(
        expect.objectContaining({ field: 'name', code: 'REQUIRED' })
      );
      expect(result.errors).toContainEqual(
        expect.objectContaining({ field: 'role', code: 'REQUIRED' })
      );
    });

    it('reports type mismatches', () => {
      const data = {
        name: 'John',
        age: 'thirty', // Should be number
        role: 'hero',
      };

      const result = service.validateData(schema, data);

      expect(result.valid).toBe(false);
      expect(result.errors).toContainEqual(
        expect.objectContaining({ field: 'age', code: 'TYPE_MISMATCH' })
      );
    });

    it('reports min/max violations for numbers', () => {
      const data = {
        name: 'John',
        age: -5, // Below min of 0
        role: 'hero',
      };

      const result = service.validateData(schema, data);

      expect(result.valid).toBe(false);
      expect(result.errors).toContainEqual(
        expect.objectContaining({ field: 'age', code: 'MIN_VALUE' })
      );
    });

    it('reports invalid enum options', () => {
      const data = {
        name: 'John',
        role: 'sidekick', // Not in options
      };

      const result = service.validateData(schema, data);

      expect(result.valid).toBe(false);
      expect(result.errors).toContainEqual(
        expect.objectContaining({ field: 'role', code: 'INVALID_OPTION' })
      );
    });

    it('validates email format', () => {
      const data = {
        name: 'John',
        email: 'not-an-email',
        role: 'hero',
      };

      const result = service.validateData(schema, data);

      expect(result.valid).toBe(false);
      expect(result.errors).toContainEqual(
        expect.objectContaining({ field: 'email', code: 'INVALID_EMAIL' })
      );
    });

    it('validates URL format', () => {
      const urlSchema: SchemaDefinition = {
        ...schema,
        fields: [
          { name: 'website', type: 'url', required: true },
        ],
      };

      const data = { website: 'not-a-url' };
      const result = service.validateData(urlSchema, data);

      expect(result.valid).toBe(false);
      expect(result.errors).toContainEqual(
        expect.objectContaining({ field: 'website', code: 'INVALID_URL' })
      );
    });
  });

  // ============================================
  // Field Compatibility Tests
  // ============================================

  describe('checkFieldCompatibility', () => {
    const schemaFields: FieldDefinition[] = [
      { name: 'title', type: 'text', required: true },
      { name: 'description', type: 'richtext', required: false },
      { name: 'cover_image', type: 'asset_ref', required: false },
      { name: 'rating', type: 'number', required: false },
    ];

    it('detects exact type matches', () => {
      const widgetBinding = {
        requiredFields: [
          { role: 'title', types: ['text'] },
        ],
        optionalFields: [
          { role: 'content', types: ['richtext', 'text'] },
        ],
      };

      const result = service.checkFieldCompatibility(schemaFields, widgetBinding);

      expect(result.compatible).toBe(true);
      expect(result.mappings).toContainEqual(
        expect.objectContaining({
          widgetRole: 'title',
          schemaField: 'title',
          confidence: 'exact',
        })
      );
    });

    it('detects compatible type matches', () => {
      const widgetBinding = {
        requiredFields: [
          { role: 'content', types: ['text'] }, // richtext is compatible with text
        ],
        optionalFields: [],
      };

      const result = service.checkFieldCompatibility(schemaFields, widgetBinding);

      // richtext can be displayed as text (compatible but not exact)
      expect(result.mappings).toContainEqual(
        expect.objectContaining({
          widgetRole: 'content',
          schemaField: 'description',
          confidence: 'compatible',
        })
      );
    });

    it('reports missing required fields', () => {
      const widgetBinding = {
        requiredFields: [
          { role: 'title', types: ['text'] },
          { role: 'author', types: ['text'] }, // Doesn't exist in schema
        ],
        optionalFields: [],
      };

      const result = service.checkFieldCompatibility(schemaFields, widgetBinding);

      expect(result.compatible).toBe(false);
      expect(result.missingRequired).toContain('author');
    });

    it('suggests auto-mappings based on field names', () => {
      const widgetBinding = {
        requiredFields: [
          { role: 'title', types: ['text'] },
        ],
        optionalFields: [
          { role: 'image', types: ['asset_ref', 'url'] },
        ],
      };

      const result = service.checkFieldCompatibility(schemaFields, widgetBinding);

      expect(result.suggestedMappings).toEqual(
        expect.objectContaining({
          title: 'title',
          image: 'cover_image', // Should suggest based on type match
        })
      );
    });
  });
});
