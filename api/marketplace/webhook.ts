/**
 * Marketplace Stripe Webhook - Vercel Serverless Function
 * POST /api/marketplace/webhook - Handle Stripe payment events
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { PrismaClient } from '@prisma/client';
import Stripe from 'stripe';
import { buffer } from 'micro';

// Singleton Prisma client
let prisma: PrismaClient | null = null;

function getPrisma(): PrismaClient {
  if (!prisma) {
    prisma = new PrismaClient();
  }
  return prisma;
}

const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY;
const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET;

// Disable body parsing for webhook signature verification
export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Set CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, stripe-signature');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!STRIPE_SECRET_KEY) {
    console.error('Stripe secret key not configured');
    return res.status(503).json({ error: 'Payment processing not configured' });
  }

  const stripe = new Stripe(STRIPE_SECRET_KEY);

  // Get raw body for signature verification
  let rawBody: Buffer;
  try {
    const body = await buffer(req);
    rawBody = typeof body === 'string' ? Buffer.from(body) : body;
  } catch (err) {
    console.error('Failed to read request body:', err);
    return res.status(400).json({ error: 'Failed to read request body' });
  }

  // Verify webhook signature
  const signature = req.headers['stripe-signature'];
  let event: Stripe.Event;

  try {
    if (STRIPE_WEBHOOK_SECRET && signature) {
      event = stripe.webhooks.constructEvent(rawBody, signature, STRIPE_WEBHOOK_SECRET);
    } else {
      // In development without webhook secret, parse directly (not recommended for production)
      event = JSON.parse(rawBody.toString()) as Stripe.Event;
      console.warn('Webhook signature verification skipped - STRIPE_WEBHOOK_SECRET not set');
    }
  } catch (err) {
    console.error('Webhook signature verification failed:', err);
    return res.status(400).json({ error: 'Invalid signature' });
  }

  const db = getPrisma();

  try {
    // Handle different event types
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;

        // Only process marketplace purchases
        if (session.metadata?.purchaseType !== 'marketplace_item') {
          console.log('Ignoring non-marketplace checkout:', session.id);
          return res.status(200).json({ received: true, ignored: true });
        }

        const { itemId, userId, creatorId, creatorShare, platformFee } = session.metadata;

        if (!itemId || !userId) {
          console.error('Missing metadata in checkout session:', session.id);
          return res.status(400).json({ error: 'Missing purchase metadata' });
        }

        // Check if purchase already exists (idempotency)
        const existingPurchase = await db.marketplacePurchase.findFirst({
          where: {
            userId,
            itemId,
            status: 'active',
          },
        });

        if (existingPurchase) {
          console.log('Purchase already exists:', existingPurchase.id);
          return res.status(200).json({ received: true, existing: true });
        }

        // Create purchase record
        const purchase = await db.marketplacePurchase.create({
          data: {
            userId,
            itemId,
            purchaseType: 'one_time',
            status: 'active',
            priceAmount: session.amount_total || 0,
            stripePaymentIntentId: session.payment_intent as string,
            creatorEarnings: parseInt(creatorShare || '0', 10),
            platformFee: parseInt(platformFee || '0', 10),
          },
        });

        // Increment download count
        await db.marketplaceItem.update({
          where: { id: itemId },
          data: { downloads: { increment: 1 } },
        });

        // Update creator earnings (if creator account exists)
        if (creatorId) {
          try {
            await db.creatorAccount.updateMany({
              where: { userId: creatorId },
              data: {
                totalEarnings: { increment: parseInt(creatorShare || '0', 10) },
                pendingPayout: { increment: parseInt(creatorShare || '0', 10) },
              },
            });
          } catch (err) {
            console.error('Failed to update creator earnings:', err);
            // Don't fail the webhook for this
          }
        }

        console.log('Purchase created:', purchase.id, 'for item:', itemId);
        break;
      }

      case 'payment_intent.payment_failed': {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        console.log('Payment failed:', paymentIntent.id, paymentIntent.last_payment_error?.message);
        // Could notify user or update a pending purchase record
        break;
      }

      case 'charge.refunded': {
        const charge = event.data.object as Stripe.Charge;

        // Find and deactivate the purchase
        if (charge.payment_intent) {
          const purchase = await db.marketplacePurchase.findFirst({
            where: {
              stripePaymentIntentId: charge.payment_intent as string,
            },
          });

          if (purchase) {
            await db.marketplacePurchase.update({
              where: { id: purchase.id },
              data: { status: 'refunded' },
            });

            // Decrement download count
            await db.marketplaceItem.update({
              where: { id: purchase.itemId },
              data: { downloads: { decrement: 1 } },
            });

            // Reverse creator earnings
            const item = await db.marketplaceItem.findUnique({
              where: { id: purchase.itemId },
            });

            if (item && item.creatorId) {
              try {
                await db.creatorAccount.updateMany({
                  where: { userId: item.creatorId },
                  data: {
                    totalEarnings: { decrement: purchase.creatorEarnings },
                    pendingPayout: { decrement: purchase.creatorEarnings },
                  },
                });
              } catch (err) {
                console.error('Failed to reverse creator earnings:', err);
              }
            }

            console.log('Purchase refunded:', purchase.id);
          }
        }
        break;
      }

      default:
        console.log('Unhandled event type:', event.type);
    }

    return res.status(200).json({ received: true });
  } catch (error) {
    console.error('Webhook processing error:', error);
    return res.status(500).json({
      error: 'Webhook processing failed',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}
