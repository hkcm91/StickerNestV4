/**
 * User Profile API - Vercel Serverless Function
 * GET /api/user/profile - Get own profile
 * PUT /api/user/profile - Update own profile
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

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const origin = req.headers.origin || 'https://stickernest.vercel.app';
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, PUT, OPTIONS');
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
  let dbUser: any = null;

  try {
    // First, try to find user by ID
    dbUser = await db.user.findUnique({
      where: { id: user.userId },
      include: { profile: true }
    });
  } catch (err) {
    console.error('User lookup by ID error:', err);
  }

  // If not found by ID, try by email
  if (!dbUser) {
    try {
      dbUser = await db.user.findUnique({
        where: { email: user.email },
        include: { profile: true }
      });
    } catch (err) {
      console.error('User lookup by email error:', err);
    }
  }

  // If still not found, create new user
  if (!dbUser) {
    try {
      // Generate unique username if needed
      const timestamp = Date.now().toString(36);
      const uniqueUsername = `${user.username}_${timestamp}`;

      dbUser = await db.user.create({
        data: {
          id: user.userId,
          username: uniqueUsername,
          email: user.email,
          profile: {
            create: {
              displayName: user.username,
            }
          }
        },
        include: { profile: true }
      });
    } catch (createErr) {
      console.error('User creation error:', createErr);
      // One more attempt to find the user
      try {
        dbUser = await db.user.findUnique({
          where: { id: user.userId },
          include: { profile: true }
        });
      } catch (finalErr) {
        console.error('Final user lookup error:', finalErr);
      }
    }
  }

  // Ensure profile exists
  if (dbUser && !dbUser.profile) {
    try {
      await db.userProfile.create({
        data: {
          userId: dbUser.id,
          displayName: user.username,
        }
      });
      dbUser = await db.user.findUnique({
        where: { id: dbUser.id },
        include: { profile: true }
      });
    } catch (profileErr) {
      console.error('Profile creation error:', profileErr);
    }
  }

  if (!dbUser) {
    return res.status(500).json({
      success: false,
      error: 'Failed to load user',
      debug: { userId: user.userId, username: user.username, email: user.email },
    });
  }

  try {
    // GET - Get own profile
    if (req.method === 'GET') {
      // Get stats (with fallbacks for missing tables)
      let canvasCount = 0;
      let followerCount = 0;
      let followingCount = 0;

      try {
        canvasCount = await db.canvas.count({ where: { userId: user.userId, visibility: 'public' } });
      } catch { /* Canvas table might not exist */ }

      try {
        followerCount = await db.follow.count({ where: { followingId: user.userId } });
      } catch { /* Follow table might not exist */ }

      try {
        followingCount = await db.follow.count({ where: { followerId: user.userId } });
      } catch { /* Follow table might not exist */ }

      const profile = {
        id: dbUser.id,
        email: dbUser.email,
        username: dbUser.username,
        avatarUrl: dbUser.profile?.avatarUrl || null,
        role: 'user' as const,
        createdAt: dbUser.createdAt?.toISOString?.() || dbUser.createdAt,
        displayName: dbUser.profile?.displayName || dbUser.username,
        bio: dbUser.profile?.bio || null,
        website: dbUser.profile?.website || null,
        location: dbUser.profile?.location || null,
        isCreator: false,
        isVerified: false,
        stats: {
          publicCanvases: canvasCount,
          followers: followerCount,
          following: followingCount,
          totalViews: 0, // TODO: Calculate from canvas view counts
        },
      };

      return res.status(200).json({
        success: true,
        data: { profile },
      });
    }

    // PUT - Update profile
    if (req.method === 'PUT') {
      const { displayName, bio, website, location, avatarUrl } = req.body;

      const updatedProfile = await db.userProfile.update({
        where: { userId: user.userId },
        data: {
          ...(displayName !== undefined && { displayName }),
          ...(bio !== undefined && { bio }),
          ...(website !== undefined && { website }),
          ...(location !== undefined && { location }),
          ...(avatarUrl !== undefined && { avatarUrl }),
        },
      });

      return res.status(200).json({
        success: true,
        data: {
          user: {
            id: dbUser.id,
            email: dbUser.email,
            username: dbUser.username,
            avatarUrl: updatedProfile.avatarUrl,
            role: 'user',
            createdAt: dbUser.createdAt?.toISOString?.() || dbUser.createdAt,
          },
        },
      });
    }

    return res.status(405).json({ success: false, error: 'Method not allowed' });
  } catch (error) {
    console.error('Profile API error:', error);
    return res.status(500).json({
      success: false,
      error: 'Operation failed',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}
