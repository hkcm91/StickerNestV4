# SPEC: Schema Registry

## Overview
A system for users to define custom data schemas that widgets can bind to. This is the foundation of the data/view separation architecture.

## Requirements Summary
- **UI**: Visual Builder (drag-and-drop field editor)
- **Field Types**: Fixed core types (no custom types)
- **Schema Changes**: Graceful degradation for existing bindings

---

## Database Schema

### Table: `widget_schema_registry`

```sql
CREATE TABLE widget_schema_registry (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Identity
  namespace TEXT NOT NULL,           -- e.g., 'author', 'game', user's username
  name TEXT NOT NULL,                -- e.g., 'story_characters', 'inventory_items'
  version INTEGER NOT NULL DEFAULT 1,

  -- Schema Definition
  fields JSONB NOT NULL,             -- Array of field definitions
  relationships JSONB DEFAULT '[]',  -- Array of relationship definitions

  -- Metadata
  display_name TEXT,                 -- Human-readable name
  description TEXT,
  icon TEXT,                         -- Icon identifier

  -- Visibility
  visibility TEXT NOT NULL DEFAULT 'private'
    CHECK (visibility IN ('private', 'canvas', 'public')),

  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Constraints
  UNIQUE(user_id, namespace, name)
);

-- Index for fast lookups
CREATE INDEX idx_schema_registry_user ON widget_schema_registry(user_id);
CREATE INDEX idx_schema_registry_namespace ON widget_schema_registry(namespace, name);

-- RLS Policies
ALTER TABLE widget_schema_registry ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own schemas"
  ON widget_schema_registry FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can view public schemas"
  ON widget_schema_registry FOR SELECT
  USING (visibility = 'public');

CREATE POLICY "Users can manage own schemas"
  ON widget_schema_registry FOR ALL
  USING (auth.uid() = user_id);
```

### Table: `widget_schema_data`

```sql
CREATE TABLE widget_schema_data (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  schema_id UUID NOT NULL REFERENCES widget_schema_registry(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- The actual data (flexible JSONB)
  data JSONB NOT NULL DEFAULT '{}',

  -- Canvas association (optional)
  canvas_id UUID REFERENCES canvases(id) ON DELETE SET NULL,

  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX idx_schema_data_schema ON widget_schema_data(schema_id);
CREATE INDEX idx_schema_data_user ON widget_schema_data(user_id);
CREATE INDEX idx_schema_data_canvas ON widget_schema_data(canvas_id);

-- GIN index for JSONB queries
CREATE INDEX idx_schema_data_jsonb ON widget_schema_data USING GIN (data);

-- RLS
ALTER TABLE widget_schema_data ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own data"
  ON widget_schema_data FOR ALL
  USING (auth.uid() = user_id);
```

---

## Field Type Definitions

```typescript
// src/types/schema.ts

export type FieldType =
  | 'text'        // Short text, single line
  | 'richtext'    // Long text with formatting (markdown)
  | 'number'      // Integer or decimal
  | 'boolean'     // True/false
  | 'date'        // Date only
  | 'datetime'    // Date and time
  | 'url'         // URL string with validation
  | 'email'       // Email string with validation
  | 'asset_ref'   // Reference to uploaded asset (UUID)
  | 'enum'        // Single choice from options
  | 'enum_multi'  // Multiple choices from options
  | 'relation'    // Reference to another schema record
  | 'json';       // Arbitrary JSON (advanced)

export interface FieldDefinition {
  name: string;              // Field key (snake_case)
  type: FieldType;
  required: boolean;

  // Display
  displayName?: string;      // Human-readable label
  description?: string;      // Help text
  placeholder?: string;

  // Type-specific options
  options?: string[];        // For enum/enum_multi
  min?: number;              // For number
  max?: number;              // For number
  pattern?: string;          // Regex for text validation

  // Relation options
  relationSchema?: string;   // "namespace.name" for relation fields
  relationDisplay?: string;  // Field to display from related record

  // Indexing
  indexed?: boolean;         // Create index for faster queries
  unique?: boolean;          // Enforce uniqueness

  // Default
  defaultValue?: unknown;
}

export interface RelationshipDefinition {
  name: string;              // Relationship name
  target: string;            // "namespace.schema_name"
  type: 'one_to_one' | 'one_to_many' | 'many_to_many';
  foreignKey?: string;       // Field name if not auto-generated
}

export interface SchemaDefinition {
  namespace: string;
  name: string;
  version: number;
  displayName?: string;
  description?: string;
  icon?: string;
  fields: FieldDefinition[];
  relationships: RelationshipDefinition[];
  visibility: 'private' | 'canvas' | 'public';
}
```

