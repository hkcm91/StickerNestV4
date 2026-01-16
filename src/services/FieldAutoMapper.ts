/**
 * Field Auto-Mapper Service
 *
 * Automatically maps widget field roles to schema fields based on:
 * 1. defaultMapping hints from widget manifest
 * 2. Exact name matching
 * 3. Fuzzy matching using common field name patterns
 */

import type { FieldDefinition, FieldType } from '../types/schema';
import type {
  DataBindingDeclaration,
  FieldRequirement,
  AutoMappingResult,
  FUZZY_FIELD_MAPPINGS,
} from '../types/view-widget';
import { FUZZY_FIELD_MAPPINGS as FUZZY_MAPPINGS } from '../types/view-widget';

// ============================================
// Main Auto-Mapping Function
// ============================================

/**
 * Automatically map widget roles to schema fields
 *
 * @param widgetBinding - Widget's data binding declaration
 * @param schemaFields - Available fields from the schema
 * @returns Mapping result with mappings, unmapped fields, and confidence
 */
export function autoMapFields(
  widgetBinding: DataBindingDeclaration,
  schemaFields: FieldDefinition[]
): AutoMappingResult {
  const mappings: Record<string, string> = {};
  const unmappedRequired: string[] = [];
  const unmappedOptional: string[] = [];
  const usedFields = new Set<string>();

  const allRequirements = [
    ...widgetBinding.requiredFields.map((r) => ({ ...r, isRequired: true })),
    ...widgetBinding.optionalFields.map((r) => ({ ...r, isRequired: false })),
  ];

  for (const req of allRequirements) {
    const mappedField = findBestMatch(req, schemaFields, usedFields);

    if (mappedField) {
      mappings[req.role] = mappedField.name;
      usedFields.add(mappedField.name);
    } else {
      if (req.isRequired) {
        unmappedRequired.push(req.role);
      } else {
        unmappedOptional.push(req.role);
      }
    }
  }

  // Calculate confidence score
  const totalRequired = widgetBinding.requiredFields.length;
  const totalOptional = widgetBinding.optionalFields.length;
  const mappedRequired = totalRequired - unmappedRequired.length;
  const mappedOptional = totalOptional - unmappedOptional.length;

  // Required fields have more weight (70/30 split)
  const requiredScore = totalRequired > 0 ? mappedRequired / totalRequired : 1;
  const optionalScore = totalOptional > 0 ? mappedOptional / totalOptional : 1;
  const confidence = requiredScore * 0.7 + optionalScore * 0.3;

  return {
    mappings,
    unmappedRequired,
    unmappedOptional,
    confidence,
  };
}

// ============================================
// Matching Functions
// ============================================

/**
 * Find the best matching schema field for a widget role
 */
function findBestMatch(
  requirement: FieldRequirement & { isRequired: boolean },
  schemaFields: FieldDefinition[],
  usedFields: Set<string>
): FieldDefinition | null {
  const availableFields = schemaFields.filter((f) => !usedFields.has(f.name));

  // 1. Check defaultMapping first
  if (requirement.defaultMapping) {
    const defaultMatch = availableFields.find(
      (f) =>
        f.name === requirement.defaultMapping &&
        isTypeCompatible(requirement.types, f.type)
    );
    if (defaultMatch) {
      return defaultMatch;
    }
  }

  // 2. Try exact name match
  const exactMatch = availableFields.find(
    (f) =>
      f.name === requirement.role && isTypeCompatible(requirement.types, f.type)
  );
  if (exactMatch) {
    return exactMatch;
  }

  // 3. Try fuzzy match
  const fuzzyMatch = findFuzzyMatch(
    requirement.role,
    availableFields,
    requirement.types
  );
  if (fuzzyMatch) {
    return fuzzyMatch;
  }

  // 4. Try any type-compatible field (last resort for required fields)
  if (requirement.isRequired) {
    const typeMatch = availableFields.find((f) =>
      isTypeCompatible(requirement.types, f.type)
    );
    if (typeMatch) {
      return typeMatch;
    }
  }

  return null;
}

/**
 * Find a field using fuzzy name matching
 */
function findFuzzyMatch(
  role: string,
  fields: FieldDefinition[],
  types: FieldType[]
): FieldDefinition | null {
  const candidates = FUZZY_MAPPINGS[role] ?? [];

  // First pass: exact candidate match
  for (const candidate of candidates) {
    const match = fields.find(
      (f) => f.name.toLowerCase() === candidate.toLowerCase() && isTypeCompatible(types, f.type)
    );
    if (match) return match;
  }

  // Second pass: partial/contains match
  for (const candidate of candidates) {
    const match = fields.find(
      (f) =>
        f.name.toLowerCase().includes(candidate.toLowerCase()) &&
        isTypeCompatible(types, f.type)
    );
    if (match) return match;
  }

  // Third pass: check if field name contains the role
  const roleMatch = fields.find(
    (f) =>
      f.name.toLowerCase().includes(role.toLowerCase()) &&
      isTypeCompatible(types, f.type)
  );
  if (roleMatch) return roleMatch;

  return null;
}

