/**
 * Port Type System for Widget Pipeline Connections
 *
 * This module defines the hierarchical type system that enables "lego snap" modularity
 * between widgets. Types are organized in three tiers:
 *
 * - Tier 1: Primitive types (string, number, boolean, etc.)
 * - Tier 2: Semantic types organized by domain (text, media, spatial, etc.)
 * - Tier 3: Composite type notation (arrays, optionals, unions, enums)
 *
 * The compatibility system determines how ports can connect:
 * - EXACT: Same type, always compatible
 * - SUBTYPE: Child to parent relationship
 * - COERCIBLE: Safe implicit conversion
 * - LOSSY: Conversion with potential data loss (shows warning)
 * - INCOMPATIBLE: Cannot connect
 *
 * @module portTypes
 * @version 1.0.0
 */

// =============================================================================
// TIER 1: PRIMITIVE TYPES
// =============================================================================

/**
 * Primitive types represent the fundamental data types in the system.
 * These are the building blocks upon which semantic types are constructed.
 */
export const PRIMITIVE_TYPES = [
  'string',
  'number',
  'boolean',
  'object',
  'null',
  'any',
  'void',
] as const;

/** Union type of all primitive type strings */
export type PrimitiveType = typeof PRIMITIVE_TYPES[number];

// =============================================================================
// TIER 2: SEMANTIC TYPES (Organized by Domain)
// =============================================================================

/**
 * Text types represent various string-based data formats.
 * All text types ultimately derive from the 'string' primitive.
 */
export const TEXT_TYPES = [
  'text',      // Plain text content
  'richtext',  // Formatted text with styling (HTML, Slate, etc.)
  'code',      // Source code with language context
  'json',      // JSON-formatted string
  'markdown',  // Markdown-formatted text
] as const;

export type TextType = typeof TEXT_TYPES[number];

/**
 * Numeric types represent specialized number formats.
 * All numeric types ultimately derive from the 'number' primitive.
 */
export const NUMERIC_TYPES = [
  'integer',    // Whole numbers only
  'float',      // Floating-point numbers
  'percentage', // 0-100 or 0-1 range value
  'timestamp',  // Unix timestamp (milliseconds since epoch)
  'duration',   // Time duration in milliseconds
] as const;

export type NumericType = typeof NUMERIC_TYPES[number];

/**
 * Media types represent various media asset formats.
 * These typically reference or contain binary media data.
 */
export const MEDIA_TYPES = [
  'image',    // Raster or vector image (PNG, JPG, WebP, SVG)
  'video',    // Video content (MP4, WebM, etc.)
  'audio',    // Audio content (MP3, WAV, OGG, etc.)
  'lottie',   // Lottie animation JSON
  'svg',      // SVG markup (can be inline or reference)
  'color',    // Color value (hex, rgb, hsl, etc.)
  'gradient', // CSS gradient definition
] as const;

export type MediaType = typeof MEDIA_TYPES[number];

/**
 * Reference types represent pointers to other resources.
 * These are identifiers that resolve to actual content elsewhere.
 */
export const REFERENCE_TYPES = [
  'url',        // Web URL (http/https)
  'email',      // Email address
  'asset_ref',  // Reference to an asset in the asset system
  'widget_ref', // Reference to another widget instance
  'entity_ref', // Reference to a data entity/record
] as const;

export type ReferenceType = typeof REFERENCE_TYPES[number];

/**
 * Temporal types represent date and time values.
 * These extend the timestamp concept with specific formats.
 */
export const TEMPORAL_TYPES = [
  'date',     // Date only (YYYY-MM-DD)
  'datetime', // Full date and time (ISO 8601)
  'time',     // Time only (HH:mm:ss)
] as const;

export type TemporalType = typeof TEMPORAL_TYPES[number];

/**
 * Spatial types represent geometric and positional data.
 * Used for 2D/3D positioning, sizing, and transformations.
 */
export const SPATIAL_TYPES = [
  'point2d',  // 2D point { x: number, y: number }
  'point3d',  // 3D point { x: number, y: number, z: number }
  'rect',     // Rectangle { x, y, width, height }
  'vector2',  // 2D vector { x: number, y: number }
  'vector3',  // 3D vector { x: number, y: number, z: number }
  'bounds',   // Bounding box { min: point3d, max: point3d }
] as const;

