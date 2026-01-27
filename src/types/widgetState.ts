/**
 * StickerNest Widget State Schema System
 *
 * This module defines the typed state schema system for widget persistence.
 * It provides type-safe state definitions, validation, and migration capabilities
 * to ensure consistent widget state management across the platform.
 *
 * Key Principles:
 * - Widgets display data, they do not store data
 * - State is for UI preferences only (scroll position, collapsed sections, etc.)
 * - All state fields require explicit defaults for safe initialization
 * - Migrations are declarative for safety and auditability
 *
 * VERSION: 1.0.0
 */

// ============================================================================
// STATE FIELD TYPES
// ============================================================================

/**
 * Primitive state field types.
 * These map directly to JavaScript primitives.
 */
export type PrimitiveFieldType = 'string' | 'number' | 'boolean' | 'null';

/**
 * Complex state field types.
 * These represent structured data types.
 */
export type ComplexFieldType = 'array' | 'object' | 'json' | 'enum';

/**
 * Special state field types.
 * These have specific semantic meaning and validation rules.
 */
export type SpecialFieldType = 'color' | 'date' | 'datetime' | 'url' | 'asset_ref';

/**
 * Union of all valid state field types.
 * Use this when declaring state field definitions.
 */
export type StateFieldType = PrimitiveFieldType | ComplexFieldType | SpecialFieldType;

/**
 * Mapping of state field types to their TypeScript equivalents.
 * Used for type inference in generic operations.
 */
export interface StateFieldTypeMap {
  // Primitives
  string: string;
  number: number;
  boolean: boolean;
  null: null;
  // Complex
  array: unknown[];
  object: Record<string, unknown>;
  json: unknown;
  enum: string | number;
  // Special
  color: string;
  date: string;
  datetime: string;
  url: string;
  asset_ref: string;
}

// ============================================================================
// PERSISTENCE LEVELS
// ============================================================================

/**
 * Persistence levels determine where and how long state is stored.
 *
 * - ephemeral: Not persisted (runtime only, lost on reload)
 * - session: Persisted for browser session only (cleared on browser close)
 * - canvas: Persisted with canvas save (default, all users see same state)
 * - user: Persisted to user profile (follows user across canvases)
 * - global: Persisted globally (shared across all users, e.g., leaderboards)
 */
export type PersistenceLevel = 'ephemeral' | 'session' | 'canvas' | 'user' | 'global';

/**
 * Default persistence level for state fields.
 */
export const DEFAULT_PERSISTENCE_LEVEL: PersistenceLevel = 'canvas';

/**
 * Describes the storage characteristics of each persistence level.
 */
export interface PersistenceLevelDescriptor {
  /** Unique identifier for the level */
  level: PersistenceLevel;
  /** Human-readable description */
  description: string;
  /** Whether data survives page reload */
  survivesReload: boolean;
  /** Whether data survives browser close */
  survivesBrowserClose: boolean;
  /** Whether data is shared across users */
  sharedAcrossUsers: boolean;
  /** Whether data follows user across canvases */
  followsUser: boolean;
}

/**
 * Metadata about each persistence level.
 * Useful for documentation and debugging.
 */
export const PERSISTENCE_LEVELS: Record<PersistenceLevel, PersistenceLevelDescriptor> = {
  ephemeral: {
    level: 'ephemeral',
    description: 'Not persisted (runtime only, lost on reload)',
    survivesReload: false,
    survivesBrowserClose: false,
    sharedAcrossUsers: false,
    followsUser: false,
  },
  session: {
    level: 'session',
    description: 'Persisted for browser session only',
    survivesReload: true,
    survivesBrowserClose: false,
    sharedAcrossUsers: false,
    followsUser: false,
  },
  canvas: {
    level: 'canvas',
    description: 'Persisted with canvas save (default)',
    survivesReload: true,
    survivesBrowserClose: true,
    sharedAcrossUsers: true,
    followsUser: false,
  },
  user: {
    level: 'user',
    description: 'Persisted to user profile (follows user across canvases)',
    survivesReload: true,
    survivesBrowserClose: true,
    sharedAcrossUsers: false,
    followsUser: true,
  },
  global: {
    level: 'global',
    description: 'Persisted globally (shared across all users)',
    survivesReload: true,
    survivesBrowserClose: true,
    sharedAcrossUsers: true,
    followsUser: false,
  },
};

// ============================================================================
// STATE FIELD VALIDATION
// ============================================================================

/**
 * Base validation constraints applicable to all field types.
 */
export interface BaseValidation {
  /** Custom validation function name (must be registered in converter registry) */
  customValidator?: string;
  /** Error message when validation fails */
  errorMessage?: string;
}

/**
 * Validation constraints for string fields.
 */
export interface StringValidation extends BaseValidation {
  /** Minimum string length */
  minLength?: number;
  /** Maximum string length */
  maxLength?: number;
  /** Regex pattern the string must match */
  pattern?: string;
  /** Pattern description for error messages */
  patternDescription?: string;
}

/**
 * Validation constraints for number fields.
 */
export interface NumberValidation extends BaseValidation {
  /** Minimum value (inclusive) */
  min?: number;
  /** Maximum value (inclusive) */
  max?: number;
  /** Whether the number must be an integer */
  integer?: boolean;
  /** Step value for increments (e.g., 0.1 for one decimal place) */
  step?: number;
}

