/**
 * StickerNest v3 - Z-Index Commands
 * Commands for z-index/layer ordering operations with undo/redo support.
 */

import type { Command } from '../Command';
import { generateCommandId } from '../Command';

// ==================
// Types
// ==================

export interface ZIndexChange {
  id: string;
  fromZIndex: number;
  toZIndex: number;
}

// ==================
// Bring to Front Command
// ==================

/**
 * Create a command for bringing a widget to the front
 */
export function createBringToFrontCommand(
  widgetId: string,
  fromZIndex: number,
  toZIndex: number,
  updateWidgetFn: (id: string, updates: { zIndex: number }) => void
): Command {
  const id = generateCommandId('property', widgetId);
  const timestamp = Date.now();

  return {
    id,
    name: 'Bring to Front',
    timestamp,

    execute() {
      updateWidgetFn(widgetId, { zIndex: toZIndex });
    },

    undo() {
      updateWidgetFn(widgetId, { zIndex: fromZIndex });
    },

    merge: undefined,
  };
}

// ==================
// Send to Back Command
// ==================

/**
 * Create a command for sending a widget to the back
 */
export function createSendToBackCommand(
  widgetId: string,
  fromZIndex: number,
  toZIndex: number,
  updateWidgetFn: (id: string, updates: { zIndex: number }) => void
): Command {
  const id = generateCommandId('property', widgetId);
  const timestamp = Date.now();

  return {
    id,
    name: 'Send to Back',
    timestamp,

    execute() {
      updateWidgetFn(widgetId, { zIndex: toZIndex });
    },

    undo() {
      updateWidgetFn(widgetId, { zIndex: fromZIndex });
    },

    merge: undefined,
  };
}

// ==================
// Bring Forward Command
// ==================

/**
 * Create a command for bringing a widget forward one level
 */
export function createBringForwardCommand(
  widgetId: string,
  fromZIndex: number,
  toZIndex: number,
  updateWidgetFn: (id: string, updates: { zIndex: number }) => void
): Command {
  const id = generateCommandId('property', widgetId);
  const timestamp = Date.now();

  return {
    id,
    name: 'Bring Forward',
    timestamp,

    execute() {
      updateWidgetFn(widgetId, { zIndex: toZIndex });
    },

    undo() {
      updateWidgetFn(widgetId, { zIndex: fromZIndex });
    },

    merge: undefined,
  };
}

// ==================
// Send Backward Command
// ==================

/**
 * Create a command for sending a widget backward one level
 */
export function createSendBackwardCommand(
  widgetId: string,
  fromZIndex: number,
  toZIndex: number,
  updateWidgetFn: (id: string, updates: { zIndex: number }) => void
): Command {
  const id = generateCommandId('property', widgetId);
  const timestamp = Date.now();

  return {
    id,
    name: 'Send Backward',
    timestamp,

    execute() {
      updateWidgetFn(widgetId, { zIndex: toZIndex });
    },

    undo() {
      updateWidgetFn(widgetId, { zIndex: fromZIndex });
    },

    merge: undefined,
  };
}

// ==================
// Batch Z-Index Change Command
// ==================

/**
 * Create a command for changing z-index of multiple widgets at once
 * Useful for reordering operations that affect multiple items
 */
export function createBatchZIndexCommand(
  changes: ZIndexChange[],
  updateWidgetFn: (id: string, updates: { zIndex: number }) => void,
  commandName?: string
): Command {
  const id = generateCommandId('property', 'batch-zindex');
  const timestamp = Date.now();

  // Deep copy changes for safety
  const changesCopy = changes.map((c) => ({ ...c }));

  return {
    id,
    name: commandName || `Reorder ${changes.length} Item${changes.length > 1 ? 's' : ''}`,
    timestamp,

    execute() {
      changesCopy.forEach((change) => {
        updateWidgetFn(change.id, { zIndex: change.toZIndex });
      });
    },

    undo() {
      // Apply in reverse order for consistent undo
      [...changesCopy].reverse().forEach((change) => {
        updateWidgetFn(change.id, { zIndex: change.fromZIndex });
      });
    },

    merge: undefined,
  };
}

// ==================
// Set Z-Index Command
// ==================

/**
 * Create a command for setting a specific z-index value
 */
export function createSetZIndexCommand(
  widgetId: string,
  fromZIndex: number,
  toZIndex: number,
  updateWidgetFn: (id: string, updates: { zIndex: number }) => void
): Command {
  const id = generateCommandId('property', widgetId);
  const timestamp = Date.now();

  return {
    id,
    name: 'Change Layer Order',
    timestamp,

    execute() {
      updateWidgetFn(widgetId, { zIndex: toZIndex });
    },

    undo() {
      updateWidgetFn(widgetId, { zIndex: fromZIndex });
    },

    // Allow merging consecutive z-index changes for the same widget
    merge(other: Command): Command | null {
      // Only merge if it's another z-index command for the same widget
      if (!other.id.includes(`property-${widgetId}`)) {
        return null;
      }

      // Check timing - only merge if within 500ms
      if (Math.abs(this.timestamp - other.timestamp) > 500) {
        return null;
      }

      // Access private data if available
      const otherData = (other as any)._data;
      if (!otherData?.fromZIndex) {
        return null;
      }

      // Create merged command with original from value and new to value
      return createSetZIndexCommand(
        widgetId,
        otherData.fromZIndex,
        toZIndex,
        updateWidgetFn
      );
    },

    // Store data for merge operations
    _data: { fromZIndex, toZIndex },
  } as Command & { _data: { fromZIndex: number; toZIndex: number } };
}

export default {
  createBringToFrontCommand,
  createSendToBackCommand,
  createBringForwardCommand,
  createSendBackwardCommand,
  createBatchZIndexCommand,
  createSetZIndexCommand,
};
