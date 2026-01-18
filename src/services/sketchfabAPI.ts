/**
 * StickerNest v2 - Sketchfab API Service
 *
 * Integrates with Sketchfab to provide 3D models for spatial stickers.
 * Features:
 * - Search 3D models
 * - Get featured/popular models
 * - Download GLB/GLTF files
 * - Model preview thumbnails
 *
 * ARCHITECTURE NOTES:
 * - Uses Sketchfab Data API for search and metadata
 * - Downloads require user authentication for premium models
 * - Free models can be downloaded without auth
 * - Results cached in sessionStorage
 */

import type { StickerLibraryItem } from '../types/domain';

// ============================================
// Types
// ============================================

export interface Sketchfab3DModel {
  uid: string;
  name: string;
  description: string;
  thumbnailUrl: string;
  previewUrl: string;
  viewerUrl: string;
  downloadable: boolean;
  isAnimated: boolean;
  vertexCount: number;
  faceCount: number;
  author: {
    uid: string;
    username: string;
    displayName: string;
    profileUrl: string;
    avatarUrl: string;
  };
  license: {
    slug: string;
    label: string;
    url: string;
  };
  categories: string[];
  tags: string[];
  viewCount: number;
  likeCount: number;
  publishedAt: string;
}

export interface SketchfabSearchOptions {
  query?: string;
  categories?: string[];
  downloadable?: boolean;
  animated?: boolean;
  staffpicked?: boolean;
  sort_by?: 'relevance' | 'likeCount' | 'viewCount' | 'publishedAt';
  limit?: number;
  cursor?: string;
}

export interface SketchfabSearchResult {
  items: Sketchfab3DModel[];
  total: number;
  hasMore: boolean;
  nextCursor?: string;
}

export interface SketchfabDownloadResult {
  success: boolean;
  glbUrl?: string;
  gltfUrl?: string;
  error?: string;
}

// ============================================
// Constants
// ============================================

const SKETCHFAB_API_BASE = 'https://api.sketchfab.com/v3';
const SKETCHFAB_API_KEY = import.meta.env.VITE_SKETCHFAB_API_KEY || '';

// Cache settings
const CACHE_PREFIX = 'stickernest-sketchfab-';
const CACHE_TTL = 30 * 60 * 1000; // 30 minutes

// Built-in primitive shapes
export const PRIMITIVE_3D_SHAPES = [
  { id: 'primitive-cube', name: 'Cube', type: 'BoxGeometry' },
  { id: 'primitive-sphere', name: 'Sphere', type: 'SphereGeometry' },
  { id: 'primitive-cylinder', name: 'Cylinder', type: 'CylinderGeometry' },
  { id: 'primitive-plane', name: 'Plane', type: 'PlaneGeometry' },
  { id: 'primitive-torus', name: 'Torus', type: 'TorusGeometry' },
  { id: 'primitive-cone', name: 'Cone', type: 'ConeGeometry' },
  { id: 'primitive-dodecahedron', name: 'Dodecahedron', type: 'DodecahedronGeometry' },
  { id: 'primitive-icosahedron', name: 'Icosahedron', type: 'IcosahedronGeometry' },
] as const;

export type Primitive3DType = typeof PRIMITIVE_3D_SHAPES[number]['type'];

// ============================================
// Cache Utilities
// ============================================

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

function getCached<T>(key: string): T | null {
  try {
    const cached = sessionStorage.getItem(CACHE_PREFIX + key);
    if (cached) {
      const entry: CacheEntry<T> = JSON.parse(cached);
      if (Date.now() - entry.timestamp < CACHE_TTL) {
        return entry.data;
      }
      sessionStorage.removeItem(CACHE_PREFIX + key);
    }
  } catch (e) {
    console.warn('[Sketchfab] Cache read error:', e);
  }
  return null;
}

function setCache<T>(key: string, data: T): void {
  try {
    const entry: CacheEntry<T> = { data, timestamp: Date.now() };
    sessionStorage.setItem(CACHE_PREFIX + key, JSON.stringify(entry));
  } catch (e) {
    console.warn('[Sketchfab] Cache write error:', e);
  }
}

