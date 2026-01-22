/**
 * StickerNest - Unified Commerce Policy Service
 *
 * Enforces consistent commerce policies across:
 * - Canvas Storefronts (creator-owned shops)
 * - StickerNest Marketplace (platform-wide)
 *
 * See /docs/UNIFIED_COMMERCE_POLICIES.md for full policy documentation.
 */

import { db } from '../db/client.js';
import { log } from '../utils/logger.js';
import { platformSettings } from '../config/stripe.js';

// ============================================================================
// CONFIGURATION
// ============================================================================

/** Platform fee tiers based on creator status */
export const PLATFORM_FEE_TIERS = {
  free: 0.15,        // 15% for free tier
  pro: 0.10,         // 10% for pro creators ($500+/mo OR pro subscription)
  partner: 0.05,     // 5% for partners ($5000+/mo, verified)
  enterprise: 0.03,  // 3% for enterprise (custom, negotiated)
} as const;

/** Stripe processing fees (passed to creator) */
export const STRIPE_FEE = {
  percentage: 0.029,  // 2.9%
  fixedCents: 30,     // $0.30
} as const;

/** Refund policy configuration */
export const REFUND_POLICY = {
  autoApprovalDays: 7,           // Full refund within 7 days if unused
  partialRefundDays: 30,         // 50% refund within 30 days
  partialRefundPercent: 0.5,     // 50%
  subscriptionGraceDays: 3,      // Full refund within 3 days for subscriptions
} as const;

/** Payout configuration */
export const PAYOUT_CONFIG = {
  minimumAmountCents: 1000,      // $10 minimum
  newCreatorHoldDays: 14,        // 14-day hold for new creators
  standardHoldDays: 7,           // 7-day hold for established creators
  highVolumeHoldDays: 2,         // 2-day hold for high-volume creators
  highVolumeThreshold: 500000,   // $5,000/month threshold
} as const;

/** Fraud detection thresholds */
export const FRAUD_THRESHOLDS = {
  maxFailedPaymentsPerHour: 5,
  maxPurchasesPerMinute: 10,
  chargebackRateThreshold: 0.01, // 1%
  maxChargebacksBeforeReview: 2,
} as const;

// ============================================================================
// TYPES
// ============================================================================

export type CreatorTier = keyof typeof PLATFORM_FEE_TIERS;

export interface FeeBreakdown {
  subtotal: number;          // Original amount in cents
  platformFee: number;       // Platform fee in cents
  platformFeePercent: number; // Platform fee percentage (0.15, 0.10, etc.)
  stripeFee: number;         // Stripe processing fee in cents
  creatorPayout: number;     // Amount creator receives in cents
  totalFees: number;         // platformFee + stripeFee
}

export interface RefundEligibility {
  eligible: boolean;
  autoApprove: boolean;
  refundAmount: number;      // Amount to refund in cents
  refundPercent: number;     // Percentage of original (1.0, 0.5, 0)
  reason?: string;           // Explanation if not eligible
}

export interface FraudSignals {
  cardCountryMismatch: boolean;
  velocityViolation: boolean;
  newAccount: boolean;
  disposableEmail: boolean;
  multipleFailedPayments: boolean;
  unusualAccessPattern: boolean;
}

export interface FraudAssessment {
  score: number;             // 0-100, higher = more suspicious
  signals: FraudSignals;
  action: 'allow' | 'review' | 'block';
  reason?: string;
}

export interface ContentValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export interface PayoutEligibility {
  eligible: boolean;
  holdDays: number;
  minimumMet: boolean;
  accountStatus: 'active' | 'pending' | 'restricted';
  reason?: string;
}

// ============================================================================
// COMMERCE POLICY SERVICE
// ============================================================================

export class CommercePolicyService {
  // --------------------------------------------------------------------------
  // FEE CALCULATION
  // --------------------------------------------------------------------------

  /**
   * Get the platform fee percentage for a creator tier
   */
  getPlatformFeePercent(tier: CreatorTier): number {
    return PLATFORM_FEE_TIERS[tier] || PLATFORM_FEE_TIERS.free;
  }

