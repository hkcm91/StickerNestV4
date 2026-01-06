/**
 * StickerNest - Texture Optimization Utilities
 *
 * Optimizes texture loading for VR/AR:
 * - KTX2/Basis Universal compression
 * - Resolution limits based on device
 * - Mipmap generation
 * - Memory tracking
 */

import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import React, { useState, useEffect } from 'react';

// ============================================================================
// Device Detection
// ============================================================================

export type DeviceTier = 'low' | 'medium' | 'high';

let cachedDeviceTier: DeviceTier | null = null;

export function detectDeviceTier(): DeviceTier {
  if (cachedDeviceTier) return cachedDeviceTier;

  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');

  if (!gl) {
    cachedDeviceTier = 'low';
    return cachedDeviceTier;
  }

  const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
  const renderer = debugInfo
    ? (gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) as string).toLowerCase()
    : '';

  // Check for known high-end GPUs
  if (
    renderer.includes('rtx') ||
    renderer.includes('rx 6') ||
    renderer.includes('rx 7') ||
    renderer.includes('apple m')
  ) {
    cachedDeviceTier = 'high';
    return cachedDeviceTier;
  }

  // Check for known low-end indicators
  if (
    renderer.includes('intel hd') ||
    renderer.includes('adreno 5') ||
    renderer.includes('mali-g5') ||
    /mobile|android|iphone/i.test(navigator.userAgent)
  ) {
    cachedDeviceTier = 'low';
    return cachedDeviceTier;
  }

  cachedDeviceTier = 'medium';
  return cachedDeviceTier;
}

// ============================================================================
// Texture Size Limits
// ============================================================================

export const TEXTURE_LIMITS: Record<
  DeviceTier,
  {
    maxSize: number;
    maxTotalMemoryMB: number;
    preferredFormat: string;
  }
> = {
  low: {
    maxSize: 512,
    maxTotalMemoryMB: 256,
    preferredFormat: 'astc', // Mobile GPUs
  },
  medium: {
    maxSize: 1024,
    maxTotalMemoryMB: 512,
    preferredFormat: 'bc7', // Desktop GPUs
  },
  high: {
    maxSize: 2048,
    maxTotalMemoryMB: 1024,
    preferredFormat: 'bc7',
  },
};

export function getTextureLimits() {
  return TEXTURE_LIMITS[detectDeviceTier()];
}

// ============================================================================
// Optimized Texture Loader
// ============================================================================

export interface OptimizedTextureOptions {
  maxSize?: number;
  generateMipmaps?: boolean;
  anisotropy?: number;
  colorSpace?: THREE.ColorSpace;
}

export async function loadOptimizedTexture(
  url: string,
  gl: THREE.WebGLRenderer,
  options: OptimizedTextureOptions = {}
): Promise<THREE.Texture> {
  const tier = detectDeviceTier();
  const limits = TEXTURE_LIMITS[tier];

  const {
    maxSize = limits.maxSize,
    generateMipmaps = true,
    anisotropy = Math.min(4, gl.capabilities.getMaxAnisotropy()),
    colorSpace = THREE.SRGBColorSpace,
  } = options;

  // Standard loader with optimization
  const loader = new THREE.TextureLoader();
  return new Promise((resolve, reject) => {
    loader.load(
      url,
      (texture) => {
        // Resize if needed
        if (texture.image.width > maxSize || texture.image.height > maxSize) {
          texture.image = resizeImage(texture.image, maxSize);
        }

        texture.generateMipmaps = generateMipmaps;
        texture.minFilter = generateMipmaps
          ? THREE.LinearMipmapLinearFilter
          : THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.anisotropy = anisotropy;
        texture.colorSpace = colorSpace;
        texture.needsUpdate = true;

        resolve(texture);
      },
      undefined,
      reject
    );
  });
}

function resizeImage(
  image: HTMLImageElement | ImageBitmap,
  maxSize: number
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;

  const scale = Math.min(maxSize / image.width, maxSize / image.height, 1);
  canvas.width = Math.floor(image.width * scale);
  canvas.height = Math.floor(image.height * scale);

  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
}

