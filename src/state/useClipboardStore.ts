/**
 * StickerNest v3 - Clipboard Store (Zustand)
 *
 * Manages clipboard state for copy/cut/paste operations on widgets and stickers.
 * Supports deep cloning with new IDs, offset pasting, and cut-with-delete operations.
 */

import { create } from 'zustand';
import { shallow } from 'zustand/shallow';
import type { WidgetInstance, StickerInstance } from '../types/domain';

// ==================
// Types
// ==================

/** Type of item in clipboard */
export type ClipboardItemType = 'widget' | 'sticker';

/** Serialized clipboard item - deep cloned from original */
export interface ClipboardItem {
  type: ClipboardItemType;
  /** Original ID (for reference, not used when pasting) */
  originalId: string;
  /** Deep cloned widget data */
  widget?: WidgetInstance;
  /** Deep cloned sticker data */
  sticker?: StickerInstance;
}

export interface ClipboardState {
  /** Items in clipboard */
  items: ClipboardItem[];
  /** Whether this is a cut operation (items should be deleted on paste) */
  isCut: boolean;
  /** IDs of items that were cut (to delete on paste) */
  cutSourceIds: string[];
  /** Canvas ID where items were copied from */
  sourceCanvasId: string | null;
  /** Timestamp of last copy/cut operation */
  copiedAt: number | null;
}

export interface ClipboardActions {
  /**
   * Copy widgets and/or stickers to clipboard
   * Deep clones the items for later paste
   */
  copyToClipboard: (
    items: { widgets?: WidgetInstance[]; stickers?: StickerInstance[] },
    canvasId: string
  ) => void;

  /**
   * Cut widgets and/or stickers to clipboard
   * Same as copy but marks for deletion on paste
   */
  cutToClipboard: (
    items: { widgets?: WidgetInstance[]; stickers?: StickerInstance[] },
    canvasId: string
  ) => void;

  /**
   * Paste items from clipboard at the specified position
   * Returns newly created items with fresh IDs, offset from original positions
   */
  pasteFromClipboard: (
    targetCanvasId: string,
    basePosition?: { x: number; y: number },
    offset?: { x: number; y: number }
  ) => {
    widgets: WidgetInstance[];
    stickers: StickerInstance[];
    cutSourceIds: string[];
    wasCut: boolean;
  } | null;

  /** Check if clipboard has content */
  hasClipboard: () => boolean;

  /** Get clipboard content count */
  getClipboardCount: () => number;

  /** Clear clipboard */
  clearClipboard: () => void;

  /** Get clipboard items (read-only) */
  getClipboardItems: () => ClipboardItem[];

  /** Check if clipboard is from cut operation */
  isCutOperation: () => boolean;
}

// ==================
// Helpers
// ==================

/**
 * Generate a unique ID for pasted items using proper UUID format
 */
function generatePastedId(prefix: string = 'wgt'): string {
  // Use crypto.randomUUID() for proper ID generation following project conventions
  const uuid = crypto.randomUUID();
  return `${prefix}_${uuid}`;
}

/**
 * Deep clone a widget with new ID and optional position offset
 * Uses proper ID generation and clears orphaned references (groupId, layerId, parentId)
 */
