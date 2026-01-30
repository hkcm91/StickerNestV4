/**
 * StickerNest v4 - Slot Migration Types
 *
 * Types for slot versioning and migration support.
 * When widget slots change between versions, these types define
 * how to migrate existing connections without breaking them.
 *
 * Core Principles:
 * - Slot IDs are STABLE identifiers that never change
 * - Slot names are display strings that can change
 * - Migrations define how to transform connections between versions
 *
 * @module slotMigration
 * @version 1.0.0
 */

import type { SlotConnection, SlotDefinition } from './hierarchy';

// =============================================================================
// SLOT TYPE CHANGE DEFINITION
// =============================================================================

/**
 * Describes how a slot's type changed between versions.
 * Used to determine if connections can be automatically migrated.
 */
export interface SlotTypeChange {
  /** The original slot type */
  from: string;
  /** The new slot type */
  to: string;
  /**
   * Whether the type change can be automatically coerced.
   * If true, existing connections will be preserved with type coercion.
   * If false, connections must be broken and user warned.
   *
   * @example
   * // Safe coercion: number -> string (can stringify)
   * { from: 'number', to: 'string', coerce: true }
   *
   * @example
   * // Unsafe: string -> number (may fail parsing)
   * { from: 'string', to: 'number', coerce: false }
   */
  coerce: boolean;
  /**
   * Optional coercion function name or expression.
   * Used when coerce is true to describe HOW to coerce.
   * @example 'toString', 'parseInt', 'JSON.parse'
   */
  coercionHint?: string;
}

// =============================================================================
// SLOT MIGRATION DEFINITION
// =============================================================================

/**
 * Defines the migration rules for slots between two versions.
 * Each migration describes what changed and how to handle it.
 */
export interface SlotMigration {
  /**
   * Slot ID renames: maps old slot ID to new slot ID.
   * The slot itself continues to exist with same semantics,
   * just under a different identifier.
   *
   * @example
   * // Renamed 'img' slot to 'image' for clarity
   * { 'img': 'image' }
   */
  slotRenames?: Record<string, string>;

  /**
   * Slot type changes: describes how slot types changed.
   * Used to determine if existing connections can be preserved.
   *
   * @example
   * {
   *   'imageUrl': { from: 'string', to: 'url', coerce: true },
   *   'count': { from: 'any', to: 'number', coerce: false }
   * }
   */
  slotTypeChanges?: Record<string, SlotTypeChange>;

  /**
   * Slots that were removed in this version.
   * Connections to these slots will be broken with a warning.
   *
   * @example
   * // Removed deprecated 'legacyData' slot
   * ['legacyData', 'oldConfig']
   */
  removedSlots?: string[];

  /**
   * New required slots added in this version.
   * Users should be prompted to fill these for widget to function.
   *
   * @example
   * // Added required 'dataSource' input
   * ['dataSource']
   */
  addedRequiredSlots?: string[];

  /**
   * Slots whose cardinality changed.
   * Maps slot ID to new cardinality.
   *
   * @example
   * // 'items' slot now accepts multiple connections
   * { 'items': 'multiple' }
   */
  cardinalityChanges?: Record<string, 'single' | 'optional' | 'multiple'>;

  /**
   * Slots whose direction changed (rare, usually a major rewrite).
   * Maps slot ID to new direction.
   *
   * @example
   * // 'data' slot changed from output to input
   * { 'data': 'input' }
   */
  directionChanges?: Record<string, 'input' | 'output'>;

  /**
   * Human-readable notes about this migration.
   * Displayed to users when upgrading widgets.
   */
  notes?: string;
}

// =============================================================================
// VERSION MIGRATION MAP
// =============================================================================

/**
 * Maps version transitions to their migration rules.
 * Key format: "fromVersion -> toVersion" (with arrow and spaces)
 *
 * @example
 * {
 *   '1.0.0 -> 2.0.0': {
 *     slotRenames: { 'img': 'image' },
 *     removedSlots: ['legacyField']
 *   },
 *   '2.0.0 -> 3.0.0': {
 *     slotTypeChanges: { 'count': { from: 'string', to: 'number', coerce: true } }
 *   }
 * }
 */
export type VersionMigrationMap = Record<string, SlotMigration>;

// =============================================================================
// MIGRATION RESULT
// =============================================================================

/**
 * Result of attempting to migrate connections between versions.
 */
export interface SlotMigrationResult {
  /**
   * Connections that were successfully migrated.
   * These maintain their semantic meaning in the new version.
   */
  migrated: SlotConnection[];

  /**
   * Connections that could not be migrated and are now broken.
   * The widget may not function correctly without these.
   */
  broken: SlotConnection[];

  /**
   * Warnings generated during migration.
   * Informational messages about changes that may affect behavior.
   *
   * @example
   * [
   *   "Slot 'legacyData' was removed. 2 connections were broken.",
   *   "Slot 'count' type changed from string to number. Coercion applied.",
   *   "New required slot 'dataSource' needs to be connected."
   * ]
   */
  warnings: string[];

  /**
   * New required slots that need user attention.
   * Widget may not function until these are connected.
   */
  pendingRequiredSlots: string[];

  /**
   * Whether the migration completed successfully.
   * False if there were critical errors that prevented migration.
   */
  success: boolean;

  /**
   * The version we migrated from.
   */
  fromVersion: string;

  /**
   * The version we migrated to.
   */
  toVersion: string;
}

// =============================================================================
// MIGRATION CONTEXT
// =============================================================================

/**
 * Context passed to migration functions for additional information.
 */
export interface MigrationContext {
  /** The widget's unique instance ID */
  widgetId: string;
  /** The widget definition ID (from manifest) */
  widgetDefId: string;
  /** Current slot definitions (from new manifest) */
  newSlots: SlotDefinition[];
  /** Previous slot definitions (if available) */
  oldSlots?: SlotDefinition[];
  /** Whether to apply coercions automatically */
  autoCoerce: boolean;
  /** Whether to be strict about type changes */
  strictMode: boolean;
}

// =============================================================================
// SLOT COMPATIBILITY
// =============================================================================

/**
 * Result of checking if a slot connection is still valid after migration.
 */
export interface SlotCompatibilityCheck {
  /** Whether the connection is compatible */
  compatible: boolean;
  /** Reason if not compatible */
  reason?: string;
  /** Whether coercion can make it compatible */
  canCoerce: boolean;
  /** The coercion hint if applicable */
  coercionHint?: string;
}

// =============================================================================
// HELPER TYPES
// =============================================================================

/**
 * Describes a single slot change for reporting purposes.
 */
export interface SlotChangeDescription {
  slotId: string;
  changeType: 'renamed' | 'typeChanged' | 'removed' | 'added' | 'cardinalityChanged' | 'directionChanged';
  oldValue?: string;
  newValue?: string;
  affectedConnections: number;
  severity: 'info' | 'warning' | 'error';
}

/**
 * Summary of all changes in a migration.
 */
export interface MigrationSummary {
  fromVersion: string;
  toVersion: string;
  changes: SlotChangeDescription[];
  breakingChanges: number;
  safeChanges: number;
  totalAffectedConnections: number;
}

/**
 * Options for the migration function.
 */
export interface MigrationOptions {
  /** Whether to apply type coercions automatically (default: true) */
  autoCoerce?: boolean;
  /** Whether to be strict about type mismatches (default: false) */
  strictMode?: boolean;
  /** Whether to include detailed warnings (default: true) */
  verbose?: boolean;
  /** Custom type compatibility checker */
  typeChecker?: (from: string, to: string) => boolean;
}

export default {
  // Types are exported above, this default export is for documentation
};
