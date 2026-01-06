/**
 * StickerNest - Real World Portal Widget
 *
 * Creates an interactive 3D portal that shows the real world (passthrough)
 * when in VR mode. Enhanced version with full move/rotate/resize controls.
 *
 * Features:
 * - Portal "window" into reality using WebXR passthrough
 * - Full 3D transform controls (grab to move, handles to resize)
 * - Rotation gizmo for angling the portal
 * - Multiple portal shapes (rectangle, rounded, circle, arch)
 * - Animated edge effects and portal shimmer
 * - Billboard mode option to always face user
 * - Portal chaining (connect multiple portals)
 *
 * How it works:
 * - Uses depth buffer clearing to create a "hole" for passthrough
 * - Renders frame with metallic/glowing aesthetic
 * - Interactive handles for 3D manipulation
 */

import React, { useRef, useState, useCallback, useMemo, useEffect } from 'react';
import { useFrame, useThree, ThreeEvent } from '@react-three/fiber';
import { Text, RoundedBox } from '@react-three/drei';
import { useXR } from '@react-three/xr';
import { animated, useSpring } from '@react-spring/three';
import * as THREE from 'three';
import type { WidgetManifest } from '../../../types/manifest';
import type { BuiltinWidget } from '../types';

// ============================================================================
// Types
// ============================================================================

export type PortalShape = 'rectangle' | 'rounded' | 'circle' | 'arch' | 'hexagon';

export interface RealWorldPortalProps {
  /** Unique ID for the portal */
  id?: string;
  /** Portal width in meters */
  width?: number;
  /** Portal height in meters */
  height?: number;
  /** Initial position */
  position?: [number, number, number];
  /** Initial rotation (euler angles) */
  rotation?: [number, number, number];
  /** Portal shape */
  shape?: PortalShape;
  /** Frame color */
  frameColor?: string;
  /** Frame thickness in meters */
  frameThickness?: number;
  /** Frame opacity */
  frameOpacity?: number;
  /** Whether portal is active (showing passthrough) */
  active?: boolean;
  /** Portal label */
  label?: string;
  /** Enable shimmer effect */
  enableShimmer?: boolean;
  /** Billboard mode - always face the user */
  billboardMode?: boolean;
  /** Show resize handles */
  showHandles?: boolean;
  /** Called when portal is grabbed */
  onGrab?: () => void;
  /** Called when portal is released */
  onRelease?: () => void;
  /** Called when position changes */
  onPositionChange?: (position: [number, number, number]) => void;
  /** Called when size changes */
  onSizeChange?: (width: number, height: number) => void;
  /** Called when rotation changes */
  onRotationChange?: (rotation: [number, number, number]) => void;
  /** Called when portal is activated/deactivated */
  onActiveChange?: (active: boolean) => void;
}

// ============================================================================
// Constants
// ============================================================================

const MIN_SIZE = 0.15; // Minimum portal size in meters
const MAX_SIZE = 3.0;  // Maximum portal size in meters
const HANDLE_SIZE = 0.025;
const ROTATION_RING_RADIUS = 0.08;

// ============================================================================
// Portal Geometry Generators
// ============================================================================

