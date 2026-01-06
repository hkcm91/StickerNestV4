/**
 * StickerNest - Poly Haven API Service
 *
 * Client for searching and downloading free CC0 3D models from Poly Haven.
 * No API key required - all assets are free and CC0 licensed.
 *
 * API Documentation: https://api.polyhaven.com/
 */

// ============================================================================
// Types
// ============================================================================

export interface PolyHavenAsset {
  id: string;
  name: string;
  type: 'models' | 'hdris' | 'textures';
  categories: string[];
  tags: string[];
  download_count: number;
  authors: Record<string, string>;
  date_published: number;
}

export interface PolyHavenAssetList {
  [id: string]: PolyHavenAsset;
}

export interface PolyHavenFiles {
  gltf?: {
    [resolution: string]: {
      gltf?: { url: string; size: number };
      glb?: { url: string; size: number };
    };
  };
  blend?: { url: string; size: number };
  fbx?: { url: string; size: number };
  // Raw API response may have additional fields
  [key: string]: unknown;
}

export interface PolyHavenModel {
  id: string;
  name: string;
  categories: string[];
  tags: string[];
  downloadCount: number;
  authors: string[];
  datePublished: Date;
  thumbnailUrl: string;
  previewUrl: string;
}

export interface PolyHavenSearchParams {
  query?: string;
  categories?: string[];
  page?: number;
  limit?: number;
}

export interface PolyHavenSearchResult {
  models: PolyHavenModel[];
  total: number;
  page: number;
  hasMore: boolean;
}

export interface PolyHavenModelFiles {
  glb?: { url: string; size: number };
  gltf?: {
    url: string;
    size: number;
    include?: Record<string, { url: string; size: number }>;
  };
}

// ============================================================================
// Constants
// ============================================================================

const API_BASE = 'https://api.polyhaven.com';
const CDN_BASE = 'https://dl.polyhaven.org/file/ph-assets';

// Available categories for 3D models
export const POLY_HAVEN_CATEGORIES = [
  'all',
  'appliances',
  'architecture',
  'decorations',
  'electronics',
  'food',
  'furniture',
  'industrial',
  'nature',
  'props',
  'vehicles',
] as const;

export type PolyHavenCategory = typeof POLY_HAVEN_CATEGORIES[number];

// ============================================================================
// API Functions
// ============================================================================

/**
 * Fetch all available 3D models from Poly Haven
 */
export async function fetchAllModels(): Promise<PolyHavenAssetList> {
  const response = await fetch(`${API_BASE}/assets?type=models`);

  if (!response.ok) {
    throw new Error(`Failed to fetch models: ${response.statusText}`);
  }

  return response.json();
}

/**
 * Search 3D models with optional filtering
 */
export async function searchModels(
  params: PolyHavenSearchParams = {}
): Promise<PolyHavenSearchResult> {
  const { query = '', categories = [], page = 1, limit = 20 } = params;

  // Fetch all models (Poly Haven doesn't have a search endpoint)
  const allAssets = await fetchAllModels();

  // Convert to array and filter
  let models = Object.entries(allAssets).map(([id, asset]) => ({
    id,
    name: formatName(asset.name || id),
    categories: asset.categories || [],
    tags: asset.tags || [],
    downloadCount: asset.download_count || 0,
    authors: Object.keys(asset.authors || {}),
    datePublished: new Date(asset.date_published * 1000),
    thumbnailUrl: getModelThumbnailUrl(id),
    previewUrl: getModelPreviewUrl(id),
  }));

  // Filter by search query
  if (query) {
    const lowerQuery = query.toLowerCase();
    models = models.filter(
      (m) =>
        m.name.toLowerCase().includes(lowerQuery) ||
        m.tags.some((t) => t.toLowerCase().includes(lowerQuery)) ||
        m.categories.some((c) => c.toLowerCase().includes(lowerQuery))
    );
  }

  // Filter by categories
  if (categories.length > 0 && !categories.includes('all')) {
    models = models.filter((m) =>
      m.categories.some((c) => categories.includes(c))
    );
  }

  // Sort by popularity
  models.sort((a, b) => b.downloadCount - a.downloadCount);

  // Paginate
  const total = models.length;
  const startIndex = (page - 1) * limit;
  const endIndex = startIndex + limit;
  const paginatedModels = models.slice(startIndex, endIndex);

  return {
    models: paginatedModels,
    total,
    page,
    hasMore: endIndex < total,
  };
}

