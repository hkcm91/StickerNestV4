/**
 * Schema Registry Type Definitions
 *
 * Core types for user-defined data schemas that widgets can bind to.
 * Part of the data/view separation architecture.
 */

// ============================================
// Field Types
// ============================================

export type FieldType =
  | 'text' // Short text, single line
  | 'richtext' // Long text with formatting (markdown)
  | 'number' // Integer or decimal
  | 'boolean' // True/false
  | 'date' // Date only (ISO 8601)
  | 'datetime' // Date and time (ISO 8601)
  | 'url' // URL string with validation
  | 'email' // Email string with validation
  | 'asset_ref' // Reference to uploaded asset (UUID)
  | 'enum' // Single choice from options
  | 'enum_multi' // Multiple choices from options
  | 'relation' // Reference to another schema record
  | 'json'; // Arbitrary JSON (advanced)

export const FIELD_TYPES: readonly FieldType[] = [
  'text',
  'richtext',
  'number',
  'boolean',
  'date',
  'datetime',
  'url',
  'email',
  'asset_ref',
  'enum',
  'enum_multi',
  'relation',
  'json',
] as const;

// ============================================
// Field Definition
// ============================================

export interface FieldDefinition {
  /** Field key (snake_case) */
  name: string;

  /** Field data type */
  type: FieldType;

  /** Whether field is required */
  required: boolean;

  // Display options
  /** Human-readable label */
  displayName?: string;
  /** Help text */
  description?: string;
  /** Placeholder text for inputs */
  placeholder?: string;

  // Type-specific options
  /** Options for enum/enum_multi fields */
  options?: string[];
  /** Minimum value for number fields */
  min?: number;
  /** Maximum value for number fields */
  max?: number;
  /** Regex pattern for text validation */
  pattern?: string;
  /** Maximum length for text fields */
  maxLength?: number;

  // Relation options
  /** Target schema "namespace.name" for relation fields */
  relationSchema?: string;
  /** Field to display from related record */
  relationDisplay?: string;

  // Indexing
  /** Create index for faster queries */
  indexed?: boolean;
  /** Enforce uniqueness */
  unique?: boolean;

  // Default value
  defaultValue?: unknown;
}

// ============================================
// Relationship Definition
// ============================================

export type RelationType = 'one_to_one' | 'one_to_many' | 'many_to_many';

export interface RelationshipDefinition {
  /** Relationship name */
  name: string;
  /** Target schema "namespace.schema_name" */
  target: string;
  /** Relationship cardinality */
  type: RelationType;
  /** Field name if not auto-generated */
  foreignKey?: string;
  /** Cascade delete behavior */
  onDelete?: 'cascade' | 'set_null' | 'restrict';
}

// ============================================
// Schema Definition
// ============================================

export type SchemaVisibility = 'private' | 'canvas' | 'public';

export interface SchemaDefinition {
  /** Database ID */
  id?: string;
  /** User ID of owner */
  userId?: string;
  /** Namespace (e.g., 'author', 'game', username) */
  namespace: string;
  /** Schema name (e.g., 'story_characters') */
  name: string;
  /** Schema version (auto-incremented on updates) */
  version: number;
  /** Human-readable display name */
  displayName?: string;
  /** Schema description */
  description?: string;
  /** Icon identifier */
  icon?: string;
  /** Field definitions */
  fields: FieldDefinition[];
  /** Relationship definitions */
  relationships: RelationshipDefinition[];
  /** Visibility level */
  visibility: SchemaVisibility;
  /** Created timestamp */
  createdAt?: Date;
  /** Updated timestamp */
  updatedAt?: Date;
}

// ============================================
// Schema Data Record
// ============================================

export interface SchemaDataRecord {
  /** Record ID */
  id: string;
  /** Schema ID this record belongs to */
  schemaId: string;
  /** Owner user ID */
  userId: string;
  /** The actual data */
  data: Record<string, unknown>;
  /** Associated canvas (optional) */
  canvasId?: string;
  /** Created timestamp */
  createdAt: Date;
  /** Updated timestamp */
  updatedAt: Date;
}

// ============================================
// Validation Types
// ============================================

export interface ValidationError {
  field: string;
  message: string;
  code:
    | 'REQUIRED'
    | 'TYPE_MISMATCH'
    | 'MIN_VALUE'
    | 'MAX_VALUE'
    | 'PATTERN'
    | 'MAX_LENGTH'
    | 'INVALID_OPTION'
    | 'INVALID_URL'
    | 'INVALID_EMAIL'
    | 'INVALID_RELATION';
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
}

// ============================================
// Compatibility Types (for Widget Binding)
// ============================================

export type CompatibilityLevel = 'exact' | 'compatible' | 'incompatible';

export interface FieldCompatibility {
  /** Widget role name */
  widgetRole: string;
  /** Schema field name */
  schemaField: string;
  /** Match confidence */
  confidence: CompatibilityLevel;
  /** Reason for incompatibility (if any) */
  reason?: string;
}

export interface CompatibilityResult {
  /** Overall compatibility */
  compatible: boolean;
  /** Field-by-field mappings */
  mappings: FieldCompatibility[];
  /** Required widget roles that couldn't be mapped */
  missingRequired: string[];
  /** Suggested auto-mapping */
  suggestedMappings: Record<string, string>;
}

