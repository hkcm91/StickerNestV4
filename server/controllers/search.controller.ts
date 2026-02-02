/**
 * Search Controller
 * Handles search endpoints for canvases, users, widgets, and unified search
 */

import type { Request, Response } from 'express';
import { db } from '../db/client.js';
import { logger } from '../utils/logger.js';
import type { AuthUser } from '../middleware/auth.middleware.js';
import type { Prisma } from '@prisma/client';

// ============================================
// Search Canvases
// ============================================

/**
 * Search canvases by name/description
 * GET /api/search/canvases?q=...&page=1&limit=20
 */
export async function searchCanvases(req: Request, res: Response): Promise<void> {
  try {
    const { q, page = '1', pageSize, limit = '20' } = req.query;
    const effectiveLimit = pageSize || limit;

    if (!q || typeof q !== 'string') {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Search query is required' },
      });
      return;
    }

    const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(effectiveLimit as string, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    // Build where clause - only search public canvases
    const where: Prisma.CanvasWhereInput = {
      visibility: 'public',
      OR: [
        { name: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { slug: { contains: q, mode: 'insensitive' } },
      ],
    };

    const [canvases, total] = await Promise.all([
      db.canvas.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              username: true,
              profile: {
                select: {
                  displayName: true,
                  avatarUrl: true,
                  isVerified: true,
                },
              },
            },
          },
        },
        orderBy: [
          { viewCount: 'desc' }, // Relevance approximation: more views = more relevant
          { createdAt: 'desc' },
        ],
        skip,
        take: limitNum,
      }),
      db.canvas.count({ where }),
    ]);

    // Transform results
    const items = canvases.map((canvas) => ({
      id: canvas.id,
      name: canvas.name,
      slug: canvas.slug,
      description: canvas.description,
      thumbnailUrl: canvas.thumbnailUrl,
      visibility: canvas.visibility,
      viewCount: canvas.viewCount,
      createdAt: canvas.createdAt.toISOString(),
      updatedAt: canvas.updatedAt.toISOString(),
      owner: {
        id: canvas.user.id,
        username: canvas.user.username,
        displayName: canvas.user.profile?.displayName,
        avatarUrl: canvas.user.profile?.avatarUrl,
        isVerified: canvas.user.profile?.isVerified || false,
      },
    }));

    res.json({
      success: true,
      data: {
        items,
        total,
        page: pageNum,
        pageSize: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    logger.error({ error }, 'Failed to search canvases');
    res.status(500).json({ success: false, error: 'Failed to search canvases' });
  }
}

// ============================================
// Search Users
// ============================================

/**
 * Search users by username/display name
 * GET /api/search/users?q=...&page=1&limit=20
 */
export async function searchUsers(req: Request, res: Response): Promise<void> {
  try {
    const { q, page = '1', pageSize, limit = '20' } = req.query;
    const effectiveLimit = pageSize || limit;

    if (!q || typeof q !== 'string') {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Search query is required' },
      });
      return;
    }

    const currentUser = (req as Request & { user?: AuthUser }).user;
    const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(effectiveLimit as string, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    // Build where clause - respect privacy settings
    const where: Prisma.UserWhereInput = {
      OR: [
        { username: { contains: q, mode: 'insensitive' } },
        {
          profile: {
            displayName: { contains: q, mode: 'insensitive' },
          },
        },
      ],
      // Only show users who aren't private (unless it's the current user)
      AND: currentUser
        ? {
            OR: [
              { id: currentUser.userId },
              { profile: { privacyMode: { not: 'private' } } },
              { profile: null }, // Users without profiles default to public
            ],
          }
        : {
            OR: [
              { profile: { privacyMode: { not: 'private' } } },
              { profile: null },
            ],
          },
    };

    const [users, total] = await Promise.all([
      db.user.findMany({
        where,
        include: {
          profile: {
            select: {
              displayName: true,
              avatarUrl: true,
              bio: true,
              privacyMode: true,
              isVerified: true,
              followerCount: true,
              followingCount: true,
              canvasCount: true,
            },
          },
          creatorAccount: {
            select: {
              status: true,
            },
          },
        },
        orderBy: [
          // Verified users first, then by follower count
          { profile: { isVerified: 'desc' } },
          { profile: { followerCount: 'desc' } },
        ],
        skip,
        take: limitNum,
      }),
      db.user.count({ where }),
    ]);

    // Transform results
    const items = users.map((user) => ({
      id: user.id,
      username: user.username,
      displayName: user.profile?.displayName || user.username,
      avatarUrl: user.profile?.avatarUrl || null,
      bio: user.profile?.bio || null,
      isVerified: user.profile?.isVerified || false,
      isCreator: user.creatorAccount?.status === 'active',
      followerCount: user.profile?.followerCount || 0,
      followingCount: user.profile?.followingCount || 0,
      canvasCount: user.profile?.canvasCount || 0,
      createdAt: user.createdAt.toISOString(),
    }));

    res.json({
      success: true,
      data: {
        items,
        total,
        page: pageNum,
        pageSize: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    logger.error({ error }, 'Failed to search users');
    res.status(500).json({ success: false, error: 'Failed to search users' });
  }
}

// ============================================
// Search Widgets
// ============================================

/**
 * Search widgets by name/type
 * GET /api/search/widgets?q=...&page=1&limit=20
 */
export async function searchWidgets(req: Request, res: Response): Promise<void> {
  try {
    const { q, page = '1', pageSize, limit = '20', type } = req.query;
    const effectiveLimit = pageSize || limit;

    if (!q || typeof q !== 'string') {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Search query is required' },
      });
      return;
    }

    const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(effectiveLimit as string, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    // Build where clause - only search published widgets
    const where: Prisma.MarketplaceItemWhereInput = {
      isPublished: true,
      itemType: type
        ? (type as 'canvas_widget' | 'system_widget')
        : { in: ['canvas_widget', 'system_widget'] },
      OR: [
        { name: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { shortDescription: { contains: q, mode: 'insensitive' } },
        { tags: { hasSome: [q.toLowerCase()] } },
        { category: { contains: q, mode: 'insensitive' } },
      ],
    };

    const [widgets, total] = await Promise.all([
      db.marketplaceItem.findMany({
        where,
        include: {
          creator: {
            select: {
              id: true,
              username: true,
              profile: {
                select: {
                  displayName: true,
                  avatarUrl: true,
                  isVerified: true,
                },
              },
            },
          },
        },
        orderBy: [{ isFeatured: 'desc' }, { rating: 'desc' }, { downloads: 'desc' }],
        skip,
        take: limitNum,
      }),
      db.marketplaceItem.count({ where }),
    ]);

    // Transform results
    const items = widgets.map((widget) => ({
      id: widget.id,
      slug: widget.slug,
      name: widget.name,
      description: widget.description,
      shortDescription: widget.shortDescription,
      itemType: widget.itemType,
      category: widget.category,
      tags: widget.tags,
      thumbnailUrl: widget.thumbnailUrl,
      previewUrls: widget.previewUrls,
      isFree: widget.isFree,
      oneTimePrice: widget.oneTimePrice,
      monthlyPrice: widget.monthlyPrice,
      yearlyPrice: widget.yearlyPrice,
      rating: widget.rating,
      ratingCount: widget.ratingCount,
      downloads: widget.downloads,
      installCount: widget.installCount,
      isFeatured: widget.isFeatured,
      isVerified: widget.isVerified,
      isOfficial: widget.isOfficial,
      creator: widget.creator
        ? {
            id: widget.creator.id,
            username: widget.creator.username,
            displayName: widget.creator.profile?.displayName,
            avatarUrl: widget.creator.profile?.avatarUrl,
            isVerified: widget.creator.profile?.isVerified || false,
          }
        : null,
      createdAt: widget.createdAt.toISOString(),
      updatedAt: widget.updatedAt.toISOString(),
    }));

    res.json({
      success: true,
      data: {
        items,
        total,
        page: pageNum,
        pageSize: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    logger.error({ error }, 'Failed to search widgets');
    res.status(500).json({ success: false, error: 'Failed to search widgets' });
  }
}

// ============================================
// Unified Search
// ============================================

/**
 * Unified search across all types
 * GET /api/search?q=...&type=all
 */
export async function searchAll(req: Request, res: Response): Promise<void> {
  try {
    const { q, type = 'all', page = '1', pageSize, limit = '20' } = req.query;
    const effectiveLimit = pageSize || limit;

    if (!q || typeof q !== 'string') {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Search query is required' },
      });
      return;
    }

    const currentUser = (req as Request & { user?: AuthUser }).user;
    const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(effectiveLimit as string, 10) || 20));
    const skip = (pageNum - 1) * limitNum;
    const searchType = (type as string) || 'all';

    // For unified search, we limit results per type
    const perTypeLimit = searchType === 'all' ? Math.ceil(limitNum / 3) : limitNum;

    const results: {
      canvases: { items: unknown[]; total: number };
      users: { items: unknown[]; total: number };
      widgets: { items: unknown[]; total: number };
    } = {
      canvases: { items: [], total: 0 },
      users: { items: [], total: 0 },
      widgets: { items: [], total: 0 },
    };

    // Search canvases
    if (searchType === 'all' || searchType === 'canvases') {
      const canvasWhere: Prisma.CanvasWhereInput = {
        visibility: 'public',
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { description: { contains: q, mode: 'insensitive' } },
        ],
      };

      const [canvases, canvasTotal] = await Promise.all([
        db.canvas.findMany({
          where: canvasWhere,
          include: {
            user: {
              select: {
                id: true,
                username: true,
                profile: {
                  select: {
                    displayName: true,
                    avatarUrl: true,
                    isVerified: true,
                  },
                },
              },
            },
          },
          orderBy: [{ viewCount: 'desc' }, { createdAt: 'desc' }],
          skip: searchType === 'canvases' ? skip : 0,
          take: perTypeLimit,
        }),
        db.canvas.count({ where: canvasWhere }),
      ]);

      results.canvases = {
        items: canvases.map((canvas) => ({
          id: canvas.id,
          name: canvas.name,
          slug: canvas.slug,
          description: canvas.description,
          thumbnailUrl: canvas.thumbnailUrl,
          visibility: canvas.visibility,
          viewCount: canvas.viewCount,
          createdAt: canvas.createdAt.toISOString(),
          owner: {
            id: canvas.user.id,
            username: canvas.user.username,
            displayName: canvas.user.profile?.displayName,
            avatarUrl: canvas.user.profile?.avatarUrl,
            isVerified: canvas.user.profile?.isVerified || false,
          },
        })),
        total: canvasTotal,
      };
    }

    // Search users
    if (searchType === 'all' || searchType === 'users') {
      const userWhere: Prisma.UserWhereInput = {
        OR: [
          { username: { contains: q, mode: 'insensitive' } },
          { profile: { displayName: { contains: q, mode: 'insensitive' } } },
        ],
        AND: currentUser
          ? {
              OR: [
                { id: currentUser.userId },
                { profile: { privacyMode: { not: 'private' } } },
                { profile: null },
              ],
            }
          : {
              OR: [{ profile: { privacyMode: { not: 'private' } } }, { profile: null }],
            },
      };

      const [users, userTotal] = await Promise.all([
        db.user.findMany({
          where: userWhere,
          include: {
            profile: {
              select: {
                displayName: true,
                avatarUrl: true,
                bio: true,
                isVerified: true,
                followerCount: true,
                followingCount: true,
                canvasCount: true,
              },
            },
            creatorAccount: {
              select: { status: true },
            },
          },
          orderBy: [
            { profile: { isVerified: 'desc' } },
            { profile: { followerCount: 'desc' } },
          ],
          skip: searchType === 'users' ? skip : 0,
          take: perTypeLimit,
        }),
        db.user.count({ where: userWhere }),
      ]);

      results.users = {
        items: users.map((user) => ({
          id: user.id,
          username: user.username,
          displayName: user.profile?.displayName || user.username,
          avatarUrl: user.profile?.avatarUrl || null,
          bio: user.profile?.bio || null,
          isVerified: user.profile?.isVerified || false,
          isCreator: user.creatorAccount?.status === 'active',
          followerCount: user.profile?.followerCount || 0,
          followingCount: user.profile?.followingCount || 0,
          canvasCount: user.profile?.canvasCount || 0,
        })),
        total: userTotal,
      };
    }

    // Search widgets
    if (searchType === 'all' || searchType === 'widgets') {
      const widgetWhere: Prisma.MarketplaceItemWhereInput = {
        isPublished: true,
        itemType: { in: ['canvas_widget', 'system_widget'] },
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { description: { contains: q, mode: 'insensitive' } },
          { shortDescription: { contains: q, mode: 'insensitive' } },
          { tags: { hasSome: [q.toLowerCase()] } },
        ],
      };

      const [widgets, widgetTotal] = await Promise.all([
        db.marketplaceItem.findMany({
          where: widgetWhere,
          include: {
            creator: {
              select: {
                id: true,
                username: true,
                profile: {
                  select: {
                    displayName: true,
                    avatarUrl: true,
                    isVerified: true,
                  },
                },
              },
            },
          },
          orderBy: [{ isFeatured: 'desc' }, { rating: 'desc' }, { downloads: 'desc' }],
          skip: searchType === 'widgets' ? skip : 0,
          take: perTypeLimit,
        }),
        db.marketplaceItem.count({ where: widgetWhere }),
      ]);

      results.widgets = {
        items: widgets.map((widget) => ({
          id: widget.id,
          slug: widget.slug,
          name: widget.name,
          description: widget.description,
          shortDescription: widget.shortDescription,
          itemType: widget.itemType,
          category: widget.category,
          tags: widget.tags,
          thumbnailUrl: widget.thumbnailUrl,
          isFree: widget.isFree,
          oneTimePrice: widget.oneTimePrice,
          rating: widget.rating,
          ratingCount: widget.ratingCount,
          downloads: widget.downloads,
          isFeatured: widget.isFeatured,
          isVerified: widget.isVerified,
          creator: widget.creator
            ? {
                id: widget.creator.id,
                username: widget.creator.username,
                displayName: widget.creator.profile?.displayName,
                avatarUrl: widget.creator.profile?.avatarUrl,
                isVerified: widget.creator.profile?.isVerified || false,
              }
            : null,
        })),
        total: widgetTotal,
      };
    }

    // Calculate total for pagination when searching a specific type
    let total = results.canvases.total + results.users.total + results.widgets.total;
    if (searchType === 'canvases') total = results.canvases.total;
    else if (searchType === 'users') total = results.users.total;
    else if (searchType === 'widgets') total = results.widgets.total;

    res.json({
      success: true,
      data: {
        ...results,
        query: q,
        type: searchType,
        page: pageNum,
        pageSize: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    logger.error({ error }, 'Failed to perform unified search');
    res.status(500).json({ success: false, error: 'Failed to perform search' });
  }
}

// ============================================
// Search Suggestions / Autocomplete
// ============================================

/**
 * Get search suggestions for autocomplete
 * GET /api/search/suggestions?q=...
 */
export async function getSuggestions(req: Request, res: Response): Promise<void> {
  try {
    const { q } = req.query;

    if (!q || typeof q !== 'string' || q.length < 2) {
      res.json({ success: true, data: { suggestions: [] } });
      return;
    }

    const limit = 5;

    // Get suggestions from multiple sources
    const [canvasNames, usernames, widgetNames] = await Promise.all([
      db.canvas.findMany({
        where: {
          visibility: 'public',
          name: { contains: q, mode: 'insensitive' },
        },
        select: { name: true },
        take: limit,
        distinct: ['name'],
      }),
      db.user.findMany({
        where: {
          OR: [
            { username: { contains: q, mode: 'insensitive' } },
            { profile: { displayName: { contains: q, mode: 'insensitive' } } },
          ],
          OR: [{ profile: { privacyMode: { not: 'private' } } }, { profile: null }],
        },
        select: {
          username: true,
          profile: { select: { displayName: true } },
        },
        take: limit,
      }),
      db.marketplaceItem.findMany({
        where: {
          isPublished: true,
          itemType: { in: ['canvas_widget', 'system_widget'] },
          name: { contains: q, mode: 'insensitive' },
        },
        select: { name: true },
        take: limit,
        distinct: ['name'],
      }),
    ]);

    // Combine and deduplicate suggestions
    const suggestionsSet = new Set<string>();

    canvasNames.forEach((c) => suggestionsSet.add(c.name));
    usernames.forEach((u) => {
      suggestionsSet.add(`@${u.username}`);
      if (u.profile?.displayName) {
        suggestionsSet.add(u.profile.displayName);
      }
    });
    widgetNames.forEach((w) => suggestionsSet.add(w.name));

    const suggestions = Array.from(suggestionsSet).slice(0, 10);

    res.json({
      success: true,
      data: { suggestions },
    });
  } catch (error) {
    logger.error({ error }, 'Failed to get search suggestions');
    res.status(500).json({ success: false, error: 'Failed to get suggestions' });
  }
}