/**
 * Get download URLs for a specific model
 */
export async function getModelFiles(
  modelId: string
): Promise<PolyHavenModelFiles> {
  const response = await fetch(`${API_BASE}/files/${modelId}`);

  if (!response.ok) {
    throw new Error(`Failed to fetch model files: ${response.statusText}`);
  }

  const files: PolyHavenFiles = await response.json();

  // Log full API response to debug texture issues
  console.log(`[PolyHaven] Full API response for ${modelId}:`, JSON.stringify(files, null, 2));

  // Extract GLB/GLTF files
  // Note: Higher resolutions (2k, 4k) have better embedded textures
  // 1k variants sometimes have lower quality or missing textures
  const gltfFiles = files.gltf;
  if (!gltfFiles) {
    console.log(`[PolyHaven] No GLTF files found for model`);
    return {};
  }

  console.log(`[PolyHaven] Available resolutions:`, Object.keys(gltfFiles));

  // Prefer 1k for faster loading (smaller textures), fall back to 2k if needed
  const preferredResolutions = ['1k', '2k', '4k'];
  let resolution: string | undefined;

  for (const res of preferredResolutions) {
    if (gltfFiles[res]) {
      resolution = res;
      break;
    }
  }

  // Fallback to first available resolution
  if (!resolution) {
    resolution = Object.keys(gltfFiles)[0];
  }

  if (!resolution) {
    return {};
  }

  const resolutionFiles = gltfFiles[resolution];

  return {
    glb: resolutionFiles?.glb,
    gltf: resolutionFiles?.gltf ? {
      url: resolutionFiles.gltf.url,
      size: resolutionFiles.gltf.size,
      include: (resolutionFiles.gltf as { include?: Record<string, { url: string; size: number }> }).include,
    } : undefined,
  };
}

// Cache for fixed GLTF blob URLs to avoid re-processing
const gltfBlobCache = new Map<string, string>();

/**
 * Fetch GLTF and modify texture paths to use absolute URLs.
 * Poly Haven GLTF files reference textures at relative paths like "textures/...",
 * but the actual textures are at different CDN paths. This function fixes that.
 */
async function createFixedGltfBlobUrl(
  gltfUrl: string,
  includes: Record<string, { url: string; size: number }>
): Promise<string> {
  // Check cache first
  const cached = gltfBlobCache.get(gltfUrl);
  if (cached) {
    console.log(`[PolyHaven] Using cached GLTF blob URL`);
    return cached;
  }

  console.log(`[PolyHaven] Fetching GLTF: ${gltfUrl}`);

  // Fetch the GLTF JSON
  const response = await fetch(gltfUrl);
  if (!response.ok) {
    throw new Error(`Failed to fetch GLTF: ${response.statusText}`);
  }

  const gltfJson = await response.json();
  console.log(`[PolyHaven] GLTF loaded, images:`, gltfJson.images?.length || 0);

  // Build a map from relative path to absolute URL
  const pathToUrl: Record<string, string> = {};
  for (const [relativePath, info] of Object.entries(includes)) {
    // The relative path in 'include' might be like "textures/foo.jpg" or "Model.bin"
    pathToUrl[relativePath] = info.url;
    // Also map just the filename in case GLTF uses that
    const filename = relativePath.split('/').pop() || relativePath;
    pathToUrl[filename] = info.url;
  }

  console.log(`[PolyHaven] Texture URL mapping:`, pathToUrl);

  // Fix image URIs in the GLTF
  if (gltfJson.images && Array.isArray(gltfJson.images)) {
    for (const image of gltfJson.images) {
      if (image.uri && !image.uri.startsWith('data:')) {
        const originalUri = image.uri;

        // Try to find matching URL
        let fixedUrl = pathToUrl[originalUri];
        if (!fixedUrl) {
          // Try just the filename
          const filename = originalUri.split('/').pop() || originalUri;
          fixedUrl = pathToUrl[filename];
        }
        if (!fixedUrl) {
          // Try with 'textures/' prefix
          fixedUrl = pathToUrl[`textures/${originalUri.split('/').pop()}`];
        }

        if (fixedUrl) {
          image.uri = fixedUrl;
          console.log(`[PolyHaven] Fixed image URI: ${originalUri} -> ${fixedUrl}`);
        } else {
          console.warn(`[PolyHaven] Could not find URL for image: ${originalUri}`);
        }
      }
    }
  }

  // Fix buffer URIs (the .bin file)
  if (gltfJson.buffers && Array.isArray(gltfJson.buffers)) {
    for (const buffer of gltfJson.buffers) {
      if (buffer.uri && !buffer.uri.startsWith('data:')) {
        const originalUri = buffer.uri;
        let fixedUrl = pathToUrl[originalUri];
        if (!fixedUrl) {
          const filename = originalUri.split('/').pop() || originalUri;
          fixedUrl = pathToUrl[filename];
        }

        if (fixedUrl) {
          buffer.uri = fixedUrl;
          console.log(`[PolyHaven] Fixed buffer URI: ${originalUri} -> ${fixedUrl}`);
        } else {
          console.warn(`[PolyHaven] Could not find URL for buffer: ${originalUri}`);
        }
      }
    }
  }

  // Create a blob URL from the modified GLTF
  const modifiedGltf = JSON.stringify(gltfJson);
  const blob = new Blob([modifiedGltf], { type: 'model/gltf+json' });
  const blobUrl = URL.createObjectURL(blob);

  // Cache for future use
  gltfBlobCache.set(gltfUrl, blobUrl);

  console.log(`[PolyHaven] Created fixed GLTF blob URL: ${blobUrl}`);
  return blobUrl;
}