/**
 * Validation constraints for array fields.
 */
export interface ArrayValidation extends BaseValidation {
  /** Minimum number of items */
  minItems?: number;
  /** Maximum number of items */
  maxItems?: number;
  /** Whether all items must be unique */
  uniqueItems?: boolean;
  /** Type of items in the array */
  itemType?: StateFieldType;
  /** Nested validation for array items */
  itemValidation?: StateFieldValidation;
}

/**
 * Validation constraints for object fields.
 */
export interface ObjectValidation extends BaseValidation {
  /** Required property names */
  requiredProperties?: string[];
  /** Property definitions with their validations */
  properties?: Record<string, {
    type: StateFieldType;
    validation?: StateFieldValidation;
  }>;
  /** Whether additional properties are allowed */
  additionalProperties?: boolean;
}

/**
 * Validation constraints for enum fields.
 */
export interface EnumValidation extends BaseValidation {
  /** Allowed values for the enum */
  values: (string | number)[];
  /** Human-readable labels for each value */
  labels?: Record<string | number, string>;
}

/**
 * Validation constraints for color fields.
 * Colors must be valid CSS color strings.
 */
export interface ColorValidation extends BaseValidation {
  /** Allowed color formats */
  formats?: ('hex' | 'rgb' | 'rgba' | 'hsl' | 'hsla' | 'named')[];
  /** Whether alpha channel is allowed */
  allowAlpha?: boolean;
}

/**
 * Validation constraints for date/datetime fields.
 */
export interface DateValidation extends BaseValidation {
  /** Minimum date (ISO 8601 string) */
  minDate?: string;
  /** Maximum date (ISO 8601 string) */
  maxDate?: string;
  /** Expected format (for display purposes) */
  format?: string;
}

/**
 * Validation constraints for URL fields.
 */
export interface UrlValidation extends BaseValidation {
  /** Allowed URL protocols */
  protocols?: string[];
  /** Whether relative URLs are allowed */
  allowRelative?: boolean;
  /** Required URL patterns (regex) */
  hostPattern?: string;
}

/**
 * Validation constraints for asset reference fields.
 */
export interface AssetRefValidation extends BaseValidation {
  /** Allowed asset types */
  assetTypes?: ('image' | 'audio' | 'video' | 'document' | 'model' | 'other')[];
  /** Maximum file size in bytes */
  maxSize?: number;
  /** Allowed MIME types */
  mimeTypes?: string[];
}

/**
 * Union type for all field-specific validations.
 */
export type StateFieldValidation =
  | StringValidation
  | NumberValidation
  | ArrayValidation
  | ObjectValidation
  | EnumValidation
  | ColorValidation
  | DateValidation
  | UrlValidation
  | AssetRefValidation;

// ============================================================================
// STATE FIELD DEFINITION
// ============================================================================

/**
 * Defines a single state field within a widget's state schema.
 * Every field MUST have a default value for safe initialization.
 */
export interface StateFieldDefinition<T extends StateFieldType = StateFieldType> {
  /**
   * The field name (key in the state object).
   * Must be a valid JavaScript identifier (alphanumeric, underscore, no leading digit).
   */
  name: string;

  /**
   * The data type of this field.
   * Determines validation rules and storage serialization.
   */
  type: T;

  /**
   * The default value for this field.
   * REQUIRED - widgets must always have valid initial state.
   * The type should match the field type.
   */
  default: StateFieldTypeMap[T];

  /**
   * The persistence level for this field.
   * Determines where and how long the value is stored.
   * @default 'canvas'
   */
  persistence: PersistenceLevel;

  /**
   * Human-readable description of this field.
   * Used for documentation and developer tools.
   */
  description?: string;

  /**
   * Optional validation constraints for this field.
   * If validation fails, the default value is used.
   */
  validation?: StateFieldValidation;

  /**
   * Whether this field is deprecated.
   * Deprecated fields should be migrated away in future versions.
   */
  deprecated?: boolean;

  /**
   * Deprecation message explaining what to use instead.
   */
  deprecationMessage?: string;

  /**
   * Whether this field should be excluded from state exports.
   * Use for sensitive or temporary UI state.
   */
  excludeFromExport?: boolean;

  /**
   * Whether changes to this field should trigger state change events.
   * @default true
   */
  emitChangeEvents?: boolean;
}

// ============================================================================
// STATE MIGRATION TYPES
// ============================================================================

/**
 * Types of state transformations available in migrations.
 */
export type StateTransformType = 'rename' | 'delete' | 'add' | 'convert' | 'merge';

/**
 * Base interface for all state transforms.
 */
export interface BaseStateTransform {
  /** The type of transformation to apply */
  type: StateTransformType;
}

/**
 * Rename a field from one name to another.
 * Preserves the value during the rename.
 */
export interface RenameTransform extends BaseStateTransform {
  type: 'rename';
  /** Original field name */
  from: string;
  /** New field name */
  to: string;
}

/**
 * Delete a field from the state.
 * The field will be removed during migration.
 */
export interface DeleteTransform extends BaseStateTransform {
  type: 'delete';
  /** Field name to delete */
  field: string;
}

/**
 * Add a new field to the state.
 * The default value will be used.
 */
