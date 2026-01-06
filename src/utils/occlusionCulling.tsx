/**
 * StickerNest - Occlusion Culling
 *
 * Prevents rendering of objects hidden behind other objects.
 * Uses multiple strategies:
 * - Frustum culling (built into Three.js)
 * - Distance culling
 * - Visibility management for batch updates
 */

import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import React, { useRef, useState, useMemo, useCallback } from 'react';

// ============================================================================
// Distance Culling Component
// ============================================================================

export interface DistanceCulledProps {
  /** Maximum distance before culling */
  maxDistance: number;
  /** Distance at which to start fading (optional) */
  fadeStart?: number;
  /** Children to render */
  children: React.ReactNode;
}

export function DistanceCulled({ maxDistance, fadeStart, children }: DistanceCulledProps) {
  const groupRef = useRef<THREE.Group>(null);
  const { camera } = useThree();
  const [visible, setVisible] = useState(true);
  const [opacity, setOpacity] = useState(1);

  useFrame(() => {
    if (!groupRef.current) return;

    const worldPos = new THREE.Vector3();
    groupRef.current.getWorldPosition(worldPos);
    const distance = camera.position.distanceTo(worldPos);

    // Visibility
    const shouldBeVisible = distance <= maxDistance;
    if (shouldBeVisible !== visible) {
      setVisible(shouldBeVisible);
    }

    // Fade
    if (fadeStart !== undefined && shouldBeVisible) {
      const fadeRange = maxDistance - fadeStart;
      const fadeFactor = distance > fadeStart ? 1 - (distance - fadeStart) / fadeRange : 1;
      setOpacity(Math.max(0, Math.min(1, fadeFactor)));
    }
  });

  if (!visible) return null;

  return (
    <group ref={groupRef}>
      {opacity < 1 ? <group userData={{ fadeOpacity: opacity }}>{children}</group> : children}
    </group>
  );
}

// ============================================================================
// Frustum Culling Helper
// ============================================================================

export function useFrustumCulling(
  ref: React.RefObject<THREE.Object3D>,
  margin: number = 0
): boolean {
  const { camera } = useThree();
  const [isInFrustum, setIsInFrustum] = useState(true);

  const frustum = useMemo(() => new THREE.Frustum(), []);
  const matrix = useMemo(() => new THREE.Matrix4(), []);
  const box = useMemo(() => new THREE.Box3(), []);

  useFrame(() => {
    if (!ref.current) return;

    matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(matrix);

    box.setFromObject(ref.current);

    // Expand box by margin
    if (margin > 0) {
      box.expandByScalar(margin);
    }

    const inFrustum = frustum.intersectsBox(box);
    if (inFrustum !== isInFrustum) {
      setIsInFrustum(inFrustum);
    }
  });

  return isInFrustum;
}

// ============================================================================
// Visibility Manager (Batch Culling)
// ============================================================================

interface CullableObject {
  id: string;
  ref: THREE.Object3D;
  maxDistance?: number;
  priority: number;
}

class VisibilityManager {
  private objects: Map<string, CullableObject> = new Map();
  private visibilityCache: Map<string, boolean> = new Map();
  private frustum = new THREE.Frustum();
  private matrix = new THREE.Matrix4();
  private tempBox = new THREE.Box3();
  private tempVec = new THREE.Vector3();

  register(object: CullableObject): void {
    this.objects.set(object.id, object);
  }

  unregister(id: string): void {
    this.objects.delete(id);
    this.visibilityCache.delete(id);
  }

  update(camera: THREE.Camera): void {
    this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.matrix);

    for (const [id, obj] of this.objects) {
      let visible = true;

      // Frustum check
      this.tempBox.setFromObject(obj.ref);
      if (!this.frustum.intersectsBox(this.tempBox)) {
        visible = false;
      }

      // Distance check
      if (visible && obj.maxDistance !== undefined) {
        obj.ref.getWorldPosition(this.tempVec);
        const distance = camera.position.distanceTo(this.tempVec);
        if (distance > obj.maxDistance) {
          visible = false;
        }
      }

      this.visibilityCache.set(id, visible);
      obj.ref.visible = visible;
    }
  }

  isVisible(id: string): boolean {
    return this.visibilityCache.get(id) ?? true;
  }

  getVisibleCount(): number {
    let count = 0;
    for (const visible of this.visibilityCache.values()) {
      if (visible) count++;
    }
    return count;
  }

  getTotalCount(): number {
    return this.objects.size;
  }

  clear(): void {
    this.objects.clear();
    this.visibilityCache.clear();
  }
}

export const visibilityManager = new VisibilityManager();

// ============================================================================
// Hook: Use Visibility Manager
// ============================================================================

export function useVisibilityManager() {
  const { camera } = useThree();

  useFrame(() => {
    visibilityManager.update(camera);
  });

  const register = useCallback(
    (id: string, ref: THREE.Object3D, options: { maxDistance?: number; priority?: number } = {}) => {
      visibilityManager.register({
        id,
        ref,
        maxDistance: options.maxDistance,
        priority: options.priority ?? 0,
      });

      return () => visibilityManager.unregister(id);
    },
    []
  );

  return {
    register,
    isVisible: visibilityManager.isVisible.bind(visibilityManager),
    getVisibleCount: visibilityManager.getVisibleCount.bind(visibilityManager),
    getTotalCount: visibilityManager.getTotalCount.bind(visibilityManager),
  };
}

// ============================================================================
// Hook: Use Distance Culling
// ============================================================================

export function useDistanceCulling(
  ref: React.RefObject<THREE.Object3D>,
  maxDistance: number
): boolean {
  const { camera } = useThree();
  const [isVisible, setIsVisible] = useState(true);

  useFrame(() => {
    if (!ref.current) return;

    const worldPos = new THREE.Vector3();
    ref.current.getWorldPosition(worldPos);
    const distance = camera.position.distanceTo(worldPos);

    const shouldBeVisible = distance <= maxDistance;
    if (shouldBeVisible !== isVisible) {
      setIsVisible(shouldBeVisible);
    }
  });

  return isVisible;
}

// ============================================================================
// Culling Stats Component (for debugging)
// ============================================================================

export function useCullingStats() {
  const [stats, setStats] = useState({
    visible: 0,
    total: 0,
    culledPercent: 0,
  });

  useFrame(() => {
    const visible = visibilityManager.getVisibleCount();
    const total = visibilityManager.getTotalCount();
    const culledPercent = total > 0 ? Math.round(((total - visible) / total) * 100) : 0;

    // Only update if changed to avoid re-renders
    if (stats.visible !== visible || stats.total !== total) {
      setStats({ visible, total, culledPercent });
    }
  });

  return stats;
}

// ============================================================================
// Auto-Culled Group Component
// ============================================================================

export interface AutoCulledGroupProps {
  id: string;
  maxDistance?: number;
  priority?: number;
  children: React.ReactNode;
}

export function AutoCulledGroup({
  id,
  maxDistance = 50,
  priority = 0,
  children,
}: AutoCulledGroupProps) {
  const groupRef = useRef<THREE.Group>(null);

  React.useEffect(() => {
    if (!groupRef.current) return;

    visibilityManager.register({
      id,
      ref: groupRef.current,
      maxDistance,
      priority,
    });

    return () => {
      visibilityManager.unregister(id);
    };
  }, [id, maxDistance, priority]);

  return <group ref={groupRef}>{children}</group>;
}
