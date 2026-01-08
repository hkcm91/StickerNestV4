/**
 * StickerNest State Serialization Utilities
 *
 * Shared JSON serialization for Maps and Sets used in Zustand persist middleware.
 * Use these instead of defining local replacer/reviver functions in each store.
 */

import { createJSONStorage, type StateStorage } from 'zustand/middleware';

// ============================================================================
// JSON Reviver/Replacer
// ============================================================================

/**
 * Custom JSON reviver for Maps and Sets
 * Restores Map and Set objects from their serialized format
 */
export const jsonReviver = (_key: string, value: unknown): unknown => {
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;

    // Revive Maps from serialized format
    if (obj.__type === 'Map' && Array.isArray(obj.entries)) {
      return new Map(obj.entries as [unknown, unknown][]);
    }

    // Revive Sets from serialized format
    if (obj.__type === 'Set' && Array.isArray(obj.values)) {
      return new Set(obj.values);
    }
  }
  return value;
};

/**
 * Custom JSON replacer for Maps and Sets
 * Converts Map and Set to serializable format
 */
export const jsonReplacer = (_key: string, value: unknown): unknown => {
  // Convert Maps to serializable format
  if (value instanceof Map) {
    return {
      __type: 'Map',
      entries: Array.from(value.entries()),
    };
  }

  // Convert Sets to serializable format
  if (value instanceof Set) {
    return {
      __type: 'Set',
      values: Array.from(value),
    };
  }

  return value;
};

// ============================================================================
// Pre-configured Storage
// ============================================================================

/**
 * LocalStorage with Map/Set serialization support
 * Use this in persist middleware: { storage: mapStorage }
 */
export const mapStorage = createJSONStorage(() => localStorage, {
  reviver: jsonReviver,
  replacer: jsonReplacer,
});

/**
 * SessionStorage with Map/Set serialization support
 * Use for session-only persistence
 */
export const mapSessionStorage = createJSONStorage(() => sessionStorage, {
  reviver: jsonReviver,
  replacer: jsonReplacer,
});

/**
 * Create custom storage with Map/Set serialization
 * Useful for custom storage backends
 */
export const createMapStorage = (getStorage: () => StateStorage) =>
  createJSONStorage(getStorage, {
    reviver: jsonReviver,
    replacer: jsonReplacer,
  });

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Serialize a value with Map/Set support
 * Useful for manual serialization outside of Zustand
 */
export const serialize = (value: unknown): string => {
  return JSON.stringify(value, jsonReplacer);
};

/**
 * Deserialize a string with Map/Set support
 * Useful for manual deserialization outside of Zustand
 */
export const deserialize = <T>(json: string): T => {
  return JSON.parse(json, jsonReviver) as T;
};

/**
 * Deep clone an object with Map/Set support
 */
export const deepClone = <T>(value: T): T => {
  return deserialize<T>(serialize(value));
};
