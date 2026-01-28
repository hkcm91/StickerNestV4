/**
 * StickerNest v2 - Embed Token Service
 *
 * Manages widget embed tokens for purchasers and creators.
 * Handles token generation, validation, rate limiting, and usage tracking.
 *
 * @version 2.0.0 - Now using database persistence
 */

import crypto from 'crypto';
import { db } from '../db/client.js';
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

export interface EmbedToken {
  id: string;
  widgetId: string;
  marketplaceItemId: string | null;
  token: string;
  purchaserId: string | null;
  purchaseId: string | null;
  creatorId: string;
  allowedOrigins: string[];
  mode: string;
  showBranding: boolean;
  theme: string;
  customConfig: Record<string, unknown>;
  rateLimitRequests: number;
  rateLimitWindowMs: number;
  requestCount: number;
  windowStartAt: Date | null;
  viewCount: number;
  interactionCount: number;
  lastUsedAt: Date | null;
  lastUsedOrigin: string | null;
  isActive: boolean;
  expiresAt: Date | null;
  revokedAt: Date | null;
  revokedBy: string | null;
  revokeReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

// =============================================================================
// Embed Token Service
// =============================================================================

class EmbedTokenService {
  /**
   * Generate a secure widget embed token string
   */
  private generateTokenString(): string {
    return `wet_${crypto.randomBytes(24).toString('base64url')}`;
  }

  /**
   * Generate an embed token for a purchase
   */
  async generatePurchaseToken(options: GenerateTokenOptions): Promise<GeneratedToken> {
    log.info('[EmbedToken] Generating purchase token', {
      purchaseId: options.purchaseId,
      widgetId: options.widgetId,
    });

    try {
      // Get the creator ID from the marketplace item or widget
      let creatorId = '';

      if (options.marketplaceItemId) {
        const item = await db.marketplaceItem.findUnique({
          where: { id: options.marketplaceItemId },
          select: { creatorId: true },
        });
        creatorId = item?.creatorId || options.purchaserId;
      } else {
        // Fallback: use purchaser as creator (for testing)
        creatorId = options.purchaserId;
      }

      const tokenString = this.generateTokenString();

      const token = await db.widgetEmbedToken.create({
        data: {
          widgetId: options.widgetId,
          marketplaceItemId: options.marketplaceItemId || null,
          token: tokenString,
          purchaserId: options.purchaserId,
          purchaseId: options.purchaseId,
          creatorId: creatorId,
          allowedOrigins: options.allowedOrigins || [],
          mode: options.mode || 'view',
          showBranding: options.showBranding ?? true,
          theme: options.theme || 'dark',
          customConfig: options.customConfig || {},
          rateLimitRequests: options.rateLimitRequests || 1000,
          rateLimitWindowMs: options.rateLimitWindowMs || 3600000,
          expiresAt: options.expiresAt || null,
          isActive: true,
        },
      });

      log.info('[EmbedToken] Purchase token created', { tokenId: token.id });

      return {
        id: token.id,
        token: token.token,
        widgetId: token.widgetId,
        mode: token.mode,
        expiresAt: token.expiresAt,
        createdAt: token.createdAt,
      };
    } catch (error) {
      log.error('[EmbedToken] Failed to generate purchase token', { error });
      throw error;
    }
  }

  /**
   * Generate an embed token for a creator (for their own widgets)
   */
  async generateCreatorToken(options: CreatorTokenOptions): Promise<GeneratedToken> {
    log.info('[EmbedToken] Generating creator token', {
      creatorId: options.creatorId,
      widgetId: options.widgetId,
    });

    try {
      const tokenString = this.generateTokenString();

      const token = await db.widgetEmbedToken.create({
        data: {
          widgetId: options.widgetId,
          marketplaceItemId: options.marketplaceItemId || null,
          token: tokenString,
          purchaserId: null,
          purchaseId: null,
          creatorId: options.creatorId,
          allowedOrigins: options.allowedOrigins || [],
          mode: options.mode || 'full',
          showBranding: options.showBranding ?? false,
          theme: options.theme || 'dark',
          customConfig: options.customConfig || {},
          rateLimitRequests: options.rateLimitRequests || 10000,
          rateLimitWindowMs: options.rateLimitWindowMs || 3600000,
          expiresAt: options.expiresAt || null,
          isActive: true,
        },
      });

      log.info('[EmbedToken] Creator token created', { tokenId: token.id });

      return {
        id: token.id,
        token: token.token,
        widgetId: token.widgetId,
        mode: token.mode,
        expiresAt: token.expiresAt,
        createdAt: token.createdAt,
      };
    } catch (error) {
      log.error('[EmbedToken] Failed to generate creator token', { error });
      throw error;
    }
  }

