/**
 * StickerNest v2 - External Sticker APIs
 *
 * Integrates with Giphy and LottieFiles to provide
 * a wide selection of animated stickers.
 *
 * APIs:
 * - Giphy: GIF stickers and animated images
 * - LottieFiles: Lottie animations
 *
 * ARCHITECTURE NOTES:
 * - Results are cached in sessionStorage for performance
 * - Includes attribution as required by APIs
 * - Rate limiting handled via debounced search
 */

import type { StickerLibraryItem } from '../types/domain';

// ============================================
// Types
// ============================================

export interface ExternalSticker {
  id: string;
  name: string;
  source: 'giphy' | 'lottiefiles';
  previewUrl: string;
  fullUrl: string;
  thumbnailUrl: string;
  width: number;
  height: number;
  attribution?: {
    text: string;
    url: string;
  };
}

export interface SearchOptions {
  query: string;
  limit?: number;
  offset?: number;
  rating?: 'g' | 'pg' | 'pg-13' | 'r'; // Giphy only
}

export interface SearchResult {
  items: ExternalSticker[];
  total: number;
  hasMore: boolean;
}

// ============================================
// Constants
// ============================================

// Giphy API - Free tier allows 100 searches/hour
// API key should be in env, fallback to demo key for development
const GIPHY_API_KEY = import.meta.env.VITE_GIPHY_API_KEY || 'dc6zaTOxFJmzC'; // Giphy public beta key
const GIPHY_API_BASE = 'https://api.giphy.com/v1';

// LottieFiles API
const LOTTIEFILES_API_BASE = 'https://lottiefiles.com/api/v2';
// Note: LottieFiles public API doesn't require auth for basic search

// Cache settings
const CACHE_PREFIX = 'stickernest-sticker-cache-';
const CACHE_TTL = 15 * 60 * 1000; // 15 minutes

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
    console.warn('[StickerAPIs] Cache read error:', e);
  }
  return null;
}

function setCache<T>(key: string, data: T): void {
  try {
    const entry: CacheEntry<T> = { data, timestamp: Date.now() };
    sessionStorage.setItem(CACHE_PREFIX + key, JSON.stringify(entry));
  } catch (e) {
    console.warn('[StickerAPIs] Cache write error:', e);
  }
}

// ============================================
// Giphy API
// ============================================

interface GiphyImage {
  url: string;
  width: string;
  height: string;
}

interface GiphyGif {
  id: string;
  title: string;
  url: string;
  images: {
    original: GiphyImage;
    fixed_height: GiphyImage;
    fixed_width: GiphyImage;
    preview_gif: GiphyImage;
    downsized: GiphyImage;
  };
}

interface GiphyResponse {
  data: GiphyGif[];
  pagination: {
    total_count: number;
    count: number;
    offset: number;
  };
}

function giphyToExternalSticker(gif: GiphyGif): ExternalSticker {
  return {
    id: `giphy-${gif.id}`,
    name: gif.title || 'Giphy Sticker',
    source: 'giphy',
    previewUrl: gif.images.fixed_height?.url || gif.images.original.url,
    fullUrl: gif.images.original.url,
    thumbnailUrl: gif.images.preview_gif?.url || gif.images.fixed_height?.url,
    width: parseInt(gif.images.original.width, 10) || 480,
    height: parseInt(gif.images.original.height, 10) || 480,
    attribution: {
      text: 'Powered by GIPHY',
      url: gif.url,
    },
  };
}

