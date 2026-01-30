/**
 * StickerNest - VR Tool Hub (Sleek Edition)
 *
 * A modern, glassmorphic floating toolbar for VR/AR.
 * Inspired by Meta Quest 3 and Apple Vision Pro design language.
 *
 * Features:
 * - Frosted glass aesthetic with subtle transparency
 * - Pill-shaped flat buttons (not chunky cylinders)
 * - Subtle glow effects on active states
 * - Paper-thin profile for elegance
 * - Hand/controller tracking support
 */

import React, {
  useState,
  useCallback,
  useRef,
  useMemo,
  useEffect,
} from 'react';
import { useFrame, useThree, ThreeEvent } from '@react-three/fiber';
import { Text, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { animated, useSpring } from '@react-spring/three';
// Note: useMenuGesture removed - toolbar now controlled by button toggle only
import { useVRToolHubStore } from '../../../state/useVRToolHubStore';
import { useSpatialModeStore, useSpatialInteractionMode } from '../../../state/useSpatialModeStore';
import { useGridStore } from '../../../state/useGridStore';

// ============================================================================
// Types
// ============================================================================

export type VRToolType = 'select' | 'move' | 'resize' | 'rotate' | 'draw' | 'widget';

export interface VRToolHubSleekProps {
  activeTool?: VRToolType;
  onToolChange?: (tool: VRToolType) => void;
  onUndo?: () => void;
  onRedo?: () => void;
  onAddWidget?: () => void;
  onSettings?: () => void;
  accentColor?: string;
  visible?: boolean;
  position?: [number, number, number];
}

// ============================================================================
// Constants - Sleek Dimensions
// ============================================================================

const HUB_WIDTH = 0.58; // Increased to fit grid, passthrough, and mode toggles
const HUB_HEIGHT = 0.12;
const HUB_DEPTH = 0.006;
const HUB_CORNER_RADIUS = 0.018;

const BUTTON_WIDTH = 0.048;
const BUTTON_HEIGHT = 0.032;
const BUTTON_DEPTH = 0.003;
const BUTTON_GAP = 0.006;

const ACTION_BUTTON_SIZE = 0.026;
const ACTION_BUTTON_DEPTH = 0.003;

// ============================================================================
// Color Palette
// ============================================================================

const palette = {
  panelBg: '#14142a',
  buttonDefault: '#2a2a45',
  buttonHover: '#3a3a58',
  iconDefault: '#9090a8',
  iconHover: '#e0e0f0',
  iconActive: '#ffffff',
  divider: '#ffffff', // Alpha handled via material opacity
};

// ============================================================================
// Pill Button Component
// ============================================================================

interface PillButtonProps {
  position: [number, number, number];
  icon: string;
  label: string;
  active?: boolean;
  accentColor: string;
  onClick: () => void;
}

function PillButton({
  position,
  icon,
  label,
  active = false,
  accentColor,
  onClick,
}: PillButtonProps) {
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);

  const { pressZ, glowIntensity, scaleVal } = useSpring({
    pressZ: pressed ? -0.002 : 0,
    glowIntensity: active ? 0.35 : hovered ? 0.15 : 0,
    scaleVal: hovered ? 1.03 : 1,
    config: { tension: 450, friction: 26 },
  });

  const backgroundColor = active
    ? accentColor
    : hovered
      ? palette.buttonHover
      : palette.buttonDefault;

  const iconColor = active || hovered ? palette.iconActive : palette.iconDefault;

  const handlePointerDown = useCallback((e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setPressed(true);
  }, []);

  const handlePointerUp = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      if (pressed) onClick();
      setPressed(false);
    },
    [pressed, onClick]
  );

  return (
    <animated.group position={position} scale={scaleVal}>
      {/* Glow layer behind button */}
      {(active || hovered) && (
        <mesh position={[0, 0, -0.002]}>
          <RoundedBox
            args={[BUTTON_WIDTH + 0.006, BUTTON_HEIGHT + 0.006, 0.001]}
            radius={(BUTTON_HEIGHT + 0.006) / 2}
            smoothness={6}
          >
            <meshBasicMaterial
              color={accentColor}
              transparent
              opacity={active ? 0.25 : 0.12}
            />
          </RoundedBox>
        </mesh>
      )}

      {/* Main pill button */}
      <animated.mesh
        position-z={pressZ}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => {
          setHovered(false);
          setPressed(false);
        }}
        pointerEventsType="all"
      >
        <RoundedBox
          args={[BUTTON_WIDTH, BUTTON_HEIGHT, BUTTON_DEPTH]}
          radius={BUTTON_HEIGHT / 2}
          smoothness={8}
        >
          <animated.meshPhysicalMaterial
            color={backgroundColor}
            transparent
            opacity={0.85}
            metalness={0.05}
            roughness={0.25}
            emissive={accentColor}
            emissiveIntensity={glowIntensity}
            clearcoat={0.15}
            clearcoatRoughness={0.5}
          />
        </RoundedBox>
      </animated.mesh>

      {/* Icon */}
      <animated.group position-z={pressZ.to((z) => z + BUTTON_DEPTH / 2 + 0.001)}>
        <Text
          fontSize={0.014}
          color={iconColor}
          anchorX="center"
          anchorY="middle"
        >
          {icon}
        </Text>
      </animated.group>

      {/* Label below */}
      <Text
        position={[0, -BUTTON_HEIGHT / 2 - 0.008, 0.002]}
        fontSize={0.006}
        color={active ? palette.iconActive : palette.iconDefault}
        anchorX="center"
        anchorY="top"
      >
        {label}
      </Text>

      {/* Active underline indicator */}
      {active && (
        <mesh position={[0, -BUTTON_HEIGHT / 2 - 0.002, BUTTON_DEPTH / 2 + 0.001]}>
          <planeGeometry args={[BUTTON_WIDTH * 0.5, 0.0015]} />
          <meshBasicMaterial color={accentColor} transparent opacity={0.9} />
        </mesh>
      )}
    </animated.group>
  );
}