  /**
   * Determine creator's tier based on their account status and sales
   */
  async getCreatorTier(userId: string): Promise<CreatorTier> {
    const creatorAccount = await db.creatorAccount.findUnique({
      where: { userId },
    });

    if (!creatorAccount) {
      return 'free';
    }

    // Check for enterprise tier (manually set)
    if (creatorAccount.platformFeePercent && creatorAccount.platformFeePercent <= 0.03) {
      return 'enterprise';
    }

    // Check for partner tier ($5000+/month average)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const monthlyRevenue = await this.getCreatorMonthlyRevenue(userId, thirtyDaysAgo);

    if (monthlyRevenue >= 500000 && creatorAccount.isVerified) {
      return 'partner';
    }

    // Check for pro tier ($500+/month OR pro subscription)
    if (monthlyRevenue >= 50000 || creatorAccount.hasPremiumSubscription) {
      return 'pro';
    }

    return 'free';
  }

  /**
   * Calculate fee breakdown for a transaction
   * Applies to both marketplace and storefront purchases
   */
  calculateFees(amountCents: number, tier: CreatorTier): FeeBreakdown {
    const platformFeePercent = this.getPlatformFeePercent(tier);
    const platformFee = Math.round(amountCents * platformFeePercent);
    const stripeFee = Math.round(amountCents * STRIPE_FEE.percentage) + STRIPE_FEE.fixedCents;
    const creatorPayout = amountCents - platformFee - stripeFee;

    return {
      subtotal: amountCents,
      platformFee,
      platformFeePercent,
      stripeFee,
      creatorPayout: Math.max(0, creatorPayout),
      totalFees: platformFee + stripeFee,
    };
  }

  /**
   * Calculate fees with automatic tier detection
   */
  async calculateFeesForCreator(amountCents: number, creatorId: string): Promise<FeeBreakdown> {
    const tier = await this.getCreatorTier(creatorId);
    return this.calculateFees(amountCents, tier);
  }

  // --------------------------------------------------------------------------
  // REFUND POLICY
  // --------------------------------------------------------------------------

  /**
   * Check if an order is eligible for refund
   * Same rules apply to both marketplace and storefront purchases
   */
  async checkRefundEligibility(
    orderId: string,
    orderType: 'marketplace' | 'storefront'
  ): Promise<RefundEligibility> {
    const order = await this.getOrderDetails(orderId, orderType);

    if (!order) {
      return {
        eligible: false,
        autoApprove: false,
        refundAmount: 0,
        refundPercent: 0,
        reason: 'Order not found',
      };
    }

    // Already refunded
    if (order.status === 'refunded') {
      return {
        eligible: false,
        autoApprove: false,
        refundAmount: 0,
        refundPercent: 0,
        reason: 'Order already refunded',
      };
    }

    const daysSincePurchase = this.daysBetween(order.createdAt, new Date());
    const isUnused = order.downloadCount === 0 && !order.hasBeenAccessed;
    const isSubscription = order.productType === 'subscription';

    // Subscription-specific rules
    if (isSubscription) {
      if (daysSincePurchase <= REFUND_POLICY.subscriptionGraceDays) {
        return {
          eligible: true,
          autoApprove: true,
          refundAmount: order.amountCents,
          refundPercent: 1.0,
        };
      }
      return {
        eligible: false,
        autoApprove: false,
        refundAmount: 0,
        refundPercent: 0,
        reason: 'Subscriptions can only be refunded within the first 3 days. You can cancel to stop future charges.',
      };
    }

    // Auto-approval: within 7 days AND unused
    if (daysSincePurchase <= REFUND_POLICY.autoApprovalDays && isUnused) {
      return {
        eligible: true,
        autoApprove: true,
        refundAmount: order.amountCents,
        refundPercent: 1.0,
      };
    }

    // Manual approval: within 7 days but used
    if (daysSincePurchase <= REFUND_POLICY.autoApprovalDays) {
      return {
        eligible: true,
        autoApprove: false,
        refundAmount: order.amountCents,
        refundPercent: 1.0,
      };
    }

    // Partial refund: 8-30 days
    if (daysSincePurchase <= REFUND_POLICY.partialRefundDays) {
      const partialAmount = Math.round(order.amountCents * REFUND_POLICY.partialRefundPercent);
      return {
        eligible: true,
        autoApprove: false,
        refundAmount: partialAmount,
        refundPercent: REFUND_POLICY.partialRefundPercent,
      };
    }

    // No refund: 30+ days
    return {
      eligible: false,
      autoApprove: false,
      refundAmount: 0,
      refundPercent: 0,
      reason: 'Refund window has expired (30 days)',
    };
  }

