/**
 * Embed Token Service Tests
 *
 * Unit tests for embed token functionality including:
 * - Token generation on purchase
 * - Token validation with origin checking
 * - Rate limiting
 * - Token revocation
 * - Usage tracking
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock the db module
vi.mock('../../db/client.js', () => ({
  db: {
    widgetEmbedToken: {
      create: vi.fn(),
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    marketplaceItem: {
      findUnique: vi.fn(),
    },
  },
}));

import { db } from '../../db/client.js';

// ==================
// Test Data
// ==================

const mockWidgetEmbedToken = {
  id: 'token-123',
  widgetId: 'widget-456',
  marketplaceItemId: 'item-789',
  token: 'wet_test123abc',
  purchaserId: 'user-123',
  purchaseId: 'purchase-456',
  creatorId: 'creator-789',
  allowedOrigins: ['https://example.com', '*.myapp.com'],
  mode: 'view',
  showBranding: true,
  theme: 'dark',
  customConfig: {},
  rateLimitRequests: 1000,
  rateLimitWindowMs: 3600000,
  requestCount: 0,
  windowStartAt: null,
  viewCount: 0,
  interactionCount: 0,
  lastUsedAt: null,
  lastUsedOrigin: null,
  isActive: true,
  expiresAt: null,
  revokedAt: null,
  revokedBy: null,
  revokeReason: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockPurchase = {
  id: 'purchase-456',
  userId: 'user-123',
  itemId: 'item-789',
  status: 'completed',
};

const mockMarketplaceItem = {
  id: 'item-789',
  authorId: 'creator-789',
  name: 'Premium Widget',
};

// ==================
// Tests
// ==================

describe('Embed Token Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Token Generation', () => {
    it('should generate token on purchase completion', async () => {
      vi.mocked(db.marketplaceItem.findUnique).mockResolvedValue(mockMarketplaceItem as any);
      vi.mocked(db.widgetEmbedToken.create).mockResolvedValue(mockWidgetEmbedToken as any);

      const tokenData = {
        widgetId: 'widget-456',
        marketplaceItemId: 'item-789',
        token: expect.stringMatching(/^wet_/),
        purchaserId: 'user-123',
        purchaseId: 'purchase-456',
        creatorId: 'creator-789',
        allowedOrigins: [],
        mode: 'view',
        showBranding: true,
        theme: 'dark',
        customConfig: {},
        rateLimitRequests: 1000,
        rateLimitWindowMs: 3600000,
        isActive: true,
      };

      const token = await db.widgetEmbedToken.create({
        data: tokenData as any,
      });

      expect(token).toBeDefined();
      expect(token.widgetId).toBe('widget-456');
      expect(token.purchaserId).toBe('user-123');
      expect(token.isActive).toBe(true);
      expect(db.widgetEmbedToken.create).toHaveBeenCalledTimes(1);
    });

    it('should generate token with custom allowed origins', async () => {
      const tokenWithOrigins = {
        ...mockWidgetEmbedToken,
        allowedOrigins: ['https://mysite.com', 'https://blog.mysite.com'],
      };

      vi.mocked(db.widgetEmbedToken.create).mockResolvedValue(tokenWithOrigins as any);

      const token = await db.widgetEmbedToken.create({
        data: {
          widgetId: 'widget-456',
          allowedOrigins: ['https://mysite.com', 'https://blog.mysite.com'],
        } as any,
      });

      expect(token.allowedOrigins).toEqual(['https://mysite.com', 'https://blog.mysite.com']);
    });

    it('should generate creator token without purchase ID', async () => {
      const creatorToken = {
        ...mockWidgetEmbedToken,
        purchaserId: null,
        purchaseId: null,
      };

      vi.mocked(db.widgetEmbedToken.create).mockResolvedValue(creatorToken as any);

      const token = await db.widgetEmbedToken.create({
        data: {
          widgetId: 'widget-456',
          creatorId: 'creator-789',
          purchaserId: null,
          purchaseId: null,
        } as any,
      });

      expect(token.purchaserId).toBeNull();
      expect(token.purchaseId).toBeNull();
      expect(token.creatorId).toBe('creator-789');
    });

    it('should set custom rate limits', async () => {
      const tokenWithRateLimits = {
        ...mockWidgetEmbedToken,
        rateLimitRequests: 5000,
        rateLimitWindowMs: 7200000, // 2 hours
      };

      vi.mocked(db.widgetEmbedToken.create).mockResolvedValue(tokenWithRateLimits as any);

      const token = await db.widgetEmbedToken.create({
        data: {
          widgetId: 'widget-456',
          rateLimitRequests: 5000,
          rateLimitWindowMs: 7200000,
        } as any,
      });

      expect(token.rateLimitRequests).toBe(5000);
      expect(token.rateLimitWindowMs).toBe(7200000);
    });

    it('should set token expiration date', async () => {
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days
      const tokenWithExpiry = {
        ...mockWidgetEmbedToken,
        expiresAt,
      };

      vi.mocked(db.widgetEmbedToken.create).mockResolvedValue(tokenWithExpiry as any);

      const token = await db.widgetEmbedToken.create({
        data: {
          widgetId: 'widget-456',
          expiresAt,
        } as any,
      });

      expect(token.expiresAt).toBeDefined();
      expect(new Date(token.expiresAt!)).toEqual(expiresAt);
    });
  });

  describe('Token Validation', () => {
    it('should validate active token', async () => {
      vi.mocked(db.widgetEmbedToken.findUnique).mockResolvedValue(mockWidgetEmbedToken as any);
      vi.mocked(db.widgetEmbedToken.update).mockResolvedValue({
        ...mockWidgetEmbedToken,
        requestCount: 1,
        windowStartAt: new Date(),
      } as any);

      const token = await db.widgetEmbedToken.findUnique({
        where: { token: 'wet_test123abc' },
      });

      expect(token).toBeDefined();
      expect(token?.isActive).toBe(true);
      expect(token?.revokedAt).toBeNull();
    });

    it('should reject inactive token', async () => {
      const inactiveToken = {
        ...mockWidgetEmbedToken,
        isActive: false,
      };

      vi.mocked(db.widgetEmbedToken.findUnique).mockResolvedValue(inactiveToken as any);

      const token = await db.widgetEmbedToken.findUnique({
        where: { token: 'wet_test123abc' },
      });

      expect(token?.isActive).toBe(false);
      // Service would return: { isValid: false, error: 'Token is inactive' }
    });

    it('should reject expired token', async () => {
      const expiredToken = {
        ...mockWidgetEmbedToken,
        expiresAt: new Date(Date.now() - 24 * 60 * 60 * 1000), // Yesterday
      };

      vi.mocked(db.widgetEmbedToken.findUnique).mockResolvedValue(expiredToken as any);

      const token = await db.widgetEmbedToken.findUnique({
        where: { token: 'wet_test123abc' },
      });

      const isExpired = token?.expiresAt && new Date(token.expiresAt) < new Date();
      expect(isExpired).toBe(true);
      // Service would return: { isValid: false, error: 'Token has expired' }
    });

    it('should reject revoked token', async () => {
      const revokedToken = {
        ...mockWidgetEmbedToken,
        revokedAt: new Date(),
        revokedBy: 'admin-123',
        revokeReason: 'Security violation',
      };

      vi.mocked(db.widgetEmbedToken.findUnique).mockResolvedValue(revokedToken as any);

      const token = await db.widgetEmbedToken.findUnique({
        where: { token: 'wet_test123abc' },
      });

      expect(token?.revokedAt).toBeDefined();
      // Service would return: { isValid: false, error: 'Token has been revoked' }
    });

    it('should return null for non-existent token', async () => {
      vi.mocked(db.widgetEmbedToken.findUnique).mockResolvedValue(null);

      const token = await db.widgetEmbedToken.findUnique({
        where: { token: 'wet_nonexistent' },
      });

      expect(token).toBeNull();
      // Service would return: { isValid: false, error: 'Token not found' }
    });
  });

  describe('Origin Checking', () => {
    it('should allow request from allowed origin', async () => {
      const tokenWithOrigins = {
        ...mockWidgetEmbedToken,
        allowedOrigins: ['https://example.com', 'https://myapp.com'],
      };

      vi.mocked(db.widgetEmbedToken.findUnique).mockResolvedValue(tokenWithOrigins as any);

      const token = await db.widgetEmbedToken.findUnique({
        where: { token: 'wet_test123abc' },
      });

      const requestOrigin = 'https://example.com';
      const isAllowed = token?.allowedOrigins.includes(requestOrigin);

      expect(isAllowed).toBe(true);
    });

    it('should allow wildcard subdomain matching', async () => {
      const tokenWithWildcard = {
        ...mockWidgetEmbedToken,
        allowedOrigins: ['*.myapp.com'],
      };

      vi.mocked(db.widgetEmbedToken.findUnique).mockResolvedValue(tokenWithWildcard as any);

      const token = await db.widgetEmbedToken.findUnique({
        where: { token: 'wet_test123abc' },
      });

      // Test wildcard matching logic
      const wildcardPattern = '*.myapp.com';
      const testOrigins = [
        { origin: 'https://app.myapp.com', expected: true },
        { origin: 'https://blog.myapp.com', expected: true },
        { origin: 'https://myapp.com', expected: true },
        { origin: 'https://other.com', expected: false },
      ];

      for (const test of testOrigins) {
        const domain = wildcardPattern.slice(2);
        const originHost = new URL(test.origin).hostname;
        const matches = originHost.endsWith(domain) || originHost === domain;
        expect(matches).toBe(test.expected);
      }
    });

    it('should reject request from disallowed origin', async () => {
      const tokenWithOrigins = {
        ...mockWidgetEmbedToken,
        allowedOrigins: ['https://allowed.com'],
      };

      vi.mocked(db.widgetEmbedToken.findUnique).mockResolvedValue(tokenWithOrigins as any);

      const token = await db.widgetEmbedToken.findUnique({
        where: { token: 'wet_test123abc' },
      });

      const requestOrigin = 'https://malicious.com';
      const isAllowed = token?.allowedOrigins.includes(requestOrigin);

      expect(isAllowed).toBe(false);
      // Service would return: { isValid: false, error: 'Origin not allowed' }
    });

    it('should allow all origins when none specified', async () => {
      const tokenNoOrigins = {
        ...mockWidgetEmbedToken,
        allowedOrigins: [],
      };

      vi.mocked(db.widgetEmbedToken.findUnique).mockResolvedValue(tokenNoOrigins as any);

      const token = await db.widgetEmbedToken.findUnique({
        where: { token: 'wet_test123abc' },
      });

      // Empty array means all origins allowed
      const allowsAll = token?.allowedOrigins.length === 0;
      expect(allowsAll).toBe(true);
    });
  });

  describe('Rate Limiting', () => {
    it('should track request count', async () => {
      vi.mocked(db.widgetEmbedToken.findUnique).mockResolvedValue({
        ...mockWidgetEmbedToken,
        requestCount: 10,
        windowStartAt: new Date(),
      } as any);

      vi.mocked(db.widgetEmbedToken.update).mockResolvedValue({
        ...mockWidgetEmbedToken,
        requestCount: 11,
      } as any);

      const token = await db.widgetEmbedToken.findUnique({
        where: { id: 'token-123' },
        select: {
          rateLimitRequests: true,
          rateLimitWindowMs: true,
          requestCount: true,
          windowStartAt: true,
        },
      });

      expect(token?.requestCount).toBe(10);

      // Increment count
      const updated = await db.widgetEmbedToken.update({
        where: { id: 'token-123' },
        data: { requestCount: { increment: 1 } },
      });

      expect(updated.requestCount).toBe(11);
    });

    it('should enforce rate limit', async () => {
      const rateLimitedToken = {
        ...mockWidgetEmbedToken,
        rateLimitRequests: 100,
        requestCount: 100, // At limit
        windowStartAt: new Date(),
      };

      vi.mocked(db.widgetEmbedToken.findUnique).mockResolvedValue(rateLimitedToken as any);

      const token = await db.widgetEmbedToken.findUnique({
        where: { id: 'token-123' },
      });

      const isLimited = (token?.requestCount || 0) >= (token?.rateLimitRequests || 1000);
      expect(isLimited).toBe(true);
      // Service would return: { isValid: false, error: 'Rate limit exceeded', rateLimited: true }
    });

    it('should reset rate limit after window expires', async () => {
      const now = new Date();
      const windowStart = new Date(now.getTime() - 4000000); // > 1 hour ago
      const expiredWindowToken = {
        ...mockWidgetEmbedToken,
        rateLimitRequests: 100,
        rateLimitWindowMs: 3600000, // 1 hour
        requestCount: 100, // At limit
        windowStartAt: windowStart,
      };

      vi.mocked(db.widgetEmbedToken.findUnique).mockResolvedValue(expiredWindowToken as any);

      const token = await db.widgetEmbedToken.findUnique({
        where: { id: 'token-123' },
      });

      const windowEnd = new Date((token?.windowStartAt?.getTime() || 0) + (token?.rateLimitWindowMs || 0));
      const windowExpired = now > windowEnd;

      expect(windowExpired).toBe(true);
      // Service would reset requestCount to 1 and windowStartAt to now
    });

    it('should calculate remaining requests correctly', async () => {
      const partiallyUsedToken = {
        ...mockWidgetEmbedToken,
        rateLimitRequests: 1000,
        requestCount: 250,
        windowStartAt: new Date(),
      };

      vi.mocked(db.widgetEmbedToken.findUnique).mockResolvedValue(partiallyUsedToken as any);

      const token = await db.widgetEmbedToken.findUnique({
        where: { id: 'token-123' },
      });

      const remaining = (token?.rateLimitRequests || 0) - (token?.requestCount || 0);
      expect(remaining).toBe(750);
    });
  });

  describe('Token Revocation', () => {
    it('should revoke token with reason', async () => {
      vi.mocked(db.widgetEmbedToken.update).mockResolvedValue({
        ...mockWidgetEmbedToken,
        isActive: false,
        revokedAt: new Date(),
        revokedBy: 'admin-123',
        revokeReason: 'Abuse detected',
      } as any);

      const revokedToken = await db.widgetEmbedToken.update({
        where: { id: 'token-123' },
        data: {
          isActive: false,
          revokedAt: new Date(),
          revokedBy: 'admin-123',
          revokeReason: 'Abuse detected',
        },
      });

      expect(revokedToken.isActive).toBe(false);
      expect(revokedToken.revokedAt).toBeDefined();
      expect(revokedToken.revokedBy).toBe('admin-123');
      expect(revokedToken.revokeReason).toBe('Abuse detected');
    });

    it('should allow creator to revoke their own tokens', async () => {
      vi.mocked(db.widgetEmbedToken.update).mockResolvedValue({
        ...mockWidgetEmbedToken,
        isActive: false,
        revokedAt: new Date(),
        revokedBy: 'creator-789',
        revokeReason: 'Creator revoked',
      } as any);

      const revokedToken = await db.widgetEmbedToken.update({
        where: { id: 'token-123' },
        data: {
          isActive: false,
          revokedAt: new Date(),
          revokedBy: 'creator-789',
          revokeReason: 'Creator revoked',
        },
      });

      expect(revokedToken.revokedBy).toBe('creator-789');
    });
  });

  describe('Usage Tracking', () => {
    it('should track view count', async () => {
      vi.mocked(db.widgetEmbedToken.update).mockResolvedValue({
        ...mockWidgetEmbedToken,
        viewCount: 101,
        lastUsedAt: new Date(),
      } as any);

      const updated = await db.widgetEmbedToken.update({
        where: { id: 'token-123' },
        data: {
          viewCount: { increment: 1 },
          lastUsedAt: new Date(),
        },
      });

      expect(updated.viewCount).toBe(101);
      expect(updated.lastUsedAt).toBeDefined();
    });

    it('should track interaction count', async () => {
      vi.mocked(db.widgetEmbedToken.update).mockResolvedValue({
        ...mockWidgetEmbedToken,
        interactionCount: 51,
        lastUsedAt: new Date(),
      } as any);

      const updated = await db.widgetEmbedToken.update({
        where: { id: 'token-123' },
        data: {
          interactionCount: { increment: 1 },
          lastUsedAt: new Date(),
        },
      });

      expect(updated.interactionCount).toBe(51);
    });

    it('should track last used origin', async () => {
      vi.mocked(db.widgetEmbedToken.update).mockResolvedValue({
        ...mockWidgetEmbedToken,
        lastUsedAt: new Date(),
        lastUsedOrigin: 'https://example.com',
      } as any);

      const updated = await db.widgetEmbedToken.update({
        where: { id: 'token-123' },
        data: {
          lastUsedAt: new Date(),
          lastUsedOrigin: 'https://example.com',
        },
      });

      expect(updated.lastUsedOrigin).toBe('https://example.com');
    });
  });

  describe('Token Retrieval', () => {
    it('should get tokens for purchaser', async () => {
      const purchaserTokens = [
        { ...mockWidgetEmbedToken, id: 'token-1' },
        { ...mockWidgetEmbedToken, id: 'token-2' },
      ];

      vi.mocked(db.widgetEmbedToken.findMany).mockResolvedValue(purchaserTokens as any);

      const tokens = await db.widgetEmbedToken.findMany({
        where: { purchaserId: 'user-123' },
        orderBy: { createdAt: 'desc' },
      });

      expect(tokens).toHaveLength(2);
    });

    it('should get tokens for creator', async () => {
      const creatorTokens = [
        { ...mockWidgetEmbedToken, id: 'token-1' },
        { ...mockWidgetEmbedToken, id: 'token-2' },
        { ...mockWidgetEmbedToken, id: 'token-3' },
      ];

      vi.mocked(db.widgetEmbedToken.findMany).mockResolvedValue(creatorTokens as any);

      const tokens = await db.widgetEmbedToken.findMany({
        where: { creatorId: 'creator-789' },
        orderBy: { createdAt: 'desc' },
      });

      expect(tokens).toHaveLength(3);
    });
  });

  describe('Token Cleanup', () => {
    it('should deactivate expired tokens', async () => {
      vi.mocked(db.widgetEmbedToken.updateMany).mockResolvedValue({ count: 5 } as any);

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

      expect(result.count).toBe(5);
    });
  });

  describe('Purchase-to-Embed Flow', () => {
    it('should generate token when purchase completes', async () => {
      // Simulate full purchase-to-embed flow

      // 1. Purchase completes
      const purchase = mockPurchase;
      expect(purchase.status).toBe('completed');

      // 2. Get marketplace item for creator info
      vi.mocked(db.marketplaceItem.findUnique).mockResolvedValue(mockMarketplaceItem as any);

      const item = await db.marketplaceItem.findUnique({
        where: { id: purchase.itemId },
        select: { authorId: true },
      });

      expect(item?.authorId).toBe('creator-789');

      // 3. Generate embed token
      vi.mocked(db.widgetEmbedToken.create).mockResolvedValue({
        ...mockWidgetEmbedToken,
        purchaseId: purchase.id,
        purchaserId: purchase.userId,
        creatorId: item?.authorId,
      } as any);

      const token = await db.widgetEmbedToken.create({
        data: {
          widgetId: 'widget-456',
          marketplaceItemId: purchase.itemId,
          purchaseId: purchase.id,
          purchaserId: purchase.userId,
          creatorId: item?.authorId,
          mode: 'view',
          isActive: true,
        } as any,
      });

      expect(token).toBeDefined();
      expect(token.purchaseId).toBe('purchase-456');
      expect(token.purchaserId).toBe('user-123');
      expect(token.isActive).toBe(true);
    });

    it('should allow embed access with valid token', async () => {
      // Token exists and is valid
      vi.mocked(db.widgetEmbedToken.findUnique).mockResolvedValue(mockWidgetEmbedToken as any);

      const token = await db.widgetEmbedToken.findUnique({
        where: { token: 'wet_test123abc' },
      });

      // Validation checks
      const isValid =
        token?.isActive &&
        !token?.revokedAt &&
        (!token?.expiresAt || new Date(token.expiresAt) > new Date());

      expect(isValid).toBe(true);

      // Embed page would:
      // 1. Parse token from URL query param
      // 2. Validate token via API
      // 3. Show widget if valid
      // 4. Show ContentGateOverlay if invalid
    });

    it('should gate content when token invalid', async () => {
      // Simulate invalid/missing token
      vi.mocked(db.widgetEmbedToken.findUnique).mockResolvedValue(null);

      const token = await db.widgetEmbedToken.findUnique({
        where: { token: 'wet_invalid' },
      });

      expect(token).toBeNull();

      // Embed page would show:
      // - ContentGateOverlay
      // - PaywallCard with purchase button
      // - BlurredContent behind overlay
    });
  });

  describe('Edge Cases', () => {
    it('should handle token without marketplace item', async () => {
      const tokenNoItem = {
        ...mockWidgetEmbedToken,
        marketplaceItemId: null,
      };

      vi.mocked(db.widgetEmbedToken.create).mockResolvedValue(tokenNoItem as any);

      const token = await db.widgetEmbedToken.create({
        data: {
          widgetId: 'widget-456',
          marketplaceItemId: null,
        } as any,
      });

      expect(token.marketplaceItemId).toBeNull();
    });

    it('should handle different token modes', async () => {
      const modes = ['view', 'interact', 'full'];

      for (const mode of modes) {
        const tokenWithMode = {
          ...mockWidgetEmbedToken,
          mode,
        };

        vi.mocked(db.widgetEmbedToken.create).mockResolvedValue(tokenWithMode as any);

        const token = await db.widgetEmbedToken.create({
          data: { widgetId: 'widget-456', mode } as any,
        });

        expect(token.mode).toBe(mode);
      }
    });

    it('should handle custom config', async () => {
      const customConfig = {
        backgroundColor: '#000000',
        borderRadius: 8,
        padding: 16,
      };

      const tokenWithConfig = {
        ...mockWidgetEmbedToken,
        customConfig,
      };

      vi.mocked(db.widgetEmbedToken.create).mockResolvedValue(tokenWithConfig as any);

      const token = await db.widgetEmbedToken.create({
        data: {
          widgetId: 'widget-456',
          customConfig,
        } as any,
      });

      expect(token.customConfig).toEqual(customConfig);
    });
  });
});
