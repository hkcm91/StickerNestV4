/**
 * StickerNest v2 - License Manifest Service
 *
 * Generates and manages WLM v1.0 license manifests for marketplace items.
 * Handles license configuration, lineage tracking, and manifest signing.
 *
 * @version 1.0.0
 */

import { db } from '../db/client.js';
import { log } from '../utils/logger.js';
import type { Prisma } from '@prisma/client';

// =============================================================================
// Types
// =============================================================================

export interface LicenseConfig {
  visibility: 'public' | 'obfuscated' | 'private';
  aiAccess: 'none' | 'read' | 'edit' | 'full';
  pipelineUsage: 'none' | 'read_only' | 'derivative_allowed' | 'commercial_derivatives';
  derivative: {
    allowFork: boolean;
    requireCredit: boolean;
    requireRoyalty: boolean;
    royaltyRate: number;
    commercialDerivatives: boolean;
  };
  resale: {
    allowResale: boolean;
    allowMarketplace: boolean;
    allowBundling: boolean;
  };
  training: {
    optOut: boolean;
    attribution: string;
  };
}

export interface AssetDependency {
  parentItemId: string;
  derivationType: 'original' | 'modified' | 'incorporated' | 'reference';
  parentLicense?: LicenseConfig;
  description?: string;
}

export interface AssetLicenseManifest {
  id: string;
  itemId: string;
  versionId: string;
  licenseConfig: LicenseConfig;
  lineageSnapshot: AssetDependency[] | null;
  totalRoyaltyRate: number;
  complianceStatus: 'compliant' | 'needs_review' | 'violation' | 'pending';
  complianceIssues: ComplianceIssue[];
  signature: string | null;
  signedBy: string | null;
  signedAt: Date | null;
  createdAt: Date;
}

export interface ComplianceIssue {
  type: 'error' | 'warning' | 'info';
  code: string;
  message: string;
  parentItemId?: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

// =============================================================================
// License Manifest Service
// =============================================================================

class LicenseManifestService {
  /**
   * Generate a new license manifest for a marketplace item version
   */
  async generateManifest(
    itemId: string,
    versionId: string,
    creatorId: string,
    licenseConfig: LicenseConfig,
    dependencies: AssetDependency[] = []
  ): Promise<AssetLicenseManifest> {
    // Validate the license config
    const validation = this.validateLicenseConfig(licenseConfig);
    if (!validation.valid) {
      throw new Error(`Invalid license config: ${validation.errors.join(', ')}`);
    }

    // Calculate total royalty rate from dependencies
    const totalRoyaltyRate = this.calculateTotalRoyaltyRate(dependencies);

    // Check compliance
    const complianceIssues = await this.checkDependencyCompliance(licenseConfig, dependencies);
    const complianceStatus = this.determineComplianceStatus(complianceIssues);

    // Build lineage snapshot
    const lineageSnapshot = await this.buildLineageSnapshot(dependencies);

    // Create or update manifest
    const manifest = await db.assetLicenseManifest.upsert({
      where: {
        itemId_versionId: { itemId, versionId },
      },
      create: {
        itemId,
        versionId,
        licenseConfig: licenseConfig as unknown as Prisma.InputJsonValue,
        lineageSnapshot: lineageSnapshot as unknown as Prisma.InputJsonValue,
        totalRoyaltyRate,
        complianceStatus,
        complianceIssues: complianceIssues as unknown as Prisma.InputJsonValue,
      },
      update: {
        licenseConfig: licenseConfig as unknown as Prisma.InputJsonValue,
        lineageSnapshot: lineageSnapshot as unknown as Prisma.InputJsonValue,
        totalRoyaltyRate,
        complianceStatus,
        complianceIssues: complianceIssues as unknown as Prisma.InputJsonValue,
      },
    });

    // Store dependencies
    await this.storeDependencies(itemId, dependencies);

    log.info('[LicenseManifest] Generated manifest', {
      itemId,
      versionId,
      totalRoyaltyRate,
      complianceStatus,
    });

    return {
      id: manifest.id,
      itemId: manifest.itemId,
      versionId: manifest.versionId,
      licenseConfig: manifest.licenseConfig as unknown as LicenseConfig,
      lineageSnapshot: manifest.lineageSnapshot as unknown as AssetDependency[] | null,
      totalRoyaltyRate: manifest.totalRoyaltyRate,
      complianceStatus: manifest.complianceStatus as AssetLicenseManifest['complianceStatus'],
      complianceIssues: manifest.complianceIssues as unknown as ComplianceIssue[],
      signature: manifest.signature,
      signedBy: manifest.signedBy,
      signedAt: manifest.signedAt,
      createdAt: manifest.createdAt,
    };
  }