  /**
   * Validate a widget embed token
   */
  async validateToken(tokenString: string, origin?: string): Promise<TokenValidation> {
    try {
      const token = await db.widgetEmbedToken.findUnique({
        where: { token: tokenString },
      });

      if (!token) {
        return {
          isValid: false,
          tokenId: null,
          widgetId: null,
          mode: null,
          purchaserId: null,
          creatorId: null,
          error: 'Token not found',
          rateLimited: false,
          remainingRequests: null,
        };
      }

      // Check if token is active
      if (!token.isActive) {
        return {
          isValid: false,
          tokenId: token.id,
          widgetId: token.widgetId,
          mode: token.mode,
          purchaserId: token.purchaserId,
          creatorId: token.creatorId,
          error: 'Token is inactive',
          rateLimited: false,
          remainingRequests: null,
        };
      }

      // Check if token is revoked
      if (token.revokedAt) {
        return {
          isValid: false,
          tokenId: token.id,
          widgetId: token.widgetId,
          mode: token.mode,
          purchaserId: token.purchaserId,
          creatorId: token.creatorId,
          error: 'Token has been revoked',
          rateLimited: false,
          remainingRequests: null,
        };
      }

      // Check expiration
      if (token.expiresAt && token.expiresAt < new Date()) {
        return {
          isValid: false,
          tokenId: token.id,
          widgetId: token.widgetId,
          mode: token.mode,
          purchaserId: token.purchaserId,
          creatorId: token.creatorId,
          error: 'Token has expired',
          rateLimited: false,
          remainingRequests: null,
        };
      }

      // Check origin if provided
      if (origin && token.allowedOrigins.length > 0) {
        if (!this.isOriginAllowed(origin, token.allowedOrigins)) {
          return {
            isValid: false,
            tokenId: token.id,
            widgetId: token.widgetId,
            mode: token.mode,
            purchaserId: token.purchaserId,
            creatorId: token.creatorId,
            error: 'Origin not allowed',
            rateLimited: false,
            remainingRequests: null,
          };
        }
      }

      // Check rate limit
      const rateLimit = await this.checkRateLimit(token.id);
      if (rateLimit.limited) {
        return {
          isValid: false,
          tokenId: token.id,
          widgetId: token.widgetId,
          mode: token.mode,
          purchaserId: token.purchaserId,
          creatorId: token.creatorId,
          error: 'Rate limit exceeded',
          rateLimited: true,
          remainingRequests: rateLimit.remaining,
        };
      }

      return {
        isValid: true,
        tokenId: token.id,
        widgetId: token.widgetId,
        mode: token.mode,
        purchaserId: token.purchaserId,
        creatorId: token.creatorId,
        error: null,
        rateLimited: false,
        remainingRequests: rateLimit.remaining,
      };
    } catch (error) {
      log.error('[EmbedToken] Failed to validate token', { error });
      return {
        isValid: false,
        tokenId: null,
        widgetId: null,
        mode: null,
        purchaserId: null,
        creatorId: null,
        error: 'Token validation failed',
        rateLimited: false,
        remainingRequests: null,
      };
    }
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
        try {
          const originHost = new URL(origin).hostname;
          return originHost.endsWith(domain) || originHost === domain;
        } catch {
          return false;
        }
      }
      // Exact match or with protocol
      try {
        return (
          origin === allowed ||
          origin === `https://${allowed}` ||
          origin === `http://${allowed}` ||
          new URL(origin).hostname === allowed
        );
      } catch {
        return false;
      }
    });
  }

  /**
   * Check rate limit for a token
   */
  async checkRateLimit(tokenId: string): Promise<RateLimitStatus> {
    try {
      const token = await db.widgetEmbedToken.findUnique({
        where: { id: tokenId },
        select: {
          rateLimitRequests: true,
          rateLimitWindowMs: true,
          requestCount: true,
          windowStartAt: true,
        },
      });

      if (!token) {
        return {
          limited: true,
          remaining: 0,
          resetAt: new Date(),
        };
      }

      const now = new Date();
      const windowStart = token.windowStartAt || now;
      const windowEnd = new Date(windowStart.getTime() + token.rateLimitWindowMs);

      // Check if we're in a new window
      if (now > windowEnd) {
        // Reset the window
        await db.widgetEmbedToken.update({
          where: { id: tokenId },
          data: {
            requestCount: 0,
            windowStartAt: now,
          },
        });
        return {
          limited: false,
          remaining: token.rateLimitRequests,
          resetAt: new Date(now.getTime() + token.rateLimitWindowMs),
        };
      }

      const remaining = Math.max(0, token.rateLimitRequests - token.requestCount);

      return {
        limited: remaining === 0,
        remaining,
        resetAt: windowEnd,
      };
    } catch (error) {
      log.error('[EmbedToken] Failed to check rate limit', { error });
      return {
        limited: false,
        remaining: 1000,
        resetAt: new Date(Date.now() + 3600000),
      };
    }
  }

  /**
   * Track token usage
   */
  async trackUsage(
    tokenId: string,
    eventType: 'view' | 'interact',
    origin?: string
  ): Promise<void> {
    try {
      const updateData: Record<string, unknown> = {
        lastUsedAt: new Date(),
        requestCount: { increment: 1 },
      };

      if (origin) {
        updateData.lastUsedOrigin = origin;
      }

      if (eventType === 'view') {
        updateData.viewCount = { increment: 1 };
      } else {
        updateData.interactionCount = { increment: 1 };
      }

      await db.widgetEmbedToken.update({
        where: { id: tokenId },
        data: updateData,
      });
    } catch (error) {
      log.error('[EmbedToken] Failed to track usage', { error, tokenId });
    }
  }

  /**
   * Revoke a token
   */
  async revokeToken(
    tokenId: string,
    revokedBy: string,
    reason?: string
  ): Promise<void> {
    log.info('[EmbedToken] Revoking token', { tokenId, revokedBy, reason });

    try {
      await db.widgetEmbedToken.update({
        where: { id: tokenId },
        data: {
          isActive: false,
          revokedAt: new Date(),
          revokedBy: revokedBy,
          revokeReason: reason || null,
        },
      });
    } catch (error) {
      log.error('[EmbedToken] Failed to revoke token', { error, tokenId });
      throw error;
    }
  }

  /**
   * Get tokens for a purchaser
   */
  async getTokensForPurchaser(purchaserId: string): Promise<EmbedToken[]> {
    try {
      const tokens = await db.widgetEmbedToken.findMany({
        where: {
          purchaserId: purchaserId,
          isActive: true,
          revokedAt: null,
        },
        orderBy: { createdAt: 'desc' },
      });
      return tokens as unknown as EmbedToken[];
    } catch (error) {
      log.error('[EmbedToken] Failed to get tokens for purchaser', { error });
      return [];
    }
  }

  /**
   * Get tokens for a creator's widgets
   */
  async getTokensForCreator(creatorId: string): Promise<EmbedToken[]> {
    try {
      const tokens = await db.widgetEmbedToken.findMany({
        where: {
          creatorId: creatorId,
        },
        orderBy: { createdAt: 'desc' },
      });
      return tokens as unknown as EmbedToken[];
    } catch (error) {
      log.error('[EmbedToken] Failed to get tokens for creator', { error });
      return [];
    }
  }

  /**
   * Get token by ID
   */
  async getToken(tokenId: string): Promise<EmbedToken | null> {
    try {
      const token = await db.widgetEmbedToken.findUnique({
        where: { id: tokenId },
      });
      return token as unknown as EmbedToken | null;
    } catch (error) {
      log.error('[EmbedToken] Failed to get token', { error });
      return null;
    }
  }

  /**
   * Get token by token string
   */
  async getTokenByString(tokenString: string): Promise<EmbedToken | null> {
    try {
      const token = await db.widgetEmbedToken.findUnique({
        where: { token: tokenString },
      });
      return token as unknown as EmbedToken | null;
    } catch (error) {
      log.error('[EmbedToken] Failed to get token by string', { error });
      return null;
    }
  }

  /**
   * Update token settings
   */
  async updateToken(
    tokenId: string,
    updates: {
      allowedOrigins?: string[];
      mode?: 'view' | 'interact' | 'full';
      showBranding?: boolean;
      theme?: string;
      rateLimitRequests?: number;
      rateLimitWindowMs?: number;
      customConfig?: Record<string, unknown>;
    }
  ): Promise<EmbedToken | null> {
    try {
      const token = await db.widgetEmbedToken.update({
        where: { id: tokenId },
        data: updates,
      });
      return token as unknown as EmbedToken;
    } catch (error) {
      log.error('[EmbedToken] Failed to update token', { error });
      return null;
    }
  }

  /**
   * Get tokens for a specific purchase
   */
  async getTokensForPurchase(purchaseId: string): Promise<EmbedToken[]> {
    try {
      const tokens = await db.widgetEmbedToken.findMany({
        where: {
          purchaseId: purchaseId,
          isActive: true,
        },
        orderBy: { createdAt: 'desc' },
      });
      return tokens as unknown as EmbedToken[];
    } catch (error) {
      log.error('[EmbedToken] Failed to get tokens for purchase', { error });
      return [];
    }
  }

  /**
   * Cleanup expired tokens
   */
  async cleanupExpiredTokens(): Promise<number> {
    try {
      const result = await db.widgetEmbedToken.updateMany({
        where: {
          expiresAt: {
            lt: new Date(),
          },
          isActive: true,
        },
        data: {
          isActive: false,
        },
      });
      log.info('[EmbedToken] Cleaned up expired tokens', { count: result.count });
      return result.count;
    } catch (error) {
      log.error('[EmbedToken] Failed to cleanup expired tokens', { error });
      return 0;
    }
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
