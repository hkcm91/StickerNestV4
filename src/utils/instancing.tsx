/**
 * StickerNest - Instancing Utilities
 *
 * GPU instancing renders many identical objects in a single draw call.
 * Essential for VR performance when placing multiple copies of objects.
 */

import * as THREE from 'three';
import React, { useRef, useMemo, useEffect, useState, useCallback } from 'react';
import { useGLTF } from '@react-three/drei';

// ============================================================================
// Types
// ============================================================================

export interface InstanceData {
  id: string;
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
  color?: string;
  visible?: boolean;
}

export interface InstancedModelProps {
  /** Base geometry to instance */
  geometry: THREE.BufferGeometry;
  /** Base material (will be cloned for instancing) */
  material: THREE.Material;
  /** Instance data array */
  instances: InstanceData[];
  /** Maximum instances to pre-allocate */
  maxInstances?: number;
  /** Enable frustum culling per-instance */
  frustumCulled?: boolean;
  /** Cast shadows */
  castShadow?: boolean;
  /** Receive shadows */
  receiveShadow?: boolean;
}

// ============================================================================
// Instanced Mesh Component
// ============================================================================

export function InstancedModel({
  geometry,
  material,
  instances,
  maxInstances = 1000,
  frustumCulled = true,
  castShadow = false,
  receiveShadow = false,
}: InstancedModelProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  // Pre-allocate transformation objects
  const tempObject = useMemo(() => new THREE.Object3D(), []);
  const tempColor = useMemo(() => new THREE.Color(), []);

  // Clone material for instancing support
  const instanceMaterial = useMemo(() => {
    const cloned = material.clone();
    return cloned;
  }, [material]);

  // Update instance matrices when data changes
  useEffect(() => {
    if (!meshRef.current) return;

    const mesh = meshRef.current;

    instances.forEach((instance, i) => {
      if (i >= maxInstances) return;

      // Position
      tempObject.position.set(...instance.position);

      // Rotation
      if (instance.rotation) {
        tempObject.rotation.set(...instance.rotation);
      } else {
        tempObject.rotation.set(0, 0, 0);
      }

      // Scale
      if (instance.scale) {
        if (typeof instance.scale === 'number') {
          tempObject.scale.setScalar(instance.scale);
        } else {
          tempObject.scale.set(...instance.scale);
        }
      } else {
        tempObject.scale.setScalar(1);
      }

      // Visibility (scale to 0 to "hide")
      if (instance.visible === false) {
        tempObject.scale.setScalar(0);
      }

      tempObject.updateMatrix();
      mesh.setMatrixAt(i, tempObject.matrix);

      // Per-instance color (if supported)
      if (instance.color && mesh.instanceColor) {
        tempColor.set(instance.color);
        mesh.setColorAt(i, tempColor);
      }
    });

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) {
      mesh.instanceColor.needsUpdate = true;
    }

    // Set actual instance count
    mesh.count = Math.min(instances.length, maxInstances);
  }, [instances, maxInstances, tempObject, tempColor]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[geometry, instanceMaterial, maxInstances]}
      frustumCulled={frustumCulled}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    />
  );
}

// ============================================================================
// Instance Manager Hook
// ============================================================================

interface UseInstanceManagerOptions {
  maxInstances?: number;
}