// ============================================
// Service Input Types
// ============================================

export interface CreateSchemaInput {
  namespace: string;
  name: string;
  displayName?: string;
  description?: string;
  icon?: string;
  fields: FieldDefinition[];
  relationships?: RelationshipDefinition[];
  visibility?: SchemaVisibility;
}

export interface UpdateSchemaInput {
  displayName?: string;
  description?: string;
  icon?: string;
  fields?: FieldDefinition[];
  relationships?: RelationshipDefinition[];
  visibility?: SchemaVisibility;
}

export interface SchemaListFilters {
  namespace?: string;
  visibility?: SchemaVisibility;
  search?: string;
}

// ============================================
// Database Row Types (for Supabase)
// ============================================

export interface SchemaRegistryRow {
  id: string;
  user_id: string;
  namespace: string;
  name: string;
  version: number;
  fields: FieldDefinition[];
  relationships: RelationshipDefinition[];
  display_name: string | null;
  description: string | null;
  icon: string | null;
  visibility: SchemaVisibility;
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
}

// ============================================
// Type Guards
// ============================================

export function isValidFieldType(type: string): type is FieldType {
  return FIELD_TYPES.includes(type as FieldType);
}

export function isSchemaDefinition(obj: unknown): obj is SchemaDefinition {
  if (typeof obj !== 'object' || obj === null) return false;
  const schema = obj as Record<string, unknown>;
  return (
    typeof schema.namespace === 'string' &&
    typeof schema.name === 'string' &&
    typeof schema.version === 'number' &&
    Array.isArray(schema.fields)
  );
}

// ============================================
// Field Type Metadata (for UI)
// ============================================

export interface FieldTypeMetadata {
  type: FieldType;
  label: string;
  description: string;
  icon: string;
  hasOptions: boolean;
  hasMinMax: boolean;
  hasPattern: boolean;
  hasRelation: boolean;
}

export const FIELD_TYPE_METADATA: Record<FieldType, FieldTypeMetadata> = {
  text: {
    type: 'text',
    label: 'Text',
    description: 'Short text, single line',
    icon: 'type',
    hasOptions: false,
    hasMinMax: false,
    hasPattern: true,
    hasRelation: false,
  },
  richtext: {
    type: 'richtext',
    label: 'Rich Text',
    description: 'Long text with markdown formatting',
    icon: 'file-text',
    hasOptions: false,
    hasMinMax: false,
    hasPattern: false,
    hasRelation: false,
  },
  number: {
    type: 'number',
    label: 'Number',
    description: 'Integer or decimal number',
    icon: 'hash',
    hasOptions: false,
    hasMinMax: true,
    hasPattern: false,
    hasRelation: false,
  },
  boolean: {
    type: 'boolean',
    label: 'Boolean',
    description: 'True or false toggle',
    icon: 'toggle-left',
    hasOptions: false,
    hasMinMax: false,
    hasPattern: false,
    hasRelation: false,
  },
  date: {
    type: 'date',
    label: 'Date',
    description: 'Date picker',
    icon: 'calendar',
    hasOptions: false,
    hasMinMax: false,
    hasPattern: false,
    hasRelation: false,
  },
  datetime: {
    type: 'datetime',
    label: 'Date & Time',
    description: 'Date and time picker',
    icon: 'clock',
    hasOptions: false,
    hasMinMax: false,
    hasPattern: false,
    hasRelation: false,
  },
  url: {
    type: 'url',
    label: 'URL',
    description: 'Web address with validation',
    icon: 'link',
    hasOptions: false,
    hasMinMax: false,
    hasPattern: false,
    hasRelation: false,
  },
  email: {
    type: 'email',
    label: 'Email',
    description: 'Email address with validation',
    icon: 'mail',
    hasOptions: false,
    hasMinMax: false,
    hasPattern: false,
    hasRelation: false,
  },
  asset_ref: {
    type: 'asset_ref',
    label: 'Asset',
    description: 'Reference to uploaded file',
    icon: 'image',
    hasOptions: false,
    hasMinMax: false,
    hasPattern: false,
    hasRelation: false,
  },
  enum: {
    type: 'enum',
    label: 'Single Select',
    description: 'Choose one from options',
    icon: 'list',
    hasOptions: true,
    hasMinMax: false,
    hasPattern: false,
    hasRelation: false,
  },
  enum_multi: {
    type: 'enum_multi',
    label: 'Multi Select',
    description: 'Choose multiple from options',
    icon: 'check-square',
    hasOptions: true,
    hasMinMax: false,
    hasPattern: false,
    hasRelation: false,
  },
  relation: {
    type: 'relation',
    label: 'Relation',
    description: 'Link to another schema',
    icon: 'git-branch',
    hasOptions: false,
    hasMinMax: false,
    hasPattern: false,
    hasRelation: true,
  },
  json: {
    type: 'json',
    label: 'JSON',
    description: 'Arbitrary JSON data',
    icon: 'code',
    hasOptions: false,
    hasMinMax: false,
    hasPattern: false,
    hasRelation: false,
  },
};
