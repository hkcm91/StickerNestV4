/**
 * StickerNest v2 - Bridge Access Service
 *
 * Verifies user access to bridge data sources (Notion, Obsidian, etc.)
 * based on marketplace purchases. Implements caching for fast permission checks.
 *
 * @version 1.0.0
 */

import { supabaseClient, isLocalDevMode } from './supabaseClient';

// =============================================================================
// Types
// =============================================================================

export type BridgeAccessLevel = 'read_only' | 'read_write' | 'full';

export interface BridgeAccessGrant {
  id: string;
  userId: string;
  bridgeType: string;
  bridgeSourceId: string;
  accessLevel: BridgeAccessLevel;
  purchaseId: string | null;
  grantedAt: string;
  expiresAt: string | null;
  isActive: boolean;
  licenseSnapshot: Record<string, unknown>;
}

export interface BridgeAccessCheckResult {
  hasAccess: boolean;
  accessLevel: BridgeAccessLevel | null;
  expiresAt: string | null;
  reason: AccessDenialReason | null;
  grant: BridgeAccessGrant | null;
}

export type AccessDenialReason =
  | 'no_purchase'
  | 'expired'
  | 'revoked'
  | 'insufficient_level'
  | 'not_found'
  | 'error';

export interface BridgeDataProduct {
  id: string;
  marketplaceItemId: string;
  bridgeType: string;
  bridgeSourceId: string;
  accessLevel: BridgeAccessLevel;
  allowedFields: string[] | null;
  licenseConfig: Record<string, unknown>;
  marketplaceItem?: {
    id: string;
    name: string;
    slug: string;
    isFree: boolean;
    oneTimePrice: number | null;
    monthlyPrice: number | null;
    yearlyPrice: number | null;
  };
}

export class BridgeAccessError extends Error {
  constructor(
    message: string,
    public readonly reason: AccessDenialReason,
    public readonly bridgeType?: string,
    public readonly bridgeSourceId?: string
  ) {
    super(message);
    this.name = 'BridgeAccessError';
  }
}

// =============================================================================
// Cache Implementation
// =============================================================================

interface CacheEntry {
  result: BridgeAccessCheckResult;
  timestamp: number;
}

class AccessCache {
  private cache: Map<string, CacheEntry> = new Map();
  private ttlMs: number;

  constructor(ttlMs = 5 * 60 * 1000) { // 5 minutes default
    this.ttlMs = ttlMs;
  }

  private getCacheKey(bridgeType: string, bridgeSourceId: string): string {
    return `${bridgeType}:${bridgeSourceId}`;
  }

  get(bridgeType: string, bridgeSourceId: string): BridgeAccessCheckResult | null {
    const key = this.getCacheKey(bridgeType, bridgeSourceId);
    const entry = this.cache.get(key);

    if (!entry) return null;

    // Check if expired
    if (Date.now() - entry.timestamp > this.ttlMs) {
      this.cache.delete(key);
      return null;
    }

    return entry.result;
  }

  set(bridgeType: string, bridgeSourceId: string, result: BridgeAccessCheckResult): void {
    const key = this.getCacheKey(bridgeType, bridgeSourceId);
    this.cache.set(key, {
      result,
      timestamp: Date.now(),
    });
  }

  invalidate(bridgeType?: string, bridgeSourceId?: string): void {
    if (!bridgeType) {
      // Clear all
      this.cache.clear();
      return;
    }

    if (!bridgeSourceId) {
      // Clear all for bridge type
      for (const key of this.cache.keys()) {
        if (key.startsWith(`${bridgeType}:`)) {
          this.cache.delete(key);
        }
      }
      return;
    }

    // Clear specific entry
    const key = this.getCacheKey(bridgeType, bridgeSourceId);
    this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
  }
}

// =============================================================================
// Bridge Access Service
// =============================================================================

export class BridgeAccessService {
  private userId: string;
  private cache: AccessCache;

  constructor(userId: string, cacheTtlMs = 5 * 60 * 1000) {
    this.userId = userId;
    this.cache = new AccessCache(cacheTtlMs);
  }

