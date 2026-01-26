/**
 * Marketplace Item Detail API - Vercel Serverless Function
 * GET /api/marketplace/[slug] - Get single marketplace item by slug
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
    category: item.category,
    subcategory: item.subcategory,
    tags: item.tags || [],
    price: item.price,
    currency: item.currency || 'USD',
    thumbnailUrl: item.thumbnailUrl,
    previewImages: item.previewImages || [],
    previewVideoUrl: item.previewVideoUrl,
    demoData: item.demoData,
    status: item.status,
    visibility: item.visibility,
    featured: item.featured || false,
    downloads: item.downloads || 0,
    rating: item.rating || 0,
    reviewCount: item.reviewCount || 0,
    notionTemplateUrl: item.notionTemplateUrl,
    creator: item.creator ? {
      id: item.creator.id,
      username: item.creator.username,
      avatarUrl: item.creator.profile?.avatarUrl || null,
      displayName: item.creator.profile?.displayName || item.creator.username,
      bio: item.creator.profile?.bio || null,
    } : null,
    version: {
      id: latestVersion?.id,
      version: latestVersion?.version || '1.0.0',
      changelog: latestVersion?.changelog,
      publishedAt: latestVersion?.publishedAt?.toISOString?.() || latestVersion?.publishedAt,
    },
    allVersions: item.versions?.map((v: any) => ({
      id: v.id,
      version: v.version,
      changelog: v.changelog,
      isLatest: v.isLatest,
      publishedAt: v.publishedAt?.toISOString?.() || v.publishedAt,
    })) || [],
    pipelineConfig: latestVersion?.pipelineConfig,
    widgetManifests: latestVersion?.widgetManifests,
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

  const { slug } = req.query;

  if (!slug || typeof slug !== 'string') {
    return res.status(400).json({
      success: false,
      error: 'Item slug is required',
    });
  }

  const db = getPrisma();

  try {
    // Fetch item by slug with all related data
    const item = await db.marketplaceItem.findFirst({
      where: {
        slug,
        status: 'published',
        visibility: 'public',
      },
      include: {
        creator: {
          include: {
            profile: true,
          },
        },
        versions: {
          orderBy: { publishedAt: 'desc' },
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

    // Get related items in same category
    const relatedItems = await db.marketplaceItem.findMany({
      where: {
        id: { not: item.id },
        category: item.category,
        status: 'published',
        visibility: 'public',
      },
      take: 4,
      orderBy: { downloads: 'desc' },
      include: {
        creator: {
          include: {
            profile: true,
          },
        },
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
          price: ri.price,
          currency: ri.currency || 'USD',
          thumbnailUrl: ri.thumbnailUrl,
          rating: ri.rating || 0,
          downloads: ri.downloads || 0,
          creator: ri.creator ? {
            username: ri.creator.username,
            displayName: ri.creator.profile?.displayName || ri.creator.username,
          } : null,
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
