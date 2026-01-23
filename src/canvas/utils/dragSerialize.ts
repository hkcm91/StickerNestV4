/**
 * StickerNest v2 - Drag Serialization Utilities
 *
 * Provides consistent data transfer format for dragging canvas entities
 * to external targets like storybook widgets.
 */

import type { WidgetInstance } from '../../types/domain';

/**
 * MIME types used for drag-and-drop data transfer.
 * These match what StorybookWidget expects to receive.
 */
export const DRAG_MIME_TYPES = {
  // Widget identifiers
  WIDGET_ID: 'text/widget-id',
  WIDGET_DEF_ID: 'text/widget-def-id',
  WIDGET_NAME: 'text/widget-name',
  WIDGET_SOURCE: 'text/widget-source',

  // Sticker identifiers
  STICKER_ID: 'text/sticker-library-id',
  STICKER_NAME: 'text/sticker-name',
  STICKER_MEDIA_TYPE: 'text/sticker-media-type',
  STICKER_MEDIA_SRC: 'text/sticker-media-src',
  STICKER_WIDTH: 'text/sticker-width',
  STICKER_HEIGHT: 'text/sticker-height',

  // Template identifiers
  TEMPLATE_ID: 'text/template-id',

  // Generic JSON payload
  JSON: 'application/json',

  // Plain text fallback
  TEXT: 'text/plain',
} as const;

/**
 * Entity data structure for drag transfer.
 * This format is understood by StorybookWidget's drop handler.
 */
export interface DragEntityData {
  type: 'widget' | 'sticker' | 'image' | 'text';
  id: string;
  name: string;
  source: 'canvas' | 'library';

  // Widget-specific
  widgetDefId?: string;

  // Sticker-specific
  stickerId?: string;
  mediaSrc?: string;
  mediaType?: string;

  // Dimensions
  width: number;
  height: number;

  // Position (original position on canvas)
  position: { x: number; y: number };

  // Transform
  rotation?: number;
  scale?: number;
  opacity?: number;
}

/**
 * Serialize a WidgetInstance for drag transfer.
 * Sets all necessary dataTransfer values for external drop targets.
 */
export function serializeWidgetForDrag(
  dataTransfer: DataTransfer,
  widget: WidgetInstance
): void {
  // Set effect
  dataTransfer.effectAllowed = 'copyMove';

  // Set individual MIME type values (for compatibility with existing drop handlers)
  dataTransfer.setData(DRAG_MIME_TYPES.WIDGET_ID, widget.id);
  dataTransfer.setData(DRAG_MIME_TYPES.WIDGET_DEF_ID, widget.widgetDefId);
  dataTransfer.setData(DRAG_MIME_TYPES.WIDGET_NAME, widget.name || widget.widgetDefId.split('.').pop() || 'Widget');
  dataTransfer.setData(DRAG_MIME_TYPES.WIDGET_SOURCE, 'canvas');
  dataTransfer.setData(DRAG_MIME_TYPES.STICKER_WIDTH, String(widget.width));
  dataTransfer.setData(DRAG_MIME_TYPES.STICKER_HEIGHT, String(widget.height));

  // Set full JSON payload for rich data transfer
  const entityData: DragEntityData = {
    type: 'widget',
    id: widget.id,
    name: widget.name || widget.widgetDefId.split('.').pop() || 'Widget',
    source: 'canvas',
    widgetDefId: widget.widgetDefId,
    width: widget.width,
    height: widget.height,
    position: { x: widget.position.x, y: widget.position.y },
    rotation: widget.rotation,
    opacity: widget.opacity,
  };

  dataTransfer.setData(DRAG_MIME_TYPES.JSON, JSON.stringify(entityData));
  dataTransfer.setData(DRAG_MIME_TYPES.TEXT, `Widget: ${entityData.name}`);
}

/**
 * Serialize multiple widgets for batch drag transfer.
 */