// ============================================================================
// Small Action Button Component
// ============================================================================

interface ActionButtonProps {
  position: [number, number, number];
  icon: string;
  tooltip: string;
  onClick: () => void;
  accentColor: string;
  primary?: boolean;
}

function ActionButton({
  position,
  icon,
  tooltip,
  onClick,
  accentColor,
  primary = false,
}: ActionButtonProps) {
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);

  const { pressZ, glowIntensity } = useSpring({
    pressZ: pressed ? -0.001 : 0,
    glowIntensity: hovered ? 0.35 : primary ? 0.2 : 0,
    config: { tension: 500, friction: 25 },
  });

  const baseColor = primary ? accentColor : palette.buttonDefault;

  return (
    <group position={position}>
      {/* Glow */}
      {(hovered || primary) && (
        <mesh position={[0, 0, -0.001]}>
          <RoundedBox
            args={[ACTION_BUTTON_SIZE + 0.004, ACTION_BUTTON_SIZE + 0.004, 0.001]}
            radius={0.006}
            smoothness={4}
          >
            <meshBasicMaterial
              color={primary ? accentColor : palette.buttonHover}
              transparent
              opacity={hovered ? 0.25 : 0.15}
            />
          </RoundedBox>
        </mesh>
      )}

      {/* Button */}
      <animated.mesh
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
        pointerEventsType="all"
      >
        <RoundedBox
          args={[ACTION_BUTTON_SIZE, ACTION_BUTTON_SIZE, ACTION_BUTTON_DEPTH]}
          radius={0.005}
          smoothness={4}
        >
          <animated.meshPhysicalMaterial
            color={hovered ? palette.buttonHover : baseColor}
            transparent
            opacity={0.85}
            metalness={0.05}
            roughness={0.3}
            emissive={primary ? accentColor : '#6366f1'}
            emissiveIntensity={glowIntensity}
            clearcoat={0.1}
            clearcoatRoughness={0.6}
          />
        </RoundedBox>
      </animated.mesh>

      {/* Icon */}
      <animated.group position-z={pressZ.to((z) => z + ACTION_BUTTON_DEPTH / 2 + 0.001)}>
        <Text
          fontSize={0.012}
          color={hovered || primary ? palette.iconActive : palette.iconDefault}
          anchorX="center"
          anchorY="middle"
        >
          {icon}
        </Text>
      </animated.group>
    </group>
  );
}

// ============================================================================
// Mode Toggle Button Component (Edit/View)
// ============================================================================