  /**
   * Check if user has access to a bridge data source.
   * Uses caching for performance.
   */
  async checkAccess(
    bridgeType: string,
    bridgeSourceId: string
  ): Promise<BridgeAccessCheckResult> {
    // Check cache first
    const cached = this.cache.get(bridgeType, bridgeSourceId);
    if (cached) {
      return cached;
    }

    // In local dev mode, grant full access
    if (isLocalDevMode || !supabaseClient) {
      const devResult: BridgeAccessCheckResult = {
        hasAccess: true,
        accessLevel: 'full',
        expiresAt: null,
        reason: null,
        grant: null,
      };
      this.cache.set(bridgeType, bridgeSourceId, devResult);
      return devResult;
    }

    try {
      // Check if user is the owner (created the bridge connection)
      const isOwner = await this.isSourceOwner(bridgeType, bridgeSourceId);
      if (isOwner) {
        const ownerResult: BridgeAccessCheckResult = {
          hasAccess: true,
          accessLevel: 'full',
          expiresAt: null,
          reason: null,
          grant: null,
        };
        this.cache.set(bridgeType, bridgeSourceId, ownerResult);
        return ownerResult;
      }

      // Check if this is a free data source
      const isFree = await this.isFreeSource(bridgeType, bridgeSourceId);
      if (isFree) {
        const freeResult: BridgeAccessCheckResult = {
          hasAccess: true,
          accessLevel: 'read_only',
          expiresAt: null,
          reason: null,
          grant: null,
        };
        this.cache.set(bridgeType, bridgeSourceId, freeResult);
        return freeResult;
      }

      // Check for active access grant
      const grant = await this.getActiveGrant(bridgeType, bridgeSourceId);

      if (!grant) {
        const noAccessResult: BridgeAccessCheckResult = {
          hasAccess: false,
          accessLevel: null,
          expiresAt: null,
          reason: 'no_purchase',
          grant: null,
        };
        this.cache.set(bridgeType, bridgeSourceId, noAccessResult);
        return noAccessResult;
      }

      // Check if grant is expired
      if (grant.expiresAt && new Date(grant.expiresAt) < new Date()) {
        const expiredResult: BridgeAccessCheckResult = {
          hasAccess: false,
          accessLevel: null,
          expiresAt: grant.expiresAt,
          reason: 'expired',
          grant,
        };
        this.cache.set(bridgeType, bridgeSourceId, expiredResult);
        return expiredResult;
      }

      // Check if grant is active
      if (!grant.isActive) {
        const revokedResult: BridgeAccessCheckResult = {
          hasAccess: false,
          accessLevel: null,
          expiresAt: grant.expiresAt,
          reason: 'revoked',
          grant,
        };
        this.cache.set(bridgeType, bridgeSourceId, revokedResult);
        return revokedResult;
      }

      // Access granted
      const result: BridgeAccessCheckResult = {
        hasAccess: true,
        accessLevel: grant.accessLevel,
        expiresAt: grant.expiresAt,
        reason: null,
        grant,
      };
      this.cache.set(bridgeType, bridgeSourceId, result);
      return result;

    } catch (error) {
      console.error('Bridge access check failed:', error);
      const errorResult: BridgeAccessCheckResult = {
        hasAccess: false,
        accessLevel: null,
        expiresAt: null,
        reason: 'error',
        grant: null,
      };
      // Don't cache errors
      return errorResult;
    }
  }

  /**
   * Verify access and throw if denied.
   * Use this before accessing bridge data.
   */
  async verifyAccess(
    bridgeType: string,
    bridgeSourceId: string,
    requireWrite = false
  ): Promise<BridgeAccessGrant | null> {
    const result = await this.checkAccess(bridgeType, bridgeSourceId);

    if (!result.hasAccess) {
      const messages: Record<AccessDenialReason, string> = {
        no_purchase: `You need to purchase access to this ${bridgeType} data source`,
        expired: 'Your access to this data source has expired',
        revoked: 'Your access to this data source has been revoked',
        insufficient_level: 'You do not have write access to this data source',
        not_found: 'Data source not found',
        error: 'Failed to verify access',
      };

      throw new BridgeAccessError(
        messages[result.reason!] || 'Access denied',
        result.reason!,
        bridgeType,
        bridgeSourceId
      );
    }

    // Check write access if required
    if (requireWrite && result.accessLevel === 'read_only') {
      throw new BridgeAccessError(
        'You do not have write access to this data source',
        'insufficient_level',
        bridgeType,
        bridgeSourceId
      );
    }

    return result.grant;
  }

  /**
   * Check if this is a free data source (no purchase required)
   */
  async isFreeSource(bridgeType: string, bridgeSourceId: string): Promise<boolean> {
    if (isLocalDevMode || !supabaseClient) {
      return true;
    }

    const { data, error } = await supabaseClient
      .from('bridge_data_products')
      .select(`
        id,
        marketplace_items!inner (
          is_free
        )
      `)
      .eq('bridge_type', bridgeType)
      .eq('bridge_source_id', bridgeSourceId)
      .limit(1)
      .single();

    if (error || !data) {
      // If no product exists for this source, it might be user's own data
      return false;
    }

    return (data.marketplace_items as any)?.is_free === true;
  }

  /**
   * Check if user is the owner of the bridge connection
   */
  private async isSourceOwner(bridgeType: string, bridgeSourceId: string): Promise<boolean> {
    if (isLocalDevMode || !supabaseClient) {
      return true;
    }

    // Check if user has an active OAuth connection for this bridge type
    const { data, error } = await supabaseClient
      .from('oauth_accounts')
      .select('id')
      .eq('user_id', this.userId)
      .eq('provider', bridgeType)
      .limit(1)
      .single();

    if (error || !data) {
      return false;
    }

    // For now, if user has a connection to this bridge type, assume they own their data
    // More sophisticated ownership checks could be added here
    return true;
  }

