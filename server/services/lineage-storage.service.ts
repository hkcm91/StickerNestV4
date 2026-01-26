/**
 * StickerNest v2 - Lineage Storage Service
 *
 * Database-backed implementation of LineageStorage interface.
 * Bridges the AssetLineageEngine with Prisma/Supabase persistence.
 *
 * Features:
 * - Stores asset references and dependencies in database
 * - Provides caching layer for frequently accessed lineage data
 * - Supports both marketplace items and generic assets
 *
 * @version 1.0.0
 */

import { db } from '../db/client.js';
import { log } from '../utils/logger.js';
import type { Prisma } from '@prisma/client';

// =============================================================================
// Types (Matching AssetLineageEngine interface)
// =============================================================================

export type AssetType =
  | 'widget'
  | 'pipeline'
  | 'sticker'
  | 'sticker-pack'
  | 'theme'
  | 'template'
  | 'scene'
  | 'asset';

export type DerivationType = 'original' | 'modified' | 'incorporated' | 'reference';

export type VisibilityLevel = 'public' | 'obfuscated' | 'private';
export type AIAccessLevel = 'none' | 'read' | 'edit' | 'full';

export interface LicenseConfig {
  visibility: VisibilityLevel;
  aiAccess: AIAccessLevel;
  derivativeRules: {
    allowFork: boolean;
    requireCredit: boolean;
    requireRoyalty?: boolean;
    forkRestrictions?: string;
    commercialDerivatives?: boolean;
    allowLicenseChange?: boolean;
  };
  royalties: {
    enable: boolean;
    rate: number;
    contributors?: Array<{
      id: string;
      role: string;
      share: number;
    }>;
    stackable?: boolean;
  };
  resale?: {
    allowResale: boolean;
    allowInMarketplace: boolean;
    allowBundling: boolean;
  };
  trainingOptOut?: boolean;
}

export interface AssetReference {
  assetId: string;
  name: string;
  assetType: AssetType;
  creatorId: string;
  creatorName?: string;
  license: LicenseConfig;
  version: string;
}

export interface AssetDependency {
  parentAssetId: string;
  derivationType: DerivationType;
  description?: string;
}

/**
 * LineageStorage interface (matches frontend AssetLineageEngine)
 */
export interface LineageStorage {
  getAsset(assetId: string): Promise<AssetReference | null>;
  getDependencies(assetId: string): Promise<AssetDependency[]>;
  getChildren(assetId: string): Promise<string[]>;
  saveDependency(childId: string, dependency: AssetDependency): Promise<void>;
  removeDependency(childId: string, parentId: string): Promise<void>;
}

// =============================================================================
// Database-backed Lineage Storage
// =============================================================================

class LineageStorageService implements LineageStorage {
  private assetCache: Map<string, { asset: AssetReference; expiry: number }> = new Map();
  private dependencyCache: Map<string, { deps: AssetDependency[]; expiry: number }> = new Map();
  private cacheTimeout = 5 * 60 * 1000; // 5 minutes

  /**
   * Get asset reference by ID
   * Attempts to load from marketplace_items first, then falls back to asset_license_manifests
   */
  async getAsset(assetId: string): Promise<AssetReference | null> {
    // Check cache
    const cached = this.assetCache.get(assetId);
    if (cached && cached.expiry > Date.now()) {
      return cached.asset;
    }

    // Try loading from marketplace_items
    const marketplaceItem = await db.marketplaceItem.findUnique({
      where: { id: assetId },
      include: {
        creator: {
          select: { displayName: true },
        },
        currentVersion: {
          select: { version: true },
        },
      },
    });

    if (marketplaceItem) {
      // Get license from manifest if available
      const manifest = await db.assetLicenseManifest.findFirst({
        where: { itemId: assetId },
        orderBy: { createdAt: 'desc' },
      });

      const license = this.parseLicenseConfig(manifest?.licenseConfig);

      const asset: AssetReference = {
        assetId: marketplaceItem.id,
        name: marketplaceItem.name,
        assetType: this.mapItemTypeToAssetType(marketplaceItem.itemType),
        creatorId: marketplaceItem.creatorId,
        creatorName: marketplaceItem.creator.displayName || undefined,
        license: license || this.getDefaultLicense(),
        version: marketplaceItem.currentVersion?.version || '1.0.0',
      };

      this.assetCache.set(assetId, { asset, expiry: Date.now() + this.cacheTimeout });
      return asset;
    }

    // Asset not found
    return null;
  }

