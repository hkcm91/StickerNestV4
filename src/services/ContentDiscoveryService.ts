/**
 * Content Discovery Service
 *
 * Discovers which widgets can handle specific content types.
 * Enables dynamic widget suggestions based on content in the vault.
 */

import type { WidgetManifest, WidgetContentTypeDeclaration } from '../types/manifest';

// ============================================
// Types
// ============================================

export interface ContentCapableWidget {
  widgetId: string;
  widgetName: string;
  contentType: string;
  capabilities: ('view' | 'edit' | 'create')[];
  displayName?: string;
  schemaId?: string;
}

export interface ContentTypeWidgetMap {
  [contentType: string]: ContentCapableWidget[];
}

export interface WidgetSuggestion {
  widgetId: string;
  widgetName: string;
  reason: string;
  capabilities: ('view' | 'edit' | 'create')[];
  priority: number; // Higher = better match
}

// ============================================
// Service Class
// ============================================

export class ContentDiscoveryService {
  private registeredWidgets: Map<string, WidgetManifest> = new Map();
  private contentTypeIndex: ContentTypeWidgetMap = {};

  // ============================================
  // Widget Registration
  // ============================================

  /**
   * Register a widget manifest for content discovery
   */
  registerWidget(manifest: WidgetManifest): void {
    this.registeredWidgets.set(manifest.id, manifest);
    this.indexWidgetContentTypes(manifest);
  }

  /**
   * Register multiple widgets
   */
  registerWidgets(manifests: WidgetManifest[]): void {
    for (const manifest of manifests) {
      this.registerWidget(manifest);
    }
  }

  /**
   * Unregister a widget
   */
  unregisterWidget(widgetId: string): void {
    const manifest = this.registeredWidgets.get(widgetId);
    if (manifest) {
      this.removeWidgetFromIndex(manifest);
      this.registeredWidgets.delete(widgetId);
    }
  }

  /**
   * Clear all registered widgets
   */
  clear(): void {
    this.registeredWidgets.clear();
    this.contentTypeIndex = {};
  }

  // ============================================
  // Content Type Discovery
  // ============================================

  /**
   * Find all widgets that can handle a specific content type
   */
  findWidgetsForContentType(contentType: string): ContentCapableWidget[] {
    return this.contentTypeIndex[contentType] || [];
  }

  /**
   * Find widgets that can view a content type
   */
  findViewersForContentType(contentType: string): ContentCapableWidget[] {
    return this.findWidgetsForContentType(contentType)
      .filter(w => w.capabilities.includes('view'));
  }

  /**
   * Find widgets that can edit a content type
   */
  findEditorsForContentType(contentType: string): ContentCapableWidget[] {
    return this.findWidgetsForContentType(contentType)
      .filter(w => w.capabilities.includes('edit'));
  }

  /**
   * Find widgets that can create a content type
   */
  findCreatorsForContentType(contentType: string): ContentCapableWidget[] {
    return this.findWidgetsForContentType(contentType)
      .filter(w => w.capabilities.includes('create'));
  }

  /**
   * Get all content types that have at least one widget handler
   */
  getSupportedContentTypes(): string[] {
    return Object.keys(this.contentTypeIndex);
  }

  /**
   * Check if a content type has any widget support
   */
  hasWidgetSupport(contentType: string): boolean {
    return (this.contentTypeIndex[contentType]?.length || 0) > 0;
  }

  // ============================================
  // Widget Suggestions
  // ============================================

  /**
   * Get widget suggestions for a content item
   */
  suggestWidgetsForContent(
    contentType: string,
    tags?: string[],
    preferredCapability?: 'view' | 'edit' | 'create'
  ): WidgetSuggestion[] {
    const widgets = this.findWidgetsForContentType(contentType);
    const suggestions: WidgetSuggestion[] = [];

    for (const widget of widgets) {
      let priority = 10; // Base priority
      let reason = `Can handle ${contentType} content`;

      // Boost priority based on capability match
      if (preferredCapability && widget.capabilities.includes(preferredCapability)) {
        priority += 20;
        reason = `Best ${preferredCapability}er for ${contentType}`;
      }

      // Boost if widget has full capabilities
      if (widget.capabilities.length === 3) {
        priority += 5;
      }

      // Match against widget tags if available
      const manifest = this.registeredWidgets.get(widget.widgetId);
      if (manifest?.tags && tags) {
        const matchingTags = manifest.tags.filter(t => tags.includes(t));
        if (matchingTags.length > 0) {
          priority += matchingTags.length * 5;
          reason = `Matches tags: ${matchingTags.join(', ')}`;
        }
      }

      suggestions.push({
        widgetId: widget.widgetId,
        widgetName: widget.widgetName,
        reason,
        capabilities: widget.capabilities,
        priority,
      });
    }

    // Sort by priority (highest first)
    return suggestions.sort((a, b) => b.priority - a.priority);
  }

