/**
 * Canvas API - Single Canvas Operations
 * GET /api/canvas/[id] - Get canvas by ID
 * PUT /api/canvas/[id] - Update canvas
 * DELETE /api/canvas/[id] - Delete canvas
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { PrismaClient } from '@prisma/client';
import { createClient } from '@supabase/supabase-js';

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

// Verify JWT and extract user - supports both backend JWTs and Supabase JWTs
async function verifyToken(token: string): Promise<{ userId: string; username: string; email: string } | null> {
  // Dev bypass token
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
        const username = user.user_metadata?.username ||
                        user.email?.split('@')[0] ||
                        'user';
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

function formatCanvas(canvas: any) {
  return {
    id: canvas.id,
    userId: canvas.userId,
    name: canvas.name,
    visibility: canvas.visibility,
    slug: canvas.slug,
    description: canvas.description,
    thumbnailUrl: canvas.thumbnailUrl,
    viewCount: canvas.viewCount,
    width: canvas.width,
    height: canvas.height,
    hasPassword: canvas.hasPassword,
    backgroundConfig: canvas.backgroundConfig,
    settings: canvas.settings,
    version: canvas.version,
    createdAt: canvas.createdAt?.toISOString?.() || canvas.createdAt,
    updatedAt: canvas.updatedAt?.toISOString?.() || canvas.updatedAt,
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const origin = req.headers.origin || 'https://stickernest.vercel.app';
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Credentials', 'true');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const { id } = req.query;
  if (!id || typeof id !== 'string') {
    return res.status(400).json({ success: false, error: 'Canvas ID required' });
  }

  const user = await getAuthUser(req.headers.authorization);
  if (!user) {
    return res.status(401).json({ success: false, error: 'Authentication required' });
  }

  const db = getPrisma();

  // Ensure user exists in database (auto-create for Supabase users)
  try {
    const existingUser = await db.user.findUnique({ where: { id: user.userId } });
    if (!existingUser) {
      await db.user.create({
        data: {
          id: user.userId,
          username: user.username,
          email: user.email,
        },
      });
    }
  } catch (userErr) {
    if (!(userErr instanceof Error && userErr.message.includes('Unique constraint'))) {
      console.error('User creation error:', userErr);
    }
  }

  try {
    // GET - Get single canvas
    if (req.method === 'GET') {
      const canvas = await db.canvas.findFirst({
        where: { id, userId: user.userId },
        include: {
          widgetInstances: true,
          _count: { select: { widgetInstances: true } }
        }
      });

      if (!canvas) {
        return res.status(404).json({ success: false, error: 'Canvas not found' });
      }

      return res.status(200).json({
        success: true,
        data: {
          canvas: {
            ...formatCanvas(canvas),
            widgetInstances: canvas.widgetInstances,
            widgetCount: canvas._count?.widgetInstances || 0
          },
        },
      });
    }

    // PUT - Update canvas
    if (req.method === 'PUT') {
      const existing = await db.canvas.findFirst({
        where: { id, userId: user.userId },
      });

      if (!existing) {
        return res.status(404).json({ success: false, error: 'Canvas not found' });
      }

      const { name, visibility, description, width, height, backgroundConfig, settings, slug } = req.body;

      const canvas = await db.canvas.update({
        where: { id },
        data: {
          ...(name !== undefined && { name }),
          ...(visibility !== undefined && { visibility }),
          ...(description !== undefined && { description }),
          ...(width !== undefined && { width }),
          ...(height !== undefined && { height }),
          ...(backgroundConfig !== undefined && { backgroundConfig }),
          ...(settings !== undefined && { settings }),
          ...(slug !== undefined && { slug }),
          version: { increment: 1 },
        },
      });

      return res.status(200).json({
        success: true,
        data: { canvas: formatCanvas(canvas) },
      });
    }

    // DELETE - Delete canvas
    if (req.method === 'DELETE') {
      const existing = await db.canvas.findFirst({
        where: { id, userId: user.userId },
      });

      if (!existing) {
        return res.status(404).json({ success: false, error: 'Canvas not found' });
      }

      await db.canvas.delete({ where: { id } });

      return res.status(200).json({
        success: true,
        message: 'Canvas deleted',
      });
    }

    return res.status(405).json({ success: false, error: 'Method not allowed' });
  } catch (error) {
    console.error('Canvas API error:', error);
    return res.status(500).json({
      success: false,
      error: 'Operation failed',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}