  /**
   * Get all dependencies of an asset (parents)
   */
  async getDependencies(assetId: string): Promise<AssetDependency[]> {
    // Check cache
    const cached = this.dependencyCache.get(assetId);
    if (cached && cached.expiry > Date.now()) {
      return cached.deps;
    }

    const dependencies = await db.assetDependency.findMany({
      where: { childItemId: assetId },
      select: {
        parentItemId: true,
        derivationType: true,
        description: true,
      },
    });

    const deps: AssetDependency[] = dependencies.map(d => ({
      parentAssetId: d.parentItemId,
      derivationType: d.derivationType as DerivationType,
      description: d.description || undefined,
    }));

    this.dependencyCache.set(assetId, { deps, expiry: Date.now() + this.cacheTimeout });
    return deps;
  }

  /**
   * Get all children of an asset (assets that depend on this)
   */
  async getChildren(assetId: string): Promise<string[]> {
    const children = await db.assetDependency.findMany({
      where: { parentItemId: assetId },
      select: { childItemId: true },
    });

    return children.map(c => c.childItemId);
  }

  /**
   * Save a dependency relationship
   */
  async saveDependency(childId: string, dependency: AssetDependency): Promise<void> {
    // Get parent license for snapshot
    const parentManifest = await db.assetLicenseManifest.findFirst({
      where: { itemId: dependency.parentAssetId },
      orderBy: { createdAt: 'desc' },
    });

    await db.assetDependency.upsert({
      where: {
        childItemId_parentItemId: {
          childItemId: childId,
          parentItemId: dependency.parentAssetId,
        },
      },
      create: {
        childItemId: childId,
        parentItemId: dependency.parentAssetId,
        derivationType: dependency.derivationType,
        description: dependency.description,
        parentLicenseSnapshot: parentManifest?.licenseConfig || null,
      },
      update: {
        derivationType: dependency.derivationType,
        description: dependency.description,
        parentLicenseSnapshot: parentManifest?.licenseConfig || null,
      },
    });

    // Invalidate cache
    this.dependencyCache.delete(childId);

    log.debug('[LineageStorage] Saved dependency', {
      childId,
      parentId: dependency.parentAssetId,
      type: dependency.derivationType,
    });
  }

  /**
   * Remove a dependency relationship
   */
  async removeDependency(childId: string, parentId: string): Promise<void> {
    await db.assetDependency.deleteMany({
      where: {
        childItemId: childId,
        parentItemId: parentId,
      },
    });

    // Invalidate cache
    this.dependencyCache.delete(childId);

    log.debug('[LineageStorage] Removed dependency', { childId, parentId });
  }

  /**
   * Get complete lineage tree for an asset
   */
  async getLineageTree(
    assetId: string,
    maxDepth: number = 10
  ): Promise<{
    nodes: AssetReference[];
    edges: Array<{ parentId: string; childId: string; derivationType: DerivationType }>;
  }> {
    const nodes: AssetReference[] = [];
    const edges: Array<{ parentId: string; childId: string; derivationType: DerivationType }> = [];
    const visited = new Set<string>();

    await this.traverseLineage(assetId, 0, maxDepth, nodes, edges, visited);

    return { nodes, edges };
  }

