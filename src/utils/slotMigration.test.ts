/**
 * StickerNest v4 - Slot Migration Utility Tests
 *
 * @vitest-environment node
 */

import { describe, it, expect } from 'vitest';
import type { SlotConnection } from '../types/hierarchy';
import type { SlotMigration, VersionMigrationMap } from '../types/slotMigration';
import {
  createMigrationKey,
  parseMigrationKey,
  findMigrationPath,
  resolveSlotId,
  isTypeCoercible,
  migrateConnections,
  summarizeMigration,
  formatMigrationSummary,
  validateMigration,
  validateMigrationMap,
} from './slotMigration';

// =============================================================================
// TEST FIXTURES
// =============================================================================

const createConnection = (
  id: string,
  fromNode: string,
  fromSlot: string,
  toNode: string,
  toSlot: string
): SlotConnection => ({
  id,
  from: { nodeId: fromNode, slotId: fromSlot },
  to: { nodeId: toNode, slotId: toSlot },
  enabled: true,
});

const sampleMigrations: VersionMigrationMap = {
  '1.0.0 -> 2.0.0': {
    slotRenames: { img: 'image', txt: 'text' },
    removedSlots: ['legacyData'],
    slotTypeChanges: {
      count: { from: 'string', to: 'number', coerce: true },
    },
    notes: 'Major refactoring of input slots',
  },
  '2.0.0 -> 3.0.0': {
    slotRenames: { image: 'visual' },
    addedRequiredSlots: ['dataSource'],
    slotTypeChanges: {
      config: { from: 'any', to: 'object', coerce: false },
    },
  },
};

// =============================================================================
// MIGRATION KEY TESTS
// =============================================================================

describe('createMigrationKey', () => {
  it('creates a valid migration key', () => {
    expect(createMigrationKey('1.0.0', '2.0.0')).toBe('1.0.0 -> 2.0.0');
  });

  it('handles prerelease versions', () => {
    expect(createMigrationKey('1.0.0-beta.1', '1.0.0')).toBe('1.0.0-beta.1 -> 1.0.0');
  });
});

describe('parseMigrationKey', () => {
  it('parses valid migration key', () => {
    const result = parseMigrationKey('1.0.0 -> 2.0.0');
    expect(result).toEqual({ from: '1.0.0', to: '2.0.0' });
  });

  it('handles extra whitespace', () => {
    const result = parseMigrationKey('1.0.0  ->  2.0.0');
    expect(result).toEqual({ from: '1.0.0', to: '2.0.0' });
  });

  it('returns null for invalid format', () => {
    expect(parseMigrationKey('1.0.0 to 2.0.0')).toBeNull();
    expect(parseMigrationKey('invalid')).toBeNull();
  });
});

describe('findMigrationPath', () => {
  it('finds direct migration path', () => {
    const path = findMigrationPath('1.0.0', '2.0.0', sampleMigrations);
    expect(path).toEqual(['1.0.0 -> 2.0.0']);
  });

  it('finds multi-step migration path', () => {
    const path = findMigrationPath('1.0.0', '3.0.0', sampleMigrations);
    expect(path).toEqual(['1.0.0 -> 2.0.0', '2.0.0 -> 3.0.0']);
  });

  it('returns empty for same version', () => {
    const path = findMigrationPath('1.0.0', '1.0.0', sampleMigrations);
    expect(path).toEqual([]);
  });

  it('returns empty for missing migration', () => {
    const path = findMigrationPath('1.0.0', '4.0.0', sampleMigrations);
    expect(path).toEqual([]);
  });
});

// =============================================================================
// SLOT ID RESOLUTION TESTS
// =============================================================================

describe('resolveSlotId', () => {
  it('resolves single rename', () => {
    const migrations: SlotMigration[] = [
      { slotRenames: { img: 'image' } },
    ];
    expect(resolveSlotId('img', migrations)).toBe('image');
  });

  it('chains multiple renames', () => {
    const migrations: SlotMigration[] = [
      { slotRenames: { img: 'image' } },
      { slotRenames: { image: 'visual' } },
    ];
    expect(resolveSlotId('img', migrations)).toBe('visual');
  });

  it('returns original ID if no renames', () => {
    const migrations: SlotMigration[] = [{ removedSlots: ['other'] }];
    expect(resolveSlotId('img', migrations)).toBe('img');
  });
});

