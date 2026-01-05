/**
 * StickerNest v2 - Coupon Controller
 * Handles coupon CRUD and validation operations
 */

import type { Request, Response, NextFunction } from 'express';
import { db } from '../../db/client.js';
import { logger } from '../../utils/logger.js';
import { AppError } from '../../utils/error-types.js';

// ============================================
// Types
// ============================================

interface CreateCouponInput {
  code: string;
  name?: string;
  description?: string;
  discountType: 'percentage' | 'fixed_amount';
  discountValue: number;
  minPurchaseCents?: number;
  maxDiscountCents?: number;
  productIds?: string[];
  excludeProductIds?: string[];
  usageLimit?: number;
  usageLimitPerCustomer?: number;
  startsAt?: string;
  expiresAt?: string;
}

interface UpdateCouponInput extends Partial<CreateCouponInput> {
  active?: boolean;
}

interface ValidateCouponInput {
  code: string;
  creatorId: string;
  productIds?: string[];
  subtotalCents: number;
  customerId?: string;
}

interface CouponValidationResult {
  valid: boolean;
  coupon?: {
    id: string;
    code: string;
    name: string | null;
    discountType: string;
    discountValue: number;
  };
  discountCents: number;
  error?: string;
}

// ============================================
// Creator CRUD Operations
// ============================================

/**
 * List coupons for a creator
 */
