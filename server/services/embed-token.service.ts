/**
 * StickerNest v2 - Embed Token Service
 *
 * Manages widget embed tokens for purchasers and creators.
 * Handles token generation, validation, rate limiting, and usage tracking.
 *
 * @version 1.0.0
 */

import crypto from 'crypto';
import { db } from '../db/client.js';
import { log } from '../utils/logger.js';
import type { Prisma } from '@prisma/client';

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
// Embed Token Service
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
   */
  async generatePurchaseToken(options: GenerateTokenOptions): Promise<GeneratedToken> {
    const {
      purchaseId,
      purchaserId,
      widgetId,
      marketplaceItemId,
      allowedOrigins = [],
      mode = 'view',
      expiresAt,
      rateLimitRequests = 1000,
      rateLimitWindowMs = 3600000, // 1 hour
      showBranding = true,
      theme = 'dark',
      customConfig = {},
    } = options;

    // Get the creator ID from the marketplace item
    let creatorId = purchaserId; // Default to purchaser if no item
    if (marketplaceItemId) {
      const item = await db.marketplaceItem.findUnique({
        where: { id: marketplaceItemId },
        select: { authorId: true },
      });
      if (item) {
        creatorId = item.authorId;
      }
    }

    const token = this.generateTokenString();

    const embedToken = await db.widgetEmbedToken.create({
      data: {
        widgetId,
        marketplaceItemId,
        token,
        purchaserId,
        purchaseId,
        creatorId,
        allowedOrigins,
        mode,
        showBranding,
        theme,
        customConfig: customConfig as Prisma.InputJsonValue,
        rateLimitRequests,
        rateLimitWindowMs,
        expiresAt,
        isActive: true,
      },
    });

    log.info(`[EmbedToken] Generated purchase token for widget ${widgetId}`, {
      tokenId: embedToken.id,
      purchaseId,
      purchaserId,
    });

    return {
      id: embedToken.id,
      token: embedToken.token,
      widgetId: embedToken.widgetId,
      mode: embedToken.mode,
      expiresAt: embedToken.expiresAt,
      createdAt: embedToken.createdAt,
    };
  }

  /**
   * Generate an embed token for a creator (for their own widgets)
   */
  async generateCreatorToken(options: CreatorTokenOptions): Promise<GeneratedToken> {
    const {
      widgetId,
      creatorId,
      marketplaceItemId,
      allowedOrigins = [],
      mode = 'view',
      expiresAt,
      rateLimitRequests = 1000,
      rateLimitWindowMs = 3600000,
      showBranding = true,
      theme = 'dark',
      customConfig = {},
    } = options;

    const token = this.generateTokenString();

    const embedToken = await db.widgetEmbedToken.create({
      data: {
        widgetId,
        marketplaceItemId,
        token,
        purchaserId: null,
        purchaseId: null,
        creatorId,
        allowedOrigins,
        mode,
        showBranding,
        theme,
        customConfig: customConfig as Prisma.InputJsonValue,
        rateLimitRequests,
        rateLimitWindowMs,
        expiresAt,
        isActive: true,
      },
    });

    log.info(`[EmbedToken] Generated creator token for widget ${widgetId}`, {
      tokenId: embedToken.id,
      creatorId,
    });

    return {
      id: embedToken.id,
      token: embedToken.token,
      widgetId: embedToken.widgetId,
      mode: embedToken.mode,
      expiresAt: embedToken.expiresAt,
      createdAt: embedToken.createdAt,
    };
  }

  /**
   * Validate a widget embed token
   */
  async validateToken(token: string, origin?: string): Promise<TokenValidation> {
    try {
      const embedToken = await db.widgetEmbedToken.findUnique({
        where: { token },
      });

      if (!embedToken) {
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
      if (!embedToken.isActive) {
        return {
          isValid: false,
          tokenId: embedToken.id,
          widgetId: embedToken.widgetId,
          mode: embedToken.mode,
          purchaserId: embedToken.purchaserId,
          creatorId: embedToken.creatorId,
          error: 'Token is inactive',
          rateLimited: false,
          remainingRequests: null,
        };
      }

      // Check if token is expired
      if (embedToken.expiresAt && embedToken.expiresAt < new Date()) {
        return {
          isValid: false,
          tokenId: embedToken.id,
          widgetId: embedToken.widgetId,
          mode: embedToken.mode,
          purchaserId: embedToken.purchaserId,
          creatorId: embedToken.creatorId,
          error: 'Token has expired',
          rateLimited: false,
          remainingRequests: null,
        };
      }

      // Check if token has been revoked
      if (embedToken.revokedAt) {
        return {
          isValid: false,
          tokenId: embedToken.id,
          widgetId: embedToken.widgetId,
          mode: embedToken.mode,
          purchaserId: embedToken.purchaserId,
          creatorId: embedToken.creatorId,
          error: 'Token has been revoked',
          rateLimited: false,
          remainingRequests: null,
        };
      }

      // Check origin restrictions
      if (origin && embedToken.allowedOrigins.length > 0) {
        const isOriginAllowed = this.isOriginAllowed(origin, embedToken.allowedOrigins);
        if (!isOriginAllowed) {
          return {
            isValid: false,
            tokenId: embedToken.id,
            widgetId: embedToken.widgetId,
            mode: embedToken.mode,
            purchaserId: embedToken.purchaserId,
            creatorId: embedToken.creatorId,
            error: 'Origin not allowed',
            rateLimited: false,
            remainingRequests: null,
          };
        }
      }

      // Check rate limit
      const rateLimitStatus = await this.checkRateLimit(embedToken.id);

      return {
        isValid: !rateLimitStatus.limited,
        tokenId: embedToken.id,
        widgetId: embedToken.widgetId,
        mode: embedToken.mode,
        purchaserId: embedToken.purchaserId,
        creatorId: embedToken.creatorId,
        error: rateLimitStatus.limited ? 'Rate limit exceeded' : null,
        rateLimited: rateLimitStatus.limited,
        remainingRequests: rateLimitStatus.remaining,
      };
    } catch (error) {
      log.error('[EmbedToken] Validation error:', error as Error);
      return {
        isValid: false,
        tokenId: null,
        widgetId: null,
        mode: null,
        purchaserId: null,
        creatorId: null,
        error: 'Validation failed',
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
   */
  async checkRateLimit(tokenId: string): Promise<RateLimitStatus> {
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

    // Check if window has expired
    if (now > windowEnd) {
      // Reset the window
      await db.widgetEmbedToken.update({
        where: { id: tokenId },
        data: {
          requestCount: 1,
          windowStartAt: now,
        },
      });

      return {
        limited: false,
        remaining: token.rateLimitRequests - 1,
        resetAt: new Date(now.getTime() + token.rateLimitWindowMs),
      };
    }

    // Check if limit exceeded
    if (token.requestCount >= token.rateLimitRequests) {
      return {
        limited: true,
        remaining: 0,
        resetAt: windowEnd,
      };
    }

    // Increment counter
    await db.widgetEmbedToken.update({
      where: { id: tokenId },
      data: {
        requestCount: { increment: 1 },
        windowStartAt: token.windowStartAt || now,
      },
    });

    return {
      limited: false,
      remaining: token.rateLimitRequests - token.requestCount - 1,
      resetAt: windowEnd,
    };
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
      const updateData: Prisma.WidgetEmbedTokenUpdateInput = {
        lastUsedAt: new Date(),
        lastUsedOrigin: origin,
      };

      if (eventType === 'view') {
        updateData.viewCount = { increment: 1 };
      } else if (eventType === 'interact') {
        updateData.interactionCount = { increment: 1 };
      }

      await db.widgetEmbedToken.update({
        where: { id: tokenId },
        data: updateData,
      });
    } catch (error) {
      // Non-critical, just log
      log.error('[EmbedToken] Failed to track usage:', error as Error);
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
    await db.widgetEmbedToken.update({
      where: { id: tokenId },
      data: {
        isActive: false,
        revokedAt: new Date(),
        revokedBy,
        revokeReason: reason,
      },
    });

    log.info(`[EmbedToken] Token revoked`, { tokenId, revokedBy, reason });
  }

  /**
   * Get tokens for a purchaser
   */
  async getTokensForPurchaser(purchaserId: string): Promise<any[]> {
    return db.widgetEmbedToken.findMany({
      where: { purchaserId },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Get tokens for a creator's widgets
   */
  async getTokensForCreator(creatorId: string): Promise<any[]> {
    return db.widgetEmbedToken.findMany({
      where: { creatorId },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Get token by ID
   */
  async getToken(tokenId: string): Promise<any | null> {
    return db.widgetEmbedToken.findUnique({
      where: { id: tokenId },
    });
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
  ): Promise<any> {
    const data: Prisma.WidgetEmbedTokenUpdateInput = {};

    if (updates.allowedOrigins !== undefined) {
      data.allowedOrigins = updates.allowedOrigins;
    }
    if (updates.mode !== undefined) {
      data.mode = updates.mode;
    }
    if (updates.showBranding !== undefined) {
      data.showBranding = updates.showBranding;
    }
    if (updates.theme !== undefined) {
      data.theme = updates.theme;
    }
    if (updates.rateLimitRequests !== undefined) {
      data.rateLimitRequests = updates.rateLimitRequests;
    }
    if (updates.rateLimitWindowMs !== undefined) {
      data.rateLimitWindowMs = updates.rateLimitWindowMs;
    }
    if (updates.customConfig !== undefined) {
      data.customConfig = updates.customConfig as Prisma.InputJsonValue;
    }

    return db.widgetEmbedToken.update({
      where: { id: tokenId },
      data,
    });
  }

  /**
   * Cleanup expired tokens
   */
  async cleanupExpiredTokens(): Promise<number> {
    const result = await db.widgetEmbedToken.updateMany({
      where: {
        isActive: true,
        expiresAt: {
          lt: new Date(),
        },
      },
      data: {
        isActive: false,
      },
    });

    if (result.count > 0) {
      log.info(`[EmbedToken] Deactivated ${result.count} expired tokens`);
    }

    return result.count;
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