---

## Service Interface

```typescript
// src/services/SchemaRegistryService.ts

export interface SchemaRegistryService {
  // Schema CRUD
  createSchema(schema: Omit<SchemaDefinition, 'version'>): Promise<SchemaDefinition>;
  updateSchema(id: string, updates: Partial<SchemaDefinition>): Promise<SchemaDefinition>;
  deleteSchema(id: string): Promise<void>;

  // Schema queries
  getSchema(namespace: string, name: string): Promise<SchemaDefinition | null>;
  getSchemaById(id: string): Promise<SchemaDefinition | null>;
  listSchemas(filters?: { namespace?: string; visibility?: string }): Promise<SchemaDefinition[]>;

  // Schema validation
  validateData(schemaId: string, data: Record<string, unknown>): ValidationResult;

  // Field compatibility checking (for widget binding)
  getCompatibleWidgets(schemaId: string): Promise<WidgetManifest[]>;
  checkFieldCompatibility(
    schemaFields: FieldDefinition[],
    widgetBinding: DataBindingDeclaration
  ): CompatibilityResult;
}

export interface ValidationResult {
  valid: boolean;
  errors: Array<{
    field: string;
    message: string;
    code: string;
  }>;
}

export interface CompatibilityResult {
  compatible: boolean;
  mappings: Array<{
    widgetRole: string;
    schemaField: string;
    confidence: 'exact' | 'compatible' | 'incompatible';
  }>;
  missingRequired: string[];
}
```

---

## Visual Builder UI Components

### Components Needed

1. **SchemaBuilder.tsx** - Main builder container
2. **FieldList.tsx** - Draggable list of fields
3. **FieldEditor.tsx** - Edit individual field properties
4. **FieldTypeSelector.tsx** - Pick field type with icons
5. **RelationshipEditor.tsx** - Configure relationships
6. **SchemaPreview.tsx** - Live preview of data entry form

### User Flow

```
1. User clicks "Create Schema" in data panel
2. SchemaBuilder opens in modal/drawer
3. User enters namespace and name
4. User drags field types from palette to field list
5. User configures each field (name, required, options)
6. User optionally adds relationships
7. User clicks "Create" → schema saved to DB
8. Schema appears in "My Schemas" list
9. User can now bind widgets to this schema
```

---

## Integration Points

### With DataAPI
- SchemaRegistry provides schema definitions
- DataAPI uses schemas to validate read/write operations
- DataAPI generates Supabase queries based on schema structure

### With WidgetAPI
- Widgets declare `dataBinding.requiredFields` and `optionalFields`
- SchemaRegistry checks compatibility when binding
- Widgets receive data through `onDataChange(data)` lifecycle hook

### With EventBus
- Emit `schema:created`, `schema:updated`, `schema:deleted` events
- Widgets subscribed to a schema get notified of structure changes

---

## Migration Strategy

Since this is new infrastructure:
1. Create migration file: `supabase/migrations/XXX_schema_registry.sql`
2. No data migration needed (new tables)
3. Add feature flag: `FEATURE_SCHEMA_REGISTRY=true`

---

## Test Cases

```typescript
describe('SchemaRegistryService', () => {
  it('creates a schema with valid fields', async () => {});
  it('rejects invalid field types', async () => {});
  it('enforces unique namespace+name per user', async () => {});
  it('validates data against schema', async () => {});
  it('detects field compatibility with widget bindings', async () => {});
  it('handles schema versioning on updates', async () => {});
  it('cascades delete to schema data', async () => {});
});
```

---

## Files to Create

1. `supabase/migrations/XXX_schema_registry.sql` - Database tables
2. `src/types/schema.ts` - Type definitions
3. `src/services/SchemaRegistryService.ts` - Core service
4. `src/hooks/useSchemaRegistry.ts` - React hook
5. `src/stores/schemaRegistryStore.ts` - Zustand store
6. `src/components/SchemaBuilder/` - UI components (6 files)
7. `src/tests/SchemaRegistryService.test.ts` - Tests