// =============================================================================
// TYPE COERCION TESTS
// =============================================================================

describe('isTypeCoercible', () => {
  it('same type is always coercible', () => {
    expect(isTypeCoercible('string', 'string')).toBe(true);
    expect(isTypeCoercible('number', 'number')).toBe(true);
  });

  it('any target accepts everything', () => {
    expect(isTypeCoercible('string', 'any')).toBe(true);
    expect(isTypeCoercible('number', 'any')).toBe(true);
    expect(isTypeCoercible('object', 'any')).toBe(true);
  });

  it('number to string is coercible', () => {
    expect(isTypeCoercible('number', 'string')).toBe(true);
  });

  it('boolean to string is coercible', () => {
    expect(isTypeCoercible('boolean', 'string')).toBe(true);
  });

  it('incompatible types are not coercible', () => {
    expect(isTypeCoercible('string', 'number')).toBe(false);
    expect(isTypeCoercible('object', 'number')).toBe(false);
  });

  it('handles hierarchical types', () => {
    expect(isTypeCoercible('image', 'media')).toBe(true);
    expect(isTypeCoercible('video', 'media')).toBe(true);
    expect(isTypeCoercible('audio', 'media')).toBe(true);
  });
});

// =============================================================================
// MAIN MIGRATION TESTS
// =============================================================================

describe('migrateConnections', () => {
  it('handles same version (no migration)', () => {
    const connections = [createConnection('c1', 'n1', 'img', 'n2', 'input')];
    const result = migrateConnections('1.0.0', '1.0.0', sampleMigrations, connections);

    expect(result.success).toBe(true);
    expect(result.migrated).toHaveLength(1);
    expect(result.broken).toHaveLength(0);
    expect(result.migrated[0]).toBe(connections[0]);
  });

  it('handles slot renames', () => {
    const connections = [createConnection('c1', 'n1', 'img', 'n2', 'input')];
    const result = migrateConnections('1.0.0', '2.0.0', sampleMigrations, connections);

    expect(result.success).toBe(true);
    expect(result.migrated).toHaveLength(1);
    expect(result.migrated[0].from.slotId).toBe('image');
    expect(result.warnings.some((w) => w.includes("'img' -> 'image'"))).toBe(true);
  });

  it('breaks connections to removed slots', () => {
    const connections = [
      createConnection('c1', 'n1', 'legacyData', 'n2', 'input'),
    ];
    const result = migrateConnections('1.0.0', '2.0.0', sampleMigrations, connections);

    expect(result.success).toBe(false);
    expect(result.broken).toHaveLength(1);
    expect(result.migrated).toHaveLength(0);
    expect(result.warnings.some((w) => w.includes('legacyData'))).toBe(true);
  });

  it('handles multi-step migrations', () => {
    const connections = [createConnection('c1', 'n1', 'img', 'n2', 'input')];
    const result = migrateConnections('1.0.0', '3.0.0', sampleMigrations, connections);

    expect(result.migrated).toHaveLength(1);
    // img -> image -> visual
    expect(result.migrated[0].from.slotId).toBe('visual');
  });

  it('reports pending required slots', () => {
    const connections: SlotConnection[] = [];
    const result = migrateConnections('2.0.0', '3.0.0', sampleMigrations, connections);

    expect(result.pendingRequiredSlots).toContain('dataSource');
    expect(result.warnings.some((w) => w.includes('dataSource'))).toBe(true);
  });

  it('handles type changes with coercion', () => {
    const connections = [createConnection('c1', 'n1', 'count', 'n2', 'input')];
    const result = migrateConnections('1.0.0', '2.0.0', sampleMigrations, connections);

    expect(result.success).toBe(true);
    expect(result.migrated).toHaveLength(1);
    expect(result.warnings.some((w) => w.includes('coerced'))).toBe(true);
  });

  it('breaks connections on non-coercible type changes', () => {
    const connections = [createConnection('c1', 'n1', 'config', 'n2', 'input')];
    const result = migrateConnections('2.0.0', '3.0.0', sampleMigrations, connections, {
      autoCoerce: false,
    });

    expect(result.broken).toHaveLength(1);
  });

  it('preserves connections with no migration defined', () => {
    const connections = [createConnection('c1', 'n1', 'someSlot', 'n2', 'input')];
    const result = migrateConnections('1.0.0', '1.5.0', {}, connections);

    expect(result.success).toBe(true);
    expect(result.migrated).toHaveLength(1);
    expect(result.warnings.some((w) => w.includes('No migration path'))).toBe(true);
  });

  it('respects strict mode', () => {
    const connections = [createConnection('c1', 'n1', 'count', 'n2', 'input')];
    const result = migrateConnections('1.0.0', '2.0.0', sampleMigrations, connections, {
      strictMode: true,
    });

    expect(result.broken).toHaveLength(1);
  });
});

