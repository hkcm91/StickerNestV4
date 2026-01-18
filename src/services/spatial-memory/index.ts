/**
 * Spatial Memory
 * ==============
 * Persistence for spatial data across sessions and devices
 */

export {
  SpatialMemory,
  getSpatialMemory,
  disposeSpatialMemory,
} from './SpatialMemory';

export type {
  Vector3,
  Quaternion,
  SpatialTransform,
  SpatialObject,
  SpatialAnchor,
  RoomLayout,
  SpatialSnapshot,
  SyncStatus,
  StorageBackend,
  SpatialMemoryEvent,
} from './SpatialMemory';

export {
  useSpatialMemory,
  useSpatialObject,
  useRoomLayouts,
  useSpatialSync,
} from './useSpatialMemory';

export type { UseSpatialObjectOptions } from './useSpatialMemory';