  /**
   * Get manifest for a marketplace item
   */
  async getManifest(itemId: string, versionId?: string): Promise<AssetLicenseManifest | null> {
    let manifest;

    if (versionId) {
      manifest = await db.assetLicenseManifest.findUnique({
        where: { itemId_versionId: { itemId, versionId } },
      });
    } else {
      // Get the latest version's manifest
      manifest = await db.assetLicenseManifest.findFirst({
        where: { itemId },
        orderBy: { createdAt: 'desc' },
      });
    }

    if (!manifest) return null;

    return {
      id: manifest.id,
      itemId: manifest.itemId,
      versionId: manifest.versionId,
      licenseConfig: manifest.licenseConfig as unknown as LicenseConfig,
      lineageSnapshot: manifest.lineageSnapshot as unknown as AssetDependency[] | null,
      totalRoyaltyRate: manifest.totalRoyaltyRate,
      complianceStatus: manifest.complianceStatus as AssetLicenseManifest['complianceStatus'],
      complianceIssues: manifest.complianceIssues as unknown as ComplianceIssue[],
      signature: manifest.signature,
      signedBy: manifest.signedBy,
      signedAt: manifest.signedAt,
      createdAt: manifest.createdAt,
    };
  }

  /**
   * Validate a license configuration
   */
  validateLicenseConfig(config: unknown): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!config || typeof config !== 'object') {
      errors.push('License config must be an object');
      return { valid: false, errors, warnings };
    }

    const c = config as LicenseConfig;

    // Validate visibility
    if (!['public', 'obfuscated', 'private'].includes(c.visibility)) {
      errors.push('visibility must be public, obfuscated, or private');
    }

    // Validate AI access
    if (!['none', 'read', 'edit', 'full'].includes(c.aiAccess)) {
      errors.push('aiAccess must be none, read, edit, or full');
    }

    // Validate pipeline usage
    if (!['none', 'read_only', 'derivative_allowed', 'commercial_derivatives'].includes(c.pipelineUsage)) {
      errors.push('pipelineUsage must be none, read_only, derivative_allowed, or commercial_derivatives');
    }

    // Validate derivative rules
    if (!c.derivative || typeof c.derivative !== 'object') {
      errors.push('derivative must be an object');
    } else {
      if (c.derivative.royaltyRate < 0 || c.derivative.royaltyRate > 0.5) {
        errors.push('royaltyRate must be between 0 and 0.5 (50%)');
      }
      if (c.derivative.requireRoyalty && c.derivative.royaltyRate === 0) {
        warnings.push('requireRoyalty is true but royaltyRate is 0');
      }
    }

    // Validate resale rules
    if (!c.resale || typeof c.resale !== 'object') {
      errors.push('resale must be an object');
    }

