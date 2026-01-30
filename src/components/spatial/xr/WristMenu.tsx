/**
 * StickerNest - Wrist Menu Component
 *
 * A dedicated wrist-mounted menu for Quest VR with hand tracking.
 * Appears when user looks at their wrist with palm facing up.
 *
 * Features:
 * - Attaches to wrist position (12-15cm above palm)
 * - Palm-up gesture activation
 * - Billboard rotation toward user gaze
 * - Touch/pinch interaction with opposite hand
 * - Curved backplate follows wrist contour
 * - Large, readable buttons optimized for VR
 * - Smooth show/hide animations
 * - Controller button fallback (B/Y button)
 * - Pin/unpin functionality
 *
 * Design Philosophy:
 * - Always accessible (user controls visibility)
 * - Minimal cognitive load
 * - Works with both hand tracking and controllers
 * - Respects VR comfort guidelines
 */

import React, {
  useState,
  useCallback,
  useRef,
  useMemo,
  useEffect,
} from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Text, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { animated, useSpring } from '@react-spring/three';
import { useMenuGesture, useHandGestures } from './useHandGestures';
import { useXR } from '@react-three/xr';

// ============================================================================
// Types
// ============================================================================

export interface WristMenuAction {
  id: string;
  icon: string;
  label: string;
  color?: string;
  onClick: () => void;
}

export interface WristMenuProps {
  /** Actions to display as buttons */
  actions?: WristMenuAction[];
  /** Which wrist to attach to */
  hand?: 'left' | 'right';
  /** Distance above wrist in meters */
  offset?: number;
  /** Accent color for highlights */
  accentColor?: string;
  /** Whether menu is visible */
  visible?: boolean;
  /** Whether menu starts pinned */
  initialPinned?: boolean;
  /** Callback when pin state changes */
  onPinChange?: (pinned: boolean) => void;
}

// ============================================================================
// Constants
// ============================================================================

const MENU_WIDTH = 0.22; // meters - compact for wrist
const MENU_HEIGHT = 0.28; // meters - tall enough for 3-4 buttons
const MENU_DEPTH = 0.02; // meters - slim profile
const BUTTON_SIZE = 0.05; // meters - large enough for VR interaction
const BUTTON_DEPTH = 0.015; // meters
const BUTTON_PRESS_DEPTH = 0.006; // meters
const BUTTON_GAP = 0.008; // meters
const WRIST_OFFSET_Y = 0.12; // meters above wrist
const WRIST_OFFSET_Z = 0.05; // meters forward from wrist

// ============================================================================
// Button Component
// ============================================================================

interface WristButton3DProps {
  position: [number, number, number];
  icon: string;
  label: string;
  color?: string;
  accentColor: string;
  onClick: () => void;
}

function WristButton3D({
  position,
  icon,
  label,
  color,
  accentColor,
  onClick,
}: WristButton3DProps) {
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);

  const { pressZ, glowIntensity, scale } = useSpring({
    pressZ: pressed ? -BUTTON_PRESS_DEPTH : 0,
    glowIntensity: hovered ? 0.5 : 0.2,
    scale: hovered ? 1.08 : 1,
    config: { tension: 400, friction: 30 },
  });

  const baseColor = color || '#2a2a3a';

  return (
    <animated.group position={position} scale={scale}>
      {/* Button body */}
      <animated.mesh
        name={`wrist-button-${label?.replace(/\s+/g, '-').toLowerCase()}`}
        position-z={pressZ}
        onPointerDown={(e) => {
          e.stopPropagation();
          setPressed(true);
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          if (pressed) onClick();
          setPressed(false);
        }}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => {
          setHovered(false);
          setPressed(false);
        }}
      >
        <cylinderGeometry args={[BUTTON_SIZE / 2, BUTTON_SIZE / 2, BUTTON_DEPTH, 24]} />
        <animated.meshStandardMaterial
          color={hovered ? '#3a3a4a' : baseColor}
          emissive={accentColor}
          emissiveIntensity={glowIntensity}
          metalness={0.4}
          roughness={0.5}
        />
      </animated.mesh>

      {/* Icon */}
      <animated.group position-z={pressZ.to((z) => z + BUTTON_DEPTH / 2 + 0.002)}>
        <Text
          fontSize={0.022}
          color={hovered ? '#ffffff' : '#e0e0e0'}
          anchorX="center"
          anchorY="middle"
        >
          {icon}
        </Text>
      </animated.group>

      {/* Label */}
      <Text
        position={[0, -BUTTON_SIZE / 2 - 0.012, 0.01]}
        fontSize={0.007}
        color="#a0a0a0"
        anchorX="center"
        anchorY="top"
      >
        {label}
      </Text>
    </animated.group>
  );
}

