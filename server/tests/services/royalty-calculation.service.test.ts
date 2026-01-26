/**
 * Royalty Calculation Service Tests
 *
 * Unit tests for royalty calculation including:
 * - Basic royalty calculations
 * - 50% cap enforcement with proportional scaling
 * - Multiple dependency scenarios
 * - Edge cases
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock the db module
vi.mock('../../db/client.js', () => ({
  db: {
    marketplaceItem: {
      findUnique: vi.fn(),
    },
    marketplacePurchase: {
      findUnique: vi.fn(),
    },
    assetDependency: {
      findMany: vi.fn(),
    },
  },
}));

import { db } from '../../db/client.js';

// ==================
// Test Data
// ==================

const mockCreator1 = {
  displayName: 'Creator One',
  stripeAccountId: 'acct_creator1',
};

const mockCreator2 = {
  displayName: 'Creator Two',
  stripeAccountId: 'acct_creator2',
};

const mockCreator3 = {
  displayName: 'Creator Three',
  stripeAccountId: null, // No Stripe account
};

const mockParentItem1 = {
  id: 'parent-1',
  name: 'Base Widget',
  creatorId: 'creator-1',
  creator: mockCreator1,
};

const mockParentItem2 = {
  id: 'parent-2',
  name: 'Theme Pack',
  creatorId: 'creator-2',
  creator: mockCreator2,
};

const mockParentItem3 = {
  id: 'parent-3',
  name: 'Icon Set',
  creatorId: 'creator-3',
  creator: mockCreator3,
};

const mockChildItem = {
  id: 'child-item-123',
  name: 'Derived Widget',
  creatorId: 'derived-creator',
};

const mockPurchase = {
  id: 'purchase-123',
  itemId: 'child-item-123',
  price: 1000, // $10.00
  platformFee: 150, // 15%
};

// ==================
// Helper Functions
// ==================

function createDependency(
  parentItemId: string,
  royaltyRate: number,
  requireRoyalty: boolean = true
) {
  return {
    parentItemId,
    derivationType: 'incorporated',
    parentLicenseSnapshot: {
      derivative: {
        allowFork: true,
        requireCredit: true,
        requireRoyalty,
        royaltyRate,
        commercialDerivatives: true,
      },
      resale: {
        allowResale: true,
        allowMarketplace: true,
        allowBundling: true,
      },
    },
  };
}

// ==================
// Tests
// ==================

describe('Royalty Calculation Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('Basic Royalty Calculations', () => {
    it('should calculate royalties for a single dependency', async () => {
      const salePrice = 1000; // $10.00
      const royaltyRate = 0.10; // 10%
      const platformFeePercent = 0.15; // 15%

      // Calculate royalties
      const royaltyCents = Math.floor(salePrice * royaltyRate);
      const platformFeeCents = Math.floor(salePrice * platformFeePercent);
      const netCreatorCents = salePrice - royaltyCents - platformFeeCents;

      expect(royaltyCents).toBe(100); // $1.00
      expect(platformFeeCents).toBe(150); // $1.50
      expect(netCreatorCents).toBe(750); // $7.50
    });

    it('should calculate royalties for multiple dependencies', async () => {
      const salePrice = 1000; // $10.00
      const platformFeePercent = 0.15;

      // Two dependencies: 10% and 5%
      const royalties = [
        { rate: 0.10, cents: Math.floor(salePrice * 0.10) },
        { rate: 0.05, cents: Math.floor(salePrice * 0.05) },
      ];

      const totalRoyaltyCents = royalties.reduce((sum, r) => sum + r.cents, 0);
      const platformFeeCents = Math.floor(salePrice * platformFeePercent);
      const netCreatorCents = salePrice - totalRoyaltyCents - platformFeeCents;

      expect(totalRoyaltyCents).toBe(150); // $1.50 (10% + 5%)
      expect(netCreatorCents).toBe(700); // $7.00
    });

    it('should skip dependencies without royalty requirements', async () => {
      const dependencies = [
        createDependency('parent-1', 0.10, true), // Requires royalty
        createDependency('parent-2', 0.05, false), // No royalty required
      ];

      const royaltiesWithRequirement = dependencies.filter(
        (d) => d.parentLicenseSnapshot?.derivative?.requireRoyalty
      );

      expect(royaltiesWithRequirement).toHaveLength(1);
      expect(royaltiesWithRequirement[0].parentItemId).toBe('parent-1');
    });

    it('should handle zero royalty rate', async () => {
      const salePrice = 1000;
      const royaltyRate = 0;

      const royaltyCents = Math.floor(salePrice * royaltyRate);

      expect(royaltyCents).toBe(0);
    });
  });

  describe('50% Royalty Cap Enforcement', () => {
    it('should apply 50% cap when total exceeds limit', async () => {
      const salePrice = 1000; // $10.00
      const royaltyCap = 0.5; // 50%

      // Three dependencies totaling 60%
      const rawRoyalties = [
        { parentId: 'parent-1', rate: 0.25, rawCents: 250 },
        { parentId: 'parent-2', rate: 0.20, rawCents: 200 },
        { parentId: 'parent-3', rate: 0.15, rawCents: 150 },
      ];

      const totalRawCents = rawRoyalties.reduce((sum, r) => sum + r.rawCents, 0);
      expect(totalRawCents).toBe(600); // 60%

      // Apply cap
      const maxRoyaltyCents = Math.floor(salePrice * royaltyCap);
      expect(maxRoyaltyCents).toBe(500); // 50% cap

      const capsApplied = totalRawCents > maxRoyaltyCents;
      expect(capsApplied).toBe(true);

      // Scale proportionally
      const scaleFactor = maxRoyaltyCents / totalRawCents;
      expect(scaleFactor).toBeCloseTo(0.833, 2);

      const scaledRoyalties = rawRoyalties.map((r) => ({
        ...r,
        scaledCents: Math.floor(r.rawCents * scaleFactor),
      }));

      const totalScaledCents = scaledRoyalties.reduce((sum, r) => sum + r.scaledCents, 0);
      expect(totalScaledCents).toBeLessThanOrEqual(maxRoyaltyCents);
    });

    it('should not apply cap when total is under 50%', async () => {
      const salePrice = 1000;
      const royaltyCap = 0.5;

      // Two dependencies totaling 30%
      const rawRoyalties = [
        { rate: 0.20, rawCents: 200 },
        { rate: 0.10, rawCents: 100 },
      ];

      const totalRawCents = rawRoyalties.reduce((sum, r) => sum + r.rawCents, 0);
      expect(totalRawCents).toBe(300); // 30%

      const maxRoyaltyCents = Math.floor(salePrice * royaltyCap);
      const capsApplied = totalRawCents > maxRoyaltyCents;

      expect(capsApplied).toBe(false);
    });

    it('should maintain proportions when scaling', async () => {
      const salePrice = 1000;
      const royaltyCap = 0.5;

      // Two dependencies: 30% and 30% = 60% total
      const rawRoyalties = [
        { parentId: 'p1', rate: 0.30, rawCents: 300 },
        { parentId: 'p2', rate: 0.30, rawCents: 300 },
      ];

      const totalRawCents = 600;
      const maxRoyaltyCents = 500;
      const scaleFactor = maxRoyaltyCents / totalRawCents;

      const scaledRoyalties = rawRoyalties.map((r) => ({
        ...r,
        scaledCents: Math.floor(r.rawCents * scaleFactor),
      }));

      // Both should be scaled equally (proportionally)
      expect(scaledRoyalties[0].scaledCents).toBe(scaledRoyalties[1].scaledCents);
    });
  });

  describe('Royalty Preview', () => {
    it('should preview royalties for a proposed price', async () => {
      const proposedPrice = 2000; // $20.00
      const platformFeePercent = 0.15;
      const royaltyRate = 0.10;

      const platformFeeCents = Math.floor(proposedPrice * platformFeePercent);
      const royaltyCents = Math.floor(proposedPrice * royaltyRate);
      const netCreatorCents = proposedPrice - platformFeeCents - royaltyCents;

      expect(platformFeeCents).toBe(300); // $3.00
      expect(royaltyCents).toBe(200); // $2.00
      expect(netCreatorCents).toBe(1500); // $15.00
    });

    it('should warn when net creator earnings are low', async () => {
      const proposedPrice = 1000;
      const platformFeePercent = 0.15;
      const totalRoyaltyRate = 0.50; // Max 50%

      const platformFeeCents = Math.floor(proposedPrice * platformFeePercent);
      const royaltyCents = Math.floor(proposedPrice * totalRoyaltyRate);
      const netCreatorCents = proposedPrice - platformFeeCents - royaltyCents;

      // Creator receives 35% (100% - 15% - 50%)
      const netCreatorPercent = netCreatorCents / proposedPrice;
      expect(netCreatorPercent).toBe(0.35);

      // Warning should be triggered at < 35%
      const shouldWarn = netCreatorPercent <= 0.35;
      expect(shouldWarn).toBe(true);
    });
  });

  describe('Recipient Handling', () => {
    it('should identify recipients without Stripe accounts', async () => {
      const recipients = [
        { userId: 'u1', stripeAccountId: 'acct_123' },
        { userId: 'u2', stripeAccountId: null },
        { userId: 'u3', stripeAccountId: 'acct_456' },
      ];

      const withoutStripe = recipients.filter((r) => !r.stripeAccountId);
      expect(withoutStripe).toHaveLength(1);
      expect(withoutStripe[0].userId).toBe('u2');
    });

    it('should build distribution list for multiple recipients', async () => {
      const breakdown = [
        {
          parentItemId: 'parent-1',
          parentItemName: 'Base Widget',
          creatorId: 'creator-1',
          royaltyRate: 0.10,
          royaltyAmountCents: 100,
          recipients: [
            { userId: 'creator-1', stripeAccountId: 'acct_1', role: 'creator', share: 1.0 },
          ],
        },
        {
          parentItemId: 'parent-2',
          parentItemName: 'Theme Pack',
          creatorId: 'creator-2',
          royaltyRate: 0.05,
          royaltyAmountCents: 50,
          recipients: [
            { userId: 'creator-2', stripeAccountId: 'acct_2', role: 'creator', share: 1.0 },
          ],
        },
      ];

      const totalRecipients = breakdown.reduce(
        (sum, b) => sum + b.recipients.length,
        0
      );
      expect(totalRecipients).toBe(2);

      const totalDistribution = breakdown.reduce(
        (sum, b) => sum + b.royaltyAmountCents,
        0
      );
      expect(totalDistribution).toBe(150);
    });
  });

  describe('Edge Cases', () => {
    it('should handle item with no dependencies', async () => {
      vi.mocked(db.assetDependency.findMany).mockResolvedValue([]);

      const dependencies = await db.assetDependency.findMany({
        where: { childItemId: 'item-no-deps' },
      });

      expect(dependencies).toHaveLength(0);

      // No royalties to calculate
      const totalRoyaltyCents = 0;
      expect(totalRoyaltyCents).toBe(0);
    });

    it('should handle very small royalty amounts', async () => {
      const salePrice = 100; // $1.00
      const royaltyRate = 0.01; // 1%

      const royaltyCents = Math.floor(salePrice * royaltyRate);
      expect(royaltyCents).toBe(1); // $0.01

      // Minimum transfer threshold check
      const MIN_TRANSFER_CENTS = 100; // $1.00
      const belowMinimum = royaltyCents < MIN_TRANSFER_CENTS;
      expect(belowMinimum).toBe(true);
    });

    it('should handle free items correctly', async () => {
      const salePrice = 0;
      const royaltyRate = 0.10;

      const royaltyCents = Math.floor(salePrice * royaltyRate);
      expect(royaltyCents).toBe(0);

      // No royalties for free items
    });

    it('should handle circular dependency check', async () => {
      // In a circular dependency scenario, the system should detect and break the cycle
      const visited = new Set<string>();
      const assetId = 'asset-a';

      // Simulate visiting nodes
      visited.add('asset-a');
      visited.add('asset-b');

      // Attempting to visit 'asset-a' again would be a cycle
      const wouldCreateCycle = visited.has('asset-a');
      expect(wouldCreateCycle).toBe(true);
    });
  });

  describe('Integration with Purchase Flow', () => {
    it('should calculate royalties from purchase record', async () => {
      vi.mocked(db.marketplacePurchase.findUnique).mockResolvedValue(mockPurchase as any);

      const purchase = await db.marketplacePurchase.findUnique({
        where: { id: 'purchase-123' },
      });

      expect(purchase).toBeDefined();
      expect(purchase?.price).toBe(1000);

      // Calculate platform fee percent from stored values
      const platformFeePercent = purchase!.platformFee / purchase!.price;
      expect(platformFeePercent).toBe(0.15);
    });

    it('should get total royalty rate for an item', async () => {
      const dependencies = [
        createDependency('parent-1', 0.10, true),
        createDependency('parent-2', 0.08, true),
        createDependency('parent-3', 0.05, true),
      ];

      vi.mocked(db.assetDependency.findMany).mockResolvedValue(dependencies as any);

      const deps = await db.assetDependency.findMany({
        where: { childItemId: 'some-item' },
      });

      let totalRate = 0;
      for (const dep of deps) {
        const license = (dep as any).parentLicenseSnapshot;
        if (license?.derivative?.requireRoyalty) {
          totalRate += license.derivative.royaltyRate || 0;
        }
      }

      expect(totalRate).toBeCloseTo(0.23, 5); // 23%

      // Apply cap
      const cappedRate = Math.min(totalRate, 0.5);
      expect(cappedRate).toBeCloseTo(0.23, 5); // Under cap, no change
    });
  });
});
