/**
 * StickerNest - Widget3DResizeHandles
 *
 * Minimal 8-direction resize handles for 3D widgets.
 * Mimics 2D canvas handle behavior in 3D space.
 *
 * Handles: nw, n, ne, e, se, s, sw, w (corners and edges)
 */

import React, { useState, useCallback, useRef } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { Vector3, Mesh } from 'three';

export type HandlePosition = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface Widget3DResizeHandlesProps {
  width: number;
  height: number;
  visible: boolean;
  onResizeStart: (handle: HandlePosition) => void;
  onResize: (handle: HandlePosition, deltaX: number, deltaY: number) => void;
  onResizeEnd: (handle: HandlePosition) => void;
  accentColor?: string;
  handleSize?: number;
}

const HANDLES: HandlePosition[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

function isCorner(handle: HandlePosition): boolean {
  return ['nw', 'ne', 'se', 'sw'].includes(handle);
}

// Get handle position relative to widget center
function getHandlePosition(handle: HandlePosition, width: number, height: number): [number, number, number] {
  const halfW = width / 2;
  const halfH = height / 2;

  switch (handle) {
    case 'nw': return [-halfW, halfH, 0];
    case 'n':  return [0, halfH, 0];
    case 'ne': return [halfW, halfH, 0];
    case 'e':  return [halfW, 0, 0];
    case 'se': return [halfW, -halfH, 0];
    case 's':  return [0, -halfH, 0];
    case 'sw': return [-halfW, -halfH, 0];
    case 'w':  return [-halfW, 0, 0];
  }
}

interface ResizeHandleProps {
  handle: HandlePosition;
  position: [number, number, number];
  accentColor: string;
  handleSize: number;
  onResizeStart: (handle: HandlePosition) => void;
  onResize: (handle: HandlePosition, deltaX: number, deltaY: number) => void;
  onResizeEnd: (handle: HandlePosition) => void;
}

function ResizeHandle({
  handle,
  position,
  accentColor,
  handleSize,
  onResizeStart,
  onResize,
  onResizeEnd,
}: ResizeHandleProps) {
  const meshRef = useRef<Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<Vector3 | null>(null);

  const corner = isCorner(handle);
  const size = corner ? handleSize : handleSize * 0.8;

  const handlePointerDown = useCallback((e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setDragging(true);
    dragStartRef.current = e.point.clone();
    onResizeStart(handle);
  }, [handle, onResizeStart]);

  const handlePointerUp = useCallback((e: ThreeEvent<PointerEvent>) => {
    if (dragging) {
      e.stopPropagation();
      setDragging(false);
      dragStartRef.current = null;
      onResizeEnd(handle);
    }
  }, [dragging, handle, onResizeEnd]);

  const handlePointerMove = useCallback((e: ThreeEvent<PointerEvent>) => {
    if (dragging && dragStartRef.current) {
      e.stopPropagation();
      const delta = e.point.clone().sub(dragStartRef.current);
      onResize(handle, delta.x, delta.y);
      dragStartRef.current = e.point.clone();
    }
  }, [dragging, handle, onResize]);

  // Visual feedback
  const scale = dragging ? 1.3 : hovered ? 1.15 : 1;
  const color = dragging ? '#ffffff' : hovered ? '#ffffff' : accentColor;
  const emissiveIntensity = dragging ? 0.5 : hovered ? 0.3 : 0;

  return (
    <mesh
      ref={meshRef}
      position={position}
      scale={scale}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerMove={handlePointerMove}
      {...{ pointerEventsType: 'all' } as any}
    >
      {corner ? (
        <boxGeometry args={[size, size, size * 0.3]} />
      ) : (
        <sphereGeometry args={[size / 2, 8, 8]} />
      )}
      <meshStandardMaterial
        color={color}
        emissive={accentColor}
        emissiveIntensity={emissiveIntensity}
        roughness={0.4}
        metalness={0.2}
      />
    </mesh>
  );
}

export function Widget3DResizeHandles({
  width,
  height,
  visible,
  onResizeStart,
  onResize,
  onResizeEnd,
  accentColor = '#8b5cf6',
  handleSize = 0.03,
}: Widget3DResizeHandlesProps) {
  if (!visible) return null;

  return (
    <group name="resize-handles">
      {HANDLES.map((handle) => (
        <ResizeHandle
          key={handle}
          handle={handle}
          position={getHandlePosition(handle, width, height)}
          accentColor={accentColor}
          handleSize={handleSize}
          onResizeStart={onResizeStart}
          onResize={onResize}
          onResizeEnd={onResizeEnd}
        />
      ))}
    </group>
  );
}

export default Widget3DResizeHandles;
