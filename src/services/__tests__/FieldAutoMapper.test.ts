/**
 * Field Auto-Mapper Service Tests
 *
 * Tests for automatic field mapping logic covering:
 * - defaultMapping hints
 * - Exact name matching
 * - Fuzzy matching using common patterns
 * - Type compatibility checking
 */

import { describe, it, expect } from 'vitest';
import {
  autoMapFields,
  isTypeCompatible,
  getSuggestedMappings,
  getCompatibleFields,
  validateMapping,
} from '../FieldAutoMapper';
import type { FieldDefinition, FieldType } from '../../types/schema';
import type { DataBindingDeclaration, FieldRequirement } from '../../types/view-widget';

// ============================================
// Test Fixtures
// ============================================

const createField = (
  name: string,
  type: FieldType,
  required = false
): FieldDefinition => ({
  name,
  type,
  required,
});

const createRequirement = (
  role: string,
  types: FieldType[],
  defaultMapping?: string
): FieldRequirement => ({
  role,
  types,
  description: `Test description for ${role}`,
  defaultMapping,
});

// ============================================
// autoMapFields Tests
// ============================================

describe('autoMapFields', () => {
  describe('defaultMapping', () => {
    it('maps fields by defaultMapping hint', () => {
      const binding: DataBindingDeclaration = {
        requiredFields: [createRequirement('title', ['text'], 'name')],
        optionalFields: [],
        features: [],
        cardinality: 'list',
      };

      const schemaFields: FieldDefinition[] = [
        createField('name', 'text'),
        createField('description', 'text'),
      ];

      const result = autoMapFields(binding, schemaFields);

      expect(result.mappings.title).toBe('name');
      expect(result.unmappedRequired).toHaveLength(0);
    });

    it('ignores defaultMapping if field type is incompatible', () => {
      const binding: DataBindingDeclaration = {
        requiredFields: [createRequirement('title', ['text'], 'count')],
        optionalFields: [],
        features: [],
        cardinality: 'list',
      };

      const schemaFields: FieldDefinition[] = [
        createField('count', 'number'),
        createField('label', 'text'),
      ];

      const result = autoMapFields(binding, schemaFields);

      // Should fall back to another text field
      expect(result.mappings.title).toBe('label');
    });
  });

  describe('exact name match', () => {
    it('maps fields by exact name match', () => {
      const binding: DataBindingDeclaration = {
        requiredFields: [createRequirement('title', ['text'])],
        optionalFields: [createRequirement('description', ['text', 'richtext'])],
        features: [],
        cardinality: 'list',
      };

      const schemaFields: FieldDefinition[] = [
        createField('title', 'text'),
        createField('description', 'richtext'),
      ];

      const result = autoMapFields(binding, schemaFields);

      expect(result.mappings.title).toBe('title');
      expect(result.mappings.description).toBe('description');
    });

    it('only maps type-compatible fields', () => {
      const binding: DataBindingDeclaration = {
        requiredFields: [createRequirement('title', ['text'])],
        optionalFields: [],
        features: [],
        cardinality: 'list',
      };

      const schemaFields: FieldDefinition[] = [
        createField('title', 'number'), // Same name but wrong type
        createField('name', 'text'),
      ];

      const result = autoMapFields(binding, schemaFields);

      // Should not map to 'title' since it's a number
      expect(result.mappings.title).toBe('name');
    });
  });

  describe('fuzzy matching', () => {
    it('maps title role to name field', () => {
      const binding: DataBindingDeclaration = {
        requiredFields: [createRequirement('title', ['text'])],
        optionalFields: [],
        features: [],
        cardinality: 'list',
      };

      const schemaFields: FieldDefinition[] = [
        createField('name', 'text'),
        createField('value', 'text'),
      ];

      const result = autoMapFields(binding, schemaFields);

      expect(result.mappings.title).toBe('name');
    });

    it('maps content role to description field', () => {
      const binding: DataBindingDeclaration = {
        requiredFields: [],
        optionalFields: [createRequirement('content', ['text', 'richtext'])],
        features: [],
        cardinality: 'list',
      };

      const schemaFields: FieldDefinition[] = [
        createField('description', 'richtext'),
        createField('notes', 'text'),
      ];

      const result = autoMapFields(binding, schemaFields);

      expect(result.mappings.content).toBe('description');
    });

    it('maps image role to picture field', () => {
      const binding: DataBindingDeclaration = {
        requiredFields: [],
        optionalFields: [createRequirement('image', ['asset_ref', 'url'])],
        features: [],
        cardinality: 'list',
      };

      const schemaFields: FieldDefinition[] = [
        createField('picture', 'asset_ref'),
        createField('data', 'text'),
      ];

      const result = autoMapFields(binding, schemaFields);

      expect(result.mappings.image).toBe('picture');
    });

    it('maps image role to avatar field', () => {
      const binding: DataBindingDeclaration = {
        requiredFields: [],
        optionalFields: [createRequirement('image', ['asset_ref', 'url'])],
        features: [],
        cardinality: 'single',
      };

      const schemaFields: FieldDefinition[] = [
        createField('avatar', 'url'),
      ];

      const result = autoMapFields(binding, schemaFields);

      expect(result.mappings.image).toBe('avatar');
    });

    it('uses partial matching for field names containing candidate', () => {
      const binding: DataBindingDeclaration = {
        requiredFields: [createRequirement('title', ['text'])],
        optionalFields: [],
        features: [],
        cardinality: 'list',
      };

      const schemaFields: FieldDefinition[] = [
        createField('character_name', 'text'), // Contains 'name'
        createField('value', 'text'),
      ];

      const result = autoMapFields(binding, schemaFields);

      expect(result.mappings.title).toBe('character_name');
    });
  });

  describe('unmapped fields', () => {
    it('reports unmapped required fields', () => {
      const binding: DataBindingDeclaration = {
        requiredFields: [
          createRequirement('title', ['text']),
          createRequirement('author', ['text']),
        ],
        optionalFields: [],
        features: [],
        cardinality: 'list',
      };

      const schemaFields: FieldDefinition[] = [
        createField('name', 'text'),
        createField('count', 'number'),
      ];

      const result = autoMapFields(binding, schemaFields);

      // 'title' maps to 'name', but 'author' can't be mapped
      expect(result.mappings.title).toBe('name');
      expect(result.unmappedRequired).toContain('author');
    });

    it('reports unmapped optional fields', () => {
      const binding: DataBindingDeclaration = {
        requiredFields: [],
        optionalFields: [
          createRequirement('image', ['asset_ref']),
          createRequirement('video', ['url']),
        ],
        features: [],
        cardinality: 'list',
      };

      const schemaFields: FieldDefinition[] = [
        createField('name', 'text'),
      ];

      const result = autoMapFields(binding, schemaFields);

      expect(result.unmappedOptional).toContain('image');
      expect(result.unmappedOptional).toContain('video');
    });
  });

  describe('confidence score', () => {
    it('returns 1.0 when all fields are mapped', () => {
      const binding: DataBindingDeclaration = {
        requiredFields: [createRequirement('title', ['text'])],
        optionalFields: [createRequirement('description', ['text'])],
        features: [],
        cardinality: 'list',
      };

      const schemaFields: FieldDefinition[] = [
        createField('name', 'text'),
        createField('body', 'text'),
      ];

      const result = autoMapFields(binding, schemaFields);

      expect(result.confidence).toBe(1);
    });

    it('returns lower confidence when required fields are unmapped', () => {
      const binding: DataBindingDeclaration = {
        requiredFields: [
          createRequirement('title', ['text']),
          createRequirement('author', ['relation']),
        ],
        optionalFields: [],
        features: [],
        cardinality: 'list',
      };

      const schemaFields: FieldDefinition[] = [
        createField('name', 'text'),
      ];

      const result = autoMapFields(binding, schemaFields);

      // Only 1 of 2 required fields mapped = 0.5 * 0.7 = 0.35 + 0.3 (no optional) = 0.65
      expect(result.confidence).toBeLessThan(1);
      expect(result.confidence).toBeGreaterThan(0);
    });

    it('weights required fields more than optional', () => {
      const binding: DataBindingDeclaration = {
        requiredFields: [createRequirement('title', ['text'])],
        optionalFields: [
          createRequirement('image', ['asset_ref']),
          createRequirement('video', ['url']),
        ],
        features: [],
        cardinality: 'list',
      };

      const schemaFields: FieldDefinition[] = [
        createField('name', 'text'),
        // No asset_ref or url fields
      ];

      const result = autoMapFields(binding, schemaFields);

      // Required all mapped (0.7) + 0/2 optional (0) = 0.7
      expect(result.confidence).toBe(0.7);
    });
  });

  describe('no duplicate mappings', () => {
    it('does not map multiple roles to the same field', () => {
      const binding: DataBindingDeclaration = {
        requiredFields: [
          createRequirement('title', ['text'], 'name'),
          createRequirement('subtitle', ['text'], 'name'), // Same default
        ],
        optionalFields: [],
        features: [],
        cardinality: 'list',
      };

      const schemaFields: FieldDefinition[] = [
        createField('name', 'text'),
        createField('description', 'text'),
      ];

      const result = autoMapFields(binding, schemaFields);

      // Each field should only be used once
      expect(result.mappings.title).toBe('name');
      expect(result.mappings.subtitle).toBe('description');
    });
  });
});