export type SpatialType = typeof SPATIAL_TYPES[number];

/**
 * Signal types represent control flow and event-based data.
 * These are used for widget communication and pipeline control.
 */
export const SIGNAL_TYPES = [
  'trigger', // One-shot signal with no payload
  'event',   // Event with typed payload
  'stream',  // Continuous data stream
] as const;

export type SignalType = typeof SIGNAL_TYPES[number];

/** All semantic types combined */
export const SEMANTIC_TYPES = [
  ...TEXT_TYPES,
  ...NUMERIC_TYPES,
  ...MEDIA_TYPES,
  ...REFERENCE_TYPES,
  ...TEMPORAL_TYPES,
  ...SPATIAL_TYPES,
  ...SIGNAL_TYPES,
] as const;

export type SemanticType = typeof SEMANTIC_TYPES[number];

/** All base types (primitives + semantics) */
export const ALL_BASE_TYPES = [
  ...PRIMITIVE_TYPES,
  ...SEMANTIC_TYPES,
] as const;

export type BaseType = typeof ALL_BASE_TYPES[number];

// =============================================================================
// TIER 3: COMPOSITE TYPE NOTATION
// =============================================================================

/**
 * Composite type modifiers that can be applied to base types.
 *
 * Notation examples:
 * - Arrays: `image[]` - array of images
 * - Optional: `string?` - optional string (can be null/undefined)
 * - Union: `(string|number)` - either string or number
 * - Enum: `enum:red,green,blue` - one of the specified values
 */
export interface CompositeTypeModifiers {
  /** Whether this type is an array */
  isArray: boolean;
  /** Whether this type is optional (nullable) */
  isOptional: boolean;
  /** Union types (if this is a union) */
  unionTypes: string[] | null;
  /** Enum values (if this is an enum) */
  enumValues: string[] | null;
}

/**
 * Parsed representation of a port type string.
 * Separates the base type from its modifiers.
 */
export interface ParsedPortType {
  /** The base type (e.g., 'string', 'image', 'integer') */
  baseType: string;
  /** Applied modifiers */
  modifiers: CompositeTypeModifiers;
  /** Original type string */
  original: string;
}

/**
 * Regular expressions for parsing composite type notation.
 */
const TYPE_PATTERNS = {
  /** Matches array notation: `type[]` */
  ARRAY: /^(.+)\[\]$/,
  /** Matches optional notation: `type?` */
  OPTIONAL: /^(.+)\?$/,
  /** Matches union notation: `(type1|type2|...)` */
  UNION: /^\(([^)]+)\)$/,
  /** Matches enum notation: `enum:val1,val2,...` */
  ENUM: /^enum:(.+)$/,
} as const;

/**
 * Parses a port type string into its components.
 * Handles composite type notation including arrays, optionals, unions, and enums.
 *
 * @param typeString - The type string to parse (e.g., 'image[]', 'string?', '(string|number)')
 * @returns Parsed type information with base type and modifiers
 *
 * @example
 * parsePortType('image[]')
 * // Returns: { baseType: 'image', modifiers: { isArray: true, ... }, original: 'image[]' }
 *
 * @example
 * parsePortType('(string|number)?')
 * // Returns: { baseType: '(string|number)', modifiers: { isOptional: true, unionTypes: ['string', 'number'], ... } }
 */
export function parsePortType(typeString: string): ParsedPortType {
  const modifiers: CompositeTypeModifiers = {
    isArray: false,
    isOptional: false,
    unionTypes: null,
    enumValues: null,
  };

  let baseType = typeString.trim();

  // Check for array notation first (outermost modifier)
  const arrayMatch = baseType.match(TYPE_PATTERNS.ARRAY);
  if (arrayMatch) {
    modifiers.isArray = true;
    baseType = arrayMatch[1];
  }

  // Check for optional notation
  const optionalMatch = baseType.match(TYPE_PATTERNS.OPTIONAL);
  if (optionalMatch) {
    modifiers.isOptional = true;
    baseType = optionalMatch[1];
  }

  // Check for union notation
  const unionMatch = baseType.match(TYPE_PATTERNS.UNION);
  if (unionMatch) {
    modifiers.unionTypes = unionMatch[1].split('|').map(t => t.trim());
    // Keep baseType as the full union for compatibility checks
  }

  // Check for enum notation
  const enumMatch = baseType.match(TYPE_PATTERNS.ENUM);
  if (enumMatch) {
    modifiers.enumValues = enumMatch[1].split(',').map(v => v.trim());
    baseType = 'string'; // Enums are string-based
  }

  return {
    baseType,
    modifiers,
    original: typeString,
  };
}