export interface AddTransform extends BaseStateTransform {
  type: 'add';
  /** Field name to add */
  field: string;
  /** Default value for the new field */
  default: unknown;
  /** Optional type for validation */
  fieldType?: StateFieldType;
}

/**
 * Convert a field's value using a named converter function.
 * The converter must be registered in the converter registry.
 */
export interface ConvertTransform extends BaseStateTransform {
  type: 'convert';
  /** Field name to convert */
  field: string;
  /** Name of the registered converter function */
  converter: string;
  /** Optional fallback value if conversion fails */
  fallback?: unknown;
}

/**
 * Merge multiple fields into a single field.
 * Uses a named merger function to combine values.
 */
export interface MergeTransform extends BaseStateTransform {
  type: 'merge';
  /** Source field names to merge */
  from: string[];
  /** Target field name for the merged value */
  to: string;
  /** Name of the registered merger function */
  merger: string;
  /** Whether to delete source fields after merge */
  deleteSource?: boolean;
  /** Fallback value if merge fails */
  fallback?: unknown;
}

/**
 * Union type of all state transforms.
 */
export type StateTransform =
  | RenameTransform
  | DeleteTransform
  | AddTransform
  | ConvertTransform
  | MergeTransform;

/**
 * Defines a migration from one schema version to another.
 * Migrations are applied sequentially when loading older state.
 */
export interface StateMigration {
  /** Source version number */
  fromVersion: number;
  /** Target version number */
  toVersion: number;
  /** Description of what this migration does */
  description?: string;
  /** Ordered list of transforms to apply */
  transforms: StateTransform[];
}

// ============================================================================
// WIDGET STATE SCHEMA
// ============================================================================

/**
 * The complete state schema for a widget.
 * This defines all state fields, their types, defaults, and persistence levels.
 */
export interface WidgetStateSchema {
  /**
   * Schema version number.
   * Increment this when making breaking changes to the schema.
   * Used to trigger migrations for existing state.
   */
  version: number;

  /**
   * Array of state field definitions.
   * Order matters for display in developer tools.
   */
  fields: StateFieldDefinition[];

  /**
   * Optional migrations for upgrading state from older versions.
   * Should be ordered by fromVersion ascending.
   */
  migrations?: StateMigration[];

  /**
   * Optional schema-level metadata.
   */
  metadata?: {
    /** Human-readable schema name */
    name?: string;
    /** Schema description */
    description?: string;
    /** Widget ID this schema belongs to */
    widgetId?: string;
    /** Last modified timestamp */
    lastModified?: string;
  };
}

// ============================================================================
// CONVERTER REGISTRY TYPES
// ============================================================================

/**
 * Function signature for state value converters.
 * Converters transform a single field value during migration.
 *
 * @param value - The current field value
 * @param fieldName - The name of the field being converted
 * @param state - The full state object (for context)
 * @returns The converted value
 */
export type StateConverterFn = (
  value: unknown,
  fieldName: string,
  state: Record<string, unknown>
) => unknown;

/**
 * Function signature for state value mergers.
 * Mergers combine multiple field values into one during migration.
 *
 * @param values - Array of values from the source fields
 * @param fieldNames - Array of source field names
 * @param state - The full state object (for context)
 * @returns The merged value
 */
export type StateMergerFn = (
  values: unknown[],
  fieldNames: string[],
  state: Record<string, unknown>
) => unknown;

/**
 * Function signature for custom validators.
 * Validators check if a value is valid for a field.
 *
 * @param value - The value to validate
 * @param fieldName - The name of the field being validated
 * @param state - The full state object (for context)
 * @returns True if valid, string error message if invalid
 */
export type StateValidatorFn = (
  value: unknown,
  fieldName: string,
  state: Record<string, unknown>
) => true | string;

/**
 * Registry of named converter functions.
 * Converters must be registered before migrations can use them.
 */
export interface ConverterRegistry {
  converters: Map<string, StateConverterFn>;
  mergers: Map<string, StateMergerFn>;
  validators: Map<string, StateValidatorFn>;
}

/**
 * Global converter registry instance.
 * Widgets and the platform can register converters here.
 */
export const converterRegistry: ConverterRegistry = {
  converters: new Map<string, StateConverterFn>(),
  mergers: new Map<string, StateMergerFn>(),
  validators: new Map<string, StateValidatorFn>(),
};

/**
 * Register a converter function.
 *
 * @param name - Unique name for the converter
 * @param fn - The converter function
 */
export function registerConverter(name: string, fn: StateConverterFn): void {
  converterRegistry.converters.set(name, fn);
}

/**
 * Register a merger function.
 *
 * @param name - Unique name for the merger
 * @param fn - The merger function
 */
export function registerMerger(name: string, fn: StateMergerFn): void {
  converterRegistry.mergers.set(name, fn);
}

/**
 * Register a validator function.
 *
 * @param name - Unique name for the validator
 * @param fn - The validator function
 */
export function registerValidator(name: string, fn: StateValidatorFn): void {
  converterRegistry.validators.set(name, fn);
}

// ============================================================================
// VALIDATION RESULT TYPES
// ============================================================================

/**
 * Result of validating a single field.
 */