  // --------------------------------------------------------------------------
  // FRAUD PREVENTION
  // --------------------------------------------------------------------------

  /**
   * Assess fraud risk for a transaction
   * Same checks apply to both marketplace and storefront
   */
  async assessFraudRisk(
    userId: string | null,
    email: string,
    ipAddress: string,
    cardCountry?: string
  ): Promise<FraudAssessment> {
    const signals: FraudSignals = {
      cardCountryMismatch: false,
      velocityViolation: false,
      newAccount: false,
      disposableEmail: false,
      multipleFailedPayments: false,
      unusualAccessPattern: false,
    };

    let score = 0;

    // Check for disposable email
    if (this.isDisposableEmail(email)) {
      signals.disposableEmail = true;
      score += 20;
    }

    // Check account age if logged in
    if (userId) {
      const user = await db.user.findUnique({ where: { id: userId } });
      if (user) {
        const accountAgeDays = this.daysBetween(user.createdAt, new Date());
        if (accountAgeDays < 1) {
          signals.newAccount = true;
          score += 15;
        }
      }

      // Check for failed payments
      const failedPayments = await this.getRecentFailedPayments(userId);
      if (failedPayments >= FRAUD_THRESHOLDS.maxFailedPaymentsPerHour) {
        signals.multipleFailedPayments = true;
        score += 30;
      }

      // Check purchase velocity
      const recentPurchases = await this.getRecentPurchaseCount(userId);
      if (recentPurchases >= FRAUD_THRESHOLDS.maxPurchasesPerMinute) {
        signals.velocityViolation = true;
        score += 25;
      }
    }

    // Determine action based on score
    let action: 'allow' | 'review' | 'block';
    let reason: string | undefined;

    if (score >= 70) {
      action = 'block';
      reason = 'High fraud risk detected';
    } else if (score >= 40) {
      action = 'review';
      reason = 'Moderate fraud risk - manual review required';
    } else {
      action = 'allow';
    }

    return { score, signals, action, reason };
  }

  // --------------------------------------------------------------------------
  // CONTENT VALIDATION
  // --------------------------------------------------------------------------

  /**
   * Validate content before publishing
   * Same rules apply to both marketplace items and storefront products
   */
  async validateContent(
    content: {
      name: string;
      description: string;
      type: 'widget' | 'sticker' | 'template' | 'pipeline' | 'product';
      priceCents?: number;
      downloadUrl?: string;
    }
  ): Promise<ContentValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Name validation
    if (!content.name || content.name.length < 3) {
      errors.push('Name must be at least 3 characters');
    }
    if (content.name && content.name.length > 100) {
      errors.push('Name must be less than 100 characters');
    }
    if (content.name && this.containsProhibitedWords(content.name)) {
      errors.push('Name contains prohibited content');
    }

    // Description validation
    if (!content.description || content.description.length < 10) {
      errors.push('Description must be at least 10 characters');
    }
    if (content.description && content.description.length > 5000) {
      errors.push('Description must be less than 5000 characters');
    }
    if (content.description && this.containsProhibitedWords(content.description)) {
      errors.push('Description contains prohibited content');
    }

    // Price validation
    if (content.priceCents !== undefined) {
      if (content.priceCents < 0) {
        errors.push('Price cannot be negative');
      }
      if (content.priceCents > 0 && content.priceCents < 99) {
        warnings.push('Minimum recommended price is $0.99');
      }
      if (content.priceCents > 99999) {
        errors.push('Price cannot exceed $999.99');
      }
    }

