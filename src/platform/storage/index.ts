/**
 * StickerNest v5 - Platform Storage Module
 *
 * Exports storage adapters for key-value persistence.
 *
 * @module platform/storage
 * @version 5.0.0
 */

export {
  LocalStorageAdapter,
  SessionStorageAdapter,
  MemoryStorageAdapter,
  getStorageAdapter,
  setStorageAdapter,
} from './StorageAdapter';

// Re-export types for convenience
export type {
  IStorageAdapter,
  StorageOptions,
} from '../types';
