/**
 * StickerNest v2 - Transform System Types
 *
 * Type definitions for the hierarchical transform system that enables
 * parent-child relationships between widgets with proper position,
 * rotation, and scale inheritance.
 *
 * Supports both 2D canvas mode and 3D spatial/VR environments.
 *
 * @module transform
 * @version 1.0.0
 */

// ============================================================================
// 2D TRANSFORM TYPES
// ============================================================================

/**
 * 2D position vector
 */
export interface Position2D {
  x: number;
  y: number;
}

/**
 * 2D scale vector
 */
export interface Scale2D {
  x: number;
  y: number;
}

/**
 * Complete 2D transform with position, rotation, and scale
 */
export interface Transform2D {
  /** Position in 2D space */
  position: Position2D;
  /** Rotation in degrees (clockwise) */
  rotation: number;
  /** Scale factors */
  scale: Scale2D;
}

// ============================================================================
// 3D TRANSFORM TYPES
// ============================================================================

/**
 * 3D position vector
 */
export interface Position3D {
  x: number;
  y: number;
  z: number;
}

/**
 * 3D rotation as Euler angles (degrees)
 */
export interface Rotation3D {
  /** Rotation around X axis (pitch) */
  x: number;
  /** Rotation around Y axis (yaw) */
  y: number;
  /** Rotation around Z axis (roll) */
  z: number;
}

/**
 * 3D scale vector
 */
export interface Scale3D {
  x: number;
  y: number;
  z: number;
}

/**
 * Complete 3D transform with position, rotation, and scale
 */
export interface Transform3D {
  /** Position in 3D space */
  position: Position3D;
  /** Rotation as Euler angles in degrees */
  rotation: Rotation3D;
  /** Scale factors */
  scale: Scale3D;
}

// ============================================================================
// UNIFIED TRANSFORM TYPE
// ============================================================================

/**
 * Union type for both 2D and 3D transforms
 */
export type Transform = Transform2D | Transform3D;

/**
 * Type guard to check if a transform is 3D
 */
export function isTransform3D(transform: Transform): transform is Transform3D {
  return (
    typeof transform.position === 'object' &&
    'z' in transform.position &&
    typeof transform.rotation === 'object'
  );
}

/**
 * Type guard to check if a transform is 2D
 */
export function isTransform2D(transform: Transform): transform is Transform2D {
  return (
    typeof transform.position === 'object' &&
    !('z' in transform.position) &&
    typeof transform.rotation === 'number'
  );
}

// ============================================================================
// TRANSFORM NODE TYPES
// ============================================================================

/**
 * A node in the transform hierarchy (scene graph)
 */
export interface TransformNode {
  /** Unique identifier for this node */
  id: string;

  /** Transform relative to parent (local space) */
  localTransform: Transform;

  /** Computed transform in world space */
  worldTransform: Transform;

  /** Parent node ID, or null if root */
  parentId: string | null;

  /** IDs of child nodes */
  childIds: string[];

  /** Flag indicating world transform needs recomputation */
  dirty: boolean;
}

// ============================================================================
// DEFAULT TRANSFORMS
// ============================================================================

/**
 * Create a default 2D transform (identity)
 */
export function createDefaultTransform2D(): Transform2D {
  return {
    position: { x: 0, y: 0 },
    rotation: 0,
    scale: { x: 1, y: 1 },
  };
}

/**
 * Create a default 3D transform (identity)
 */
export function createDefaultTransform3D(): Transform3D {
  return {
    position: { x: 0, y: 0, z: 0 },
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, z: 1 },
  };
}

/**
 * Create a 2D transform with given position
 */
export function createTransform2D(
  x: number,
  y: number,
  rotation: number = 0,
  scaleX: number = 1,
  scaleY: number = 1
): Transform2D {
  return {
    position: { x, y },
    rotation,
    scale: { x: scaleX, y: scaleY },
  };
}

/**
 * Create a 3D transform with given position
 */
export function createTransform3D(
  x: number,
  y: number,
  z: number,
  rotX: number = 0,
  rotY: number = 0,
  rotZ: number = 0,
  scaleX: number = 1,
  scaleY: number = 1,
  scaleZ: number = 1
): Transform3D {
  return {
    position: { x, y, z },
    rotation: { x: rotX, y: rotY, z: rotZ },
    scale: { x: scaleX, y: scaleY, z: scaleZ },
  };
}

// ============================================================================
// TRANSFORM CHANGE EVENT TYPES
// ============================================================================

/**
 * Event emitted when a transform changes
 */
export interface TransformChangeEvent {
  /** Widget/node ID */
  id: string;
  /** Previous world transform */
  previousTransform: Transform;
  /** New world transform */
  newTransform: Transform;
  /** Whether change was local or world-space */
  space: 'local' | 'world';
}

/**
 * Event emitted when hierarchy changes
 */
export interface HierarchyChangeEvent {
  /** Widget/node ID that was reparented */
  id: string;
  /** Previous parent ID (null if was root) */
  previousParentId: string | null;
  /** New parent ID (null if now root) */
  newParentId: string | null;
}

// ============================================================================
// SERIALIZATION TYPES
// ============================================================================

/**
 * Serialized transform for database storage (2D)
 */
export interface SerializedLocalTransform2D {
  position: { x: number; y: number };
  rotation: number;
  scale: { x: number; y: number };
}

/**
 * Serialized transform for database storage (3D)
 */
export interface SerializedLocalTransform3D {
  position: { x: number; y: number; z: number };
  rotation: { x: number; y: number; z: number };
  scale: { x: number; y: number; z: number };
}