/**
 * Serializes a ParsedPortType back to a type string.
 *
 * @param parsed - The parsed port type to serialize
 * @returns The type string representation
 */
export function serializePortType(parsed: ParsedPortType): string {
  let result = parsed.baseType;

  if (parsed.modifiers.enumValues) {
    result = `enum:${parsed.modifiers.enumValues.join(',')}`;
  }

  if (parsed.modifiers.isOptional) {
    result = `${result}?`;
  }

  if (parsed.modifiers.isArray) {
    result = `${result}[]`;
  }

  return result;
}

// =============================================================================
// TYPE HIERARCHY (Parent-Child Relationships)
// =============================================================================

/**
 * Defines the parent-child relationships between types.
 * A child type can always be used where a parent type is expected (subtype relationship).
 *
 * Key hierarchy relationships:
 * - All text types extend 'string'
 * - All numeric types extend 'number'
 * - Media asset types extend 'url' (they can be represented as URLs)
 * - Temporal types extend 'string' (ISO format) and have numeric representations
 * - Spatial types extend 'object'
 * - Signal types extend 'object'
 *
 * Special: 'any' is the universal supertype (accepts everything)
 */
export const PORT_TYPE_HIERARCHY: Record<string, string | null> = {
  // Primitives (top-level, no parent except 'any')
  string: 'any',
  number: 'any',
  boolean: 'any',
  object: 'any',
  null: 'any',
  void: 'any',
  any: null, // 'any' has no parent - it's the root

  // Text types -> string
  text: 'string',
  richtext: 'text',
  code: 'text',
  json: 'text',
  markdown: 'text',

  // Numeric types -> number
  integer: 'number',
  float: 'number',
  percentage: 'float',
  timestamp: 'integer',
  duration: 'integer',

  // Media types -> url (media can be referenced by URL)
  image: 'url',
  video: 'url',
  audio: 'url',
  lottie: 'json',  // Lottie is JSON-based
  svg: 'text',     // SVG can be inline text
  color: 'string', // Colors are string representations
  gradient: 'string', // Gradients are CSS string values

  // Reference types -> string
  url: 'string',
  email: 'string',
  asset_ref: 'string',
  widget_ref: 'string',
  entity_ref: 'string',

  // Temporal types -> string (ISO format)
  date: 'string',
  datetime: 'string',
  time: 'string',

  // Spatial types -> object
  point2d: 'object',
  point3d: 'point2d', // 3D extends 2D (has x, y, plus z)
  rect: 'object',
  vector2: 'point2d', // Vectors are similar to points
  vector3: 'point3d',
  bounds: 'object',

  // Signal types -> object
  trigger: 'object',
  event: 'object',
  stream: 'object',
};

/**
 * Gets all ancestors of a type in the hierarchy.
 *
 * @param type - The type to get ancestors for
 * @returns Array of ancestor types, from immediate parent to 'any'
 */
export function getTypeAncestors(type: string): string[] {
  const ancestors: string[] = [];
  let current = PORT_TYPE_HIERARCHY[type];

  while (current !== null && current !== undefined) {
    ancestors.push(current);
    current = PORT_TYPE_HIERARCHY[current];
  }

  return ancestors;
}

/**
 * Checks if a type is a subtype of another type.
 *
 * @param childType - The potential child type
 * @param parentType - The potential parent type
 * @returns True if childType is a subtype of parentType
 */
export function isSubtypeOf(childType: string, parentType: string): boolean {
  if (childType === parentType) {
    return true;
  }

  const ancestors = getTypeAncestors(childType);
  return ancestors.includes(parentType);
}

// =============================================================================
// TYPE COERCIONS (Safe Conversions)
// =============================================================================

/**
 * Coercion definition specifying how one type can be converted to another.
 */
export interface TypeCoercion {
  /** Source type */
  from: string;
  /** Target type */
  to: string;
  /** Whether this conversion may lose data */
  lossy: boolean;
  /** Optional description of the conversion */
  description?: string;
}

