/**
 * StickerNest v2 - License Compliance Service
 *
 * Checks license compliance for marketplace items.
 * Validates that child items respect parent license restrictions.
 *
 * @version 1.0.0
 */

import { db } from '../db/client.js';
import { log } from '../utils/logger.js';
import { licenseManifestService, type LicenseConfig, type AssetDependency } from './license-manifest.service.js';

// =============================================================================
// Types
// =============================================================================

export interface ComplianceReport {
  itemId: string;
  isCompliant: boolean;
  overallStatus: 'compliant' | 'needs_review' | 'violation';
  issues: ComplianceIssue[];
  dependencies: DependencyComplianceCheck[];
  recommendations: string[];
}

export interface ComplianceIssue {
  severity: 'error' | 'warning' | 'info';
  code: string;
  message: string;
  affectedParent?: string;
  resolution?: string;
}

export interface DependencyComplianceCheck {
  parentItemId: string;
  parentName?: string;
  derivationType: string;
  isCompliant: boolean;
  issues: ComplianceIssue[];
}

export interface LicenseCheckResult {
  allowed: boolean;
  reason?: string;
  restrictions?: string[];
}

// =============================================================================
// License Compliance Service
// =============================================================================

class LicenseComplianceService {
  /**
   * Check full compliance for an item before publishing
   */
  async checkCompliance(
    itemId: string,
    proposedLicense: LicenseConfig,
    dependencies: AssetDependency[]
  ): Promise<ComplianceReport> {
    const issues: ComplianceIssue[] = [];
    const dependencyChecks: DependencyComplianceCheck[] = [];
    const recommendations: string[] = [];

    // Check each dependency
    for (const dep of dependencies) {
      const depCheck = await this.checkDependencyCompliance(
        proposedLicense,
        dep
      );
      dependencyChecks.push(depCheck);
      issues.push(...depCheck.issues);
    }

    // Calculate total royalty and check against cap
    let totalRoyalty = 0;
    for (const dep of dependencies) {
      if (dep.parentLicense?.derivative?.requireRoyalty) {
        totalRoyalty += dep.parentLicense.derivative.royaltyRate || 0;
      }
    }

    if (totalRoyalty > 0.5) {
      issues.push({
        severity: 'warning',
        code: 'ROYALTY_CAP_EXCEEDED',
        message: `Total royalty rate (${(totalRoyalty * 100).toFixed(1)}%) exceeds 50% cap. Royalties will be proportionally scaled.`,
        resolution: 'Royalties will be automatically scaled to fit within the 50% cap.',
      });
      recommendations.push('Consider negotiating lower royalty rates with parent asset creators.');
    }

    // Check if the item itself has compliance issues
    const selfIssues = this.checkSelfCompliance(proposedLicense);
    issues.push(...selfIssues);

    // Determine overall status
    const hasErrors = issues.some(i => i.severity === 'error');
    const hasWarnings = issues.some(i => i.severity === 'warning');
    const overallStatus: ComplianceReport['overallStatus'] = hasErrors
      ? 'violation'
      : hasWarnings
        ? 'needs_review'
        : 'compliant';

    return {
      itemId,
      isCompliant: !hasErrors,
      overallStatus,
      issues,
      dependencies: dependencyChecks,
      recommendations,
    };
  }

  /**
   * Check if a specific usage is allowed by an item's license
   */
  async checkUsageAllowed(
    itemId: string,
    userId: string,
    usageType: 'view' | 'fork' | 'embed' | 'sell' | 'train'
  ): Promise<LicenseCheckResult> {
    // Get the item's manifest
    const manifest = await licenseManifestService.getManifest(itemId);
    if (!manifest) {
      return {
        allowed: false,
        reason: 'License manifest not found',
      };
    }

    const license = manifest.licenseConfig;
    const restrictions: string[] = [];

    switch (usageType) {
      case 'view':
        // Public and unlisted are always viewable
        if (license.visibility === 'private') {
          return {
            allowed: false,
            reason: 'This asset is private',
          };
        }
        return { allowed: true };

      case 'fork':
        if (!license.derivative.allowFork) {
          return {
            allowed: false,
            reason: 'This asset does not allow derivatives',
          };
        }
        if (license.derivative.requireCredit) {
          restrictions.push('You must credit the original creator');
        }
        if (license.derivative.requireRoyalty) {
          restrictions.push(`${(license.derivative.royaltyRate * 100).toFixed(1)}% royalty required on sales`);
        }
        if (!license.derivative.commercialDerivatives) {
          restrictions.push('Commercial use not allowed');
        }
        return {
          allowed: true,
          restrictions,
        };

      case 'embed':
        // Check pipeline usage
        if (license.pipelineUsage === 'none') {
          return {
            allowed: false,
            reason: 'This asset cannot be used in pipelines or embeds',
          };
        }
        return { allowed: true };

      case 'sell':
        if (!license.resale.allowMarketplace) {
          return {
            allowed: false,
            reason: 'This asset cannot be sold on the marketplace',
          };
        }
        if (!license.resale.allowResale) {
          return {
            allowed: false,
            reason: 'Resale is not allowed for this asset',
          };
        }
        return { allowed: true };

      case 'train':
        if (license.training.optOut) {
          return {
            allowed: false,
            reason: 'This asset has opted out of AI training',
          };
        }
        return { allowed: true };

      default:
        return {
          allowed: false,
          reason: 'Unknown usage type',
        };
    }
  }