function createPortalGeometry(
  width: number,
  height: number,
  shape: PortalShape
): THREE.BufferGeometry {
  switch (shape) {
    case 'circle': {
      const radius = Math.min(width, height) / 2;
      return new THREE.CircleGeometry(radius, 64);
    }
    case 'arch': {
      // Rounded top, flat bottom
      const archShape = new THREE.Shape();
      const hw = width / 2;
      const hh = height / 2;
      const archRadius = hw;

      archShape.moveTo(-hw, -hh);
      archShape.lineTo(-hw, hh - archRadius);
      archShape.quadraticCurveTo(-hw, hh, -hw + archRadius * 0.3, hh - archRadius * 0.1);
      archShape.quadraticCurveTo(0, hh + archRadius * 0.2, hw - archRadius * 0.3, hh - archRadius * 0.1);
      archShape.quadraticCurveTo(hw, hh, hw, hh - archRadius);
      archShape.lineTo(hw, -hh);
      archShape.lineTo(-hw, -hh);

      return new THREE.ShapeGeometry(archShape);
    }
    case 'hexagon': {
      const hexShape = new THREE.Shape();
      const size = Math.min(width, height) / 2;
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 3) * i - Math.PI / 2;
        const x = Math.cos(angle) * size;
        const y = Math.sin(angle) * size;
        if (i === 0) hexShape.moveTo(x, y);
        else hexShape.lineTo(x, y);
      }
      hexShape.lineTo(Math.cos(-Math.PI / 2) * size, Math.sin(-Math.PI / 2) * size);
      return new THREE.ShapeGeometry(hexShape);
    }
    case 'rounded': {
      const cornerRadius = Math.min(width, height) * 0.15;
      const roundedShape = new THREE.Shape();
      const hw = width / 2;
      const hh = height / 2;

      roundedShape.moveTo(-hw + cornerRadius, -hh);
      roundedShape.lineTo(hw - cornerRadius, -hh);
      roundedShape.quadraticCurveTo(hw, -hh, hw, -hh + cornerRadius);
      roundedShape.lineTo(hw, hh - cornerRadius);
      roundedShape.quadraticCurveTo(hw, hh, hw - cornerRadius, hh);
      roundedShape.lineTo(-hw + cornerRadius, hh);
      roundedShape.quadraticCurveTo(-hw, hh, -hw, hh - cornerRadius);
      roundedShape.lineTo(-hw, -hh + cornerRadius);
      roundedShape.quadraticCurveTo(-hw, -hh, -hw + cornerRadius, -hh);

      return new THREE.ShapeGeometry(roundedShape);
    }
    case 'rectangle':
    default:
      return new THREE.PlaneGeometry(width, height);
  }
}

