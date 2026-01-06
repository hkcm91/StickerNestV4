/**
 * StickerNest - VR Teleportation & Locomotion Component
 *
 * Enables locomotion in VR via:
 * - Thumbstick walking (smooth movement)
 * - Teleportation (point and click)
 * - IWSDK physics-based movement (optional)
 */

import React, { useState, useCallback, useRef } from 'react';
import { XROrigin, TeleportTarget, useXR, useXRInputSourceState } from '@react-three/xr';
import { useFrame, useThree } from '@react-three/fiber';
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
          color={hovered ? '#6366f1' : color}
          transparent
          opacity={hovered ? 0.4 : 0.25}
          roughness={0.55}
          metalness={0.15}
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

// Helpers for locomotion calculation
const moveVector = new THREE.Vector3();
const quaternionHelper = new THREE.Quaternion();

/**
 * Enables thumbstick walking for VR controllers.
 * Left stick = movement, Right stick = rotation
 *
 * Moves a player rig group that contains the XROrigin.
 */
function ThumbstickLocomotion({ playerRef, speed = 2.5 }: { playerRef: React.RefObject<THREE.Group>; speed?: number }) {
  const { camera } = useThree();
  const leftController = useXRInputSourceState('controller', 'left');
  const rightController = useXRInputSourceState('controller', 'right');
  const canSnapTurn = useRef(true);
  const debugLogRef = useRef(0);

  useFrame((_, delta) => {
    if (!playerRef.current) return;

    // Get gamepad from input source (WebXR standard)
    const leftGamepad = leftController?.inputSource?.gamepad;
    const rightGamepad = rightController?.inputSource?.gamepad;

    // Debug logging (every 60 frames = ~1 second)
    debugLogRef.current++;
    if (debugLogRef.current % 60 === 0) {
      console.log('[ThumbstickLocomotion] Controller state:', {
        hasLeftController: !!leftController,
        hasRightController: !!rightController,
        hasLeftGamepad: !!leftGamepad,
        hasRightGamepad: !!rightGamepad,
        leftAxes: leftGamepad?.axes ? Array.from(leftGamepad.axes) : null,
        rightAxes: rightGamepad?.axes ? Array.from(rightGamepad.axes) : null,
        playerPos: playerRef.current?.position.toArray(),
      });
    }

    // Left thumbstick = movement (axes[0] = X, axes[1] = Y)
    const moveX = leftGamepad?.axes[0] ?? 0;
    const moveZ = leftGamepad?.axes[1] ?? 0;

    // Right thumbstick = rotation (axes[0] = X for snap turn)
    const rotateX = rightGamepad?.axes[0] ?? 0;

    // Apply movement relative to camera direction
    if (Math.abs(moveX) > 0.1 || Math.abs(moveZ) > 0.1) {
      // Get camera's forward direction (but only Y rotation)
      camera.getWorldQuaternion(quaternionHelper);

      // Create movement vector
      moveVector.set(moveX * speed * delta, 0, moveZ * speed * delta);

      // Apply camera rotation to movement (only yaw)
      const euler = new THREE.Euler().setFromQuaternion(quaternionHelper, 'YXZ');
      const yawOnly = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, euler.y, 0));
      moveVector.applyQuaternion(yawOnly);

      // Move the player rig
      playerRef.current.position.add(moveVector);
    }

    // Snap turn with right thumbstick
    if (Math.abs(rotateX) > 0.7) {
      if (canSnapTurn.current) {
        const snapAngle = rotateX > 0 ? -Math.PI / 6 : Math.PI / 6; // 30 degree snap
        playerRef.current.rotation.y += snapAngle;
        canSnapTurn.current = false;
      }
    } else {
      canSnapTurn.current = true;
    }
  });

  return null;
}

// ============================================================================
// VR Teleport Component
// ============================================================================

export function VRTeleport({
  initialPosition = [0, 0, 0],
  floorSize = [20, 20],
  floorColor = '#374151', // Charcoal gray
  enabled = true,
  onTeleport,
  useIWSDK = false, // Disabled by default - IWSDK may conflict with standard locomotion
  enableSlide = false,
  enableJump = true,
  enableWalking = true,
  walkSpeed = 2.5,
}: VRTeleportProps) {
  const spatialMode = useActiveSpatialMode();
  // In @react-three/xr v6, derive isPresenting from session existence
  const session = useXR((state) => state.session);
  const isPresenting = !!session;
  const playerRef = useRef<THREE.Group>(null);
  const hasInitialized = useRef(false);

  // Only active in VR mode
  const isVRMode = spatialMode === 'vr';

  // Debug: Log VR state
  React.useEffect(() => {
    console.log('[VRTeleport] State:', {
      spatialMode,
      isVRMode,
      isPresenting,
      enableWalking,
      willRenderLocomotion: enableWalking && isPresenting,
    });
  }, [spatialMode, isVRMode, isPresenting, enableWalking]);

  // IWSDK Locomotor (physics-based movement)
  const locomotor = useLocomotor({
    enabled: useIWSDK && isVRMode && isPresenting,
    initialPosition,
    onPositionChange: useCallback((pos: Vector3, isGrounded: boolean) => {
      const newPos: [number, number, number] = [pos.x, pos.y, pos.z];
      onTeleport?.(newPos);
    }, [onTeleport]),
    debug: false,
  });

  // Set initial position once when entering VR
  React.useEffect(() => {
    if (isPresenting && playerRef.current && !hasInitialized.current) {
      playerRef.current.position.set(...initialPosition);
      hasInitialized.current = true;
    }
    if (!isPresenting) {
      hasInitialized.current = false;
    }
  }, [isPresenting, initialPosition]);

  // Standard teleport handler (non-IWSDK)
  const handleTeleport = useCallback(
    (point: { x: number; y: number; z: number }) => {
      if (!enabled || !playerRef.current) return;

      if (useIWSDK && locomotor.isReady) {
        // Use IWSDK locomotor
        locomotor.teleport(new Vector3(point.x, point.y, point.z));
      } else {
        // Standard teleport - directly set position on the player rig
        playerRef.current.position.set(point.x, 0, point.z);
        onTeleport?.([point.x, 0, point.z]);
      }
    },
    [enabled, useIWSDK, locomotor, onTeleport]
  );

  // Don't render teleport floor if not in VR mode
  if (!isVRMode) {
    return (
      <group ref={playerRef}>
        <XROrigin />
      </group>
    );
  }

  return (
    <>
      {/* Player rig - this group moves with locomotion, XROrigin is inside */}
      <group ref={playerRef}>
        <XROrigin />
      </group>

      {/* Thumbstick walking - moves the player rig */}
      {enableWalking && isPresenting && (
        <ThumbstickLocomotion playerRef={playerRef} speed={walkSpeed} />
      )}

      {/* Teleportable floor */}
      <TeleportFloor
        size={floorSize}
        color={floorColor}
        onTeleport={handleTeleport}
      />

      {/* IWSDK status indicator (dev only) */}
      {useIWSDK && locomotor.isReady && (
        <mesh position={[locomotor.position.x, 0.01, locomotor.position.z]}>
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
