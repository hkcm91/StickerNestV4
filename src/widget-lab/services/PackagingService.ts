/**
 * StickerNest Widget Lab - Packaging Service
 *
 * Handles widget packaging for distribution:
 * - Bundle widget code and assets
 * - Generate distribution manifest
 * - Validate package completeness
 * - Create downloadable package
 */

import type { WidgetInstance } from '../../types/domain';
import type { WidgetManifest } from '../../types/manifest';

// =============================================================================
// TYPES
// =============================================================================

export interface PackageAsset {
  name: string;
  type: 'code' | 'style' | 'image' | 'font' | 'data' | 'other';
  path: string;
  size: number;
  required: boolean;
  included: boolean;
}

export interface PackageValidation {
  valid: boolean;
  errors: PackageError[];
  warnings: PackageWarning[];
}

export interface PackageError {
  code: string;
  message: string;
  asset?: string;
}

export interface PackageWarning {
  code: string;
  message: string;
  suggestion?: string;
}

export interface PackageManifest {
  id: string;
  name: string;
  version: string;
  description: string;
  author?: string;
  license?: string;
  homepage?: string;
  repository?: string;
  keywords: string[];
  widgetManifest: WidgetManifest;
  assets: PackageAsset[];
  dependencies: PackageDependency[];
  peerDependencies: PackageDependency[];
  bundleInfo: BundleInfo;
  packagedAt: string;
  checksum?: string;
}

export interface PackageDependency {
  name: string;
  version: string;
  optional: boolean;
}

export interface BundleInfo {
  totalSize: number;
  codeSize: number;
  assetSize: number;
  minified: boolean;
  compressed: boolean;
  format: 'esm' | 'cjs' | 'umd' | 'iife';
}

export interface PackageResult {
  success: boolean;
  manifest: PackageManifest | null;
  validation: PackageValidation;
  bundle: PackageBundle | null;
}

export interface PackageBundle {
  manifest: string;  // JSON string
  code: string;      // Bundled widget code
  styles?: string;   // Bundled CSS
  assets: Map<string, Blob>;  // Asset name -> blob
}

export interface PackagingOptions {
  minify?: boolean;
  includeSourceMaps?: boolean;
  format?: 'esm' | 'cjs' | 'umd' | 'iife';
  compress?: boolean;
  excludeDevDependencies?: boolean;
}

// =============================================================================
// SERVICE CLASS
// =============================================================================

export class PackagingService {
  private defaultOptions: PackagingOptions = {
    minify: true,
    includeSourceMaps: false,
    format: 'esm',
    compress: true,
    excludeDevDependencies: true,
  };

  /**
   * Analyze widget assets and dependencies
   */
  analyzeAssets(widget: WidgetInstance, manifest: WidgetManifest | null): PackageAsset[] {
    const assets: PackageAsset[] = [];

    // Main widget code
    const code = widget.metadata?.generatedContent?.html || '';
    const css = widget.metadata?.generatedContent?.css || '';
    const js = widget.metadata?.generatedContent?.js || '';

    if (code) {
      assets.push({
        name: 'widget.html',
        type: 'code',
        path: '/widget.html',
        size: new Blob([code]).size,
        required: true,
        included: true,
      });
    }

    if (css) {
      assets.push({
        name: 'widget.css',
        type: 'style',
        path: '/widget.css',
        size: new Blob([css]).size,
        required: false,
        included: true,
      });
    }

    if (js) {
      assets.push({
        name: 'widget.js',
        type: 'code',
        path: '/widget.js',
        size: new Blob([js]).size,
        required: true,
        included: true,
      });
    }

    // Check for referenced images in code
    const imageRefs = this.extractImageReferences(code + css);
    for (const ref of imageRefs) {
      assets.push({
        name: ref.split('/').pop() || ref,
        type: 'image',
        path: ref,
        size: 0, // Unknown until fetched
        required: false,
        included: false, // Need to be explicitly included
      });
    }

    // Check for font references
    const fontRefs = this.extractFontReferences(css);
    for (const ref of fontRefs) {
      assets.push({
        name: ref.split('/').pop() || ref,
        type: 'font',
        path: ref,
        size: 0,
        required: false,
        included: false,
      });
    }

    return assets;
  }

  /**
   * Extract image references from code
   */
  private extractImageReferences(code: string): string[] {
    const refs: string[] = [];

    // Match src attributes
    const srcMatches = code.matchAll(/src=["']([^"']+\.(png|jpg|jpeg|gif|svg|webp))["']/gi);
    for (const match of srcMatches) {
      refs.push(match[1]);
    }

    // Match url() in CSS
    const urlMatches = code.matchAll(/url\(["']?([^"')]+\.(png|jpg|jpeg|gif|svg|webp))["']?\)/gi);
    for (const match of urlMatches) {
      refs.push(match[1]);
    }

    return [...new Set(refs)]; // Remove duplicates
  }