// ============================================
// API Helpers
// ============================================

function getHeaders(): HeadersInit {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };

  if (SKETCHFAB_API_KEY) {
    headers['Authorization'] = `Token ${SKETCHFAB_API_KEY}`;
  }

  return headers;
}

function parseModel(data: any): Sketchfab3DModel {
  return {
    uid: data.uid,
    name: data.name,
    description: data.description || '',
    thumbnailUrl: data.thumbnails?.images?.[0]?.url || '',
    previewUrl: data.thumbnails?.images?.[2]?.url || data.thumbnails?.images?.[0]?.url || '',
    viewerUrl: data.viewerUrl || `https://sketchfab.com/3d-models/${data.uid}`,
    downloadable: data.isDownloadable || false,
    isAnimated: data.animationCount > 0,
    vertexCount: data.vertexCount || 0,
    faceCount: data.faceCount || 0,
    author: {
      uid: data.user?.uid || '',
      username: data.user?.username || 'Unknown',
      displayName: data.user?.displayName || data.user?.username || 'Unknown',
      profileUrl: data.user?.profileUrl || '',
      avatarUrl: data.user?.avatar?.url || '',
    },
    license: {
      slug: data.license?.slug || 'unknown',
      label: data.license?.label || 'Unknown License',
      url: data.license?.url || '',
    },
    categories: data.categories?.map((c: any) => c.name) || [],
    tags: data.tags?.map((t: any) => t.name || t) || [],
    viewCount: data.viewCount || 0,
    likeCount: data.likeCount || 0,
    publishedAt: data.publishedAt || '',
  };
}

// ============================================
// API Functions
// ============================================

export const sketchfabAPI = {
  /**
   * Search Sketchfab models
   */
  async search(options: SketchfabSearchOptions = {}): Promise<SketchfabSearchResult> {
    const {
      query = '',
      categories = [],
      downloadable = true,
      animated,
      staffpicked,
      sort_by = 'relevance',
      limit = 24,
      cursor,
    } = options;

    const cacheKey = `search-${JSON.stringify(options)}`;
    const cached = getCached<SketchfabSearchResult>(cacheKey);
    if (cached) return cached;

    try {
      const params = new URLSearchParams({
        type: 'models',
        count: limit.toString(),
        sort_by,
      });

      if (query) params.append('q', query);
      if (downloadable) params.append('downloadable', 'true');
      if (animated !== undefined) params.append('animated', animated.toString());
      if (staffpicked) params.append('staffpicked', 'true');
      if (cursor) params.append('cursor', cursor);

      categories.forEach((cat) => params.append('categories', cat));

      const response = await fetch(`${SKETCHFAB_API_BASE}/search?${params}`, {
        headers: getHeaders(),
      });

      if (!response.ok) {
        throw new Error(`Sketchfab API error: ${response.status}`);
      }

      const data = await response.json();

      const result: SketchfabSearchResult = {
        items: (data.results || []).map(parseModel),
        total: data.count || 0,
        hasMore: !!data.next,
        nextCursor: data.cursors?.next,
      };

      setCache(cacheKey, result);
      return result;
    } catch (error) {
      console.error('[Sketchfab] Search failed:', error);
      return { items: [], total: 0, hasMore: false };
    }
  },

  /**
   * Get featured/staff-picked models
   */
  async getFeatured(limit: number = 24): Promise<SketchfabSearchResult> {
    return this.search({
      staffpicked: true,
      downloadable: true,
      sort_by: 'likeCount',
      limit,
    });
  },

  /**
   * Get popular downloadable models
   */
  async getPopular(limit: number = 24): Promise<SketchfabSearchResult> {
    return this.search({
      downloadable: true,
      sort_by: 'viewCount',
      limit,
    });
  },

  /**
   * Get animated models
   */
  async getAnimated(limit: number = 24): Promise<SketchfabSearchResult> {
    return this.search({
      downloadable: true,
      animated: true,
      sort_by: 'likeCount',
      limit,
    });
  },

  /**
   * Get model details by UID
   */
  async getModel(uid: string): Promise<Sketchfab3DModel | null> {
    const cacheKey = `model-${uid}`;
    const cached = getCached<Sketchfab3DModel>(cacheKey);
    if (cached) return cached;

    try {
      const response = await fetch(`${SKETCHFAB_API_BASE}/models/${uid}`, {
        headers: getHeaders(),
      });

      if (!response.ok) {
        throw new Error(`Sketchfab API error: ${response.status}`);
      }

      const data = await response.json();
      const model = parseModel(data);

      setCache(cacheKey, model);
      return model;
    } catch (error) {
      console.error('[Sketchfab] Get model failed:', error);
      return null;
    }
  },

  /**
   * Get download URL for a model
   * Note: Requires API key for most models
   */
  async getDownloadUrl(uid: string): Promise<SketchfabDownloadResult> {
    if (!SKETCHFAB_API_KEY) {
      return {
        success: false,
        error: 'Sketchfab API key required for downloads. Set VITE_SKETCHFAB_API_KEY.',
      };
    }

    try {
      const response = await fetch(`${SKETCHFAB_API_BASE}/models/${uid}/download`, {
        headers: getHeaders(),
      });

      if (!response.ok) {
        if (response.status === 403) {
          return {
            success: false,
            error: 'Model not available for download or requires higher permissions.',
          };
        }
        throw new Error(`Sketchfab API error: ${response.status}`);
      }

      const data = await response.json();

      return {
        success: true,
        glbUrl: data.glb?.url,
        gltfUrl: data.gltf?.url,
      };
    } catch (error) {
      console.error('[Sketchfab] Download failed:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Download failed',
      };
    }
  },
};

