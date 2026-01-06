/**
 * StickerNest - XR Store
 *
 * Centralized XR store configuration for WebXR sessions.
 * This file is separate from SpatialCanvas to avoid circular imports.
 *
 * MIXED REALITY ARCHITECTURE:
 * - VR Mode: Fully immersive with virtual environment (space, floor, nebulae)
 * - AR Mode: True mixed reality - transparent background (0% opacity) with
 *   real-world surface detection for colliders (planes, meshes)
 */

import { createXRStore } from '@react-three/xr';

/**
 * XR store manages WebXR session state, controllers, and hands.
 *
 * IMPORTANT: Reference space configuration determines how the scene is positioned:
 * - 'local-floor': Standing experiences, floor at y=0, limited tracking (default)
 * - 'bounded-floor': Room-scale with guardian boundaries (Meta Quest)
 * - 'unbounded': Large area tracking without boundaries
 *
 * Without proper reference space, the scene will be HEAD-LOCKED (moves with headset).
 *
 * CONTROLLER INTERACTION (@react-three/xr v6):
 * - Setting controller/hand to `true` uses DefaultXRController/DefaultXRHand
 * - DefaultXRController renders: model + grabPointer + rayPointer (with visible ray!)
 * - DefaultXRHand renders: model + grabPointer + touchPointer + rayPointer
 * - The ray pointer emits standard R3F pointer events (onClick, onPointerDown, etc.)
 *
 * MIXED REALITY (AR MODE):
 * - Environment is transparent (0% opacity) to see real world
 * - Plane detection identifies walls, floors, tables, etc.
 * - Mesh detection (Quest 3+) provides detailed room geometry
 * - Detected surfaces act as colliders for virtual content
 *
 * QUEST 3 COMPATIBILITY:
 * - Quest 3 browser reports both VR and AR as supported
 * - VR mode works reliably with most features enabled
 * - AR mode uses passthrough with real-world surface detection
 */
export const xrStore = createXRStore({
  // CRITICAL: Reference space determines world-space vs head-locked rendering
  referenceSpace: 'local-floor',

  // Controller configuration - use `true` to get DefaultXRController with all features
  // DefaultXRController includes: model + visible ray + grab pointer + cursor
  controller: true,

  // Hand tracking configuration - use `true` to get DefaultXRHand with all features
  // DefaultXRHand includes: model + visible ray + touch pointer + grab pointer
  hand: true,

  // Performance settings
  foveation: 1,

  // Core features
  handTracking: true,

  // AR/Mixed Reality features - DISABLED by default to avoid Quest 2 issues
  // These can cause session failures on headsets that don't support them
  // Quest 3+ supports meshDetection, Quest 2 does NOT
  hitTest: false,       // Raycast against real-world surfaces (AR only)
  anchors: false,       // Persistent world anchors (AR only)
  planeDetection: false, // Detect walls, floors, tables, etc. (AR only)
  meshDetection: false,  // Room mesh - Quest 3+ only, breaks Quest 2
  depthSensing: false,  // Depth API - disabled for performance
});

/**
 * Enter VR mode - call this from a button click handler
 * Returns the session promise for proper async handling
 */
export function enterVR() {
  return xrStore.enterVR();
}

/**
 * Enter AR mode - call this from a button click handler
 * Returns the session promise for proper async handling
 */
export function enterAR() {
  return xrStore.enterAR();
}

/**
 * Exit XR session
 */
export function exitXR() {
  const session = xrStore.getState().session;
  if (session) {
    session.end();
  }
}
