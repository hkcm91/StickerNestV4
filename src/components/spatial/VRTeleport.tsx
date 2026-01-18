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
  /** Deadzone for thumbstick input (0-1, default 0.15) */
  deadzone?: number;
  /** Snap turn threshold (0-1, default 0.7) */
  snapTurnThreshold?: number;
  /** Snap turn angle in degrees (default 30) */
  snapTurnAngle?: number;
  /** Velocity smoothing factor (0-1, lower = smoother, default 0.15) */
  velocitySmoothing?: number;
  /** Gravity force in m/s^2 (default -9.8) */
  gravity?: number;
  /** Initial upward velocity for jumps (m/s) */
  jumpForce?: number;
}

// ============================================================================
// Teleportable Floor Component
// ============================================================================

interface TeleportFloorProps {
  size: [number, number];
  onTeleport: (point: { x: number; y: number; z: number }) => void;
}

function TeleportFloor({ size, onTeleport }: TeleportFloorProps) {
  const [hovered, setHovered] = useState(false);

  return (
    <TeleportTarget onTeleport={onTeleport}>
      <mesh
        rotation-x={-Math.PI / 2}
        position={[0, 0.005, 0]}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      >
        <planeGeometry args={size} />
        {/* Invisible floor for teleport interaction - VRFloor provides visuals */}
        <meshBasicMaterial
          transparent
          opacity={hovered ? 0.15 : 0}
          color="#6366f1"
          depthWrite={false}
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

// ============================================================================
// Thumbstick Locomotion Component
// ============================================================================

interface ThumbstickLocomotionProps {
  playerRef: React.RefObject<THREE.Group>;
  speed?: number;
  deadzone?: number;
  snapTurnThreshold?: number;
  snapTurnAngle?: number;
  velocitySmoothing?: number;
  gravity?: number;
  jumpForce?: number;
}

/**
 * Enables thumbstick walking for VR controllers with physics.
 * Left stick = movement, Right stick = rotation
 * Button A/X = Jump
 *
 * Features:
 * - Velocity smoothing for gradual acceleration/deceleration
 * - Vector magnitude deadzone for accurate stick detection
 * - Configurable snap turn parameters
 * - Gravity and Jumping physics
 * - Optimized with cached THREE.js objects
 *
 * Moves a player rig group that contains the XROrigin.
 */
function ThumbstickLocomotion({
  playerRef,
  speed = 2.5,
  deadzone = 0.15,
  snapTurnThreshold = 0.7,
  snapTurnAngle = 30,
  velocitySmoothing = 0.15,
  gravity = -9.8,
  jumpForce = 5,
}: ThumbstickLocomotionProps) {
  const { camera } = useThree();
  const leftController = useXRInputSourceState('controller', 'left');
  const rightController = useXRInputSourceState('controller', 'right');
  const canSnapTurn = useRef(true);
  const canJump = useRef(true);

  // Cached THREE.js objects to avoid per-frame allocation
  const moveVector = useRef(new THREE.Vector3());
  const quaternionHelper = useRef(new THREE.Quaternion());
  const eulerHelper = useRef(new THREE.Euler());
  const yawQuaternion = useRef(new THREE.Quaternion());
  const yawEuler = useRef(new THREE.Euler());

  // Smoothed velocity for gradual acceleration/deceleration
  const smoothedVelocity = useRef(new THREE.Vector2(0, 0));
  const verticalVelocity = useRef(0);

  useFrame((_, delta) => {
    if (!playerRef.current) return;

    // Get gamepad from input source (WebXR standard)
    const leftGamepad = leftController?.inputSource?.gamepad;
    const rightGamepad = rightController?.inputSource?.gamepad;

    // Left thumbstick = movement
    // Quest 2 (xr-standard mapping): axes[2] = X, axes[3] = Y (thumbstick)
    const axes = leftGamepad?.axes;
    const rawMoveX = (axes && axes.length > 2) ? axes[2] : 0;
    const rawMoveZ = (axes && axes.length > 3) ? axes[3] : 0;

    // Right thumbstick = rotation (axes[2] = X for snap turn)
    const rightAxes = rightGamepad?.axes;
    const rotateX = (rightAxes && rightAxes.length > 2) ? rightAxes[2] : 0;

    // Jump buttons (A on Right or X on Left - usually button 0)
    const jumpPressed = (rightGamepad?.buttons?.[0]?.pressed) || (leftGamepad?.buttons?.[0]?.pressed);

    // Use vector magnitude for deadzone (more accurate than per-axis check)
    const stickMagnitude = Math.sqrt(rawMoveX * rawMoveX + rawMoveZ * rawMoveZ);

    // Apply deadzone with smooth falloff at edges
    let moveX = 0;
    let moveZ = 0;
    if (stickMagnitude > deadzone) {
      // Normalize and scale to remove deadzone gap
      const scale = (stickMagnitude - deadzone) / (1 - deadzone);
      moveX = (rawMoveX / stickMagnitude) * scale;
      moveZ = (rawMoveZ / stickMagnitude) * scale;
    }

    // Apply velocity smoothing (lerp towards target velocity)
    const targetVelocity = smoothedVelocity.current;
    const smoothingFactor = 1 - Math.pow(1 - velocitySmoothing, delta * 60);
    targetVelocity.x += (moveX - targetVelocity.x) * smoothingFactor;
    targetVelocity.y += (moveZ - targetVelocity.y) * smoothingFactor;

    if (Math.abs(targetVelocity.x) < 0.001) targetVelocity.x = 0;
    if (Math.abs(targetVelocity.y) < 0.001) targetVelocity.y = 0;

    // 1. Horizontal Movement
    if (targetVelocity.x !== 0 || targetVelocity.y !== 0) {
      camera.getWorldQuaternion(quaternionHelper.current);

      moveVector.current.set(
        targetVelocity.x * speed * delta,
        0,
        targetVelocity.y * speed * delta
      );

      eulerHelper.current.setFromQuaternion(quaternionHelper.current, 'YXZ');
      yawEuler.current.set(0, eulerHelper.current.y, 0);
      yawQuaternion.current.setFromEuler(yawEuler.current);
      moveVector.current.applyQuaternion(yawQuaternion.current);

      playerRef.current.position.add(moveVector.current);
    }

    // 2. Vertical Movement (Gravity & Jump)
    if (jumpPressed && canJump.current && playerRef.current.position.y <= 0.01) {
      // Jump!
      verticalVelocity.current = jumpForce;
      canJump.current = false; // Debounce
    } else if (!jumpPressed) {
      canJump.current = true;
    }

    // Apply gravity
    verticalVelocity.current += gravity * delta;
    playerRef.current.position.y += verticalVelocity.current * delta;

    // Ground collision
    if (playerRef.current.position.y < 0) {
      playerRef.current.position.y = 0;
      verticalVelocity.current = 0;
    }

    // 3. Snap Turn
    if (Math.abs(rotateX) > snapTurnThreshold) {
      if (canSnapTurn.current) {
        const angleRadians = (snapTurnAngle * Math.PI) / 180;
        const snapRotation = rotateX > 0 ? -angleRadians : angleRadians;
        playerRef.current.rotation.y += snapRotation;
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
  enabled = true,
  onTeleport,
  useIWSDK = false, // Disabled by default - IWSDK may conflict with standard locomotion
  enableSlide = false,
  enableJump = true,
  enableWalking = true,
  walkSpeed = 2.5,
  deadzone = 0.15,
  snapTurnThreshold = 0.7,
  snapTurnAngle = 30,
  velocitySmoothing = 0.15,
}: VRTeleportProps) {
  const spatialMode = useActiveSpatialMode();
  // In @react-three/xr v6, derive isPresenting from session existence
  const session = useXR((state) => state.session);
  const isPresenting = !!session;
  const playerRef = useRef<THREE.Group>(null);
  const hasInitialized = useRef(false);

  // Only active in VR mode
  const isVRMode = spatialMode === 'vr';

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
        <ThumbstickLocomotion
          playerRef={playerRef}
          speed={walkSpeed}
          deadzone={deadzone}
          snapTurnThreshold={snapTurnThreshold}
          snapTurnAngle={snapTurnAngle}
          velocitySmoothing={velocitySmoothing}
          gravity={-1.625} // Low gravity (Moon ~1.625 m/s²)
          jumpForce={3.0}  // Modest jump force that feels huge in low G
        />
      )}

      {/* Teleportable floor - invisible, just for teleport interaction */}
      <TeleportFloor
        size={floorSize}
        onTeleport={handleTeleport}
      />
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