// ============================================
// isTypeCompatible Tests
// ============================================

describe('isTypeCompatible', () => {
  it('returns true for exact match', () => {
    expect(isTypeCompatible(['text'], 'text')).toBe(true);
    expect(isTypeCompatible(['number'], 'number')).toBe(true);
  });

  it('returns true when schema type is in required types', () => {
    expect(isTypeCompatible(['text', 'richtext'], 'richtext')).toBe(true);
    expect(isTypeCompatible(['asset_ref', 'url'], 'url')).toBe(true);
  });

  it('returns true for compatible types', () => {
    // richtext can be displayed as text
    expect(isTypeCompatible(['text'], 'richtext')).toBe(true);
    // text can be used as richtext
    expect(isTypeCompatible(['richtext'], 'text')).toBe(true);
    // url can be displayed as text
    expect(isTypeCompatible(['text'], 'url')).toBe(true);
    // date and datetime are compatible
    expect(isTypeCompatible(['date'], 'datetime')).toBe(true);
  });

  it('returns false for incompatible types', () => {
    expect(isTypeCompatible(['text'], 'number')).toBe(false);
    expect(isTypeCompatible(['asset_ref'], 'boolean')).toBe(false);
    expect(isTypeCompatible(['enum'], 'relation')).toBe(false);
  });
});