function createFrameGeometry(
  width: number,
  height: number,
  thickness: number,
  shape: PortalShape
): THREE.BufferGeometry {
  const outerWidth = width + thickness * 2;
  const outerHeight = height + thickness * 2;

  if (shape === 'circle') {
    const outerRadius = Math.min(width, height) / 2 + thickness;
    const innerRadius = Math.min(width, height) / 2;
    return new THREE.RingGeometry(innerRadius, outerRadius, 64);
  }

  if (shape === 'hexagon') {
    // Create hexagonal ring
    const outerSize = Math.min(width, height) / 2 + thickness;
    const innerSize = Math.min(width, height) / 2;

    const outerShape = new THREE.Shape();
    const innerPath = new THREE.Path();

    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 3) * i - Math.PI / 2;
      const ox = Math.cos(angle) * outerSize;
      const oy = Math.sin(angle) * outerSize;
      const ix = Math.cos(angle) * innerSize;
      const iy = Math.sin(angle) * innerSize;

      if (i === 0) {
        outerShape.moveTo(ox, oy);
        innerPath.moveTo(ix, iy);
      } else {
        outerShape.lineTo(ox, oy);
        innerPath.lineTo(ix, iy);
      }
    }
    outerShape.closePath();
    innerPath.closePath();
    outerShape.holes.push(innerPath);

    return new THREE.ShapeGeometry(outerShape);
  }

  // Rectangle or rounded frame
  const outerShape = new THREE.Shape();
  const innerPath = new THREE.Path();

  if (shape === 'rounded' || shape === 'arch') {
    const outerCorner = Math.min(outerWidth, outerHeight) * 0.15;
    const innerCorner = Math.min(width, height) * 0.15;

    // Outer rounded rect
    outerShape.moveTo(-outerWidth / 2 + outerCorner, -outerHeight / 2);
    outerShape.lineTo(outerWidth / 2 - outerCorner, -outerHeight / 2);
    outerShape.quadraticCurveTo(outerWidth / 2, -outerHeight / 2, outerWidth / 2, -outerHeight / 2 + outerCorner);
    outerShape.lineTo(outerWidth / 2, outerHeight / 2 - outerCorner);
    outerShape.quadraticCurveTo(outerWidth / 2, outerHeight / 2, outerWidth / 2 - outerCorner, outerHeight / 2);
    outerShape.lineTo(-outerWidth / 2 + outerCorner, outerHeight / 2);
    outerShape.quadraticCurveTo(-outerWidth / 2, outerHeight / 2, -outerWidth / 2, outerHeight / 2 - outerCorner);
    outerShape.lineTo(-outerWidth / 2, -outerHeight / 2 + outerCorner);
    outerShape.quadraticCurveTo(-outerWidth / 2, -outerHeight / 2, -outerWidth / 2 + outerCorner, -outerHeight / 2);

    // Inner rounded rect
    innerPath.moveTo(-width / 2 + innerCorner, -height / 2);
    innerPath.lineTo(width / 2 - innerCorner, -height / 2);
    innerPath.quadraticCurveTo(width / 2, -height / 2, width / 2, -height / 2 + innerCorner);
    innerPath.lineTo(width / 2, height / 2 - innerCorner);
    innerPath.quadraticCurveTo(width / 2, height / 2, width / 2 - innerCorner, height / 2);
    innerPath.lineTo(-width / 2 + innerCorner, height / 2);
    innerPath.quadraticCurveTo(-width / 2, height / 2, -width / 2, height / 2 - innerCorner);
    innerPath.lineTo(-width / 2, -height / 2 + innerCorner);
    innerPath.quadraticCurveTo(-width / 2, -height / 2, -width / 2 + innerCorner, -height / 2);
  } else {
    // Simple rectangle
    outerShape.moveTo(-outerWidth / 2, -outerHeight / 2);
    outerShape.lineTo(outerWidth / 2, -outerHeight / 2);
    outerShape.lineTo(outerWidth / 2, outerHeight / 2);
    outerShape.lineTo(-outerWidth / 2, outerHeight / 2);
    outerShape.lineTo(-outerWidth / 2, -outerHeight / 2);

    innerPath.moveTo(-width / 2, -height / 2);
    innerPath.lineTo(width / 2, -height / 2);
    innerPath.lineTo(width / 2, height / 2);
    innerPath.lineTo(-width / 2, height / 2);
    innerPath.lineTo(-width / 2, -height / 2);
  }

  outerShape.holes.push(innerPath);
  return new THREE.ShapeGeometry(outerShape);
}

// ============================================================================
// Portal Passthrough Mesh (The "hole" to reality)
// ============================================================================

interface PortalHoleProps {
  width: number;
  height: number;
  shape: PortalShape;
  active: boolean;
}

