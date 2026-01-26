/**
 * Marketplace Item Detail API - Vercel Serverless Function
 * GET /api/marketplace/item?slug=xxx - Get single marketplace item by slug
 * GET /api/marketplace/item?id=xxx - Get single marketplace item by ID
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

// Format marketplace item for detailed response
function formatMarketplaceItemDetail(item: any) {
  const latestVersion = item.versions?.find((v: any) => v.isLatest) || item.versions?.[0];

  return {
    id: item.id,
    slug: item.slug,
    name: item.name,
    description: item.description,
    shortDescription: item.shortDescription,
    itemType: item.itemType,
    category: item.category,
    tags: item.tags || [],
    // Pricing
    isFree: item.isFree,
    oneTimePrice: item.oneTimePrice,
    monthlyPrice: item.monthlyPrice,
    yearlyPrice: item.yearlyPrice,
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
    // License
    license: item.license,
    // Creator (excluded - column may not exist yet)
    creator: null,
    // Version info
    version: {
      id: latestVersion?.id,
      version: latestVersion?.version || '1.0.0',
      changelog: latestVersion?.changelog,
      bundleUrl: latestVersion?.bundleUrl,
      createdAt: latestVersion?.createdAt?.toISOString?.() || latestVersion?.createdAt,
    },
    allVersions: item.versions?.map((v: any) => ({
      id: v.id,
      version: v.version,
      changelog: v.changelog,
      isLatest: v.isLatest,
      createdAt: v.createdAt?.toISOString?.() || v.createdAt,
    })) || [],
    // Metadata
    metadata: item.metadata,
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

  const { slug, id } = req.query;

  if ((!slug || typeof slug !== 'string') && (!id || typeof id !== 'string')) {
    return res.status(400).json({
      success: false,
      error: 'Item slug or id is required',
    });
  }

  const db = getPrisma();

  try {
    // Build where clause
    const where: any = {
      isPublished: true,
    };

    if (id && typeof id === 'string') {
      where.id = id;
    } else if (slug && typeof slug === 'string') {
      where.slug = slug;
    }

    // Fetch item with explicit select (exclude creatorId - column may not exist yet)
    const item = await db.marketplaceItem.findFirst({
      where,
      select: {
        id: true,
        slug: true,
        name: true,
        description: true,
        shortDescription: true,
        itemType: true,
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
        license: true,
        metadata: true,
        createdAt: true,
        updatedAt: true,
        versions: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            version: true,
            changelog: true,
            bundleUrl: true,
            isLatest: true,
            createdAt: true,
          },
        },
      },
    });

    if (!item) {
      return res.status(404).json({
        success: false,
        error: 'Marketplace item not found',
      });
    }

    // Increment view count (fire and forget)
    db.marketplaceItem.update({
      where: { id: item.id },
      data: { viewCount: { increment: 1 } },
    }).catch(() => {
      // Ignore view count update errors
    });

    // Get related items with explicit select (exclude creatorId - column may not exist yet)
    const relatedItems = await db.marketplaceItem.findMany({
      where: {
        id: { not: item.id },
        category: item.category,
        isPublished: true,
      },
      take: 4,
      orderBy: { downloads: 'desc' },
      select: {
        id: true,
        slug: true,
        name: true,
        shortDescription: true,
        isFree: true,
        oneTimePrice: true,
        thumbnailUrl: true,
        rating: true,
        downloads: true,
      },
    });

    return res.status(200).json({
      success: true,
      data: {
        item: formatMarketplaceItemDetail(item),
        relatedItems: relatedItems.map(ri => ({
          id: ri.id,
          slug: ri.slug,
          name: ri.name,
          shortDescription: ri.shortDescription,
          isFree: ri.isFree,
          price: ri.isFree ? 0 : (ri.oneTimePrice || 0),
          currency: 'USD',
          thumbnailUrl: ri.thumbnailUrl,
          rating: ri.rating || 0,
          downloads: ri.downloads || 0,
          creator: null, // Creator excluded - column may not exist yet
        })),
      },
    });
  } catch (error) {
    console.error('Marketplace item detail API error:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to fetch marketplace item',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}
