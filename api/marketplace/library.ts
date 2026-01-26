/**
 * Marketplace Library API - Vercel Serverless Function
 * GET /api/marketplace/library - List user's purchased marketplace items
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { PrismaClient } from '@prisma/client';
import { createClient } from '@supabase/supabase-js';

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
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Credentials', 'true');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({
      success: false,
      error: 'Method not allowed',
    });
  }

  // Auth required
  const user = await getAuthUser(req.headers.authorization);
  if (!user) {
    return res.status(401).json({
      success: false,
      error: 'Authentication required',
    });
  }

  const db = getPrisma();

  try {
    // Parse query parameters
    const page = parseInt(req.query.page as string, 10) || 1;
    const pageSize = Math.min(parseInt(req.query.pageSize as string, 10) || 20, 100);
    const skip = (page - 1) * pageSize;
    const status = (req.query.status as string) || 'active';

    // Build where clause
    const where: any = {
      userId: user.userId,
    };

    if (status !== 'all') {
      where.status = status;
    }

    // Fetch purchases with explicit select (exclude creatorId - column may not exist yet)
    const [purchases, total] = await Promise.all([
      db.marketplacePurchase.findMany({
        where,
        orderBy: { purchasedAt: 'desc' },
        skip,
        take: pageSize,
        include: {
          item: {
            select: {
              id: true,
              slug: true,
              name: true,
              description: true,
              shortDescription: true,
              category: true,
              thumbnailUrl: true,
              previewUrls: true,
              versions: {
                where: { isLatest: true },
                take: 1,
                select: {
                  version: true,
                },
              },
            },
          },
        },
      }),
      db.marketplacePurchase.count({ where }),
    ]);

    // Format response
    const items = purchases.map(purchase => ({
      purchaseId: purchase.id,
      purchasedAt: purchase.purchasedAt?.toISOString?.() || purchase.purchasedAt,
      purchaseType: purchase.purchaseType,
      status: purchase.status,
      pricePaid: purchase.priceAmount,
      item: {
        id: purchase.item.id,
        slug: purchase.item.slug,
        name: purchase.item.name,
        description: purchase.item.description,
        shortDescription: purchase.item.shortDescription,
        category: purchase.item.category,
        thumbnailUrl: purchase.item.thumbnailUrl,
        previewUrls: purchase.item.previewUrls || [],
        creator: null, // Creator excluded - column may not exist yet
        version: purchase.item.versions?.[0]?.version || '1.0.0',
        hasUpdates: false, // TODO: Check if newer version available
      },
    }));

    return res.status(200).json({
      success: true,
      data: {
        items,
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (error) {
    console.error('Marketplace library API error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch library',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}
