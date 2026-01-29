/**
 * Book3D - Data-driven 3D book loader
 *
 * Loads the parametric book GLB and binds it to JSON data.
 * This is the pipeline validation module - proves that:
 * 1. GLB loads correctly
 * 2. Materials can be accessed and modified
 * 3. Cover texture can be applied from URL
 * 4. Colors can be changed programmatically
 * 5. Thickness scales based on page count
 *
 * NO shelves, NO rooms, NO API integration yet.
 * Just one book, driven by data.
 */

import React, {
  useRef,
  useEffect,
  useMemo,
  forwardRef,
  useImperativeHandle,
} from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import {
  extractDominantColor,
  createSpineTexture,
  createBackCoverTexture,
  lightenColor,
  type SpineTextOptions,
  type BackCoverOptions,
} from './bookUtils';

// ============================================================================
// Types
// ============================================================================

export interface BookData {
  /** Cover image URL */
  coverUrl?: string;
  /** Spine color (hex string) - auto-extracted from cover if not provided */
  spineColor?: string;
  /** Back cover color (hex string) - auto-extracted from cover if not provided */
  backColor?: string;
  /** Number of pages - drives thickness */
  pageCount?: number;
  /** Book title */
  title?: string;
  /** Book author */
  author?: string;
  /** Book summary/description */
  summary?: string;
  /** Star rating (0-5) */
  rating?: number;
  /** Genre/category */
  genre?: string;
  /** ISBN number */
  isbn?: string;
  /** Auto-extract colors from cover image */
  autoExtractColors?: boolean;
}

export interface Book3DRef {
  /** Update cover texture from URL */
  updateCover: (url: string, autoExtractColor?: boolean) => void;
  /** Update spine and back colors */
  updateColors: (spineColor: string, backColor: string) => void;
  /** Update spine text (title and author) */
  updateSpineText: (title: string, author?: string) => void;
  /** Update back cover metadata */
  updateBackCover: (options: BackCoverOptions) => void;
  /** Update page count (affects thickness) */
  updatePageCount: (count: number) => void;
  /** Update all book data at once */
  updateBookData: (data: BookData) => void;
  /** Get the Three.js group for direct manipulation */
  getGroup: () => THREE.Group | null;
}

export interface Book3DProps {
  /** Book data object */
  data: BookData;
  /** Position in 3D space */
  position?: [number, number, number];
  /** Rotation (euler angles) */
  rotation?: [number, number, number];
  /** Base scale multiplier */
  scale?: number;
  /** Cast shadows */
  castShadow?: boolean;
  /** Receive shadows */
  receiveShadow?: boolean;
}

// ============================================================================
// Constants
// ============================================================================

const MODEL_URL = '/models/book.glb';

// Material names from the Blender asset
const MATERIAL_NAMES = {
  COVER_FRONT: 'MAT_Cover_Front',
  COVER_BACK: 'MAT_Cover_Back',
  SPINE: 'MAT_Spine',
  PAGES: 'MAT_Pages',
} as const;

// Mesh names from the Blender asset
const MESH_NAMES = {
  COVER_FRONT: 'Book_Cover_Front',
  COVER_BACK: 'Book_Cover_Back',
  SPINE: 'Book_Spine',
  PAGES: 'Book_Pages',
} as const;

// Base thickness at 300 pages (the Blender default)
const BASE_PAGE_COUNT = 300;
const BASE_THICKNESS = 0.03; // meters

// Thickness range
const MIN_THICKNESS = 0.01; // ~50 pages
const MAX_THICKNESS = 0.08; // ~800 pages

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Maps page count to book thickness
 * Linear mapping with clamped bounds
 */
function mapPagesToThickness(pageCount: number): number {
  // Linear formula: thickness = base + (pages - base_pages) * factor
  const pagesPerMeter = 10000; // Roughly 10000 pages per meter of thickness
  const thickness = BASE_THICKNESS + (pageCount - BASE_PAGE_COUNT) / pagesPerMeter;
  return Math.max(MIN_THICKNESS, Math.min(MAX_THICKNESS, thickness));
}

/**
 * Calculates scale factor for Z axis based on page count
 */
function calculateThicknessScale(pageCount: number): number {
  const targetThickness = mapPagesToThickness(pageCount);
  return targetThickness / BASE_THICKNESS;
}

