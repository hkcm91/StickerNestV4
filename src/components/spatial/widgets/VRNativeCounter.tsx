/**
 * VRNativeCounter - A fully native Three.js 3D counter widget
 *
 * This widget is built entirely with Three.js primitives, making it
 * work perfectly in VR without any DOM/HTML dependencies.
 *
 * Features:
 * - 3D panel with glassmorphic styling
 * - Interactive + and - buttons
 * - Animated number display
 * - Full VR interaction (select, move, scale)
 * - Gaze and controller pointer support
 */

import React, { useState, useRef, useCallback, useEffect } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import { Text, RoundedBox, useCursor } from '@react-three/drei';
import { useXR } from '@react-three/xr';
import * as THREE from 'three';
import { Group, Mesh, Vector3 } from 'three';

// ============================================================================
// Types
// ============================================================================

export interface VRNativeCounterProps {
  /** Initial position in 3D space */
  position?: [number, number, number];
  /** Initial count value */
  initialValue?: number;
  /** Step amount for increment/decrement */
  step?: number;
  /** Minimum value */
  min?: number;
  /** Maximum value */
  max?: number;
  /** Widget title */
  title?: string;
  /** Accent color */
  accentColor?: string;
  /** Called when value changes */
  onValueChange?: (value: number) => void;
  /** Called when widget is selected */
  onSelect?: () => void;
  /** Whether widget is currently selected */
  selected?: boolean;
  /** Enable dragging */
  draggable?: boolean;
  /** Whether widget is enabled/visible (keeps component mounted for state preservation) */
  enabled?: boolean;
}

// ============================================================================
// Sub-components
// ============================================================================

interface Button3DProps {
  position: [number, number, number];
  label: string;
  onClick: () => void;
  color?: string;
  hoverColor?: string;
  size?: [number, number, number];
}