/**
 * Defines safe type coercions (implicit conversions).
 * These are conversions that can happen automatically when connecting ports.
 *
 * Coercions are directional: [from, to, lossy]
 * - Non-lossy coercions happen silently
 * - Lossy coercions show a warning in the UI
 */
export const PORT_TYPE_COERCIONS: TypeCoercion[] = [
  // Number to string (safe, always works)
  { from: 'number', to: 'string', lossy: false, description: 'Number to string representation' },
  { from: 'integer', to: 'string', lossy: false },
  { from: 'float', to: 'string', lossy: false },
  { from: 'percentage', to: 'string', lossy: false },

  // Boolean to string
  { from: 'boolean', to: 'string', lossy: false, description: 'Boolean to "true"/"false" string' },

  // Float to integer (lossy - decimal truncation)
  { from: 'float', to: 'integer', lossy: true, description: 'Decimal part will be truncated' },
  { from: 'percentage', to: 'integer', lossy: true },

  // Integer to float (safe widening)
  { from: 'integer', to: 'float', lossy: false },

  // Timestamp conversions
  { from: 'timestamp', to: 'datetime', lossy: false, description: 'Unix timestamp to ISO datetime' },
  { from: 'timestamp', to: 'date', lossy: true, description: 'Time component will be lost' },
  { from: 'datetime', to: 'timestamp', lossy: false },
  { from: 'datetime', to: 'date', lossy: true, description: 'Time component will be lost' },
  { from: 'date', to: 'datetime', lossy: false, description: 'Time defaults to 00:00:00' },

  // Duration to number
  { from: 'duration', to: 'integer', lossy: false },
  { from: 'duration', to: 'number', lossy: false },

  // Media type coercions
  { from: 'svg', to: 'image', lossy: false, description: 'SVG is a type of image' },
  { from: 'lottie', to: 'json', lossy: false, description: 'Lottie is JSON format' },

  // Color/gradient to string
  { from: 'color', to: 'text', lossy: false },
  { from: 'gradient', to: 'text', lossy: false },

  // Rich text to plain text (lossy - formatting lost)
  { from: 'richtext', to: 'text', lossy: true, description: 'Formatting will be stripped' },
  { from: 'markdown', to: 'text', lossy: true, description: 'Markdown syntax will be stripped' },
  { from: 'markdown', to: 'richtext', lossy: false, description: 'Markdown can be parsed to rich text' },
  { from: 'code', to: 'text', lossy: true, description: 'Syntax highlighting context will be lost' },

  // JSON to object
  { from: 'json', to: 'object', lossy: false, description: 'Parse JSON string to object' },
  { from: 'object', to: 'json', lossy: false, description: 'Stringify object to JSON' },

  // Spatial type coercions
  { from: 'point3d', to: 'point2d', lossy: true, description: 'Z coordinate will be lost' },
  { from: 'vector3', to: 'vector2', lossy: true, description: 'Z component will be lost' },
  { from: 'point2d', to: 'vector2', lossy: false, description: 'Points and vectors are interchangeable in 2D' },
  { from: 'vector2', to: 'point2d', lossy: false },
  { from: 'point3d', to: 'vector3', lossy: false },
  { from: 'vector3', to: 'point3d', lossy: false },

  // Signal type coercions
  { from: 'trigger', to: 'event', lossy: false, description: 'Trigger becomes event with empty payload' },
  { from: 'event', to: 'trigger', lossy: true, description: 'Event payload will be discarded' },

  // Any type accepts everything
  { from: 'string', to: 'any', lossy: false },
  { from: 'number', to: 'any', lossy: false },
  { from: 'boolean', to: 'any', lossy: false },
  { from: 'object', to: 'any', lossy: false },
  { from: 'null', to: 'any', lossy: false },
];

/**
 * Coercion lookup map for O(1) access.
 * Key format: `${fromType}:${toType}`
 */
const COERCION_MAP: Map<string, TypeCoercion> = new Map(
  PORT_TYPE_COERCIONS.map(c => [`${c.from}:${c.to}`, c])
);

/**
 * Finds a coercion between two types if one exists.
 *
 * @param from - Source type
 * @param to - Target type
 * @returns The coercion definition if found, null otherwise
 */
export function findCoercion(from: string, to: string): TypeCoercion | null {
  return COERCION_MAP.get(`${from}:${to}`) ?? null;
}

// =============================================================================
// COMPATIBILITY SYSTEM
// =============================================================================

