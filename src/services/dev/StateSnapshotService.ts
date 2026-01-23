/**
 * StickerNest v2 - State Snapshot Service
 * Captures, stores, and compares Zustand store state snapshots for time-travel debugging
 */

import { debug } from '../../utils/debug';

// ============================================
// Types
// ============================================

export interface StateSnapshot {
  id: string;
  timestamp: number;
  label?: string;
  stores: Record<string, unknown>;
  metadata: {
    route: string;
    trigger: 'manual' | 'auto' | 'error' | 'action';
    actionName?: string;
  };
}

export interface StateDiff {
  added: Record<string, unknown>;
  removed: Record<string, unknown>;
  changed: Record<string, { before: unknown; after: unknown }>;
  unchanged: string[];
}

export interface StoreDiff {
  storeName: string;
  diff: StateDiff;
  hasChanges: boolean;
}

export interface FullDiff {
  snapshotA: string;
  snapshotB: string;
  timestamp: number;
  stores: StoreDiff[];
  summary: {
    totalChanges: number;
    storesChanged: number;
    addedKeys: number;
    removedKeys: number;
    modifiedKeys: number;
  };
}

export interface StoreRegistry {
  name: string;
  getState: () => unknown;
  subscribe?: (callback: () => void) => () => void;
  category: 'core' | 'ui' | 'social' | 'ai' | 'spatial' | 'other';
}

// ============================================
// Store Categories
// ============================================

const STORE_CATEGORIES: Record<string, 'core' | 'ui' | 'social' | 'ai' | 'spatial' | 'other'> = {
  canvas: 'core',
  canvasEntity: 'core',
  canvasExtended: 'core',
  canvasHistory: 'core',
  canvasAppearance: 'core',
  sticker: 'core',
  widget: 'core',
  widgetState: 'core',
  selection: 'core',
  transform: 'core',
  layer: 'core',
  undoRedo: 'core',
  clipboard: 'core',
  tool: 'core',

  panels: 'ui',
  theme: 'ui',
  skin: 'ui',
  tabs: 'ui',
  propertiesDocker: 'ui',
  keyboardShortcuts: 'ui',
  hapticPreferences: 'ui',
  devicePreview: 'ui',
  viewportMode: 'ui',
  fullscreenPreview: 'ui',
  landing: 'ui',

  social: 'social',
  feed: 'social',
  follow: 'social',
  comments: 'social',
  directMessage: 'social',
  presence: 'social',
  collaboration: 'social',
  notification: 'social',

  aiMemory: 'ai',
  aiReflection: 'ai',
  aiDebug: 'ai',
  robotAI: 'ai',
  promptVersion: 'ai',
  generationMetrics: 'ai',

  spatialMode: 'spatial',
  spatialEnvironment: 'spatial',
  spatialSticker: 'spatial',
  collision: 'spatial',
  vrCrashRecovery: 'spatial',
  vrToolHub: 'spatial',
  gameObject: 'spatial',
};

// ============================================
// State Snapshot Service
// ============================================

class StateSnapshotServiceClass {
  private snapshots: StateSnapshot[] = [];
  private registeredStores: Map<string, StoreRegistry> = new Map();
  private maxSnapshots = 100;
  private autoSnapshotInterval: ReturnType<typeof setInterval> | null = null;
  private subscribers: Set<() => void> = new Set();

  constructor() {
    if (typeof window !== 'undefined' && import.meta.env.DEV) {
      debug.info('StateSnapshotService initialized');
    }
  }

  // ============================================
  // Store Registration
  // ============================================

  /**
   * Register a Zustand store for snapshot tracking
   */
  registerStore(name: string, getState: () => unknown, subscribe?: (callback: () => void) => () => void): void {
    const category = STORE_CATEGORIES[name] || 'other';
    this.registeredStores.set(name, { name, getState, subscribe, category });
    debug.info(`Registered store: ${name} (${category})`);
  }

  /**
   * Unregister a store
   */
  unregisterStore(name: string): void {
    this.registeredStores.delete(name);
  }

  /**
   * Get all registered stores
   */
  getRegisteredStores(): StoreRegistry[] {
    return Array.from(this.registeredStores.values());
  }

  /**
   * Get stores by category
   */
  getStoresByCategory(category: StoreRegistry['category']): StoreRegistry[] {
    return this.getRegisteredStores().filter(s => s.category === category);
  }

  // ============================================
  // Snapshot Capture
  // ============================================

  /**
   * Capture a snapshot of all registered stores
   */
  captureSnapshot(
    trigger: StateSnapshot['metadata']['trigger'] = 'manual',
    label?: string,
    actionName?: string
  ): StateSnapshot {
    const stores: Record<string, unknown> = {};

    this.registeredStores.forEach((store, name) => {
      try {
        const state = store.getState();
        // Deep clone to prevent mutation, filtering out functions
        stores[name] = this.cloneState(state);
      } catch (err) {
        debug.warn(`Failed to capture state for store: ${name}`, err);
        stores[name] = { _error: 'Failed to capture state' };
      }
    });

    const snapshot: StateSnapshot = {
      id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      timestamp: Date.now(),
      label,
      stores,
      metadata: {
        route: typeof window !== 'undefined' ? window.location.pathname : '/',
        trigger,
        actionName,
      },
    };

    this.addSnapshot(snapshot);
    return snapshot;
  }

