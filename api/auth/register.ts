/**
 * Auth API - Register
 * POST /api/auth/register - Create new user account
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomBytes } from 'crypto';

let prisma: PrismaClient | null = null;

function getPrisma(): PrismaClient {
  if (!prisma) {
    prisma = new PrismaClient();
  }
  return prisma;
}

const JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'dev-access-secret';
const REFRESH_TOKEN_EXPIRY_DAYS = 7;

function generateAccessToken(userId: string, username: string): string {
  return jwt.sign(
    { userId, username, type: 'access' },
    JWT_ACCESS_SECRET,
    { expiresIn: '15m' }
  );
}

function generateRefreshToken(): string {
  return randomBytes(64).toString('hex');
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const origin = req.headers.origin || 'https://stickernest.vercel.app';
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Credentials', 'true');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const { email, password, username, displayName } = req.body;

  // Validation
  if (!email || !password || !username) {
    return res.status(400).json({
      success: false,
      error: 'Email, password, and username are required'
    });
  }

  if (password.length < 8) {
    return res.status(400).json({
      success: false,
      error: 'Password must be at least 8 characters'
    });
  }

  if (username.length < 3 || username.length > 30) {
    return res.status(400).json({
      success: false,
      error: 'Username must be 3-30 characters'
    });
  }

  if (!/^[a-zA-Z0-9_]+$/.test(username)) {
    return res.status(400).json({
      success: false,
      error: 'Username can only contain letters, numbers, and underscores'
    });
  }

  const db = getPrisma();

  try {
    // Check if email already exists
    const existingEmail = await db.user.findUnique({
      where: { email: email.toLowerCase() }
    });

    if (existingEmail) {
      return res.status(409).json({
        success: false,
        error: 'Email already registered'
      });
    }

    // Check if username already exists
    const existingUsername = await db.user.findUnique({
      where: { username: username.toLowerCase() }
    });

    if (existingUsername) {
      return res.status(409).json({
        success: false,
        error: 'Username already taken'
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create user with profile
    const user = await db.user.create({
      data: {
        email: email.toLowerCase(),
        username: username.toLowerCase(),
        password: hashedPassword,
        profile: {
          create: {
            displayName: displayName || username,
          }
        }
      },
      include: { profile: true }
    });

    // Generate tokens
    const accessToken = generateAccessToken(user.id, user.username);
    const refreshToken = generateRefreshToken();
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

    // Store refresh token
    await db.session.create({
      data: {
        userId: user.id,
        refreshToken,
        expiresAt,
        userAgent: req.headers['user-agent'] || null,
        ipAddress: (req.headers['x-forwarded-for'] as string)?.split(',')[0] || null,
      }
    });

    // Set refresh token cookie
    res.setHeader('Set-Cookie', [
      `refreshToken=${refreshToken}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60}`
    ]);

    return res.status(201).json({
      success: true,
      accessToken,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        displayName: user.profile?.displayName || user.username,
        avatarUrl: user.profile?.avatarUrl,
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    return res.status(500).json({
      success: false,
      error: 'Registration failed'
    });
  }
}