// ============================================
// getSuggestedMappings Tests
// ============================================

describe('getSuggestedMappings', () => {
  it('returns high confidence for default mapping match', () => {
    const binding: DataBindingDeclaration = {
      requiredFields: [createRequirement('title', ['text'], 'name')],
      optionalFields: [],
      features: [],
      cardinality: 'list',
    };

    const schemaFields: FieldDefinition[] = [
      createField('name', 'text'),
    ];

    const suggestions = getSuggestedMappings(binding, schemaFields);

    expect(suggestions[0]).toMatchObject({
      role: 'title',
      field: 'name',
      confidence: 'high',
      reason: 'Default mapping',
    });
  });

  it('returns high confidence for exact name match', () => {
    const binding: DataBindingDeclaration = {
      requiredFields: [createRequirement('title', ['text'])],
      optionalFields: [],
      features: [],
      cardinality: 'list',
    };

    const schemaFields: FieldDefinition[] = [
      createField('title', 'text'),
    ];

    const suggestions = getSuggestedMappings(binding, schemaFields);

    expect(suggestions[0]).toMatchObject({
      role: 'title',
      field: 'title',
      confidence: 'high',
      reason: 'Exact name match',
    });
  });

  it('returns none confidence for unmapped fields', () => {
    const binding: DataBindingDeclaration = {
      requiredFields: [createRequirement('image', ['asset_ref'])],
      optionalFields: [],
      features: [],
      cardinality: 'list',
    };

    const schemaFields: FieldDefinition[] = [
      createField('name', 'text'),
    ];

    const suggestions = getSuggestedMappings(binding, schemaFields);

    expect(suggestions[0]).toMatchObject({
      role: 'image',
      field: null,
      confidence: 'none',
    });
  });
});

// ============================================
// getCompatibleFields Tests
// ============================================

describe('getCompatibleFields', () => {
  it('returns fields matching required types', () => {
    const requirement = createRequirement('title', ['text']);
    const schemaFields: FieldDefinition[] = [
      createField('name', 'text'),
      createField('count', 'number'),
      createField('description', 'richtext'),
    ];

    const compatible = getCompatibleFields(requirement, schemaFields);

    expect(compatible).toHaveLength(2); // text and richtext
    expect(compatible.map((f) => f.name)).toContain('name');
    expect(compatible.map((f) => f.name)).toContain('description');
  });

  it('returns empty array when no compatible fields', () => {
    const requirement = createRequirement('image', ['asset_ref']);
    const schemaFields: FieldDefinition[] = [
      createField('name', 'text'),
      createField('count', 'number'),
    ];

    const compatible = getCompatibleFields(requirement, schemaFields);

    expect(compatible).toHaveLength(0);
  });
});

// ============================================
// validateMapping Tests
// ============================================

describe('validateMapping', () => {
  const binding: DataBindingDeclaration = {
    requiredFields: [createRequirement('title', ['text'])],
    optionalFields: [createRequirement('image', ['asset_ref', 'url'])],
    features: [],
    cardinality: 'list',
  };

  const schemaFields: FieldDefinition[] = [
    createField('name', 'text'),
    createField('photo', 'asset_ref'),
    createField('count', 'number'),
  ];

  it('returns valid for compatible mapping', () => {
    const result = validateMapping('title', 'name', binding, schemaFields);
    expect(result.valid).toBe(true);
    expect(result.error).toBeUndefined();
  });

  it('returns invalid for unknown role', () => {
    const result = validateMapping('unknown', 'name', binding, schemaFields);
    expect(result.valid).toBe(false);
    expect(result.error).toContain('Unknown widget role');
  });

  it('returns invalid for missing schema field', () => {
    const result = validateMapping('title', 'nonexistent', binding, schemaFields);
    expect(result.valid).toBe(false);
    expect(result.error).toContain('not found');
  });

  it('returns invalid for type mismatch', () => {
    const result = validateMapping('title', 'count', binding, schemaFields);
    expect(result.valid).toBe(false);
    expect(result.error).toContain('Type mismatch');
  });
});
