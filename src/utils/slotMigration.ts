/**
 * StickerNest v4 - Slot Migration Utilities
 *
 * Utilities for migrating widget slot connections between versions.
 * Handles slot renames, type changes, removals, and additions.
 *
 * @module slotMigration
 * @version 1.0.0
 */

import type { SlotConnection, SlotDefinition } from '../types/hierarchy';
import type {
  SlotMigration,
  VersionMigrationMap,
  SlotMigrationResult,
  MigrationOptions,
  MigrationSummary,
  SlotChangeDescription,
  SlotCompatibilityCheck,
  SlotTypeChange,
} from '../types/slotMigration';
import {
  parseVersion,
  compareVersions,
  getMigrationPath,
} from '../types/version';

// =============================================================================
// VERSION KEY UTILITIES
// =============================================================================

/**
 * Creates a migration key from two versions.
 * Format: "fromVersion -> toVersion"
 */
export function createMigrationKey(fromVersion: string, toVersion: string): string {
  return `${fromVersion} -> ${toVersion}`;
}

/**
 * Parses a migration key into from/to versions.
 */
export function parseMigrationKey(key: string): { from: string; to: string } | null {
  const match = key.match(/^(.+?)\s*->\s*(.+)$/);
  if (!match) return null;
  return { from: match[1].trim(), to: match[2].trim() };
}

/**
 * Finds all migration keys that apply when going from one version to another.
 * Returns them in order of application.
 */
export function findMigrationPath(
  fromVersion: string,
  toVersion: string,
  migrations: VersionMigrationMap
): string[] {
  const result: string[] = [];

  // Check for direct migration
  const directKey = createMigrationKey(fromVersion, toVersion);
  if (migrations[directKey]) {
    return [directKey];
  }

  // Get all versions mentioned in migrations
  const versions = new Set<string>();
  for (const key of Object.keys(migrations)) {
    const parsed = parseMigrationKey(key);
    if (parsed) {
      versions.add(parsed.from);
      versions.add(parsed.to);
    }
  }

  // Build migration path through intermediate versions
  const sortedVersions = Array.from(versions).sort(compareVersions);
  const path = getMigrationPath(fromVersion, toVersion, sortedVersions);

  // Find migration keys for each step
  let current = fromVersion;
  for (const nextVersion of path) {
    const stepKey = createMigrationKey(current, nextVersion);
    if (migrations[stepKey]) {
      result.push(stepKey);
    }
    current = nextVersion;
  }

  return result;
}

// =============================================================================
// SLOT LOOKUP UTILITIES
// =============================================================================

/**
 * Finds a slot definition by ID, considering renames.
 */
export function findSlotById(
  slotId: string,
  slots: SlotDefinition[],
  renames?: Record<string, string>
): SlotDefinition | undefined {
  // Direct lookup
  const direct = slots.find((s) => s.id === slotId);
  if (direct) return direct;

  // Check if this ID was renamed
  if (renames) {
    const newId = renames[slotId];
    if (newId) {
      return slots.find((s) => s.id === newId);
    }
  }

  return undefined;
}

/**
 * Gets the new slot ID after applying all renames in a migration chain.
 */
export function resolveSlotId(
  originalId: string,
  migrations: SlotMigration[]
): string {
  let currentId = originalId;

  for (const migration of migrations) {
    if (migration.slotRenames && migration.slotRenames[currentId]) {
      currentId = migration.slotRenames[currentId];
    }
  }

  return currentId;
}

// =============================================================================
// TYPE COMPATIBILITY
// =============================================================================

/**
 * Default type compatibility rules.
 * These are common safe coercions.
 */
const DEFAULT_COERCIBLE_TYPES: Array<[string, string]> = [
  ['number', 'string'],     // Numbers can always become strings
  ['boolean', 'string'],    // Booleans can become strings
  ['any', 'string'],        // Any can become string
  ['any', 'number'],        // Any can become number (with parsing)
  ['any', 'boolean'],       // Any can become boolean
  ['url', 'string'],        // URLs are strings
  ['color', 'string'],      // Colors are strings
  ['trigger', 'any'],       // Triggers can go anywhere
];

