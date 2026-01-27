/**
 * StickerNest v4 - Pipelines API
 *
 * API client for pipeline product operations including purchases.
 */

import { request } from './client';
import type { ApiResponse } from './types';

// ==================
// Types
// ==================

export interface PipelineProduct {
  id: string;
  slug: string;
  name: string;
  thumbnailUrl?: string;
}

export interface PipelinePurchase {
  id: string;
  product: PipelineProduct;
  status: 'active' | 'expired' | 'canceled' | 'refunded';
  purchaseType: 'one_time' | 'subscription';
  purchasedAt: string;
  expiresAt: string | null;
}

export interface EmbedToken {
  id: string;
  token: string;
  allowedOrigins: string[];
  theme?: string;
  showBranding: boolean;
  isActive: boolean;
  expiresAt?: string;
  label?: string;
  viewCount?: number;
  createdAt: string;
}

export interface CreateEmbedTokenOptions {
  allowedOrigins?: string[];
  theme?: 'light' | 'dark' | 'system';
  showBranding?: boolean;
  allowStateSync?: boolean;
  allowAnonymous?: boolean;
  forceAuth?: boolean;
  expiresIn?: number;
  label?: string;
}

// ==================
// API Functions
// ==================

/**
 * Get user's purchased pipelines
 */
async function getPurchases(): Promise<ApiResponse<PipelinePurchase[]>> {
  const response = await request<{ purchases: PipelinePurchase[] }>('/api/pipelines/purchases', {
    method: 'GET',
    requiresAuth: true,
  });

  if (response.success && response.data) {
    return {
      success: true,
      data: response.data.purchases,
    };
  }

  return {
    success: false,
    error: response.error || { code: 'UNKNOWN_ERROR', message: 'Failed to fetch purchases' },
  };
}

/**
 * Create an embed token for a purchased pipeline
 */
async function createEmbedToken(
  productId: string,
  options?: CreateEmbedTokenOptions
): Promise<ApiResponse<EmbedToken>> {
  const response = await request<{ embedToken: EmbedToken }>(
    `/api/pipelines/${productId}/embed-tokens`,
    {
      method: 'POST',
      body: options || {},
      requiresAuth: true,
    }
  );

  if (response.success && response.data) {
    return {
      success: true,
      data: response.data.embedToken,
    };
  }

  return {
    success: false,
    error: response.error || { code: 'UNKNOWN_ERROR', message: 'Failed to create embed token' },
  };
}

/**
 * Get embed tokens for a pipeline
 */
async function getEmbedTokens(productId: string): Promise<ApiResponse<EmbedToken[]>> {
  const response = await request<{ embedTokens: EmbedToken[] }>(
    `/api/pipelines/${productId}/embed-tokens`,
    {
      method: 'GET',
      requiresAuth: true,
    }
  );

  if (response.success && response.data) {
    return {
      success: true,
      data: response.data.embedTokens,
    };
  }

  return {
    success: false,
    error: response.error || { code: 'UNKNOWN_ERROR', message: 'Failed to fetch embed tokens' },
  };
}

/**
 * Revoke an embed token
 */
async function revokeEmbedToken(
  productId: string,
  tokenId: string
): Promise<ApiResponse<void>> {
  return request<void>(`/api/pipelines/${productId}/embed-tokens/${tokenId}`, {
    method: 'DELETE',
    requiresAuth: true,
  });
}

// ==================
// Exports
// ==================

export const pipelinesApi = {
  getPurchases,
  createEmbedToken,
  getEmbedTokens,
  revokeEmbedToken,
};

export default pipelinesApi;