export function useInstanceManager(options: UseInstanceManagerOptions = {}) {
  const { maxInstances = 1000 } = options;

  const instancesRef = useRef<Map<string, InstanceData>>(new Map());
  const [version, setVersion] = useState(0);

  const addInstance = useCallback(
    (data: InstanceData) => {
      if (instancesRef.current.size >= maxInstances) {
        console.warn('[Instancing] Max instances reached, cannot add more');
        return false;
      }
      instancesRef.current.set(data.id, data);
      setVersion((v) => v + 1);
      return true;
    },
    [maxInstances]
  );

  const removeInstance = useCallback((id: string) => {
    const deleted = instancesRef.current.delete(id);
    if (deleted) setVersion((v) => v + 1);
    return deleted;
  }, []);

  const updateInstance = useCallback((id: string, updates: Partial<InstanceData>) => {
    const existing = instancesRef.current.get(id);
    if (!existing) return false;
    instancesRef.current.set(id, { ...existing, ...updates });
    setVersion((v) => v + 1);
    return true;
  }, []);

  const clearInstances = useCallback(() => {
    instancesRef.current.clear();
    setVersion((v) => v + 1);
  }, []);

  const instances = useMemo(
    () => Array.from(instancesRef.current.values()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [version]
  );

  return {
    instances,
    addInstance,
    removeInstance,
    updateInstance,
    clearInstances,
    count: instances.length,
    maxInstances,
  };
}

// ============================================================================
// Instanced GLTF Loader
// ============================================================================

export interface InstancedGLTFProps {
  url: string;
  instances: InstanceData[];
  maxInstances?: number;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

export function InstancedGLTF({
  url,
  instances,
  maxInstances = 1000,
  castShadow = false,
  receiveShadow = false,
}: InstancedGLTFProps) {
  const { scene } = useGLTF(url);

  // Extract first mesh from GLTF
  const { geometry, material } = useMemo(() => {
    let geo: THREE.BufferGeometry | null = null;
    let mat: THREE.Material | null = null;

    scene.traverse((child) => {
      if (child instanceof THREE.Mesh && !geo) {
        geo = child.geometry;
        mat = child.material as THREE.Material;
      }
    });

    return {
      geometry: geo || new THREE.BoxGeometry(0.1, 0.1, 0.1),
      material: mat || new THREE.MeshStandardMaterial({ color: '#8b5cf6' }),
    };
  }, [scene]);

  return (
    <InstancedModel
      geometry={geometry}
      material={material}
      instances={instances}
      maxInstances={maxInstances}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    />
  );
}

// ============================================================================
// Merged Geometry Helper
// ============================================================================

/**
 * Merges multiple geometries into a single draw call.
 * Use for static objects that won't be individually manipulated.
 */
export function useMergedGeometry(
  geometries: THREE.BufferGeometry[],
  transforms: THREE.Matrix4[]
): THREE.BufferGeometry | null {
  return useMemo(() => {
    if (geometries.length === 0) return null;
    if (geometries.length !== transforms.length) {
      console.warn('[MergedGeometry] Geometry and transform counts must match');
      return null;
    }

    const mergedGeometry = new THREE.BufferGeometry();
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    let indexOffset = 0;

    geometries.forEach((geo, i) => {
      const transform = transforms[i];
      const posAttr = geo.getAttribute('position');
      const normAttr = geo.getAttribute('normal');
      const uvAttr = geo.getAttribute('uv');
      const indexAttr = geo.getIndex();

      // Transform positions
      const tempVec = new THREE.Vector3();
      for (let j = 0; j < posAttr.count; j++) {
        tempVec.fromBufferAttribute(posAttr, j);
        tempVec.applyMatrix4(transform);
        positions.push(tempVec.x, tempVec.y, tempVec.z);
      }

      // Transform normals
      if (normAttr) {
        const normalMatrix = new THREE.Matrix3().getNormalMatrix(transform);
        for (let j = 0; j < normAttr.count; j++) {
          tempVec.fromBufferAttribute(normAttr, j);
          tempVec.applyMatrix3(normalMatrix).normalize();
          normals.push(tempVec.x, tempVec.y, tempVec.z);
        }
      }

      // Copy UVs
      if (uvAttr) {
        for (let j = 0; j < uvAttr.count; j++) {
          uvs.push(uvAttr.getX(j), uvAttr.getY(j));
        }
      }

      // Offset indices
      if (indexAttr) {
        for (let j = 0; j < indexAttr.count; j++) {
          indices.push(indexAttr.getX(j) + indexOffset);
        }
      }

      indexOffset += posAttr.count;
    });

    mergedGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    if (normals.length > 0) {
      mergedGeometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    }
    if (uvs.length > 0) {
      mergedGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    }
    if (indices.length > 0) {
      mergedGeometry.setIndex(indices);
    }

    mergedGeometry.computeBoundingSphere();
    return mergedGeometry;
  }, [geometries, transforms]);
}

// ============================================================================
// Batch Renderer Helper
// ============================================================================

export interface BatchGroup {
  id: string;
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  instances: InstanceData[];
}

/**
 * Groups objects by geometry/material for efficient batching.
 */
export function useBatchGroups(
  objects: Array<{
    id: string;
    geometry: THREE.BufferGeometry;
    material: THREE.Material;
    position: [number, number, number];
    rotation?: [number, number, number];
    scale?: number | [number, number, number];
  }>
): BatchGroup[] {
  return useMemo(() => {
    const groups = new Map<string, BatchGroup>();

    objects.forEach((obj) => {
      // Create a key based on geometry and material UUIDs
      const key = `${obj.geometry.uuid}-${obj.material.uuid}`;

      if (!groups.has(key)) {
        groups.set(key, {
          id: key,
          geometry: obj.geometry,
          material: obj.material,
          instances: [],
        });
      }

      groups.get(key)!.instances.push({
        id: obj.id,
        position: obj.position,
        rotation: obj.rotation,
        scale: obj.scale,
      });
    });

    return Array.from(groups.values());
  }, [objects]);
}