  /**
   * Extract font references from CSS
   */
  private extractFontReferences(css: string): string[] {
    const refs: string[] = [];

    const fontMatches = css.matchAll(/url\(["']?([^"')]+\.(woff2?|ttf|otf|eot))["']?\)/gi);
    for (const match of fontMatches) {
      refs.push(match[1]);
    }

    return [...new Set(refs)];
  }

  /**
   * Analyze dependencies from manifest
   */
  analyzeDependencies(manifest: WidgetManifest | null): {
    dependencies: PackageDependency[];
    peerDependencies: PackageDependency[];
  } {
    const dependencies: PackageDependency[] = [];
    const peerDependencies: PackageDependency[] = [];

    if (!manifest) {
      return { dependencies, peerDependencies };
    }

    // Check for external dependencies in manifest
    if (manifest.dependencies) {
      for (const [name, version] of Object.entries(manifest.dependencies)) {
        dependencies.push({
          name,
          version: version as string,
          optional: false,
        });
      }
    }

    // Standard peer dependencies for StickerNest widgets
    peerDependencies.push(
      { name: 'stickernest-runtime', version: '^1.0.0', optional: false },
      { name: 'stickernest-widget-sdk', version: '^1.0.0', optional: false }
    );

    return { dependencies, peerDependencies };
  }

