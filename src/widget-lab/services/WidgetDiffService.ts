/**
 * StickerNest Widget Lab - Widget Diff Service
 *
 * Compares widget versions to identify changes:
 * - Code diff with syntax highlighting info
 * - Manifest changes detection
 * - Breaking change identification
 * - Visual diff summary
 */

import type { WidgetInstance } from '../../types/domain';
import type { WidgetManifest } from '../../types/manifest';

// =============================================================================
// TYPES
// =============================================================================

export interface WidgetDiff {
  hasChanges: boolean;
  summary: DiffSummary;
  codeDiff: CodeDiff;
  manifestDiff: ManifestDiff;
  breakingChanges: BreakingChange[];
  timestamp: string;
}

export interface DiffSummary {
  linesAdded: number;
  linesRemoved: number;
  linesModified: number;
  filesChanged: number;
  changeType: 'major' | 'minor' | 'patch' | 'none';
  changeDescription: string;
}

export interface CodeDiff {
  html: FileDiff;
  css: FileDiff;
  js: FileDiff;
}

export interface FileDiff {
  hasChanges: boolean;
  hunks: DiffHunk[];
  stats: {
    additions: number;
    deletions: number;
    changes: number;
  };
}

export interface DiffHunk {
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  lines: DiffLine[];
}

export interface DiffLine {
  type: 'add' | 'remove' | 'context';
  content: string;
  oldLineNumber?: number;
  newLineNumber?: number;
}

export interface ManifestDiff {
  hasChanges: boolean;
  changes: ManifestChange[];
}

export interface ManifestChange {
  path: string;
  type: 'added' | 'removed' | 'modified';
  oldValue?: unknown;
  newValue?: unknown;
  isBreaking: boolean;
}

export interface BreakingChange {
  type: 'input-removed' | 'input-type-changed' | 'output-removed' | 'state-schema-changed' | 'api-changed';
  description: string;
  path: string;
  severity: 'high' | 'medium' | 'low';
  migrationHint?: string;
}

export interface WidgetSnapshot {
  id: string;
  version: string;
  timestamp: string;
  widget: WidgetInstance;
  manifest: WidgetManifest | null;
  codeHash: string;
}

// =============================================================================
// SERVICE CLASS
// =============================================================================

export class WidgetDiffService {
  private snapshots: Map<string, WidgetSnapshot[]> = new Map();

  /**
   * Create a snapshot of the current widget state
   */
  createSnapshot(
    widget: WidgetInstance,
    manifest: WidgetManifest | null
  ): WidgetSnapshot {
    const snapshot: WidgetSnapshot = {
      id: `snapshot-${Date.now()}`,
      version: manifest?.version || '1.0.0',
      timestamp: new Date().toISOString(),
      widget: JSON.parse(JSON.stringify(widget)), // Deep clone
      manifest: manifest ? JSON.parse(JSON.stringify(manifest)) : null,
      codeHash: this.hashCode(
        (widget.metadata?.generatedContent?.html || '') +
        (widget.metadata?.generatedContent?.css || '') +
        (widget.metadata?.generatedContent?.js || '')
      ),
    };

    // Store snapshot
    const widgetId = widget.id;
    if (!this.snapshots.has(widgetId)) {
      this.snapshots.set(widgetId, []);
    }
    this.snapshots.get(widgetId)!.push(snapshot);

    // Keep only last 10 snapshots per widget
    const snapshots = this.snapshots.get(widgetId)!;
    if (snapshots.length > 10) {
      snapshots.shift();
    }

    return snapshot;
  }

  /**
   * Get snapshots for a widget
   */
  getSnapshots(widgetId: string): WidgetSnapshot[] {
    return this.snapshots.get(widgetId) || [];
  }