export interface FieldValidationResult {
  /** Field name that was validated */
  field: string;
  /** Whether the field value is valid */
  valid: boolean;
  /** Error message if validation failed */
  error?: string;
  /** The validated/corrected value (may be default if invalid) */
  value: unknown;
  /** Whether the default value was used */
  usedDefault: boolean;
}

/**
 * Result of validating an entire state object against a schema.
 */
export interface StateValidationResult {
  /** Whether the entire state is valid */
  valid: boolean;
  /** Array of field-level validation results */
  fields: FieldValidationResult[];
  /** Array of error messages (convenience accessor) */
  errors: string[];
  /** Array of warning messages */
  warnings: string[];
  /** The validated state object (with defaults applied where needed) */
  validatedState: Record<string, unknown>;
  /** Schema version used for validation */
  schemaVersion: number;
}

// ============================================================================
// MIGRATION RESULT TYPES
// ============================================================================

/**
 * Result of applying a single transform.
 */
export interface TransformResult {
  /** The transform that was applied */
  transform: StateTransform;
  /** Whether the transform succeeded */
  success: boolean;
  /** Error message if transform failed */
  error?: string;
  /** State after this transform (for debugging) */
  stateAfter?: Record<string, unknown>;
}

/**
 * Result of applying a migration.
 */
export interface MigrationResult {
  /** Source version */
  fromVersion: number;
  /** Target version */
  toVersion: number;
  /** Whether the migration succeeded */
  success: boolean;
  /** Results of individual transforms */
  transforms: TransformResult[];
  /** Error message if migration failed */
  error?: string;
}

/**
 * Result of migrating state through multiple versions.
 */
export interface StateMigrationResult {
  /** Original state version (or 0 if unknown) */
  originalVersion: number;
  /** Final state version */
  finalVersion: number;
  /** Whether all migrations succeeded */
  success: boolean;
  /** Results of each migration applied */
  migrations: MigrationResult[];
  /** The final migrated state */
  migratedState: Record<string, unknown>;
  /** Overall error message if migration failed */
  error?: string;
}

// ============================================================================
// BUILT-IN CONVERTERS
// ============================================================================

// Register commonly used converters

/**
 * Convert a value to string.
 */
registerConverter('toString', (value) => String(value ?? ''));

/**
 * Convert a value to number.
 */
registerConverter('toNumber', (value) => {
  const num = Number(value);
  return isNaN(num) ? 0 : num;
});

/**
 * Convert a value to boolean.
 */
registerConverter('toBoolean', (value) => Boolean(value));

/**
 * Convert a value to array (wraps non-arrays).
 */
registerConverter('toArray', (value) => {
  if (Array.isArray(value)) return value;
  if (value === null || value === undefined) return [];
  return [value];
});

/**
 * Convert a hex color to rgba format.
 */
