/**
 * StickerNest v5 - Platform Storage Adapter
 *
 * Provides a unified interface for key-value storage operations
 * that abstracts over different storage backends (localStorage,
 * sessionStorage, IndexedDB, etc.).
 *
 * @module platform/storage
 * @version 5.0.0
 */

import type { IStorageAdapter, StorageOptions } from '../types';

// ============================================================================
// LocalStorageAdapter
// ============================================================================

/**
 * LocalStorage implementation of the storage adapter
 */
export class LocalStorageAdapter implements IStorageAdapter {
  private prefix: string;

  constructor(prefix: string = 'stickernest') {
    this.prefix = prefix;
  }

  private getKey(key: string): string {
    return `${this.prefix}:${key}`;
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const raw = localStorage.getItem(this.getKey(key));
      if (!raw) return null;

      const entry = JSON.parse(raw);

      // Check TTL
      if (entry.expiresAt && Date.now() > entry.expiresAt) {
        await this.remove(key);
        return null;
      }

      return entry.value as T;
    } catch {
      return null;
    }
  }

  async set<T>(key: string, value: T, options?: StorageOptions): Promise<void> {
    try {
      const entry = {
        value,
        createdAt: Date.now(),
        expiresAt: options?.ttlMs ? Date.now() + options.ttlMs : null,
      };
      localStorage.setItem(this.getKey(key), JSON.stringify(entry));
    } catch (e) {
      console.error('[LocalStorageAdapter] Failed to set value:', e);
    }
  }

  async remove(key: string): Promise<void> {
    try {
      localStorage.removeItem(this.getKey(key));
    } catch {
      // Ignore errors
    }
  }

  async clear(): Promise<void> {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key?.startsWith(this.prefix + ':')) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach(key => localStorage.removeItem(key));
    } catch {
      // Ignore errors
    }
  }

  async exists(key: string): Promise<boolean> {
    return localStorage.getItem(this.getKey(key)) !== null;
  }

  async keys(prefix?: string): Promise<string[]> {
    const results: string[] = [];
    const fullPrefix = prefix
      ? `${this.prefix}:${prefix}`
      : this.prefix + ':';

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(fullPrefix)) {
        results.push(key.slice(this.prefix.length + 1));
      }
    }

    return results;
  }

  async getMany<T>(keys: string[]): Promise<Map<string, T | null>> {
    const results = new Map<string, T | null>();
    for (const key of keys) {
      results.set(key, await this.get<T>(key));
    }
    return results;
  }

  async setMany<T>(entries: Map<string, T>, options?: StorageOptions): Promise<void> {
    for (const [key, value] of Array.from(entries)) {
      await this.set(key, value, options);
    }
  }

  async removeMany(keys: string[]): Promise<void> {
    for (const key of keys) {
      await this.remove(key);
    }
  }
}

// ============================================================================
// SessionStorageAdapter
// ============================================================================

/**
 * SessionStorage implementation of the storage adapter
 */
export class SessionStorageAdapter implements IStorageAdapter {
  private prefix: string;

  constructor(prefix: string = 'stickernest') {
    this.prefix = prefix;
  }

  private getKey(key: string): string {
    return `${this.prefix}:${key}`;
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const raw = sessionStorage.getItem(this.getKey(key));
      if (!raw) return null;

      const entry = JSON.parse(raw);

      if (entry.expiresAt && Date.now() > entry.expiresAt) {
        await this.remove(key);
        return null;
      }

      return entry.value as T;
    } catch {
      return null;
    }
  }

  async set<T>(key: string, value: T, options?: StorageOptions): Promise<void> {
    try {
      const entry = {
        value,
        createdAt: Date.now(),
        expiresAt: options?.ttlMs ? Date.now() + options.ttlMs : null,
      };
      sessionStorage.setItem(this.getKey(key), JSON.stringify(entry));
    } catch (e) {
      console.error('[SessionStorageAdapter] Failed to set value:', e);
    }
  }

  async remove(key: string): Promise<void> {
    try {
      sessionStorage.removeItem(this.getKey(key));
    } catch {
      // Ignore errors
    }
  }

  async clear(): Promise<void> {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < sessionStorage.length; i++) {
        const key = sessionStorage.key(i);
        if (key?.startsWith(this.prefix + ':')) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach(key => sessionStorage.removeItem(key));
    } catch {
      // Ignore errors
    }
  }

  async exists(key: string): Promise<boolean> {
    return sessionStorage.getItem(this.getKey(key)) !== null;
  }

  async keys(prefix?: string): Promise<string[]> {
    const results: string[] = [];
    const fullPrefix = prefix
      ? `${this.prefix}:${prefix}`
      : this.prefix + ':';

    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (key?.startsWith(fullPrefix)) {
        results.push(key.slice(this.prefix.length + 1));
      }
    }

    return results;
  }

  async getMany<T>(keys: string[]): Promise<Map<string, T | null>> {
    const results = new Map<string, T | null>();
    for (const key of keys) {
      results.set(key, await this.get<T>(key));
    }
    return results;
  }

  async setMany<T>(entries: Map<string, T>, options?: StorageOptions): Promise<void> {
    for (const [key, value] of Array.from(entries)) {
      await this.set(key, value, options);
    }
  }

  async removeMany(keys: string[]): Promise<void> {
    for (const key of keys) {
      await this.remove(key);
    }
  }
}

// ============================================================================
// MemoryStorageAdapter
// ============================================================================

/**
 * In-memory implementation of the storage adapter
 * Useful for testing or when persistent storage is not available
 */
export class MemoryStorageAdapter implements IStorageAdapter {
  private store = new Map<string, { value: unknown; expiresAt: number | null }>();

  async get<T>(key: string): Promise<T | null> {
    const entry = this.store.get(key);
    if (!entry) return null;

    if (entry.expiresAt && Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }

    return entry.value as T;
  }

  async set<T>(key: string, value: T, options?: StorageOptions): Promise<void> {
    this.store.set(key, {
      value,
      expiresAt: options?.ttlMs ? Date.now() + options.ttlMs : null,
    });
  }

  async remove(key: string): Promise<void> {
    this.store.delete(key);
  }

  async clear(): Promise<void> {
    this.store.clear();
  }

  async exists(key: string): Promise<boolean> {
    return this.store.has(key);
  }

  async keys(prefix?: string): Promise<string[]> {
    const results: string[] = [];
    for (const key of Array.from(this.store.keys())) {
      if (!prefix || key.startsWith(prefix)) {
        results.push(key);
      }
    }
    return results;
  }

  async getMany<T>(keys: string[]): Promise<Map<string, T | null>> {
    const results = new Map<string, T | null>();
    for (const key of keys) {
      results.set(key, await this.get<T>(key));
    }
    return results;
  }

  async setMany<T>(entries: Map<string, T>, options?: StorageOptions): Promise<void> {
    for (const [key, value] of Array.from(entries)) {
      await this.set(key, value, options);
    }
  }

  async removeMany(keys: string[]): Promise<void> {
    for (const key of keys) {
      await this.remove(key);
    }
  }
}

// ============================================================================
// Default Export
// ============================================================================

let defaultAdapter: IStorageAdapter | null = null;

/**
 * Get the default storage adapter
 */
export function getStorageAdapter(): IStorageAdapter {
  if (!defaultAdapter) {
    defaultAdapter = new LocalStorageAdapter();
  }
  return defaultAdapter;
}

/**
 * Set the default storage adapter
 */
export function setStorageAdapter(adapter: IStorageAdapter): void {
  defaultAdapter = adapter;
}
