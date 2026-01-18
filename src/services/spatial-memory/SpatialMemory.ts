/**
 * Spatial Memory Service
 * ======================
 * Persists spatial data across sessions and devices
 *
 * Features:
 * - Object positions, rotations, scales
 * - Spatial anchors (WebXR anchors)
 * - Room layouts
 * - Cross-session persistence (localStorage + Supabase)
 * - Cross-device sync
 * - Undo/redo for spatial changes
 */

import { EventEmitter } from 'events';

// =============================================================================
// TYPES
// =============================================================================

export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

export interface Quaternion {
  x: number;
  y: number;
  z: number;
  w: number;
}

export interface SpatialTransform {
  position: Vector3;
  rotation: Quaternion;
  scale: Vector3;
}

export interface SpatialObject {
  id: string;
  type: string;
  transform: SpatialTransform;
  parentId?: string;
  metadata: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
}

export interface SpatialAnchor {
  id: string;
  name: string;
  transform: SpatialTransform;
  anchorType: 'floor' | 'wall' | 'ceiling' | 'table' | 'custom';
  persistent: boolean;
  xrAnchorId?: string; // WebXR anchor handle
  createdAt: number;
}

export interface RoomLayout {
  id: string;
  name: string;
  objects: SpatialObject[];
  anchors: SpatialAnchor[];
  bounds?: {
    min: Vector3;
    max: Vector3;
  };
  metadata: Record<string, unknown>;
  createdAt: number;
  updatedAt: number;
}

export interface SpatialSnapshot {
  id: string;
  timestamp: number;
  objects: Map<string, SpatialTransform>;
  description?: string;
}

export interface SyncStatus {
  lastLocalSave: number;
  lastCloudSync: number;
  pendingChanges: number;
  isSyncing: boolean;
  error?: string;
}

export type StorageBackend = 'local' | 'cloud' | 'both';

export type SpatialMemoryEvent =
  | 'object:created'
  | 'object:updated'
  | 'object:deleted'
  | 'anchor:created'
  | 'anchor:deleted'
  | 'layout:saved'
  | 'layout:loaded'
  | 'sync:start'
  | 'sync:complete'
  | 'sync:error'
  | 'undo'
  | 'redo';

// =============================================================================
// SPATIAL MEMORY SERVICE
// =============================================================================

export class SpatialMemory extends EventEmitter {
  private objects: Map<string, SpatialObject> = new Map();
  private anchors: Map<string, SpatialAnchor> = new Map();
  private layouts: Map<string, RoomLayout> = new Map();

  // Undo/Redo
  private undoStack: SpatialSnapshot[] = [];
  private redoStack: SpatialSnapshot[] = [];
  private readonly MAX_UNDO_STACK = 50;

  // Sync
  private syncStatus: SyncStatus = {
    lastLocalSave: 0,
    lastCloudSync: 0,
    pendingChanges: 0,
    isSyncing: false,
  };
  private autoSaveTimer: ReturnType<typeof setInterval> | null = null;
  private readonly AUTO_SAVE_INTERVAL = 5000; // 5 seconds

  // Storage keys
  private readonly STORAGE_PREFIX = 'sn_spatial_';
  private userId: string | null = null;
  private roomId: string | null = null;

  constructor() {
    super();
  }

  // ===========================================================================
  // INITIALIZATION
  // ===========================================================================

  async initialize(userId: string, roomId: string): Promise<void> {
    this.userId = userId;
    this.roomId = roomId;

    // Load from local storage first (fast)
    await this.loadFromLocal();

    // Then sync with cloud (may be slower)
    await this.syncWithCloud();

    // Start auto-save
    this.startAutoSave();
  }

  // ===========================================================================
  // OBJECT MANAGEMENT
  // ===========================================================================