/**
 * Checks if a type change can be automatically coerced.
 */
export function isTypeCoercible(from: string, to: string): boolean {
  if (from === to) return true;
  if (to === 'any') return true;

  for (const [coercibleFrom, coercibleTo] of DEFAULT_COERCIBLE_TYPES) {
    if (from === coercibleFrom && to === coercibleTo) {
      return true;
    }
  }

  // Check hierarchical types (e.g., 'image' is compatible with 'media')
  // This is a simplified check - full implementation would use portTypes.ts
  const typeHierarchy: Record<string, string[]> = {
    media: ['image', 'video', 'audio'],
    visual: ['sprite', 'model', 'image'],
    data: ['string', 'number', 'boolean', 'object', 'array'],
  };

  for (const [parent, children] of Object.entries(typeHierarchy)) {
    if (to === parent && children.includes(from)) {
      return true;
    }
  }

  return false;
}

/**
 * Checks compatibility of a connection after migration.
 */
export function checkSlotCompatibility(
  connection: SlotConnection,
  fromSlotDef: SlotDefinition | undefined,
  toSlotDef: SlotDefinition | undefined,
  migration: SlotMigration
): SlotCompatibilityCheck {
  // Slot was removed
  if (!toSlotDef) {
    return {
      compatible: false,
      reason: `Slot was removed in this version`,
      canCoerce: false,
    };
  }

  // Slot direction changed
  if (fromSlotDef && migration.directionChanges?.[fromSlotDef.id]) {
    return {
      compatible: false,
      reason: `Slot direction changed from ${fromSlotDef.direction} to ${migration.directionChanges[fromSlotDef.id]}`,
      canCoerce: false,
    };
  }

  // Check type changes
  const typeChange = migration.slotTypeChanges?.[fromSlotDef?.id ?? ''];
  if (typeChange) {
    if (typeChange.coerce) {
      return {
        compatible: true,
        canCoerce: true,
        coercionHint: typeChange.coercionHint,
      };
    } else {
      return {
        compatible: false,
        reason: `Type changed from ${typeChange.from} to ${typeChange.to} and cannot be automatically coerced`,
        canCoerce: false,
      };
    }
  }

  // Check if types are still compatible
  if (fromSlotDef && fromSlotDef.type !== toSlotDef.type) {
    const canCoerce = isTypeCoercible(fromSlotDef.type, toSlotDef.type);
    return {
      compatible: canCoerce,
      reason: canCoerce
        ? undefined
        : `Type changed from ${fromSlotDef.type} to ${toSlotDef.type}`,
      canCoerce,
    };
  }

  return {
    compatible: true,
    canCoerce: false,
  };
}

// =============================================================================
// MAIN MIGRATION FUNCTION
// =============================================================================

/**
 * Migrates connections from one widget version to another.
 *
 * @param oldVersion - The version the connections were created for
 * @param newVersion - The version to migrate to
 * @param migrations - The migration map from the manifest
 * @param connections - The current connections to migrate
 * @param options - Migration options
 * @returns Migration result with migrated, broken connections and warnings
 *
 * @example
 * const result = migrateConnections(
 *   '1.0.0',
 *   '2.0.0',
 *   manifest.migrations ?? {},
 *   existingConnections
 * );
 *
 * if (result.broken.length > 0) {
 *   console.warn('Some connections were broken:', result.warnings);
 * }
 *
 * // Use result.migrated as the new connections
 */