  /**
   * Check compliance for a single dependency
   */
  private async checkDependencyCompliance(
    childLicense: LicenseConfig,
    dependency: AssetDependency
  ): Promise<DependencyComplianceCheck> {
    const issues: ComplianceIssue[] = [];

    // Get parent item info
    const parentItem = await db.marketplaceItem.findUnique({
      where: { id: dependency.parentItemId },
      select: { name: true },
    });

    const parentLicense = dependency.parentLicense;
    if (!parentLicense) {
      issues.push({
        severity: 'warning',
        code: 'MISSING_PARENT_LICENSE',
        message: 'Parent license information not available',
        affectedParent: dependency.parentItemId,
      });

      return {
        parentItemId: dependency.parentItemId,
        parentName: parentItem?.name,
        derivationType: dependency.derivationType,
        isCompliant: true, // Assume compliant when license unknown
        issues,
      };
    }

    // Check derivative permissions
    if (!parentLicense.derivative.allowFork) {
      issues.push({
        severity: 'error',
        code: 'DERIVATIVE_NOT_ALLOWED',
        message: 'Parent asset does not allow derivatives',
        affectedParent: dependency.parentItemId,
        resolution: 'Remove this asset from dependencies or obtain permission from the creator.',
      });
    }

    // Check commercial usage
    if (!parentLicense.derivative.commercialDerivatives && childLicense.resale.allowMarketplace) {
      issues.push({
        severity: 'error',
        code: 'COMMERCIAL_NOT_ALLOWED',
        message: 'Parent asset does not allow commercial derivatives',
        affectedParent: dependency.parentItemId,
        resolution: 'Either disable marketplace listing or obtain commercial rights.',
      });
    }

    // Check resale permissions
    if (childLicense.resale.allowResale && !parentLicense.resale.allowResale) {
      issues.push({
        severity: 'error',
        code: 'RESALE_NOT_ALLOWED',
        message: 'Parent asset does not allow resale',
        affectedParent: dependency.parentItemId,
        resolution: 'Disable resale in your license settings.',
      });
    }

    // Check bundling permissions
    if (childLicense.resale.allowBundling && !parentLicense.resale.allowBundling) {
      issues.push({
        severity: 'warning',
        code: 'BUNDLING_NOT_ALLOWED',
        message: 'Parent asset does not allow bundling',
        affectedParent: dependency.parentItemId,
        resolution: 'Disable bundling in your license settings.',
      });
    }

    // Note credit requirements
    if (parentLicense.derivative.requireCredit) {
      issues.push({
        severity: 'info',
        code: 'CREDIT_REQUIRED',
        message: 'Attribution required for this parent asset',
        affectedParent: dependency.parentItemId,
      });
    }

    // Note royalty requirements
    if (parentLicense.derivative.requireRoyalty) {
      issues.push({
        severity: 'info',
        code: 'ROYALTY_REQUIRED',
        message: `${(parentLicense.derivative.royaltyRate * 100).toFixed(1)}% royalty required`,
        affectedParent: dependency.parentItemId,
      });
    }

    const isCompliant = !issues.some(i => i.severity === 'error');

    return {
      parentItemId: dependency.parentItemId,
      parentName: parentItem?.name,
      derivationType: dependency.derivationType,
      isCompliant,
      issues,
    };
  }

  /**
   * Check self-compliance issues
   */
  private checkSelfCompliance(license: LicenseConfig): ComplianceIssue[] {
    const issues: ComplianceIssue[] = [];

    // Check for inconsistent settings
    if (license.derivative.requireRoyalty && license.derivative.royaltyRate === 0) {
      issues.push({
        severity: 'warning',
        code: 'ZERO_ROYALTY',
        message: 'Royalty is required but rate is 0%',
        resolution: 'Either set a royalty rate or disable royalty requirement.',
      });
    }

    if (!license.derivative.allowFork && license.derivative.commercialDerivatives) {
      issues.push({
        severity: 'info',
        code: 'UNUSED_SETTING',
        message: 'Commercial derivatives setting has no effect when forking is disabled',
      });
    }

    if (license.pipelineUsage === 'none' && license.aiAccess !== 'none') {
      issues.push({
        severity: 'warning',
        code: 'INCONSISTENT_AI_SETTINGS',
        message: 'AI access enabled but pipeline usage disabled - these settings may conflict',
      });
    }

    return issues;
  }

  /**
   * Get all items that depend on a given item
   */
  async getDependentItems(itemId: string): Promise<Array<{
    childItemId: string;
    childItemName: string | null;
    derivationType: string;
  }>> {
    const dependencies = await db.assetDependency.findMany({
      where: { parentItemId: itemId },
      select: { childItemId: true, derivationType: true },
    });

    const results = [];
    for (const dep of dependencies) {
      const item = await db.marketplaceItem.findUnique({
        where: { id: dep.childItemId },
        select: { name: true },
      });
      results.push({
        childItemId: dep.childItemId,
        childItemName: item?.name || null,
        derivationType: dep.derivationType,
      });
    }

    return results;
  }
}

// =============================================================================
// Singleton Instance
// =============================================================================

export const licenseComplianceService = new LicenseComplianceService();

export default LicenseComplianceService;