  /**
   * Compare two widget states
   */
  compareWidgets(
    before: { widget: WidgetInstance; manifest: WidgetManifest | null },
    after: { widget: WidgetInstance; manifest: WidgetManifest | null }
  ): WidgetDiff {
    const codeDiff = this.compareCode(before.widget, after.widget);
    const manifestDiff = this.compareManifests(before.manifest, after.manifest);
    const breakingChanges = this.detectBreakingChanges(before.manifest, after.manifest);

    const summary = this.generateSummary(codeDiff, manifestDiff, breakingChanges);

    return {
      hasChanges: summary.linesAdded > 0 || summary.linesRemoved > 0 || manifestDiff.hasChanges,
      summary,
      codeDiff,
      manifestDiff,
      breakingChanges,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Compare two snapshots
   */
  compareSnapshots(beforeId: string, afterId: string): WidgetDiff | null {
    let beforeSnapshot: WidgetSnapshot | undefined;
    let afterSnapshot: WidgetSnapshot | undefined;

    for (const snapshots of this.snapshots.values()) {
      for (const snapshot of snapshots) {
        if (snapshot.id === beforeId) beforeSnapshot = snapshot;
        if (snapshot.id === afterId) afterSnapshot = snapshot;
      }
    }

    if (!beforeSnapshot || !afterSnapshot) return null;

    return this.compareWidgets(
      { widget: beforeSnapshot.widget, manifest: beforeSnapshot.manifest },
      { widget: afterSnapshot.widget, manifest: afterSnapshot.manifest }
    );
  }

  /**
   * Compare code between two widget states
   */
  private compareCode(before: WidgetInstance, after: WidgetInstance): CodeDiff {
    const beforeHtml = before.metadata?.generatedContent?.html || '';
    const afterHtml = after.metadata?.generatedContent?.html || '';

    const beforeCss = before.metadata?.generatedContent?.css || '';
    const afterCss = after.metadata?.generatedContent?.css || '';

    const beforeJs = before.metadata?.generatedContent?.js || '';
    const afterJs = after.metadata?.generatedContent?.js || '';

    return {
      html: this.diffText(beforeHtml, afterHtml),
      css: this.diffText(beforeCss, afterCss),
      js: this.diffText(beforeJs, afterJs),
    };
  }

  /**
   * Simple line-by-line diff algorithm
   */
  private diffText(before: string, after: string): FileDiff {
    const beforeLines = before.split('\n');
    const afterLines = after.split('\n');

    if (before === after) {
      return {
        hasChanges: false,
        hunks: [],
        stats: { additions: 0, deletions: 0, changes: 0 },
      };
    }

    // Simple LCS-based diff
    const hunks: DiffHunk[] = [];
    let currentHunk: DiffHunk | null = null;
    let additions = 0;
    let deletions = 0;

    const lcs = this.longestCommonSubsequence(beforeLines, afterLines);
    let beforeIdx = 0;
    let afterIdx = 0;
    let lcsIdx = 0;

    const addToHunk = (line: DiffLine) => {
      if (!currentHunk) {
        currentHunk = {
          oldStart: beforeIdx + 1,
          oldLines: 0,
          newStart: afterIdx + 1,
          newLines: 0,
          lines: [],
        };
      }
      currentHunk.lines.push(line);
      if (line.type === 'remove') {
        currentHunk.oldLines++;
        deletions++;
      } else if (line.type === 'add') {
        currentHunk.newLines++;
        additions++;
      } else {
        currentHunk.oldLines++;
        currentHunk.newLines++;
      }
    };

    const flushHunk = () => {
      if (currentHunk && currentHunk.lines.length > 0) {
        hunks.push(currentHunk);
      }
      currentHunk = null;
    };

    while (beforeIdx < beforeLines.length || afterIdx < afterLines.length) {
      if (lcsIdx < lcs.length && beforeIdx < beforeLines.length && beforeLines[beforeIdx] === lcs[lcsIdx]) {
        if (afterIdx < afterLines.length && afterLines[afterIdx] === lcs[lcsIdx]) {
          // Context line
          addToHunk({
            type: 'context',
            content: lcs[lcsIdx],
            oldLineNumber: beforeIdx + 1,
            newLineNumber: afterIdx + 1,
          });
          beforeIdx++;
          afterIdx++;
          lcsIdx++;
        } else {
          // Addition
          addToHunk({
            type: 'add',
            content: afterLines[afterIdx],
            newLineNumber: afterIdx + 1,
          });
          afterIdx++;
        }
      } else if (beforeIdx < beforeLines.length) {
        // Deletion
        addToHunk({
          type: 'remove',
          content: beforeLines[beforeIdx],
          oldLineNumber: beforeIdx + 1,
        });
        beforeIdx++;
      } else if (afterIdx < afterLines.length) {
        // Addition
        addToHunk({
          type: 'add',
          content: afterLines[afterIdx],
          newLineNumber: afterIdx + 1,
        });
        afterIdx++;
      }
    }

    flushHunk();

    return {
      hasChanges: additions > 0 || deletions > 0,
      hunks,
      stats: {
        additions,
        deletions,
        changes: additions + deletions,
      },
    };
  }

  /**
   * Compute longest common subsequence
   */
  private longestCommonSubsequence(a: string[], b: string[]): string[] {
    const m = a.length;
    const n = b.length;
    const dp: number[][] = Array(m + 1).fill(null).map(() => Array(n + 1).fill(0));

    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        if (a[i - 1] === b[j - 1]) {
          dp[i][j] = dp[i - 1][j - 1] + 1;
        } else {
          dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
        }
      }
    }

    // Backtrack to find LCS
    const lcs: string[] = [];
    let i = m, j = n;
    while (i > 0 && j > 0) {
      if (a[i - 1] === b[j - 1]) {
        lcs.unshift(a[i - 1]);
        i--;
        j--;
      } else if (dp[i - 1][j] > dp[i][j - 1]) {
        i--;
      } else {
        j--;
      }
    }

    return lcs;
  }

