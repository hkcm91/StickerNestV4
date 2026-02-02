/**
 * StickerNest v2 - Widget Code Service
 *
 * Service for retrieving widget source code from multiple sources.
 * Checks drafts, canvas metadata, built-in widgets, and localStorage cache
 * to find the most up-to-date source code for widgets.
 *
 * Sources (checked in order):
 * 1. DraftManager - in-progress edits from Widget Lab
 * 2. Canvas widget metadata - generatedContent from AI generation
 * 3. Built-in widgets - /public/test-widgets/ directory
 * 4. Local storage widget cache
 */

import type { WidgetManifest } from '../types/manifest';
import type { Pipeline, WidgetInstance } from '../types/domain';
import { getDraftManager, type DraftWidget } from './DraftManager';

// =============================================================================
// TYPES
// =============================================================================

/**
 * Source of widget code
 */
export type WidgetSourceType = 'draft' | 'metadata' | 'builtin' | 'localStorage' | 'unknown';

/**
 * Widget source code with provenance information
 */
export interface WidgetSourceCode {
  /** Widget definition ID or instance ID */
  widgetId: string;
  /** HTML content of the widget */
  html: string;
  /** Parsed manifest (if available) */
  manifest: WidgetManifest | null;
  /** Where the source code was found */
  source: WidgetSourceType;
  /** Last modification timestamp (if available) */
  lastModified?: number;
  /** Additional files (CSS, JS, etc.) if available */
  additionalFiles?: Record<string, string>;
}

/**
 * Options for fetching widget code
 */
export interface GetWidgetCodeOptions {
  /** Skip draft lookup (useful if you want only saved versions) */
  skipDrafts?: boolean;
  /** Skip built-in widget lookup */
  skipBuiltin?: boolean;
  /** Include additional files (CSS, JS) */
  includeAdditionalFiles?: boolean;
}

// =============================================================================
// CONSTANTS
// =============================================================================

const WIDGET_CACHE_PREFIX = 'stickernest:widget-cache:';
const DRAFT_STORAGE_PREFIX = 'stickernest:drafts';

// =============================================================================
// SERVICE
// =============================================================================

export class WidgetCodeService {
  /**
   * Get source code for a single widget
   *
   * Searches multiple sources in priority order:
   * 1. Draft manager (in-progress edits)
   * 2. Canvas widget metadata (AI-generated content)
   * 3. Built-in widgets (/public/test-widgets/)
   * 4. Local storage cache
   *
   * @param widgetId - Widget definition ID or instance ID
   * @param canvasWidgets - Optional map of canvas widgets for metadata lookup
   * @param options - Options for fetching
   */
  async getWidgetCode(
    widgetId: string,
    canvasWidgets?: Map<string, WidgetInstance>,
    options: GetWidgetCodeOptions = {}
  ): Promise<WidgetSourceCode | null> {
    const { skipDrafts = false, skipBuiltin = false, includeAdditionalFiles = true } = options;

    // 1. Check DraftManager for in-progress edits
    if (!skipDrafts) {
      const draftSource = this.getFromDraft(widgetId, includeAdditionalFiles);
      if (draftSource) {
        return draftSource;
      }
    }

    // 2. Check canvas widget metadata (for AI-generated widgets)
    if (canvasWidgets) {
      const metadataSource = this.getFromCanvasMetadata(widgetId, canvasWidgets);
      if (metadataSource) {
        return metadataSource;
      }
    }

    // 3. Check built-in widgets (/public/test-widgets/)
    if (!skipBuiltin) {
      const builtinSource = await this.getFromBuiltin(widgetId);
      if (builtinSource) {
        return builtinSource;
      }
    }

    // 4. Check local storage cache
    const cachedSource = this.getFromLocalStorage(widgetId);
    if (cachedSource) {
      return cachedSource;
    }

    // Return partial info if nothing found
    return {
      widgetId,
      html: '',
      manifest: null,
      source: 'unknown',
    };
  }