export function migrateConnections(
  oldVersion: string,
  newVersion: string,
  migrations: VersionMigrationMap,
  connections: SlotConnection[],
  options: MigrationOptions = {}
): SlotMigrationResult {
  const {
    autoCoerce = true,
    strictMode = false,
    verbose = true,
  } = options;

  const result: SlotMigrationResult = {
    migrated: [],
    broken: [],
    warnings: [],
    pendingRequiredSlots: [],
    success: true,
    fromVersion: oldVersion,
    toVersion: newVersion,
  };

  // Same version - no migration needed
  if (compareVersions(oldVersion, newVersion) === 0) {
    result.migrated = [...connections];
    return result;
  }

  // Find the migration path
  const migrationPath = findMigrationPath(oldVersion, newVersion, migrations);

  if (migrationPath.length === 0) {
    // No migrations defined - assume connections are compatible
    if (verbose) {
      result.warnings.push(
        `No migration path found from ${oldVersion} to ${newVersion}. Connections preserved as-is.`
      );
    }
    result.migrated = [...connections];
    return result;
  }

  // Collect all migrations we'll apply
  const applicableMigrations: SlotMigration[] = migrationPath.map(
    (key) => migrations[key]
  );

  // Build cumulative rename map
  const allRenames: Record<string, string> = {};
  const allRemovedSlots = new Set<string>();
  const allTypeChanges: Record<string, SlotTypeChange> = {};

  for (const migration of applicableMigrations) {
    // Accumulate renames (chain them)
    if (migration.slotRenames) {
      for (const [oldId, newId] of Object.entries(migration.slotRenames)) {
        // If we already have a rename for this slot, chain it
        const finalOldId = Object.keys(allRenames).find(
          (k) => allRenames[k] === oldId
        ) || oldId;
        allRenames[finalOldId] = newId;
      }
    }

    // Accumulate removals
    if (migration.removedSlots) {
      for (const slotId of migration.removedSlots) {
        allRemovedSlots.add(slotId);
      }
    }

    // Accumulate type changes
    if (migration.slotTypeChanges) {
      Object.assign(allTypeChanges, migration.slotTypeChanges);
    }

    // Collect required slots
    if (migration.addedRequiredSlots) {
      result.pendingRequiredSlots.push(...migration.addedRequiredSlots);
    }
  }

  // Process each connection
  for (const connection of connections) {
    const fromSlotId = connection.from.slotId;
    const toSlotId = connection.to.slotId;

    // Check if either end was removed
    if (allRemovedSlots.has(fromSlotId) || allRemovedSlots.has(toSlotId)) {
      result.broken.push(connection);
      if (verbose) {
        const removedSlot = allRemovedSlots.has(fromSlotId)
          ? fromSlotId
          : toSlotId;
        result.warnings.push(
          `Connection broken: slot '${removedSlot}' was removed`
        );
      }
      continue;
    }

    // Apply renames to get new slot IDs
    const newFromSlotId = allRenames[fromSlotId] || fromSlotId;
    const newToSlotId = allRenames[toSlotId] || toSlotId;

    // Check type changes
    const fromTypeChange = allTypeChanges[fromSlotId];
    const toTypeChange = allTypeChanges[toSlotId];

    let connectionBroken = false;

    if (fromTypeChange && !fromTypeChange.coerce && !autoCoerce) {
      connectionBroken = true;
      if (verbose) {
        result.warnings.push(
          `Connection broken: slot '${fromSlotId}' type changed from ${fromTypeChange.from} to ${fromTypeChange.to}`
        );
      }
    }

    if (toTypeChange && !toTypeChange.coerce && !autoCoerce) {
      connectionBroken = true;
      if (verbose) {
        result.warnings.push(
          `Connection broken: slot '${toSlotId}' type changed from ${toTypeChange.from} to ${toTypeChange.to}`
        );
      }
    }

    if (strictMode && (fromTypeChange || toTypeChange)) {
      connectionBroken = true;
      if (verbose) {
        result.warnings.push(
          `Connection broken (strict mode): type changes detected`
        );
      }
    }

    if (connectionBroken) {
      result.broken.push(connection);
      continue;
    }

    // Create migrated connection
    const migratedConnection: SlotConnection = {
      ...connection,
      from: {
        ...connection.from,
        slotId: newFromSlotId,
      },
      to: {
        ...connection.to,
        slotId: newToSlotId,
      },
    };

    // Add coercion warnings
    if (fromTypeChange?.coerce && verbose) {
      result.warnings.push(
        `Slot '${fromSlotId}' type coerced: ${fromTypeChange.from} -> ${fromTypeChange.to}${
          fromTypeChange.coercionHint ? ` (${fromTypeChange.coercionHint})` : ''
        }`
      );
    }

    if (toTypeChange?.coerce && verbose) {
      result.warnings.push(
        `Slot '${toSlotId}' type coerced: ${toTypeChange.from} -> ${toTypeChange.to}${
          toTypeChange.coercionHint ? ` (${toTypeChange.coercionHint})` : ''
        }`
      );
    }

    // Add rename info
    if (newFromSlotId !== fromSlotId && verbose) {
      result.warnings.push(
        `Slot renamed: '${fromSlotId}' -> '${newFromSlotId}'`
      );
    }

    if (newToSlotId !== toSlotId && verbose) {
      result.warnings.push(`Slot renamed: '${toSlotId}' -> '${newToSlotId}'`);
    }

    result.migrated.push(migratedConnection);
  }

  // Add warnings for pending required slots
  if (result.pendingRequiredSlots.length > 0 && verbose) {
    result.warnings.push(
      `New required slots need attention: ${result.pendingRequiredSlots.join(', ')}`
    );
  }

  result.success = result.broken.length === 0;

  return result;
}

