# SPEC: View Widget Base

## Overview
A standardized pattern and base utilities for widgets that display data from schemas. Implements the data binding configuration UI and field mapping system.

## Requirements Summary
- **Field Mapping**: At placement time + editable later
- **Binding UI**: Configure which schema fields map to widget roles
- **Graceful Degradation**: Handle missing fields with warnings

---

## View Widget Pattern

### Widget Manifest Extension

```typescript
// View widgets must declare their data binding requirements

export interface ViewWidgetManifest extends WidgetManifest {
  kind: 'view';

  dataBinding: {
    // Fields the widget REQUIRES to function
    requiredFields: FieldRequirement[];

    // Fields the widget CAN USE but doesn't require
    optionalFields: FieldRequirement[];

    // What the widget can do with data
    features: DataFeature[];

    // Does it display single record or list?
    cardinality: 'single' | 'list';
  };
}

export interface FieldRequirement {
  role: string;              // Widget's internal name for this field
  types: FieldType[];        // Compatible field types
  description: string;       // Shown in binding UI
  defaultMapping?: string;   // Auto-map to field with this name if exists
}

export type DataFeature =
  | 'search'        // Widget can filter data by text search
  | 'filter'        // Widget can filter by field values
  | 'sort'          // Widget can sort data
  | 'paginate'      // Widget handles pagination
  | 'edit_inline'   // Widget can edit data inline
  | 'create'        // Widget can create new records
  | 'delete';       // Widget can delete records
```

### Example: Wiki View Widget Manifest

```typescript
export const WikiViewManifest: ViewWidgetManifest = {
  id: 'stickernest.wiki-view',
  name: 'Wiki View',
  version: '1.0.0',
  kind: 'view',
  entry: 'index.html',
  author: 'stickernest',
  description: 'Displays records as wiki-style pages with navigation',

  dataBinding: {
    requiredFields: [
      {
        role: 'title',
        types: ['text'],
        description: 'The main title/heading',
        defaultMapping: 'name',
      },
    ],
    optionalFields: [
      {
        role: 'content',
        types: ['richtext', 'text'],
        description: 'Main content body',
        defaultMapping: 'description',
      },
      {
        role: 'image',
        types: ['asset_ref', 'url'],
        description: 'Header/thumbnail image',
        defaultMapping: 'image',
      },
      {
        role: 'subtitle',
        types: ['text'],
        description: 'Secondary text below title',
      },
      {
        role: 'tags',
        types: ['enum_multi', 'text[]'],
        description: 'Category tags for filtering',
      },
    ],
    features: ['search', 'filter', 'sort', 'paginate'],
    cardinality: 'list',
  },

  inputs: {
    'data.set': { type: 'array', description: 'Set display data directly' },
    'filter.apply': { type: 'object', description: 'Apply filter criteria' },
    'selection.set': { type: 'string', description: 'Select record by ID' },
  },

  outputs: {
    'item.selected': { type: 'object', description: 'User selected a record' },
    'item.action': { type: 'object', description: 'User triggered an action' },
  },

  state: {
    persistence: 'user',
  },
};
```

---

## Data Binding Configuration UI

### Components

