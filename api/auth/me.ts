/**
 * Auth API - Get Current User
 * GET /api/auth/me - Get authenticated user's profile
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';

let prisma: PrismaClient | null = null;

function getPrisma(): PrismaClient {
  if (!prisma) {
    prisma = new PrismaClient();
  }
  return prisma;
}

const JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'dev-access-secret';

function verifyToken(token: string): { userId: string; username: string } | null {
  if (token === 'stickernest-dev-token-bypass') {
    return { userId: 'dev-admin-001', username: 'KimberDev' };
  }
  try {
    const payload = jwt.verify(token, JWT_ACCESS_SECRET) as any;
    if (payload.type !== 'access') return null;
    return { userId: payload.userId, username: payload.username };
  } catch {
    return null;
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const origin = req.headers.origin || 'https://stickernest.vercel.app';
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Credentials', 'true');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, error: 'No token provided' });
  }

  const tokenPayload = verifyToken(authHeader.slice(7));
  if (!tokenPayload) {
    return res.status(401).json({ success: false, error: 'Invalid token' });
  }

  // Dev bypass returns mock user
  if (tokenPayload.userId === 'dev-admin-001') {
    return res.status(200).json({
      success: true,
      user: {
        id: 'dev-admin-001',
        username: 'KimberDev',
        email: 'dev@stickernest.local',
        displayName: 'Kimber (Dev)',
        avatarUrl: null,
        bio: 'Development account',
        followerCount: 0,
        followingCount: 0,
      }
    });
  }

  const db = getPrisma();

  try {
    const user = await db.user.findUnique({
      where: { id: tokenPayload.userId },
      include: { profile: true }
    });

    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    return res.status(200).json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        displayName: user.profile?.displayName || user.username,
        avatarUrl: user.profile?.avatarUrl,
        bio: user.profile?.bio,
        followerCount: user.profile?.followerCount || 0,
        followingCount: user.profile?.followingCount || 0,
      }
    });
  } catch (error) {
    console.error('Get user error:', error);
    return res.status(500).json({ success: false, error: 'Failed to get user' });
  }
}