  /**
   * Get source code for all widgets in a pipeline
   *
   * @param pipeline - Pipeline to get widget codes for
   * @param canvasWidgets - Optional map of canvas widgets for metadata lookup
   * @param options - Options for fetching
   */
  async getPipelineWidgetCodes(
    pipeline: Pipeline,
    canvasWidgets?: Map<string, WidgetInstance>,
    options: GetWidgetCodeOptions = {}
  ): Promise<Map<string, WidgetSourceCode>> {
    const results = new Map<string, WidgetSourceCode>();

    // Collect unique widget IDs from pipeline nodes
    const widgetIds = new Set<string>();
    for (const node of pipeline.nodes) {
      if (node.widgetInstanceId) {
        widgetIds.add(node.widgetInstanceId);
      }
    }

    // Fetch code for each widget in parallel
    const fetchPromises = Array.from(widgetIds).map(async (widgetId) => {
      const code = await this.getWidgetCode(widgetId, canvasWidgets, options);
      if (code) {
        results.set(widgetId, code);
      }
    });

    await Promise.all(fetchPromises);
    return results;
  }

  /**
   * Get all available drafts
   */
  getAllDrafts(): DraftWidget[] {
    try {
      const draftManager = getDraftManager();
      return draftManager.getAllDrafts();
    } catch {
      return [];
    }
  }

  /**
   * Check if a widget has a draft version
   */
  hasDraft(widgetId: string): boolean {
    const draft = this.findDraftByWidgetId(widgetId);
    return draft !== null;
  }

  // =============================================================================
  // PRIVATE METHODS - Source Lookups
  // =============================================================================

  /**
   * Get widget code from DraftManager
   */
  private getFromDraft(widgetId: string, includeAdditionalFiles: boolean): WidgetSourceCode | null {
    const draft = this.findDraftByWidgetId(widgetId);
    if (!draft) return null;

    return {
      widgetId,
      html: draft.html,
      manifest: draft.manifest,
      source: 'draft',
      lastModified: draft.lastModified,
      additionalFiles: includeAdditionalFiles ? draft.additionalFiles : undefined,
    };
  }

  /**
   * Find a draft by widget ID (checking manifest ID and draft ID)
   */
  private findDraftByWidgetId(widgetId: string): DraftWidget | null {
    try {
      const draftManager = getDraftManager();
      const allDrafts = draftManager.getAllDrafts();

      // Check by draft ID first
      const byId = allDrafts.find((d) => d.id === widgetId);
      if (byId) return byId;

      // Check by manifest ID
      const byManifestId = allDrafts.find((d) => d.manifest?.id === widgetId);
      if (byManifestId) return byManifestId;

      // Check by source widget ID in metadata
      const bySourceId = allDrafts.find((d) => d.metadata?.sourceWidgetId === widgetId);
      if (bySourceId) return bySourceId;

      return null;
    } catch {
      // DraftManager may not be initialized
      return this.getFromDraftStorage(widgetId);
    }
  }