export function serializeWidgetsForDrag(
  dataTransfer: DataTransfer,
  widgets: WidgetInstance[]
): void {
  if (widgets.length === 0) return;

  // For single widget, use standard format
  if (widgets.length === 1) {
    serializeWidgetForDrag(dataTransfer, widgets[0]);
    return;
  }

  // For multiple widgets, set batch data
  dataTransfer.effectAllowed = 'copyMove';

  const entities: DragEntityData[] = widgets.map(widget => ({
    type: 'widget' as const,
    id: widget.id,
    name: widget.name || widget.widgetDefId.split('.').pop() || 'Widget',
    source: 'canvas' as const,
    widgetDefId: widget.widgetDefId,
    width: widget.width,
    height: widget.height,
    position: { x: widget.position.x, y: widget.position.y },
    rotation: widget.rotation,
    opacity: widget.opacity,
  }));

  // Set first widget as primary (for single-item drop handlers)
  dataTransfer.setData(DRAG_MIME_TYPES.WIDGET_ID, widgets[0].id);
  dataTransfer.setData(DRAG_MIME_TYPES.WIDGET_DEF_ID, widgets[0].widgetDefId);
  dataTransfer.setData(DRAG_MIME_TYPES.WIDGET_NAME, entities[0].name);
  dataTransfer.setData(DRAG_MIME_TYPES.WIDGET_SOURCE, 'canvas');

  // Set batch JSON payload
  dataTransfer.setData(DRAG_MIME_TYPES.JSON, JSON.stringify(entities));
  dataTransfer.setData(DRAG_MIME_TYPES.TEXT, `${widgets.length} widgets`);
}

/**
 * Check if a drag event contains widget data from canvas.
 */
export function isDragFromCanvas(dataTransfer: DataTransfer): boolean {
  return dataTransfer.types.includes(DRAG_MIME_TYPES.WIDGET_SOURCE) &&
         dataTransfer.getData(DRAG_MIME_TYPES.WIDGET_SOURCE) === 'canvas';
}

/**
 * Extract entity data from a drag event.
 */