interface ModeToggleButtonProps {
  position: [number, number, number];
  isEditMode: boolean;
  onToggle: () => void;
  accentColor: string;
}

function ModeToggleButton({
  position,
  isEditMode,
  onToggle,
  accentColor,
}: ModeToggleButtonProps) {
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);

  const toggleWidth = 0.065;
  const toggleHeight = 0.028;

  const { pressZ, glowIntensity, knobX } = useSpring({
    pressZ: pressed ? -0.001 : 0,
    glowIntensity: hovered ? 0.3 : 0.15,
    knobX: isEditMode ? toggleWidth / 4 : -toggleWidth / 4,
    config: { tension: 400, friction: 28 },
  });

  // Colors based on mode
  const trackColor = isEditMode ? accentColor : '#3a3a58';
  const editColor = isEditMode ? '#ffffff' : palette.iconDefault;
  const viewColor = !isEditMode ? '#ffffff' : palette.iconDefault;

  return (
    <group position={position}>
      {/* Label */}
      <Text
        position={[0, toggleHeight / 2 + 0.012, 0.002]}
        fontSize={0.007}
        color={isEditMode ? accentColor : '#60a5fa'}
        anchorX="center"
        anchorY="bottom"
        fontWeight="bold"
      >
        {isEditMode ? 'EDIT' : 'VIEW'}
      </Text>

      {/* Glow layer */}
      {hovered && (
        <mesh position={[0, 0, -0.002]}>
          <RoundedBox
            args={[toggleWidth + 0.008, toggleHeight + 0.008, 0.001]}
            radius={toggleHeight / 2 + 0.002}
            smoothness={6}
          >
            <meshBasicMaterial
              color={isEditMode ? accentColor : '#60a5fa'}
              transparent
              opacity={0.2}
            />
          </RoundedBox>
        </mesh>
      )}

      {/* Toggle track */}
      <animated.mesh
        position-z={pressZ}
        onPointerDown={(e) => {
          e.stopPropagation();
          setPressed(true);
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          if (pressed) onToggle();
          setPressed(false);
        }}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => {
          setHovered(false);
          setPressed(false);
        }}
        pointerEventsType="all"
      >
        <RoundedBox
          args={[toggleWidth, toggleHeight, 0.004]}
          radius={toggleHeight / 2}
          smoothness={8}
        >
          <animated.meshPhysicalMaterial
            color={trackColor}
            transparent
            opacity={0.9}
            metalness={0.05}
            roughness={0.3}
            emissive={isEditMode ? accentColor : '#60a5fa'}
            emissiveIntensity={glowIntensity}
            clearcoat={0.1}
          />
        </RoundedBox>
      </animated.mesh>

      {/* Toggle knob */}
      <animated.mesh position-x={knobX} position-z={0.003}>
        <RoundedBox
          args={[0.022, toggleHeight - 0.006, 0.003]}
          radius={(toggleHeight - 0.006) / 2}
          smoothness={6}
        >
          <meshPhysicalMaterial
            color="#ffffff"
            metalness={0.1}
            roughness={0.2}
            clearcoat={0.3}
          />
        </RoundedBox>
      </animated.mesh>

      {/* Mode icons on sides */}
      <Text
        position={[-toggleWidth / 2 - 0.012, 0, 0.002]}
        fontSize={0.009}
        color={viewColor}
        anchorX="center"
        anchorY="middle"
      >
        👁
      </Text>
      <Text
        position={[toggleWidth / 2 + 0.012, 0, 0.002]}
        fontSize={0.009}
        color={editColor}
        anchorX="center"
        anchorY="middle"
      >
        ✎
      </Text>
    </group>
  );
}

// ============================================================================
// Passthrough Toggle Button Component
// ============================================================================

interface PassthroughToggleButtonProps {
  position: [number, number, number];
  isEnabled: boolean;
  onToggle: () => void;
  accentColor: string;
}