function PortalHole({ width, height, shape, active }: PortalHoleProps) {
  const geometry = useMemo(
    () => createPortalGeometry(width, height, shape),
    [width, height, shape]
  );

  if (!active) return null;

  /**
   * Portal effect works by:
   * 1. colorWrite: false - doesn't draw any pixels
   * 2. depthWrite: true - clears depth buffer in this area
   * 3. renderOrder: -1 - renders first
   * 4. WebXR passthrough shows through the "hole"
   */
  return (
    <mesh
      geometry={geometry}
      renderOrder={-1}
      position={[0, 0, 0.002]}
    >
      <meshBasicMaterial
        colorWrite={false}
        depthWrite={true}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

// ============================================================================
// Portal Shimmer Effect
// ============================================================================

interface PortalShimmerProps {
  width: number;
  height: number;
  shape: PortalShape;
  color: string;
  active: boolean;
}

function PortalShimmer({ width, height, shape, color, active }: PortalShimmerProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const [shimmerIntensity, setShimmerIntensity] = useState(0);

  useFrame((state) => {
    if (!meshRef.current || !active) return;

    // Animated shimmer effect
    const time = state.clock.elapsedTime;
    const shimmer = Math.sin(time * 2) * 0.15 + 0.2;
    setShimmerIntensity(shimmer);
  });

  const geometry = useMemo(
    () => createPortalGeometry(width * 0.98, height * 0.98, shape),
    [width, height, shape]
  );

  if (!active) return null;

  return (
    <mesh
      ref={meshRef}
      geometry={geometry}
      position={[0, 0, 0.001]}
      renderOrder={0}
    >
      <meshBasicMaterial
        color={color}
        transparent
        opacity={shimmerIntensity}
        side={THREE.DoubleSide}
        blending={THREE.AdditiveBlending}
      />
    </mesh>
  );
}

// ============================================================================
// Portal Frame
// ============================================================================

interface PortalFrameProps {
  width: number;
  height: number;
  thickness: number;
  shape: PortalShape;
  color: string;
  opacity: number;
  hovered: boolean;
  grabbed: boolean;
}

function PortalFrame({
  width,
  height,
  thickness,
  shape,
  color,
  opacity,
  hovered,
  grabbed,
}: PortalFrameProps) {
  const geometry = useMemo(
    () => createFrameGeometry(width, height, thickness, shape),
    [width, height, thickness, shape]
  );

  const { emissiveIntensity } = useSpring({
    emissiveIntensity: grabbed ? 1.0 : hovered ? 0.6 : 0.2,
    config: { tension: 200, friction: 20 },
  });

  return (
    <group>
      {/* Main frame surface */}
      <mesh geometry={geometry} renderOrder={1}>
        <animated.meshStandardMaterial
          color={color}
          transparent
          opacity={opacity}
          metalness={0.7}
          roughness={0.2}
          emissive={color}
          emissiveIntensity={emissiveIntensity}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Frame depth (3D extrusion effect) */}
      <mesh position={[0, 0, -0.015]} renderOrder={0}>
        <boxGeometry args={[width + thickness * 2, height + thickness * 2, 0.03]} />
        <meshStandardMaterial
          color="#1a1a2e"
          metalness={0.5}
          roughness={0.5}
        />
      </mesh>

      {/* Inner edge glow */}
      {shape !== 'circle' && shape !== 'hexagon' && (
        <lineSegments renderOrder={2} position={[0, 0, 0.003]}>
          <edgesGeometry args={[new THREE.PlaneGeometry(width, height)]} />
          <lineBasicMaterial
            color={color}
            transparent
            opacity={opacity * 0.6}
            linewidth={2}
          />
        </lineSegments>
      )}
    </group>
  );
}

// ============================================================================
// Resize Handle
// ============================================================================

type HandleType = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface ResizeHandleProps {
  type: HandleType;
  position: [number, number, number];
  color: string;
  onDragStart: (type: HandleType, e: ThreeEvent<PointerEvent>) => void;
  onDrag: (type: HandleType, e: ThreeEvent<PointerEvent>) => void;
  onDragEnd: (type: HandleType) => void;
}

function ResizeHandle({
  type,
  position,
  color,
  onDragStart,
  onDrag,
  onDragEnd,
}: ResizeHandleProps) {
  const [hovered, setHovered] = useState(false);
  const [dragging, setDragging] = useState(false);

  const { scale } = useSpring({
    scale: dragging ? 1.5 : hovered ? 1.3 : 1,
    config: { tension: 300, friction: 20 },
  });

  const handlePointerDown = useCallback((e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setDragging(true);
    onDragStart(type, e);
  }, [type, onDragStart]);

  const handlePointerUp = useCallback(() => {
    setDragging(false);
    onDragEnd(type);
  }, [type, onDragEnd]);

  return (
    <animated.mesh
      position={position}
      scale={scale}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => { setHovered(false); if (!dragging) onDragEnd(type); }}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerMove={(e) => dragging && onDrag(type, e)}
    >
      <sphereGeometry args={[HANDLE_SIZE, 16, 16]} />
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={hovered || dragging ? 0.8 : 0.3}
        metalness={0.6}
        roughness={0.3}
      />
    </animated.mesh>
  );
}

// ============================================================================
// Rotation Gizmo
// ============================================================================

interface RotationGizmoProps {
  radius: number;
  color: string;
  visible: boolean;
  onRotate: (deltaAngle: number) => void;
}

