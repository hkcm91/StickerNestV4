/**
 * ModelBrowser3D - Native 3D Widget Component
 *
 * A floating 3D panel for browsing and placing free 3D models.
 * Works natively in the Three.js context (no iframe).
 *
 * Features:
 * - Search free models from Poly Haven
 * - Category filtering
 * - VR controller support
 * - Place models by pointing and clicking
 * - Transform placed models (move, scale, rotate)
 */

import React, { useRef, useState, useCallback, useEffect, useMemo, Suspense } from 'react';
import { useFrame, useThree, useLoader } from '@react-three/fiber';
import { useXR, useXRInputSourceState, useXREvent } from '@react-three/xr';
import { Text, RoundedBox, Image } from '@react-three/drei';
import { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

// Enable THREE.js color management globally - CRITICAL for proper texture rendering
THREE.ColorManagement.enabled = true;
import { usePlacedModelsStore, usePlacedModels, useIsPlacing } from './store/usePlacedModelsStore';
import { MODEL_CATEGORIES, type Model3DEntry, type PlacedModel } from './types';
import {
  searchModelsCached,
  getModelDownloadUrl,
  type PolyHavenModel,
} from '../../../../services/polyHavenApi';
import { useSpatialFeedback } from '../../../../hooks/useSpatialFeedback';

// ============================================================================
// GLTF Loader with DRACO support
// ============================================================================

// Create a shared DRACO loader instance
const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
dracoLoader.setDecoderConfig({ type: 'js' }); // Use JS decoder for better compatibility

// Configure GLTFLoader extension for useLoader
function configureGLTFLoader(loader: GLTFLoader) {
  loader.setDRACOLoader(dracoLoader);
  // Set cross-origin for texture loading
  loader.setCrossOrigin('anonymous');
}

// ============================================================================
// Types
// ============================================================================

export interface ModelBrowser3DProps {
  position?: [number, number, number];
  visible?: boolean;
  onClose?: () => void;
}

// ============================================================================
// Model Thumbnail Card (3D)
// ============================================================================

interface ModelCard3DProps {
  model: Model3DEntry;
  position: [number, number, number];
  onSelect: () => void;
  isLoading?: boolean;
  feedback: ReturnType<typeof useSpatialFeedback>;
}

function ModelCard3D({ model, position, onSelect, isLoading, feedback }: ModelCard3DProps) {
  const [hovered, setHovered] = useState(false);
  const meshRef = useRef<THREE.Mesh>(null);

  const handlePointerEnter = useCallback(() => {
    setHovered(true);
    feedback.hover();
  }, [feedback]);

  const handlePointerLeave = useCallback(() => {
    setHovered(false);
  }, []);

  const handleClick = useCallback((e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    feedback.select();
    onSelect();
  }, [feedback, onSelect]);

  return (
    <group position={position}>
      {/* Card background */}
      <RoundedBox
        args={[0.12, 0.12, 0.008]}
        radius={0.008}
        smoothness={4}
        onClick={handleClick}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
      >
        <meshStandardMaterial
          color={hovered ? '#3b3b5c' : '#252538'}
          emissive={hovered ? '#8b5cf6' : '#000000'}
          emissiveIntensity={hovered ? 0.2 : 0}
        />
      </RoundedBox>

      {/* Thumbnail image */}
      {model.thumbnailUrl && (
        <Suspense fallback={null}>
          <Image
            url={model.thumbnailUrl}
            position={[0, 0.01, 0.005]}
            scale={[0.10, 0.08]}
            transparent
          />
        </Suspense>
      )}

      {/* Model name */}
      <Text
        position={[0, -0.045, 0.01]}
        fontSize={0.012}
        color="#e2e8f0"
        anchorX="center"
        anchorY="middle"
        maxWidth={0.11}
      >
        {model.name.length > 12 ? model.name.slice(0, 12) + '...' : model.name}
      </Text>

      {/* Loading indicator */}
      {isLoading && (
        <mesh position={[0, 0, 0.02]}>
          <circleGeometry args={[0.015, 16]} />
          <meshBasicMaterial color="#8b5cf6" transparent opacity={0.8} />
        </mesh>
      )}

      {/* Hover glow */}
      {hovered && (
        <RoundedBox
          args={[0.125, 0.125, 0.005]}
          radius={0.01}
          smoothness={4}
          position={[0, 0, -0.003]}
        >
          <meshBasicMaterial color="#8b5cf6" transparent opacity={0.3} />
        </RoundedBox>
      )}
    </group>
  );
}

// ============================================================================
// Category Tab (3D)
// ============================================================================

interface CategoryTab3DProps {
  category: { id: string; name: string };
  position: [number, number, number];
  active: boolean;
  onSelect: () => void;
  feedback: ReturnType<typeof useSpatialFeedback>;
}

function CategoryTab3D({ category, position, active, onSelect, feedback }: CategoryTab3DProps) {
  const [hovered, setHovered] = useState(false);

  const handlePointerEnter = useCallback(() => {
    setHovered(true);
    feedback.hover();
  }, [feedback]);

  const handleClick = useCallback((e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    feedback.select();
    onSelect();
  }, [feedback, onSelect]);

  return (
    <group position={position}>
      <RoundedBox
        args={[0.08, 0.025, 0.006]}
        radius={0.008}
        smoothness={4}
        onClick={handleClick}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={() => setHovered(false)}
      >
        <meshStandardMaterial
          color={active ? '#8b5cf6' : hovered ? '#3b3b5c' : '#252538'}
          emissive={active ? '#8b5cf6' : '#000000'}
          emissiveIntensity={active ? 0.3 : 0}
        />
      </RoundedBox>

      <Text
        position={[0, 0, 0.005]}
        fontSize={0.012}
        color={active ? '#ffffff' : '#9ca3af'}
        anchorX="center"
        anchorY="middle"
      >
        {category.name}
      </Text>
    </group>
  );
}

// ============================================================================
// Placed Model Component (renders a GLTF)
// ============================================================================

interface PlacedModelRendererProps {
  model: PlacedModel;
  selected: boolean;
  onSelect: () => void;
}

// Track which model is currently being manipulated (global to prevent multiple models moving)
let activeModelId: string | null = null;

function PlacedModelRenderer({ model, selected, onSelect }: PlacedModelRendererProps) {
  const groupRef = useRef<THREE.Group>(null);

  // Use useLoader with properly configured GLTFLoader for DRACO support
  const gltf = useLoader(GLTFLoader, model.url, configureGLTFLoader);
  const scene = gltf.scene;

  // Debug: Log loaded GLTF data
  useEffect(() => {
    console.log(`[PlacedModel ${model.id.slice(-6)}] GLTF loaded from: ${model.url}`);
    console.log(`[PlacedModel ${model.id.slice(-6)}] Textures in GLTF:`, gltf.parser?.json?.textures?.length || 0);
    console.log(`[PlacedModel ${model.id.slice(-6)}] Images in GLTF:`, gltf.parser?.json?.images?.length || 0);
    console.log(`[PlacedModel ${model.id.slice(-6)}] Materials in GLTF:`, gltf.parser?.json?.materials?.length || 0);

    // Traverse scene to check materials
    let textureCount = 0;
    scene.traverse((child) => {
      if (child instanceof THREE.Mesh && child.material) {
        const mat = child.material as THREE.MeshStandardMaterial;
        if (mat.map) {
          textureCount++;
          console.log(`[PlacedModel ${model.id.slice(-6)}] Mesh "${child.name}" has map:`, {
            hasImage: !!mat.map.image,
            imageSize: mat.map.image ? `${mat.map.image.width}x${mat.map.image.height}` : 'N/A',
            colorSpace: mat.map.colorSpace,
          });
        }
      }
    });
    console.log(`[PlacedModel ${model.id.slice(-6)}] Total meshes with textures: ${textureCount}`);
  }, [gltf, scene, model.id, model.url]);

  const { camera, raycaster, pointer, gl } = useThree();
  const xrSession = useXR((state) => state.session);

  // Grab state for dragging - use model.id to track THIS specific model
  const [grabbed, setGrabbed] = useState(false);
  const grabbedRef = useRef(false);
  const grabOffsetRef = useRef<THREE.Vector3 | null>(null);
  const grabDistanceRef = useRef(2);

  // Resize state
  const [resizing, setResizing] = useState(false);
  const resizingRef = useRef(false);
  const initialScaleRef = useRef(1);
  const initialPointerYRef = useRef(0);

  // Store actions
  const updateModel = usePlacedModelsStore((s) => s.updateModel);

  // Keep refs in sync and manage global active model
  useEffect(() => {
    grabbedRef.current = grabbed;
    if (grabbed) {
      activeModelId = model.id;
    } else if (activeModelId === model.id) {
      activeModelId = null;
    }
  }, [grabbed, model.id]);

  useEffect(() => {
    resizingRef.current = resizing;
    if (resizing) {
      activeModelId = model.id;
    } else if (activeModelId === model.id && !grabbed) {
      activeModelId = null;
    }
  }, [resizing, grabbed, model.id]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (activeModelId === model.id) {
        activeModelId = null;
      }
    };
  }, [model.id]);

  // Deep clone scene with materials and textures - ensure proper texture rendering
  const clonedScene = useMemo(() => {
    const clone = scene.clone(true);
    let meshCount = 0;
    let texturedMeshCount = 0;

    /**
     * Process a material to set correct color spaces on textures.
     * IMPORTANT: Don't clone textures - just set colorSpace on originals.
     * Cloning textures breaks WebGL texture references in GLB files.
     */
    const processMaterial = (material: THREE.Material): THREE.Material => {
      const clonedMat = material.clone();

      // Only process MeshStandardMaterial or MeshPhysicalMaterial (PBR materials)
      if (clonedMat instanceof THREE.MeshStandardMaterial || clonedMat instanceof THREE.MeshPhysicalMaterial) {
        const mat = clonedMat;
        let hasTexture = false;

        // Configure diffuse/albedo map (sRGB color space) - DON'T clone, just set colorSpace
        if (mat.map) {
          mat.map.colorSpace = THREE.SRGBColorSpace;
          mat.map.needsUpdate = true;
          hasTexture = true;
          console.log(`[PlacedModel] Found diffuse map, image: ${mat.map.image ? 'loaded' : 'missing'}`);
        }

        // Configure emissive map (sRGB color space)
        if (mat.emissiveMap) {
          mat.emissiveMap.colorSpace = THREE.SRGBColorSpace;
          mat.emissiveMap.needsUpdate = true;
          hasTexture = true;
        }

        // Configure normal map (Linear color space - non-color data)
        if (mat.normalMap) {
          mat.normalMap.colorSpace = THREE.LinearSRGBColorSpace;
          mat.normalMap.needsUpdate = true;
          hasTexture = true;
        }

        // Configure roughness map (Linear color space - non-color data)
        if (mat.roughnessMap) {
          mat.roughnessMap.colorSpace = THREE.LinearSRGBColorSpace;
          mat.roughnessMap.needsUpdate = true;
          hasTexture = true;
        }

        // Configure metalness map (Linear color space - non-color data)
        if (mat.metalnessMap) {
          mat.metalnessMap.colorSpace = THREE.LinearSRGBColorSpace;
          mat.metalnessMap.needsUpdate = true;
          hasTexture = true;
        }

        // Configure AO map (Linear color space - non-color data)
        if (mat.aoMap) {
          mat.aoMap.colorSpace = THREE.LinearSRGBColorSpace;
          mat.aoMap.needsUpdate = true;
          hasTexture = true;
        }

        // Configure light map (sRGB color space)
        if (mat.lightMap) {
          mat.lightMap.colorSpace = THREE.SRGBColorSpace;
          mat.lightMap.needsUpdate = true;
          hasTexture = true;
        }

        // Configure alpha map (Linear color space - non-color data)
        if (mat.alphaMap) {
          mat.alphaMap.colorSpace = THREE.LinearSRGBColorSpace;
          mat.alphaMap.needsUpdate = true;
        }

        // Configure displacement map (Linear color space - non-color data)
        if (mat.displacementMap) {
          mat.displacementMap.colorSpace = THREE.LinearSRGBColorSpace;
          mat.displacementMap.needsUpdate = true;
        }

        // Configure bump map (Linear color space - non-color data)
        if (mat.bumpMap) {
          mat.bumpMap.colorSpace = THREE.LinearSRGBColorSpace;
          mat.bumpMap.needsUpdate = true;
        }

        // Environment map - just mark for update
        if (mat.envMap) {
          mat.envMap.needsUpdate = true;
        }

        if (hasTexture) {
          texturedMeshCount++;
        } else {
          // No textures - check if material is pure white (likely missing textures)
          // Log material properties for debugging
          console.log(`[PlacedModel] Material without textures:`, {
            color: mat.color ? `rgb(${mat.color.r.toFixed(2)}, ${mat.color.g.toFixed(2)}, ${mat.color.b.toFixed(2)})` : 'none',
            metalness: mat.metalness,
            roughness: mat.roughness,
          });

          const isWhite = mat.color &&
            mat.color.r > 0.95 && mat.color.g > 0.95 && mat.color.b > 0.95;

          // Apply fallback tint to pure white materials without textures
          if (isWhite) {
            mat.color.setHex(0xccbbff); // Light purple tint
            mat.metalness = 0.1;
            mat.roughness = 0.7;
          }
        }

        // Force material update
        mat.needsUpdate = true;
      } else if (clonedMat instanceof THREE.MeshBasicMaterial) {
        // Handle basic materials - set colorSpace without cloning texture
        if (clonedMat.map) {
          clonedMat.map.colorSpace = THREE.SRGBColorSpace;
          clonedMat.map.needsUpdate = true;
          texturedMeshCount++;
        }
        clonedMat.needsUpdate = true;
      }

      return clonedMat;
    };

    // Traverse and process all meshes
    clone.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        meshCount++;

        if (Array.isArray(child.material)) {
          // Handle multi-material meshes
          child.material = child.material.map(processMaterial);
        } else if (child.material) {
          // Handle single material meshes
          child.material = processMaterial(child.material);
        }

        // Ensure geometry is also cloned to avoid sharing
        if (child.geometry) {
          child.geometry = child.geometry.clone();
        }
      }
    });

    console.log(`[PlacedModel ${model.id.slice(-6)}] Cloned: ${meshCount} meshes, ${texturedMeshCount} with textures`);
    return clone;
  }, [scene, model.id]);

  // Calculate bounding box for selection indicator
  const boundingBox = useMemo(() => {
    const box = new THREE.Box3().setFromObject(clonedScene);
    const size = new THREE.Vector3();
    box.getSize(size);
    // Ensure minimum size
    return new THREE.Vector3(
      Math.max(size.x, 0.3),
      Math.max(size.y, 0.3),
      Math.max(size.z, 0.3)
    );
  }, [clonedScene]);

  // Handle pointer down - start grab or resize
  const handlePointerDown = useCallback((e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    // Prevent orbit controls from taking over
    e.nativeEvent.stopImmediatePropagation();

    if (model.locked) return;

    // Prevent other models from being manipulated
    if (activeModelId !== null && activeModelId !== model.id) return;

    // Select the model first
    onSelect();

    // Check for resize handle hit (shift key or specific handles)
    if (e.nativeEvent.shiftKey && selected) {
      setResizing(true);
      initialScaleRef.current = model.scale.x;
      initialPointerYRef.current = e.nativeEvent.clientY;
      return;
    }

    // Start grabbing for drag (requires being selected first)
    if (selected && groupRef.current) {
      const worldPos = new THREE.Vector3();
      groupRef.current.getWorldPosition(worldPos);

      grabOffsetRef.current = e.point.clone().sub(worldPos);
      grabDistanceRef.current = camera.position.distanceTo(worldPos);

      setGrabbed(true);

      // Disable orbit controls while dragging
      const controls = (gl.domElement as any).__orbitControls;
      if (controls) controls.enabled = false;
    }
  }, [model.locked, model.scale.x, model.id, selected, onSelect, camera, gl]);

  // Handle pointer up - end grab or resize
  const handlePointerUp = useCallback((e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();

    if (grabbedRef.current && groupRef.current && activeModelId === model.id) {
      const pos = groupRef.current.position;
      updateModel(model.id, {
        position: { x: pos.x, y: pos.y, z: pos.z },
      });
    }

    setGrabbed(false);
    setResizing(false);
    grabOffsetRef.current = null;

    // Re-enable orbit controls
    const controls = (gl.domElement as any).__orbitControls;
    if (controls) controls.enabled = true;
  }, [model.id, updateModel, gl]);

  // Handle pointer move for resize
  const handlePointerMove = useCallback((e: ThreeEvent<PointerEvent>) => {
    if (resizingRef.current && activeModelId === model.id) {
      e.stopPropagation();
      const deltaY = initialPointerYRef.current - e.nativeEvent.clientY;
      const scaleFactor = 1 + deltaY * 0.01; // More sensitive for mobile
      const newScale = Math.max(0.1, Math.min(10, initialScaleRef.current * scaleFactor));

      updateModel(model.id, {
        scale: { x: newScale, y: newScale, z: newScale },
      });
    }
  }, [model.id, updateModel]);

  // Update position during grab in useFrame - ONLY for THIS model
  useFrame(() => {
    // Critical: only update if THIS model is the active one being grabbed
    if (!grabbedRef.current || !groupRef.current || !grabOffsetRef.current) return;
    if (activeModelId !== model.id) return; // Don't move if another model is active
    if (xrSession) return;

    raycaster.setFromCamera(pointer, camera);

    const direction = raycaster.ray.direction.clone();
    const newPosition = camera.position.clone()
      .add(direction.multiplyScalar(grabDistanceRef.current))
      .sub(grabOffsetRef.current);

    groupRef.current.position.copy(newPosition);
  });

  if (!model.visible) return null;

  // Calculate handle size based on bounding box (larger for mobile)
  const handleSize = Math.max(0.08, boundingBox.y * 0.1);

  return (
    <group
      ref={groupRef}
      position={[model.position.x, model.position.y, model.position.z]}
      rotation={[model.rotation.x, model.rotation.y, model.rotation.z]}
      scale={[model.scale.x, model.scale.y, model.scale.z]}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        if (!model.locked && activeModelId === null) onSelect();
      }}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerMove={handlePointerMove}
      onPointerMissed={() => {
        // Release if pointer leaves the model while dragging
        if (activeModelId === model.id) {
          setGrabbed(false);
          setResizing(false);
          const controls = (gl.domElement as any).__orbitControls;
          if (controls) controls.enabled = true;
        }
      }}
    >
      <primitive object={clonedScene} />

      {/* Selection indicator - sized to model bounds */}
      {selected && (
        <mesh>
          <boxGeometry args={[
            boundingBox.x * 1.1,
            boundingBox.y * 1.1,
            boundingBox.z * 1.1,
          ]} />
          <meshBasicMaterial color="#8b5cf6" wireframe transparent opacity={0.5} />
        </mesh>
      )}

      {/* Resize handles when selected - LARGER for mobile */}
      {selected && !model.locked && (
        <>
          {/* Top resize handle - bigger for touch */}
          <mesh
            position={[0, boundingBox.y * 0.6, 0]}
            onPointerDown={(e: ThreeEvent<PointerEvent>) => {
              e.stopPropagation();
              e.nativeEvent.stopImmediatePropagation();
              if (activeModelId !== null && activeModelId !== model.id) return;
              setResizing(true);
              initialScaleRef.current = model.scale.x;
              initialPointerYRef.current = e.nativeEvent.clientY;
              const controls = (gl.domElement as any).__orbitControls;
              if (controls) controls.enabled = false;
            }}
          >
            <sphereGeometry args={[handleSize, 12, 12]} />
            <meshBasicMaterial color="#22c55e" />
          </mesh>

          {/* Scale indicator text */}
          <Text
            position={[0, boundingBox.y * 0.6 + handleSize + 0.05, 0]}
            fontSize={0.06}
            color="#22c55e"
            anchorX="center"
          >
            {model.scale.x.toFixed(2)}x
          </Text>

          {/* Side handle for easier mobile access */}
          <mesh
            position={[boundingBox.x * 0.6, boundingBox.y * 0.3, 0]}
            onPointerDown={(e: ThreeEvent<PointerEvent>) => {
              e.stopPropagation();
              e.nativeEvent.stopImmediatePropagation();
              if (activeModelId !== null && activeModelId !== model.id) return;
              setResizing(true);
              initialScaleRef.current = model.scale.x;
              initialPointerYRef.current = e.nativeEvent.clientY;
              const controls = (gl.domElement as any).__orbitControls;
              if (controls) controls.enabled = false;
            }}
          >
            <sphereGeometry args={[handleSize * 0.8, 12, 12]} />
            <meshBasicMaterial color="#22c55e" transparent opacity={0.7} />
          </mesh>
        </>
      )}

      {/* Grab indicator when grabbed */}
      {grabbed && (
        <mesh position={[0, -boundingBox.y * 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[boundingBox.x * 0.3, boundingBox.x * 0.4, 16]} />
          <meshBasicMaterial color="#8b5cf6" transparent opacity={0.7} />
        </mesh>
      )}

      {/* Lock indicator */}
      {model.locked && (
        <mesh position={[0, boundingBox.y * 0.6, 0]}>
          <sphereGeometry args={[handleSize, 8, 8]} />
          <meshBasicMaterial color="#ef4444" />
        </mesh>
      )}
    </group>
  );
}