// =============================================================================
// MIGRATION SUMMARY UTILITIES
// =============================================================================

/**
 * Generates a human-readable summary of migration changes.
 */
export function summarizeMigration(
  fromVersion: string,
  toVersion: string,
  migrations: VersionMigrationMap,
  connectionCount: number
): MigrationSummary {
  const changes: SlotChangeDescription[] = [];
  let breakingChanges = 0;
  let safeChanges = 0;

  const migrationPath = findMigrationPath(fromVersion, toVersion, migrations);

  for (const key of migrationPath) {
    const migration = migrations[key];

    // Renames (safe)
    if (migration.slotRenames) {
      for (const [oldId, newId] of Object.entries(migration.slotRenames)) {
        changes.push({
          slotId: oldId,
          changeType: 'renamed',
          oldValue: oldId,
          newValue: newId,
          affectedConnections: 0, // Would need actual connections to calculate
          severity: 'info',
        });
        safeChanges++;
      }
    }

    // Removals (breaking)
    if (migration.removedSlots) {
      for (const slotId of migration.removedSlots) {
        changes.push({
          slotId,
          changeType: 'removed',
          affectedConnections: 0,
          severity: 'error',
        });
        breakingChanges++;
      }
    }

    // Type changes
    if (migration.slotTypeChanges) {
      for (const [slotId, change] of Object.entries(migration.slotTypeChanges)) {
        changes.push({
          slotId,
          changeType: 'typeChanged',
          oldValue: change.from,
          newValue: change.to,
          affectedConnections: 0,
          severity: change.coerce ? 'warning' : 'error',
        });
        if (change.coerce) {
          safeChanges++;
        } else {
          breakingChanges++;
        }
      }
    }

    // Cardinality changes (warning)
    if (migration.cardinalityChanges) {
      for (const [slotId, newCardinality] of Object.entries(
        migration.cardinalityChanges
      )) {
        changes.push({
          slotId,
          changeType: 'cardinalityChanged',
          newValue: newCardinality,
          affectedConnections: 0,
          severity: 'warning',
        });
        safeChanges++;
      }
    }

    // Direction changes (breaking)
    if (migration.directionChanges) {
      for (const [slotId, newDirection] of Object.entries(
        migration.directionChanges
      )) {
        changes.push({
          slotId,
          changeType: 'directionChanged',
          newValue: newDirection,
          affectedConnections: 0,
          severity: 'error',
        });
        breakingChanges++;
      }
    }

    // Added slots
    if (migration.addedRequiredSlots) {
      for (const slotId of migration.addedRequiredSlots) {
        changes.push({
          slotId,
          changeType: 'added',
          affectedConnections: 0,
          severity: 'warning',
        });
        safeChanges++;
      }
    }
  }

  return {
    fromVersion,
    toVersion,
    changes,
    breakingChanges,
    safeChanges,
    totalAffectedConnections: connectionCount,
  };
}

