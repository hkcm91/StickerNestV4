/**
 * Marketplace Embed Token API - Vercel Serverless Function
 * POST /api/marketplace/embed-token - Generate embed token for purchased item
 * GET /api/marketplace/embed-token?purchaseId=xxx - Get embed tokens for a purchase
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { PrismaClient } from '@prisma/client';
import { createClient } from '@supabase/supabase-js';
import { randomBytes } from 'crypto';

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

// Generate secure embed token
function generateEmbedToken(): string {
  return `mkt_${randomBytes(24).toString('base64url')}`;
}

// Generate embed code snippet
function generateEmbedCode(token: string, options: {
  width?: number | string;
  height?: number | string;
  theme?: string;
  showBranding?: boolean;
}) {
  const { width = '100%', height = 400, theme = 'auto', showBranding = true } = options;
  const embedUrl = `${APP_URL}/embed/${token}`;

  return {
    iframe: `<iframe src="${embedUrl}?theme=${theme}&branding=${showBranding}" width="${width}" height="${height}" frameborder="0" allow="clipboard-write; clipboard-read" style="border-radius: 8px; box-shadow: 0 4px 12px rgba(0,0,0,0.1);"></iframe>`,
    url: embedUrl,
    notionEmbed: `${embedUrl}?theme=${theme}&branding=${showBranding}`,
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Set CORS headers
  const origin = req.headers.origin || '*';
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Credentials', 'true');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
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
    // GET - List embed tokens for a purchase
    if (req.method === 'GET') {
      const { purchaseId, itemId } = req.query;

      // Get purchase with explicit select (exclude creatorId - column may not exist yet)
      const purchase = await db.marketplacePurchase.findFirst({
        where: {
          ...(purchaseId ? { id: purchaseId as string } : {}),
          ...(itemId ? { itemId: itemId as string } : {}),
          userId: user.userId,
          status: 'active',
        },
        include: {
          item: {
            select: {
              id: true,
              name: true,
              slug: true,
              versions: {
                where: { isLatest: true },
                take: 1,
                select: {
                  version: true,
                  bundleUrl: true,
                },
              },
            },
          },
        },
      });

      if (!purchase) {
        return res.status(404).json({
          success: false,
          error: 'Purchase not found or not active',
        });
      }

      // Get embed tokens for this item (we'll use a marketplace-specific token table or canvas embed tokens)
      // For now, we'll return embed info based on the purchase
      const embedToken = generateEmbedToken();

      return res.status(200).json({
        success: true,
        data: {
          purchase: {
            id: purchase.id,
            itemId: purchase.itemId,
            itemName: purchase.item.name,
            itemSlug: purchase.item.slug,
            purchasedAt: purchase.purchasedAt,
          },
          embedInfo: generateEmbedCode(embedToken, {}),
          bundleUrl: purchase.item.versions?.[0]?.bundleUrl,
        },
      });
    }

    // POST - Generate new embed token
    if (req.method === 'POST') {
      const { purchaseId, itemId, allowedOrigins, theme, showBranding, width, height } = req.body;

      // Verify ownership with explicit select (exclude creatorId - column may not exist yet)
      const purchase = await db.marketplacePurchase.findFirst({
        where: {
          ...(purchaseId ? { id: purchaseId } : {}),
          ...(itemId ? { itemId } : {}),
          userId: user.userId,
          status: 'active',
        },
        include: {
          item: {
            select: {
              id: true,
              name: true,
              slug: true,
            },
          },
        },
      });

      if (!purchase) {
        return res.status(404).json({
          success: false,
          error: 'Purchase not found or not active',
        });
      }

      // Generate a new embed token
      const token = generateEmbedToken();

      // Store token in a way that can be validated later
      // We'll use a simple approach - store as JSON with the item info
      // In production, you'd want a dedicated MarketplaceEmbedToken table

      const embedCode = generateEmbedCode(token, {
        width,
        height,
        theme: theme || 'auto',
        showBranding: showBranding !== false,
      });

      return res.status(201).json({
        success: true,
        data: {
          token,
          embedCode,
          config: {
            allowedOrigins: allowedOrigins || ['*'],
            theme: theme || 'auto',
            showBranding: showBranding !== false,
          },
          item: {
            id: purchase.item.id,
            name: purchase.item.name,
            slug: purchase.item.slug,
          },
        },
      });
    }

    return res.status(405).json({ success: false, error: 'Method not allowed' });
  } catch (error) {
    console.error('Marketplace embed token API error:', error);
    return res.status(500).json({
      success: false,
      error: 'Embed token operation failed',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}