/**
 * Check if a schema field type is compatible with required types
 */
export function isTypeCompatible(
  requiredTypes: FieldType[],
  schemaType: FieldType
): boolean {
  // Direct match
  if (requiredTypes.includes(schemaType)) {
    return true;
  }

  // Type compatibility rules: for each required type, which schema types are compatible
  const compatibilityMap: Record<FieldType, FieldType[]> = {
    text: ['richtext', 'url', 'email'], // richtext, url, email can display as text
    richtext: ['text'], // text can be used as richtext
    url: ['text'], // text can be used as URL (might not be valid but compatible)
    email: ['text'], // text can be used as email (might not be valid but compatible)
    asset_ref: ['url'], // URL can be used as asset ref
    number: [],
    boolean: [],
    date: ['datetime'],
    datetime: ['date'],
    enum: ['text'],
    enum_multi: [],
    relation: [],
    json: [],
  };

  // Check if schemaType can be used for any required type
  for (const requiredType of requiredTypes) {
    const compatibleTypes = compatibilityMap[requiredType] ?? [];
    if (compatibleTypes.includes(schemaType)) {
      return true;
    }
  }

  return false;
}

// ============================================
// Utility Functions
// ============================================

/**
 * Get suggested mappings with confidence levels
 */
export function getSuggestedMappings(
  widgetBinding: DataBindingDeclaration,
  schemaFields: FieldDefinition[]
): Array<{
  role: string;
  field: string | null;
  confidence: 'high' | 'medium' | 'low' | 'none';
  reason: string;
}> {
  const result = autoMapFields(widgetBinding, schemaFields);
  const suggestions: Array<{
    role: string;
    field: string | null;
    confidence: 'high' | 'medium' | 'low' | 'none';
    reason: string;
  }> = [];

  const allRequirements = [
    ...widgetBinding.requiredFields,
    ...widgetBinding.optionalFields,
  ];

  for (const req of allRequirements) {
    const mappedField = result.mappings[req.role];

    if (mappedField) {
      const schemaField = schemaFields.find((f) => f.name === mappedField);

      // Determine confidence based on match type
      let confidence: 'high' | 'medium' | 'low' = 'low';
      let reason = 'Type compatible';

      if (req.defaultMapping === mappedField) {
        confidence = 'high';
        reason = 'Default mapping';
      } else if (req.role === mappedField) {
        confidence = 'high';
        reason = 'Exact name match';
      } else if (FUZZY_MAPPINGS[req.role]?.includes(mappedField)) {
        confidence = 'medium';
        reason = 'Fuzzy name match';
      }

      suggestions.push({
        role: req.role,
        field: mappedField,
        confidence,
        reason,
      });
    } else {
      suggestions.push({
        role: req.role,
        field: null,
        confidence: 'none',
        reason: 'No compatible field found',
      });
    }
  }

  return suggestions;
}

/**
 * Get compatible fields for a specific widget role
 */
export function getCompatibleFields(
  requirement: FieldRequirement,
  schemaFields: FieldDefinition[]
): FieldDefinition[] {
  return schemaFields.filter((f) => isTypeCompatible(requirement.types, f.type));
}

/**
 * Validate a manual mapping
 */
export function validateMapping(
  role: string,
  fieldName: string,
  widgetBinding: DataBindingDeclaration,
  schemaFields: FieldDefinition[]
): { valid: boolean; error?: string } {
  // Find the requirement
  const requirement = [
    ...widgetBinding.requiredFields,
    ...widgetBinding.optionalFields,
  ].find((r) => r.role === role);

  if (!requirement) {
    return { valid: false, error: `Unknown widget role: ${role}` };
  }

  // Find the schema field
  const schemaField = schemaFields.find((f) => f.name === fieldName);

  if (!schemaField) {
    return { valid: false, error: `Schema field not found: ${fieldName}` };
  }

  // Check type compatibility
  if (!isTypeCompatible(requirement.types, schemaField.type)) {
    return {
      valid: false,
      error: `Type mismatch: ${schemaField.type} is not compatible with ${requirement.types.join(', ')}`,
    };
  }

  return { valid: true };
}