export function extractDragEntityData(dataTransfer: DataTransfer): DragEntityData | DragEntityData[] | null {
  const jsonData = dataTransfer.getData(DRAG_MIME_TYPES.JSON);
  if (!jsonData) return null;

  try {
    const parsed = JSON.parse(jsonData);
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Create a drag image element for visual feedback.
 */
export function createDragImage(
  widget: WidgetInstance,
  scale: number = 0.5
): HTMLElement {
  const dragImage = document.createElement('div');
  dragImage.style.cssText = `
    width: ${widget.width * scale}px;
    height: ${widget.height * scale}px;
    background: rgba(139, 92, 246, 0.3);
    border: 2px solid rgba(139, 92, 246, 0.8);
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: white;
    font-size: 12px;
    font-family: system-ui, sans-serif;
    pointer-events: none;
    position: fixed;
    top: -1000px;
    left: -1000px;
  `;
  dragImage.textContent = widget.name || 'Widget';
  document.body.appendChild(dragImage);

  // Clean up after drag ends
  setTimeout(() => {
    dragImage.remove();
  }, 0);

  return dragImage;
}

/**
 * Create a batch drag image for multiple widgets.
 */
export function createBatchDragImage(
  count: number,
  scale: number = 0.5
): HTMLElement {
  const dragImage = document.createElement('div');
  dragImage.style.cssText = `
    width: ${120 * scale}px;
    height: ${80 * scale}px;
    background: rgba(139, 92, 246, 0.4);
    border: 2px solid rgba(139, 92, 246, 0.9);
    border-radius: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    color: white;
    font-size: 14px;
    font-weight: 600;
    font-family: system-ui, sans-serif;
    pointer-events: none;
    position: fixed;
    top: -1000px;
    left: -1000px;
    box-shadow: 4px 4px 0 rgba(139, 92, 246, 0.3),
                8px 8px 0 rgba(139, 92, 246, 0.2);
  `;
  dragImage.textContent = `${count} items`;
  document.body.appendChild(dragImage);

  setTimeout(() => {
    dragImage.remove();
  }, 0);

  return dragImage;
}

// =============================================================================
// Clipboard API Support
// =============================================================================

/**
 * Custom MIME type for StickerNest clipboard data.
 * Uses a custom type to avoid conflicts with system clipboard.
 */
export const CLIPBOARD_MIME_TYPE = 'application/x-stickernest-entity';

/**
 * Copy a widget to the clipboard.
 * Uses the Clipboard API with a custom MIME type and fallback to plain text.
 */
export async function copyWidgetToClipboard(widget: WidgetInstance): Promise<boolean> {
  const entityData: DragEntityData = {
    type: 'widget',
    id: widget.id,
    name: widget.name || widget.widgetDefId.split('.').pop() || 'Widget',
    source: 'canvas',
    widgetDefId: widget.widgetDefId,
    width: widget.width,
    height: widget.height,
    position: { x: widget.position.x, y: widget.position.y },
    rotation: widget.rotation,
    opacity: widget.opacity,
  };

  return copyEntitiesToClipboard([entityData]);
}

/**
 * Copy multiple widgets to the clipboard.
 */
export async function copyWidgetsToClipboard(widgets: WidgetInstance[]): Promise<boolean> {
  if (widgets.length === 0) return false;

  const entities: DragEntityData[] = widgets.map(widget => ({
    type: 'widget' as const,
    id: widget.id,
    name: widget.name || widget.widgetDefId.split('.').pop() || 'Widget',
    source: 'canvas' as const,
    widgetDefId: widget.widgetDefId,
    width: widget.width,
    height: widget.height,
    position: { x: widget.position.x, y: widget.position.y },
    rotation: widget.rotation,
    opacity: widget.opacity,
  }));

  return copyEntitiesToClipboard(entities);
}

/**
 * Internal function to copy entity data to clipboard.
 * Includes both JSON and human-readable text representations.
 */
async function copyEntitiesToClipboard(entities: DragEntityData[]): Promise<boolean> {
  try {
    const jsonData = JSON.stringify({
      version: 1,
      type: 'stickernest-entities',
      entities,
      timestamp: Date.now(),
    });

    // Create human-readable text representation
    const textData = entities.length === 1
      ? `StickerNest Widget: ${entities[0].name}`
      : `StickerNest Widgets (${entities.length}): ${entities.map(e => e.name).join(', ')}`;

    // Try using ClipboardItem API (modern browsers)
    if (navigator.clipboard && typeof ClipboardItem !== 'undefined') {
      try {
        const clipboardItem = new ClipboardItem({
          'text/plain': new Blob([textData], { type: 'text/plain' }),
          // Note: Custom MIME types may not be supported in all browsers
        });
        await navigator.clipboard.write([clipboardItem]);

        // Also store in localStorage as fallback for cross-widget communication
        localStorage.setItem('stickernest-clipboard', jsonData);
        return true;
      } catch (clipboardItemError) {
        // Fallback to writeText
        await navigator.clipboard.writeText(jsonData);
        localStorage.setItem('stickernest-clipboard', jsonData);
        return true;
      }
    }

    // Fallback: Use writeText with JSON
    await navigator.clipboard.writeText(jsonData);
    localStorage.setItem('stickernest-clipboard', jsonData);
    return true;
  } catch (error) {
    console.error('[dragSerialize] Failed to copy to clipboard:', error);
    return false;
  }
}

/**
 * Read entity data from clipboard.
 * Checks both system clipboard and localStorage fallback.
 */
export async function readEntitiesFromClipboard(): Promise<DragEntityData[] | null> {
  try {
    // First try reading from system clipboard
    if (navigator.clipboard && navigator.clipboard.readText) {
      try {
        const text = await navigator.clipboard.readText();
        const parsed = parseClipboardData(text);
        if (parsed) return parsed;
      } catch {
        // Clipboard read may be denied, continue to fallback
      }
    }

    // Fallback: Read from localStorage
    const storedData = localStorage.getItem('stickernest-clipboard');
    if (storedData) {
      const parsed = parseClipboardData(storedData);
      if (parsed) return parsed;
    }

    return null;
  } catch (error) {
    console.error('[dragSerialize] Failed to read from clipboard:', error);
    return null;
  }
}

/**
 * Parse clipboard data string into entity array.
 */
function parseClipboardData(text: string): DragEntityData[] | null {
  if (!text) return null;

  try {
    const data = JSON.parse(text);

    // Check for StickerNest clipboard format
    if (data.type === 'stickernest-entities' && Array.isArray(data.entities)) {
      return data.entities;
    }

    // Check for direct entity array (legacy format)
    if (Array.isArray(data) && data.length > 0 && data[0].type) {
      return data;
    }

    // Check for single entity (legacy format)
    if (data.type && data.id) {
      return [data];
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Check if clipboard contains StickerNest entity data.
 */
export async function hasEntitiesInClipboard(): Promise<boolean> {
  const entities = await readEntitiesFromClipboard();
  return entities !== null && entities.length > 0;
}

/**
 * Clear StickerNest data from clipboard storage.
 */
export function clearClipboardStorage(): void {
  localStorage.removeItem('stickernest-clipboard');
}
