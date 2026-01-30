/**
 * StickerNest - XR Controller Debug Component
 *
 * Provides fallback ray visualization for VR/AR controllers.
 * Handles pointer events when the default rays aren't working.
 */

import React, { useRef, useMemo, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useXR, useXRInputSourceState } from '@react-three/xr';
import * as THREE from 'three';
import { vrLog } from './VRDebugPanel';

interface XRControllerDebugProps {
  /** Show fallback rays if needed */
  showFallbackRays?: boolean;
  /** Ray color */
  rayColor?: string;
  /** Ray length in meters */
  rayLength?: number;
}

/**
 * Find R3F handlers on an object or its ancestors
 * R3F attaches handlers to __r3f.handlers on the mesh or parent groups
 */
function findR3FHandlers(object: any): Record<string, Function> | null {
  try {
    let current = object;
    while (current) {
      const r3f = current.__r3f;
      if (r3f?.handlers && Object.keys(r3f.handlers).length > 0) {
        return r3f.handlers;
      }
      // Also check for eventObject pattern used by some R3F versions
      if (r3f?.eventCount > 0 && r3f?.handlers) {
        return r3f.handlers;
      }
      current = current.parent;
    }
  } catch (err) {
    console.warn('[findR3FHandlers] Error searching for handlers:', err);
  }
  return null;
}

/**
 * Fallback ray visualization for a single controller
 * This also dispatches pointer events when the trigger is pressed
 */