```
┌────────────────────────────────────────────────────────────┐
│  Configure Data Binding                              [x]   │
├────────────────────────────────────────────────────────────┤
│                                                            │
│  Data Source                                               │
│  ┌──────────────────────────────────────────────────────┐ │
│  │ [▼] Select a schema...                                │ │
│  │     ○ author.story_characters                        │ │
│  │     ○ author.locations                               │ │
│  │     ○ game.inventory_items                           │ │
│  │     ○ + Create new schema...                         │ │
│  └──────────────────────────────────────────────────────┘ │
│                                                            │
│  Field Mappings                                            │
│  ┌────────────────┬───────────────────────────────────┐   │
│  │ Widget Field   │ Schema Field                      │   │
│  ├────────────────┼───────────────────────────────────┤   │
│  │ title *        │ [▼] name                          │   │
│  │ content        │ [▼] backstory                     │   │
│  │ image          │ [▼] portrait                      │   │
│  │ subtitle       │ [▼] (none)                        │   │
│  │ tags           │ [▼] traits                        │   │
│  └────────────────┴───────────────────────────────────┘   │
│                                                            │
│  Query Options                                             │
│  ┌──────────────────────────────────────────────────────┐ │
│  │ Sort by: [▼] name      [▼] Ascending                 │ │
│  │ Limit:   [50        ]  records                       │ │
│  └──────────────────────────────────────────────────────┘ │
│                                                            │
│  Permissions                                               │
│  ┌──────────────────────────────────────────────────────┐ │
│  │ [✓] Can create new records                           │ │
│  │ [✓] Can edit existing records                        │ │
│  │ [ ] Can delete records                               │ │
│  └──────────────────────────────────────────────────────┘ │
│                                                            │
│                              [Cancel]  [Save Binding]      │
└────────────────────────────────────────────────────────────┘
```

### Files

1. **DataBindingDialog.tsx** - Main dialog container
2. **SchemaSelector.tsx** - Schema dropdown with search
3. **FieldMapper.tsx** - Field mapping table
4. **QueryOptionsEditor.tsx** - Sort/limit configuration
5. **PermissionsEditor.tsx** - Write permission toggles

---

## Auto-Mapping Logic

```typescript
// src/services/FieldAutoMapper.ts

export function autoMapFields(
  widgetBinding: DataBindingDeclaration,
  schemaFields: FieldDefinition[]
): Record<string, string> {
  const mappings: Record<string, string> = {};

  const allRequirements = [
    ...widgetBinding.requiredFields,
    ...widgetBinding.optionalFields,
  ];

  for (const req of allRequirements) {
    // 1. Check defaultMapping first
    if (req.defaultMapping) {
      const match = schemaFields.find(
        f => f.name === req.defaultMapping && req.types.includes(f.type)
      );
      if (match) {
        mappings[req.role] = match.name;
        continue;
      }
    }

    // 2. Try exact name match
    const exactMatch = schemaFields.find(
      f => f.name === req.role && req.types.includes(f.type)
    );
    if (exactMatch) {
      mappings[req.role] = exactMatch.name;
      continue;
    }

    // 3. Try fuzzy match (e.g., "title" matches "name", "heading")
    const fuzzyMatch = findFuzzyMatch(req.role, schemaFields, req.types);
    if (fuzzyMatch) {
      mappings[req.role] = fuzzyMatch.name;
    }
  }

  return mappings;
}

const FUZZY_MAPPINGS: Record<string, string[]> = {
  title: ['name', 'heading', 'label', 'title'],
  content: ['description', 'body', 'text', 'content', 'details'],
  image: ['image', 'photo', 'picture', 'thumbnail', 'avatar', 'portrait'],
  subtitle: ['subtitle', 'tagline', 'summary'],
};

function findFuzzyMatch(
  role: string,
  fields: FieldDefinition[],
  types: FieldType[]
): FieldDefinition | null {
  const candidates = FUZZY_MAPPINGS[role] ?? [];
  for (const candidate of candidates) {
    const match = fields.find(
      f => f.name.toLowerCase().includes(candidate) && types.includes(f.type)
    );
    if (match) return match;
  }
  return null;
}
```

---

## Widget Data Binding Hook

```typescript
// src/hooks/useWidgetDataBinding.ts

export function useWidgetDataBinding(widgetInstanceId: string) {
  const [binding, setBinding] = useState<DataBindingConfig | null>(null);
  const [data, setData] = useState<ResolvedData | null>(null);
  const [loading, setLoading] = useState(true);
  const [warnings, setWarnings] = useState<BindingWarning[]>([]);

  // Load binding config
  useEffect(() => {
    loadBindingConfig(widgetInstanceId).then(setBinding);
  }, [widgetInstanceId]);

  // Subscribe to data when binding is set
  useEffect(() => {
    if (!binding) return;

    const subscription = dataAPI.subscribe(
      binding.source,
      (records, event) => {
        const resolved = resolveBindings(records, binding.mappings);
        setData(resolved.values);
        setWarnings(resolved.warnings);
      },
      binding.defaultQuery
    );

    return () => subscription.unsubscribe();
  }, [binding]);

  // Open binding configuration dialog
  const configure = useCallback(() => {
    openDataBindingDialog(widgetInstanceId, binding);
  }, [widgetInstanceId, binding]);

  return {
    binding,
    data,
    loading,
    warnings,
    configure,
    hasBinding: binding !== null,
  };
}
```