function PassthroughToggleButton({
  position,
  isEnabled,
  onToggle,
  accentColor,
}: PassthroughToggleButtonProps) {
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);

  const buttonSize = 0.032;

  const { pressZ, glowIntensity } = useSpring({
    pressZ: pressed ? -0.001 : 0,
    glowIntensity: hovered ? 0.35 : isEnabled ? 0.25 : 0,
    config: { tension: 450, friction: 26 },
  });

  // Colors based on passthrough state
  const bgColor = isEnabled ? '#22c55e' : palette.buttonDefault; // Green when enabled
  const iconColor = isEnabled || hovered ? palette.iconActive : palette.iconDefault;

  return (
    <group position={position}>
      {/* Label */}
      <Text
        position={[0, buttonSize / 2 + 0.012, 0.002]}
        fontSize={0.006}
        color={isEnabled ? '#22c55e' : palette.iconDefault}
        anchorX="center"
        anchorY="bottom"
        fontWeight="bold"
      >
        {isEnabled ? 'AR' : 'VR'}
      </Text>

      {/* Glow layer */}
      {(hovered || isEnabled) && (
        <mesh position={[0, 0, -0.002]}>
          <RoundedBox
            args={[buttonSize + 0.006, buttonSize + 0.006, 0.001]}
            radius={0.008}
            smoothness={6}
          >
            <meshBasicMaterial
              color={isEnabled ? '#22c55e' : accentColor}
              transparent
              opacity={0.2}
            />
          </RoundedBox>
        </mesh>
      )}

      {/* Button */}
      <animated.mesh
        position-z={pressZ}
        onPointerDown={(e) => {
          e.stopPropagation();
          setPressed(true);
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          if (pressed) onToggle();
          setPressed(false);
        }}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => {
          setHovered(false);
          setPressed(false);
        }}
        pointerEventsType="all"
      >
        <RoundedBox
          args={[buttonSize, buttonSize, 0.004]}
          radius={0.006}
          smoothness={8}
        >
          <animated.meshPhysicalMaterial
            color={bgColor}
            transparent
            opacity={0.9}
            metalness={0.05}
            roughness={0.3}
            emissive={isEnabled ? '#22c55e' : accentColor}
            emissiveIntensity={glowIntensity}
            clearcoat={0.1}
          />
        </RoundedBox>
      </animated.mesh>

      {/* Icon - eye for passthrough */}
      <animated.group position-z={pressZ.to((z) => z + 0.003)}>
        <Text
          fontSize={0.014}
          color={iconColor}
          anchorX="center"
          anchorY="middle"
        >
          {isEnabled ? '👁' : '🌌'}
        </Text>
      </animated.group>
    </group>
  );
}

// ============================================================================
// Grid Toggle Button Component
// ============================================================================

interface GridToggleButtonProps {
  position: [number, number, number];
  isVisible: boolean;
  onToggle: () => void;
  accentColor: string;
}

function GridToggleButton({
  position,
  isVisible,
  onToggle,
  accentColor,
}: GridToggleButtonProps) {
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);

  const buttonSize = 0.032;

  const { pressZ, glowIntensity } = useSpring({
    pressZ: pressed ? -0.001 : 0,
    glowIntensity: hovered ? 0.35 : isVisible ? 0.25 : 0,
    config: { tension: 450, friction: 26 },
  });

  // Colors based on grid visibility state
  const bgColor = isVisible ? accentColor : palette.buttonDefault;
  const iconColor = isVisible || hovered ? palette.iconActive : palette.iconDefault;

  return (
    <group position={position}>
      {/* Label */}
      <Text
        position={[0, buttonSize / 2 + 0.012, 0.002]}
        fontSize={0.006}
        color={isVisible ? accentColor : palette.iconDefault}
        anchorX="center"
        anchorY="bottom"
        fontWeight="bold"
      >
        GRID
      </Text>

      {/* Glow layer */}
      {(hovered || isVisible) && (
        <mesh position={[0, 0, -0.002]}>
          <RoundedBox
            args={[buttonSize + 0.006, buttonSize + 0.006, 0.001]}
            radius={0.008}
            smoothness={6}
          >
            <meshBasicMaterial
              color={accentColor}
              transparent
              opacity={0.2}
            />
          </RoundedBox>
        </mesh>
      )}

      {/* Button */}
      <animated.mesh
        position-z={pressZ}
        onPointerDown={(e) => {
          e.stopPropagation();
          setPressed(true);
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          if (pressed) onToggle();
          setPressed(false);
        }}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => {
          setHovered(false);
          setPressed(false);
        }}
        pointerEventsType="all"
      >
        <RoundedBox
          args={[buttonSize, buttonSize, 0.004]}
          radius={0.006}
          smoothness={8}
        >
          <animated.meshPhysicalMaterial
            color={bgColor}
            transparent
            opacity={0.9}
            metalness={0.05}
            roughness={0.3}
            emissive={accentColor}
            emissiveIntensity={glowIntensity}
            clearcoat={0.1}
          />
        </RoundedBox>
      </animated.mesh>

      {/* Grid icon */}
      <animated.group position-z={pressZ.to((z) => z + 0.003)}>
        <Text
          fontSize={0.014}
          color={iconColor}
          anchorX="center"
          anchorY="middle"
        >
          ⊞
        </Text>
      </animated.group>
    </group>
  );
}