  /**
   * Register a new asset (creates asset reference record)
   */
  async registerAsset(asset: AssetReference): Promise<void> {
    // For marketplace items, the item should already exist
    // This method primarily updates the cache
    this.assetCache.set(asset.assetId, {
      asset,
      expiry: Date.now() + this.cacheTimeout,
    });

    log.debug('[LineageStorage] Registered asset', {
      assetId: asset.assetId,
      name: asset.name,
    });
  }

  /**
   * Clear all caches
   */
  clearCache(): void {
    this.assetCache.clear();
    this.dependencyCache.clear();
  }

  /**
   * Invalidate cache for specific asset
   */
  invalidateCache(assetId: string): void {
    this.assetCache.delete(assetId);
    this.dependencyCache.delete(assetId);
  }

  // =============================================================================
  // Private Methods
  // =============================================================================

  private async traverseLineage(
    assetId: string,
    depth: number,
    maxDepth: number,
    nodes: AssetReference[],
    edges: Array<{ parentId: string; childId: string; derivationType: DerivationType }>,
    visited: Set<string>
  ): Promise<void> {
    if (depth > maxDepth || visited.has(assetId)) {
      return;
    }

    visited.add(assetId);

    const asset = await this.getAsset(assetId);
    if (!asset) return;

    nodes.push(asset);

    const dependencies = await this.getDependencies(assetId);
    for (const dep of dependencies) {
      edges.push({
        parentId: dep.parentAssetId,
        childId: assetId,
        derivationType: dep.derivationType,
      });

      await this.traverseLineage(
        dep.parentAssetId,
        depth + 1,
        maxDepth,
        nodes,
        edges,
        visited
      );
    }
  }

  private mapItemTypeToAssetType(itemType: string): AssetType {
    const typeMap: Record<string, AssetType> = {
      system_widget: 'widget',
      canvas_widget: 'widget',
      pipeline: 'pipeline',
      sticker: 'sticker',
      sticker_pack: 'sticker-pack',
      theme: 'theme',
      template: 'template',
    };
    return typeMap[itemType] || 'asset';
  }

  private parseLicenseConfig(config: Prisma.JsonValue | null | undefined): LicenseConfig | null {
    if (!config || typeof config !== 'object') return null;

    const c = config as any;

    return {
      visibility: c.visibility || 'public',
      aiAccess: c.aiAccess || 'none',
      derivativeRules: {
        allowFork: c.derivative?.allowFork ?? true,
        requireCredit: c.derivative?.requireCredit ?? true,
        requireRoyalty: c.derivative?.requireRoyalty ?? false,
        forkRestrictions: c.derivative?.forkRestrictions,
        commercialDerivatives: c.derivative?.commercialDerivatives ?? true,
        allowLicenseChange: c.derivative?.allowLicenseChange ?? false,
      },
      royalties: {
        enable: c.derivative?.requireRoyalty ?? false,
        rate: c.derivative?.royaltyRate ?? 0,
        stackable: true,
      },
      resale: {
        allowResale: c.resale?.allowResale ?? true,
        allowInMarketplace: c.resale?.allowMarketplace ?? true,
        allowBundling: c.resale?.allowBundling ?? true,
      },
      trainingOptOut: c.training?.optOut ?? true,
    };
  }

  private getDefaultLicense(): LicenseConfig {
    return {
      visibility: 'public',
      aiAccess: 'none',
      derivativeRules: {
        allowFork: true,
        requireCredit: true,
        requireRoyalty: false,
        commercialDerivatives: true,
        allowLicenseChange: false,
      },
      royalties: {
        enable: false,
        rate: 0,
        stackable: true,
      },
      resale: {
        allowResale: true,
        allowInMarketplace: true,
        allowBundling: true,
      },
      trainingOptOut: true,
    };
  }
}

// =============================================================================
// Singleton Instance
// =============================================================================

export const lineageStorageService = new LineageStorageService();

/**
 * Get the lineage storage service as a LineageStorage interface
 * For use with AssetLineageEngine
 */
export function getLineageStorage(): LineageStorage {
  return lineageStorageService;
}

export default LineageStorageService;