// ============================================================================
// Main Wrist Menu Component
// ============================================================================

export function WristMenu({
  actions = [],
  hand = 'left',
  offset = WRIST_OFFSET_Y,
  accentColor = '#6366f1',
  visible = true,
  initialPinned = false,
  onPinChange,
}: WristMenuProps) {
  const groupRef = useRef<THREE.Group>(null);
  const { gl, camera } = useThree();
  const { session } = useXR();

  // Reusable Vector3 objects to avoid GC pressure in useFrame
  const upVectorRef = useRef(new THREE.Vector3(0, 1, 0));
  const directionRef = useRef(new THREE.Vector3());
  const tempVec3Ref = useRef(new THREE.Vector3());

  // State
  const [isPinned, setIsPinned] = useState(initialPinned);
  const [showFromController, setShowFromController] = useState(false);

  // Get hand tracking data
  const menuGesture = useMenuGesture(hand);
  const { left, right } = useHandGestures();
  const handState = hand === 'left' ? left : right;

  // Detect controller button press (B/Y button) to toggle menu
  useEffect(() => {
    if (!session) return;

    let lastButtonState = false;

    const checkControllers = () => {
      for (const source of session.inputSources) {
        if (source.gamepad && source.handedness === hand) {
          const buttons = source.gamepad.buttons;
          if (buttons.length > 2) {
            const menuPressed = buttons[1]?.pressed || buttons[4]?.pressed; // B or Y button
            if (!menuPressed && lastButtonState) {
              setShowFromController((prev) => !prev);
            }
            lastButtonState = menuPressed;
          }
        }
      }
    };

    const interval = setInterval(checkControllers, 50);
    return () => clearInterval(interval);
  }, [session, hand]);

  // Haptic feedback helper
  const triggerHaptic = useCallback(
    (intensity: number = 0.3, duration: number = 30) => {
      if (!session) return;

      for (const source of session.inputSources) {
        if (source.handedness === hand && source.gamepad?.hapticActuators?.[0]) {
          source.gamepad.hapticActuators[0].pulse(intensity, duration);
        }
      }
    },
    [session, hand]
  );

  // Handle pin toggle
  const handlePinToggle = useCallback(() => {
    const newPinned = !isPinned;
    setIsPinned(newPinned);
    triggerHaptic(0.2, 20);
    onPinChange?.(newPinned);
  }, [isPinned, triggerHaptic, onPinChange]);

  // Default actions if none provided
  const defaultActions: WristMenuAction[] = useMemo(
    () => [
      {
        id: 'widgets',
        icon: '⊞',
        label: 'Widgets',
        color: accentColor,
        onClick: () => {
          triggerHaptic(0.3, 30);
          console.log('[WristMenu] Widgets clicked');
        },
      },
      {
        id: 'tools',
        icon: '🛠',
        label: 'Tools',
        onClick: () => {
          triggerHaptic(0.3, 30);
          console.log('[WristMenu] Tools clicked');
        },
      },
      {
        id: 'settings',
        icon: '⚙',
        label: 'Settings',
        onClick: () => {
          triggerHaptic(0.3, 30);
          console.log('[WristMenu] Settings clicked');
        },
      },
    ],
    [accentColor, triggerHaptic]
  );

  const menuActions = actions.length > 0 ? actions : defaultActions;

  // Add pin button to actions
  const allActions = useMemo(() => {
    return [
      ...menuActions,
      {
        id: 'pin',
        icon: isPinned ? '📍' : '📌',
        label: isPinned ? 'Unpin' : 'Pin',
        onClick: handlePinToggle,
      },
    ];
  }, [menuActions, isPinned, handlePinToggle]);

  // Calculate button positions
  const buttonPositions = useMemo(() => {
    const positions: [number, number, number][] = [];
    const startY = ((allActions.length - 1) * (BUTTON_SIZE + BUTTON_GAP)) / 2;

    allActions.forEach((_, i) => {
      const y = startY - i * (BUTTON_SIZE + BUTTON_GAP);
      positions.push([0, y, MENU_DEPTH / 2 + BUTTON_DEPTH / 2 + 0.002]);
    });

    return positions;
  }, [allActions.length]);

  // Visibility logic - show when:
  // 1. Pinned by user
  // 2. Hand gesture detected (palm up + wrist visible)
  // 3. Toggled via controller button
  // 4. Hand is being tracked
  const shouldShow =
    visible &&
    (isPinned ||
      (menuGesture.isMenuGesture && handState.isTracking) ||
      showFromController);

  // Animate visibility
  const { opacity, scale } = useSpring({
    opacity: shouldShow ? 1 : 0,
    scale: shouldShow ? 1 : 0.5,
    config: { tension: 300, friction: 25 },
  });

  // Position - follow wrist when not pinned
  // Uses reusable Vector3 objects to avoid GC pressure
  useFrame((state) => {
    if (!groupRef.current || !handState.isTracking) return;

    if (isPinned) {
      // Keep current position when pinned
      return;
    }

    // Follow wrist position with offset - reuse tempVec3Ref
    tempVec3Ref.current.copy(handState.wristPosition);

    // Add vertical offset (above wrist) - reuse upVectorRef
    upVectorRef.current.set(0, 1, 0);
    tempVec3Ref.current.add(upVectorRef.current.multiplyScalar(offset));

    // Add forward offset (toward palm) - reuse directionRef for palmDir calculation
    directionRef.current.copy(handState.palmPosition).sub(handState.wristPosition).normalize();
    tempVec3Ref.current.add(directionRef.current.multiplyScalar(WRIST_OFFSET_Z));

    // Smooth follow with lerp
    groupRef.current.position.lerp(tempVec3Ref.current, 0.15);

    // Billboard rotation - face the camera - reuse directionRef
    const cameraPos = state.camera.position;
    const menuPos = groupRef.current.position;

    directionRef.current.set(
      cameraPos.x - menuPos.x,
      0, // Keep upright
      cameraPos.z - menuPos.z
    ).normalize();

    const angle = Math.atan2(directionRef.current.x, directionRef.current.z);

    // Smooth rotation (no need for Euler object, just use the angle directly)
    groupRef.current.rotation.y = THREE.MathUtils.lerp(
      groupRef.current.rotation.y,
      angle,
      0.1
    );
  });

  // Early return if not visible
  if (!shouldShow && opacity.get() < 0.01) {
    return null;
  }

  return (
    <animated.group
      ref={groupRef}
      scale={scale}
      name="wrist-menu"
    >
      {/* Backplate */}
      <mesh>
        <RoundedBox
          args={[MENU_WIDTH, MENU_HEIGHT, MENU_DEPTH]}
          radius={0.015}
          smoothness={4}
        >
          <meshStandardMaterial
            color="#1a1a25"
            emissive={accentColor}
            emissiveIntensity={0.05}
            metalness={0.3}
            roughness={0.7}
            transparent
            opacity={0.95}
          />
        </RoundedBox>
      </mesh>

      {/* Rim glow */}
      <mesh position={[0, 0, -MENU_DEPTH / 2 - 0.001]}>
        <RoundedBox
          args={[MENU_WIDTH + 0.004, MENU_HEIGHT + 0.004, 0.001]}
          radius={0.016}
          smoothness={4}
        >
          <meshBasicMaterial
            color={accentColor}
            transparent
            opacity={0.2}
          />
        </RoundedBox>
      </mesh>

      {/* Action buttons */}
      {allActions.map((action, i) => (
        <WristButton3D
          key={action.id}
          position={buttonPositions[i]}
          icon={action.icon}
          label={action.label}
          color={action.color}
          accentColor={accentColor}
          onClick={action.onClick}
        />
      ))}

      {/* Hand indicator (shows which hand menu is on) */}
      <Text
        position={[0, MENU_HEIGHT / 2 - 0.02, MENU_DEPTH / 2 + 0.001]}
        fontSize={0.008}
        color="#666666"
        anchorX="center"
        anchorY="middle"
      >
        {hand === 'left' ? '← LEFT' : 'RIGHT →'}
      </Text>

      {/* Soft point light for depth */}
      <pointLight
        position={[0, 0, 0.08]}
        intensity={0.15}
        distance={0.25}
        color={accentColor}
      />
    </animated.group>
  );
}

export default WristMenu;