  /**
   * Get the best widget for viewing a content type
   */
  getBestViewer(contentType: string): WidgetSuggestion | null {
    const suggestions = this.suggestWidgetsForContent(contentType, undefined, 'view');
    return suggestions.length > 0 ? suggestions[0] : null;
  }

  /**
   * Get the best widget for editing a content type
   */
  getBestEditor(contentType: string): WidgetSuggestion | null {
    const suggestions = this.suggestWidgetsForContent(contentType, undefined, 'edit');
    return suggestions.length > 0 ? suggestions[0] : null;
  }

  // ============================================
  // Widget Capabilities Query
  // ============================================

  /**
   * Get all content types a specific widget can handle
   */
  getWidgetContentTypes(widgetId: string): WidgetContentTypeDeclaration[] {
    const manifest = this.registeredWidgets.get(widgetId);
    return manifest?.contentTypes || [];
  }

  /**
   * Check if a widget can handle a specific content type
   */
  canWidgetHandle(
    widgetId: string,
    contentType: string,
    capability?: 'view' | 'edit' | 'create'
  ): boolean {
    const contentTypes = this.getWidgetContentTypes(widgetId);
    const declaration = contentTypes.find(ct => ct.type === contentType);

    if (!declaration) return false;
    if (!capability) return true;

    return declaration.capabilities.includes(capability);
  }

  // ============================================
  // Indexing
  // ============================================

  private indexWidgetContentTypes(manifest: WidgetManifest): void {
    if (!manifest.contentTypes) return;

    for (const contentType of manifest.contentTypes) {
      if (!this.contentTypeIndex[contentType.type]) {
        this.contentTypeIndex[contentType.type] = [];
      }

      this.contentTypeIndex[contentType.type].push({
        widgetId: manifest.id,
        widgetName: manifest.name,
        contentType: contentType.type,
        capabilities: contentType.capabilities,
        displayName: contentType.displayName,
        schemaId: contentType.schemaId,
      });
    }
  }

  private removeWidgetFromIndex(manifest: WidgetManifest): void {
    if (!manifest.contentTypes) return;

    for (const contentType of manifest.contentTypes) {
      const widgets = this.contentTypeIndex[contentType.type];
      if (widgets) {
        this.contentTypeIndex[contentType.type] = widgets.filter(
          w => w.widgetId !== manifest.id
        );
      }
    }
  }

  // ============================================
  // Statistics
  // ============================================

  getStats(): {
    totalWidgets: number;
    contentTypesSupported: number;
    widgetsByContentType: Record<string, number>;
  } {
    const widgetsByContentType: Record<string, number> = {};

    for (const [contentType, widgets] of Object.entries(this.contentTypeIndex)) {
      widgetsByContentType[contentType] = widgets.length;
    }

    return {
      totalWidgets: this.registeredWidgets.size,
      contentTypesSupported: Object.keys(this.contentTypeIndex).length,
      widgetsByContentType,
    };
  }
}

// ============================================
// Singleton Instance
// ============================================

let instance: ContentDiscoveryService | null = null;

export function getContentDiscoveryService(): ContentDiscoveryService {
  if (!instance) {
    instance = new ContentDiscoveryService();
  }
  return instance;
}

export function resetContentDiscoveryService(): void {
  if (instance) {
    instance.clear();
  }
  instance = null;
}

// ============================================
// Helper: Auto-register from WidgetLibrary
// ============================================

/**
 * Register widgets from a widget library map
 */
export function registerWidgetsFromLibrary(
  library: Map<string, WidgetManifest> | Record<string, WidgetManifest>
): void {
  const service = getContentDiscoveryService();

  if (library instanceof Map) {
    for (const manifest of library.values()) {
      service.registerWidget(manifest);
    }
  } else {
    for (const manifest of Object.values(library)) {
      service.registerWidget(manifest);
    }
  }
}