/**
 * Get the best download URL for a model.
 * For Poly Haven, we need to fix GLTF texture paths since they reference
 * relative paths that don't match the actual CDN structure.
 */
export async function getModelDownloadUrl(
  modelId: string
): Promise<string | null> {
  console.log(`[PolyHaven] Getting download URL for: ${modelId}`);

  // Fetch model files from API
  const files = await getModelFiles(modelId);

  // Use GLTF with fixed texture URLs (Poly Haven doesn't provide GLB with embedded textures)
  if (files.gltf?.url && files.gltf.include) {
    try {
      const blobUrl = await createFixedGltfBlobUrl(files.gltf.url, files.gltf.include);
      return blobUrl;
    } catch (err) {
      console.error(`[PolyHaven] Failed to create fixed GLTF:`, err);
    }
  }

  // Fallback: use raw GLTF URL (textures may not load)
  if (files.gltf?.url) {
    console.warn(`[PolyHaven] Using raw GLTF URL without texture fixes: ${files.gltf.url}`);
    return files.gltf.url;
  }

  console.warn(`[PolyHaven] No model files found for ${modelId}`);
  return null;
}

// ============================================================================
// URL Helpers
// ============================================================================

/**
 * Get thumbnail URL for a model
 * Uses the new Poly Haven API thumbnail endpoint
 */
export function getModelThumbnailUrl(modelId: string): string {
  // New Poly Haven thumbnail API (returns webp)
  return `https://cdn.polyhaven.com/asset_img/thumbs/${modelId}.png?width=256`;
}

/**
 * Get preview render URL for a model
 */
export function getModelPreviewUrl(modelId: string): string {
  // Use the same thumbnail endpoint with larger size for preview
  return `https://cdn.polyhaven.com/asset_img/primary/${modelId}.png?width=512`;
}

/**
 * Get environment preview URL for a model (with lighting)
 */
export function getModelEnvironmentPreviewUrl(modelId: string): string {
  return `${CDN_BASE}/Models/${modelId}/Renders/eevee.png`;
}

// ============================================================================
// Utilities
// ============================================================================

/**
 * Format model name from ID (convert snake_case to Title Case)
 */
function formatName(name: string): string {
  return name
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Cache for API responses
 */
const cache = new Map<string, { data: unknown; timestamp: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

/**
 * Fetch with caching
 */
export async function cachedFetch<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  const cached = cache.get(key);

  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.data as T;
  }

  const data = await fetcher();
  cache.set(key, { data, timestamp: Date.now() });

  return data;
}

/**
 * Search models with caching
 */
export async function searchModelsCached(
  params: PolyHavenSearchParams = {}
): Promise<PolyHavenSearchResult> {
  const cacheKey = `search:${JSON.stringify(params)}`;
  return cachedFetch(cacheKey, () => searchModels(params));
}

export default {
  searchModels,
  searchModelsCached,
  getModelFiles,
  getModelDownloadUrl,
  getModelThumbnailUrl,
  getModelPreviewUrl,
  POLY_HAVEN_CATEGORIES,
};