// ============================================================================
// Texture Memory Tracking
// ============================================================================

interface TextureMemoryStats {
  totalBytes: number;
  textureCount: number;
  largestTexture: { name: string; bytes: number };
}

export function calculateTextureMemory(scene: THREE.Scene): TextureMemoryStats {
  const textures = new Set<THREE.Texture>();
  let largest = { name: '', bytes: 0 };

  scene.traverse((object) => {
    if (object instanceof THREE.Mesh && object.material) {
      const materials = Array.isArray(object.material) ? object.material : [object.material];

      materials.forEach((mat) => {
        const textureProps = [
          'map',
          'normalMap',
          'roughnessMap',
          'metalnessMap',
          'aoMap',
          'emissiveMap',
        ];

        textureProps.forEach((prop) => {
          const texture = (mat as Record<string, unknown>)[prop] as THREE.Texture | undefined;
          if (texture && texture.image) {
            textures.add(texture);
          }
        });
      });
    }
  });

  let totalBytes = 0;
  textures.forEach((texture) => {
    const img = texture.image;
    if (img) {
      // Estimate: 4 bytes per pixel (RGBA), *1.33 for mipmaps
      const bytes = img.width * img.height * 4 * 1.33;
      totalBytes += bytes;

      if (bytes > largest.bytes) {
        largest = {
          name: texture.name || 'unnamed',
          bytes,
        };
      }
    }
  });

  return {
    totalBytes,
    textureCount: textures.size,
    largestTexture: largest,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
  }
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  if (bytes >= 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${bytes} B`;
}

// ============================================================================
// Hook: Use Optimized Texture
// ============================================================================

export function useOptimizedTexture(
  url: string | null,
  options?: OptimizedTextureOptions
): THREE.Texture | null {
  const { gl } = useThree();
  const [texture, setTexture] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    if (!url) {
      setTexture(null);
      return;
    }

    let cancelled = false;
    let loadedTexture: THREE.Texture | null = null;

    loadOptimizedTexture(url, gl, options)
      .then((tex) => {
        if (!cancelled) {
          loadedTexture = tex;
          setTexture(tex);
        } else {
          tex.dispose();
        }
      })
      .catch((err) => {
        console.error('[TextureOptimization] Failed to load:', url, err);
      });

    return () => {
      cancelled = true;
      if (loadedTexture) {
        loadedTexture.dispose();
      }
    };
  }, [url, gl, options]);

  return texture;
}

// ============================================================================
// Texture Pool (reuse textures)
// ============================================================================

class TexturePool {
  private pool: Map<string, THREE.Texture> = new Map();
  private refCounts: Map<string, number> = new Map();

  async get(
    url: string,
    gl: THREE.WebGLRenderer,
    options?: OptimizedTextureOptions
  ): Promise<THREE.Texture> {
    if (this.pool.has(url)) {
      this.refCounts.set(url, (this.refCounts.get(url) || 0) + 1);
      return this.pool.get(url)!;
    }

    const texture = await loadOptimizedTexture(url, gl, options);
    this.pool.set(url, texture);
    this.refCounts.set(url, 1);
    return texture;
  }

  release(url: string): void {
    const count = (this.refCounts.get(url) || 0) - 1;
    if (count <= 0) {
      const texture = this.pool.get(url);
      if (texture) {
        texture.dispose();
        this.pool.delete(url);
        this.refCounts.delete(url);
      }
    } else {
      this.refCounts.set(url, count);
    }
  }

  clear(): void {
    this.pool.forEach((texture) => texture.dispose());
    this.pool.clear();
    this.refCounts.clear();
  }

  getStats() {
    return {
      poolSize: this.pool.size,
      totalRefs: Array.from(this.refCounts.values()).reduce((a, b) => a + b, 0),
    };
  }
}

export const texturePool = new TexturePool();

// ============================================================================
// Preload Textures
// ============================================================================

export async function preloadTextures(
  urls: string[],
  gl: THREE.WebGLRenderer,
  options?: OptimizedTextureOptions
): Promise<void> {
  await Promise.all(urls.map((url) => texturePool.get(url, gl, options)));
}