// ============================================================================
// Texture Loader Cache
// ============================================================================

const textureLoader = new THREE.TextureLoader();
const textureCache = new Map<string, THREE.Texture>();

/**
 * Load a texture from URL with caching and timeout.
 * Prevents duplicate loads of the same texture and prevents hanging on unreachable URLs.
 * @param url - Texture URL to load
 * @param timeoutMs - Timeout in milliseconds (default: 10000ms = 10s)
 */
function loadTexture(url: string, timeoutMs = 10000): Promise<THREE.Texture> {
  // Check cache first
  const cached = textureCache.get(url);
  if (cached) {
    return Promise.resolve(cached);
  }

  const loadPromise = new Promise<THREE.Texture>((resolve, reject) => {
    textureLoader.load(
      url,
      (texture) => {
        // Configure texture for book cover
        texture.flipY = true;
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = true;

        // Cache it
        textureCache.set(url, texture);
        resolve(texture);
      },
      undefined,
      (error) => {
        console.error('[Book3D] Failed to load texture:', url, error);
        reject(error);
      }
    );
  });

  // Create timeout promise
  const timeoutPromise = new Promise<THREE.Texture>((_, reject) => {
    setTimeout(() => {
      reject(new Error(`[Book3D] Texture load timeout after ${timeoutMs}ms: ${url}`));
    }, timeoutMs);
  });

  // Race between load and timeout
  return Promise.race([loadPromise, timeoutPromise]);
}

// ============================================================================
// Component
// ============================================================================

