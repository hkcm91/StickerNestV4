/**
 * VR Physics Engine
 * =================
 * Rapier-based physics for VR interactions
 */

export {
  VRPhysicsEngine,
  getVRPhysicsEngine,
  disposeVRPhysicsEngine,
  CollisionGroups,
} from './VRPhysicsEngine';

export type {
  Vector3,
  Quaternion,
  RigidBodyType,
  ColliderShape,
  RigidBodyConfig,
  ColliderConfig,
  PhysicsObject,
  CollisionEvent,
  RaycastHit,
  PhysicsConfig,
  PhysicsEvent,
} from './VRPhysicsEngine';