    // Validate training rules
    if (!c.training || typeof c.training !== 'object') {
      errors.push('training must be an object');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Calculate total royalty rate from dependencies
   */
  private calculateTotalRoyaltyRate(dependencies: AssetDependency[]): number {
    if (dependencies.length === 0) return 0;

    let totalRate = 0;
    for (const dep of dependencies) {
      if (dep.parentLicense?.derivative?.requireRoyalty) {
        totalRate += dep.parentLicense.derivative.royaltyRate || 0;
      }
    }

    // Cap at 50% as per WLM v1.0
    return Math.min(totalRate, 0.5);
  }

  /**
   * Check dependency compliance
   */
  private async checkDependencyCompliance(
    childLicense: LicenseConfig,
    dependencies: AssetDependency[]
  ): Promise<ComplianceIssue[]> {
    const issues: ComplianceIssue[] = [];

    for (const dep of dependencies) {
      const parentLicense = dep.parentLicense;
      if (!parentLicense) continue;

      // Check if derivatives are allowed
      if (!parentLicense.derivative.allowFork) {
        issues.push({
          type: 'error',
          code: 'NO_DERIVATIVES',
          message: 'Parent asset does not allow derivatives',
          parentItemId: dep.parentItemId,
        });
      }

      // Check if commercial use is allowed for commercial derivatives
      if (!parentLicense.derivative.commercialDerivatives && childLicense.resale.allowMarketplace) {
        issues.push({
          type: 'error',
          code: 'NO_COMMERCIAL',
          message: 'Parent asset does not allow commercial derivatives',
          parentItemId: dep.parentItemId,
        });
      }

      // Check if credit is required but not given
      if (parentLicense.derivative.requireCredit) {
        issues.push({
          type: 'info',
          code: 'CREDIT_REQUIRED',
          message: 'Parent asset requires attribution',
          parentItemId: dep.parentItemId,
        });
      }

      // Check if resale is allowed when child allows resale
      if (childLicense.resale.allowResale && !parentLicense.resale.allowResale) {
        issues.push({
          type: 'error',
          code: 'NO_RESALE',
          message: 'Parent asset does not allow resale',
          parentItemId: dep.parentItemId,
        });
      }

      // Check royalty compliance
      if (parentLicense.derivative.requireRoyalty) {
        issues.push({
          type: 'info',
          code: 'ROYALTY_REQUIRED',
          message: `Parent asset requires ${(parentLicense.derivative.royaltyRate * 100).toFixed(1)}% royalty`,
          parentItemId: dep.parentItemId,
        });
      }
    }

    return issues;
  }

  /**
   * Determine compliance status from issues
   */
  private determineComplianceStatus(
    issues: ComplianceIssue[]
  ): 'compliant' | 'needs_review' | 'violation' | 'pending' {
    const hasErrors = issues.some(i => i.type === 'error');
    const hasWarnings = issues.some(i => i.type === 'warning');

    if (hasErrors) return 'violation';
    if (hasWarnings) return 'needs_review';
    return 'compliant';
  }

  /**
   * Build lineage snapshot from dependencies
   */
  private async buildLineageSnapshot(
    dependencies: AssetDependency[]
  ): Promise<AssetDependency[]> {
    const snapshot: AssetDependency[] = [];

    for (const dep of dependencies) {
      // If parent license not provided, fetch from database
      let parentLicense = dep.parentLicense;
      if (!parentLicense) {
        const parentManifest = await this.getManifest(dep.parentItemId);
        parentLicense = parentManifest?.licenseConfig;
      }

      snapshot.push({
        ...dep,
        parentLicense,
      });
    }

    return snapshot;
  }

  /**
   * Store asset dependencies in database
   */
  private async storeDependencies(
    childItemId: string,
    dependencies: AssetDependency[]
  ): Promise<void> {
    // Delete existing dependencies
    await db.assetDependency.deleteMany({
      where: { childItemId },
    });

    // Create new dependencies
    for (const dep of dependencies) {
      await db.assetDependency.create({
        data: {
          childItemId,
          parentItemId: dep.parentItemId,
          derivationType: dep.derivationType,
          parentLicenseSnapshot: dep.parentLicense as unknown as Prisma.InputJsonValue,
          description: dep.description,
        },
      });
    }
  }

  /**
   * Get default license config based on creator settings
   */
  async getDefaultLicenseConfig(creatorId: string): Promise<LicenseConfig> {
    const settings = await db.creatorLicenseSettings.findUnique({
      where: { userId: creatorId },
    });

    if (settings) {
      return {
        visibility: settings.defaultVisibility as LicenseConfig['visibility'],
        aiAccess: settings.defaultAiAccess as LicenseConfig['aiAccess'],
        pipelineUsage: settings.defaultPipelineUsage as LicenseConfig['pipelineUsage'],
        derivative: {
          allowFork: settings.defaultAllowFork,
          requireCredit: settings.defaultRequireCredit,
          requireRoyalty: settings.defaultRequireRoyalty,
          royaltyRate: settings.defaultRoyaltyRate,
          commercialDerivatives: settings.defaultCommercialDerivatives,
        },
        resale: {
          allowResale: settings.defaultAllowResale,
          allowMarketplace: settings.defaultAllowMarketplace,
          allowBundling: settings.defaultAllowBundling,
        },
        training: {
          optOut: settings.globalTrainingOptOut,
          attribution: settings.attributionFormat,
        },
      };
    }

    // Return platform defaults
    return {
      visibility: 'public',
      aiAccess: 'none',
      pipelineUsage: 'read_only',
      derivative: {
        allowFork: true,
        requireCredit: true,
        requireRoyalty: false,
        royaltyRate: 0,
        commercialDerivatives: true,
      },
      resale: {
        allowResale: true,
        allowMarketplace: true,
        allowBundling: true,
      },
      training: {
        optOut: true,
        attribution: 'Created by {creator}',
      },
    };
  }
}

// =============================================================================
// Singleton Instance
// =============================================================================

export const licenseManifestService = new LicenseManifestService();

export default LicenseManifestService;