export const Book3D = forwardRef<Book3DRef, Book3DProps>(function Book3D(
  {
    data,
    position = [0, 0, 0],
    rotation = [0, 0, 0],
    scale = 1,
    castShadow = true,
    receiveShadow = true,
  },
  ref
) {
  const groupRef = useRef<THREE.Group>(null);
  const materialsRef = useRef<Map<string, THREE.MeshStandardMaterial>>(new Map());

  // Load the GLB model
  const { scene } = useGLTF(MODEL_URL);

  // Clone the scene so we can modify materials without affecting other instances
  const clonedScene = useMemo(() => {
    const clone = scene.clone(true);

    // Clone materials and store references
    clone.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        // Clone the material
        if (child.material instanceof THREE.MeshStandardMaterial) {
          const clonedMaterial = child.material.clone();
          child.material = clonedMaterial;

          // Store reference by material name
          materialsRef.current.set(clonedMaterial.name, clonedMaterial);
        }

        // Apply shadow settings
        child.castShadow = castShadow;
        child.receiveShadow = receiveShadow;
      }
    });

    return clone;
  }, [scene, castShadow, receiveShadow]);

  // ============================================================================
  // Material Access Helpers
  // ============================================================================

  const getMaterial = (name: string): THREE.MeshStandardMaterial | null => {
    return materialsRef.current.get(name) || null;
  };

  // ============================================================================
  // Update Functions
  // ============================================================================

  const updateCover = async (url: string, autoExtractColor = false) => {
    const mat = getMaterial(MATERIAL_NAMES.COVER_FRONT);
    if (!mat) {
      console.warn('[Book3D] Cover front material not found');
      return;
    }

    try {
      const texture = await loadTexture(url);
      mat.map = texture;
      mat.needsUpdate = true;
      console.log('[Book3D] Cover texture applied:', url);

      // Auto-extract colors if requested
      if (autoExtractColor) {
        const dominantColor = await extractDominantColor(url);
        const backColor = lightenColor(dominantColor, 0.1);
        updateColors(dominantColor, backColor);
        console.log('[Book3D] Auto-extracted colors:', dominantColor, backColor);
      }
    } catch (error) {
      console.error('[Book3D] Failed to apply cover texture:', error);
    }
  };

  const updateColors = (spineColor: string, backColor: string) => {
    const spineMat = getMaterial(MATERIAL_NAMES.SPINE);
    const backMat = getMaterial(MATERIAL_NAMES.COVER_BACK);

    if (spineMat) {
      spineMat.color.set(spineColor);
      spineMat.needsUpdate = true;
    }

    if (backMat) {
      backMat.color.set(backColor);
      backMat.needsUpdate = true;
    }

    console.log('[Book3D] Colors updated - spine:', spineColor, 'back:', backColor);
  };

  const updatePageCount = (count: number) => {
    if (!groupRef.current) return;

    const thicknessScale = calculateThicknessScale(count);

    // Scale only the Z axis (thickness)
    // The book sits flat, so Z is the vertical axis in world space
    groupRef.current.scale.z = thicknessScale * scale;

    console.log('[Book3D] Page count updated:', count, '-> thickness scale:', thicknessScale.toFixed(3));
  };

  const updateSpineText = (title: string, author?: string) => {
    const spineMat = getMaterial(MATERIAL_NAMES.SPINE);
    if (!spineMat) {
      console.warn('[Book3D] Spine material not found');
      return;
    }

    // Create spine texture with text
    const texture = createSpineTexture({
      title,
      author,
      color: '#ffffff',
      fontSize: 48,
    });

    spineMat.map = texture;
    spineMat.needsUpdate = true;

    console.log('[Book3D] Spine text updated:', title, author || '');
  };

  const updateBackCover = (options: BackCoverOptions) => {
    const backMat = getMaterial(MATERIAL_NAMES.COVER_BACK);
    if (!backMat) {
      console.warn('[Book3D] Back cover material not found');
      return;
    }

    // Create back cover texture with metadata
    const texture = createBackCoverTexture(options);

    backMat.map = texture;
    backMat.needsUpdate = true;

    console.log('[Book3D] Back cover updated with metadata');
  };

  const updateBookData = async (newData: BookData) => {
    // Update cover if provided
    if (newData.coverUrl) {
      await updateCover(newData.coverUrl, newData.autoExtractColors);
    }

    // Update colors if provided (and not auto-extracting)
    if (!newData.autoExtractColors && (newData.spineColor || newData.backColor)) {
      updateColors(
        newData.spineColor || '#3b2f2f',
        newData.backColor || '#2a1f1f'
      );
    }

    // Update spine text if title provided
    if (newData.title) {
      updateSpineText(newData.title, newData.author);
    }

    // Update back cover if metadata provided
    if (newData.summary || newData.rating || newData.genre || newData.isbn) {
      updateBackCover({
        title: newData.title,
        author: newData.author,
        summary: newData.summary,
        rating: newData.rating,
        genre: newData.genre,
        isbn: newData.isbn,
        backgroundColor: newData.backColor || '#2a1f1f',
        textColor: '#e0e0e0',
      });
    }

    // Update page count if provided
    if (newData.pageCount) {
      updatePageCount(newData.pageCount);
    }

    console.log('[Book3D] Book data updated:', newData.title || 'Untitled');
  };

  // ============================================================================
  // Expose Ref API
  // ============================================================================

  useImperativeHandle(ref, () => ({
    updateCover,
    updateColors,
    updateSpineText,
    updateBackCover,
    updatePageCount,
    updateBookData,
    getGroup: () => groupRef.current,
  }));

  // ============================================================================
  // Apply Initial Data
  // ============================================================================

  useEffect(() => {
    // Apply all book data using the comprehensive update method
    updateBookData(data);
  }, []); // Run once on mount

  // ============================================================================
  // Render
  // ============================================================================

  return (
    <group
      ref={groupRef}
      position={position}
      rotation={rotation}
      scale={[scale, scale, scale]}
    >
      <primitive object={clonedScene} />
    </group>
  );
});

// Preload the model
useGLTF.preload(MODEL_URL);

// ============================================================================
// Export Helper Hook
// ============================================================================

/**
 * Hook for programmatic book control
 */
export function useBook3D() {
  const ref = useRef<Book3DRef>(null);

  return {
    ref,
    updateCover: (url: string, autoExtract?: boolean) => ref.current?.updateCover(url, autoExtract),
    updateColors: (spine: string, back: string) => ref.current?.updateColors(spine, back),
    updateSpineText: (title: string, author?: string) => ref.current?.updateSpineText(title, author),
    updateBackCover: (options: BackCoverOptions) => ref.current?.updateBackCover(options),
    updatePageCount: (count: number) => ref.current?.updatePageCount(count),
    updateBookData: (data: BookData) => ref.current?.updateBookData(data),
    getGroup: () => ref.current?.getGroup() || null,
  };
}

export default Book3D;
