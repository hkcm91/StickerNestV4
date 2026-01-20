/**
 * StickerNest v2 - Widget State Command
 * Commands for tracking widget internal state changes.
 * Supports merging for rapid sequential changes (like typing).
 */

import type { Command } from '../../canvas/history/Command';
import { generateCommandId, canMergeByTiming } from '../../canvas/history/Command';
import { useWidgetStateStore } from '../../state/useWidgetStateStore';

export interface WidgetStateCommandData {
  widgetId: string;
  canvasId: string;
  widgetDefId: string;
  beforeState: Record<string, unknown>;
  afterState: Record<string, unknown>;
  changedKeys: string[];
}

/**
 * Create a widget state change command
 */
export function createWidgetStateCommand(
  data: WidgetStateCommandData,
  displayName?: string
): Command & { _data: WidgetStateCommandData } {
  const { widgetId, canvasId, widgetDefId, beforeState, afterState, changedKeys } = data;
  const id = generateCommandId('property', widgetId);
  const timestamp = Date.now();
  const name = displayName || `Update ${changedKeys.join(', ')}`;

  return {
    id,
    name,
    timestamp,

    execute() {
      useWidgetStateStore.getState().replaceWidgetState(widgetId, afterState, {
        canvasId,
        widgetDefId,
      });
    },

    undo() {
      useWidgetStateStore.getState().replaceWidgetState(widgetId, beforeState, {
        canvasId,
        widgetDefId,
      });
    },

    merge(other: Command): Command | null {
      // Check if other is a widget state command for the same widget within merge window
      const otherData = (other as any)._data as WidgetStateCommandData | undefined;
      if (!otherData || otherData.widgetId !== widgetId || !canMergeByTiming(this, other)) {
        return null;
      }

      // Merge: use original "before" state, current "after" state
      const mergedChangedKeys = [...new Set([...otherData.changedKeys, ...changedKeys])];
      return createWidgetStateCommand({
        widgetId,
        canvasId,
        widgetDefId,
        beforeState: otherData.beforeState,
        afterState,
        changedKeys: mergedChangedKeys,
      });
    },

    _data: data,
  };
}

/**
 * Create a text content change command (optimized for typing)
 */
export function createTextContentCommand(
  widgetId: string,
  canvasId: string,
  widgetDefId: string,
  beforeContent: string,
  afterContent: string,
  contentKey: string = 'content'
): Command & { _data: WidgetStateCommandData } {
  return createWidgetStateCommand(
    {
      widgetId,
      canvasId,
      widgetDefId,
      beforeState: { [contentKey]: beforeContent },
      afterState: { [contentKey]: afterContent },
      changedKeys: [contentKey],
    },
    'Edit Text'
  );
}

/**
 * Create a widget property change command
 */
export function createWidgetPropertyChangeCommand(
  widgetId: string,
  canvasId: string,
  widgetDefId: string,
  propertyName: string,
  beforeValue: unknown,
  afterValue: unknown,
  displayName?: string
): Command & { _data: WidgetStateCommandData } {
  return createWidgetStateCommand(
    {
      widgetId,
      canvasId,
      widgetDefId,
      beforeState: { [propertyName]: beforeValue },
      afterState: { [propertyName]: afterValue },
      changedKeys: [propertyName],
    },
    displayName || `Change ${propertyName}`
  );
}

/**
 * Detect changes between two widget states
 */
export function detectWidgetStateChanges(
  beforeState: Record<string, unknown>,
  afterState: Record<string, unknown>
): { changedKeys: string[]; hasChanges: boolean } {
  const changedKeys: string[] = [];
  const allKeys = new Set([...Object.keys(beforeState), ...Object.keys(afterState)]);

  for (const key of allKeys) {
    const beforeValue = beforeState[key];
    const afterValue = afterState[key];

    // Deep comparison for objects
    if (JSON.stringify(beforeValue) !== JSON.stringify(afterValue)) {
      changedKeys.push(key);
    }
  }

  return {
    changedKeys,
    hasChanges: changedKeys.length > 0,
  };
}

export default createWidgetStateCommand;
