/**
 * StickerNest v2 - Embed Token Service
 *
 * Manages widget embed tokens for purchasers and creators.
 * Handles token generation, validation, rate limiting, and usage tracking.
 *
 * NOTE: This service is stubbed out - the widgetEmbedToken model
 * is not yet implemented in the database schema.
 *
 * @version 1.0.0
 */

import crypto from 'crypto';
import { log } from '../utils/logger.js';

// =============================================================================
// Types
// =============================================================================

export interface GenerateTokenOptions {
  purchaseId: string;
  purchaserId: string;
  widgetId: string;
  marketplaceItemId?: string;
  allowedOrigins?: string[];
  mode?: 'view' | 'interact' | 'full';
  expiresAt?: Date;
  rateLimitRequests?: number;
  rateLimitWindowMs?: number;
  showBranding?: boolean;
  theme?: string;
  customConfig?: Record<string, unknown>;
}

export interface CreatorTokenOptions {
  widgetId: string;
  creatorId: string;
  marketplaceItemId?: string;
  allowedOrigins?: string[];
  mode?: 'view' | 'interact' | 'full';
  expiresAt?: Date;
  rateLimitRequests?: number;
  rateLimitWindowMs?: number;
  showBranding?: boolean;
  theme?: string;
  customConfig?: Record<string, unknown>;
}

export interface GeneratedToken {
  id: string;
  token: string;
  widgetId: string;
  mode: string;
  expiresAt: Date | null;
  createdAt: Date;
}

export interface TokenValidation {
  isValid: boolean;
  tokenId: string | null;
  widgetId: string | null;
  mode: string | null;
  purchaserId: string | null;
  creatorId: string | null;
  error: string | null;
  rateLimited: boolean;
  remainingRequests: number | null;
}

export interface RateLimitStatus {
  limited: boolean;
  remaining: number;
  resetAt: Date;
}

// =============================================================================
// Embed Token Service (Stubbed)
// =============================================================================

class EmbedTokenService {
  /**
   * Generate a secure widget embed token
   */
  private generateTokenString(): string {
    return `wet_${crypto.randomBytes(24).toString('base64url')}`;
  }

  /**
   * Generate an embed token for a purchase
   * Note: Stubbed - widgetEmbedToken model not yet implemented
   */
  async generatePurchaseToken(options: GenerateTokenOptions): Promise<GeneratedToken> {
    log.warn('[EmbedToken] generatePurchaseToken called but widgetEmbedToken model not implemented');

    // Return a stub token that won't be persisted
    return {
      id: `stub_${crypto.randomBytes(8).toString('hex')}`,
      token: this.generateTokenString(),
      widgetId: options.widgetId,
      mode: options.mode || 'view',
      expiresAt: options.expiresAt || null,
      createdAt: new Date(),
    };
  }

  /**
   * Generate an embed token for a creator (for their own widgets)
   * Note: Stubbed - widgetEmbedToken model not yet implemented
   */
  async generateCreatorToken(options: CreatorTokenOptions): Promise<GeneratedToken> {
    log.warn('[EmbedToken] generateCreatorToken called but widgetEmbedToken model not implemented');

    return {
      id: `stub_${crypto.randomBytes(8).toString('hex')}`,
      token: this.generateTokenString(),
      widgetId: options.widgetId,
      mode: options.mode || 'view',
      expiresAt: options.expiresAt || null,
      createdAt: new Date(),
    };
  }

  /**
   * Validate a widget embed token
   * Note: Stubbed - always returns invalid since no tokens exist
   */
  async validateToken(_token: string, _origin?: string): Promise<TokenValidation> {
    return {
      isValid: false,
      tokenId: null,
      widgetId: null,
      mode: null,
      purchaserId: null,
      creatorId: null,
      error: 'Widget embed tokens not yet implemented',
      rateLimited: false,
      remainingRequests: null,
    };
  }

  /**
   * Check if an origin is allowed for a token
   */
  private isOriginAllowed(origin: string, allowedOrigins: string[]): boolean {
    if (allowedOrigins.length === 0) return true;

    return allowedOrigins.some((allowed) => {
      // Support wildcard subdomains
      if (allowed.startsWith('*.')) {
        const domain = allowed.slice(2);
        const originHost = new URL(origin).hostname;
        return originHost.endsWith(domain) || originHost === domain;
      }
      // Exact match or with protocol
      return (
        origin === allowed ||
        origin === `https://${allowed}` ||
        origin === `http://${allowed}` ||
        new URL(origin).hostname === allowed
      );
    });
  }

  /**
   * Check rate limit for a token
   * Note: Stubbed - returns unlimited since no tokens exist
   */
  async checkRateLimit(_tokenId: string): Promise<RateLimitStatus> {
    return {
      limited: false,
      remaining: 1000,
      resetAt: new Date(Date.now() + 3600000),
    };
  }

  /**
   * Track token usage
   * Note: Stubbed - no-op since no tokens exist
   */
  async trackUsage(
    _tokenId: string,
    _eventType: 'view' | 'interact',
    _origin?: string
  ): Promise<void> {
    // No-op - tokens not implemented
  }

  /**
   * Revoke a token
   * Note: Stubbed - no-op since no tokens exist
   */
  async revokeToken(
    tokenId: string,
    revokedBy: string,
    reason?: string
  ): Promise<void> {
    log.warn(`[EmbedToken] revokeToken called but widgetEmbedToken model not implemented`, {
      tokenId,
      revokedBy,
      reason,
    });
  }

  /**
   * Get tokens for a purchaser
   * Note: Stubbed - returns empty array since no tokens exist
   */
  async getTokensForPurchaser(_purchaserId: string): Promise<unknown[]> {
    return [];
  }

  /**
   * Get tokens for a creator's widgets
   * Note: Stubbed - returns empty array since no tokens exist
   */
  async getTokensForCreator(_creatorId: string): Promise<unknown[]> {
    return [];
  }

  /**
   * Get token by ID
   * Note: Stubbed - returns null since no tokens exist
   */
  async getToken(_tokenId: string): Promise<unknown | null> {
    return null;
  }

  /**
   * Update token settings
   * Note: Stubbed - returns null since no tokens exist
   */
  async updateToken(
    _tokenId: string,
    _updates: {
      allowedOrigins?: string[];
      mode?: 'view' | 'interact' | 'full';
      showBranding?: boolean;
      theme?: string;
      rateLimitRequests?: number;
      rateLimitWindowMs?: number;
      customConfig?: Record<string, unknown>;
    }
  ): Promise<unknown | null> {
    return null;
  }

  /**
   * Cleanup expired tokens
   * Note: Stubbed - returns 0 since no tokens exist
   */
  async cleanupExpiredTokens(): Promise<number> {
    return 0;
  }
}

// =============================================================================
// Singleton Instance
// =============================================================================

let serviceInstance: EmbedTokenService | null = null;

export function getEmbedTokenService(): EmbedTokenService {
  if (!serviceInstance) {
    serviceInstance = new EmbedTokenService();
  }
  return serviceInstance;
}

export const embedTokenService = new EmbedTokenService();

export default EmbedTokenService;