/**
 * Compatibility levels between port types.
 * These determine whether and how ports can be connected.
 */
export enum PortCompatibility {
  /** Same type - always compatible, no conversion needed */
  EXACT = 'exact',
  /** Child to parent - compatible via subtype relationship */
  SUBTYPE = 'subtype',
  /** Safe implicit conversion available */
  COERCIBLE = 'coercible',
  /** Conversion possible but may lose data (show warning) */
  LOSSY = 'lossy',
  /** Cannot connect these types */
  INCOMPATIBLE = 'incompatible',
}

/**
 * Result of a compatibility check between two port types.
 */
export interface CompatibilityResult {
  /** The compatibility level */
  level: PortCompatibility;
  /** Whether connection is allowed */
  canConnect: boolean;
  /** Whether to show a warning */
  showWarning: boolean;
  /** Human-readable message explaining the compatibility */
  message: string;
  /** Coercion details if applicable */
  coercion?: TypeCoercion;
}

/**
 * Checks the compatibility between two port types.
 * This is the main function used by the widget system to determine
 * if two ports can be connected.
 *
 * @param fromType - The output port type (source)
 * @param toType - The input port type (target)
 * @returns Compatibility result with level, messages, and connection permission
 *
 * @example
 * checkPortCompatibility('image', 'image')
 * // Returns: { level: 'exact', canConnect: true, ... }
 *
 * @example
 * checkPortCompatibility('image', 'url')
 * // Returns: { level: 'subtype', canConnect: true, ... }
 *
 * @example
 * checkPortCompatibility('float', 'integer')
 * // Returns: { level: 'lossy', canConnect: true, showWarning: true, ... }
 */
