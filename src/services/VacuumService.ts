/**
 * VacuumService - Canvas Entity Collection Handler
 *
 * This service manages the vacuum mode for collecting entities from the canvas
 * into a Bucket widget. It listens for vacuum mode events and handles the
 * interaction between canvas clicks and entity collection.
 */

import { eventBus } from '../runtime/EventBus';
import { useCanvasStore } from '../state/canvasStore/store';
import type { WidgetInstance } from '../types/domain';

// Vacuum cursor SVG data URL
const VACUUM_CURSOR = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="%238b5cf6" fill-opacity="0.3" stroke="%238b5cf6" stroke-width="2"/><path d="M16 8 L16 24 M8 16 L24 16" stroke="%238b5cf6" stroke-width="2" stroke-linecap="round"/><circle cx="16" cy="16" r="4" fill="%238b5cf6"/></svg>`;

// Vacuum active cursor (animated effect via different cursor)
const VACUUM_CURSOR_ACTIVE = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="%237c3aed" fill-opacity="0.4" stroke="%238b5cf6" stroke-width="3"/><path d="M12 12 L16 16 L12 20 M20 12 L16 16 L20 20" stroke="white" stroke-width="2" stroke-linecap="round"/><circle cx="16" cy="16" r="3" fill="white"/></svg>`;

export interface VacuumState {
  active: boolean;
  sourceWidgetId: string | null;
  collectedCount: number;
}

export interface CollectedEntity {
  id: string;
  type: string;
  name: string;
  thumbnail: string | null;
  position: { x: number; y: number };
  size: { width: number; height: number };
  data: Partial<WidgetInstance>;
}

class VacuumServiceClass {
  private state: VacuumState = {
    active: false,
    sourceWidgetId: null,
    collectedCount: 0,
  };

  private listeners: Set<(state: VacuumState) => void> = new Set();
  private canvasElement: HTMLElement | null = null;
  private originalCursor: string = '';

  constructor() {
    this.setupEventListeners();
  }

  /**
   * Set up event bus listeners for vacuum mode
   */
  private setupEventListeners(): void {
    // Listen for vacuum mode changes from BucketWidget
    eventBus.onSimple('vacuum:mode', (data: unknown) => {
      const { active, sourceWidgetId } = data as { active: boolean; sourceWidgetId?: string };
      if (active) {
        this.activate(sourceWidgetId || null);
      } else {
        this.deactivate();
      }
    });

    // Listen for output events from widgets (pipeline style)
    eventBus.onSimple('widget:output', (data: unknown) => {
      const { portName, value, sourceWidgetId } = data as {
        portName: string;
        value: unknown;
        sourceWidgetId: string;
      };

      if (portName === 'vacuum-mode-changed' && typeof value === 'boolean') {
        if (value) {
          this.activate(sourceWidgetId);
        } else {
          this.deactivate();
        }
      }
    });

    // Listen for entity selection events - collect when vacuum is active
    eventBus.onSimple('entity:selected', (data: unknown) => {
      if (!this.state.active) return;

      const entityData = data as { id?: string; widgetId?: string; type?: string; name?: string };
      const widgetId = entityData.widgetId || entityData.id;

      if (widgetId) {
        console.log('[VacuumService] Entity selected while vacuum active:', widgetId);
        this.collectWidgetById(widgetId);
      }
    });

    // Also listen for widget:selected (alternative event name)
    eventBus.onSimple('widget:selected', (data: unknown) => {
      if (!this.state.active) return;

      const entityData = data as { id?: string; widgetId?: string };
      const widgetId = entityData.widgetId || entityData.id;

      if (widgetId) {
        console.log('[VacuumService] Widget selected while vacuum active:', widgetId);
        this.collectWidgetById(widgetId);
      }
    });
  }

  /**
   * Activate vacuum mode
   */
  activate(sourceWidgetId: string | null = null): void {
    this.state = {
      ...this.state,
      active: true,
      sourceWidgetId,
    };

    this.applyCursor();
    this.notifyListeners();

    console.log('[VacuumService] Activated', { sourceWidgetId });
  }

  /**
   * Deactivate vacuum mode
   */
  deactivate(): void {
    this.state = {
      ...this.state,
      active: false,
      sourceWidgetId: null,
    };

    this.restoreCursor();
    this.notifyListeners();

    console.log('[VacuumService] Deactivated');
  }

  /**
   * Toggle vacuum mode
   */
  toggle(sourceWidgetId: string | null = null): void {
    if (this.state.active) {
      this.deactivate();
    } else {
      this.activate(sourceWidgetId);
    }
  }

  /**
   * Check if vacuum mode is active
   */
  isActive(): boolean {
    return this.state.active;
  }

  /**
   * Get current state
   */
  getState(): VacuumState {
    return { ...this.state };
  }

  /**
   * Set the canvas element for cursor management
   */
  setCanvasElement(element: HTMLElement | null): void {
    if (this.canvasElement && this.state.active) {
      this.restoreCursor();
    }
    this.canvasElement = element;
    if (this.state.active) {
      this.applyCursor();
    }
  }

  /**
   * Apply vacuum cursor to canvas
   */
  private applyCursor(): void {
    if (!this.canvasElement) return;

    this.originalCursor = this.canvasElement.style.cursor;
    this.canvasElement.style.cursor = `url("${VACUUM_CURSOR}") 16 16, crosshair`;

    // Add class for additional styling
    this.canvasElement.classList.add('vacuum-mode-active');
  }