function cloneWidget(
  widget: WidgetInstance,
  newCanvasId: string,
  positionOffset: { x: number; y: number } = { x: 20, y: 20 },
  idMap?: Map<string, string>
): WidgetInstance {
  // Generate new ID or use pre-generated one from idMap (for parent/child remapping)
  const newId = idMap?.get(widget.id) ?? generatePastedId('wgt');

  return {
    ...widget,
    id: newId,
    canvasId: newCanvasId,
    position: {
      x: widget.position.x + positionOffset.x,
      y: widget.position.y + positionOffset.y,
    },
    // Deep clone state object
    state: widget.state ? { ...widget.state } : {},
    // Deep clone metadata if present
    metadata: widget.metadata ? { ...widget.metadata } : undefined,
    // Clear group association (pasted items are ungrouped - groupId references non-existent groups)
    groupId: undefined,
    // Clear layer association (pasted items should be added to active layer by user)
    layerId: undefined,
    // Remap parent ID if it's in the clipboard, otherwise clear (orphaned reference)
    parentId: widget.parentId && idMap?.has(widget.parentId) ? idMap.get(widget.parentId) : undefined,
    // Remap child IDs if they're in the clipboard, filter out orphaned references
    childIds: widget.childIds?.map(id => idMap?.get(id)).filter((id): id is string => !!id),
    // Deep clone mobile layout if present
    mobileLayout: widget.mobileLayout
      ? {
          ...widget.mobileLayout,
          position: {
            x: widget.mobileLayout.position.x + positionOffset.x,
            y: widget.mobileLayout.position.y + positionOffset.y,
          },
        }
      : undefined,
    // Deep clone crop if present
    crop: widget.crop ? { ...widget.crop } : undefined,
    // Deep clone content size if present
    contentSize: widget.contentSize ? { ...widget.contentSize } : undefined,
  };
}

/**
 * Deep clone a sticker with new ID and optional position offset
 */
function cloneSticker(
  sticker: StickerInstance,
  newCanvasId: string,
  positionOffset: { x: number; y: number } = { x: 20, y: 20 },
  idMap?: Map<string, string>
): StickerInstance {
  // Generate new ID or use pre-generated one from idMap
  const newId = idMap?.get(sticker.id) ?? generatePastedId('stk');

  return {
    ...sticker,
    id: newId,
    canvasId: newCanvasId,
    position: {
      x: sticker.position.x + positionOffset.x,
      y: sticker.position.y + positionOffset.y,
    },
    // Clear linked widget instance (it was for the original)
    linkedWidgetInstanceId: undefined,
    // Keep widget visible state as false for new sticker
    widgetVisible: false,
    // Clear group association (orphaned reference)
    groupId: undefined,
    // Clear layer association
    layerId: undefined,
  };
}

// ==================
// Initial State
// ==================

const initialState: ClipboardState = {
  items: [],
  isCut: false,
  cutSourceIds: [],
  sourceCanvasId: null,
  copiedAt: null,
};

// ==================
// Store
// ==================