    // Download URL validation for digital products
    if (content.type === 'product' || content.type === 'sticker') {
      if (content.priceCents && content.priceCents > 0 && !content.downloadUrl) {
        warnings.push('Paid digital products should have a download URL');
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  // --------------------------------------------------------------------------
  // PAYOUT ELIGIBILITY
  // --------------------------------------------------------------------------

  /**
   * Check if a creator is eligible for payout
   * Same rules apply to marketplace and storefront earnings
   */
  async checkPayoutEligibility(userId: string): Promise<PayoutEligibility> {
    const creatorAccount = await db.creatorAccount.findUnique({
      where: { userId },
    });

    if (!creatorAccount) {
      return {
        eligible: false,
        holdDays: PAYOUT_CONFIG.newCreatorHoldDays,
        minimumMet: false,
        accountStatus: 'pending',
        reason: 'Creator account not set up',
      };
    }

    // Check account status
    if (!creatorAccount.payoutsEnabled) {
      return {
        eligible: false,
        holdDays: PAYOUT_CONFIG.newCreatorHoldDays,
        minimumMet: false,
        accountStatus: 'pending',
        reason: 'Complete Stripe onboarding to enable payouts',
      };
    }

    // Check minimum balance
    const minimumMet = creatorAccount.pendingPayout >= PAYOUT_CONFIG.minimumAmountCents;

    // Determine hold days based on account history
    const accountAgeDays = this.daysBetween(creatorAccount.createdAt, new Date());
    let holdDays = PAYOUT_CONFIG.standardHoldDays;

    if (accountAgeDays < 30) {
      holdDays = PAYOUT_CONFIG.newCreatorHoldDays;
    } else {
      const monthlyRevenue = await this.getCreatorMonthlyRevenue(userId);
      if (monthlyRevenue >= PAYOUT_CONFIG.highVolumeThreshold) {
        holdDays = PAYOUT_CONFIG.highVolumeHoldDays;
      }
    }

    if (!minimumMet) {
      return {
        eligible: false,
        holdDays,
        minimumMet: false,
        accountStatus: 'active',
        reason: `Minimum payout is $${(PAYOUT_CONFIG.minimumAmountCents / 100).toFixed(2)}`,
      };
    }

    return {
      eligible: true,
      holdDays,
      minimumMet: true,
      accountStatus: 'active',
    };
  }

  // --------------------------------------------------------------------------
  // COUPON VALIDATION
  // --------------------------------------------------------------------------

  /**
   * Validate and apply a coupon code
   * Same rules apply to marketplace and storefront coupons
   */
  async validateCoupon(
    code: string,
    creatorId: string,
    amountCents: number,
    productId?: string
  ): Promise<{
    valid: boolean;
    discountCents: number;
    couponId?: string;
    reason?: string;
  }> {
    const coupon = await db.coupon.findFirst({
      where: {
        code: code.toUpperCase(),
        creatorId,
        active: true,
      },
    });

    if (!coupon) {
      return { valid: false, discountCents: 0, reason: 'Invalid coupon code' };
    }

    // Check expiration
    if (coupon.expiresAt && coupon.expiresAt < new Date()) {
      return { valid: false, discountCents: 0, reason: 'Coupon has expired' };
    }

    // Check usage limit
    if (coupon.maxUses && coupon.usedCount >= coupon.maxUses) {
      return { valid: false, discountCents: 0, reason: 'Coupon usage limit reached' };
    }

    // Check minimum purchase
    if (coupon.minPurchaseCents && amountCents < coupon.minPurchaseCents) {
      return {
        valid: false,
        discountCents: 0,
        reason: `Minimum purchase of $${(coupon.minPurchaseCents / 100).toFixed(2)} required`,
      };
    }

    // Check product restriction (if stored in metadata)
    const metadata = coupon.metadata as Record<string, any> | null;
    if (metadata?.productIds && productId) {
      const allowedProducts = metadata.productIds as string[];
      if (!allowedProducts.includes(productId)) {
        return { valid: false, discountCents: 0, reason: 'Coupon not valid for this product' };
      }
    }

    // Calculate discount
    let discountCents: number;
    if (coupon.discountType === 'percentage') {
      discountCents = Math.round(amountCents * (coupon.discountValue / 100));
    } else {
      discountCents = coupon.discountValue;
    }

    // Don't discount more than the total
    discountCents = Math.min(discountCents, amountCents);

    return {
      valid: true,
      discountCents,
      couponId: coupon.id,
    };
  }

  // --------------------------------------------------------------------------
  // HELPER METHODS
  // --------------------------------------------------------------------------

  private daysBetween(date1: Date, date2: Date): number {
    const diffTime = Math.abs(date2.getTime() - date1.getTime());
    return Math.floor(diffTime / (1000 * 60 * 60 * 24));
  }

  private async getOrderDetails(orderId: string, orderType: 'marketplace' | 'storefront') {
    if (orderType === 'marketplace') {
      return db.marketplacePurchase.findUnique({
        where: { id: orderId },
        select: {
          id: true,
          amountPaid: true,
          status: true,
          purchasedAt: true,
          item: { select: { itemType: true } },
        },
      }).then(order => order ? {
        id: order.id,
        amountCents: order.amountPaid,
        status: order.status,
        createdAt: order.purchasedAt,
        downloadCount: 0, // Marketplace tracks downloads differently
        hasBeenAccessed: false,
        productType: order.item.itemType,
      } : null);
    } else {
      return db.canvasOrder.findUnique({
        where: { id: orderId },
        select: {
          id: true,
          amountCents: true,
          status: true,
          createdAt: true,
          downloadCount: true,
          product: { select: { productType: true } },
        },
      }).then(order => order ? {
        id: order.id,
        amountCents: order.amountCents,
        status: order.status,
        createdAt: order.createdAt,
        downloadCount: order.downloadCount || 0,
        hasBeenAccessed: (order.downloadCount || 0) > 0,
        productType: order.product.productType,
      } : null);
    }
  }

  private isDisposableEmail(email: string): boolean {
    const disposableDomains = [
      'tempmail.com', 'throwaway.com', 'guerrillamail.com',
      'mailinator.com', '10minutemail.com', 'fakeinbox.com',
      'temp-mail.org', 'getnada.com', 'maildrop.cc',
    ];
    const domain = email.split('@')[1]?.toLowerCase();
    return disposableDomains.includes(domain);
  }

  private async getRecentFailedPayments(userId: string): Promise<number> {
    const oneHourAgo = new Date();
    oneHourAgo.setHours(oneHourAgo.getHours() - 1);

    // This would query a payment_attempts table if we had one
    // For now, return 0
    return 0;
  }

  private async getRecentPurchaseCount(userId: string): Promise<number> {
    const tenMinutesAgo = new Date();
    tenMinutesAgo.setMinutes(tenMinutesAgo.getMinutes() - 10);

    const [marketplaceCount, storefrontCount] = await Promise.all([
      db.marketplacePurchase.count({
        where: {
          userId,
          purchasedAt: { gte: tenMinutesAgo },
        },
      }),
      db.canvasOrder.count({
        where: {
          customerId: userId,
          createdAt: { gte: tenMinutesAgo },
        },
      }),
    ]);

    return marketplaceCount + storefrontCount;
  }

  private async getCreatorMonthlyRevenue(userId: string, since?: Date): Promise<number> {
    const startDate = since || new Date();
    if (!since) {
      startDate.setDate(startDate.getDate() - 30);
    }

    const [marketplaceRevenue, storefrontRevenue] = await Promise.all([
      db.marketplacePurchase.aggregate({
        where: {
          item: { authorId: userId },
          status: 'active',
          purchasedAt: { gte: startDate },
        },
        _sum: { creatorEarnings: true },
      }),
      db.canvasOrder.aggregate({
        where: {
          creatorId: userId,
          status: 'paid',
          createdAt: { gte: startDate },
        },
        _sum: { amountCents: true },
      }),
    ]);

    return (marketplaceRevenue._sum.creatorEarnings || 0) +
           (storefrontRevenue._sum.amountCents || 0);
  }

  private containsProhibitedWords(text: string): boolean {
    // Basic check - in production, use a comprehensive moderation service
    const prohibitedPatterns = [
      /\bscam\b/i,
      /\bfraud\b/i,
      /\bmalware\b/i,
      /\bhack(ing|er)?\b/i,
      /\bcrypto\s*currency\s*investment/i,
    ];

    return prohibitedPatterns.some(pattern => pattern.test(text));
  }
}

// Export singleton instance
export const commercePolicyService = new CommercePolicyService();

// Export convenience functions
export const calculateFees = (amount: number, tier: CreatorTier) =>
  commercePolicyService.calculateFees(amount, tier);

export const checkRefundEligibility = (orderId: string, type: 'marketplace' | 'storefront') =>
  commercePolicyService.checkRefundEligibility(orderId, type);

export const assessFraudRisk = (userId: string | null, email: string, ip: string, cardCountry?: string) =>
  commercePolicyService.assessFraudRisk(userId, email, ip, cardCountry);

export const validateContent = (content: Parameters<CommercePolicyService['validateContent']>[0]) =>
  commercePolicyService.validateContent(content);

export const checkPayoutEligibility = (userId: string) =>
  commercePolicyService.checkPayoutEligibility(userId);

export const validateCoupon = (code: string, creatorId: string, amount: number, productId?: string) =>
  commercePolicyService.validateCoupon(code, creatorId, amount, productId);
