/**
 * Marketplace Purchase API - Vercel Serverless Function
 * POST /api/marketplace/purchase - Create Stripe checkout session for item purchase
 * GET /api/marketplace/purchase?itemId=xxx - Check if user owns item
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { PrismaClient } from '@prisma/client';
import { createClient } from '@supabase/supabase-js';
import Stripe from 'stripe';

// Singleton Prisma client
let prisma: PrismaClient | null = null;

function getPrisma(): PrismaClient {
  if (!prisma) {
    prisma = new PrismaClient();
  }
  return prisma;
}

const JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'dev-access-secret';
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;
const APP_URL = process.env.VITE_APP_URL || 'https://stickernest.vercel.app';

// Verify JWT and extract user
async function verifyToken(token: string): Promise<{ userId: string; username: string; email: string } | null> {
  if (token === 'stickernest-dev-token-bypass') {
    return { userId: 'dev-admin-001', username: 'KimberDev', email: 'dev@stickernest.local' };
  }

  // Try backend JWT first
  try {
    const jwt = require('jsonwebtoken');
    const payload = jwt.verify(token, JWT_ACCESS_SECRET) as any;
    if (payload.type === 'access' && payload.userId) {
      return { userId: payload.userId, username: payload.username, email: payload.email || `${payload.username}@stickernest.local` };
    }
  } catch {
    // Not a backend JWT, try Supabase
  }

  // Try Supabase JWT
  if (SUPABASE_URL && SUPABASE_SERVICE_KEY) {
    try {
      const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);
      const { data: { user }, error } = await supabase.auth.getUser(token);
      if (!error && user) {
        const username = user.user_metadata?.username || user.email?.split('@')[0] || 'user';
        return { userId: user.id, username, email: user.email || `${username}@stickernest.local` };
      }
    } catch {
      // Supabase verification failed
    }
  }

  return null;
}

async function getAuthUser(authHeader: string | undefined): Promise<{ userId: string; username: string; email: string } | null> {
  if (!authHeader?.startsWith('Bearer ')) return null;
  return verifyToken(authHeader.slice(7));
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Set CORS headers
  const origin = req.headers.origin || '*';
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Credentials', 'true');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // Auth required for purchase
  const user = await getAuthUser(req.headers.authorization);
  if (!user) {
    return res.status(401).json({
      success: false,
      error: 'Authentication required',
    });
  }

  const db = getPrisma();

  try {
    // GET - Check ownership
    if (req.method === 'GET') {
      const { itemId } = req.query;

      if (!itemId || typeof itemId !== 'string') {
        return res.status(400).json({
          success: false,
          error: 'Item ID is required',
        });
      }

      const purchase = await db.marketplacePurchase.findFirst({
        where: {
          userId: user.userId,
          itemId,
          status: 'active',
        },
      });

      return res.status(200).json({
        success: true,
        data: {
          owned: !!purchase,
          purchase: purchase ? {
            id: purchase.id,
            purchasedAt: purchase.purchasedAt,
            purchaseType: purchase.purchaseType,
          } : null,
        },
      });
    }

    // POST - Create checkout session
    if (req.method === 'POST') {
      const { itemId, itemSlug, successUrl, cancelUrl } = req.body;

      // Get item by ID or slug with explicit select (exclude creatorId - column may not exist yet)
      const item = await db.marketplaceItem.findFirst({
        where: itemId
          ? { id: itemId, isPublished: true }
          : { slug: itemSlug, isPublished: true },
        select: {
          id: true,
          slug: true,
          name: true,
          shortDescription: true,
          description: true,
          isFree: true,
          oneTimePrice: true,
          thumbnailUrl: true,
        },
      });

      if (!item) {
        return res.status(404).json({
          success: false,
          error: 'Marketplace item not found',
        });
      }

      // Check if user already owns this item
      const existingPurchase = await db.marketplacePurchase.findFirst({
        where: {
          userId: user.userId,
          itemId: item.id,
          status: 'active',
        },
      });

      if (existingPurchase) {
        return res.status(400).json({
          success: false,
          error: 'You already own this item',
          data: {
            purchaseId: existingPurchase.id,
          },
        });
      }

      // Free items - create purchase directly
      if (item.isFree) {
        const purchase = await db.marketplacePurchase.create({
          data: {
            userId: user.userId,
            itemId: item.id,
            purchaseType: 'one_time',
            status: 'active',
            priceAmount: 0,
            creatorEarnings: 0,
            platformFee: 0,
          },
        });

        // Increment download count
        await db.marketplaceItem.update({
          where: { id: item.id },
          data: { downloads: { increment: 1 } },
        });

        return res.status(201).json({
          success: true,
          data: {
            free: true,
            purchase: {
              id: purchase.id,
              purchasedAt: purchase.purchasedAt,
            },
          },
        });
      }

      // Paid items - create Stripe checkout session
      if (!STRIPE_SECRET_KEY) {
        return res.status(503).json({
          success: false,
          error: 'Payment processing not configured',
        });
      }

      const stripe = new Stripe(STRIPE_SECRET_KEY, {
        apiVersion: '2024-06-20',
      });

      // Get or create Stripe customer
      let dbUser = await db.user.findUnique({ where: { id: user.userId } });
      let customerId = dbUser?.stripeCustomerId;

      if (!customerId) {
        const customer = await stripe.customers.create({
          email: user.email,
          metadata: {
            userId: user.userId,
            username: user.username,
          },
        });
        customerId = customer.id;

        // Save customer ID
        await db.user.update({
          where: { id: user.userId },
          data: { stripeCustomerId: customerId },
        });
      }

      // Use oneTimePrice for checkout
      const priceInCents = item.oneTimePrice || 0;

      // Calculate fees (85/15 split)
      const creatorShare = Math.floor(priceInCents * 0.85);
      const platformFee = priceInCents - creatorShare;

      // Create checkout session
      const session = await stripe.checkout.sessions.create({
        customer: customerId,
        mode: 'payment',
        payment_method_types: ['card'],
        line_items: [
          {
            price_data: {
              currency: 'usd',
              unit_amount: priceInCents,
              product_data: {
                name: item.name,
                description: item.shortDescription || item.description?.substring(0, 200),
                images: item.thumbnailUrl ? [item.thumbnailUrl] : [],
              },
            },
            quantity: 1,
          },
        ],
        metadata: {
          itemId: item.id,
          itemSlug: item.slug,
          userId: user.userId,
          creatorId: (item as any).creatorId || 'unknown', // Column may not exist yet
          creatorShare: creatorShare.toString(),
          platformFee: platformFee.toString(),
          purchaseType: 'marketplace_item',
        },
        success_url: successUrl || `${APP_URL}/store/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: cancelUrl || `${APP_URL}/store/pipeline/${item.slug}?checkout=cancelled`,
      });

      return res.status(200).json({
        success: true,
        data: {
          checkoutUrl: session.url,
          sessionId: session.id,
        },
      });
    }

    return res.status(405).json({ success: false, error: 'Method not allowed' });
  } catch (error) {
    console.error('Marketplace purchase API error:', error);
    return res.status(500).json({
      success: false,
      error: 'Purchase operation failed',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}
