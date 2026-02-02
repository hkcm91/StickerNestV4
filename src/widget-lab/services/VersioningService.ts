/**
 * StickerNest Widget Lab - Versioning Service
 *
 * Helps manage widget versioning:
 * - Semantic version analysis
 * - Version bump suggestions based on changes
 * - Changelog generation
 */

import type { WidgetInstance } from '../../types/domain';
import type { WidgetManifest } from '../../types/manifest';
import type { VersionBumpType, VersionAnalysis } from '../types/testing.types';

// =============================================================================
// TYPES
// =============================================================================

interface VersionChange {
  type: 'breaking' | 'feature' | 'fix' | 'chore';
  description: string;
  category: string;
}

// =============================================================================
// SERVICE CLASS
// =============================================================================

export class VersioningService {
  private changeHistory: Map<string, VersionChange[]> = new Map();

  /**
   * Parse a semantic version string
   */
  parseVersion(version: string): { major: number; minor: number; patch: number; prerelease?: string } | null {
    const match = version.match(/^(\d+)\.(\d+)\.(\d+)(?:-(.+))?$/);
    if (!match) return null;

    return {
      major: parseInt(match[1], 10),
      minor: parseInt(match[2], 10),
      patch: parseInt(match[3], 10),
      prerelease: match[4],
    };
  }

  /**
   * Bump version according to type
   */
  bumpVersion(currentVersion: string, bumpType: VersionBumpType): string {
    const parsed = this.parseVersion(currentVersion);
    if (!parsed) return '1.0.0';

    switch (bumpType) {
      case 'major':
        return `${parsed.major + 1}.0.0`;
      case 'minor':
        return `${parsed.major}.${parsed.minor + 1}.0`;
      case 'patch':
        return `${parsed.major}.${parsed.minor}.${parsed.patch + 1}`;
      default:
        return currentVersion;
    }
  }

  /**
   * Analyze changes and suggest version bump
   */
  analyzeChanges(
    widget: WidgetInstance,
    currentManifest: WidgetManifest | null,
    previousManifest?: WidgetManifest | null
  ): VersionAnalysis {
    const currentVersion = currentManifest?.version || '0.0.0';
    const breakingChanges: string[] = [];
    const newFeatures: string[] = [];
    const bugFixes: string[] = [];

    // If no previous manifest, this is likely a new widget
    if (!previousManifest) {
      return {
        currentVersion,
        suggestedVersion: currentVersion === '0.0.0' ? '1.0.0' : currentVersion,
        suggestedBump: currentVersion === '0.0.0' ? 'major' : 'patch',
        reasoning: 'Initial version or no previous version to compare',
        breakingChanges: [],
        newFeatures: [],
        bugFixes: [],
        changesSinceLastVersion: 0,
      };
    }

    // Compare inputs (breaking if removed)
    const prevInputs = Object.keys(previousManifest.inputs || {});
    const currInputs = Object.keys(currentManifest?.inputs || {});

    for (const input of prevInputs) {
      if (!currInputs.includes(input)) {
        breakingChanges.push(`Removed input: ${input}`);
      }
    }

    for (const input of currInputs) {
      if (!prevInputs.includes(input)) {
        newFeatures.push(`Added input: ${input}`);
      }
    }

    // Compare outputs (breaking if removed)
    const prevOutputs = Object.keys(previousManifest.outputs || {});
    const currOutputs = Object.keys(currentManifest?.outputs || {});

    for (const output of prevOutputs) {
      if (!currOutputs.includes(output)) {
        breakingChanges.push(`Removed output: ${output}`);
      }
    }

    for (const output of currOutputs) {
      if (!prevOutputs.includes(output)) {
        newFeatures.push(`Added output: ${output}`);
      }
    }

    // Compare events (breaking if removed)
    const prevEmits = previousManifest.events?.emits || [];
    const currEmits = currentManifest?.events?.emits || [];

    for (const event of prevEmits) {
      if (!currEmits.includes(event)) {
        breakingChanges.push(`Removed event: ${event}`);
      }
    }

    for (const event of currEmits) {
      if (!prevEmits.includes(event)) {
        newFeatures.push(`Added event: ${event}`);
      }
    }

    // Compare state schema (breaking if required field removed)
    const prevFields = previousManifest.stateSchema?.fields || [];
    const currFields = currentManifest?.stateSchema?.fields || [];

    for (const field of prevFields) {
      const currField = currFields.find(f => f.name === field.name);
      if (!currField) {
        if (field.required) {
          breakingChanges.push(`Removed required state field: ${field.name}`);
        }
      }
    }

    for (const field of currFields) {
      const prevField = prevFields.find(f => f.name === field.name);
      if (!prevField) {
        newFeatures.push(`Added state field: ${field.name}`);
      }
    }

    // Add any recorded changes
    const recordedChanges = this.changeHistory.get(widget.id) || [];
    for (const change of recordedChanges) {
      switch (change.type) {
        case 'breaking':
          breakingChanges.push(change.description);
          break;
        case 'feature':
          newFeatures.push(change.description);
          break;
        case 'fix':
          bugFixes.push(change.description);
          break;
      }
    }

    // Determine suggested bump
    let suggestedBump: VersionBumpType = 'patch';
    let reasoning = 'Minor changes detected';

    if (breakingChanges.length > 0) {
      suggestedBump = 'major';
      reasoning = `Breaking changes detected: ${breakingChanges.length} breaking change(s)`;
    } else if (newFeatures.length > 0) {
      suggestedBump = 'minor';
      reasoning = `New features detected: ${newFeatures.length} new feature(s)`;
    } else if (bugFixes.length > 0) {
      reasoning = `Bug fixes detected: ${bugFixes.length} fix(es)`;
    }

    const changeCount = breakingChanges.length + newFeatures.length + bugFixes.length;

    return {
      currentVersion,
      suggestedVersion: this.bumpVersion(currentVersion, suggestedBump),
      suggestedBump,
      reasoning,
      breakingChanges,
      newFeatures,
      bugFixes,
      changesSinceLastVersion: changeCount,
    };
  }

