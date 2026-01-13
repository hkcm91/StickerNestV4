/**
 * StickerNest v3 - Clipboard Commands
 * Commands for paste and cut operations with undo/redo support.
 */

import type { Command } from '../Command';
import { generateCommandId } from '../Command';
import type { WidgetInstance, StickerInstance } from '../../../types/domain';

// ==================
// Types
// ==================

export interface PasteCommandData {
  /** Pasted widgets (with new IDs) */
  widgets: WidgetInstance[];
  /** Pasted stickers (with new IDs) */
  stickers: StickerInstance[];
  /** Whether this was from a cut operation */
  wasCut: boolean;
  /** Original IDs of cut items (to delete on execute, restore on undo) */
  cutSourceIds: string[];
  /** Original cut widgets (for undo restoration) */
  cutWidgets?: WidgetInstance[];
  /** Original cut stickers (for undo restoration) */
  cutStickers?: StickerInstance[];
}

// ==================
// Paste Command
// ==================

/**
 * Create a command for pasting widgets and stickers
 * Handles both copy-paste and cut-paste scenarios
 */
export function createPasteCommand(
  data: PasteCommandData,
  addWidgetFn: (widget: WidgetInstance) => void,
  removeWidgetFn: (id: string) => void,
  addStickerFn: (sticker: StickerInstance) => void,
  removeStickerFn: (id: string) => void
): Command {
  const totalItems = data.widgets.length + data.stickers.length;
  const id = generateCommandId('add', 'paste');
  const timestamp = Date.now();

  // Deep clone the pasted items for the command
  const pastedWidgets = data.widgets.map((w) => ({
    ...w,
    state: w.state ? { ...w.state } : {},
    metadata: w.metadata ? { ...w.metadata } : undefined,
  }));

  const pastedStickers = data.stickers.map((s) => ({ ...s }));

  // Deep clone cut source data for undo restoration
  const cutWidgetsSnapshot = data.cutWidgets?.map((w) => ({
    ...w,
    state: w.state ? { ...w.state } : {},
    metadata: w.metadata ? { ...w.metadata } : undefined,
  }));

  const cutStickersSnapshot = data.cutStickers?.map((s) => ({ ...s }));

  return {
    id,
    name: data.wasCut ? `Cut-Paste ${totalItems} Item${totalItems > 1 ? 's' : ''}` : `Paste ${totalItems} Item${totalItems > 1 ? 's' : ''}`,
    timestamp,

    execute() {
      // Add pasted widgets
      pastedWidgets.forEach((widget) => addWidgetFn(widget));

      // Add pasted stickers
      pastedStickers.forEach((sticker) => addStickerFn(sticker));

      // If this was a cut operation, remove the original items
      if (data.wasCut && data.cutSourceIds.length > 0) {
        data.cutSourceIds.forEach((sourceId) => {
          // Try to remove as widget first, then as sticker
          removeWidgetFn(sourceId);
          removeStickerFn(sourceId);
        });
      }
    },

    undo() {
      // Remove the pasted widgets
      pastedWidgets.forEach((widget) => removeWidgetFn(widget.id));

      // Remove the pasted stickers
      pastedStickers.forEach((sticker) => removeStickerFn(sticker.id));

      // If this was a cut operation, restore the original items
      if (data.wasCut) {
        if (cutWidgetsSnapshot) {
          cutWidgetsSnapshot.forEach((widget) => addWidgetFn(widget));
        }
        if (cutStickersSnapshot) {
          cutStickersSnapshot.forEach((sticker) => addStickerFn(sticker));
        }
      }
    },

    merge: undefined,
  };
}

/**
 * Create a command for pasting only widgets (simpler variant)
 */
export function createPasteWidgetsCommand(
  widgets: WidgetInstance[],
  addWidgetFn: (widget: WidgetInstance) => void,
  removeWidgetFn: (id: string) => void
): Command {
  const id = generateCommandId('add', 'paste');
  const timestamp = Date.now();

  // Deep clone widgets
  const widgetSnapshots = widgets.map((w) => ({
    ...w,
    state: w.state ? { ...w.state } : {},
    metadata: w.metadata ? { ...w.metadata } : undefined,
  }));

  return {
    id,
    name: `Paste ${widgets.length} Widget${widgets.length > 1 ? 's' : ''}`,
    timestamp,

    execute() {
      widgetSnapshots.forEach((widget) => addWidgetFn(widget));
    },

    undo() {
      widgetSnapshots.forEach((widget) => removeWidgetFn(widget.id));
    },

    merge: undefined,
  };
}

/**
 * Create a command for cut operation (delete items, store for potential paste)
 * Note: The actual clipboard storage is handled by useClipboardStore
 * This command only handles the deletion aspect for undo
 */
export function createCutCommand(
  widgets: WidgetInstance[],
  stickers: StickerInstance[],
  addWidgetFn: (widget: WidgetInstance) => void,
  removeWidgetFn: (id: string) => void,
  addStickerFn: (sticker: StickerInstance) => void,
  removeStickerFn: (id: string) => void
): Command {
  const totalItems = widgets.length + stickers.length;
  const id = generateCommandId('delete', 'cut');
  const timestamp = Date.now();

  // Deep clone for restoration
  const widgetSnapshots = widgets.map((w) => ({
    ...w,
    state: w.state ? { ...w.state } : {},
    metadata: w.metadata ? { ...w.metadata } : undefined,
  }));

  const stickerSnapshots = stickers.map((s) => ({ ...s }));

  return {
    id,
    name: `Cut ${totalItems} Item${totalItems > 1 ? 's' : ''}`,
    timestamp,

    execute() {
      // Remove widgets
      widgetSnapshots.forEach((widget) => removeWidgetFn(widget.id));

      // Remove stickers
      stickerSnapshots.forEach((sticker) => removeStickerFn(sticker.id));
    },

    undo() {
      // Restore widgets
      widgetSnapshots.forEach((widget) => addWidgetFn(widget));

      // Restore stickers
      stickerSnapshots.forEach((sticker) => addStickerFn(sticker));
    },

    merge: undefined,
  };
}

export default {
  createPasteCommand,
  createPasteWidgetsCommand,
  createCutCommand,
};
