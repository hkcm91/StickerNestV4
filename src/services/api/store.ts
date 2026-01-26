/**
 * StickerNest v4 - Store API
 *
 * API client for the standalone marketplace store.
 * Handles catalog browsing, product details, purchases, and library management.
 */

import { request } from './client';
import type { ApiResponse } from './types';

// ==================
// Types
// ==================

export interface StorePipelineProduct {
  id: string;
  slug: string;
  name: string;
  shortDescription?: string;
  description?: string;
  category: string;
  tags: string[];
  thumbnailUrl?: string;
  previewUrls: string[];
  previewVideo?: string;
  isFree: boolean;
  oneTimePrice?: number;
  monthlyPrice?: number;
  yearlyPrice?: number;
  downloads: number;
  rating: number;
  ratingCount: number;
  viewCount: number;
  isFeatured: boolean;
  isOfficial: boolean;
  isVerified: boolean;
  widgetCount?: number;
  notionTemplateUrl?: string;
  demoData?: Record<string, DemoDataset>;
  definition?: PipelineDefinition;
  author?: {
    id: string;
    username?: string;
    displayName?: string;
    avatarUrl?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface DemoDataset {
  type: 'products' | 'tasks' | 'contacts' | 'events' | 'custom';
  schema: Record<string, 'string' | 'number' | 'date' | 'boolean'>;
  rows: Record<string, unknown>[];
}

export interface PipelineDefinition {
  widgets: PipelineWidget[];
  connections: PipelineConnection[];
  layout: {
    mode: 'stack-vertical' | 'stack-horizontal' | 'free';
    gap?: number;
    padding?: number;
    borderRadius?: number;
  };
}

export interface PipelineWidget {
  templateId: string;
  widgetDefId: string;
  name?: string;
  description?: string;
  position: { x: number; y: number };
  width?: number;
  height?: number;
  ports?: {
    inputs?: PortDefinition[];
    outputs?: PortDefinition[];
  };
  defaultState?: Record<string, unknown>;
  isHero?: boolean;
}

export interface PortDefinition {
  id: string;
  name: string;
  type: 'any' | 'string' | 'number' | 'boolean' | 'array' | 'object';
  required?: boolean;
}

export interface PipelineConnection {
  id: string;
  from: { widgetId: string; portId: string };
  to: { widgetId: string; portId: string };
  dataType?: string;
}

export interface StoreCatalogFilters {
  search?: string;
  category?: string;
  tags?: string[];
  sortBy?: 'popular' | 'newest' | 'price-low' | 'price-high' | 'rating';
  isFree?: boolean;
  page?: number;
  limit?: number;
}

export interface StoreCatalogResponse {
  items: StorePipelineProduct[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

export interface StorePurchase {
  id: string;
  productId: string;
  product: StorePipelineProduct;
  purchaseType: 'one_time' | 'subscription';
  status: 'active' | 'expired' | 'canceled' | 'refunded';
  priceAmount: number;
  purchasedAt: string;
  embedToken?: StoreEmbedToken;
}

export interface StoreEmbedToken {
  id: string;
  token: string;
  allowedOrigins: string[];
  theme: 'light' | 'dark' | 'system';
  showBranding: boolean;
  isActive: boolean;
  expiresAt?: string;
}

export interface EmbedCodeOptions {
  width?: number | string;
  height?: number;
  theme?: 'light' | 'dark' | 'system';
  showBranding?: boolean;
}

export interface CheckoutSessionRequest {
  productId: string;
  successUrl?: string;
  cancelUrl?: string;
}

export interface CheckoutSessionResponse {
  sessionId: string;
  url: string;
}

// ==================
// API Functions
// ==================

/**
 * Get featured products for landing page
 */
async function getFeatured(): Promise<ApiResponse<StorePipelineProduct[]>> {
  return request<StorePipelineProduct[]>('/api/store/featured', {
    method: 'GET',
    requiresAuth: false,
  });
}

/**
 * Get catalog with filters
 */
async function getCatalog(filters?: StoreCatalogFilters): Promise<ApiResponse<StoreCatalogResponse>> {
  const params = new URLSearchParams();

  if (filters?.search) params.set('q', filters.search);
  if (filters?.category) params.set('category', filters.category);
  if (filters?.tags?.length) params.set('tags', filters.tags.join(','));
  if (filters?.sortBy) params.set('sort', filters.sortBy);
  if (filters?.isFree !== undefined) params.set('free', String(filters.isFree));
  if (filters?.page) params.set('page', String(filters.page));
  if (filters?.limit) params.set('limit', String(filters.limit));

  const queryString = params.toString();
  const endpoint = `/api/store/catalog${queryString ? `?${queryString}` : ''}`;

  return request<StoreCatalogResponse>(endpoint, {
    method: 'GET',
    requiresAuth: false,
  });
}

/**
 * Get products by category
 */
async function getByCategory(
  categorySlug: string,
  options?: { page?: number; limit?: number }
): Promise<ApiResponse<StoreCatalogResponse>> {
  return getCatalog({
    category: categorySlug,
    page: options?.page,
    limit: options?.limit,
  });
}

/**
 * Get single product by slug
 */
async function getProduct(slug: string): Promise<ApiResponse<StorePipelineProduct>> {
  return request<StorePipelineProduct>(`/api/store/products/${slug}`, {
    method: 'GET',
    requiresAuth: false,
  });
}

/**
 * Get product demo data for sandbox
 */
async function getProductDemoData(slug: string): Promise<ApiResponse<Record<string, DemoDataset>>> {
  return request<Record<string, DemoDataset>>(`/api/store/products/${slug}/demo-data`, {
    method: 'GET',
    requiresAuth: false,
  });
}

/**
 * Create checkout session for purchase
 */
async function createCheckout(data: CheckoutSessionRequest): Promise<ApiResponse<CheckoutSessionResponse>> {
  return request<CheckoutSessionResponse>('/api/store/checkout', {
    method: 'POST',
    body: data,
    requiresAuth: true,
  });
}

/**
 * Get user's purchased products (library)
 */
async function getLibrary(): Promise<ApiResponse<StorePurchase[]>> {
  return request<StorePurchase[]>('/api/store/library', {
    method: 'GET',
    requiresAuth: true,
  });
}

/**
 * Get single library item
 */
async function getLibraryItem(slug: string): Promise<ApiResponse<StorePurchase>> {
  return request<StorePurchase>(`/api/store/library/${slug}`, {
    method: 'GET',
    requiresAuth: true,
  });
}

/**
 * Generate or get embed token for purchased product
 */
async function getEmbedToken(purchaseId: string): Promise<ApiResponse<StoreEmbedToken>> {
  return request<StoreEmbedToken>(`/api/store/library/${purchaseId}/embed-token`, {
    method: 'GET',
    requiresAuth: true,
  });
}

/**
 * Update embed token settings
 */
async function updateEmbedToken(
  tokenId: string,
  settings: Partial<Pick<StoreEmbedToken, 'allowedOrigins' | 'theme' | 'showBranding'>>
): Promise<ApiResponse<StoreEmbedToken>> {
  return request<StoreEmbedToken>(`/api/store/embed-tokens/${tokenId}`, {
    method: 'PATCH',
    body: settings,
    requiresAuth: true,
  });
}

/**
 * Get related products
 */
async function getRelated(productId: string, limit?: number): Promise<ApiResponse<StorePipelineProduct[]>> {
  const params = limit ? `?limit=${limit}` : '';
  return request<StorePipelineProduct[]>(`/api/store/products/${productId}/related${params}`, {
    method: 'GET',
    requiresAuth: false,
  });
}

/**
 * Track product view
 */
async function trackView(productId: string): Promise<ApiResponse<void>> {
  return request<void>(`/api/store/products/${productId}/view`, {
    method: 'POST',
    requiresAuth: false,
  });
}

/**
 * Search products
 */
async function search(query: string, options?: { limit?: number }): Promise<ApiResponse<StorePipelineProduct[]>> {
  const params = new URLSearchParams({ q: query });
  if (options?.limit) params.set('limit', String(options.limit));

  return request<StorePipelineProduct[]>(`/api/store/search?${params}`, {
    method: 'GET',
    requiresAuth: false,
  });
}

// ==================
// Exports
// ==================

export const storeApi = {
  getFeatured,
  getCatalog,
  getByCategory,
  getProduct,
  getProductDemoData,
  createCheckout,
  getLibrary,
  getLibraryItem,
  getEmbedToken,
  updateEmbedToken,
  getRelated,
  trackView,
  search,
};

export default storeApi;