registerConverter('hexToRgba', (value) => {
  if (typeof value !== 'string') return 'rgba(0, 0, 0, 1)';
  const hex = value.replace('#', '');
  if (hex.length === 6) {
    const r = parseInt(hex.substring(0, 2), 16);
    const g = parseInt(hex.substring(2, 4), 16);
    const b = parseInt(hex.substring(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, 1)`;
  }
  return value;
});

/**
 * Parse a JSON string to object.
 */
registerConverter('parseJson', (value) => {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
});

/**
 * Stringify a value to JSON.
 */
registerConverter('stringifyJson', (value) => {
  try {
    return JSON.stringify(value);
  } catch {
    return '{}';
  }
});

// Register commonly used mergers

/**
 * Concatenate string values with a separator.
 */
registerMerger('concatenate', (values) => {
  return values.filter((v) => v != null).map(String).join(' ');
});

/**
 * Sum numeric values.
 */
registerMerger('sum', (values) => {
  return values.reduce((acc: number, v) => acc + (Number(v) || 0), 0);
});

/**
 * Merge objects (shallow).
 */
registerMerger('mergeObjects', (values) => {
  return values.reduce((acc: Record<string, unknown>, v) => {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      return { ...acc, ...v as Record<string, unknown> };
    }
    return acc;
  }, {});
});

/**
 * Merge arrays (concatenate).
 */
registerMerger('mergeArrays', (values) => {
  return values.reduce((acc: unknown[], v) => {
    if (Array.isArray(v)) {
      return [...acc, ...v];
    }
    return acc;
  }, []);
});

// ============================================================================
// VALIDATION FUNCTIONS
// ============================================================================

/**
 * Validate a single value against a field type.
 *
 * @param value - The value to validate
 * @param type - The expected field type
 * @returns True if valid, error message string if invalid
 */
function validateFieldType(value: unknown, type: StateFieldType): true | string {
  switch (type) {
    case 'string':
      return typeof value === 'string' ? true : 'Expected string';
    case 'number':
      return typeof value === 'number' && !isNaN(value) ? true : 'Expected number';
    case 'boolean':
      return typeof value === 'boolean' ? true : 'Expected boolean';
    case 'null':
      return value === null ? true : 'Expected null';
    case 'array':
      return Array.isArray(value) ? true : 'Expected array';
    case 'object':
      return value !== null && typeof value === 'object' && !Array.isArray(value)
        ? true
        : 'Expected object';
    case 'json':
      return true; // JSON can be any valid JSON value
    case 'enum':
      return typeof value === 'string' || typeof value === 'number'
        ? true
        : 'Expected string or number for enum';
    case 'color':
      if (typeof value !== 'string') return 'Expected color string';
      // Basic color validation (hex, rgb, rgba, hsl, hsla, or named)
      const colorPattern = /^(#[0-9a-fA-F]{3,8}|rgb\(|rgba\(|hsl\(|hsla\(|[a-zA-Z]+).*$/;
      return colorPattern.test(value) ? true : 'Invalid color format';
    case 'date':
      if (typeof value !== 'string') return 'Expected date string';
      const datePattern = /^\d{4}-\d{2}-\d{2}$/;
      return datePattern.test(value) ? true : 'Expected date in YYYY-MM-DD format';
    case 'datetime':
      if (typeof value !== 'string') return 'Expected datetime string';
      const datetimePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:\d{2})?$/;
      return datetimePattern.test(value) ? true : 'Expected ISO 8601 datetime';
    case 'url':
      if (typeof value !== 'string') return 'Expected URL string';
      try {
        new URL(value);
        return true;
      } catch {
        return 'Invalid URL format';
      }
    case 'asset_ref':
      return typeof value === 'string' ? true : 'Expected asset reference string';
    default:
      return `Unknown field type: ${type}`;
  }
}

/**
 * Validate a value against field validation constraints.
 *
 * @param value - The value to validate
 * @param type - The field type
 * @param validation - The validation constraints
 * @param fieldName - The field name (for context)
 * @param state - The full state object (for custom validators)
 * @returns True if valid, error message string if invalid
 */
function validateFieldConstraints(
  value: unknown,
  type: StateFieldType,
  validation: StateFieldValidation | undefined,
  fieldName: string,
  state: Record<string, unknown>
): true | string {
  if (!validation) return true;

  // Check custom validator first
  if (validation.customValidator) {
    const validator = converterRegistry.validators.get(validation.customValidator);
    if (validator) {
      const result = validator(value, fieldName, state);
      if (result !== true) return result;
    }
  }

  // Type-specific validation
  switch (type) {
    case 'string':
    case 'color':
    case 'url':
    case 'asset_ref': {
      const strVal = validation as StringValidation;
      const str = value as string;
      if (strVal.minLength !== undefined && str.length < strVal.minLength) {
        return `Minimum length is ${strVal.minLength}`;
      }
      if (strVal.maxLength !== undefined && str.length > strVal.maxLength) {
        return `Maximum length is ${strVal.maxLength}`;
      }
      if (strVal.pattern !== undefined && !new RegExp(strVal.pattern).test(str)) {
        return strVal.patternDescription || `Must match pattern: ${strVal.pattern}`;
      }
      break;
    }
    case 'number': {
      const numVal = validation as NumberValidation;
      const num = value as number;
      if (numVal.min !== undefined && num < numVal.min) {
        return `Minimum value is ${numVal.min}`;
      }
      if (numVal.max !== undefined && num > numVal.max) {
        return `Maximum value is ${numVal.max}`;
      }
      if (numVal.integer && !Number.isInteger(num)) {
        return 'Must be an integer';
      }
      if (numVal.step !== undefined && (num % numVal.step) !== 0) {
        return `Must be a multiple of ${numVal.step}`;
      }
      break;
    }
    case 'array': {
      const arrVal = validation as ArrayValidation;
      const arr = value as unknown[];
      if (arrVal.minItems !== undefined && arr.length < arrVal.minItems) {
        return `Minimum items is ${arrVal.minItems}`;
      }
      if (arrVal.maxItems !== undefined && arr.length > arrVal.maxItems) {
        return `Maximum items is ${arrVal.maxItems}`;
      }
      if (arrVal.uniqueItems) {
        const unique = new Set(arr.map((item) => JSON.stringify(item)));
        if (unique.size !== arr.length) {
          return 'All items must be unique';
        }
      }
      // Validate item types if specified
      if (arrVal.itemType) {
        for (let i = 0; i < arr.length; i++) {
          const itemResult = validateFieldType(arr[i], arrVal.itemType);
          if (itemResult !== true) {
            return `Item at index ${i}: ${itemResult}`;
          }
        }
      }
      break;
    }
    case 'object': {
      const objVal = validation as ObjectValidation;
      const obj = value as Record<string, unknown>;
      if (objVal.requiredProperties) {
        for (const prop of objVal.requiredProperties) {
          if (!(prop in obj)) {
            return `Missing required property: ${prop}`;
          }
        }
      }
      if (objVal.additionalProperties === false && objVal.properties) {
        const allowed = new Set(Object.keys(objVal.properties));
        for (const key of Object.keys(obj)) {
          if (!allowed.has(key)) {
            return `Unexpected property: ${key}`;
          }
        }
      }
      break;
    }
    case 'enum': {
      const enumVal = validation as EnumValidation;
      if (!enumVal.values.includes(value as string | number)) {
        return `Must be one of: ${enumVal.values.join(', ')}`;
      }
      break;
    }
    case 'date':
    case 'datetime': {
      const dateVal = validation as DateValidation;
      const dateStr = value as string;
      const date = new Date(dateStr);
      if (dateVal.minDate && date < new Date(dateVal.minDate)) {
        return `Date must be after ${dateVal.minDate}`;
      }
      if (dateVal.maxDate && date > new Date(dateVal.maxDate)) {
        return `Date must be before ${dateVal.maxDate}`;
      }
      break;
    }
  }

  return true;
}

/**
 * Validate a single field value against its definition.
 *
 * @param value - The value to validate
 * @param fieldDef - The field definition
 * @param state - The full state object
 * @returns Field validation result
 */
function validateField(
  value: unknown,
  fieldDef: StateFieldDefinition,
  state: Record<string, unknown>
): FieldValidationResult {
  const { name, type, default: defaultValue, validation } = fieldDef;

  // Check if value is undefined or null (use default)
  if (value === undefined) {
    return {
      field: name,
      valid: true,
      value: defaultValue,
      usedDefault: true,
    };
  }

  // Validate type
  const typeResult = validateFieldType(value, type);
  if (typeResult !== true) {
    return {
      field: name,
      valid: false,
      error: typeResult,
      value: defaultValue,
      usedDefault: true,
    };
  }

  // Validate constraints
  const constraintResult = validateFieldConstraints(value, type, validation, name, state);
  if (constraintResult !== true) {
    return {
      field: name,
      valid: false,
      error: constraintResult,
      value: defaultValue,
      usedDefault: true,
    };
  }

  return {
    field: name,
    valid: true,
    value,
    usedDefault: false,
  };
}

/**
 * Validate an entire state object against a widget state schema.
 * Returns a result with the validated state (defaults applied where needed).
 *
 * @param state - The state object to validate (can be unknown/partial)
 * @param schema - The widget state schema to validate against
 * @returns Validation result with corrected state
 *
 * @example
 * ```typescript
 * const schema: WidgetStateSchema = {
 *   version: 1,
 *   fields: [
 *     { name: 'count', type: 'number', default: 0, persistence: 'canvas' },
 *     { name: 'label', type: 'string', default: 'Item', persistence: 'canvas' },
 *   ],
 * };
 *
 * const result = validateStateAgainstSchema({ count: 'invalid' }, schema);
 * // result.valid = false
 * // result.validatedState = { count: 0, label: 'Item' }
 * // result.errors = ['count: Expected number']
 * ```
 */
export function validateStateAgainstSchema(
  state: unknown,
  schema: WidgetStateSchema
): StateValidationResult {
  const stateObj: Record<string, unknown> =
    state && typeof state === 'object' && !Array.isArray(state)
      ? (state as Record<string, unknown>)
      : {};

  const fieldResults: FieldValidationResult[] = [];
  const validatedState: Record<string, unknown> = {};
  const errors: string[] = [];
  const warnings: string[] = [];

  // Validate each field in the schema
  for (const fieldDef of schema.fields) {
    const value = stateObj[fieldDef.name];
    const result = validateField(value, fieldDef, stateObj);
    fieldResults.push(result);
    validatedState[result.field] = result.value;

    if (!result.valid && result.error) {
      errors.push(`${result.field}: ${result.error}`);
    }

    // Check for deprecated fields
    if (fieldDef.deprecated && value !== undefined) {
      warnings.push(
        `Field '${fieldDef.name}' is deprecated${
          fieldDef.deprecationMessage ? `: ${fieldDef.deprecationMessage}` : ''
        }`
      );
    }
  }

  // Warn about unknown fields in the state
  const knownFields = new Set(schema.fields.map((f) => f.name));
  for (const key of Object.keys(stateObj)) {
    if (!knownFields.has(key)) {
      warnings.push(`Unknown field '${key}' not in schema (will be ignored)`);
    }
  }

  return {
    valid: errors.length === 0,
    fields: fieldResults,
    errors,
    warnings,
    validatedState,
    schemaVersion: schema.version,
  };
}

// ============================================================================
// MIGRATION FUNCTIONS
// ============================================================================

/**
 * Apply a single transform to a state object.
 *
 * @param state - The current state object
 * @param transform - The transform to apply
 * @returns The transformed state object
 */
function applyTransform(
  state: Record<string, unknown>,
  transform: StateTransform
): { state: Record<string, unknown>; error?: string } {
  const newState = { ...state };

  switch (transform.type) {
    case 'rename': {
      const { from, to } = transform as RenameTransform;
      if (from in newState) {
        newState[to] = newState[from];
        delete newState[from];
      }
      break;
    }
    case 'delete': {
      const { field } = transform as DeleteTransform;
      delete newState[field];
      break;
    }
    case 'add': {
      const { field, default: defaultValue } = transform as AddTransform;
      if (!(field in newState)) {
        newState[field] = defaultValue;
      }
      break;
    }
    case 'convert': {
      const { field, converter, fallback } = transform as ConvertTransform;
      const converterFn = converterRegistry.converters.get(converter);
      if (!converterFn) {
        return { state: newState, error: `Converter '${converter}' not found` };
      }
      try {
        newState[field] = converterFn(newState[field], field, state);
      } catch (e) {
        if (fallback !== undefined) {
          newState[field] = fallback;
        } else {
          return {
            state: newState,
            error: `Conversion failed: ${e instanceof Error ? e.message : String(e)}`,
          };
        }
      }
      break;
    }
    case 'merge': {
      const { from, to, merger, deleteSource, fallback } = transform as MergeTransform;
      const mergerFn = converterRegistry.mergers.get(merger);
      if (!mergerFn) {
        return { state: newState, error: `Merger '${merger}' not found` };
      }
      try {
        const values = from.map((f) => newState[f]);
        newState[to] = mergerFn(values, from, state);
        if (deleteSource) {
          for (const f of from) {
            if (f !== to) delete newState[f];
          }
        }
      } catch (e) {
        if (fallback !== undefined) {
          newState[to] = fallback;
        } else {
          return {
            state: newState,
            error: `Merge failed: ${e instanceof Error ? e.message : String(e)}`,
          };
        }
      }
      break;
    }
  }

  return { state: newState };
}

/**
 * Apply a single migration to a state object.
 *
 * @param state - The current state object
 * @param migration - The migration to apply
 * @returns Migration result
 */
function applyMigration(
  state: Record<string, unknown>,
  migration: StateMigration
): { state: Record<string, unknown>; result: MigrationResult } {
  let currentState = { ...state };
  const transformResults: TransformResult[] = [];
  let hasError = false;
  let errorMessage: string | undefined;

  for (const transform of migration.transforms) {
    const { state: newState, error } = applyTransform(currentState, transform);

    transformResults.push({
      transform,
      success: !error,
      error,
      stateAfter: { ...newState },
    });

    if (error) {
      hasError = true;
      errorMessage = error;
      // Continue with partial state for debugging, but mark as failed
    }

    currentState = newState;
  }

  return {
    state: currentState,
    result: {
      fromVersion: migration.fromVersion,
      toVersion: migration.toVersion,
      success: !hasError,
      transforms: transformResults,
      error: errorMessage,
    },
  };
}

/**
 * Migrate state from an older version to the current schema version.
 * Applies all necessary migrations in sequence.
 *
 * @param state - The state object to migrate (can be unknown/partial)
 * @param fromVersion - The version the state was created with
 * @param schema - The target schema (migrations and current version)
 * @returns Migration result with the migrated state
 *
 * @example
 * ```typescript
 * const schema: WidgetStateSchema = {
 *   version: 2,
 *   fields: [
 *     { name: 'displayName', type: 'string', default: '', persistence: 'canvas' },
 *   ],
 *   migrations: [
 *     {
 *       fromVersion: 1,
 *       toVersion: 2,
 *       transforms: [
 *         { type: 'rename', from: 'name', to: 'displayName' },
 *       ],
 *     },
 *   ],
 * };
 *
 * const result = migrateState({ name: 'Widget 1' }, 1, schema);
 * // result.migratedState = { displayName: 'Widget 1' }
 * ```
 */
export function migrateState(
  state: unknown,
  fromVersion: number,
  schema: WidgetStateSchema
): StateMigrationResult {
  let currentState: Record<string, unknown> =
    state && typeof state === 'object' && !Array.isArray(state)
      ? { ...(state as Record<string, unknown>) }
      : {};

  const targetVersion = schema.version;
  const migrations = schema.migrations || [];
  const migrationResults: MigrationResult[] = [];

  // Already at target version
  if (fromVersion >= targetVersion) {
    return {
      originalVersion: fromVersion,
      finalVersion: targetVersion,
      success: true,
      migrations: [],
      migratedState: currentState,
    };
  }

  // Sort migrations by fromVersion
  const sortedMigrations = [...migrations].sort((a, b) => a.fromVersion - b.fromVersion);

  // Find and apply all necessary migrations
  let currentVersion = fromVersion;
  for (const migration of sortedMigrations) {
    if (migration.fromVersion === currentVersion && migration.toVersion <= targetVersion) {
      const { state: newState, result } = applyMigration(currentState, migration);
      migrationResults.push(result);
      currentState = newState;
      currentVersion = migration.toVersion;

      if (!result.success) {
        return {
          originalVersion: fromVersion,
          finalVersion: currentVersion,
          success: false,
          migrations: migrationResults,
          migratedState: currentState,
          error: `Migration from v${migration.fromVersion} to v${migration.toVersion} failed: ${result.error}`,
        };
      }
    }
  }

  // Check if we reached the target version
  if (currentVersion !== targetVersion) {
    return {
      originalVersion: fromVersion,
      finalVersion: currentVersion,
      success: false,
      migrations: migrationResults,
      migratedState: currentState,
      error: `No migration path from v${currentVersion} to v${targetVersion}`,
    };
  }

  return {
    originalVersion: fromVersion,
    finalVersion: targetVersion,
    success: true,
    migrations: migrationResults,
    migratedState: currentState,
  };
}

// ============================================================================
// DEFAULT STATE GENERATION
// ============================================================================

/**
 * Generate a default state object from a schema.
 * Uses the default value defined for each field.
 *
 * @param schema - The widget state schema
 * @returns A state object with all fields set to their defaults
 *
 * @example
 * ```typescript
 * const schema: WidgetStateSchema = {
 *   version: 1,
 *   fields: [
 *     { name: 'count', type: 'number', default: 0, persistence: 'canvas' },
 *     { name: 'items', type: 'array', default: [], persistence: 'canvas' },
 *     { name: 'isExpanded', type: 'boolean', default: true, persistence: 'user' },
 *   ],
 * };
 *
 * const defaultState = getDefaultState(schema);
 * // { count: 0, items: [], isExpanded: true }
 * ```
 */
export function getDefaultState(schema: WidgetStateSchema): Record<string, unknown> {
  const state: Record<string, unknown> = {};

  for (const field of schema.fields) {
    // Deep clone the default value to prevent mutations
    state[field.name] = structuredClone(field.default);
  }

  return state;
}

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Get all fields for a specific persistence level.
 *
 * @param schema - The widget state schema
 * @param level - The persistence level to filter by
 * @returns Array of field definitions matching the persistence level
 */
export function getFieldsByPersistence(
  schema: WidgetStateSchema,
  level: PersistenceLevel
): StateFieldDefinition[] {
  return schema.fields.filter((field) => field.persistence === level);
}

/**
 * Extract a partial state containing only fields at a specific persistence level.
 *
 * @param state - The full state object
 * @param schema - The widget state schema
 * @param level - The persistence level to extract
 * @returns Partial state with only the specified persistence level fields
 */
export function extractStateByPersistence(
  state: Record<string, unknown>,
  schema: WidgetStateSchema,
  level: PersistenceLevel
): Record<string, unknown> {
  const fields = getFieldsByPersistence(schema, level);
  const extracted: Record<string, unknown> = {};

  for (const field of fields) {
    if (field.name in state) {
      extracted[field.name] = state[field.name];
    }
  }

  return extracted;
}

/**
 * Merge state from multiple persistence levels.
 * Later levels override earlier ones (useful for loading state in order).
 *
 * @param states - Array of partial states to merge (in order of priority)
 * @returns Merged state object
 */
export function mergeStates(
  ...states: (Record<string, unknown> | undefined | null)[]
): Record<string, unknown> {
  return states.reduce<Record<string, unknown>>((merged, state) => {
    if (state && typeof state === 'object') {
      return { ...merged, ...state };
    }
    return merged;
  }, {});
}

/**
 * Create a storage key for widget state.
 * Follows the pattern: widget:{widgetId}:{instanceId}:{stateKey}
 *
 * @param widgetId - The widget definition ID
 * @param instanceId - The widget instance ID
 * @param stateKey - Optional state key for partial state storage
 * @returns The formatted storage key
 */
export function createStateStorageKey(
  widgetId: string,
  instanceId: string,
  stateKey?: string
): string {
  const base = `widget:${widgetId}:${instanceId}`;
  return stateKey ? `${base}:${stateKey}` : base;
}

/**
 * Check if a schema has valid migrations (no gaps, proper sequencing).
 *
 * @param schema - The widget state schema to validate
 * @returns True if migrations are valid, error messages if invalid
 */
export function validateSchemaMigrations(
  schema: WidgetStateSchema
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!schema.migrations || schema.migrations.length === 0) {
    return { valid: true, errors: [] };
  }

  // Sort migrations by fromVersion
  const sorted = [...schema.migrations].sort((a, b) => a.fromVersion - b.fromVersion);

  // Check for duplicate migrations
  const seen = new Set<string>();
  for (const migration of sorted) {
    const key = `${migration.fromVersion}->${migration.toVersion}`;
    if (seen.has(key)) {
      errors.push(`Duplicate migration: ${key}`);
    }
    seen.add(key);
  }

  // Check that migrations form a valid chain to current version
  // (This is a simplified check - more complex validation could be added)
  const reachable = new Set<number>([1]); // Assume version 1 is always reachable
  let changed = true;
  while (changed) {
    changed = false;
    for (const migration of sorted) {
      if (reachable.has(migration.fromVersion) && !reachable.has(migration.toVersion)) {
        reachable.add(migration.toVersion);
        changed = true;
      }
    }
  }

  if (!reachable.has(schema.version)) {
    errors.push(`No migration path to current version ${schema.version}`);
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

// ============================================================================
// TYPE GUARDS
// ============================================================================

/**
 * Type guard to check if a value is a valid StateFieldType.
 */
export function isValidFieldType(value: unknown): value is StateFieldType {
  const validTypes: StateFieldType[] = [
    'string', 'number', 'boolean', 'null',
    'array', 'object', 'json', 'enum',
    'color', 'date', 'datetime', 'url', 'asset_ref',
  ];
  return typeof value === 'string' && validTypes.includes(value as StateFieldType);
}

/**
 * Type guard to check if a value is a valid PersistenceLevel.
 */
export function isValidPersistenceLevel(value: unknown): value is PersistenceLevel {
  const validLevels: PersistenceLevel[] = ['ephemeral', 'session', 'canvas', 'user', 'global'];
  return typeof value === 'string' && validLevels.includes(value as PersistenceLevel);
}

/**
 * Type guard to check if an object is a valid WidgetStateSchema.
 */
export function isValidStateSchema(value: unknown): value is WidgetStateSchema {
  if (!value || typeof value !== 'object') return false;
  const obj = value as Record<string, unknown>;

  if (typeof obj.version !== 'number') return false;
  if (!Array.isArray(obj.fields)) return false;

  for (const field of obj.fields) {
    if (!field || typeof field !== 'object') return false;
    const f = field as Record<string, unknown>;
    if (typeof f.name !== 'string') return false;
    if (!isValidFieldType(f.type)) return false;
    if (f.default === undefined) return false;
    if (!isValidPersistenceLevel(f.persistence)) return false;
  }

  return true;
}