  /**
   * Validate package before creation
   */
  validatePackage(
    widget: WidgetInstance,
    manifest: WidgetManifest | null,
    assets: PackageAsset[]
  ): PackageValidation {
    const errors: PackageError[] = [];
    const warnings: PackageWarning[] = [];

    // Check manifest exists
    if (!manifest) {
      errors.push({
        code: 'NO_MANIFEST',
        message: 'Widget manifest is required for packaging',
      });
    } else {
      // Validate manifest fields
      if (!manifest.id) {
        errors.push({
          code: 'MISSING_ID',
          message: 'Widget manifest must have an id field',
        });
      }

      if (!manifest.name) {
        errors.push({
          code: 'MISSING_NAME',
          message: 'Widget manifest must have a name field',
        });
      }

      if (!manifest.version) {
        errors.push({
          code: 'MISSING_VERSION',
          message: 'Widget manifest must have a version field',
        });
      } else if (!this.isValidSemver(manifest.version)) {
        errors.push({
          code: 'INVALID_VERSION',
          message: `Version "${manifest.version}" is not valid semver`,
        });
      }

      if (!manifest.description) {
        warnings.push({
          code: 'MISSING_DESCRIPTION',
          message: 'Widget should have a description for marketplace listing',
          suggestion: 'Add a description field to the manifest',
        });
      }
    }

    // Check required assets are included
    const requiredAssets = assets.filter(a => a.required);
    const missingRequired = requiredAssets.filter(a => !a.included);
    for (const asset of missingRequired) {
      errors.push({
        code: 'MISSING_REQUIRED_ASSET',
        message: `Required asset "${asset.name}" is not included`,
        asset: asset.name,
      });
    }

    // Check for missing optional assets
    const optionalAssets = assets.filter(a => !a.required && !a.included);
    if (optionalAssets.length > 0) {
      warnings.push({
        code: 'MISSING_OPTIONAL_ASSETS',
        message: `${optionalAssets.length} optional asset(s) not included: ${optionalAssets.map(a => a.name).join(', ')}`,
        suggestion: 'Include all referenced assets or remove references',
      });
    }

    // Check bundle size
    const totalSize = assets.filter(a => a.included).reduce((sum, a) => sum + a.size, 0);
    if (totalSize > 5 * 1024 * 1024) { // 5MB
      warnings.push({
        code: 'LARGE_BUNDLE',
        message: `Package size (${this.formatSize(totalSize)}) exceeds recommended 5MB`,
        suggestion: 'Consider optimizing images or splitting into multiple widgets',
      });
    }

    // Check for code content
    const hasCode = assets.some(a => a.type === 'code' && a.included);
    if (!hasCode) {
      errors.push({
        code: 'NO_CODE',
        message: 'Package must contain widget code',
      });
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Check if version string is valid semver
   */
  private isValidSemver(version: string): boolean {
    return /^\d+\.\d+\.\d+(-[\w.]+)?(\+[\w.]+)?$/.test(version);
  }

  /**
   * Format file size for display
   */
  private formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  /**
   * Create package bundle
   */
  async createPackage(
    widget: WidgetInstance,
    manifest: WidgetManifest | null,
    options: PackagingOptions = {}
  ): Promise<PackageResult> {
    const opts = { ...this.defaultOptions, ...options };

    // Analyze assets
    const assets = this.analyzeAssets(widget, manifest);

    // Validate package
    const validation = this.validatePackage(widget, manifest, assets);

    if (!validation.valid || !manifest) {
      return {
        success: false,
        manifest: null,
        validation,
        bundle: null,
      };
    }

    // Analyze dependencies
    const { dependencies, peerDependencies } = this.analyzeDependencies(manifest);

    // Get code content
    const code = widget.metadata?.generatedContent?.html || '';
    const css = widget.metadata?.generatedContent?.css || '';
    const js = widget.metadata?.generatedContent?.js || '';

    // Calculate sizes
    const codeSize = new Blob([code, js]).size;
    const styleSize = new Blob([css]).size;
    const totalSize = assets.filter(a => a.included).reduce((sum, a) => sum + a.size, 0);

    // Create package manifest
    const packageManifest: PackageManifest = {
      id: manifest.id || `widget-${Date.now()}`,
      name: manifest.name || 'Unnamed Widget',
      version: manifest.version || '1.0.0',
      description: manifest.description || '',
      author: manifest.author,
      license: manifest.license || 'MIT',
      keywords: manifest.tags || [],
      widgetManifest: manifest,
      assets: assets.filter(a => a.included),
      dependencies,
      peerDependencies,
      bundleInfo: {
        totalSize,
        codeSize,
        assetSize: totalSize - codeSize - styleSize,
        minified: opts.minify || false,
        compressed: opts.compress || false,
        format: opts.format || 'esm',
      },
      packagedAt: new Date().toISOString(),
    };

    // Generate checksum
    packageManifest.checksum = await this.generateChecksum(code + css + js);

    // Create bundle
    const bundle: PackageBundle = {
      manifest: JSON.stringify(packageManifest, null, 2),
      code: this.bundleCode(code, js, opts),
      styles: css || undefined,
      assets: new Map(),
    };

    return {
      success: true,
      manifest: packageManifest,
      validation,
      bundle,
    };
  }

  /**
   * Bundle code with optional minification
   */
  private bundleCode(html: string, js: string, options: PackagingOptions): string {
    let code = html;

    // Inject JS if separate
    if (js && !html.includes(js)) {
      code = code.replace('</body>', `<script>${js}</script></body>`);
    }

    if (options.minify) {
      // Basic minification (in production, use a real minifier)
      code = code
        .replace(/\s+/g, ' ')
        .replace(/>\s+</g, '><')
        .replace(/<!--[\s\S]*?-->/g, '');
    }

    return code;
  }

  /**
   * Generate checksum for integrity verification
   */
  private async generateChecksum(content: string): Promise<string> {
    const encoder = new TextEncoder();
    const data = encoder.encode(content);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  /**
   * Export package as downloadable file
   */
  async exportAsZip(bundle: PackageBundle): Promise<Blob> {
    // Create a simple package structure as JSON (in production, use actual ZIP)
    const packageData = {
      manifest: JSON.parse(bundle.manifest),
      code: bundle.code,
      styles: bundle.styles,
      // Assets would need to be base64 encoded for JSON
    };

    return new Blob([JSON.stringify(packageData, null, 2)], {
      type: 'application/json',
    });
  }

  /**
   * Export package manifest only
   */
  exportManifest(manifest: PackageManifest): string {
    return JSON.stringify(manifest, null, 2);
  }

  /**
   * Get package size breakdown
   */
  getSizeBreakdown(assets: PackageAsset[]): {
    total: number;
    byType: Record<string, number>;
    formatted: {
      total: string;
      byType: Record<string, string>;
    };
  } {
    const byType: Record<string, number> = {};
    let total = 0;

    for (const asset of assets.filter(a => a.included)) {
      total += asset.size;
      byType[asset.type] = (byType[asset.type] || 0) + asset.size;
    }

    const formattedByType: Record<string, string> = {};
    for (const [type, size] of Object.entries(byType)) {
      formattedByType[type] = this.formatSize(size);
    }

    return {
      total,
      byType,
      formatted: {
        total: this.formatSize(total),
        byType: formattedByType,
      },
    };
  }

  /**
   * Estimate final bundle size with compression
   */
  estimateCompressedSize(uncompressedSize: number): number {
    // Rough estimate: gzip typically achieves 60-70% compression for text
    return Math.round(uncompressedSize * 0.35);
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let instance: PackagingService | null = null;

export function getPackagingService(): PackagingService {
  if (!instance) {
    instance = new PackagingService();
  }
  return instance;
}