  /**
   * Fallback: Get draft directly from localStorage if DraftManager unavailable
   */
  private getFromDraftStorage(widgetId: string): DraftWidget | null {
    try {
      const json = localStorage.getItem(DRAFT_STORAGE_PREFIX);
      if (!json) return null;

      const data = JSON.parse(json) as Array<[string, DraftWidget]>;
      for (const [id, draft] of data) {
        if (id === widgetId || draft.id === widgetId || draft.manifest?.id === widgetId) {
          return draft;
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  /**
   * Get widget code from canvas widget metadata
   */
  private getFromCanvasMetadata(
    widgetId: string,
    canvasWidgets: Map<string, WidgetInstance>
  ): WidgetSourceCode | null {
    // Try direct lookup by widget ID
    let widget = canvasWidgets.get(widgetId);

    // Also search by widgetDefId
    if (!widget) {
      for (const w of canvasWidgets.values()) {
        if (w.widgetDefId === widgetId) {
          widget = w;
          break;
        }
      }
    }

    if (!widget?.metadata?.generatedContent) {
      return null;
    }

    const { html, manifest } = widget.metadata.generatedContent;
    if (!html) return null;

    return {
      widgetId,
      html,
      manifest: manifest || null,
      source: 'metadata',
      // Widget instances don't have lastModified, but we can use state timestamp if available
      lastModified: (widget.state as any)?._lastModified,
    };
  }

  /**
   * Get widget code from built-in widgets directory
   */
  private async getFromBuiltin(widgetId: string): Promise<WidgetSourceCode | null> {
    // Normalize the widget ID for folder lookup
    const folder = this.normalizeWidgetFolder(widgetId);

    try {
      // Fetch HTML and manifest in parallel
      const [htmlResponse, manifestResponse] = await Promise.all([
        fetch(`/test-widgets/${folder}/index.html`),
        fetch(`/test-widgets/${folder}/manifest.json`),
      ]);

      if (!htmlResponse.ok) {
        return null;
      }

      const html = await htmlResponse.text();
      let manifest: WidgetManifest | null = null;

      if (manifestResponse.ok) {
        try {
          manifest = await manifestResponse.json();
        } catch {
          // Invalid manifest JSON
        }
      }

      return {
        widgetId,
        html,
        manifest,
        source: 'builtin',
      };
    } catch {
      return null;
    }
  }

  /**
   * Get widget code from localStorage cache
   */
  private getFromLocalStorage(widgetId: string): WidgetSourceCode | null {
    try {
      const cacheKey = `${WIDGET_CACHE_PREFIX}${widgetId}`;
      const json = localStorage.getItem(cacheKey);
      if (!json) return null;

      const cached = JSON.parse(json) as {
        html: string;
        manifest?: WidgetManifest;
        lastModified?: number;
      };

      if (!cached.html) return null;

      return {
        widgetId,
        html: cached.html,
        manifest: cached.manifest || null,
        source: 'localStorage',
        lastModified: cached.lastModified,
      };
    } catch {
      return null;
    }
  }

  /**
   * Normalize widget ID to folder name for built-in widget lookup
   */
  private normalizeWidgetFolder(widgetId: string): string {
    // Handle common ID patterns
    // e.g., "stickernest.timer" -> "pipeline-timer"
    // e.g., "pipeline-timer" -> "pipeline-timer"

    // Remove namespace prefix if present
    let folder = widgetId;
    if (folder.startsWith('stickernest.')) {
      folder = folder.replace('stickernest.', '');
    }

    // Convert dots to hyphens
    folder = folder.replace(/\./g, '-');

    // Convert camelCase to kebab-case
    folder = folder.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();

    return folder;
  }

  // =============================================================================
  // UTILITY METHODS
  // =============================================================================

  /**
   * Cache widget code to localStorage
   */
  cacheWidgetCode(widgetId: string, html: string, manifest?: WidgetManifest): void {
    try {
      const cacheKey = `${WIDGET_CACHE_PREFIX}${widgetId}`;
      const data = {
        html,
        manifest,
        lastModified: Date.now(),
      };
      localStorage.setItem(cacheKey, JSON.stringify(data));
    } catch {
      // Storage quota exceeded or not available
    }
  }

  /**
   * Clear cached widget code
   */
  clearCache(widgetId?: string): void {
    try {
      if (widgetId) {
        localStorage.removeItem(`${WIDGET_CACHE_PREFIX}${widgetId}`);
      } else {
        // Clear all cached widgets
        const keys = Object.keys(localStorage);
        for (const key of keys) {
          if (key.startsWith(WIDGET_CACHE_PREFIX)) {
            localStorage.removeItem(key);
          }
        }
      }
    } catch {
      // Storage not available
    }
  }

  /**
   * Get a summary of available sources for a widget
   */
  async getSourceSummary(
    widgetId: string,
    canvasWidgets?: Map<string, WidgetInstance>
  ): Promise<{
    hasDraft: boolean;
    hasMetadata: boolean;
    hasBuiltin: boolean;
    hasCache: boolean;
  }> {
    const hasDraft = this.hasDraft(widgetId);
    const hasMetadata = canvasWidgets
      ? this.getFromCanvasMetadata(widgetId, canvasWidgets) !== null
      : false;
    const hasBuiltin = (await this.getFromBuiltin(widgetId)) !== null;
    const hasCache = this.getFromLocalStorage(widgetId) !== null;

    return {
      hasDraft,
      hasMetadata,
      hasBuiltin,
      hasCache,
    };
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let instance: WidgetCodeService | null = null;

/**
 * Get the widget code service singleton
 */
export function getWidgetCodeService(): WidgetCodeService {
  if (!instance) {
    instance = new WidgetCodeService();
  }
  return instance;
}

/**
 * Create a new widget code service instance (for testing)
 */
export function createWidgetCodeService(): WidgetCodeService {
  return new WidgetCodeService();
}

export default WidgetCodeService;
