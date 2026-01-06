/**
 * StickerNest - VR Teleportation & Locomotion Component
 *
 * Enables locomotion in VR via:
 * - Thumbstick walking (smooth movement)
 * - Teleportation (point and click)
 * - IWSDK physics-based movement (optional)
 */

import React, { useState, useCallback, useRef, useMemo } from 'react';
import { XROrigin, TeleportTarget, useXR, useXRControllerLocomotion } from '@react-three/xr';
import * as THREE from 'three';
import { Vector3 } from 'three';
import { useActiveSpatialMode } from '../../state/useSpatialModeStore';
import { useLocomotor } from './iwsdk';

// ============================================================================
// Types
// ============================================================================

interface VRTeleportProps {
  /** Initial user position */
  initialPosition?: [number, number, number];
  /** Floor size (width, depth) */
  floorSize?: [number, number];
  /** Floor color */
  floorColor?: string;
  /** Whether teleportation is enabled */
  enabled?: boolean;
  /** Callback when user teleports */
  onTeleport?: (position: [number, number, number]) => void;
  /** Use IWSDK locomotor for physics-based movement (recommended for Quest) */
  useIWSDK?: boolean;
  /** Enable sliding movement (IWSDK mode only) */
  enableSlide?: boolean;
  /** Enable jumping (IWSDK mode only) */
  enableJump?: boolean;
  /** Enable thumbstick walking (smooth locomotion) */
  enableWalking?: boolean;
  /** Walking speed in meters per second */
  walkSpeed?: number;
}

// ============================================================================
// Teleportable Floor Component
// ============================================================================

interface TeleportFloorProps {
  size: [number, number];
  color: string;
  onTeleport: (point: { x: number; y: number; z: number }) => void;
}

function TeleportFloor({ size, color, onTeleport }: TeleportFloorProps) {
  const [hovered, setHovered] = useState(false);

  return (
    <TeleportTarget onTeleport={onTeleport}>
      <mesh
        rotation-x={-Math.PI / 2}
        position={[0, 0.001, 0]} // Slightly above 0 to avoid z-fighting
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      >
        <planeGeometry args={size} />
        <meshStandardMaterial
          color={hovered ? '#4c1d95' : color}
          transparent
          opacity={hovered ? 0.3 : 0.1}
          roughness={0.8}
        />
      </mesh>
    </TeleportTarget>
  );
}

// ============================================================================
// VR Teleport Component
// ============================================================================

// ============================================================================
// Thumbstick Locomotion Component
// ============================================================================

interface ThumbstickLocomotionProps {
  originRef: React.RefObject<THREE.Group>;
  speed?: number;
}

/**
 * Enables thumbstick walking for VR controllers.
 * Left stick = movement, Right stick = rotation
 */
function ThumbstickLocomotion({ originRef, speed = 2.5 }: ThumbstickLocomotionProps) {
  useXRControllerLocomotion(originRef, { speed });
  return null;
}

// ============================================================================
// VR Teleport Component
// ============================================================================

export function VRTeleport({
  initialPosition = [0, 0, 0],
  floorSize = [20, 20],
  floorColor = '#1f2937',
  enabled = true,
  onTeleport,
  useIWSDK = false, // Disabled by default - IWSDK may conflict with standard locomotion
  enableSlide = false,
  enableJump = true,
  enableWalking = true,
  walkSpeed = 2.5,
}: VRTeleportProps) {
  const spatialMode = useActiveSpatialMode();
  const { isPresenting } = useXR();
  const [userPosition, setUserPosition] = useState<[number, number, number]>(initialPosition);
  const originRef = useRef<THREE.Group>(null);

  // Only active in VR mode
  const isVRMode = spatialMode === 'vr';

  // IWSDK Locomotor (physics-based movement)
  const locomotor = useLocomotor({
    enabled: useIWSDK && isVRMode && isPresenting,
    initialPosition,
    onPositionChange: useCallback((pos: Vector3, isGrounded: boolean) => {
      const newPos: [number, number, number] = [pos.x, pos.y, pos.z];
      setUserPosition(newPos);
      onTeleport?.(newPos);
    }, [onTeleport]),
    debug: false,
  });

  // Standard teleport handler (non-IWSDK)
  const handleTeleport = useCallback(
    (point: { x: number; y: number; z: number }) => {
      if (!enabled) return;

      if (useIWSDK && locomotor.isReady) {
        // Use IWSDK locomotor
        locomotor.teleport(new Vector3(point.x, point.y, point.z));
      } else {
        // Standard teleport
        const newPosition: [number, number, number] = [point.x, 0, point.z];
        setUserPosition(newPosition);
        onTeleport?.(newPosition);
      }
    },
    [enabled, useIWSDK, locomotor, onTeleport]
  );

  // Sync position from IWSDK
  const currentPosition = useMemo((): [number, number, number] => {
    if (useIWSDK && locomotor.isReady) {
      return [locomotor.position.x, locomotor.position.y, locomotor.position.z];
    }
    return userPosition;
  }, [useIWSDK, locomotor.isReady, locomotor.position, userPosition]);

  // Don't render teleport floor if not in VR mode
  if (!isVRMode) {
    return <XROrigin ref={originRef} position={currentPosition} />;
  }

  return (
    <>
      {/* User position (feet) */}
      <XROrigin ref={originRef} position={currentPosition} />

      {/* Thumbstick walking - smooth locomotion */}
      {enableWalking && isPresenting && (
        <ThumbstickLocomotion originRef={originRef} speed={walkSpeed} />
      )}

      {/* Teleportable floor */}
      <TeleportFloor
        size={floorSize}
        color={floorColor}
        onTeleport={handleTeleport}
      />

      {/* IWSDK status indicator (dev only) */}
      {useIWSDK && locomotor.isReady && (
        <mesh position={[currentPosition[0], 0.01, currentPosition[2]]}>
          <ringGeometry args={[0.2, 0.25, 32]} />
          <meshBasicMaterial
            color={locomotor.isGrounded ? '#22c55e' : '#f59e0b'}
            transparent
            opacity={0.5}
          />
        </mesh>
      )}
    </>
  );
}

// ============================================================================
// Teleport Boundary Indicator
// ============================================================================

interface TeleportBoundaryProps {
  size: [number, number];
  color?: string;
}

export function TeleportBoundary({ size, color = '#6366f1' }: TeleportBoundaryProps) {
  const halfWidth = size[0] / 2;
  const halfDepth = size[1] / 2;

  // Create corner markers
  const corners = [
    [-halfWidth, 0, -halfDepth],
    [halfWidth, 0, -halfDepth],
    [halfWidth, 0, halfDepth],
    [-halfWidth, 0, halfDepth],
  ] as const;

  return (
    <group>
      {corners.map((pos, i) => (
        <mesh key={i} position={pos as [number, number, number]}>
          <cylinderGeometry args={[0.05, 0.05, 0.5, 8]} />
          <meshStandardMaterial color={color} transparent opacity={0.5} />
        </mesh>
      ))}
    </group>
  );
}

export default VRTeleport;