export const giphyAPI = {
  /**
   * Search Giphy for stickers
   */
  async search(options: SearchOptions): Promise<SearchResult> {
    const { query, limit = 20, offset = 0, rating = 'pg' } = options;
    const cacheKey = `giphy-search-${query}-${limit}-${offset}-${rating}`;

    const cached = getCached<SearchResult>(cacheKey);
    if (cached) return cached;

    try {
      const params = new URLSearchParams({
        api_key: GIPHY_API_KEY,
        q: query,
        limit: limit.toString(),
        offset: offset.toString(),
        rating,
        lang: 'en',
      });

      const response = await fetch(`${GIPHY_API_BASE}/stickers/search?${params}`);

      if (!response.ok) {
        throw new Error(`Giphy API error: ${response.status}`);
      }

      const data: GiphyResponse = await response.json();

      const result: SearchResult = {
        items: data.data.map(giphyToExternalSticker),
        total: data.pagination.total_count,
        hasMore: offset + data.pagination.count < data.pagination.total_count,
      };

      setCache(cacheKey, result);
      return result;
    } catch (error) {
      console.error('[Giphy] Search failed:', error);
      return { items: [], total: 0, hasMore: false };
    }
  },

  /**
   * Get trending Giphy stickers
   */
  async getTrending(limit: number = 20, offset: number = 0): Promise<SearchResult> {
    const cacheKey = `giphy-trending-${limit}-${offset}`;

    const cached = getCached<SearchResult>(cacheKey);
    if (cached) return cached;

    try {
      const params = new URLSearchParams({
        api_key: GIPHY_API_KEY,
        limit: limit.toString(),
        offset: offset.toString(),
        rating: 'pg',
      });

      const response = await fetch(`${GIPHY_API_BASE}/stickers/trending?${params}`);

      if (!response.ok) {
        throw new Error(`Giphy API error: ${response.status}`);
      }

      const data: GiphyResponse = await response.json();

      const result: SearchResult = {
        items: data.data.map(giphyToExternalSticker),
        total: data.pagination.total_count,
        hasMore: offset + data.pagination.count < data.pagination.total_count,
      };

      setCache(cacheKey, result);
      return result;
    } catch (error) {
      console.error('[Giphy] Trending failed:', error);
      return { items: [], total: 0, hasMore: false };
    }
  },
};

// ============================================
// LottieFiles API
// ============================================

interface LottieFilesAnimation {
  id: number;
  name: string;
  slug: string;
  lottieUrl: string;
  gifUrl?: string;
  imageUrl: string;
  createdBy: {
    username: string;
    avatarUrl: string;
  };
  downloads: number;
  likes: number;
}

interface LottieFilesResponse {
  data: LottieFilesAnimation[];
  currentPage: number;
  totalPages: number;
  totalRecords: number;
}

function lottieFilesToExternalSticker(anim: LottieFilesAnimation): ExternalSticker {
  return {
    id: `lottie-${anim.id}`,
    name: anim.name,
    source: 'lottiefiles',
    previewUrl: anim.gifUrl || anim.imageUrl,
    fullUrl: anim.lottieUrl,
    thumbnailUrl: anim.imageUrl,
    width: 512, // Default Lottie canvas size
    height: 512,
    attribution: {
      text: `By ${anim.createdBy?.username || 'LottieFiles'}`,
      url: `https://lottiefiles.com/${anim.slug}`,
    },
  };
}

