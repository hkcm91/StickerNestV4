/**
 * StickerNest v2 - Manifest Types
 * Widget manifest structure for v2 widgets
 *
 * @version 2.1.0 - Added 7-category system with primary/secondary categories
 */

import type { WidgetKind, WidgetCapabilities, WidgetCategory } from './domain';
import type { WidgetCapabilityDeclaration } from './capabilities';
import type { SkinSlot } from './skin';
import type { WidgetStateSchema, StateFieldDefinition } from './widgetState';
import type { VersionMigrationMap } from './slotMigration';

// Re-export state schema types for convenience when working with widget manifests
export type { WidgetStateSchema, StateFieldDefinition };
// Re-export migration types for manifest consumers
export type { SlotMigration, VersionMigrationMap } from './slotMigration';

export interface WidgetManifest {
  id: string;
  name: string;
  version: string;
  kind: WidgetKind;
  entry: string;
  inputs: Record<string, WidgetInputSchema>;
  outputs: Record<string, WidgetOutputSchema>;
  capabilities: WidgetCapabilities;
  /** I/O capability declarations for AI wiring */
  io?: WidgetCapabilityDeclaration;
  assets?: string[];
  sandbox?: boolean;
  /** Widget description for AI context and search */
  description?: string;
  /**
   * Tags for search and discovery (max 10).
   * Freeform keywords that help users find the widget.
   * @example ['wiki', 'navigation', 'search', 'documentation']
   */
  tags?: string[];
  /** Author information */
  author?: string;
  /**
   * Primary widget category (required for v2.1+).
   * Determines where the widget appears in the store/library.
   * One of: 'display' | 'create' | 'data' | 'logic' | 'layout' | 'connect' | 'world'
   */
  category?: WidgetCategory;
  /**
   * Secondary widget category (optional).
   * Allows widget to appear in a second category for discovery.
   * @example A wiki editor might be category='create', secondaryCategory='data'
   */
  secondaryCategory?: WidgetCategory;
  /** Skin configuration */
  skin?: WidgetSkinManifest;
  /** Event declarations for broadcast routing */
  events?: {
    /** Events this widget emits */
    emits?: string[];
    /** Events this widget listens for */
    listens?: string[];
  };
  /**
   * Optional state schema for typed, validated widget state.
   * Defines all UI state fields, their types, defaults, and persistence levels.
   * Note: Widgets display data, they do not store data. State is for UI preferences only.
   * @see WidgetStateSchema for full schema structure
   */
  stateSchema?: WidgetStateSchema;
  /** Default size configuration */
  size?: WidgetSizeConfig;
  /** Content types this widget can handle from the Content Vault */
  contentTypes?: WidgetContentTypeDeclaration[];
  /**
   * Permissions required by this widget.
   * Third-party widgets must declare permissions they need.
   * Built-in widgets (stickernest.*) get full permissions by default.
   * @example ['social:read', 'social:write', 'storage:read']
   */
  permissions?: string[];
  /**
   * Slot migration rules between versions.
   * Defines how to migrate existing slot connections when upgrading.
   * Key format: "fromVersion -> toVersion" (e.g., "1.0.0 -> 2.0.0")
   *
   * @example
   * {
   *   '1.0.0 -> 2.0.0': {
   *     slotRenames: { 'img': 'image' },
   *     removedSlots: ['legacyField'],
   *     slotTypeChanges: {
   *       'count': { from: 'string', to: 'number', coerce: true }
   *     }
   *   }
   * }
   * @see VersionMigrationMap for full migration schema
   */
  migrations?: VersionMigrationMap;
}

/** Declaration of content types a widget can handle */
export interface WidgetContentTypeDeclaration {
  /** Content type slug: 'doc', 'recipe', 'character', etc. */
  type: string;
  /** What the widget can do with this content */
  capabilities: ('view' | 'edit' | 'create')[];
  /** Optional display name override for this widget's context */
  displayName?: string;
  /** Optional schema ID for custom content structures */
  schemaId?: string;
}

/** Widget size configuration in manifest */
export interface WidgetSizeConfig {
  /** Default width in pixels */
  width?: number;
  /** Default height in pixels */
  height?: number;
  /** Minimum width */
  minWidth?: number;
  /** Minimum height */
  minHeight?: number;
  /** Maximum width */
  maxWidth?: number;
  /** Maximum height */
  maxHeight?: number;
  /** Aspect ratio to maintain (e.g., 16/9, 1, 4/3) */
  aspectRatio?: number;
  /** Whether to allow free resizing or lock to aspect ratio */
  lockAspectRatio?: boolean;
  /** Scale mode: how content scales when widget is resized */
  scaleMode?: 'crop' | 'scale' | 'stretch' | 'contain';
}

/** Widget skin configuration in manifest */
export interface WidgetSkinManifest {
  /** Skin slots this widget exposes for customization */
  slots?: SkinSlot[];
  /** Default skin ID to apply (if different from global) */
  defaultSkin?: string;
  /** Whether widget supports theming */
  themeable?: boolean;
  /** CSS variables the widget uses */
  usesVariables?: string[];
}

/**
 * Schema definition for a widget input port.
 * Inputs receive data from other widgets or the pipeline system.
 */
export interface WidgetInputSchema {
  /**
   * The data type this input accepts.
   * For backward compatibility, this can be any string type identifier.
   */
  type: string;
  /**
   * Optional semantic port type from the port type system.
   * Uses the hierarchical type system defined in portTypes.ts for richer
   * type checking and "lego snap" compatibility (e.g., 'image', 'color', 'trigger').
   * When specified, enables advanced port compatibility checking.
   * @see portTypes.ts for available semantic types
   */
  portType?: string;
  /** Human-readable description of what this input accepts */
  description?: string;
  /** Whether this input must be connected for the widget to function */
  required?: boolean;
  /** Default value used when input is not connected */
  default?: any;
}

/**
 * Schema definition for a widget output port.
 * Outputs emit data to other widgets or the pipeline system.
 */
export interface WidgetOutputSchema {
  /**
   * The data type this output produces.
   * For backward compatibility, this can be any string type identifier.
   */
  type: string;
  /**
   * Optional semantic port type from the port type system.
   * Uses the hierarchical type system defined in portTypes.ts for richer
   * type checking and "lego snap" compatibility (e.g., 'image', 'color', 'trigger').
   * When specified, enables advanced port compatibility checking.
   * @see portTypes.ts for available semantic types
   */
  portType?: string;
  /** Human-readable description of what this output produces */
  description?: string;
}

export interface WidgetBundle {
  manifest: WidgetManifest;
  files: WidgetBundleFile[];
}

export interface WidgetBundleFile {
  path: string;
  content: string;
  type: 'js' | 'tsx' | 'html' | 'css' | 'json' | 'asset';
}

export interface WidgetMetadata {
  widgetId: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
  isOfficial: boolean;
  isAIGenerated: boolean;
  /** For AI-generated widgets: the inline HTML content */
  generatedHtml?: string;
}
