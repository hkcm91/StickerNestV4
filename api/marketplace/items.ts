/**
 * Marketplace Items API - Vercel Serverless Function
 * GET /api/marketplace/items - List marketplace items (public)
 */

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { PrismaClient } from '@prisma/client';

// Singleton Prisma client
let prisma: PrismaClient | null = null;

function getPrisma(): PrismaClient {
  if (!prisma) {
    prisma = new PrismaClient();
  }
  return prisma;
}

// Format marketplace item for response
function formatMarketplaceItem(item: any) {
  const latestVersion = item.versions?.[0];

  return {
    id: item.id,
    slug: item.slug,
    name: item.name,
    description: item.description,
    shortDescription: item.shortDescription,
    category: item.category,
    tags: item.tags || [],
    // Pricing
    isFree: item.isFree,
    oneTimePrice: item.oneTimePrice,
    monthlyPrice: item.monthlyPrice,
    yearlyPrice: item.yearlyPrice,
    // For backwards compatibility, expose a simple price
    price: item.isFree ? 0 : (item.oneTimePrice || 0),
    currency: 'USD',
    // Media
    thumbnailUrl: item.thumbnailUrl,
    previewUrls: item.previewUrls || [],
    previewVideo: item.previewVideo,
    // Status flags
    isPublished: item.isPublished,
    isFeatured: item.isFeatured,
    isOfficial: item.isOfficial,
    isVerified: item.isVerified,
    // Stats
    downloads: item.downloads || 0,
    rating: item.rating || 0,
    ratingCount: item.ratingCount || 0,
    viewCount: item.viewCount || 0,
    // Creator
    creator: item.creator ? {
      id: item.creator.id,
      username: item.creator.username,
      avatarUrl: item.creator.profile?.avatarUrl || null,
      displayName: item.creator.profile?.displayName || item.creator.username,
    } : null,
    version: latestVersion?.version || '1.0.0',
    createdAt: item.createdAt?.toISOString?.() || item.createdAt,
    updatedAt: item.updatedAt?.toISOString?.() || item.updatedAt,
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  // Set CORS headers - marketplace is public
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

  const db = getPrisma();

  try {
    // Parse query parameters
    const page = parseInt(req.query.page as string, 10) || 1;
    const pageSize = Math.min(parseInt(req.query.pageSize as string, 10) || 20, 100);
    const skip = (page - 1) * pageSize;

    const category = req.query.category as string | undefined;
    const search = req.query.search as string | undefined;
    const featured = req.query.featured === 'true';
    const priceFilter = req.query.price as string | undefined; // 'free', 'paid', or undefined for all
    const sortBy = (req.query.sortBy as string) || 'createdAt';
    const sortOrder = (req.query.sortOrder as 'asc' | 'desc') || 'desc';

    // Build where clause - only published items
    const where: any = {
      isPublished: true,
    };

    if (category) {
      where.category = category;
    }

    if (featured) {
      where.isFeatured = true;
    }

    if (priceFilter === 'free') {
      where.isFree = true;
    } else if (priceFilter === 'paid') {
      where.isFree = false;
    }

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { shortDescription: { contains: search, mode: 'insensitive' } },
        { tags: { hasSome: [search.toLowerCase()] } },
      ];
    }

    // Build orderBy
    const orderBy: any = {};
    if (sortBy === 'price') {
      orderBy.oneTimePrice = sortOrder;
    } else if (sortBy === 'downloads') {
      orderBy.downloads = sortOrder;
    } else if (sortBy === 'rating') {
      orderBy.rating = sortOrder;
    } else if (sortBy === 'featured') {
      orderBy.isFeatured = 'desc';
    } else {
      orderBy.createdAt = sortOrder;
    }

    // Fetch items with explicit select (exclude creatorId - column may not exist yet)
    const [items, total] = await Promise.all([
      db.marketplaceItem.findMany({
        where,
        orderBy,
        skip,
        take: pageSize,
        select: {
          id: true,
          slug: true,
          name: true,
          description: true,
          shortDescription: true,
          category: true,
          tags: true,
          isFree: true,
          oneTimePrice: true,
          monthlyPrice: true,
          yearlyPrice: true,
          thumbnailUrl: true,
          previewUrls: true,
          previewVideo: true,
          isPublished: true,
          isFeatured: true,
          isOfficial: true,
          isVerified: true,
          downloads: true,
          rating: true,
          ratingCount: true,
          viewCount: true,
          createdAt: true,
          updatedAt: true,
          versions: {
            where: { isLatest: true },
            take: 1,
            select: {
              version: true,
            },
          },
        },
      }),
      db.marketplaceItem.count({ where }),
    ]);

    // Get available categories for filtering
    const categories = await db.marketplaceItem.groupBy({
      by: ['category'],
      where: {
        isPublished: true,
      },
      _count: { category: true },
    });

    return res.status(200).json({
      success: true,
      data: {
        items: items.map(formatMarketplaceItem),
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
        filters: {
          categories: categories.map(c => ({
            name: c.category,
            count: c._count.category,
          })),
        },
      },
    });
  } catch (error) {
    console.error('Marketplace items API error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch marketplace items',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}