---

## View Widget Base Class (for Widget Authors)

```typescript
// Provided in Widget SDK for widget developers

class ViewWidgetBase {
  private binding: DataBindingConfig | null = null;
  private data: Record<string, unknown>[] = [];

  // Called by host when binding is configured
  onBindingChange(binding: DataBindingConfig): void {
    this.binding = binding;
    this.onConfigured(binding);
  }

  // Called by host when data updates
  onDataChange(data: Record<string, unknown>[], warnings: BindingWarning[]): void {
    this.data = data;

    // Show warning badge if fields are missing
    if (warnings.length > 0) {
      this.showBindingWarnings(warnings);
    }

    this.onData(data);
  }

  // Override in widget implementation
  protected onConfigured(binding: DataBindingConfig): void {}
  protected onData(data: Record<string, unknown>[]): void {}

  // Helpers for widget implementations
  protected getField<T>(record: Record<string, unknown>, role: string): T | null {
    if (!this.binding) return null;
    const fieldName = this.binding.mappings[role];
    return (record[fieldName] as T) ?? null;
  }

  protected async createRecord(data: Record<string, unknown>): Promise<void> {
    if (!this.binding?.canCreate) {
      throw new Error('Create permission not granted');
    }
    await API.data.create(data);
  }

  protected async updateRecord(id: string, data: Record<string, unknown>): Promise<void> {
    if (!this.binding?.canUpdate) {
      throw new Error('Update permission not granted');
    }
    await API.data.update(id, data);
  }
}
```

---

## Binding Warning Display

When a schema changes and fields are missing, show a non-blocking warning:

```
┌─────────────────────────────────────────────┐
│ ⚠️ Binding Warning                      [x] │
├─────────────────────────────────────────────┤
│ Some mapped fields are missing:             │
│                                             │
│ • "subtitle" → field "tagline" not found    │
│                                             │
│ [Reconfigure Binding]  [Dismiss]            │
└─────────────────────────────────────────────┘
```

---

## Files to Create

1. `src/types/view-widget.ts` - ViewWidgetManifest types
2. `src/components/DataBinding/DataBindingDialog.tsx` - Main dialog
3. `src/components/DataBinding/SchemaSelector.tsx` - Schema picker
4. `src/components/DataBinding/FieldMapper.tsx` - Field mapping UI
5. `src/components/DataBinding/QueryOptionsEditor.tsx` - Query config
6. `src/components/DataBinding/PermissionsEditor.tsx` - Permissions
7. `src/components/DataBinding/BindingWarningBadge.tsx` - Warning display
8. `src/services/FieldAutoMapper.ts` - Auto-mapping logic
9. `src/hooks/useWidgetDataBinding.ts` - React hook
10. `src/widgets/sdk/ViewWidgetBase.ts` - Base class for SDK

---

## Test Cases

```typescript
describe('ViewWidgetBinding', () => {
  describe('auto-mapping', () => {
    it('maps fields by exact name match', () => {});
    it('maps fields by defaultMapping hint', () => {});
    it('maps fields by fuzzy matching', () => {});
    it('only maps type-compatible fields', () => {});
  });

  describe('binding UI', () => {
    it('shows available schemas', () => {});
    it('shows compatible fields for each role', () => {});
    it('marks required fields', () => {});
    it('saves binding configuration', () => {});
  });

  describe('data flow', () => {
    it('subscribes to data on binding', () => {});
    it('resolves field mappings correctly', () => {});
    it('shows warnings for missing fields', () => {});
    it('allows reconfiguration', () => {});
  });
});
```