export const useClipboardStore = create<ClipboardState & ClipboardActions>((set, get) => ({
  ...initialState,

  copyToClipboard: (items, canvasId) => {
    const clipboardItems: ClipboardItem[] = [];

    // Add widgets
    if (items.widgets) {
      items.widgets.forEach((widget) => {
        clipboardItems.push({
          type: 'widget',
          originalId: widget.id,
          // Deep clone the widget for storage
          widget: {
            ...widget,
            state: widget.state ? { ...widget.state } : {},
            metadata: widget.metadata ? { ...widget.metadata } : undefined,
            mobileLayout: widget.mobileLayout ? { ...widget.mobileLayout } : undefined,
            crop: widget.crop ? { ...widget.crop } : undefined,
            contentSize: widget.contentSize ? { ...widget.contentSize } : undefined,
          },
        });
      });
    }

    // Add stickers
    if (items.stickers) {
      items.stickers.forEach((sticker) => {
        clipboardItems.push({
          type: 'sticker',
          originalId: sticker.id,
          // Deep clone the sticker for storage
          sticker: { ...sticker },
        });
      });
    }

    set({
      items: clipboardItems,
      isCut: false,
      cutSourceIds: [],
      sourceCanvasId: canvasId,
      copiedAt: Date.now(),
    });
  },

  cutToClipboard: (items, canvasId) => {
    const clipboardItems: ClipboardItem[] = [];
    const cutSourceIds: string[] = [];

    // Add widgets
    if (items.widgets) {
      items.widgets.forEach((widget) => {
        clipboardItems.push({
          type: 'widget',
          originalId: widget.id,
          widget: {
            ...widget,
            state: widget.state ? { ...widget.state } : {},
            metadata: widget.metadata ? { ...widget.metadata } : undefined,
            mobileLayout: widget.mobileLayout ? { ...widget.mobileLayout } : undefined,
            crop: widget.crop ? { ...widget.crop } : undefined,
            contentSize: widget.contentSize ? { ...widget.contentSize } : undefined,
          },
        });
        cutSourceIds.push(widget.id);
      });
    }

    // Add stickers
    if (items.stickers) {
      items.stickers.forEach((sticker) => {
        clipboardItems.push({
          type: 'sticker',
          originalId: sticker.id,
          sticker: { ...sticker },
        });
        cutSourceIds.push(sticker.id);
      });
    }

    set({
      items: clipboardItems,
      isCut: true,
      cutSourceIds,
      sourceCanvasId: canvasId,
      copiedAt: Date.now(),
    });
  },

  pasteFromClipboard: (targetCanvasId, basePosition, offset = { x: 20, y: 20 }) => {
    const state = get();

    if (state.items.length === 0) {
      return null;
    }

    const pastedWidgets: WidgetInstance[] = [];
    const pastedStickers: StickerInstance[] = [];

    // Calculate offset - if basePosition provided, use it as anchor for first item
    let effectiveOffset = offset;
    if (basePosition && state.items.length > 0) {
      const firstItem = state.items[0];
      const firstPos = firstItem.widget?.position || firstItem.sticker?.position;
      if (firstPos) {
        effectiveOffset = {
          x: basePosition.x - firstPos.x,
          y: basePosition.y - firstPos.y,
        };
      }
    }

    // Build ID map first for proper parent/child remapping
    // This ensures all items get their new IDs generated before cloning
    // so parent/child references can be remapped correctly
    const idMap = new Map<string, string>();
    state.items.forEach((item) => {
      if (item.type === 'widget' && item.widget) {
        idMap.set(item.widget.id, generatePastedId('wgt'));
      } else if (item.type === 'sticker' && item.sticker) {
        idMap.set(item.sticker.id, generatePastedId('stk'));
      }
    });

    // Clone each item with new IDs using the pre-built ID map
    state.items.forEach((item) => {
      if (item.type === 'widget' && item.widget) {
        pastedWidgets.push(cloneWidget(item.widget, targetCanvasId, effectiveOffset, idMap));
      } else if (item.type === 'sticker' && item.sticker) {
        pastedStickers.push(cloneSticker(item.sticker, targetCanvasId, effectiveOffset, idMap));
      }
    });

    const wasCut = state.isCut;
    const cutSourceIds = [...state.cutSourceIds];

    // If this was a cut operation, clear the clipboard and source IDs
    // The actual deletion should be handled by the caller
    if (wasCut) {
      set({
        items: [],
        isCut: false,
        cutSourceIds: [],
        sourceCanvasId: null,
        copiedAt: null,
      });
    }

    return {
      widgets: pastedWidgets,
      stickers: pastedStickers,
      cutSourceIds,
      wasCut,
    };
  },

  hasClipboard: () => {
    return get().items.length > 0;
  },

  getClipboardCount: () => {
    return get().items.length;
  },

  clearClipboard: () => {
    set(initialState);
  },

  getClipboardItems: () => {
    return get().items;
  },

  isCutOperation: () => {
    return get().isCut;
  },
}));

// ==================
// Selector Hooks
// ==================

/** Check if clipboard has content */
export const useHasClipboard = () => useClipboardStore((state) => state.items.length > 0);

/** Get clipboard item count */
export const useClipboardCount = () => useClipboardStore((state) => state.items.length);

/** Check if clipboard is from cut operation */
export const useIsCutClipboard = () => useClipboardStore((state) => state.isCut);

/** Get clipboard actions - uses shallow comparison to prevent unnecessary re-renders */
export const useClipboardActions = () =>
  useClipboardStore(
    (state) => ({
      copyToClipboard: state.copyToClipboard,
      cutToClipboard: state.cutToClipboard,
      pasteFromClipboard: state.pasteFromClipboard,
      hasClipboard: state.hasClipboard,
      clearClipboard: state.clearClipboard,
    }),
    shallow
  );

export default useClipboardStore;
