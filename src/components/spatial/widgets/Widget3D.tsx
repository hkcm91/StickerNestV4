/**
 * StickerNest - Widget3D
 *
 * Minimal 3D widget that behaves like a 2D canvas widget.
 * - Flat plane (no thickness/depth)
 * - No visible container unless selected
 * - 8 resize handles (nw, n, ne, e, se, s, sw, w)
 * - Grab to move in 3D space
 * - Content rendered on flat surface
 */

import React, { useState, useCallback, useRef, useMemo, useEffect } from 'react';
import { ThreeEvent, useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useXR } from '@react-three/xr';
import { Vector3, Mesh, Group, BoxGeometry, MeshBasicMaterial } from 'three';
import { Widget3DResizeHandles, type HandlePosition } from './Widget3DResizeHandles';

// Shared selection border material (reused across all widgets)
const SELECTION_BORDER_MATERIAL = new MeshBasicMaterial({ color: '#8b5cf6' });

export interface Widget3DData {
  id: string;
  name: string;
  position: [number, number, number];
  width: number;
  height: number;
  rotation?: [number, number, number];
  content?: React.ReactNode;
  contentType?: 'react' | 'html';
  crop?: { top: number; right: number; bottom: number; left: number };
  locked?: boolean;
  visible?: boolean;
  opacity?: number;
}

export interface Widget3DProps {
  widget: Widget3DData;
  selected?: boolean;
  onSelect?: (id: string) => void;
  onPositionChange?: (id: string, position: [number, number, number]) => void;
  onSizeChange?: (id: string, width: number, height: number) => void;
  onRotationChange?: (id: string, rotation: [number, number, number]) => void;
  interactive?: boolean;
  accentColor?: string;
  debug?: boolean;
}

// Minimum widget size in meters
const MIN_SIZE = 0.1;