// ============================================================================
// Placement Preview (ghost of model being placed)
// ============================================================================

interface PlacementPreviewProps {
  feedback: ReturnType<typeof useSpatialFeedback>;
}

function PlacementPreview({ feedback }: PlacementPreviewProps) {
  const isPlacing = useIsPlacing();
  const placingUrl = usePlacedModelsStore((s) => s.placingModelUrl);
  const confirmPlacingStore = usePlacedModelsStore((s) => s.confirmPlacing);
  const cancelPlacingStore = usePlacedModelsStore((s) => s.cancelPlacing);

  // Wrap store actions with feedback
  const confirmPlacing = useCallback((position: { x: number; y: number; z: number }) => {
    feedback.place();
    confirmPlacingStore(position);
  }, [feedback, confirmPlacingStore]);

  const cancelPlacing = useCallback(() => {
    feedback.cancel();
    cancelPlacingStore();
  }, [feedback, cancelPlacingStore]);
  const previewRef = useRef<THREE.Group>(null);
  const currentPositionRef = useRef<THREE.Vector3>(new THREE.Vector3());

  const rightController = useXRInputSourceState('controller', 'right');
  const { camera, raycaster, pointer } = useThree();
  const xrSession = useXR((state) => state.session);

  const groundPlane = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
  const intersectionPoint = useRef(new THREE.Vector3());
  const localRaycaster = useRef(new THREE.Raycaster());

  useFrame(() => {
    if (!isPlacing || !previewRef.current) return;

    let hitPoint: THREE.Vector3 | null = null;

    if (xrSession && rightController?.object) {
      // VR mode - raycast from controller
      const position = new THREE.Vector3();
      const direction = new THREE.Vector3(0, 0, -1);
      const quaternion = new THREE.Quaternion();

      rightController.object.getWorldPosition(position);
      rightController.object.getWorldQuaternion(quaternion);
      direction.applyQuaternion(quaternion);

      localRaycaster.current.set(position, direction);

      if (localRaycaster.current.ray.intersectPlane(groundPlane.current, intersectionPoint.current)) {
        hitPoint = intersectionPoint.current;
      }
    } else {
      // Desktop mode - raycast from mouse
      raycaster.setFromCamera(pointer, camera);
      if (raycaster.ray.intersectPlane(groundPlane.current, intersectionPoint.current)) {
        hitPoint = intersectionPoint.current;
      }
    }

    if (hitPoint) {
      previewRef.current.position.copy(hitPoint);
      previewRef.current.visible = true;
      currentPositionRef.current.copy(hitPoint);
    } else {
      previewRef.current.visible = false;
    }
  });

  // Desktop click handler - place model on click
  const handleFloorClick = useCallback((e: ThreeEvent<MouseEvent>) => {
    if (!isPlacing || xrSession) return; // Only handle desktop clicks
    e.stopPropagation();

    const pos = currentPositionRef.current;
    console.log('[PlacementPreview] Desktop click to place at:', pos.x, pos.y, pos.z);
    confirmPlacing({ x: pos.x, y: pos.y, z: pos.z });
  }, [isPlacing, xrSession, confirmPlacing]);

  // Right-click to cancel placement
  const handleContextMenu = useCallback((e: ThreeEvent<MouseEvent>) => {
    if (!isPlacing) return;
    e.stopPropagation();
    console.log('[PlacementPreview] Right-click to cancel placement');
    cancelPlacing();
  }, [isPlacing, cancelPlacing]);

  if (!isPlacing || !placingUrl) return null;

  return (
    <>
      {/* Invisible floor plane for click capture in desktop mode */}
      {!xrSession && (
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0.001, 0]}
          onClick={handleFloorClick}
          onContextMenu={handleContextMenu}
        >
          <planeGeometry args={[100, 100]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}

      <group ref={previewRef}>
        {/* Ghost preview box */}
        <mesh>
          <boxGeometry args={[0.5, 0.5, 0.5]} />
          <meshBasicMaterial color="#8b5cf6" transparent opacity={0.3} wireframe />
        </mesh>

        {/* Placement marker */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
          <ringGeometry args={[0.2, 0.3, 32]} />
          <meshBasicMaterial color="#22c55e" transparent opacity={0.5} />
        </mesh>
      </group>
    </>
  );
}

// ============================================================================
// Main ModelBrowser3D Component
// ============================================================================

export function ModelBrowser3D({
  position = [-1.5, 1.5, -1],
  visible = true,
  onClose,
}: ModelBrowser3DProps) {
  const groupRef = useRef<THREE.Group>(null);
  const { camera } = useThree();
  const xrSession = useXR((state) => state.session);

  // Spatial feedback (sound + haptics)
  const feedback = useSpatialFeedback();

  // Initialize audio on first render
  useEffect(() => {
    feedback.init();
  }, [feedback]);

  // State
  const [category, setCategory] = useState('all');
  const [models, setModels] = useState<Model3DEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingModelId, setLoadingModelId] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const modelsPerPage = 9;

  // Store
  const placedModels = usePlacedModels();
  const isPlacing = useIsPlacing();
  const selectedModelId = usePlacedModelsStore((s) => s.selectedModelId);
  const startPlacing = usePlacedModelsStore((s) => s.startPlacing);
  const confirmPlacing = usePlacedModelsStore((s) => s.confirmPlacing);
  const cancelPlacing = usePlacedModelsStore((s) => s.cancelPlacing);
  const selectModel = usePlacedModelsStore((s) => s.selectModel);
  const removeModel = usePlacedModelsStore((s) => s.removeModel);

  // VR controller
  const rightController = useXRInputSourceState('controller', 'right');

  // Load models on category change
  useEffect(() => {
    async function loadModels() {
      setLoading(true);
      try {
        const result = await searchModelsCached({
          categories: category === 'all' ? [] : [category],
          limit: 50,
        });

        const converted: Model3DEntry[] = result.models.map((m: PolyHavenModel) => ({
          id: m.id,
          name: m.name,
          thumbnailUrl: m.thumbnailUrl,
          previewUrl: m.previewUrl,
          modelUrl: '', // Fetched on demand
          format: 'glb' as const,
          source: 'polyhaven' as const,
          category: m.categories[0] || 'props',
          author: m.authors.join(', '),
          license: 'CC0',
        }));

        setModels(converted);
        setPage(0);
      } catch (err) {
        console.error('Failed to load models:', err);
      } finally {
        setLoading(false);
      }
    }

    loadModels();
  }, [category]);

  // Handle model selection (start placing)
  const handleSelectModel = useCallback(async (model: Model3DEntry) => {
    setLoadingModelId(model.id);

    try {
      // Get the actual model URL
      const url = await getModelDownloadUrl(model.id);
      if (url) {
        startPlacing(url, model.name);
      }
    } catch (err) {
      console.error('Failed to get model URL:', err);
    } finally {
      setLoadingModelId(null);
    }
  }, [startPlacing]);

  // Handle placement confirmation (VR controller)
  useXREvent('selectstart', (event) => {
    if (event.data.handedness !== 'right') return;

    if (isPlacing && rightController?.object) {
      const position = new THREE.Vector3();
      const direction = new THREE.Vector3(0, 0, -1);
      const quaternion = new THREE.Quaternion();

      rightController.object.getWorldPosition(position);
      rightController.object.getWorldQuaternion(quaternion);
      direction.applyQuaternion(quaternion);

      const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
      const intersectionPoint = new THREE.Vector3();
      const raycaster = new THREE.Raycaster(position, direction);

      if (raycaster.ray.intersectPlane(groundPlane, intersectionPoint)) {
        // Play place feedback before confirming
        feedback.place();
        confirmPlacing({
          x: intersectionPoint.x,
          y: intersectionPoint.y,
          z: intersectionPoint.z,
        });
      }
    }
  });

  // Handle placement cancellation (VR controller squeeze)
  useXREvent('squeeze', (event) => {
    if (event.data.handedness === 'right' && isPlacing) {
      feedback.cancel();
      cancelPlacing();
    }
  });

  // Billboard effect - face camera
  useFrame(() => {
    if (!groupRef.current || !visible) return;

    const toCamera = camera.position.clone().sub(groupRef.current.position).normalize();
    const angle = Math.atan2(toCamera.x, toCamera.z);
    groupRef.current.rotation.y = angle;
  });

  // Paginate models
  const displayedModels = useMemo(() => {
    const start = page * modelsPerPage;
    return models.slice(start, start + modelsPerPage);
  }, [models, page]);

  const totalPages = Math.ceil(models.length / modelsPerPage);

  if (!visible) return null;

  const panelWidth = 0.5;
  const panelHeight = 0.55;

  return (
    <>
      {/* Main Panel */}
      <group ref={groupRef} position={position}>
        {/* Panel background */}
        <RoundedBox
          args={[panelWidth, panelHeight, 0.02]}
          radius={0.02}
          smoothness={4}
          position={[0, 0, -0.01]}
        >
          <meshStandardMaterial color="#14142a" transparent opacity={0.95} />
        </RoundedBox>

        {/* Glow border */}
        <RoundedBox
          args={[panelWidth + 0.01, panelHeight + 0.01, 0.01]}
          radius={0.025}
          smoothness={4}
          position={[0, 0, -0.015]}
        >
          <meshBasicMaterial color="#8b5cf6" transparent opacity={0.25} />
        </RoundedBox>

        {/* Header */}
        <Text
          position={[-panelWidth / 2 + 0.03, panelHeight / 2 - 0.03, 0.01]}
          fontSize={0.025}
          color="#8b5cf6"
          anchorX="left"
          anchorY="middle"
          fontWeight="bold"
        >
          3D Models
        </Text>

        {/* Close button */}
        {onClose && (
          <RoundedBox
            args={[0.035, 0.035, 0.008]}
            radius={0.008}
            smoothness={4}
            position={[panelWidth / 2 - 0.03, panelHeight / 2 - 0.03, 0.01]}
            onClick={(e: ThreeEvent<MouseEvent>) => {
              e.stopPropagation();
              feedback.select();
              onClose();
            }}
            onPointerEnter={() => feedback.hover()}
          >
            <meshStandardMaterial color="#374151" />
          </RoundedBox>
        )}

        {/* Category tabs */}
        {MODEL_CATEGORIES.slice(0, 5).map((cat, i) => (
          <CategoryTab3D
            key={cat.id}
            category={cat}
            position={[-panelWidth / 2 + 0.06 + i * 0.09, panelHeight / 2 - 0.075, 0.01]}
            active={category === cat.id}
            onSelect={() => setCategory(cat.id)}
            feedback={feedback}
          />
        ))}

        {/* Divider */}
        <mesh position={[0, panelHeight / 2 - 0.10, 0.01]}>
          <planeGeometry args={[panelWidth - 0.04, 0.002]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.1} />
        </mesh>

        {/* Model Grid */}
        {loading ? (
          <Text
            position={[0, 0, 0.01]}
            fontSize={0.02}
            color="#9ca3af"
            anchorX="center"
            anchorY="middle"
          >
            Loading models...
          </Text>
        ) : (
          displayedModels.map((model, i) => {
            const row = Math.floor(i / 3);
            const col = i % 3;
            const x = -0.14 + col * 0.14;
            const y = panelHeight / 2 - 0.19 - row * 0.14;

            return (
              <ModelCard3D
                key={model.id}
                model={model}
                position={[x, y, 0.01]}
                onSelect={() => handleSelectModel(model)}
                isLoading={loadingModelId === model.id}
                feedback={feedback}
              />
            );
          })
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <group position={[0, -panelHeight / 2 + 0.04, 0.01]}>
            {/* Prev button */}
            <RoundedBox
              args={[0.05, 0.025, 0.006]}
              radius={0.006}
              smoothness={4}
              position={[-0.08, 0, 0]}
              onClick={(e: ThreeEvent<MouseEvent>) => {
                e.stopPropagation();
                if (page > 0) {
                  feedback.select();
                  setPage(page - 1);
                }
              }}
              onPointerEnter={() => page > 0 && feedback.hover()}
            >
              <meshStandardMaterial color={page > 0 ? '#8b5cf6' : '#374151'} />
            </RoundedBox>
            <Text position={[-0.08, 0, 0.005]} fontSize={0.012} color="#ffffff" anchorX="center">
              {'<'}
            </Text>

            {/* Page indicator */}
            <Text position={[0, 0, 0]} fontSize={0.012} color="#9ca3af" anchorX="center">
              {page + 1} / {totalPages}
            </Text>

            {/* Next button */}
            <RoundedBox
              args={[0.05, 0.025, 0.006]}
              radius={0.006}
              smoothness={4}
              position={[0.08, 0, 0]}
              onClick={(e: ThreeEvent<MouseEvent>) => {
                e.stopPropagation();
                if (page < totalPages - 1) {
                  feedback.select();
                  setPage(page + 1);
                }
              }}
              onPointerEnter={() => page < totalPages - 1 && feedback.hover()}
            >
              <meshStandardMaterial color={page < totalPages - 1 ? '#8b5cf6' : '#374151'} />
            </RoundedBox>
            <Text position={[0.08, 0, 0.005]} fontSize={0.012} color="#ffffff" anchorX="center">
              {'>'}
            </Text>
          </group>
        )}

        {/* Placing indicator */}
        {isPlacing && (
          <Text
            position={[0, -panelHeight / 2 + 0.015, 0.01]}
            fontSize={0.012}
            color="#22c55e"
            anchorX="center"
          >
            {xrSession ? 'Point and trigger to place | Squeeze to cancel' : 'Click to place | Right-click to cancel'}
          </Text>
        )}
      </group>

      {/* Placement Preview */}
      <PlacementPreview feedback={feedback} />

      {/* Placed Models */}
      {placedModels.map((model) => (
        <Suspense key={model.id} fallback={null}>
          <PlacedModelRenderer
            model={model}
            selected={selectedModelId === model.id}
            onSelect={() => selectModel(model.id)}
          />
        </Suspense>
      ))}
    </>
  );
}

export default ModelBrowser3D;
