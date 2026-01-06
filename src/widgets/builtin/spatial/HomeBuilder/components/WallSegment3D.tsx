/**
 * HomeBuilder Widget - Wall Segment 3D Component
 *
 * Renders a single wall segment with physics collision.
 */

import { useMemo, useRef } from 'react';
import { Edges } from '@react-three/drei';
import { RigidBody, CuboidCollider } from '@react-three/rapier';
import type { RigidBody as RigidBodyType } from '@dimforge/rapier3d-compat';
import type { WallSegment, MaterialConfig } from '../types';
import { calculateWallLength, calculateWallRotation, calculateWallCenter } from '../types';

interface WallSegment3DProps {
  wall: WallSegment;
  selected?: boolean;
  hovered?: boolean;
  onClick?: () => void;
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
}

export function WallSegment3D({
  wall,
  selected = false,
  hovered = false,
  onClick,
  onPointerEnter,
  onPointerLeave,
}: WallSegment3DProps) {
  const rigidBodyRef = useRef<RigidBodyType>(null);

  // Calculate wall geometry
  const { position, rotation, dimensions } = useMemo(() => {
    const length = calculateWallLength(wall.startPoint, wall.endPoint);
    const rotationY = calculateWallRotation(wall.startPoint, wall.endPoint);
    const center = calculateWallCenter(wall.startPoint, wall.endPoint, wall.height);

    return {
      position: center as [number, number, number],
      rotation: [0, rotationY, 0] as [number, number, number],
      dimensions: [length, wall.height, wall.thickness] as [number, number, number],
    };
  }, [wall]);

  // Material color based on state
  const color = useMemo(() => {
    if (selected) return '#8b5cf6';
    if (hovered) return '#a78bfa';
    return wall.material.color;
  }, [selected, hovered, wall.material.color]);

  if (!wall.visible) return null;

  const wallMesh = (
    <mesh
      position={position}
      rotation={rotation}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      onPointerEnter={(e) => {
        e.stopPropagation();
        onPointerEnter?.();
      }}
      onPointerLeave={(e) => {
        e.stopPropagation();
        onPointerLeave?.();
      }}
    >
      <boxGeometry args={dimensions} />
      <meshStandardMaterial
        color={color}
        metalness={wall.material.metalness}
        roughness={wall.material.roughness}
        transparent={wall.material.opacity < 1}
        opacity={wall.material.opacity}
      />
      {(selected || hovered) && (
        <Edges
          threshold={15}
          color={selected ? '#ffffff' : '#c4b5fd'}
          lineWidth={selected ? 2 : 1}
        />
      )}
    </mesh>
  );

  // Wrap with physics if collision enabled
  if (wall.hasCollision) {
    return (
      <RigidBody
        ref={rigidBodyRef}
        type="fixed"
        colliders={false}
        position={position}
        rotation={rotation}
      >
        <CuboidCollider args={[dimensions[0] / 2, dimensions[1] / 2, dimensions[2] / 2]} />
        <mesh
          onClick={(e) => {
            e.stopPropagation();
            onClick?.();
          }}
          onPointerEnter={(e) => {
            e.stopPropagation();
            onPointerEnter?.();
          }}
          onPointerLeave={(e) => {
            e.stopPropagation();
            onPointerLeave?.();
          }}
        >
          <boxGeometry args={dimensions} />
          <meshStandardMaterial
            color={color}
            metalness={wall.material.metalness}
            roughness={wall.material.roughness}
            transparent={wall.material.opacity < 1}
            opacity={wall.material.opacity}
          />
          {(selected || hovered) && (
            <Edges
              threshold={15}
              color={selected ? '#ffffff' : '#c4b5fd'}
              lineWidth={selected ? 2 : 1}
            />
          )}
        </mesh>
      </RigidBody>
    );
  }

  return wallMesh;
}

/**
 * Wall preview during placement (no physics)
 */
interface WallPreviewProps {
  startPoint: [number, number, number];
  endPoint: [number, number, number];
  height: number;
  thickness: number;
  valid?: boolean;
}

export function WallPreview({
  startPoint,
  endPoint,
  height,
  thickness,
  valid = true,
}: WallPreviewProps) {
  const { position, rotation, dimensions } = useMemo(() => {
    const length = calculateWallLength(startPoint, endPoint);
    const rotationY = calculateWallRotation(startPoint, endPoint);
    const center = calculateWallCenter(startPoint, endPoint, height);

    return {
      position: center as [number, number, number],
      rotation: [0, rotationY, 0] as [number, number, number],
      dimensions: [length, height, thickness] as [number, number, number],
    };
  }, [startPoint, endPoint, height, thickness]);

  // Don't render if too short
  if (dimensions[0] < 0.1) return null;

  return (
    <mesh position={position} rotation={rotation}>
      <boxGeometry args={dimensions} />
      <meshStandardMaterial
        color={valid ? '#22c55e' : '#ef4444'}
        transparent
        opacity={0.5}
        depthWrite={false}
      />
      <Edges threshold={15} color={valid ? '#16a34a' : '#dc2626'} />
    </mesh>
  );
}