function RotationGizmo({ radius, color, visible, onRotate }: RotationGizmoProps) {
  const ringRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const [dragging, setDragging] = useState(false);
  const lastAngleRef = useRef<number>(0);

  const handlePointerDown = useCallback((e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setDragging(true);
    lastAngleRef.current = Math.atan2(e.point.y, e.point.x);
  }, []);

  const handlePointerMove = useCallback((e: ThreeEvent<PointerEvent>) => {
    if (!dragging) return;
    const currentAngle = Math.atan2(e.point.y, e.point.x);
    const delta = currentAngle - lastAngleRef.current;
    lastAngleRef.current = currentAngle;
    onRotate(delta);
  }, [dragging, onRotate]);

  const handlePointerUp = useCallback(() => {
    setDragging(false);
  }, []);

  if (!visible) return null;

  return (
    <mesh
      ref={ringRef}
      position={[0, 0, 0.05]}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      <ringGeometry args={[radius - 0.01, radius + 0.01, 64]} />
      <meshBasicMaterial
        color={color}
        transparent
        opacity={hovered || dragging ? 0.9 : 0.5}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

// ============================================================================
// Controls Panel
// ============================================================================

interface ControlsPanelProps {
  position: [number, number, number];
  active: boolean;
  shape: PortalShape;
  onToggleActive: () => void;
  onChangeShape: (shape: PortalShape) => void;
  accentColor: string;
  visible: boolean;
}

function ControlsPanel({
  position,
  active,
  shape,
  onToggleActive,
  onChangeShape,
  accentColor,
  visible,
}: ControlsPanelProps) {
  const [hovered, setHovered] = useState<string | null>(null);
  const shapes: PortalShape[] = ['rectangle', 'rounded', 'circle', 'arch', 'hexagon'];
  const shapeIcons: Record<PortalShape, string> = {
    rectangle: '▢',
    rounded: '▢',
    circle: '○',
    arch: '⌒',
    hexagon: '⬡',
  };

  if (!visible) return null;

  return (
    <group position={position}>
      {/* Panel background */}
      <mesh>
        <planeGeometry args={[0.35, 0.15]} />
        <meshBasicMaterial color="#1a1a2e" transparent opacity={0.95} />
      </mesh>

      {/* Border */}
      <lineSegments>
        <edgesGeometry args={[new THREE.PlaneGeometry(0.35, 0.15)]} />
        <lineBasicMaterial color={accentColor} />
      </lineSegments>

      {/* Toggle button */}
      <group position={[-0.12, 0.03, 0.01]}>
        <mesh
          onClick={onToggleActive}
          onPointerEnter={() => setHovered('toggle')}
          onPointerLeave={() => setHovered(null)}
        >
          <planeGeometry args={[0.08, 0.04]} />
          <meshBasicMaterial color={active ? '#22c55e' : '#ef4444'} />
        </mesh>
        <Text
          position={[0, 0, 0.001]}
          fontSize={0.02}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
        >
          {active ? 'ON' : 'OFF'}
        </Text>
      </group>

      {/* Shape selector */}
      <group position={[0.05, 0.03, 0.01]}>
        {shapes.map((s, i) => (
          <mesh
            key={s}
            position={[(i - 2) * 0.045, 0, 0]}
            onClick={() => onChangeShape(s)}
            onPointerEnter={() => setHovered(s)}
            onPointerLeave={() => setHovered(null)}
          >
            <circleGeometry args={[0.018, shape === 'hexagon' ? 6 : 32]} />
            <meshBasicMaterial
              color={shape === s ? accentColor : (hovered === s ? '#4a4a5e' : '#2a2a3e')}
            />
          </mesh>
        ))}
      </group>

      {/* Label */}
      <Text
        position={[0, -0.045, 0.01]}
        fontSize={0.018}
        color="#9ca3af"
        anchorX="center"
        anchorY="middle"
      >
        Portal Controls
      </Text>
    </group>
  );
}

// ============================================================================
// Main Real World Portal Component
// ============================================================================

export function RealWorldPortal3D({
  id = 'portal-1',
  width: initialWidth = 0.5,
  height: initialHeight = 0.6,
  position: initialPosition = [0, 1.5, -1.5],
  rotation: initialRotation = [0, 0, 0],
  shape: initialShape = 'rounded',
  frameColor = '#8b5cf6',
  frameThickness = 0.03,
  frameOpacity = 0.9,
  active: initialActive = true,
  label = 'Reality Portal',
  enableShimmer = true,
  billboardMode = false,
  showHandles = true,
  onGrab,
  onRelease,
  onPositionChange,
  onSizeChange,
  onRotationChange,
  onActiveChange,
}: RealWorldPortalProps) {
  const groupRef = useRef<THREE.Group>(null);
  const { camera } = useThree();
  const session = useXR((state) => state.session);
  const isInXR = !!session;

  // State
  const [width, setWidth] = useState(initialWidth);
  const [height, setHeight] = useState(initialHeight);
  const [position, setPosition] = useState<[number, number, number]>(initialPosition);
  const [rotation, setRotation] = useState<[number, number, number]>(initialRotation);
  const [shape, setShape] = useState<PortalShape>(initialShape);
  const [active, setActive] = useState(initialActive);
  const [hovered, setHovered] = useState(false);
  const [grabbed, setGrabbed] = useState(false);
  const [selected, setSelected] = useState(false);
  const [showControls, setShowControls] = useState(false);

  // Grab offset for movement
  const grabOffsetRef = useRef<THREE.Vector3 | null>(null);
  const resizeStartRef = useRef<{ width: number; height: number } | null>(null);

  // Billboard effect
  useFrame(() => {
    if (!groupRef.current || !billboardMode) return;

    const portalPos = groupRef.current.position;
    const cameraPos = camera.position;

    const direction = new THREE.Vector3(
      cameraPos.x - portalPos.x,
      0,
      cameraPos.z - portalPos.z
    ).normalize();

    const angle = Math.atan2(direction.x, direction.z);
    groupRef.current.rotation.y = angle;
  });

  // Handle grab start
  const handlePointerDown = useCallback((e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setSelected(true);

    if (selected && groupRef.current) {
      setGrabbed(true);
      grabOffsetRef.current = new THREE.Vector3().subVectors(
        new THREE.Vector3(...position),
        e.point
      );
      onGrab?.();
    }
  }, [selected, position, onGrab]);

  // Handle grab end
  const handlePointerUp = useCallback(() => {
    if (grabbed && groupRef.current) {
      const pos = groupRef.current.position;
      const newPos: [number, number, number] = [pos.x, pos.y, pos.z];
      setPosition(newPos);
      onPositionChange?.(newPos);
      onRelease?.();
    }
    setGrabbed(false);
    grabOffsetRef.current = null;
  }, [grabbed, onPositionChange, onRelease]);

  // Frame update for grabbed portals
  useFrame((state) => {
    if (!grabbed || !grabOffsetRef.current || !groupRef.current) return;

    const intersects = state.raycaster.intersectObjects(state.scene.children, true);
    if (intersects.length > 0) {
      const point = intersects[0].point;
      groupRef.current.position.set(
        point.x + grabOffsetRef.current.x,
        point.y + grabOffsetRef.current.y,
        point.z + grabOffsetRef.current.z
      );
    }
  });

  // Resize handlers
  const handleResizeStart = useCallback((type: HandleType, e: ThreeEvent<PointerEvent>) => {
    resizeStartRef.current = { width, height };
  }, [width, height]);

  const handleResize = useCallback((type: HandleType, e: ThreeEvent<PointerEvent>) => {
    if (!resizeStartRef.current) return;

    const delta = 0.01; // Scale factor
    let newWidth = width;
    let newHeight = height;

    // Adjust size based on handle type
    if (type.includes('e')) newWidth = Math.min(MAX_SIZE, Math.max(MIN_SIZE, width + delta));
    if (type.includes('w')) newWidth = Math.min(MAX_SIZE, Math.max(MIN_SIZE, width + delta));
    if (type.includes('n')) newHeight = Math.min(MAX_SIZE, Math.max(MIN_SIZE, height + delta));
    if (type.includes('s')) newHeight = Math.min(MAX_SIZE, Math.max(MIN_SIZE, height + delta));

    setWidth(newWidth);
    setHeight(newHeight);
  }, [width, height]);

  const handleResizeEnd = useCallback((type: HandleType) => {
    resizeStartRef.current = null;
    onSizeChange?.(width, height);
  }, [width, height, onSizeChange]);

  // Rotation handler
  const handleRotate = useCallback((deltaAngle: number) => {
    const newRotation: [number, number, number] = [
      rotation[0],
      rotation[1],
      rotation[2] + deltaAngle,
    ];
    setRotation(newRotation);
    onRotationChange?.(newRotation);
  }, [rotation, onRotationChange]);

  // Toggle active
  const handleToggleActive = useCallback(() => {
    const newActive = !active;
    setActive(newActive);
    onActiveChange?.(newActive);
  }, [active, onActiveChange]);

  // Change shape
  const handleChangeShape = useCallback((newShape: PortalShape) => {
    setShape(newShape);
  }, []);

  // Handle positions for resize
  const hw = width / 2 + frameThickness + 0.02;
  const hh = height / 2 + frameThickness + 0.02;
  const handlePositions: Record<HandleType, [number, number, number]> = {
    nw: [-hw, hh, 0.03],
    n: [0, hh, 0.03],
    ne: [hw, hh, 0.03],
    e: [hw, 0, 0.03],
    se: [hw, -hh, 0.03],
    s: [0, -hh, 0.03],
    sw: [-hw, -hh, 0.03],
    w: [-hw, 0, 0.03],
  };

  return (
    <group
      ref={groupRef}
      position={position}
      rotation={rotation}
      name={`real-world-portal-${id}`}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onClick={(e) => { e.stopPropagation(); setSelected(!selected); }}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onDoubleClick={() => setShowControls(!showControls)}
    >
      {/* Portal passthrough hole */}
      <PortalHole
        width={width}
        height={height}
        shape={shape}
        active={active}
      />

      {/* Shimmer effect */}
      {enableShimmer && (
        <PortalShimmer
          width={width}
          height={height}
          shape={shape}
          color={frameColor}
          active={active}
        />
      )}

      {/* Decorative frame */}
      <PortalFrame
        width={width}
        height={height}
        thickness={frameThickness}
        shape={shape}
        color={frameColor}
        opacity={frameOpacity}
        hovered={hovered}
        grabbed={grabbed}
      />

      {/* Resize handles (when selected) */}
      {selected && showHandles && shape !== 'circle' && (
        <group>
          {(Object.keys(handlePositions) as HandleType[]).map((type) => (
            <ResizeHandle
              key={type}
              type={type}
              position={handlePositions[type]}
              color={frameColor}
              onDragStart={handleResizeStart}
              onDrag={handleResize}
              onDragEnd={handleResizeEnd}
            />
          ))}
        </group>
      )}

      {/* Rotation gizmo (when selected) */}
      <RotationGizmo
        radius={Math.max(width, height) / 2 + frameThickness + 0.1}
        color={frameColor}
        visible={selected && showHandles}
        onRotate={handleRotate}
      />

      {/* Portal label */}
      {label && (
        <Text
          position={[0, height / 2 + frameThickness + 0.06, 0.02]}
          fontSize={0.035}
          color="#ffffff"
          anchorX="center"
          anchorY="bottom"
          outlineWidth={0.002}
          outlineColor="#000000"
        >
          {label}
        </Text>
      )}

      {/* Status indicators */}
      <group position={[0, -height / 2 - frameThickness - 0.04, 0.02]}>
        {/* Active indicator */}
        <mesh position={[-0.04, 0, 0]}>
          <circleGeometry args={[0.012, 16]} />
          <meshBasicMaterial color={active ? '#22c55e' : '#ef4444'} />
        </mesh>

        {/* XR indicator */}
        {isInXR && (
          <mesh position={[0.04, 0, 0]}>
            <circleGeometry args={[0.012, 16]} />
            <meshBasicMaterial color="#3b82f6" />
          </mesh>
        )}
      </group>

      {/* "REAL" badge */}
      <group position={[width / 2 + frameThickness - 0.02, height / 2 + frameThickness - 0.02, 0.025]}>
        <mesh>
          <planeGeometry args={[0.07, 0.025]} />
          <meshBasicMaterial color={frameColor} />
        </mesh>
        <Text
          position={[0, 0, 0.001]}
          fontSize={0.014}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
          fontWeight="bold"
        >
          REAL
        </Text>
      </group>

      {/* Grab indicator */}
      {grabbed && (
        <mesh position={[0, 0, 0.04]}>
          <ringGeometry args={[0.04, 0.05, 16]} />
          <meshBasicMaterial color="#22c55e" transparent opacity={0.8} />
        </mesh>
      )}

      {/* Controls panel (double-click to toggle) */}
      <ControlsPanel
        position={[0, -height / 2 - frameThickness - 0.15, 0.03]}
        active={active}
        shape={shape}
        onToggleActive={handleToggleActive}
        onChangeShape={handleChangeShape}
        accentColor={frameColor}
        visible={showControls}
      />
    </group>
  );
}

// ============================================================================
// Widget Manifest
// ============================================================================

export const RealWorldPortalWidgetManifest: WidgetManifest = {
  id: 'stickernest.real-world-portal',
  name: 'Real World Portal',
  version: '1.0.0',
  kind: '3d',
  entry: 'index.tsx',
  description: 'Create interactive portals that show the real world through WebXR passthrough. Move, rotate, and resize portals in your VR space to see your physical environment.',
  author: 'StickerNest',
  tags: ['spatial', 'vr', 'ar', 'portal', 'passthrough', 'immersive', 'mixed-reality', 'window', 'reality', 'xr'],
  inputs: {
    'portal:toggle': {
      type: 'boolean',
      description: 'Toggle portal active state',
    },
    'portal:resize': {
      type: 'object',
      description: 'Resize portal { width, height }',
    },
    'portal:move': {
      type: 'object',
      description: 'Move portal { x, y, z }',
    },
    'portal:rotate': {
      type: 'object',
      description: 'Rotate portal { x, y, z }',
    },
    'portal:setShape': {
      type: 'string',
      description: 'Set portal shape: rectangle, rounded, circle, arch, hexagon',
    },
    'portal:setColor': {
      type: 'string',
      description: 'Set frame color',
    },
  },
  outputs: {
    'portal:activated': {
      type: 'object',
      description: 'Portal was activated/deactivated',
    },
    'portal:resized': {
      type: 'object',
      description: 'Portal was resized { width, height }',
    },
    'portal:moved': {
      type: 'object',
      description: 'Portal was moved { x, y, z }',
    },
    'portal:rotated': {
      type: 'object',
      description: 'Portal was rotated { x, y, z }',
    },
    'portal:grabbed': {
      type: 'object',
      description: 'Portal was grabbed for moving',
    },
    'portal:released': {
      type: 'object',
      description: 'Portal was released after moving',
    },
  },
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: true,
    supports3d: true,
  },
  io: {
    inputs: ['portal:toggle', 'portal:resize', 'portal:move', 'portal:rotate', 'portal:setShape', 'portal:setColor'],
    outputs: ['portal:activated', 'portal:resized', 'portal:moved', 'portal:rotated', 'portal:grabbed', 'portal:released'],
  },
  size: {
    width: 500,
    height: 600,
    minWidth: 150,
    minHeight: 150,
    scaleMode: 'scale',
  },
};

// ============================================================================
// Widget Export
// ============================================================================

export const RealWorldPortalWidget: BuiltinWidget = {
  manifest: RealWorldPortalWidgetManifest,
  component: RealWorldPortal3D,
};

export default RealWorldPortalWidget;