// ============================================================================
// Glass Backplate Component
// ============================================================================

interface GlassBackplateProps {
  width: number;
  height: number;
  depth: number;
  cornerRadius: number;
  accentColor: string;
}

function GlassBackplate({
  width,
  height,
  depth,
  cornerRadius,
  accentColor,
}: GlassBackplateProps) {
  return (
    <group>
      {/* Main glass panel */}
      <RoundedBox
        args={[width, height, depth]}
        radius={cornerRadius}
        smoothness={8}
      >
        <meshPhysicalMaterial
          color={palette.panelBg}
          transparent
          opacity={0.82}
          metalness={0}
          roughness={0.12}
          transmission={0.15}
          thickness={0.004}
          clearcoat={0.25}
          clearcoatRoughness={0.35}
          envMapIntensity={1.0}
        />
      </RoundedBox>

      {/* Top edge highlight */}
      <mesh position={[0, height / 2 - 0.001, depth / 2 + 0.0003]}>
        <planeGeometry args={[width - cornerRadius * 2, 0.0008]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.1} />
      </mesh>

      {/* Subtle rim glow */}
      <mesh position={[0, 0, -depth / 2 - 0.0005]}>
        <RoundedBox
          args={[width + 0.003, height + 0.003, 0.001]}
          radius={cornerRadius + 0.001}
          smoothness={6}
        >
          <meshBasicMaterial color={accentColor} transparent opacity={0.08} />
        </RoundedBox>
      </mesh>
    </group>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function VRToolHubSleek({
  activeTool: propActiveTool,
  onToolChange,
  onUndo,
  onRedo,
  onAddWidget,
  onSettings,
  accentColor: propAccentColor,
  visible = true,
  position: fixedPosition,
}: VRToolHubSleekProps) {
  const groupRef = useRef<THREE.Group>(null);
  const { gl } = useThree();

  // Reusable Vector3 to avoid GC pressure in useFrame
  const directionRef = useRef(new THREE.Vector3());

  // Store state
  const {
    isPinned,
    togglePin,
    activeTool: storeActiveTool,
    setActiveTool: storeSetActiveTool,
    accentColor: storeAccentColor,
  } = useVRToolHubStore();

  // Spatial interaction mode (edit/view)
  const interactionMode = useSpatialInteractionMode();
  const toggleInteractionMode = useSpatialModeStore((state) => state.toggleInteractionMode);
  const isEditMode = interactionMode === 'edit';

  // Passthrough mode (AR simulation)
  const passthroughEnabled = useSpatialModeStore((state) => state.passthroughEnabled);
  const togglePassthrough = useSpatialModeStore((state) => state.togglePassthrough);

  // Grid visibility
  const gridVisible = useGridStore((state) => state.visible);
  const toggleGridVisibility = useGridStore((state) => state.toggleVisibility);

  const activeTool = propActiveTool ?? storeActiveTool;
  const accentColor = propAccentColor ?? storeAccentColor;

  // Toolbar visibility - controlled by button toggle only (no auto-show, no gesture activation)
  const [isToolbarVisible, setIsToolbarVisible] = useState(false);

  // Haptic feedback (defined before useEffect that uses it)
  const triggerHaptic = useCallback(
    (intensity: number = 0.4, duration: number = 40) => {
      const session = gl.xr?.getSession?.();
      if (!session) return;

      for (const source of session.inputSources) {
        if (source.gamepad?.hapticActuators?.[0]) {
          source.gamepad.hapticActuators[0].pulse(intensity, duration);
        }
      }
    },
    [gl.xr]
  );

  // Controller toggle detection - B/Y button toggles toolbar visibility
  useEffect(() => {
    const session = gl.xr?.getSession?.();
    if (!session) return;

    let lastButtonState = false;

    const checkControllers = () => {
      for (const source of session.inputSources) {
        if (source.gamepad) {
          const buttons = source.gamepad.buttons;
          if (buttons.length > 4) {
            // B button (index 5) or Y button (index 5) on most controllers
            const menuPressed = buttons[4]?.pressed || buttons[5]?.pressed;
            // Toggle on button release
            if (!menuPressed && lastButtonState) {
              setIsToolbarVisible((prev) => !prev);
              triggerHaptic(0.3, 40);
            }
            lastButtonState = menuPressed;
          }
        }
      }
    };

    const interval = setInterval(checkControllers, 50);
    return () => clearInterval(interval);
  }, [gl.xr, triggerHaptic]);

  // Tool configuration with cleaner icons
  const tools: { type: VRToolType; icon: string; label: string }[] = [
    { type: 'select', icon: '◇', label: 'Select' },
    { type: 'move', icon: '✥', label: 'Move' },
    { type: 'resize', icon: '⤢', label: 'Resize' },
    { type: 'rotate', icon: '↻', label: 'Rotate' },
    { type: 'draw', icon: '✎', label: 'Draw' },
    { type: 'widget', icon: '⊞', label: 'Widget' },
  ];

  const handleToolSelect = useCallback(
    (tool: VRToolType) => {
      triggerHaptic(0.25, 25);
      storeSetActiveTool(tool);
      onToolChange?.(tool);
    },
    [onToolChange, storeSetActiveTool, triggerHaptic]
  );

  const handlePinToggle = useCallback(() => {
    triggerHaptic(0.2, 20);
    togglePin();
  }, [togglePin, triggerHaptic]);

  const handleModeToggle = useCallback(() => {
    triggerHaptic(0.3, 30);
    toggleInteractionMode();
  }, [toggleInteractionMode, triggerHaptic]);

  const handlePassthroughToggle = useCallback(() => {
    triggerHaptic(0.3, 30);
    togglePassthrough();
  }, [togglePassthrough, triggerHaptic]);

  const handleGridToggle = useCallback(() => {
    triggerHaptic(0.25, 25);
    toggleGridVisibility();
  }, [toggleGridVisibility, triggerHaptic]);

  // Calculate button positions
  const toolButtonPositions = useMemo(() => {
    const startX = -((tools.length - 1) * (BUTTON_WIDTH + BUTTON_GAP)) / 2;
    return tools.map(
      (_, i) =>
        [startX + i * (BUTTON_WIDTH + BUTTON_GAP), 0.018, HUB_DEPTH / 2 + 0.002] as [
          number,
          number,
          number
        ]
    );
  }, [tools.length]);

  // Action button positions (bottom row)
  const actionY = -0.032;
  const actionZ = HUB_DEPTH / 2 + 0.002;
  const actionSpacing = 0.034;
  const actionButtonPositions: [number, number, number][] = [
    [-actionSpacing * 2, actionY, actionZ],
    [-actionSpacing, actionY, actionZ],
    [0, actionY, actionZ],
    [actionSpacing, actionY, actionZ],
    [actionSpacing * 2, actionY, actionZ],
  ];

  // Visibility - only via button toggle (or pinned)
  const shouldShow = visible && (isPinned || isToolbarVisible);

  const { opacity, scale } = useSpring({
    opacity: shouldShow ? 1 : 0,
    scale: shouldShow ? 1 : 0.85,
    config: { tension: 350, friction: 28 },
  });

  // Position calculation - fixed position in front of user
  const hubPosition = useMemo(() => {
    if (fixedPosition) return fixedPosition;
    if (isPinned) return undefined;
    return [0, 1.35, -0.45] as [number, number, number];
  }, [fixedPosition, isPinned]);

  // Frame update - billboard behavior (face camera)
  // Uses reusable Vector3 to avoid GC pressure
  useFrame((state) => {
    if (!groupRef.current) return;

    // Face camera - reuse directionRef to avoid creating new Vector3 every frame
    const cameraPos = state.camera.position;
    const groupPos = groupRef.current.position;
    directionRef.current.set(
      cameraPos.x - groupPos.x,
      0,
      cameraPos.z - groupPos.z
    ).normalize();
    const angle = Math.atan2(directionRef.current.x, directionRef.current.z);
    groupRef.current.rotation.y = angle;
  });

  if (!shouldShow && opacity.get() < 0.01) {
    return null;
  }

  return (
    <animated.group ref={groupRef} position={hubPosition} scale={scale}>
      {/* Glass backplate */}
      <GlassBackplate
        width={HUB_WIDTH}
        height={HUB_HEIGHT}
        depth={HUB_DEPTH}
        cornerRadius={HUB_CORNER_RADIUS}
        accentColor={accentColor}
      />

      {/* Tool buttons */}
      {tools.map((tool, i) => (
        <PillButton
          key={tool.type}
          position={toolButtonPositions[i]}
          icon={tool.icon}
          label={tool.label}
          active={activeTool === tool.type && isEditMode}
          accentColor={accentColor}
          onClick={() => handleToolSelect(tool.type)}
        />
      ))}

      {/* Vertical divider between tools and toggles */}
      <mesh position={[HUB_WIDTH / 2 - 0.1, 0.018, HUB_DEPTH / 2 + 0.001]}>
        <planeGeometry args={[0.001, BUTTON_HEIGHT + 0.01]} />
        <meshBasicMaterial color={palette.divider} transparent opacity={0.1} />
      </mesh>

      {/* Grid Toggle */}
      <GridToggleButton
        position={[HUB_WIDTH / 2 - 0.115, 0.018, HUB_DEPTH / 2 + 0.002]}
        isVisible={gridVisible}
        onToggle={handleGridToggle}
        accentColor={accentColor}
      />

      {/* Passthrough Toggle (VR/AR environment) */}
      <PassthroughToggleButton
        position={[HUB_WIDTH / 2 - 0.075, 0.018, HUB_DEPTH / 2 + 0.002]}
        isEnabled={passthroughEnabled}
        onToggle={handlePassthroughToggle}
        accentColor={accentColor}
      />

      {/* Vertical divider between passthrough and mode toggle */}
      <mesh position={[HUB_WIDTH / 2 - 0.05, 0.018, HUB_DEPTH / 2 + 0.001]}>
        <planeGeometry args={[0.001, BUTTON_HEIGHT + 0.01]} />
        <meshBasicMaterial color={palette.divider} transparent opacity={0.1} />
      </mesh>

      {/* Mode Toggle (Edit/View) */}
      <ModeToggleButton
        position={[HUB_WIDTH / 2 - 0.015, 0.018, HUB_DEPTH / 2 + 0.002]}
        isEditMode={isEditMode}
        onToggle={handleModeToggle}
        accentColor={accentColor}
      />

      {/* Divider line */}
      <mesh position={[0, -0.008, HUB_DEPTH / 2 + 0.001]}>
        <planeGeometry args={[HUB_WIDTH - 0.03, 0.0006]} />
        <meshBasicMaterial color={palette.divider} transparent opacity={0.06} />
      </mesh>

      {/* Action buttons */}
      <ActionButton
        position={actionButtonPositions[0]}
        icon="↩"
        tooltip="Undo"
        onClick={() => onUndo?.()}
        accentColor={accentColor}
      />
      <ActionButton
        position={actionButtonPositions[1]}
        icon="↪"
        tooltip="Redo"
        onClick={() => onRedo?.()}
        accentColor={accentColor}
      />
      <ActionButton
        position={actionButtonPositions[2]}
        icon="+"
        tooltip="Add Widget"
        onClick={() => onAddWidget?.()}
        accentColor={accentColor}
        primary
      />
      <ActionButton
        position={actionButtonPositions[3]}
        icon="⚙"
        tooltip="Settings"
        onClick={() => onSettings?.()}
        accentColor={accentColor}
      />
      <ActionButton
        position={actionButtonPositions[4]}
        icon={isPinned ? '◉' : '○'}
        tooltip={isPinned ? 'Unpin' : 'Pin'}
        onClick={handlePinToggle}
        accentColor={accentColor}
      />

      {/* Ambient accent light */}
      <pointLight
        position={[0, 0, 0.08]}
        intensity={0.06}
        distance={0.25}
        color={accentColor}
      />
    </animated.group>
  );
}

export default VRToolHubSleek;