export function Widget3D({
  widget,
  selected = false,
  onSelect,
  onPositionChange,
  onSizeChange,
  onRotationChange,
  interactive = true,
  accentColor = '#8b5cf6',
  debug = false,
}: Widget3DProps) {
  const groupRef = useRef<Group>(null);
  const meshRef = useRef<Mesh>(null);
  const session = useXR((state) => state.session);
  const isPresenting = !!session;

  // Interaction state
  const [hovered, setHovered] = useState(false);
  const [grabbed, setGrabbed] = useState(false);
  const grabOffsetRef = useRef<Vector3 | null>(null);
  const initialPosRef = useRef<[number, number, number] | null>(null);

  // Resize state
  const [isResizing, setIsResizing] = useState(false);
  const [liveSize, setLiveSize] = useState<{ width: number; height: number } | null>(null);
  const resizeStartRef = useRef<{ width: number; height: number; handle: HandlePosition } | null>(null);

  // Derived values
  const { width, height } = liveSize ?? widget;
  const opacity = widget.opacity ?? 1;

  // Memoize selection border geometries (avoid recreating on each render)
  const borderGeometries = useMemo(() => {
    if (!selected) return null;
    return {
      horizontal: new BoxGeometry(width + 0.01, 0.005, 0.001),
      vertical: new BoxGeometry(0.005, height + 0.01, 0.001),
    };
  }, [selected, width, height]);

  // Memoize border material (use shared material or create custom for non-default colors)
  const borderMaterial = useMemo(() => {
    if (accentColor !== '#8b5cf6') {
      return new MeshBasicMaterial({ color: accentColor });
    }
    return SELECTION_BORDER_MATERIAL;
  }, [accentColor]);

  // Cleanup geometries and materials on unmount or when they change
  useEffect(() => {
    return () => {
      // Dispose border geometries when they change or component unmounts
      if (borderGeometries) {
        borderGeometries.horizontal?.dispose();
        borderGeometries.vertical?.dispose();
      }
    };
  }, [borderGeometries]);

  useEffect(() => {
    return () => {
      // Dispose custom border material (not the shared one)
      if (borderMaterial && borderMaterial !== SELECTION_BORDER_MATERIAL) {
        borderMaterial.dispose();
      }
    };
  }, [borderMaterial]);

  // Click handler - select widget
  const handleClick = useCallback((e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (interactive && onSelect && !widget.locked) {
      onSelect(widget.id);
    }
  }, [interactive, onSelect, widget.id, widget.locked]);

  // Pointer down - start grab
  const handlePointerDown = useCallback((e: ThreeEvent<PointerEvent>) => {
    if (!interactive || widget.locked || isResizing) return;
    e.stopPropagation();

    // Only start grab if already selected
    if (selected && groupRef.current) {
      setGrabbed(true);
      initialPosRef.current = [...widget.position];
      grabOffsetRef.current = new Vector3().subVectors(
        new Vector3(...widget.position),
        e.point
      );
    }
  }, [interactive, widget.locked, widget.position, selected, isResizing]);

  // Pointer up - end grab
  const handlePointerUp = useCallback((e: ThreeEvent<PointerEvent>) => {
    if (grabbed && groupRef.current && onPositionChange) {
      const pos = groupRef.current.position;
      onPositionChange(widget.id, [pos.x, pos.y, pos.z]);
    }
    setGrabbed(false);
    grabOffsetRef.current = null;
    initialPosRef.current = null;
  }, [grabbed, widget.id, onPositionChange]);

  // Frame update for grabbed widgets
  useFrame((state) => {
    if (!grabbed || !grabOffsetRef.current || !groupRef.current) return;

    // Calculate new position based on raycast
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
  const handleResizeStart = useCallback((handle: HandlePosition) => {
    setIsResizing(true);
    resizeStartRef.current = { width: widget.width, height: widget.height, handle };
    setLiveSize({ width: widget.width, height: widget.height });
  }, [widget.width, widget.height]);

  const handleResize = useCallback((handle: HandlePosition, deltaX: number, deltaY: number) => {
    if (!resizeStartRef.current || !liveSize) return;

    let newWidth = liveSize.width;
    let newHeight = liveSize.height;

    // Apply deltas based on handle position
    switch (handle) {
      case 'e':
      case 'ne':
      case 'se':
        newWidth = Math.max(MIN_SIZE, liveSize.width + deltaX);
        break;
      case 'w':
      case 'nw':
      case 'sw':
        newWidth = Math.max(MIN_SIZE, liveSize.width - deltaX);
        break;
    }

    switch (handle) {
      case 'n':
      case 'nw':
      case 'ne':
        newHeight = Math.max(MIN_SIZE, liveSize.height + deltaY);
        break;
      case 's':
      case 'sw':
      case 'se':
        newHeight = Math.max(MIN_SIZE, liveSize.height - deltaY);
        break;
    }

    setLiveSize({ width: newWidth, height: newHeight });
  }, [liveSize]);

  const handleResizeEnd = useCallback((handle: HandlePosition) => {
    if (liveSize && onSizeChange) {
      onSizeChange(widget.id, liveSize.width, liveSize.height);
    }
    setIsResizing(false);
    setLiveSize(null);
    resizeStartRef.current = null;
  }, [liveSize, widget.id, onSizeChange]);

  // Visual states - minimal by default
  const showBorder = selected || hovered;
  const borderOpacity = selected ? 0.8 : hovered ? 0.4 : 0;

  if (widget.visible === false) return null;

  return (
    <group
      ref={groupRef}
      position={widget.position}
      rotation={widget.rotation ?? [0, 0, 0]}
      name={`widget-3d-${widget.id}`}
    >
      {/* Main widget surface - invisible hitbox for interaction */}
      <mesh
        ref={meshRef}
        onClick={handleClick}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        {...{ pointerEventsType: 'all' } as any}
      >
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>

      {/* Selection/hover border - only visible when needed */}
      {showBorder && (
        <mesh position={[0, 0, -0.001]}>
          <planeGeometry args={[width + 0.01, height + 0.01]} />
          <meshBasicMaterial
            color={accentColor}
            transparent
            opacity={borderOpacity * 0.3}
          />
        </mesh>
      )}

      {/* Selection border - 4 edge lines (using memoized geometries and material) */}
      {selected && borderGeometries && (
        <group position={[0, 0, 0.001]}>
          {/* Top edge */}
          <mesh position={[0, height / 2, 0]} geometry={borderGeometries.horizontal} material={borderMaterial} />
          {/* Bottom edge */}
          <mesh position={[0, -height / 2, 0]} geometry={borderGeometries.horizontal} material={borderMaterial} />
          {/* Left edge */}
          <mesh position={[-width / 2, 0, 0]} geometry={borderGeometries.vertical} material={borderMaterial} />
          {/* Right edge */}
          <mesh position={[width / 2, 0, 0]} geometry={borderGeometries.vertical} material={borderMaterial} />
        </group>
      )}

      {/* Widget content - only render if there's actual content */}
      {widget.contentType === 'react' && widget.content && !isPresenting && (
        <group position={[0, 0, 0.002]}>
          <Html
            transform
            occlude
            style={{
              width: width * 100,
              height: height * 100,
              pointerEvents: 'none',
            }}
          >
            <div
              style={{
                width: '100%',
                height: '100%',
                transform: 'scale(0.01)',
                transformOrigin: 'top left',
                overflow: 'hidden',
              }}
            >
              {widget.content}
            </div>
          </Html>
        </group>
      )}

      {/* Grab indicator */}
      {grabbed && (
        <mesh position={[0, 0, 0.003]}>
          <ringGeometry args={[0.04, 0.05, 16]} />
          <meshBasicMaterial color="#22c55e" transparent opacity={0.8} />
        </mesh>
      )}

      {/* Resize handles - only when selected */}
      <Widget3DResizeHandles
        width={width}
        height={height}
        visible={selected && interactive && !widget.locked}
        onResizeStart={handleResizeStart}
        onResize={handleResize}
        onResizeEnd={handleResizeEnd}
        accentColor={accentColor}
      />

      {/* Lock indicator */}
      {widget.locked && (
        <Text
          position={[width / 2 - 0.03, height / 2 - 0.03, 0.01]}
          fontSize={0.04}
          anchorX="right"
          anchorY="top"
        >
          🔒
        </Text>
      )}

      {/* Debug info */}
      {debug && (
        <Text
          position={[0, -height / 2 - 0.05, 0]}
          fontSize={0.025}
          color="#9ca3af"
          anchorX="center"
          anchorY="top"
        >
          {`id: ${widget.id.slice(0, 8)} | pos: ${widget.position.map(p => p.toFixed(2)).join(', ')}`}
        </Text>
      )}
    </group>
  );
}

export default Widget3D;