  /**
   * Deep clone state, filtering out functions and circular refs
   */
  private cloneState(obj: unknown, seen = new WeakSet()): unknown {
    if (obj === null || obj === undefined) return obj;
    if (typeof obj === 'function') return undefined;
    if (typeof obj !== 'object') return obj;

    // Handle circular references
    if (seen.has(obj as object)) return '[Circular]';
    seen.add(obj as object);

    // Handle special types
    if (obj instanceof Map) {
      const result: Record<string, unknown> = { _type: 'Map', _size: obj.size };
      obj.forEach((value, key) => {
        result[String(key)] = this.cloneState(value, seen);
      });
      return result;
    }

    if (obj instanceof Set) {
      return {
        _type: 'Set',
        _size: obj.size,
        _values: Array.from(obj).map(v => this.cloneState(v, seen)),
      };
    }

    if (obj instanceof Date) {
      return { _type: 'Date', _value: obj.toISOString() };
    }

    if (Array.isArray(obj)) {
      return obj.map(item => this.cloneState(item, seen));
    }

    // Regular object
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj)) {
      if (typeof value !== 'function') {
        result[key] = this.cloneState(value, seen);
      }
    }
    return result;
  }

  // ============================================
  // Snapshot Management
  // ============================================

  private addSnapshot(snapshot: StateSnapshot): void {
    this.snapshots.push(snapshot);

    // Trim old snapshots
    if (this.snapshots.length > this.maxSnapshots) {
      this.snapshots = this.snapshots.slice(-this.maxSnapshots);
    }

    this.notifySubscribers();
  }

  /**
   * Get all snapshots
   */
  getSnapshots(): StateSnapshot[] {
    return [...this.snapshots];
  }

  /**
   * Get snapshot by ID
   */
  getSnapshot(id: string): StateSnapshot | undefined {
    return this.snapshots.find(s => s.id === id);
  }

  /**
   * Get the most recent snapshot
   */
  getLatestSnapshot(): StateSnapshot | undefined {
    return this.snapshots[this.snapshots.length - 1];
  }

  /**
   * Clear all snapshots
   */
  clearSnapshots(): void {
    this.snapshots = [];
    this.notifySubscribers();
  }

  /**
   * Delete a specific snapshot
   */
  deleteSnapshot(id: string): void {
    this.snapshots = this.snapshots.filter(s => s.id !== id);
    this.notifySubscribers();
  }

  /**
   * Label a snapshot
   */
  labelSnapshot(id: string, label: string): void {
    const snapshot = this.snapshots.find(s => s.id === id);
    if (snapshot) {
      snapshot.label = label;
      this.notifySubscribers();
    }
  }

  // ============================================
  // State Diffing
  // ============================================

  /**
   * Compare two snapshots
   */
  diffSnapshots(snapshotAId: string, snapshotBId: string): FullDiff | null {
    const snapshotA = this.getSnapshot(snapshotAId);
    const snapshotB = this.getSnapshot(snapshotBId);

    if (!snapshotA || !snapshotB) {
      debug.warn('Cannot diff: snapshot not found');
      return null;
    }

    const storeDiffs: StoreDiff[] = [];
    let totalChanges = 0;
    let storesChanged = 0;
    let addedKeys = 0;
    let removedKeys = 0;
    let modifiedKeys = 0;

    // Get all store names from both snapshots
    const allStoreNames = new Set([
      ...Object.keys(snapshotA.stores),
      ...Object.keys(snapshotB.stores),
    ]);

    allStoreNames.forEach(storeName => {
      const stateA = snapshotA.stores[storeName] || {};
      const stateB = snapshotB.stores[storeName] || {};

      const diff = this.diffObjects(stateA, stateB);
      const hasChanges = Object.keys(diff.added).length > 0 ||
                         Object.keys(diff.removed).length > 0 ||
                         Object.keys(diff.changed).length > 0;

      storeDiffs.push({
        storeName,
        diff,
        hasChanges,
      });

      if (hasChanges) {
        storesChanged++;
        addedKeys += Object.keys(diff.added).length;
        removedKeys += Object.keys(diff.removed).length;
        modifiedKeys += Object.keys(diff.changed).length;
        totalChanges += addedKeys + removedKeys + modifiedKeys;
      }
    });

    return {
      snapshotA: snapshotAId,
      snapshotB: snapshotBId,
      timestamp: Date.now(),
      stores: storeDiffs,
      summary: {
        totalChanges,
        storesChanged,
        addedKeys,
        removedKeys,
        modifiedKeys,
      },
    };
  }

  /**
   * Diff two objects recursively
   */
  private diffObjects(objA: unknown, objB: unknown, path = ''): StateDiff {
    const diff: StateDiff = {
      added: {},
      removed: {},
      changed: {},
      unchanged: [],
    };

    const aIsObject = objA !== null && typeof objA === 'object' && !Array.isArray(objA);
    const bIsObject = objB !== null && typeof objB === 'object' && !Array.isArray(objB);

    if (!aIsObject && !bIsObject) {
      if (objA !== objB) {
        diff.changed[path || 'value'] = { before: objA, after: objB };
      }
      return diff;
    }

    const a = (aIsObject ? objA : {}) as Record<string, unknown>;
    const b = (bIsObject ? objB : {}) as Record<string, unknown>;

    const allKeys = new Set([...Object.keys(a), ...Object.keys(b)]);

    allKeys.forEach(key => {
      const fullPath = path ? `${path}.${key}` : key;
      const valueA = a[key];
      const valueB = b[key];

      if (!(key in a)) {
        diff.added[fullPath] = valueB;
      } else if (!(key in b)) {
        diff.removed[fullPath] = valueA;
      } else if (!this.deepEqual(valueA, valueB)) {
        diff.changed[fullPath] = { before: valueA, after: valueB };
      } else {
        diff.unchanged.push(fullPath);
      }
    });

    return diff;
  }

  /**
   * Deep equality check
   */
  private deepEqual(a: unknown, b: unknown): boolean {
    if (a === b) return true;
    if (a === null || b === null) return false;
    if (typeof a !== typeof b) return false;

    if (typeof a === 'object') {
      if (Array.isArray(a) && Array.isArray(b)) {
        if (a.length !== b.length) return false;
        return a.every((item, i) => this.deepEqual(item, b[i]));
      }

      const aKeys = Object.keys(a as object);
      const bKeys = Object.keys(b as object);
      if (aKeys.length !== bKeys.length) return false;

      return aKeys.every(key =>
        this.deepEqual(
          (a as Record<string, unknown>)[key],
          (b as Record<string, unknown>)[key]
        )
      );
    }

    return false;
  }

  // ============================================
  // Auto-Snapshot
  // ============================================

  /**
   * Start auto-capturing snapshots at interval
   */
  startAutoSnapshot(intervalMs = 5000): void {
    this.stopAutoSnapshot();
    this.autoSnapshotInterval = setInterval(() => {
      this.captureSnapshot('auto');
    }, intervalMs);
    debug.info(`Auto-snapshot started (${intervalMs}ms interval)`);
  }

  /**
   * Stop auto-capturing snapshots
   */
  stopAutoSnapshot(): void {
    if (this.autoSnapshotInterval) {
      clearInterval(this.autoSnapshotInterval);
      this.autoSnapshotInterval = null;
      debug.info('Auto-snapshot stopped');
    }
  }

  /**
   * Check if auto-snapshot is running
   */
  isAutoSnapshotRunning(): boolean {
    return this.autoSnapshotInterval !== null;
  }

  // ============================================
  // Subscriptions
  // ============================================

  /**
   * Subscribe to snapshot changes
   */
  subscribe(callback: () => void): () => void {
    this.subscribers.add(callback);
    return () => this.subscribers.delete(callback);
  }

  private notifySubscribers(): void {
    this.subscribers.forEach(cb => cb());
  }

  // ============================================
  // Export/Import
  // ============================================

  /**
   * Export snapshots as JSON
   */
  exportSnapshots(): string {
    return JSON.stringify({
      version: 1,
      exportedAt: new Date().toISOString(),
      snapshots: this.snapshots,
    }, null, 2);
  }

  /**
   * Import snapshots from JSON
   */
  importSnapshots(json: string): number {
    try {
      const data = JSON.parse(json);
      if (data.version !== 1 || !Array.isArray(data.snapshots)) {
        throw new Error('Invalid snapshot format');
      }

      const imported = data.snapshots as StateSnapshot[];
      this.snapshots = [...this.snapshots, ...imported];

      // Trim to max
      if (this.snapshots.length > this.maxSnapshots) {
        this.snapshots = this.snapshots.slice(-this.maxSnapshots);
      }

      this.notifySubscribers();
      return imported.length;
    } catch (err) {
      debug.error('Failed to import snapshots:', err);
      return 0;
    }
  }

  // ============================================
  // Utilities
  // ============================================

  /**
   * Get snapshot summary stats
   */
  getStats(): {
    totalSnapshots: number;
    registeredStores: number;
    oldestSnapshot: number | null;
    newestSnapshot: number | null;
    storeCategories: Record<string, number>;
  } {
    const categories: Record<string, number> = {};
    this.registeredStores.forEach(store => {
      categories[store.category] = (categories[store.category] || 0) + 1;
    });

    return {
      totalSnapshots: this.snapshots.length,
      registeredStores: this.registeredStores.size,
      oldestSnapshot: this.snapshots[0]?.timestamp || null,
      newestSnapshot: this.snapshots[this.snapshots.length - 1]?.timestamp || null,
      storeCategories: categories,
    };
  }
}

// Export singleton
export const StateSnapshotService = new StateSnapshotServiceClass();
export default StateSnapshotService;
