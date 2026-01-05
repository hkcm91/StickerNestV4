/**
 * Canvas Store Serialization
 *
 * Custom JSON serialization for Maps and Sets used in persistence.
 */

import { createJSONStorage } from 'zustand/middleware';

// ==================
// JSON Serialization
// ==================

/** Custom JSON reviver for Maps and Sets */
export const jsonReviver = (_key: string, value: unknown) => {
  // Revive Maps from arrays
  if (value && typeof value === 'object' && (value as Record<string, unknown>).__type === 'Map') {
    return new Map((value as { entries: [string, unknown][] }).entries);
  }
  // Revive Sets from arrays
  if (value && typeof value === 'object' && (value as Record<string, unknown>).__type === 'Set') {
    return new Set((value as { values: unknown[] }).values);
  }
  return value;
};

/** Custom JSON replacer for Maps and Sets */
export const jsonReplacer = (_key: string, value: unknown) => {
  // Convert Maps to serializable format
  if (value instanceof Map) {
    return { __type: 'Map', entries: Array.from(value.entries()) };
  }
  // Convert Sets to serializable format
  if (value instanceof Set) {
    return { __type: 'Set', values: Array.from(value) };
  }
  return value;
};

/** Custom storage that handles Map serialization */
export const mapStorage = createJSONStorage(() => localStorage, {
  reviver: jsonReviver,
  replacer: jsonReplacer,
});