  /**
   * Record a change for a widget
   */
  recordChange(widgetId: string, change: VersionChange): void {
    const changes = this.changeHistory.get(widgetId) || [];
    changes.push(change);
    this.changeHistory.set(widgetId, changes);
  }

  /**
   * Get recorded changes for a widget
   */
  getChanges(widgetId: string): VersionChange[] {
    return this.changeHistory.get(widgetId) || [];
  }

  /**
   * Clear recorded changes for a widget
   */
  clearChanges(widgetId: string): void {
    this.changeHistory.delete(widgetId);
  }

  /**
   * Generate changelog from analysis
   */
  generateChangelog(analysis: VersionAnalysis): string {
    const lines: string[] = [];

    lines.push(`## ${analysis.suggestedVersion}`);
    lines.push('');
    lines.push(`*Released: ${new Date().toISOString().split('T')[0]}*`);
    lines.push('');

    if (analysis.breakingChanges.length > 0) {
      lines.push('### Breaking Changes');
      lines.push('');
      for (const change of analysis.breakingChanges) {
        lines.push(`- ${change}`);
      }
      lines.push('');
    }

    if (analysis.newFeatures.length > 0) {
      lines.push('### New Features');
      lines.push('');
      for (const feature of analysis.newFeatures) {
        lines.push(`- ${feature}`);
      }
      lines.push('');
    }

    if (analysis.bugFixes.length > 0) {
      lines.push('### Bug Fixes');
      lines.push('');
      for (const fix of analysis.bugFixes) {
        lines.push(`- ${fix}`);
      }
      lines.push('');
    }

    if (analysis.changesSinceLastVersion === 0) {
      lines.push('No significant changes detected.');
      lines.push('');
    }

    return lines.join('\n');
  }

  /**
   * Validate version string format
   */
  isValidVersion(version: string): boolean {
    return /^\d+\.\d+\.\d+(?:-[a-z0-9.-]+)?$/i.test(version);
  }

  /**
   * Compare two versions
   * Returns: -1 if v1 < v2, 0 if equal, 1 if v1 > v2
   */
  compareVersions(v1: string, v2: string): number {
    const parsed1 = this.parseVersion(v1);
    const parsed2 = this.parseVersion(v2);

    if (!parsed1 || !parsed2) return 0;

    if (parsed1.major !== parsed2.major) {
      return parsed1.major > parsed2.major ? 1 : -1;
    }
    if (parsed1.minor !== parsed2.minor) {
      return parsed1.minor > parsed2.minor ? 1 : -1;
    }
    if (parsed1.patch !== parsed2.patch) {
      return parsed1.patch > parsed2.patch ? 1 : -1;
    }

    // Handle prerelease
    if (parsed1.prerelease && !parsed2.prerelease) return -1;
    if (!parsed1.prerelease && parsed2.prerelease) return 1;

    return 0;
  }

  /**
   * Get version guidance message
   */
  getGuidance(bumpType: VersionBumpType): string {
    switch (bumpType) {
      case 'major':
        return 'Major version bumps indicate breaking changes that require users to update their code.';
      case 'minor':
        return 'Minor version bumps indicate new features that are backwards compatible.';
      case 'patch':
        return 'Patch version bumps indicate bug fixes and minor improvements.';
      default:
        return '';
    }
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let instance: VersioningService | null = null;

export function getVersioningService(): VersioningService {
  if (!instance) {
    instance = new VersioningService();
  }
  return instance;
}