  /**
   * Compare manifests
   */
  private compareManifests(
    before: WidgetManifest | null,
    after: WidgetManifest | null
  ): ManifestDiff {
    const changes: ManifestChange[] = [];

    if (!before && !after) {
      return { hasChanges: false, changes: [] };
    }

    if (!before && after) {
      changes.push({
        path: 'manifest',
        type: 'added',
        newValue: after,
        isBreaking: false,
      });
      return { hasChanges: true, changes };
    }

    if (before && !after) {
      changes.push({
        path: 'manifest',
        type: 'removed',
        oldValue: before,
        isBreaking: true,
      });
      return { hasChanges: true, changes };
    }

    // Compare individual fields
    this.compareObjects(before!, after!, '', changes);

    return {
      hasChanges: changes.length > 0,
      changes,
    };
  }

  /**
   * Recursively compare objects
   */
  private compareObjects(
    before: Record<string, unknown>,
    after: Record<string, unknown>,
    path: string,
    changes: ManifestChange[]
  ): void {
    const allKeys = new Set([...Object.keys(before), ...Object.keys(after)]);

    for (const key of allKeys) {
      const currentPath = path ? `${path}.${key}` : key;
      const beforeValue = before[key];
      const afterValue = after[key];

      if (!(key in before)) {
        changes.push({
          path: currentPath,
          type: 'added',
          newValue: afterValue,
          isBreaking: false,
        });
      } else if (!(key in after)) {
        changes.push({
          path: currentPath,
          type: 'removed',
          oldValue: beforeValue,
          isBreaking: this.isBreakingRemoval(currentPath),
        });
      } else if (JSON.stringify(beforeValue) !== JSON.stringify(afterValue)) {
        if (
          typeof beforeValue === 'object' && beforeValue !== null &&
          typeof afterValue === 'object' && afterValue !== null &&
          !Array.isArray(beforeValue) && !Array.isArray(afterValue)
        ) {
          this.compareObjects(
            beforeValue as Record<string, unknown>,
            afterValue as Record<string, unknown>,
            currentPath,
            changes
          );
        } else {
          changes.push({
            path: currentPath,
            type: 'modified',
            oldValue: beforeValue,
            newValue: afterValue,
            isBreaking: this.isBreakingChange(currentPath, beforeValue, afterValue),
          });
        }
      }
    }
  }

  /**
   * Check if a removal is breaking
   */
  private isBreakingRemoval(path: string): boolean {
    const breakingPaths = ['inputs.', 'outputs.', 'stateSchema.'];
    return breakingPaths.some(bp => path.startsWith(bp));
  }

  /**
   * Check if a change is breaking
   */
  private isBreakingChange(path: string, oldValue: unknown, newValue: unknown): boolean {
    // Type changes in inputs/outputs are breaking
    if (path.includes('.type') && (path.startsWith('inputs.') || path.startsWith('outputs.'))) {
      return true;
    }

    // Changing required from false to true is breaking
    if (path.includes('.required') && oldValue === false && newValue === true) {
      return true;
    }

    return false;
  }

