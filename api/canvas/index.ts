/**
 * Canvas API - Vercel Serverless Function
 * GET /api/canvas - List user's canvases
 * POST /api/canvas - Create a new canvas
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
        // Note: Don't use user_metadata.name - it's display name with spaces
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

// Extract Bearer token from header
async function getAuthUser(authHeader: string | undefined): Promise<{ userId: string; username: string; email: string } | null> {
  if (!authHeader?.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7);
  return verifyToken(token);
}

// Format canvas for response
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
  // Set CORS headers
  const origin = req.headers.origin || 'https://stickernest.vercel.app';
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Credentials', 'true');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const user = await getAuthUser(req.headers.authorization);
  if (!user) {
    return res.status(401).json({
      success: false,
      error: 'Authentication required',
    });
  }

  const db = getPrisma();

  // Ensure user exists in database (auto-create for Supabase users)
  try {
    const existingUser = await db.user.findUnique({ where: { id: user.userId } });
    if (!existingUser) {
      // Create user record for Supabase auth user
      await db.user.create({
        data: {
          id: user.userId,
          username: user.username,
          email: user.email,
        },
      });
    }
  } catch (userErr) {
    // Ignore duplicate key errors (race condition)
    if (!(userErr instanceof Error && userErr.message.includes('Unique constraint'))) {
      console.error('User creation error:', userErr);
    }
  }

  try {
    // GET - List canvases
    if (req.method === 'GET') {
      const page = parseInt(req.query.page as string, 10) || 1;
      const limit = Math.min(parseInt(req.query.limit as string, 10) || 20, 100);
      const skip = (page - 1) * limit;
      const visibility = req.query.visibility as string | undefined;
      const search = req.query.search as string | undefined;
      const sortBy = (req.query.sortBy as string) || 'updatedAt';
      const sortOrder = (req.query.sortOrder as 'asc' | 'desc') || 'desc';

      const where: any = { userId: user.userId };

      if (visibility) {
        where.visibility = visibility;
      }

      if (search) {
        where.OR = [
          { name: { contains: search, mode: 'insensitive' } },
          { description: { contains: search, mode: 'insensitive' } },
        ];
      }

      const orderBy: any = {
        [sortBy]: sortOrder,
      };

      const [canvases, total] = await Promise.all([
        db.canvas.findMany({
          where,
          orderBy,
          skip,
          take: limit,
          include: {
            _count: {
              select: { widgetInstances: true }
            }
          }
        }),
        db.canvas.count({ where }),
      ]);

      return res.status(200).json({
        success: true,
        data: {
          items: canvases.map(c => ({
            ...formatCanvas(c),
            widgetCount: c._count?.widgetInstances || 0
          })),
          total,
          page,
          pageSize: limit,
          totalPages: Math.ceil(total / limit),
        },
      });
    }

    // POST - Create canvas
    if (req.method === 'POST') {
      const { name, visibility, description, width, height, backgroundConfig, settings } = req.body;

      if (!name || typeof name !== 'string' || name.length < 1) {
        return res.status(400).json({
          success: false,
          error: 'Canvas name is required',
        });
      }

      const canvas = await db.canvas.create({
        data: {
          userId: user.userId,
          name,
          visibility: visibility || 'private',
          description: description || null,
          width: width || null,
          height: height || null,
          backgroundConfig: backgroundConfig || null,
          settings: settings || null,
        },
      });

      return res.status(201).json({
        success: true,
        data: { canvas: formatCanvas(canvas) },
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