// =============================================================================
// SUMMARY TESTS
// =============================================================================

describe('summarizeMigration', () => {
  it('summarizes migration changes', () => {
    const summary = summarizeMigration('1.0.0', '2.0.0', sampleMigrations, 5);

    expect(summary.fromVersion).toBe('1.0.0');
    expect(summary.toVersion).toBe('2.0.0');
    expect(summary.changes.length).toBeGreaterThan(0);
    expect(summary.breakingChanges).toBeGreaterThanOrEqual(1); // removedSlots
    expect(summary.safeChanges).toBeGreaterThanOrEqual(2); // renames
  });

  it('includes all change types', () => {
    const summary = summarizeMigration('1.0.0', '3.0.0', sampleMigrations, 5);
    const changeTypes = summary.changes.map((c) => c.changeType);

    expect(changeTypes).toContain('renamed');
    expect(changeTypes).toContain('removed');
    expect(changeTypes).toContain('typeChanged');
    expect(changeTypes).toContain('added');
  });
});

describe('formatMigrationSummary', () => {
  it('produces readable output', () => {
    const summary = summarizeMigration('1.0.0', '2.0.0', sampleMigrations, 5);
    const formatted = formatMigrationSummary(summary);

    expect(formatted).toContain('Migration: 1.0.0 -> 2.0.0');
    expect(formatted).toContain('Changes:');
    expect(formatted).toMatch(/\[.\]/); // Contains severity indicators
  });
});

// =============================================================================
// VALIDATION TESTS
// =============================================================================

describe('validateMigration', () => {
  it('passes for valid migration', () => {
    const migration: SlotMigration = {
      slotRenames: { old: 'new' },
      removedSlots: ['deprecated'],
    };
    expect(validateMigration(migration)).toHaveLength(0);
  });

  it('detects self-rename', () => {
    const migration: SlotMigration = {
      slotRenames: { same: 'same' },
    };
    const errors = validateMigration(migration);
    expect(errors.some((e) => e.includes('renamed to itself'))).toBe(true);
  });

  it('detects duplicate rename targets', () => {
    const migration: SlotMigration = {
      slotRenames: { a: 'target', b: 'target' },
    };
    const errors = validateMigration(migration);
    expect(errors.some((e) => e.includes("Multiple slots renamed to 'target'"))).toBe(true);
  });

  it('detects slot both renamed and removed', () => {
    const migration: SlotMigration = {
      slotRenames: { slot: 'newSlot' },
      removedSlots: ['slot'],
    };
    const errors = validateMigration(migration);
    expect(errors.some((e) => e.includes('both renamed and removed'))).toBe(true);
  });

  it('detects invalid type change structure', () => {
    const migration: SlotMigration = {
      slotTypeChanges: {
        slot: { from: 'string', to: 'string', coerce: true },
      },
    };
    const errors = validateMigration(migration);
    expect(errors.some((e) => e.includes('same from/to'))).toBe(true);
  });
});

describe('validateMigrationMap', () => {
  it('validates all migrations in map', () => {
    const result = validateMigrationMap(sampleMigrations);
    // Our sample migrations should be valid
    expect(Object.keys(result)).toHaveLength(0);
  });

  it('detects invalid key format', () => {
    const migrations: VersionMigrationMap = {
      'invalid-key': { slotRenames: { a: 'b' } },
    };
    const result = validateMigrationMap(migrations);
    expect(result['invalid-key']).toBeDefined();
    expect(result['invalid-key'].some((e) => e.includes('Invalid migration key'))).toBe(true);
  });

  it('detects backward migration', () => {
    const migrations: VersionMigrationMap = {
      '2.0.0 -> 1.0.0': { slotRenames: { a: 'b' } },
    };
    const result = validateMigrationMap(migrations);
    expect(result['2.0.0 -> 1.0.0']).toBeDefined();
    expect(result['2.0.0 -> 1.0.0'].some((e) => e.includes('backwards'))).toBe(true);
  });
});