/**
 * Formats a migration summary for display.
 */
export function formatMigrationSummary(summary: MigrationSummary): string {
  const lines: string[] = [
    `Migration: ${summary.fromVersion} -> ${summary.toVersion}`,
    `Changes: ${summary.changes.length} total (${summary.breakingChanges} breaking, ${summary.safeChanges} safe)`,
    '',
  ];

  for (const change of summary.changes) {
    const icon =
      change.severity === 'error'
        ? '[!]'
        : change.severity === 'warning'
        ? '[~]'
        : '[i]';

    let description = '';
    switch (change.changeType) {
      case 'renamed':
        description = `Slot '${change.oldValue}' renamed to '${change.newValue}'`;
        break;
      case 'removed':
        description = `Slot '${change.slotId}' removed`;
        break;
      case 'typeChanged':
        description = `Slot '${change.slotId}' type: ${change.oldValue} -> ${change.newValue}`;
        break;
      case 'added':
        description = `New required slot '${change.slotId}'`;
        break;
      case 'cardinalityChanged':
        description = `Slot '${change.slotId}' cardinality -> ${change.newValue}`;
        break;
      case 'directionChanged':
        description = `Slot '${change.slotId}' direction -> ${change.newValue}`;
        break;
    }

    lines.push(`${icon} ${description}`);
  }

  return lines.join('\n');
}

// =============================================================================
// VALIDATION UTILITIES
// =============================================================================

/**
 * Validates a migration definition for common errors.
 */
export function validateMigration(migration: SlotMigration): string[] {
  const errors: string[] = [];

  // Check for conflicting renames
  if (migration.slotRenames) {
    const newIds = new Set<string>();
    for (const [oldId, newId] of Object.entries(migration.slotRenames)) {
      if (newIds.has(newId)) {
        errors.push(`Multiple slots renamed to '${newId}'`);
      }
      newIds.add(newId);

      if (oldId === newId) {
        errors.push(`Slot '${oldId}' renamed to itself`);
      }
    }
  }

  // Check for slots both renamed and removed
  if (migration.slotRenames && migration.removedSlots) {
    for (const removedSlot of migration.removedSlots) {
      if (migration.slotRenames[removedSlot]) {
        errors.push(
          `Slot '${removedSlot}' is both renamed and removed`
        );
      }
    }
  }

  // Check type changes have valid structure
  if (migration.slotTypeChanges) {
    for (const [slotId, change] of Object.entries(migration.slotTypeChanges)) {
      if (!change.from || !change.to) {
        errors.push(`Type change for '${slotId}' missing from/to`);
      }
      if (change.from === change.to) {
        errors.push(
          `Type change for '${slotId}' has same from/to: ${change.from}`
        );
      }
    }
  }

  return errors;
}

/**
 * Validates a complete migration map.
 */
export function validateMigrationMap(
  migrations: VersionMigrationMap
): Record<string, string[]> {
  const result: Record<string, string[]> = {};

  for (const [key, migration] of Object.entries(migrations)) {
    const parsed = parseMigrationKey(key);
    if (!parsed) {
      result[key] = [`Invalid migration key format: '${key}'`];
      continue;
    }

    if (compareVersions(parsed.from, parsed.to) >= 0) {
      result[key] = [
        `Migration key '${key}' goes backwards or is same version`,
      ];
      continue;
    }

    const errors = validateMigration(migration);
    if (errors.length > 0) {
      result[key] = errors;
    }
  }

  return result;
}

export default {
  createMigrationKey,
  parseMigrationKey,
  findMigrationPath,
  findSlotById,
  resolveSlotId,
  isTypeCoercible,
  checkSlotCompatibility,
  migrateConnections,
  summarizeMigration,
  formatMigrationSummary,
  validateMigration,
  validateMigrationMap,
};
