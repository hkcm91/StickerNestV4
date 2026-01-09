/**
 * HomeBuilder Widget - Floor Section 3D Component
 *
 * Renders a floor polygon with physics collision using Rapier.
 * Supports arbitrary polygon shapes defined by corner points.
 */

import { useMemo, useRef } from 'react';
import { Shape, ExtrudeGeometry, Vector2 } from 'three';
import { Edges } from '@react-three/drei';
import { RigidBody, CuboidCollider, TrimeshCollider } from '@react-three/rapier';
import type { FloorSection } from '../types';

interface FloorSection3DProps {
  floor: FloorSection;
  selected?: boolean;
  hovered?: boolean;
  onClick?: () => void;
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
}

export function FloorSection3D({
  floor,
  selected = false,
  hovered = false,
  onClick,
  onPointerEnter,
  onPointerLeave,
}: FloorSection3DProps) {
  // Create extruded geometry from corners
  const geometry = useMemo(() => {
    if (floor.corners.length < 3) return null;

    // Create 2D shape from corners (using X and Z, Y is up)
    const shape = new Shape();
    const firstCorner = floor.corners[0];
    shape.moveTo(firstCorner[0], firstCorner[2]);

    for (let i = 1; i < floor.corners.length; i++) {
      const corner = floor.corners[i];
      shape.lineTo(corner[0], corner[2]);
    }
    shape.closePath();

    // Extrude to create 3D geometry
    const extrudeSettings = {
      depth: floor.thickness,
      bevelEnabled: false,
    };

    return new ExtrudeGeometry(shape, extrudeSettings);
  }, [floor.corners, floor.thickness]);

  // Calculate bounding box for simplified collision
  const bounds = useMemo(() => {
    if (floor.corners.length === 0) return { center: [0, 0, 0], size: [1, 0.1, 1] };

    let minX = Infinity, maxX = -Infinity;
    let minZ = Infinity, maxZ = -Infinity;

    floor.corners.forEach(([x, _, z]) => {
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z);
      maxZ = Math.max(maxZ, z);
    });

    return {
      center: [(minX + maxX) / 2, floor.yPosition, (minZ + maxZ) / 2],
      size: [maxX - minX, floor.thickness, maxZ - minZ],
    };
  }, [floor.corners, floor.yPosition, floor.thickness]);

  // Material color based on state
  const color = useMemo(() => {
    if (selected) return '#8b5cf6';
    if (hovered) return '#a78bfa';
    return floor.material.color;
  }, [selected, hovered, floor.material.color]);

  if (!floor.visible || !geometry) return null;

  const floorMesh = (
    <mesh
      geometry={geometry}
      position={[0, floor.yPosition, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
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
      <meshStandardMaterial
        color={color}
        metalness={floor.material.metalness}
        roughness={floor.material.roughness}
        transparent={floor.material.opacity < 1}
        opacity={floor.material.opacity}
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
  if (floor.hasCollision) {
    return (
      <RigidBody
        type="fixed"
        colliders={false}
        position={[0, 0, 0]}
      >
        {/* Use cuboid approximation for simpler collision */}
        <CuboidCollider
          args={[bounds.size[0] / 2, bounds.size[1] / 2, bounds.size[2] / 2]}
          position={[bounds.center[0], bounds.center[1] - floor.thickness / 2, bounds.center[2]]}
        />
        {floorMesh}
      </RigidBody>
    );
  }

  return floorMesh;
}

/**
 * Floor preview during placement
 */
interface FloorPreviewProps {
  points: [number, number, number][];
  previewPoint?: [number, number, number] | null;
  thickness: number;
  yPosition: number;
  valid?: boolean;
}

export function FloorPreview({
  points,
  previewPoint,
  thickness,
  yPosition,
  valid = true,
}: FloorPreviewProps) {
  // Combine points with preview point
  const allPoints = useMemo(() => {
    if (previewPoint) {
      return [...points, previewPoint];
    }
    return points;
  }, [points, previewPoint]);

  // Create geometry
  const geometry = useMemo(() => {
    if (allPoints.length < 3) return null;

    const shape = new Shape();
    shape.moveTo(allPoints[0][0], allPoints[0][2]);

    for (let i = 1; i < allPoints.length; i++) {
      shape.lineTo(allPoints[i][0], allPoints[i][2]);
    }
    shape.closePath();

    return new ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: false,
    });
  }, [allPoints, thickness]);

  if (!geometry) {
    // Show points as spheres when less than 3 points
    return (
      <group>
        {allPoints.map((point, i) => (
          <mesh key={i} position={[point[0], yPosition + 0.05, point[2]]}>
            <sphereGeometry args={[0.1, 16, 16]} />
            <meshStandardMaterial
              color={valid ? '#22c55e' : '#ef4444'}
              transparent
              opacity={0.8}
            />
          </mesh>
        ))}
        {/* Draw lines between points */}
        {allPoints.length >= 2 && (
          <line>
            <bufferGeometry>
              <bufferAttribute
                attach="attributes-position"
                array={new Float32Array(
                  allPoints.flatMap((p) => [p[0], yPosition + 0.02, p[2]])
                )}
                itemSize={3}
                count={allPoints.length}
              />
            </bufferGeometry>
            <lineBasicMaterial color={valid ? '#22c55e' : '#ef4444'} />
          </line>
        )}
      </group>
    );
  }

  return (
    <mesh
      geometry={geometry}
      position={[0, yPosition, 0]}
      rotation={[-Math.PI / 2, 0, 0]}
    >
      <meshStandardMaterial
        color={valid ? '#22c55e' : '#ef4444'}
        transparent
        opacity={0.4}
        depthWrite={false}
      />
      <Edges threshold={15} color={valid ? '#16a34a' : '#dc2626'} />
    </mesh>
  );
}