// ============================================
// Conversion Utilities
// ============================================

/**
 * Convert Sketchfab model to library item format
 */
export function sketchfabModelToLibraryItem(model: Sketchfab3DModel): StickerLibraryItem {
  return {
    id: `sketchfab-${model.uid}`,
    name: model.name,
    type: '3d',
    category: '3d-models',
    tags: [...model.tags, ...model.categories, 'sketchfab', '3d'],
    source: 'sketchfab',
    sourceUrl: model.viewerUrl,
    thumbnailUrl: model.thumbnailUrl,
    attribution: {
      text: `By ${model.author.displayName} (${model.license.label})`,
      url: model.author.profileUrl || model.viewerUrl,
    },
    model3DConfig: {
      sketchfabUid: model.uid,
      previewUrl: model.previewUrl,
      isAnimated: model.isAnimated,
      vertexCount: model.vertexCount,
      faceCount: model.faceCount,
    },
  };
}

/**
 * Convert primitive shape to library item format
 */
export function primitiveToLibraryItem(
  primitive: typeof PRIMITIVE_3D_SHAPES[number]
): StickerLibraryItem {
  return {
    id: primitive.id,
    name: primitive.name,
    type: '3d',
    category: '3d-primitives',
    tags: ['primitive', '3d', 'shape', primitive.name.toLowerCase()],
    source: 'builtin',
    thumbnailUrl: `/assets/primitives/${primitive.type.toLowerCase()}.png`,
    primitive3DConfig: {
      geometryType: primitive.type,
      material: {
        color: '#8b5cf6',
        metalness: 0.3,
        roughness: 0.7,
      },
    },
  };
}

/**
 * Get all primitive shapes as library items
 */
export function getPrimitiveLibraryItems(): StickerLibraryItem[] {
  return PRIMITIVE_3D_SHAPES.map(primitiveToLibraryItem);
}

export default {
  ...sketchfabAPI,
  sketchfabModelToLibraryItem,
  primitiveToLibraryItem,
  getPrimitiveLibraryItems,
  PRIMITIVE_3D_SHAPES,
};