  /**
   * Get active access grant for a bridge source
   */
  private async getActiveGrant(
    bridgeType: string,
    bridgeSourceId: string
  ): Promise<BridgeAccessGrant | null> {
    if (isLocalDevMode || !supabaseClient) {
      return null;
    }

    const { data, error } = await supabaseClient
      .from('bridge_access_grants')
      .select('*')
      .eq('user_id', this.userId)
      .eq('bridge_type', bridgeType)
      .eq('bridge_source_id', bridgeSourceId)
      .single();

    if (error || !data) {
      return null;
    }

    return {
      id: data.id,
      userId: data.user_id,
      bridgeType: data.bridge_type,
      bridgeSourceId: data.bridge_source_id,
      accessLevel: data.access_level as BridgeAccessLevel,
      purchaseId: data.purchase_id,
      grantedAt: data.granted_at,
      expiresAt: data.expires_at,
      isActive: data.is_active,
      licenseSnapshot: data.license_snapshot || {},
    };
  }

  /**
   * Get all active access grants for the user
   */
  async getActiveGrants(): Promise<BridgeAccessGrant[]> {
    if (isLocalDevMode || !supabaseClient) {
      return [];
    }

    const { data, error } = await supabaseClient
      .from('bridge_access_grants')
      .select('*')
      .eq('user_id', this.userId)
      .eq('is_active', true)
      .or('expires_at.is.null,expires_at.gt.now()');

    if (error || !data) {
      return [];
    }

    return data.map((row) => ({
      id: row.id,
      userId: row.user_id,
      bridgeType: row.bridge_type,
      bridgeSourceId: row.bridge_source_id,
      accessLevel: row.access_level as BridgeAccessLevel,
      purchaseId: row.purchase_id,
      grantedAt: row.granted_at,
      expiresAt: row.expires_at,
      isActive: row.is_active,
      licenseSnapshot: row.license_snapshot || {},
    }));
  }

  /**
   * Get products available for a bridge source
   */
  async getProductsForSource(
    bridgeType: string,
    bridgeSourceId: string
  ): Promise<BridgeDataProduct[]> {
    if (isLocalDevMode || !supabaseClient) {
      return [];
    }

    const { data, error } = await supabaseClient
      .from('bridge_data_products')
      .select(`
        id,
        marketplace_item_id,
        bridge_type,
        bridge_source_id,
        access_level,
        allowed_fields,
        license_config,
        marketplace_items (
          id,
          name,
          slug,
          is_free,
          one_time_price,
          monthly_price,
          yearly_price
        )
      `)
      .eq('bridge_type', bridgeType)
      .eq('bridge_source_id', bridgeSourceId);

    if (error || !data) {
      return [];
    }

    return data.map((row) => ({
      id: row.id,
      marketplaceItemId: row.marketplace_item_id,
      bridgeType: row.bridge_type,
      bridgeSourceId: row.bridge_source_id,
      accessLevel: row.access_level as BridgeAccessLevel,
      allowedFields: row.allowed_fields as string[] | null,
      licenseConfig: row.license_config as Record<string, unknown>,
      marketplaceItem: row.marketplace_items ? {
        id: (row.marketplace_items as any).id,
        name: (row.marketplace_items as any).name,
        slug: (row.marketplace_items as any).slug,
        isFree: (row.marketplace_items as any).is_free,
        oneTimePrice: (row.marketplace_items as any).one_time_price,
        monthlyPrice: (row.marketplace_items as any).monthly_price,
        yearlyPrice: (row.marketplace_items as any).yearly_price,
      } : undefined,
    }));
  }

  /**
   * Invalidate cache for a specific source or all sources
   */
  invalidateCache(bridgeType?: string, bridgeSourceId?: string): void {
    this.cache.invalidate(bridgeType, bridgeSourceId);
  }

  /**
   * Clear all cached access checks
   */
  clearCache(): void {
    this.cache.clear();
  }
}

// =============================================================================
// Service Factory
// =============================================================================

const serviceInstances: Map<string, BridgeAccessService> = new Map();

/**
 * Get or create a BridgeAccessService instance for a user
 */
export function getBridgeAccessService(userId: string): BridgeAccessService {
  let service = serviceInstances.get(userId);
  if (!service) {
    service = new BridgeAccessService(userId);
    serviceInstances.set(userId, service);
  }
  return service;
}

/**
 * Clear the service instance for a user (call on logout)
 */
export function clearBridgeAccessService(userId: string): void {
  const service = serviceInstances.get(userId);
  if (service) {
    service.clearCache();
    serviceInstances.delete(userId);
  }
}

/**
 * Clear all service instances (for testing)
 */
export function clearAllBridgeAccessServices(): void {
  for (const service of serviceInstances.values()) {
    service.clearCache();
  }
  serviceInstances.clear();
}

export default BridgeAccessService;