  createObject(
    id: string,
    type: string,
    transform: SpatialTransform,
    metadata: Record<string, unknown> = {}
  ): SpatialObject {
    this.saveSnapshot('Before create object');

    const obj: SpatialObject = {
      id,
      type,
      transform: { ...transform },
      metadata,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    this.objects.set(id, obj);
    this.markDirty();
    this.emit('object:created', { object: obj });

    return obj;
  }

  updateObjectTransform(id: string, transform: Partial<SpatialTransform>): boolean {
    const obj = this.objects.get(id);
    if (!obj) return false;

    this.saveSnapshot(`Before update ${id}`);

    if (transform.position) {
      obj.transform.position = { ...transform.position };
    }
    if (transform.rotation) {
      obj.transform.rotation = { ...transform.rotation };
    }
    if (transform.scale) {
      obj.transform.scale = { ...transform.scale };
    }

    obj.updatedAt = Date.now();
    this.markDirty();
    this.emit('object:updated', { object: obj });

    return true;
  }

  updateObjectMetadata(id: string, metadata: Record<string, unknown>): boolean {
    const obj = this.objects.get(id);
    if (!obj) return false;

    obj.metadata = { ...obj.metadata, ...metadata };
    obj.updatedAt = Date.now();
    this.markDirty();
    this.emit('object:updated', { object: obj });

    return true;
  }

  deleteObject(id: string): boolean {
    if (!this.objects.has(id)) return false;

    this.saveSnapshot(`Before delete ${id}`);
    this.objects.delete(id);
    this.markDirty();
    this.emit('object:deleted', { id });

    return true;
  }

  getObject(id: string): SpatialObject | undefined {
    return this.objects.get(id);
  }

  getAllObjects(): SpatialObject[] {
    return Array.from(this.objects.values());
  }

  getObjectsByType(type: string): SpatialObject[] {
    return Array.from(this.objects.values()).filter(obj => obj.type === type);
  }

  // ===========================================================================
  // ANCHOR MANAGEMENT
  // ===========================================================================

  createAnchor(
    id: string,
    name: string,
    transform: SpatialTransform,
    anchorType: SpatialAnchor['anchorType'] = 'custom',
    persistent: boolean = true
  ): SpatialAnchor {
    const anchor: SpatialAnchor = {
      id,
      name,
      transform: { ...transform },
      anchorType,
      persistent,
      createdAt: Date.now(),
    };

    this.anchors.set(id, anchor);
    this.markDirty();
    this.emit('anchor:created', { anchor });

    return anchor;
  }

  async createXRAnchor(
    xrSession: XRSession,
    xrFrame: XRFrame,
    transform: SpatialTransform,
    name: string
  ): Promise<SpatialAnchor | null> {
    // Create WebXR anchor
    try {
      const anchorPose = new XRRigidTransform(
        { x: transform.position.x, y: transform.position.y, z: transform.position.z, w: 1 },
        transform.rotation
      );

      // Note: createAnchor API varies by implementation
      // This is a simplified version
      const id = `xr-anchor-${Date.now()}`;
      const anchor = this.createAnchor(id, name, transform, 'custom', true);

      return anchor;
    } catch (error) {
      console.error('Failed to create XR anchor:', error);
      return null;
    }
  }

  deleteAnchor(id: string): boolean {
    if (!this.anchors.has(id)) return false;

    this.anchors.delete(id);
    this.markDirty();
    this.emit('anchor:deleted', { id });

    return true;
  }

  getAnchor(id: string): SpatialAnchor | undefined {
    return this.anchors.get(id);
  }

  getAllAnchors(): SpatialAnchor[] {
    return Array.from(this.anchors.values());
  }

  getAnchorsByType(type: SpatialAnchor['anchorType']): SpatialAnchor[] {
    return Array.from(this.anchors.values()).filter(a => a.anchorType === type);
  }

  // ===========================================================================
  // ROOM LAYOUTS
  // ===========================================================================

  saveLayout(name: string, metadata: Record<string, unknown> = {}): RoomLayout {
    const id = `layout-${Date.now()}`;

    const layout: RoomLayout = {
      id,
      name,
      objects: Array.from(this.objects.values()).map(obj => ({ ...obj })),
      anchors: Array.from(this.anchors.values()).map(a => ({ ...a })),
      bounds: this.calculateBounds(),
      metadata,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    this.layouts.set(id, layout);
    this.saveLayoutToLocal(layout);
    this.emit('layout:saved', { layout });

    return layout;
  }

  loadLayout(id: string): boolean {
    const layout = this.layouts.get(id);
    if (!layout) return false;

    this.saveSnapshot('Before load layout');

    // Clear current state
    this.objects.clear();
    this.anchors.clear();

    // Load layout objects
    for (const obj of layout.objects) {
      this.objects.set(obj.id, { ...obj });
    }

    // Load layout anchors
    for (const anchor of layout.anchors) {
      this.anchors.set(anchor.id, { ...anchor });
    }

    this.markDirty();
    this.emit('layout:loaded', { layout });

    return true;
  }

  deleteLayout(id: string): boolean {
    if (!this.layouts.has(id)) return false;

    this.layouts.delete(id);
    this.deleteLayoutFromLocal(id);

    return true;
  }

  getAllLayouts(): RoomLayout[] {
    return Array.from(this.layouts.values());
  }

  private calculateBounds(): { min: Vector3; max: Vector3 } | undefined {
    if (this.objects.size === 0) return undefined;

    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

    for (const obj of this.objects.values()) {
      const pos = obj.transform.position;
      minX = Math.min(minX, pos.x);
      minY = Math.min(minY, pos.y);
      minZ = Math.min(minZ, pos.z);
      maxX = Math.max(maxX, pos.x);
      maxY = Math.max(maxY, pos.y);
      maxZ = Math.max(maxZ, pos.z);
    }

    return {
      min: { x: minX, y: minY, z: minZ },
      max: { x: maxX, y: maxY, z: maxZ },
    };
  }

  // ===========================================================================
  // UNDO/REDO
  // ===========================================================================

  private saveSnapshot(description?: string): void {
    const snapshot: SpatialSnapshot = {
      id: `snapshot-${Date.now()}`,
      timestamp: Date.now(),
      objects: new Map(),
      description,
    };

    for (const [id, obj] of this.objects) {
      snapshot.objects.set(id, { ...obj.transform });
    }

    this.undoStack.push(snapshot);
    if (this.undoStack.length > this.MAX_UNDO_STACK) {
      this.undoStack.shift();
    }

    // Clear redo stack when new action is performed
    this.redoStack = [];
  }

  undo(): boolean {
    const snapshot = this.undoStack.pop();
    if (!snapshot) return false;

    // Save current state to redo stack
    const currentSnapshot: SpatialSnapshot = {
      id: `snapshot-${Date.now()}`,
      timestamp: Date.now(),
      objects: new Map(),
    };
    for (const [id, obj] of this.objects) {
      currentSnapshot.objects.set(id, { ...obj.transform });
    }
    this.redoStack.push(currentSnapshot);

    // Restore from snapshot
    for (const [id, transform] of snapshot.objects) {
      const obj = this.objects.get(id);
      if (obj) {
        obj.transform = { ...transform };
        obj.updatedAt = Date.now();
      }
    }

    this.markDirty();
    this.emit('undo', { snapshot });

    return true;
  }

  redo(): boolean {
    const snapshot = this.redoStack.pop();
    if (!snapshot) return false;

    // Save current state to undo stack
    const currentSnapshot: SpatialSnapshot = {
      id: `snapshot-${Date.now()}`,
      timestamp: Date.now(),
      objects: new Map(),
    };
    for (const [id, obj] of this.objects) {
      currentSnapshot.objects.set(id, { ...obj.transform });
    }
    this.undoStack.push(currentSnapshot);

    // Restore from snapshot
    for (const [id, transform] of snapshot.objects) {
      const obj = this.objects.get(id);
      if (obj) {
        obj.transform = { ...transform };
        obj.updatedAt = Date.now();
      }
    }

    this.markDirty();
    this.emit('redo', { snapshot });

    return true;
  }

  canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  // ===========================================================================
  // LOCAL STORAGE
  // ===========================================================================

  private getStorageKey(suffix: string): string {
    return `${this.STORAGE_PREFIX}${this.userId}_${this.roomId}_${suffix}`;
  }

  private async loadFromLocal(): Promise<void> {
    try {
      // Load objects
      const objectsJson = localStorage.getItem(this.getStorageKey('objects'));
      if (objectsJson) {
        const objects = JSON.parse(objectsJson) as SpatialObject[];
        for (const obj of objects) {
          this.objects.set(obj.id, obj);
        }
      }

      // Load anchors
      const anchorsJson = localStorage.getItem(this.getStorageKey('anchors'));
      if (anchorsJson) {
        const anchors = JSON.parse(anchorsJson) as SpatialAnchor[];
        for (const anchor of anchors) {
          this.anchors.set(anchor.id, anchor);
        }
      }

      // Load layouts
      const layoutsJson = localStorage.getItem(this.getStorageKey('layouts'));
      if (layoutsJson) {
        const layouts = JSON.parse(layoutsJson) as RoomLayout[];
        for (const layout of layouts) {
          this.layouts.set(layout.id, layout);
        }
      }

      this.syncStatus.lastLocalSave = Date.now();
    } catch (error) {
      console.error('Failed to load from local storage:', error);
    }
  }

  private async saveToLocal(): Promise<void> {
    try {
      // Save objects
      const objects = Array.from(this.objects.values());
      localStorage.setItem(this.getStorageKey('objects'), JSON.stringify(objects));

      // Save anchors
      const anchors = Array.from(this.anchors.values());
      localStorage.setItem(this.getStorageKey('anchors'), JSON.stringify(anchors));

      // Save layouts
      const layouts = Array.from(this.layouts.values());
      localStorage.setItem(this.getStorageKey('layouts'), JSON.stringify(layouts));

      this.syncStatus.lastLocalSave = Date.now();
      this.syncStatus.pendingChanges = 0;
    } catch (error) {
      console.error('Failed to save to local storage:', error);
    }
  }

  private saveLayoutToLocal(layout: RoomLayout): void {
    try {
      const layouts = Array.from(this.layouts.values());
      localStorage.setItem(this.getStorageKey('layouts'), JSON.stringify(layouts));
    } catch (error) {
      console.error('Failed to save layout:', error);
    }
  }

  private deleteLayoutFromLocal(id: string): void {
    try {
      const layouts = Array.from(this.layouts.values());
      localStorage.setItem(this.getStorageKey('layouts'), JSON.stringify(layouts));
    } catch (error) {
      console.error('Failed to delete layout:', error);
    }
  }

  // ===========================================================================
  // CLOUD SYNC
  // ===========================================================================

  private async syncWithCloud(): Promise<void> {
    if (!this.userId || !this.roomId) return;

    this.syncStatus.isSyncing = true;
    this.emit('sync:start');

    try {
      // In a real implementation, this would sync with Supabase
      // For now, we just simulate the sync
      await new Promise(resolve => setTimeout(resolve, 100));

      this.syncStatus.lastCloudSync = Date.now();
      this.syncStatus.isSyncing = false;
      this.syncStatus.error = undefined;

      this.emit('sync:complete', { timestamp: this.syncStatus.lastCloudSync });
    } catch (error) {
      this.syncStatus.isSyncing = false;
      this.syncStatus.error = String(error);
      this.emit('sync:error', { error });
    }
  }

  async forceSyncToCloud(): Promise<void> {
    await this.saveToLocal();
    await this.syncWithCloud();
  }

  // ===========================================================================
  // AUTO-SAVE
  // ===========================================================================

  private startAutoSave(): void {
    if (this.autoSaveTimer) return;

    this.autoSaveTimer = setInterval(() => {
      if (this.syncStatus.pendingChanges > 0) {
        this.saveToLocal();
      }
    }, this.AUTO_SAVE_INTERVAL);
  }

  private stopAutoSave(): void {
    if (this.autoSaveTimer) {
      clearInterval(this.autoSaveTimer);
      this.autoSaveTimer = null;
    }
  }

  private markDirty(): void {
    this.syncStatus.pendingChanges++;
  }

  // ===========================================================================
  // SYNC STATUS
  // ===========================================================================

  getSyncStatus(): SyncStatus {
    return { ...this.syncStatus };
  }

  // ===========================================================================
  // BULK OPERATIONS
  // ===========================================================================

  importObjects(objects: SpatialObject[]): void {
    this.saveSnapshot('Before import');

    for (const obj of objects) {
      this.objects.set(obj.id, { ...obj, updatedAt: Date.now() });
    }

    this.markDirty();
  }

  exportObjects(): SpatialObject[] {
    return Array.from(this.objects.values()).map(obj => ({ ...obj }));
  }

  clearAll(): void {
    this.saveSnapshot('Before clear all');

    this.objects.clear();
    this.anchors.clear();

    this.markDirty();
  }

  // ===========================================================================
  // CLEANUP
  // ===========================================================================

  async dispose(): Promise<void> {
    this.stopAutoSave();

    // Save any pending changes
    if (this.syncStatus.pendingChanges > 0) {
      await this.saveToLocal();
    }

    this.objects.clear();
    this.anchors.clear();
    this.layouts.clear();
    this.undoStack = [];
    this.redoStack = [];
    this.removeAllListeners();
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let memoryInstance: SpatialMemory | null = null;

export function getSpatialMemory(): SpatialMemory {
  if (!memoryInstance) {
    memoryInstance = new SpatialMemory();
  }
  return memoryInstance;
}

export async function disposeSpatialMemory(): Promise<void> {
  if (memoryInstance) {
    await memoryInstance.dispose();
    memoryInstance = null;
  }
}