  /**
   * Detect breaking changes
   */
  private detectBreakingChanges(
    before: WidgetManifest | null,
    after: WidgetManifest | null
  ): BreakingChange[] {
    const breaking: BreakingChange[] = [];

    if (!before || !after) return breaking;

    // Check for removed inputs
    if (before.inputs && after.inputs) {
      for (const inputName of Object.keys(before.inputs)) {
        if (!(inputName in after.inputs)) {
          breaking.push({
            type: 'input-removed',
            description: `Input "${inputName}" was removed`,
            path: `inputs.${inputName}`,
            severity: 'high',
            migrationHint: 'Update consumers to not use this input',
          });
        } else {
          const beforeInput = before.inputs[inputName];
          const afterInput = after.inputs[inputName];
          if (beforeInput.type !== afterInput.type) {
            breaking.push({
              type: 'input-type-changed',
              description: `Input "${inputName}" type changed from ${beforeInput.type} to ${afterInput.type}`,
              path: `inputs.${inputName}.type`,
              severity: 'high',
              migrationHint: 'Update data providers to use the new type',
            });
          }
        }
      }
    }

    // Check for removed outputs
    if (before.outputs && after.outputs) {
      for (const outputName of Object.keys(before.outputs)) {
        if (!(outputName in after.outputs)) {
          breaking.push({
            type: 'output-removed',
            description: `Output "${outputName}" was removed`,
            path: `outputs.${outputName}`,
            severity: 'high',
            migrationHint: 'Update consumers that depend on this output',
          });
        }
      }
    }

    // Check for state schema changes
    if (before.stateSchema && after.stateSchema) {
      const beforeFields = new Set((before.stateSchema.fields || []).map(f => f.name));
      const afterFields = new Set((after.stateSchema.fields || []).map(f => f.name));

      for (const field of beforeFields) {
        if (!afterFields.has(field)) {
          breaking.push({
            type: 'state-schema-changed',
            description: `State field "${field}" was removed`,
            path: `stateSchema.fields.${field}`,
            severity: 'medium',
            migrationHint: 'Existing widget instances may lose this state data',
          });
        }
      }
    }

    return breaking;
  }

  /**
   * Generate diff summary
   */
  private generateSummary(
    codeDiff: CodeDiff,
    manifestDiff: ManifestDiff,
    breakingChanges: BreakingChange[]
  ): DiffSummary {
    const linesAdded =
      codeDiff.html.stats.additions +
      codeDiff.css.stats.additions +
      codeDiff.js.stats.additions;

    const linesRemoved =
      codeDiff.html.stats.deletions +
      codeDiff.css.stats.deletions +
      codeDiff.js.stats.deletions;

    const filesChanged = [
      codeDiff.html.hasChanges,
      codeDiff.css.hasChanges,
      codeDiff.js.hasChanges,
    ].filter(Boolean).length;

    // Determine change type
    let changeType: DiffSummary['changeType'] = 'none';
    let changeDescription = 'No changes detected';

    if (breakingChanges.length > 0) {
      changeType = 'major';
      changeDescription = `${breakingChanges.length} breaking change(s) detected`;
    } else if (manifestDiff.changes.some(c => c.path.startsWith('inputs.') || c.path.startsWith('outputs.'))) {
      changeType = 'minor';
      changeDescription = 'New features or inputs/outputs added';
    } else if (linesAdded > 0 || linesRemoved > 0) {
      changeType = 'patch';
      changeDescription = 'Bug fixes or minor improvements';
    }

    return {
      linesAdded,
      linesRemoved,
      linesModified: Math.min(linesAdded, linesRemoved),
      filesChanged,
      changeType,
      changeDescription,
    };
  }

  /**
   * Simple hash function for code
   */
  private hashCode(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return hash.toString(16);
  }

  /**
   * Format diff for display
   */
  formatDiffAsText(diff: WidgetDiff): string {
    const lines: string[] = [];

    lines.push(`Widget Diff Report`);
    lines.push(`==================`);
    lines.push(``);
    lines.push(`Change Type: ${diff.summary.changeType.toUpperCase()}`);
    lines.push(`Description: ${diff.summary.changeDescription}`);
    lines.push(``);
    lines.push(`Statistics:`);
    lines.push(`  + ${diff.summary.linesAdded} lines added`);
    lines.push(`  - ${diff.summary.linesRemoved} lines removed`);
    lines.push(`  ${diff.summary.filesChanged} file(s) changed`);
    lines.push(``);

    if (diff.breakingChanges.length > 0) {
      lines.push(`Breaking Changes:`);
      for (const change of diff.breakingChanges) {
        lines.push(`  [${change.severity.toUpperCase()}] ${change.description}`);
        if (change.migrationHint) {
          lines.push(`    Hint: ${change.migrationHint}`);
        }
      }
      lines.push(``);
    }

    if (diff.manifestDiff.changes.length > 0) {
      lines.push(`Manifest Changes:`);
      for (const change of diff.manifestDiff.changes) {
        lines.push(`  [${change.type.toUpperCase()}] ${change.path}`);
      }
      lines.push(``);
    }

    return lines.join('\n');
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let instance: WidgetDiffService | null = null;

export function getWidgetDiffService(): WidgetDiffService {
  if (!instance) {
    instance = new WidgetDiffService();
  }
  return instance;
}
