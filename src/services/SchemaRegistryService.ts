/**
 * Schema Registry Service
 *
 * Manages user-defined data schemas for the widget data binding system.
 * Part of the data/view separation architecture.
 */

import { supabaseClient } from './supabaseClient';
import type {
  SchemaDefinition,
  FieldDefinition,
  CreateSchemaInput,
  UpdateSchemaInput,
  SchemaListFilters,
  ValidationResult,
  ValidationError,
  CompatibilityResult,
  FieldCompatibility,
  SchemaRegistryRow,
  FieldType,
  FIELD_TYPES,
} from '../types/schema';
import { isValidFieldType } from '../types/schema';

// Field name validation regex (snake_case)
const FIELD_NAME_REGEX = /^[a-z][a-z0-9_]*$/;

// Email validation regex
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// URL validation regex
const URL_REGEX = /^https?:\/\/.+/;

// Type compatibility map: which types can satisfy which roles
const TYPE_COMPATIBILITY: Record<FieldType, FieldType[]> = {
  text: ['text', 'richtext', 'url', 'email'],
  richtext: ['richtext', 'text'],
  number: ['number'],
  boolean: ['boolean'],
  date: ['date', 'datetime'],
  datetime: ['datetime', 'date'],
  url: ['url', 'text'],
  email: ['email', 'text'],
  asset_ref: ['asset_ref'],
  enum: ['enum', 'text'],
  enum_multi: ['enum_multi'],
  relation: ['relation'],
  json: ['json'],
};

/**
 * Widget data binding declaration (from widget manifests)
 */
export interface DataBindingDeclaration {
  requiredFields: Array<{
    role: string;
    types: FieldType[];
    description?: string;
  }>;
  optionalFields: Array<{
    role: string;
    types: FieldType[];
    description?: string;
  }>;
}

export class SchemaRegistryService {
  private userId: string;

  constructor(userId: string) {
    this.userId = userId;
  }

  // ============================================
  // Schema CRUD Operations
  // ============================================