export function checkPortCompatibility(fromType: string, toType: string): CompatibilityResult {
  // Parse composite types
  const fromParsed = parsePortType(fromType);
  const toParsed = parsePortType(toType);

  // Handle array compatibility
  if (fromParsed.modifiers.isArray !== toParsed.modifiers.isArray) {
    // Array to non-array or vice versa
    if (toParsed.modifiers.isArray && !fromParsed.modifiers.isArray) {
      // Single value to array - could wrap in array
      return {
        level: PortCompatibility.COERCIBLE,
        canConnect: true,
        showWarning: false,
        message: `Single ${fromParsed.baseType} will be wrapped in array`,
      };
    }
    // Array to single - would need to unwrap (lossy)
    return {
      level: PortCompatibility.LOSSY,
      canConnect: true,
      showWarning: true,
      message: `Array will be reduced to single value (first element)`,
    };
  }

  // Handle optional compatibility
  if (!fromParsed.modifiers.isOptional && toParsed.modifiers.isOptional) {
    // Non-optional to optional is always fine (widening)
  } else if (fromParsed.modifiers.isOptional && !toParsed.modifiers.isOptional) {
    // Optional to non-optional - could be null (warning)
    // Continue checking base type compatibility
  }

  // Handle union types
  if (toParsed.modifiers.unionTypes) {
    // Check if fromType is compatible with any type in the union
    for (const unionMember of toParsed.modifiers.unionTypes) {
      const memberResult = checkPortCompatibility(fromParsed.baseType, unionMember);
      if (memberResult.canConnect && memberResult.level !== PortCompatibility.INCOMPATIBLE) {
        return {
          level: memberResult.level,
          canConnect: true,
          showWarning: memberResult.showWarning,
          message: `Compatible with union member '${unionMember}'`,
          coercion: memberResult.coercion,
        };
      }
    }
  }

  if (fromParsed.modifiers.unionTypes) {
    // From is a union - all members must be compatible with target
    let worstLevel = PortCompatibility.EXACT;
    let anyLossy = false;

    for (const unionMember of fromParsed.modifiers.unionTypes) {
      const memberResult = checkPortCompatibility(unionMember, toParsed.baseType);
      if (!memberResult.canConnect) {
        return {
          level: PortCompatibility.INCOMPATIBLE,
          canConnect: false,
          showWarning: false,
          message: `Union member '${unionMember}' is incompatible with '${toParsed.baseType}'`,
        };
      }
      if (memberResult.level === PortCompatibility.LOSSY) {
        anyLossy = true;
      }
      // Track worst compatibility level
      if (getCompatibilityRank(memberResult.level) > getCompatibilityRank(worstLevel)) {
        worstLevel = memberResult.level;
      }
    }

    return {
      level: worstLevel,
      canConnect: true,
      showWarning: anyLossy,
      message: `All union members compatible with '${toParsed.baseType}'`,
    };
  }

  // Now check base type compatibility
  const fromBase = fromParsed.baseType;
  const toBase = toParsed.baseType;

  // 1. Check for exact match
  if (fromBase === toBase) {
    return {
      level: PortCompatibility.EXACT,
      canConnect: true,
      showWarning: false,
      message: `Exact type match: ${fromBase}`,
    };
  }

  // 2. Check for 'any' type (universal compatibility)
  if (toBase === 'any') {
    return {
      level: PortCompatibility.SUBTYPE,
      canConnect: true,
      showWarning: false,
      message: `'any' accepts all types`,
    };
  }

  if (fromBase === 'any') {
    return {
      level: PortCompatibility.LOSSY,
      canConnect: true,
      showWarning: true,
      message: `'any' source may not match expected type '${toBase}'`,
    };
  }

  // 3. Check for subtype relationship
  if (isSubtypeOf(fromBase, toBase)) {
    return {
      level: PortCompatibility.SUBTYPE,
      canConnect: true,
      showWarning: false,
      message: `'${fromBase}' is a subtype of '${toBase}'`,
    };
  }

  // 4. Check for direct coercion
  const directCoercion = findCoercion(fromBase, toBase);
  if (directCoercion) {
    return {
      level: directCoercion.lossy ? PortCompatibility.LOSSY : PortCompatibility.COERCIBLE,
      canConnect: true,
      showWarning: directCoercion.lossy,
      message: directCoercion.description ?? `Can convert ${fromBase} to ${toBase}`,
      coercion: directCoercion,
    };
  }

  // 5. Check for transitive coercion through hierarchy
  // e.g., integer -> number -> string (integer can coerce to string via number)
  const fromAncestors = getTypeAncestors(fromBase);
  for (const ancestor of fromAncestors) {
    const ancestorCoercion = findCoercion(ancestor, toBase);
    if (ancestorCoercion) {
      return {
        level: ancestorCoercion.lossy ? PortCompatibility.LOSSY : PortCompatibility.COERCIBLE,
        canConnect: true,
        showWarning: ancestorCoercion.lossy,
        message: `'${fromBase}' coercible to '${toBase}' via '${ancestor}'`,
        coercion: ancestorCoercion,
      };
    }
  }

  // 6. Check if target is ancestor of a coercible type
  const toAncestors = getTypeAncestors(toBase);
  for (const toAncestor of toAncestors) {
    const ancestorCoercion = findCoercion(fromBase, toAncestor);
    if (ancestorCoercion) {
      return {
        level: ancestorCoercion.lossy ? PortCompatibility.LOSSY : PortCompatibility.COERCIBLE,
        canConnect: true,
        showWarning: ancestorCoercion.lossy,
        message: `'${fromBase}' coercible to '${toBase}' via '${toAncestor}'`,
        coercion: ancestorCoercion,
      };
    }
  }

  // 7. No compatibility found
  return {
    level: PortCompatibility.INCOMPATIBLE,
    canConnect: false,
    showWarning: false,
    message: `Type '${fromType}' is not compatible with '${toType}'`,
  };
}

/**
 * Gets a numeric rank for compatibility levels (lower is better).
 * Used for comparing and finding worst compatibility in unions.
 */
function getCompatibilityRank(level: PortCompatibility): number {
  switch (level) {
    case PortCompatibility.EXACT:
      return 0;
    case PortCompatibility.SUBTYPE:
      return 1;
    case PortCompatibility.COERCIBLE:
      return 2;
    case PortCompatibility.LOSSY:
      return 3;
    case PortCompatibility.INCOMPATIBLE:
      return 4;
    default:
      return 5;
  }
}

// =============================================================================
// UTILITY FUNCTIONS
// =============================================================================

/**
 * Checks if a type string represents a valid base type.
 *
 * @param type - The type string to validate
 * @returns True if the type is a known base type
 */
export function isValidBaseType(type: string): boolean {
  return (ALL_BASE_TYPES as readonly string[]).includes(type);
}

/**
 * Checks if a type string represents a valid type (including composites).
 *
 * @param typeString - The type string to validate
 * @returns True if the type is valid
 */