function FallbackControllerRay({
  handedness,
  color,
  length,
}: {
  handedness: 'left' | 'right';
  color: string;
  length: number;
}) {
  const controllerState = useXRInputSourceState('controller', handedness);
  const { scene, gl } = useThree();
  const rayRef = useRef<THREE.Mesh>(null);
  const hitPointRef = useRef<THREE.Mesh>(null);
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const lastHitRef = useRef<THREE.Object3D | null>(null);
  const lastHandlersRef = useRef<Record<string, Function> | null>(null);
  const wasSelectingRef = useRef(false);
  const lastTriggerLogRef = useRef(0);
  // State for visual feedback (isSelecting is updated in useFrame, but we need it for render)
  const [isSelectingState, setIsSelectingState] = useState(false);

  // Reusable Vector3 objects to avoid GC pressure in useFrame
  const positionRef = useRef(new THREE.Vector3());
  const directionRef = useRef(new THREE.Vector3());
  const upVectorRef = useRef(new THREE.Vector3(0, 1, 0));

  useFrame((state) => {
    try {
      if (!rayRef.current || !controllerState?.object) return;

      // Check trigger state EVERY FRAME (not via useMemo which doesn't update)
      const gamepad = controllerState.inputSource?.gamepad;
      const isSelecting = gamepad?.buttons[0]?.pressed ?? false;

      // Update state for visual feedback (throttled to avoid excessive re-renders)
      if (isSelecting !== isSelectingState) {
        setIsSelectingState(isSelecting);
      }

      // Log trigger state periodically for debugging
      const now = Date.now();
      if (now - lastTriggerLogRef.current > 500) {
        if (isSelecting) {
          vrLog(`[XR] Trigger PRESSED (${handedness})`);
        }
        lastTriggerLogRef.current = now;
      }

      // Get controller world position and direction
      // Reuse Vector3 refs to avoid GC pressure
      const controllerMatrix = controllerState.object.matrixWorld;
      positionRef.current.setFromMatrixPosition(controllerMatrix);
      directionRef.current.set(0, 0, -1).transformDirection(controllerMatrix);

      // Position and orient the ray
      rayRef.current.position.copy(positionRef.current);
      upVectorRef.current.set(0, 1, 0);
      rayRef.current.quaternion.setFromUnitVectors(
        upVectorRef.current,
        directionRef.current
      );

      // Do a raycast
      raycaster.set(positionRef.current, directionRef.current);
      raycaster.far = length;
      const intersects = raycaster.intersectObjects(scene.children, true);

      let hitObject: THREE.Object3D | null = null;
      let hitPoint: THREE.Vector3 | null = null;

      // Filter intersections to find objects with actual R3F event handlers
      // This prevents hitting texture overlays or non-interactive meshes
      const interactiveIntersect = intersects.find((intersection) => {
        const obj = intersection.object as any;
        const handlers = obj.__r3f?.handlers;
        // Check if object has any actual event handlers
        if (handlers && Object.keys(handlers).length > 0) {
          return true;
        }
        // Also accept objects with widget-interactive name pattern
        if (obj.name?.startsWith('widget-interactive-')) {
          return true;
        }
        return false;
      });

      if (interactiveIntersect) {
        hitObject = interactiveIntersect.object;
        hitPoint = interactiveIntersect.point;
      }

      // Update hit point visualization
      if (hitPointRef.current) {
        if (hitPoint) {
          hitPointRef.current.visible = true;
          hitPointRef.current.position.copy(hitPoint);
        } else {
          hitPointRef.current.visible = false;
        }
      }

      // Create R3F-compatible event object with required properties
      const createR3FEvent = (type: string, intersection: THREE.Intersection | null) => ({
        stopPropagation: () => {},
        point: intersection?.point || hitPoint || new THREE.Vector3(),
        distance: intersection?.distance || 0,
        object: hitObject,
        eventObject: hitObject,
        nativeEvent: new PointerEvent(type, { bubbles: true }),
        intersections: intersects,
        unprojectedPoint: new THREE.Vector3(),
        ray: raycaster.ray,
        camera: state.camera,
        delta: 0,
      });

      const intersection = interactiveIntersect || null;

      // Find handlers for the hit object (searches ancestors too)
      const handlers = hitObject ? findR3FHandlers(hitObject) : null;

      // Handle pointer enter/leave
      if (hitObject !== lastHitRef.current) {
        // Dispatch pointerleave on old object
        if (lastHitRef.current && lastHandlersRef.current) {
          const leaveEvent = createR3FEvent('pointerleave', null);
          lastHandlersRef.current.onPointerLeave?.(leaveEvent);
          vrLog(`[XR] Pointer leave: ${lastHitRef.current.name || 'unnamed'}`);
        }
        // Dispatch pointerenter on new object
        if (hitObject && handlers) {
          const enterEvent = createR3FEvent('pointerenter', intersection);
          handlers.onPointerEnter?.(enterEvent);
          vrLog(`[XR] Pointer enter: ${hitObject.name || 'unnamed'} (handlers: ${Object.keys(handlers).join(', ')})`);
        } else if (hitObject) {
          vrLog(`[XR] Pointer enter: ${hitObject.name || 'unnamed'} (NO HANDLERS FOUND)`);
        }
        lastHitRef.current = hitObject;
        lastHandlersRef.current = handlers;
      }

      // Handle select (trigger press/release)
      // Log state transitions
      if (isSelecting !== wasSelectingRef.current) {
        vrLog(`[XR] Trigger ${isSelecting ? 'PRESSED' : 'RELEASED'} (${handedness})`);
        vrLog(`[XR] At release: hitObject=${hitObject?.name || 'null'}, handlers=${handlers ? 'yes' : 'no'}`);
      }

      if (isSelecting && !wasSelectingRef.current && hitObject && handlers) {
        // Trigger just pressed - dispatch pointerdown
        const downEvent = createR3FEvent('pointerdown', intersection);
        handlers.onPointerDown?.(downEvent);
        vrLog(`[XR] Pointer DOWN: ${hitObject.name || 'unnamed'}`);
      } else if (!isSelecting && wasSelectingRef.current) {
        // Trigger just released
        vrLog(`[XR] Processing trigger release...`);

        if (hitObject && handlers) {
          // Dispatch pointerup and click
          const upEvent = createR3FEvent('pointerup', intersection);
          handlers.onPointerUp?.(upEvent);
          vrLog(`[XR] Pointer UP: ${hitObject.name || 'unnamed'}`);

          const clickEvent = createR3FEvent('click', intersection);
          if (handlers.onClick) {
            vrLog(`[XR] Invoking onClick for: ${hitObject.name || 'unnamed'}`);
            try {
              handlers.onClick(clickEvent);
              vrLog(`[XR] CLICK SUCCESS: ${hitObject.name || 'unnamed'}`);
            } catch (err) {
              vrLog(`[XR] CLICK ERROR: ${err}`);
            }
          } else {
            const handlerKeys = Object.keys(handlers);
            vrLog(`[XR] No onClick handler. Available: ${handlerKeys.join(', ')}`);
          }
        } else if (hitObject && !handlers) {
          vrLog(`[XR] CLICK FAILED - hitObject exists but no handlers: ${hitObject.name || 'unnamed'}`);
        } else if (!hitObject) {
          vrLog(`[XR] CLICK FAILED - no hitObject at release (ray not on target)`);
        }
      }

      wasSelectingRef.current = isSelecting;
    } catch (err) {
      console.error('[FallbackControllerRay] useFrame error:', err);
    }
  });

  // Don't render anything if controller not found
  if (!controllerState) {
    return null;
  }

  return (
    <group>
      {/* Ray beam - positioned at controller and pointing forward */}
      <mesh ref={rayRef}>
        <cylinderGeometry args={[0.003, 0.001, length, 8]} />
        <meshBasicMaterial
          color={isSelectingState ? '#22c55e' : color}
          transparent
          opacity={0.9}
        />
      </mesh>

      {/* Hit point indicator */}
      <mesh ref={hitPointRef}>
        <ringGeometry args={[0.01, 0.02, 32]} />
        <meshBasicMaterial
          color={isSelectingState ? '#22c55e' : color}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}


/**
 * Main XR Controller Debug Component
 *
 * Provides fallback ray visualization for VR/AR controllers.
 */
export function XRControllerDebug({
  showFallbackRays = true,
  rayColor = '#8b5cf6',
  rayLength = 5,
}: XRControllerDebugProps) {
  const session = useXR((s) => s.session);

  // Only render rays when in an active XR session
  if (!session || !showFallbackRays) {
    return null;
  }

  return (
    <group>
      <FallbackControllerRay handedness="left" color={rayColor} length={rayLength} />
      <FallbackControllerRay handedness="right" color={rayColor} length={rayLength} />
    </group>
  );
}

export default XRControllerDebug;