  /**
   * Restore original cursor
   */
  private restoreCursor(): void {
    if (!this.canvasElement) return;

    this.canvasElement.style.cursor = this.originalCursor;
    this.canvasElement.classList.remove('vacuum-mode-active');
  }

  /**
   * Attempt to collect an entity/widget at the given position
   * Returns the collected entity data if successful, null otherwise
   */
  collectAtPosition(x: number, y: number): CollectedEntity | null {
    if (!this.state.active) return null;

    const store = useCanvasStore.getState();
    const widgets = store.widgets;

    if (!widgets) return null;

    // Find widget at position (reverse order to get topmost first)
    const widgetArray = Array.from(widgets.values()).reverse();

    for (const widget of widgetArray) {
      // Skip the bucket widget itself
      if (widget.id === this.state.sourceWidgetId) continue;
      if (widget.widgetDefId === 'stickernest.bucket') continue;

      // Check if point is within widget bounds
      const withinX = x >= widget.position.x && x <= widget.position.x + widget.width;
      const withinY = y >= widget.position.y && y <= widget.position.y + widget.height;

      if (withinX && withinY) {
        return this.collectWidget(widget);
      }
    }

    return null;
  }

  /**
   * Collect a specific widget by ID
   */
  collectWidgetById(widgetId: string): CollectedEntity | null {
    if (!this.state.active) return null;

    const store = useCanvasStore.getState();
    const widget = store.widgets?.get(widgetId);

    if (!widget) return null;

    // Don't collect bucket widgets
    if (widget.widgetDefId === 'stickernest.bucket') return null;

    return this.collectWidget(widget);
  }

  /**
   * Internal: Collect a widget
   */
  private collectWidget(widget: WidgetInstance): CollectedEntity {
    const store = useCanvasStore.getState();

    // Create collected entity data
    const collected: CollectedEntity = {
      id: widget.id,
      type: this.getWidgetType(widget),
      name: widget.name || widget.widgetDefId || 'Unknown',
      thumbnail: this.generateThumbnail(widget),
      position: { ...widget.position },
      size: { width: widget.width, height: widget.height },
      data: {
        ...widget,
      },
    };

    // Remove widget from canvas
    store.removeWidget(widget.id);

    // Update collected count
    this.state.collectedCount++;
    this.notifyListeners();

    // Emit collection event for the bucket widget to receive
    eventBus.emitSimple('vacuum:collected', {
      data: collected,
      sourceWidgetId: this.state.sourceWidgetId || 'vacuum-service',
      timestamp: Date.now(),
    });

    // Also send to bucket widget via input (if we have the source widget ID)
    if (this.state.sourceWidgetId) {
      eventBus.emitSimple('widget:input', {
        targetWidgetId: this.state.sourceWidgetId,
        portName: 'entity-collected',
        value: collected,
      });
    }

    console.log('[VacuumService] Collected widget:', collected.name);

    return collected;
  }

  /**
   * Release an entity back to the canvas
   */
  releaseEntity(entity: CollectedEntity): void {
    const store = useCanvasStore.getState();

    // Restore widget to canvas
    if (entity.data && typeof entity.data === 'object') {
      const widgetData = entity.data as WidgetInstance;

      // Generate new position if original position is occupied
      const offset = this.findFreePosition(entity.position);

      const restoredWidget: WidgetInstance = {
        ...widgetData,
        id: entity.id,
        position: offset,
      };

      store.addWidget(restoredWidget);

      console.log('[VacuumService] Released widget:', entity.name);

      eventBus.emitSimple('vacuum:released', {
        data: entity,
        sourceWidgetId: this.state.sourceWidgetId || 'vacuum-service',
        timestamp: Date.now(),
      });
    }
  }

  /**
   * Find a free position near the target position
   */
  private findFreePosition(target: { x: number; y: number }): { x: number; y: number } {
    // For now, just add a small offset to avoid exact overlap
    return {
      x: target.x + 20,
      y: target.y + 20,
    };
  }

  /**
   * Get a user-friendly type for the widget
   */
  private getWidgetType(widget: WidgetInstance): string {
    const defId = widget.widgetDefId || '';

    if (defId.includes('image') || defId.includes('sticker')) return 'image';
    if (defId.includes('text')) return 'text';
    if (defId.includes('shape') || defId.includes('vector')) return 'vector';
    if (defId.includes('button')) return 'button';
    if (defId.includes('3d') || defId.includes('object')) return 'object3d';

    return 'widget';
  }

  /**
   * Generate a thumbnail for the widget (placeholder for now)
   */
  private generateThumbnail(_widget: WidgetInstance): string | null {
    // In a full implementation, this would capture a thumbnail of the widget
    // For now, return null and let the bucket widget use type icons
    return null;
  }

  /**
   * Subscribe to state changes
   */
  subscribe(callback: (state: VacuumState) => void): () => void {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  /**
   * Notify all listeners of state change
   */
  private notifyListeners(): void {
    const stateCopy = { ...this.state };
    this.listeners.forEach((callback) => callback(stateCopy));
  }
}

// Export singleton instance
export const VacuumService = new VacuumServiceClass();

// React hook for using vacuum service
export function useVacuumService() {
  return VacuumService;
}