export const lottieFilesAPI = {
  /**
   * Search LottieFiles for animations
   * Note: Uses the public browse/featured endpoints
   */
  async search(options: SearchOptions): Promise<SearchResult> {
    const { query, limit = 20, offset = 0 } = options;
    const page = Math.floor(offset / limit) + 1;
    const cacheKey = `lottie-search-${query}-${limit}-${page}`;

    const cached = getCached<SearchResult>(cacheKey);
    if (cached) return cached;

    try {
      // LottieFiles public search via their CDN/browse endpoint
      // Note: The official API requires authentication
      // Using the public browse endpoint as fallback
      const params = new URLSearchParams({
        q: query,
        page: page.toString(),
        limit: limit.toString(),
      });

      const response = await fetch(
        `https://lottiefiles.com/api/v1/recent?${params}`
      );

      if (!response.ok) {
        // Fall back to featured if search fails
        return this.getFeatured(limit);
      }

      const data: LottieFilesResponse = await response.json();

      const result: SearchResult = {
        items: data.data.map(lottieFilesToExternalSticker),
        total: data.totalRecords,
        hasMore: data.currentPage < data.totalPages,
      };

      setCache(cacheKey, result);
      return result;
    } catch (error) {
      console.error('[LottieFiles] Search failed:', error);
      // Return featured as fallback
      return this.getFeatured(limit);
    }
  },

  /**
   * Get featured LottieFiles animations
   */
  async getFeatured(limit: number = 20): Promise<SearchResult> {
    const cacheKey = `lottie-featured-${limit}`;

    const cached = getCached<SearchResult>(cacheKey);
    if (cached) return cached;

    try {
      const response = await fetch(
        `https://lottiefiles.com/api/v1/featured?limit=${limit}`
      );

      if (!response.ok) {
        throw new Error(`LottieFiles API error: ${response.status}`);
      }

      const data: LottieFilesResponse = await response.json();

      const result: SearchResult = {
        items: data.data.map(lottieFilesToExternalSticker),
        total: data.totalRecords,
        hasMore: false, // Featured is a fixed set
      };

      setCache(cacheKey, result);
      return result;
    } catch (error) {
      console.error('[LottieFiles] Featured failed:', error);
      return { items: [], total: 0, hasMore: false };
    }
  },

  /**
   * Get popular LottieFiles animations
   */
  async getPopular(limit: number = 20): Promise<SearchResult> {
    const cacheKey = `lottie-popular-${limit}`;

    const cached = getCached<SearchResult>(cacheKey);
    if (cached) return cached;

    try {
      const response = await fetch(
        `https://lottiefiles.com/api/v1/popular?limit=${limit}`
      );

      if (!response.ok) {
        // Fall back to featured
        return this.getFeatured(limit);
      }

      const data: LottieFilesResponse = await response.json();

      const result: SearchResult = {
        items: data.data.map(lottieFilesToExternalSticker),
        total: data.totalRecords,
        hasMore: false,
      };

      setCache(cacheKey, result);
      return result;
    } catch (error) {
      console.error('[LottieFiles] Popular failed:', error);
      return this.getFeatured(limit);
    }
  },
};

// ============================================
// Conversion Utilities
// ============================================

/**
 * Convert external sticker to library item format
 */
export function externalStickerToLibraryItem(
  sticker: ExternalSticker
): StickerLibraryItem {
  const isLottie = sticker.source === 'lottiefiles';

  return {
    id: sticker.id,
    name: sticker.name,
    type: isLottie ? 'lottie' : 'image',
    category: sticker.source,
    tags: [sticker.source],
    source: sticker.source,
    sourceUrl: sticker.fullUrl,
    thumbnailUrl: sticker.thumbnailUrl,
    attribution: sticker.attribution,
    // Image config for Giphy
    imageConfig: !isLottie ? {
      url: sticker.fullUrl,
      width: sticker.width,
      height: sticker.height,
    } : undefined,
    // Lottie config
    lottieConfig: isLottie ? {
      url: sticker.fullUrl,
      autoplay: true,
      loop: true,
    } : undefined,
  };
}

/**
 * Combined search across all external APIs
 */
export async function searchAllSources(
  query: string,
  limit: number = 10
): Promise<ExternalSticker[]> {
  const [giphyResult, lottieResult] = await Promise.all([
    giphyAPI.search({ query, limit }),
    lottieFilesAPI.search({ query, limit }),
  ]);

  // Interleave results
  const combined: ExternalSticker[] = [];
  const maxLen = Math.max(giphyResult.items.length, lottieResult.items.length);

  for (let i = 0; i < maxLen; i++) {
    if (i < giphyResult.items.length) {
      combined.push(giphyResult.items[i]);
    }
    if (i < lottieResult.items.length) {
      combined.push(lottieResult.items[i]);
    }
  }

  return combined.slice(0, limit * 2);
}

export default {
  giphy: giphyAPI,
  lottieFiles: lottieFilesAPI,
  externalStickerToLibraryItem,
  searchAllSources,
};