export async function listCoupons(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.id;
    const { includeExpired } = req.query;

    const whereClause: { creatorId: string; active?: boolean; expiresAt?: { gte: Date } | null } = {
      creatorId: userId,
    };

    if (includeExpired !== 'true') {
      whereClause.active = true;
    }

    const coupons = await db.coupon.findMany({
      where: whereClause,
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { redemptions: true },
        },
      },
    });

    res.json({
      coupons: coupons.map(c => ({
        ...c,
        redemptionCount: c._count.redemptions,
        _count: undefined,
      })),
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get single coupon
 */
export async function getCoupon(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.id;
    const { couponId } = req.params;

    const coupon = await db.coupon.findUnique({
      where: { id: couponId },
      include: {
        _count: {
          select: { redemptions: true },
        },
        redemptions: {
          take: 20,
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!coupon || coupon.creatorId !== userId) {
      throw new AppError('Coupon not found', 404);
    }

    res.json({
      coupon: {
        ...coupon,
        redemptionCount: coupon._count.redemptions,
        _count: undefined,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Create a coupon
 */
export async function createCoupon(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.id;
    const input: CreateCouponInput = req.body;

    // Validate code format (alphanumeric, uppercase, 3-20 chars)
    const normalizedCode = input.code.toUpperCase().trim();
    if (!/^[A-Z0-9]{3,20}$/.test(normalizedCode)) {
      throw new AppError('Invalid coupon code. Use 3-20 alphanumeric characters.', 400);
    }

    // Validate discount value
    if (input.discountType === 'percentage' && (input.discountValue < 1 || input.discountValue > 100)) {
      throw new AppError('Percentage discount must be between 1 and 100', 400);
    }
    if (input.discountType === 'fixed_amount' && input.discountValue < 1) {
      throw new AppError('Fixed amount discount must be at least 1 cent', 400);
    }

    // Check for duplicate code
    const existing = await db.coupon.findUnique({
      where: {
        creatorId_code: {
          creatorId: userId,
          code: normalizedCode,
        },
      },
    });

    if (existing) {
      throw new AppError('A coupon with this code already exists', 409);
    }

    const coupon = await db.coupon.create({
      data: {
        creatorId: userId,
        code: normalizedCode,
        name: input.name,
        description: input.description,
        discountType: input.discountType,
        discountValue: input.discountValue,
        minPurchaseCents: input.minPurchaseCents,
        maxDiscountCents: input.maxDiscountCents,
        productIds: input.productIds || [],
        excludeProductIds: input.excludeProductIds || [],
        usageLimit: input.usageLimit,
        usageLimitPerCustomer: input.usageLimitPerCustomer ?? 1,
        startsAt: input.startsAt ? new Date(input.startsAt) : new Date(),
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      },
    });

    logger.info({ couponId: coupon.id, code: coupon.code }, 'Coupon created');

    res.status(201).json({ coupon });
  } catch (error) {
    next(error);
  }
}

/**
 * Update a coupon
 */
export async function updateCoupon(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.id;
    const { couponId } = req.params;
    const input: UpdateCouponInput = req.body;

    const coupon = await db.coupon.findUnique({
      where: { id: couponId },
      select: { creatorId: true, usageCount: true },
    });

    if (!coupon || coupon.creatorId !== userId) {
      throw new AppError('Coupon not found', 404);
    }

    // Don't allow changing code if coupon has been used
    if (input.code && coupon.usageCount > 0) {
      throw new AppError('Cannot change code for a coupon that has been redeemed', 400);
    }

    const normalizedCode = input.code?.toUpperCase().trim();

    const updated = await db.coupon.update({
      where: { id: couponId },
      data: {
        ...(normalizedCode && { code: normalizedCode }),
        ...(input.name !== undefined && { name: input.name }),
        ...(input.description !== undefined && { description: input.description }),
        ...(input.discountType && { discountType: input.discountType }),
        ...(input.discountValue !== undefined && { discountValue: input.discountValue }),
        ...(input.minPurchaseCents !== undefined && { minPurchaseCents: input.minPurchaseCents }),
        ...(input.maxDiscountCents !== undefined && { maxDiscountCents: input.maxDiscountCents }),
        ...(input.productIds && { productIds: input.productIds }),
        ...(input.excludeProductIds && { excludeProductIds: input.excludeProductIds }),
        ...(input.usageLimit !== undefined && { usageLimit: input.usageLimit }),
        ...(input.usageLimitPerCustomer !== undefined && { usageLimitPerCustomer: input.usageLimitPerCustomer }),
        ...(input.startsAt && { startsAt: new Date(input.startsAt) }),
        ...(input.expiresAt !== undefined && { expiresAt: input.expiresAt ? new Date(input.expiresAt) : null }),
        ...(input.active !== undefined && { active: input.active }),
      },
    });

    res.json({ coupon: updated });
  } catch (error) {
    next(error);
  }
}

/**
 * Delete a coupon
 */
export async function deleteCoupon(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.id;
    const { couponId } = req.params;

    const coupon = await db.coupon.findUnique({
      where: { id: couponId },
      select: { creatorId: true },
    });

    if (!coupon || coupon.creatorId !== userId) {
      throw new AppError('Coupon not found', 404);
    }

    await db.coupon.delete({
      where: { id: couponId },
    });

    res.json({ success: true });
  } catch (error) {
    next(error);
  }
}

// ============================================
// Customer Validation
// ============================================

/**
 * Validate a coupon code (for customers)
 */
export async function validateCoupon(req: Request, res: Response, next: NextFunction) {
  try {
    const input: ValidateCouponInput = req.body;
    const result = await performCouponValidation(input);

    res.json(result);
  } catch (error) {
    next(error);
  }
}

/**
 * Core coupon validation logic
 */
export async function performCouponValidation(
  input: ValidateCouponInput
): Promise<CouponValidationResult> {
  const { code, creatorId, productIds = [], subtotalCents, customerId } = input;

  // Find the coupon
  const normalizedCode = code.toUpperCase().trim();
  const coupon = await db.coupon.findUnique({
    where: {
      creatorId_code: {
        creatorId,
        code: normalizedCode,
      },
    },
  });

  if (!coupon) {
    return { valid: false, discountCents: 0, error: 'Invalid coupon code' };
  }

  // Check if active
  if (!coupon.active) {
    return { valid: false, discountCents: 0, error: 'This coupon is no longer active' };
  }

  // Check validity period
  const now = new Date();
  if (coupon.startsAt > now) {
    return { valid: false, discountCents: 0, error: 'This coupon is not yet valid' };
  }
  if (coupon.expiresAt && coupon.expiresAt < now) {
    return { valid: false, discountCents: 0, error: 'This coupon has expired' };
  }

  // Check total usage limit
  if (coupon.usageLimit !== null && coupon.usageCount >= coupon.usageLimit) {
    return { valid: false, discountCents: 0, error: 'This coupon has reached its usage limit' };
  }

  // Check per-customer usage limit
  if (customerId && coupon.usageLimitPerCustomer > 0) {
    const customerRedemptions = await db.couponRedemption.count({
      where: {
        couponId: coupon.id,
        customerId,
      },
    });

    if (customerRedemptions >= coupon.usageLimitPerCustomer) {
      return { valid: false, discountCents: 0, error: 'You have already used this coupon' };
    }
  }

  // Check minimum purchase
  if (coupon.minPurchaseCents && subtotalCents < coupon.minPurchaseCents) {
    const minAmount = (coupon.minPurchaseCents / 100).toFixed(2);
    return {
      valid: false,
      discountCents: 0,
      error: `Minimum purchase of $${minAmount} required`,
    };
  }

  // Check product restrictions
  if (coupon.productIds.length > 0 && productIds.length > 0) {
    const hasEligibleProduct = productIds.some(id => coupon.productIds.includes(id));
    if (!hasEligibleProduct) {
      return {
        valid: false,
        discountCents: 0,
        error: 'This coupon is not valid for these products',
      };
    }
  }

  // Check excluded products
  if (coupon.excludeProductIds.length > 0 && productIds.length > 0) {
    const allExcluded = productIds.every(id => coupon.excludeProductIds.includes(id));
    if (allExcluded) {
      return {
        valid: false,
        discountCents: 0,
        error: 'This coupon is not valid for these products',
      };
    }
  }

  // Calculate discount
  let discountCents = 0;
  if (coupon.discountType === 'percentage') {
    discountCents = Math.floor((subtotalCents * coupon.discountValue) / 100);
    // Apply cap if set
    if (coupon.maxDiscountCents && discountCents > coupon.maxDiscountCents) {
      discountCents = coupon.maxDiscountCents;
    }
  } else {
    // Fixed amount
    discountCents = coupon.discountValue;
  }

  // Don't let discount exceed subtotal
  if (discountCents > subtotalCents) {
    discountCents = subtotalCents;
  }

  return {
    valid: true,
    coupon: {
      id: coupon.id,
      code: coupon.code,
      name: coupon.name,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
    },
    discountCents,
  };
}

/**
 * Record a coupon redemption (called after successful payment)
 */
export async function recordCouponRedemption(
  couponId: string,
  customerId: string,
  orderId: string | null,
  discountCents: number
): Promise<void> {
  await db.$transaction([
    db.couponRedemption.create({
      data: {
        couponId,
        customerId,
        orderId,
        discountCents,
      },
    }),
    db.coupon.update({
      where: { id: couponId },
      data: { usageCount: { increment: 1 } },
    }),
  ]);

  logger.info({ couponId, customerId, discountCents }, 'Coupon redeemed');
}