function Button3D({
  position,
  label,
  onClick,
  color = '#4c1d95',
  hoverColor = '#7c3aed',
  size = [0.12, 0.12, 0.03]
}: Button3DProps) {
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const meshRef = useRef<Mesh>(null);
  const targetScale = useRef(new Vector3(1, 1, 1));

  // Use refs for useFrame to avoid stale closure issues
  const hoveredRef = useRef(hovered);
  const pressedRef = useRef(pressed);
  hoveredRef.current = hovered;
  pressedRef.current = pressed;

  useCursor(hovered);

  const handleClick = useCallback((e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onClick();
  }, [onClick]);

  const handlePointerDown = useCallback((e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setPressed(true);
  }, []);

  const handlePointerUp = useCallback((e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setPressed(false);
  }, []);

  // Animate on press - reads from refs to avoid stale closures
  useFrame(() => {
    if (meshRef.current) {
      const scale = pressedRef.current ? 0.9 : hoveredRef.current ? 1.05 : 1;
      targetScale.current.set(scale, scale, scale);
      meshRef.current.scale.lerp(targetScale.current, 0.3);
    }
  });

  return (
    <group position={position}>
      <RoundedBox
        ref={meshRef}
        args={size}
        radius={0.02}
        smoothness={4}
        onClick={handleClick}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => { setHovered(false); setPressed(false); }}
      >
        <meshStandardMaterial
          color={hovered ? hoverColor : color}
          metalness={0.3}
          roughness={0.4}
        />
      </RoundedBox>
      <Text
        position={[0, 0, size[2] / 2 + 0.005]}
        fontSize={0.07}
        color="white"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.002}
        outlineColor="#000000"
      >
        {label}
      </Text>
    </group>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function VRNativeCounter({
  position = [0, 1.5, -1.5],
  initialValue = 0,
  step = 1,
  min = -999,
  max = 999,
  title = '3D Counter',
  accentColor = '#8b5cf6',
  onValueChange,
  onSelect,
  selected = false,
  draggable = true,
  enabled = true,
}: VRNativeCounterProps) {
  const groupRef = useRef<Group>(null);
  const [count, setCount] = useState(initialValue);
  const [hovered, setHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState<Vector3 | null>(null);

  // Use refs for useFrame to avoid stale closure issues
  const isDraggingRef = useRef(isDragging);
  const dragOffsetRef = useRef(dragOffset);
  isDraggingRef.current = isDragging;
  dragOffsetRef.current = dragOffset;

  const { isPresenting } = useXR();

  // DEBUG: Log when enabled prop changes
  useEffect(() => {
    console.log('[VRNativeCounter] enabled changed:', enabled, 'isPresenting:', isPresenting);
  }, [enabled, isPresenting]);

  // Widget dimensions
  const width = 0.5;
  const height = 0.4;
  const depth = 0.05;
  const titleBarHeight = 0.08;

  // Increment handler
  const increment = useCallback(() => {
    setCount(prev => {
      const newValue = Math.min(prev + step, max);
      onValueChange?.(newValue);
      return newValue;
    });
  }, [step, max, onValueChange]);

  // Decrement handler
  const decrement = useCallback(() => {
    setCount(prev => {
      const newValue = Math.max(prev - step, min);
      onValueChange?.(newValue);
      return newValue;
    });
  }, [step, min, onValueChange]);

  // Reset handler (double-click)
  const reset = useCallback(() => {
    setCount(initialValue);
    onValueChange?.(initialValue);
  }, [initialValue, onValueChange]);

  // Selection handler
  const handleSelect = useCallback((e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect?.();
  }, [onSelect]);

  // Drag handlers
  const handlePointerDown = useCallback((e: ThreeEvent<PointerEvent>) => {
    if (!draggable) return;
    e.stopPropagation();

    if (groupRef.current) {
      const worldPos = new Vector3();
      groupRef.current.getWorldPosition(worldPos);
      setDragOffset(e.point.clone().sub(worldPos));
      setIsDragging(true);
    }
  }, [draggable]);

  const handlePointerUp = useCallback(() => {
    setIsDragging(false);
    setDragOffset(null);
  }, []);

  // Reusable vectors to avoid GC pressure
  const tempVec = useRef(new Vector3());
  const tempOrigin = useRef(new Vector3());
  const tempDir = useRef(new Vector3());

  // Update position during drag - reads from refs to avoid stale closures
  useFrame(({ raycaster }) => {
    // Skip if not enabled or not dragging
    if (!enabled) return;
    if (!isDraggingRef.current || !dragOffsetRef.current || !groupRef.current) return;

    // Project forward from pointer
    tempOrigin.current.copy(raycaster.ray.origin);
    tempDir.current.copy(raycaster.ray.direction);
    const distance = 1.5; // Fixed distance from user

    tempVec.current
      .copy(tempOrigin.current)
      .add(tempDir.current.multiplyScalar(distance))
      .sub(dragOffsetRef.current);

    // Clamp position to reasonable bounds
    tempVec.current.x = Math.max(-5, Math.min(5, tempVec.current.x));
    tempVec.current.y = Math.max(0.5, Math.min(3, tempVec.current.y));
    tempVec.current.z = Math.max(-5, Math.min(0, tempVec.current.z));

    groupRef.current.position.lerp(tempVec.current, 0.3);
  });

  // Keyboard support (when selected)
  useEffect(() => {
    if (!selected || !enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === '+') increment();
      if (e.key === 'ArrowDown' || e.key === '-') decrement();
      if (e.key === 'r' || e.key === 'R') reset();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selected, enabled, increment, decrement, reset]);

  // Only show cursor when enabled and hovered
  useCursor(hovered && enabled);

  // Return null when disabled but keep component mounted to preserve state
  // IMPORTANT: This must come AFTER all hooks to avoid "Rendered more hooks" error
  if (!enabled) return null;

  return (
    <group ref={groupRef} position={position}>
      {/* Main panel background */}
      <RoundedBox
        args={[width, height, depth]}
        radius={0.03}
        smoothness={4}
        onClick={handleSelect}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      >
        <meshStandardMaterial
          color={selected ? '#2d1f4e' : '#1a1625'}
          metalness={0.1}
          roughness={0.8}
          transparent
          opacity={0.95}
        />
      </RoundedBox>

      {/* Selection border */}
      {(selected || hovered) && (
        <RoundedBox
          args={[width + 0.02, height + 0.02, depth - 0.01]}
          radius={0.035}
          smoothness={4}
          position={[0, 0, -0.01]}
        >
          <meshBasicMaterial
            color={selected ? accentColor : '#6366f1'}
            transparent
            opacity={selected ? 0.8 : 0.4}
          />
        </RoundedBox>
      )}

      {/* Title bar */}
      <mesh
        position={[0, height / 2 - titleBarHeight / 2, depth / 2 + 0.001]}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
      >
        <planeGeometry args={[width - 0.02, titleBarHeight]} />
        <meshBasicMaterial
          color={selected ? accentColor : '#4c1d95'}
          transparent
          opacity={0.9}
        />
      </mesh>

      {/* Title text */}
      <Text
        position={[0, height / 2 - titleBarHeight / 2, depth / 2 + 0.01]}
        fontSize={0.04}
        color="white"
        anchorX="center"
        anchorY="middle"
      >
        {title}
      </Text>

      {/* Drag indicator when dragging */}
      {isDragging && (
        <Text
          position={[0, height / 2 + 0.05, depth / 2]}
          fontSize={0.025}
          color="#a5b4fc"
          anchorX="center"
        >
          ✋ Dragging...
        </Text>
      )}

      {/* Counter display */}
      <group position={[0, 0.02, depth / 2 + 0.01]}>
        {/* Number background */}
        <RoundedBox
          args={[0.3, 0.15, 0.02]}
          radius={0.02}
          smoothness={4}
          onDoubleClick={reset}
        >
          <meshStandardMaterial
            color="#0f0a1a"
            metalness={0.2}
            roughness={0.6}
          />
        </RoundedBox>

        {/* Counter number */}
        <Text
          position={[0, 0, 0.02]}
          fontSize={0.08}
          color={count >= 0 ? '#22c55e' : '#ef4444'}
          anchorX="center"
          anchorY="middle"
          outlineWidth={0.002}
          outlineColor="#000000"
          fontWeight="bold"
        >
          {count.toString()}
        </Text>
      </group>

      {/* Buttons */}
      <group position={[0, -height / 2 + 0.1, depth / 2 + 0.02]}>
        {/* Decrement button */}
        <Button3D
          position={[-0.1, 0, 0]}
          label="−"
          onClick={decrement}
          color="#dc2626"
          hoverColor="#ef4444"
        />

        {/* Increment button */}
        <Button3D
          position={[0.1, 0, 0]}
          label="+"
          onClick={increment}
          color="#16a34a"
          hoverColor="#22c55e"
        />
      </group>

      {/* Instructions text (fades in VR) */}
      <Text
        position={[0, -height / 2 + 0.02, depth / 2 + 0.01]}
        fontSize={0.02}
        color="#6b7280"
        anchorX="center"
        anchorY="middle"
      >
        Double-click number to reset
      </Text>

      {/* Scale handles when selected */}
      {selected && (
        <>
          {/* Corner indicators */}
          {[
            [-width/2, -height/2, depth/2],
            [width/2, -height/2, depth/2],
            [-width/2, height/2, depth/2],
            [width/2, height/2, depth/2],
          ].map((pos, i) => (
            <mesh key={i} position={pos as [number, number, number]}>
              <sphereGeometry args={[0.015, 8, 8]} />
              <meshBasicMaterial color={accentColor} />
            </mesh>
          ))}
        </>
      )}
    </group>
  );
}

export default VRNativeCounter;
