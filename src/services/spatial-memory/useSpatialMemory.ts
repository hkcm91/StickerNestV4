/**
 * React Hooks for Spatial Memory
 * ==============================
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import {
  SpatialMemory,
  getSpatialMemory,
  SpatialObject,
  SpatialAnchor,
  RoomLayout,
  SpatialTransform,
  SyncStatus,
  Vector3,
  Quaternion,
} from './SpatialMemory';

// =============================================================================
// HOOK: useSpatialMemory
// =============================================================================

export function useSpatialMemory(userId?: string, roomId?: string) {
  const memory = useRef(getSpatialMemory());
  const [objects, setObjects] = useState<SpatialObject[]>([]);
  const [anchors, setAnchors] = useState<SpatialAnchor[]>([]);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(memory.current.getSyncStatus());
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  // Initialize
  useEffect(() => {
    if (userId && roomId) {
      memory.current.initialize(userId, roomId).then(() => {
        setObjects(memory.current.getAllObjects());
        setAnchors(memory.current.getAllAnchors());
      });
    }
  }, [userId, roomId]);

  // Subscribe to events
  useEffect(() => {
    const m = memory.current;

    const updateObjects = () => {
      setObjects(m.getAllObjects());
      setCanUndo(m.canUndo());
      setCanRedo(m.canRedo());
    };

    const updateAnchors = () => {
      setAnchors(m.getAllAnchors());
    };

    const updateSync = () => {
      setSyncStatus(m.getSyncStatus());
    };

    m.on('object:created', updateObjects);
    m.on('object:updated', updateObjects);
    m.on('object:deleted', updateObjects);
    m.on('anchor:created', updateAnchors);
    m.on('anchor:deleted', updateAnchors);
    m.on('layout:loaded', () => {
      updateObjects();
      updateAnchors();
    });
    m.on('sync:start', updateSync);
    m.on('sync:complete', updateSync);
    m.on('sync:error', updateSync);
    m.on('undo', updateObjects);
    m.on('redo', updateObjects);

    return () => {
      m.off('object:created', updateObjects);
      m.off('object:updated', updateObjects);
      m.off('object:deleted', updateObjects);
      m.off('anchor:created', updateAnchors);
      m.off('anchor:deleted', updateAnchors);
    };
  }, []);

  // Actions
  const createObject = useCallback((
    id: string,
    type: string,
    transform: SpatialTransform,
    metadata?: Record<string, unknown>
  ) => {
    return memory.current.createObject(id, type, transform, metadata);
  }, []);

  const updateTransform = useCallback((id: string, transform: Partial<SpatialTransform>) => {
    return memory.current.updateObjectTransform(id, transform);
  }, []);

  const deleteObject = useCallback((id: string) => {
    return memory.current.deleteObject(id);
  }, []);

  const createAnchor = useCallback((
    id: string,
    name: string,
    transform: SpatialTransform,
    type?: SpatialAnchor['anchorType']
  ) => {
    return memory.current.createAnchor(id, name, transform, type);
  }, []);

  const deleteAnchor = useCallback((id: string) => {
    return memory.current.deleteAnchor(id);
  }, []);

  const undo = useCallback(() => memory.current.undo(), []);
  const redo = useCallback(() => memory.current.redo(), []);

  const sync = useCallback(() => memory.current.forceSyncToCloud(), []);

  return {
    objects,
    anchors,
    syncStatus,
    canUndo,
    canRedo,
    createObject,
    updateTransform,
    deleteObject,
    createAnchor,
    deleteAnchor,
    undo,
    redo,
    sync,
    memory: memory.current,
  };
}

// =============================================================================
// HOOK: useSpatialObject
// =============================================================================

export interface UseSpatialObjectOptions {
  id: string;
  type: string;
  initialTransform?: SpatialTransform;
  autoCreate?: boolean;
}

export function useSpatialObject(options: UseSpatialObjectOptions) {
  const memory = useRef(getSpatialMemory());
  const [object, setObject] = useState<SpatialObject | null>(null);

  useEffect(() => {
    let obj = memory.current.getObject(options.id);

    if (!obj && options.autoCreate && options.initialTransform) {
      obj = memory.current.createObject(
        options.id,
        options.type,
        options.initialTransform
      );
    }

    setObject(obj || null);

    const handleUpdate = (data: { object: SpatialObject }) => {
      if (data.object.id === options.id) {
        setObject({ ...data.object });
      }
    };

    const handleDelete = (data: { id: string }) => {
      if (data.id === options.id) {
        setObject(null);
      }
    };

    memory.current.on('object:updated', handleUpdate);
    memory.current.on('object:deleted', handleDelete);

    return () => {
      memory.current.off('object:updated', handleUpdate);
      memory.current.off('object:deleted', handleDelete);
    };
  }, [options.id, options.type, options.autoCreate]);

  const setPosition = useCallback((pos: Vector3) => {
    memory.current.updateObjectTransform(options.id, { position: pos });
  }, [options.id]);

  const setRotation = useCallback((rot: Quaternion) => {
    memory.current.updateObjectTransform(options.id, { rotation: rot });
  }, [options.id]);

  const setScale = useCallback((scale: Vector3) => {
    memory.current.updateObjectTransform(options.id, { scale });
  }, [options.id]);

  const setTransform = useCallback((transform: Partial<SpatialTransform>) => {
    memory.current.updateObjectTransform(options.id, transform);
  }, [options.id]);

  const remove = useCallback(() => {
    memory.current.deleteObject(options.id);
  }, [options.id]);

  return {
    object,
    position: object?.transform.position,
    rotation: object?.transform.rotation,
    scale: object?.transform.scale,
    setPosition,
    setRotation,
    setScale,
    setTransform,
    remove,
  };
}

// =============================================================================
// HOOK: useRoomLayouts
// =============================================================================

export function useRoomLayouts() {
  const memory = useRef(getSpatialMemory());
  const [layouts, setLayouts] = useState<RoomLayout[]>([]);
  const [currentLayout, setCurrentLayout] = useState<string | null>(null);

  useEffect(() => {
    setLayouts(memory.current.getAllLayouts());

    const handleSave = () => setLayouts(memory.current.getAllLayouts());
    const handleLoad = (data: { layout: RoomLayout }) => {
      setLayouts(memory.current.getAllLayouts());
      setCurrentLayout(data.layout.id);
    };

    memory.current.on('layout:saved', handleSave);
    memory.current.on('layout:loaded', handleLoad);

    return () => {
      memory.current.off('layout:saved', handleSave);
      memory.current.off('layout:loaded', handleLoad);
    };
  }, []);

  const saveLayout = useCallback((name: string, metadata?: Record<string, unknown>) => {
    const layout = memory.current.saveLayout(name, metadata);
    setCurrentLayout(layout.id);
    return layout;
  }, []);

  const loadLayout = useCallback((id: string) => {
    const success = memory.current.loadLayout(id);
    if (success) setCurrentLayout(id);
    return success;
  }, []);

  const deleteLayout = useCallback((id: string) => {
    const success = memory.current.deleteLayout(id);
    if (success && currentLayout === id) {
      setCurrentLayout(null);
    }
    setLayouts(memory.current.getAllLayouts());
    return success;
  }, [currentLayout]);

  return {
    layouts,
    currentLayout,
    saveLayout,
    loadLayout,
    deleteLayout,
  };
}

// =============================================================================
// HOOK: useSpatialSync
// =============================================================================

export function useSpatialSync() {
  const memory = useRef(getSpatialMemory());
  const [status, setStatus] = useState<SyncStatus>(memory.current.getSyncStatus());

  useEffect(() => {
    const updateStatus = () => setStatus(memory.current.getSyncStatus());

    memory.current.on('sync:start', updateStatus);
    memory.current.on('sync:complete', updateStatus);
    memory.current.on('sync:error', updateStatus);

    return () => {
      memory.current.off('sync:start', updateStatus);
      memory.current.off('sync:complete', updateStatus);
      memory.current.off('sync:error', updateStatus);
    };
  }, []);

  const forceSync = useCallback(async () => {
    await memory.current.forceSyncToCloud();
  }, []);

  return {
    ...status,
    forceSync,
  };
}