export function isValidPortType(typeString: string): boolean {
  const parsed = parsePortType(typeString);

  // Enum types are always string-based, so they're valid
  if (parsed.modifiers.enumValues) {
    return true;
  }

  // Union types - check all members
  if (parsed.modifiers.unionTypes) {
    return parsed.modifiers.unionTypes.every(t => isValidBaseType(t));
  }

  return isValidBaseType(parsed.baseType);
}

/**
 * Gets all types that are compatible with a given type.
 * Useful for UI to show what can connect to a port.
 *
 * @param targetType - The type to find compatible types for
 * @returns Array of compatible type strings
 */
export function getCompatibleTypes(targetType: string): string[] {
  const compatible: string[] = [];

  for (const type of ALL_BASE_TYPES) {
    const result = checkPortCompatibility(type, targetType);
    if (result.canConnect) {
      compatible.push(type);
    }
  }

  return compatible;
}

/**
 * Gets the domain category for a semantic type.
 *
 * @param type - The type to categorize
 * @returns The domain name or 'primitive' for primitive types
 */
export function getTypeDomain(type: string): string {
  if ((PRIMITIVE_TYPES as readonly string[]).includes(type)) return 'primitive';
  if ((TEXT_TYPES as readonly string[]).includes(type)) return 'text';
  if ((NUMERIC_TYPES as readonly string[]).includes(type)) return 'numeric';
  if ((MEDIA_TYPES as readonly string[]).includes(type)) return 'media';
  if ((REFERENCE_TYPES as readonly string[]).includes(type)) return 'reference';
  if ((TEMPORAL_TYPES as readonly string[]).includes(type)) return 'temporal';
  if ((SPATIAL_TYPES as readonly string[]).includes(type)) return 'spatial';
  if ((SIGNAL_TYPES as readonly string[]).includes(type)) return 'signal';
  return 'unknown';
}

/**
 * Creates an array type from a base type.
 *
 * @param baseType - The base type
 * @returns The array type string (e.g., 'image[]')
 */
export function arrayOf(baseType: string): string {
  return `${baseType}[]`;
}

/**
 * Creates an optional type from a base type.
 *
 * @param baseType - The base type
 * @returns The optional type string (e.g., 'string?')
 */
export function optionalOf(baseType: string): string {
  return `${baseType}?`;
}

/**
 * Creates a union type from multiple types.
 *
 * @param types - The types to union
 * @returns The union type string (e.g., '(string|number)')
 */
export function unionOf(...types: string[]): string {
  return `(${types.join('|')})`;
}

/**
 * Creates an enum type from values.
 *
 * @param values - The enum values
 * @returns The enum type string (e.g., 'enum:red,green,blue')
 */
export function enumOf(...values: string[]): string {
  return `enum:${values.join(',')}`;
}

// =============================================================================
// TYPE GUARD HELPERS
// =============================================================================

/**
 * Type guard to check if a type is a primitive type.
 */
export function isPrimitiveType(type: string): type is PrimitiveType {
  return (PRIMITIVE_TYPES as readonly string[]).includes(type);
}

/**
 * Type guard to check if a type is a text type.
 */
export function isTextType(type: string): type is TextType {
  return (TEXT_TYPES as readonly string[]).includes(type);
}

/**
 * Type guard to check if a type is a numeric type.
 */
export function isNumericType(type: string): type is NumericType {
  return (NUMERIC_TYPES as readonly string[]).includes(type);
}

/**
 * Type guard to check if a type is a media type.
 */
export function isMediaType(type: string): type is MediaType {
  return (MEDIA_TYPES as readonly string[]).includes(type);
}

/**
 * Type guard to check if a type is a reference type.
 */
export function isReferenceType(type: string): type is ReferenceType {
  return (REFERENCE_TYPES as readonly string[]).includes(type);
}

/**
 * Type guard to check if a type is a temporal type.
 */
export function isTemporalType(type: string): type is TemporalType {
  return (TEMPORAL_TYPES as readonly string[]).includes(type);
}

/**
 * Type guard to check if a type is a spatial type.
 */
export function isSpatialType(type: string): type is SpatialType {
  return (SPATIAL_TYPES as readonly string[]).includes(type);
}

/**
 * Type guard to check if a type is a signal type.
 */
export function isSignalType(type: string): type is SignalType {
  return (SIGNAL_TYPES as readonly string[]).includes(type);
}