  /**
   * Create a new schema
   */
  async createSchema(input: CreateSchemaInput): Promise<SchemaDefinition> {
    // Validate fields before creating
    this.validateFields(input.fields);

    const { data, error } = await supabaseClient
      .from('widget_schema_registry')
      .insert({
        user_id: this.userId,
        namespace: input.namespace,
        name: input.name,
        display_name: input.displayName,
        description: input.description,
        icon: input.icon,
        fields: input.fields,
        relationships: input.relationships ?? [],
        visibility: input.visibility ?? 'private',
      })
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        throw new Error(
          `Schema "${input.namespace}.${input.name}" already exists`
        );
      }
      throw new Error(`Failed to create schema: ${error.message}`);
    }

    return this.rowToSchema(data);
  }

  /**
   * Get a schema by namespace and name
   */
  async getSchema(
    namespace: string,
    name: string
  ): Promise<SchemaDefinition | null> {
    const { data, error } = await supabaseClient
      .from('widget_schema_registry')
      .select('*')
      .eq('namespace', namespace)
      .eq('name', name)
      .eq('user_id', this.userId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        // No rows returned
        return null;
      }
      throw new Error(`Failed to get schema: ${error.message}`);
    }

    return data ? this.rowToSchema(data) : null;
  }

  /**
   * Get a schema by ID
   */
  async getSchemaById(id: string): Promise<SchemaDefinition | null> {
    const { data, error } = await supabaseClient
      .from('widget_schema_registry')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      throw new Error(`Failed to get schema: ${error.message}`);
    }

    return data ? this.rowToSchema(data) : null;
  }

  /**
   * List schemas with optional filters
   */
  async listSchemas(filters?: SchemaListFilters): Promise<SchemaDefinition[]> {
    let query = supabaseClient
      .from('widget_schema_registry')
      .select('*')
      .eq('user_id', this.userId)
      .order('updated_at', { ascending: false });

    if (filters?.namespace) {
      query = query.eq('namespace', filters.namespace);
    }

    if (filters?.visibility) {
      query = query.eq('visibility', filters.visibility);
    }

    if (filters?.search) {
      query = query.or(
        `name.ilike.%${filters.search}%,display_name.ilike.%${filters.search}%`
      );
    }

    const { data, error } = await query;

    if (error) {
      throw new Error(`Failed to list schemas: ${error.message}`);
    }

    return (data ?? []).map((row) => this.rowToSchema(row));
  }

  /**
   * Update an existing schema
   */
  async updateSchema(
    id: string,
    updates: UpdateSchemaInput
  ): Promise<SchemaDefinition> {
    // Get existing schema for version increment
    const existing = await this.getSchemaById(id);
    if (!existing) {
      throw new Error(`Schema not found: ${id}`);
    }

    // Validate new fields if provided
    if (updates.fields) {
      this.validateFields(updates.fields);
    }

    const { data, error } = await supabaseClient
      .from('widget_schema_registry')
      .update({
        ...(updates.displayName !== undefined && {
          display_name: updates.displayName,
        }),
        ...(updates.description !== undefined && {
          description: updates.description,
        }),
        ...(updates.icon !== undefined && { icon: updates.icon }),
        ...(updates.fields !== undefined && { fields: updates.fields }),
        ...(updates.relationships !== undefined && {
          relationships: updates.relationships,
        }),
        ...(updates.visibility !== undefined && {
          visibility: updates.visibility,
        }),
        version: existing.version + 1,
      })
      .eq('id', id)
      .eq('user_id', this.userId)
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to update schema: ${error.message}`);
    }

    return this.rowToSchema(data);
  }

  /**
   * Delete a schema (cascades to data)
   */
  async deleteSchema(id: string): Promise<void> {
    const { error } = await supabaseClient
      .from('widget_schema_registry')
      .delete()
      .eq('id', id)
      .eq('user_id', this.userId);

    if (error) {
      throw new Error(`Failed to delete schema: ${error.message}`);
    }
  }

  // ============================================
  // Field Validation
  // ============================================

  /**
   * Validate field definitions
   */
  private validateFields(fields: FieldDefinition[]): void {
    for (const field of fields) {
      // Validate field name (snake_case)
      if (!FIELD_NAME_REGEX.test(field.name)) {
        throw new Error(
          `Invalid field name "${field.name}". Field names must be snake_case (lowercase letters, numbers, and underscores, starting with a letter).`
        );
      }

      // Validate field type
      if (!isValidFieldType(field.type)) {
        throw new Error(
          `Invalid field type "${field.type}" for field "${field.name}".`
        );
      }

      // Validate enum fields have options
      if (
        (field.type === 'enum' || field.type === 'enum_multi') &&
        (!field.options || field.options.length === 0)
      ) {
        throw new Error(
          `Enum field "${field.name}" must have options defined.`
        );
      }

      // Validate relation fields have target schema
      if (field.type === 'relation' && !field.relationSchema) {
        throw new Error(
          `Relation field "${field.name}" must specify a target schema (relationSchema).`
        );
      }
    }
  }

  // ============================================
  // Data Validation
  // ============================================

  /**
   * Validate data against a schema definition
   */
  validateData(
    schema: SchemaDefinition,
    data: Record<string, unknown>
  ): ValidationResult {
    const errors: ValidationError[] = [];

    for (const field of schema.fields) {
      const value = data[field.name];

      // Check required fields
      if (field.required && (value === undefined || value === null)) {
        errors.push({
          field: field.name,
          message: `Field "${field.displayName || field.name}" is required`,
          code: 'REQUIRED',
        });
        continue;
      }

      // Skip validation if value is not provided and not required
      if (value === undefined || value === null) {
        continue;
      }

      // Type-specific validation
      const typeError = this.validateFieldValue(field, value);
      if (typeError) {
        errors.push(typeError);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Validate a single field value
   */
  private validateFieldValue(
    field: FieldDefinition,
    value: unknown
  ): ValidationError | null {
    switch (field.type) {
      case 'text':
      case 'richtext':
        if (typeof value !== 'string') {
          return {
            field: field.name,
            message: `Expected text, got ${typeof value}`,
            code: 'TYPE_MISMATCH',
          };
        }
        if (field.maxLength && value.length > field.maxLength) {
          return {
            field: field.name,
            message: `Exceeds maximum length of ${field.maxLength}`,
            code: 'MAX_LENGTH',
          };
        }
        if (field.pattern && !new RegExp(field.pattern).test(value)) {
          return {
            field: field.name,
            message: `Does not match required pattern`,
            code: 'PATTERN',
          };
        }
        break;

      case 'number':
        if (typeof value !== 'number' || isNaN(value)) {
          return {
            field: field.name,
            message: `Expected number, got ${typeof value}`,
            code: 'TYPE_MISMATCH',
          };
        }
        if (field.min !== undefined && value < field.min) {
          return {
            field: field.name,
            message: `Value must be at least ${field.min}`,
            code: 'MIN_VALUE',
          };
        }
        if (field.max !== undefined && value > field.max) {
          return {
            field: field.name,
            message: `Value must be at most ${field.max}`,
            code: 'MAX_VALUE',
          };
        }
        break;

      case 'boolean':
        if (typeof value !== 'boolean') {
          return {
            field: field.name,
            message: `Expected boolean, got ${typeof value}`,
            code: 'TYPE_MISMATCH',
          };
        }
        break;

      case 'date':
      case 'datetime':
        if (typeof value !== 'string' || isNaN(Date.parse(value))) {
          return {
            field: field.name,
            message: `Expected valid date string`,
            code: 'TYPE_MISMATCH',
          };
        }
        break;

      case 'email':
        if (typeof value !== 'string' || !EMAIL_REGEX.test(value)) {
          return {
            field: field.name,
            message: `Invalid email format`,
            code: 'INVALID_EMAIL',
          };
        }
        break;

      case 'url':
        if (typeof value !== 'string' || !URL_REGEX.test(value)) {
          return {
            field: field.name,
            message: `Invalid URL format`,
            code: 'INVALID_URL',
          };
        }
        break;

      case 'enum':
        if (!field.options?.includes(value as string)) {
          return {
            field: field.name,
            message: `Invalid option. Must be one of: ${field.options?.join(', ')}`,
            code: 'INVALID_OPTION',
          };
        }
        break;

      case 'enum_multi':
        if (!Array.isArray(value)) {
          return {
            field: field.name,
            message: `Expected array of options`,
            code: 'TYPE_MISMATCH',
          };
        }
        for (const v of value) {
          if (!field.options?.includes(v as string)) {
            return {
              field: field.name,
              message: `Invalid option "${v}". Must be one of: ${field.options?.join(', ')}`,
              code: 'INVALID_OPTION',
            };
          }
        }
        break;

      case 'asset_ref':
      case 'relation':
        if (typeof value !== 'string') {
          return {
            field: field.name,
            message: `Expected UUID string`,
            code: 'TYPE_MISMATCH',
          };
        }
        break;

      case 'json':
        // JSON accepts any valid JSON value
        break;
    }

    return null;
  }

  // ============================================
  // Field Compatibility (for Widget Binding)
  // ============================================

  /**
   * Check if schema fields are compatible with a widget's data binding requirements
   */
  checkFieldCompatibility(
    schemaFields: FieldDefinition[],
    widgetBinding: DataBindingDeclaration
  ): CompatibilityResult {
    const mappings: FieldCompatibility[] = [];
    const missingRequired: string[] = [];
    const suggestedMappings: Record<string, string> = {};

    // Check required fields
    for (const required of widgetBinding.requiredFields) {
      const match = this.findBestMatch(required.role, required.types, schemaFields);

      if (match) {
        mappings.push(match);
        suggestedMappings[required.role] = match.schemaField;
      } else {
        missingRequired.push(required.role);
        mappings.push({
          widgetRole: required.role,
          schemaField: '',
          confidence: 'incompatible',
          reason: `No compatible field found for types: ${required.types.join(', ')}`,
        });
      }
    }

    // Check optional fields
    for (const optional of widgetBinding.optionalFields) {
      const match = this.findBestMatch(optional.role, optional.types, schemaFields);

      if (match) {
        mappings.push(match);
        suggestedMappings[optional.role] = match.schemaField;
      }
    }

    return {
      compatible: missingRequired.length === 0,
      mappings,
      missingRequired,
      suggestedMappings,
    };
  }

  /**
   * Find the best matching schema field for a widget role
   */
  private findBestMatch(
    role: string,
    acceptedTypes: FieldType[],
    schemaFields: FieldDefinition[]
  ): FieldCompatibility | null {
    // First, look for exact name + type match
    for (const field of schemaFields) {
      if (field.name === role && acceptedTypes.includes(field.type)) {
        return {
          widgetRole: role,
          schemaField: field.name,
          confidence: 'exact',
        };
      }
    }

    // Second, look for compatible type match
    for (const field of schemaFields) {
      for (const acceptedType of acceptedTypes) {
        const compatibleTypes = TYPE_COMPATIBILITY[acceptedType] || [acceptedType];
        if (compatibleTypes.includes(field.type)) {
          return {
            widgetRole: role,
            schemaField: field.name,
            confidence: field.type === acceptedTypes[0] ? 'exact' : 'compatible',
          };
        }
      }
    }

    return null;
  }

  // ============================================
  // Helpers
  // ============================================

  /**
   * Convert database row to SchemaDefinition
   */
  private rowToSchema(row: SchemaRegistryRow): SchemaDefinition {
    return {
      id: row.id,
      userId: row.user_id,
      namespace: row.namespace,
      name: row.name,
      version: row.version,
      displayName: row.display_name ?? undefined,
      description: row.description ?? undefined,
      icon: row.icon ?? undefined,
      fields: row.fields,
      relationships: row.relationships,
      visibility: row.visibility,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }
}

// Export singleton factory
let serviceInstance: SchemaRegistryService | null = null;

export function getSchemaRegistryService(userId: string): SchemaRegistryService {
  if (!serviceInstance || serviceInstance['userId'] !== userId) {
    serviceInstance = new SchemaRegistryService(userId);
  }
  return serviceInstance;
}
