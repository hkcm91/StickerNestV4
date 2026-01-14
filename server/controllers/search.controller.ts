import { Request, Response } from 'express';
import { db } from '../db/client.js';
import { asyncHandler } from '../middleware/error.middleware.js';

/**
 * Search users
 * GET /api/search/users
 */
export const searchUsers = asyncHandler(async (req: Request, res: Response) => {
  const { q, page = '1', pageSize, limit = '20' } = req.query;
  // Support both pageSize and limit parameters
  const effectivePageSize = pageSize || limit;

  if (!q || typeof q !== 'string') {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Search query is required',
      },
    });
    return;
  }

  const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
  const pageSizeNum = Math.min(50, Math.max(1, parseInt(effectivePageSize as string, 10) || 20));
  const skip = (pageNum - 1) * pageSizeNum;

  // Search users by username or displayName (case-insensitive)
  const searchTerm = q.toLowerCase();

  const [users, total] = await Promise.all([
    db.user.findMany({
      where: {
        OR: [
          { username: { contains: searchTerm, mode: 'insensitive' } },
          { profile: { displayName: { contains: searchTerm, mode: 'insensitive' } } },
        ],
      },
      include: {
        profile: true,
      },
      skip,
      take: pageSizeNum,
      orderBy: { createdAt: 'desc' },
    }),
    db.user.count({
      where: {
        OR: [
          { username: { contains: searchTerm, mode: 'insensitive' } },
          { profile: { displayName: { contains: searchTerm, mode: 'insensitive' } } },
        ],
      },
    }),
  ]);

  const searchableUsers = users.map(user => ({
    id: user.id,
    username: user.username,
    displayName: user.profile?.displayName || user.username,
    avatarUrl: user.profile?.avatarUrl || null,
    bio: user.profile?.bio || null,
    isVerified: user.profile?.isVerified || false,
    isCreator: false,
    followerCount: user.profile?.followerCount || 0,
    canvasCount: user.profile?.canvasCount || 0,
  }));

  res.json({
    success: true,
    data: {
      users: searchableUsers,
      total,
      page: pageNum,
      pageSize: pageSizeNum,
      totalPages: Math.ceil(total / pageSizeNum),
    },
  });
});
