/**
 * StickerNest v2 - Canvas Keyboard Shortcuts Hook
 *
 * Comprehensive keyboard handling for copy, paste, cut, delete, group, ungroup,
 * duplicate, select all, and other canvas operations.
 *
 * Integrates with:
 * - useClipboardStore for copy/cut/paste
 * - useLayerStore for group/ungroup
 * - Command history for undo/redo
 */

import { useCallback, useEffect, useRef } from 'react';
import { useClipboardStore } from '../../state/useClipboardStore';
import { useLayerStore, type EntityRef } from '../../state/useLayerStore';
import type { WidgetInstance, StickerInstance } from '../../types/domain';
import { createGroupCommand, createUngroupCommand } from '../history/commands/GroupCommand';
import { useUnifiedHistoryStore } from '../../history/useUnifiedHistoryStore';

// ==================
// Types
// ==================

export interface CanvasKeyboardShortcutsProps {
  /** Canvas ID */
  canvasId: string;
  /** Current mode - shortcuts only active in 'edit' mode */
  mode: 'view' | 'edit' | 'preview';
  /** All widgets on the canvas */
  widgets: WidgetInstance[];
  /** All stickers on the canvas */
  stickers: StickerInstance[];
  /** Currently selected widget IDs */
  selectedWidgetIds: Set<string>;
  /** Currently selected sticker ID (single selection) */
  selectedStickerId: string | null;
  /** Callback to add widgets */
  addWidgets: (widgets: WidgetInstance[]) => void;
  /** Callback to remove widgets */
  removeWidgets: (widgetIds: string[]) => void;
  /** Callback to update a widget */
  updateWidget: (widgetId: string, updates: Partial<WidgetInstance>) => void;
  /** Callback to add stickers */
  addStickers?: (stickers: StickerInstance[]) => void;
  /** Callback to remove stickers */
  removeStickers?: (stickerIds: string[]) => void;
  /** Callback to set selected widget IDs */
  setSelectedWidgetIds: (ids: Set<string>) => void;
  /** Callback to set selected sticker ID */
  setSelectedStickerId?: (id: string | null) => void;
  /** Current viewport for paste positioning */
  viewport: { panX: number; panY: number; zoom: number };
  /** Container ref for calculating paste position */
  containerRef: React.RefObject<HTMLDivElement>;
  /** Whether shortcuts are enabled */
  enabled?: boolean;
}

export interface CanvasKeyboardShortcutsResult {
  /** Copy selected items to clipboard */
  copy: () => void;
  /** Cut selected items to clipboard */
  cut: () => void;
  /** Paste items from clipboard */
  paste: () => Promise<void>;
  /** Duplicate selected items */
  duplicate: () => void;
  /** Delete selected items */
  deleteSelected: () => void;
  /** Group selected items */
  group: () => void;
  /** Ungroup selected items */
  ungroup: () => void;
  /** Select all items */
  selectAll: () => void;
  /** Deselect all items */
  deselectAll: () => void;
}

// ==================
// Hook Implementation
// ==================

export function useCanvasKeyboardShortcuts({
  canvasId,
  mode,
  widgets,
  stickers,
  selectedWidgetIds,
  selectedStickerId,
  addWidgets,
  removeWidgets,
  updateWidget,
  addStickers,
  removeStickers,
  setSelectedWidgetIds,
  setSelectedStickerId,
  viewport,
  containerRef,
  enabled = true,
}: CanvasKeyboardShortcutsProps): CanvasKeyboardShortcutsResult {
  // Stores
  const clipboardStore = useClipboardStore();
  const layerStore = useLayerStore();
  const executeCommand = useUnifiedHistoryStore((state) => state.execute);

  // Refs for stable access in callbacks
  const widgetsRef = useRef(widgets);
  const stickersRef = useRef(stickers);
  const selectedWidgetIdsRef = useRef(selectedWidgetIds);
  const selectedStickerIdRef = useRef(selectedStickerId);

  // Keep refs in sync
  useEffect(() => {
    widgetsRef.current = widgets;
  }, [widgets]);
  useEffect(() => {
    stickersRef.current = stickers;
  }, [stickers]);
  useEffect(() => {
    selectedWidgetIdsRef.current = selectedWidgetIds;
  }, [selectedWidgetIds]);
  useEffect(() => {
    selectedStickerIdRef.current = selectedStickerId;
  }, [selectedStickerId]);

  // ==================
  // Clipboard Operations
  // ==================

  const getSelectedWidgets = useCallback((): WidgetInstance[] => {
    const selected = widgetsRef.current.filter(w => selectedWidgetIdsRef.current.has(w.id));
    console.log('[Keyboard] getSelectedWidgets - total:', widgetsRef.current.length, 'selectedIds:', Array.from(selectedWidgetIdsRef.current), 'found:', selected.length);
    return selected;
  }, []);

  const getSelectedStickers = useCallback((): StickerInstance[] => {
    if (!selectedStickerIdRef.current) return [];
    const sticker = stickersRef.current.find(s => s.id === selectedStickerIdRef.current);
    return sticker ? [sticker] : [];
  }, []);

  const copy = useCallback(() => {
    const selectedWidgets = getSelectedWidgets();
    const selectedStickers = getSelectedStickers();
    console.log('[Keyboard] Copy initiated, widgets:', selectedWidgets.length, 'stickers:', selectedStickers.length);

    if (selectedWidgets.length === 0 && selectedStickers.length === 0) {
      console.log('[Keyboard] Nothing selected to copy');
      return;
    }

    clipboardStore.copyToClipboard(
      { widgets: selectedWidgets, stickers: selectedStickers },
      canvasId
    );

    console.log('[Keyboard] Copied', selectedWidgets.length, 'widget(s) and', selectedStickers.length, 'sticker(s)');
    console.log('[Keyboard] Clipboard now has:', clipboardStore.getClipboardCount(), 'items');
  }, [canvasId, clipboardStore, getSelectedWidgets, getSelectedStickers]);

  const cut = useCallback(() => {
    const selectedWidgets = getSelectedWidgets();
    const selectedStickers = getSelectedStickers();

    if (selectedWidgets.length === 0 && selectedStickers.length === 0) {
      return;
    }

    clipboardStore.cutToClipboard(
      { widgets: selectedWidgets, stickers: selectedStickers },
      canvasId
    );

    console.log('[Keyboard] Cut', selectedWidgets.length, 'widget(s) and', selectedStickers.length, 'sticker(s)');
  }, [canvasId, clipboardStore, getSelectedWidgets, getSelectedStickers]);

  const paste = useCallback(async () => {
    console.log('[Keyboard] Paste initiated, hasClipboard:', clipboardStore.hasClipboard());

    if (!clipboardStore.hasClipboard()) {
      console.log('[Keyboard] Nothing to paste');
      return;
    }

    // Calculate paste position at center of visible viewport
    let basePosition: { x: number; y: number } | undefined;
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const centerX = (rect.width / 2 - viewport.panX) / viewport.zoom;
      const centerY = (rect.height / 2 - viewport.panY) / viewport.zoom;
      basePosition = { x: centerX, y: centerY };
      console.log('[Keyboard] Paste position:', basePosition);
    }

    const result = clipboardStore.pasteFromClipboard(canvasId, basePosition);
    console.log('[Keyboard] Paste result:', result);

    if (!result) {
      console.log('[Keyboard] Paste failed - no result');
      return;
    }

    const { widgets: pastedWidgets, stickers: pastedStickers, wasCut, cutSourceIds } = result;

    // Add pasted items
    if (pastedWidgets.length > 0) {
      addWidgets(pastedWidgets);
    }

    if (pastedStickers.length > 0 && addStickers) {
      addStickers(pastedStickers);
    }

    // If this was a cut operation, delete the source items
    if (wasCut && cutSourceIds.length > 0) {
      const widgetIdsToDelete = cutSourceIds.filter(id =>
        widgetsRef.current.some(w => w.id === id)
      );
      const stickerIdsToDelete = cutSourceIds.filter(id =>
        stickersRef.current.some(s => s.id === id)
      );

      if (widgetIdsToDelete.length > 0) {
        removeWidgets(widgetIdsToDelete);
      }
      if (stickerIdsToDelete.length > 0 && removeStickers) {
        removeStickers(stickerIdsToDelete);
      }
    }

    // Select pasted items
    const newSelectedIds = new Set(pastedWidgets.map(w => w.id));
    setSelectedWidgetIds(newSelectedIds);

    if (pastedStickers.length > 0 && setSelectedStickerId) {
      setSelectedStickerId(pastedStickers[0].id);
    }

    console.log('[Keyboard] Pasted', pastedWidgets.length, 'widget(s) and', pastedStickers.length, 'sticker(s)');
  }, [
    canvasId,
    clipboardStore,
    viewport,
    containerRef,
    addWidgets,
    addStickers,
    removeWidgets,
    removeStickers,
    setSelectedWidgetIds,
    setSelectedStickerId,
  ]);

  // ==================
  // Duplicate (Copy + Paste in one action)
  // ==================

  const duplicate = useCallback(() => {
    const selectedWidgets = getSelectedWidgets();
    const selectedStickers = getSelectedStickers();

    if (selectedWidgets.length === 0 && selectedStickers.length === 0) {
      return;
    }

    // Generate new IDs and clone
    const duplicatedWidgets: WidgetInstance[] = selectedWidgets.map(widget => ({
      ...widget,
      id: `wgt_${crypto.randomUUID()}`,
      position: {
        x: widget.position.x + 20,
        y: widget.position.y + 20,
      },
      state: widget.state ? { ...widget.state } : {},
      metadata: widget.metadata ? { ...widget.metadata } : undefined,
      groupId: undefined, // Remove from any group
      layerId: undefined,
    }));

    const duplicatedStickers: StickerInstance[] = selectedStickers.map(sticker => ({
      ...sticker,
      id: `stk_${crypto.randomUUID()}`,
      position: {
        x: sticker.position.x + 20,
        y: sticker.position.y + 20,
      },
      groupId: undefined,
      layerId: undefined,
    }));

    // Add duplicated items
    if (duplicatedWidgets.length > 0) {
      addWidgets(duplicatedWidgets);
    }

    if (duplicatedStickers.length > 0 && addStickers) {
      addStickers(duplicatedStickers);
    }

    // Select duplicated items
    const newSelectedIds = new Set(duplicatedWidgets.map(w => w.id));
    setSelectedWidgetIds(newSelectedIds);

    if (duplicatedStickers.length > 0 && setSelectedStickerId) {
      setSelectedStickerId(duplicatedStickers[0].id);
    }

    console.log('[Keyboard] Duplicated', duplicatedWidgets.length, 'widget(s) and', duplicatedStickers.length, 'sticker(s)');
  }, [getSelectedWidgets, getSelectedStickers, addWidgets, addStickers, setSelectedWidgetIds, setSelectedStickerId]);

  // ==================
  // Delete
  // ==================

  const deleteSelected = useCallback(() => {
    const selectedWidgets = getSelectedWidgets();
    const selectedStickers = getSelectedStickers();

    if (selectedWidgets.length === 0 && selectedStickers.length === 0) {
      return;
    }

    // Delete widgets
    if (selectedWidgets.length > 0) {
      removeWidgets(selectedWidgets.map(w => w.id));
    }

    // Delete stickers
    if (selectedStickers.length > 0 && removeStickers) {
      removeStickers(selectedStickers.map(s => s.id));
    }

    // Clear selection
    setSelectedWidgetIds(new Set());
    if (setSelectedStickerId) {
      setSelectedStickerId(null);
    }

    console.log('[Keyboard] Deleted', selectedWidgets.length, 'widget(s) and', selectedStickers.length, 'sticker(s)');
  }, [getSelectedWidgets, getSelectedStickers, removeWidgets, removeStickers, setSelectedWidgetIds, setSelectedStickerId]);

  // ==================
  // Group / Ungroup
  // ==================

  const group = useCallback(() => {
    const selectedWidgets = getSelectedWidgets();
    console.log('[Keyboard] Group initiated, selectedWidgets:', selectedWidgets.length, selectedWidgets.map(w => w.id));

    if (selectedWidgets.length < 2) {
      console.log('[Keyboard] Need at least 2 items to group');
      return;
    }

    const widgetIds = selectedWidgets.map(w => w.id);
    console.log('[Keyboard] Creating group for widgetIds:', widgetIds);

    // Create the group command
    const command = createGroupCommand(
      canvasId,
      widgetIds,
      `Group ${Date.now()}`,
      layerStore.createGroup,
      layerStore.deleteGroup,
      (widgetId, updates) => {
        console.log('[Keyboard] updateWidget called:', widgetId, updates);
        updateWidget(widgetId, updates);
      },
      (widgetId) => widgetsRef.current.find(w => w.id === widgetId)
    );

    console.log('[Keyboard] Executing group command');
    executeCommand(command);

    console.log('[Keyboard] Grouped', selectedWidgets.length, 'widget(s)');
  }, [canvasId, getSelectedWidgets, layerStore, updateWidget, executeCommand]);

  const ungroup = useCallback(() => {
    const selectedWidgets = getSelectedWidgets();

    if (selectedWidgets.length === 0) {
      return;
    }

    // Find groups that contain selected widgets
    const groups = layerStore.getGroups(canvasId);
    const groupsToUngroup = new Set<string>();

    for (const widget of selectedWidgets) {
      if (widget.groupId) {
        groupsToUngroup.add(widget.groupId);
      }
    }

    if (groupsToUngroup.size === 0) {
      console.log('[Keyboard] No groups to ungroup');
      return;
    }

    // Ungroup each group
    for (const groupId of groupsToUngroup) {
      const group = groups.find(g => g.id === groupId);
      if (group) {
        const command = createUngroupCommand(
          canvasId,
          group,
          layerStore.deleteGroup,
          layerStore.createGroup,
          (widgetId, updates) => updateWidget(widgetId, updates),
          layerStore.updateGroup
        );

        executeCommand(command);
      }
    }

    console.log('[Keyboard] Ungrouped', groupsToUngroup.size, 'group(s)');
  }, [canvasId, getSelectedWidgets, layerStore, updateWidget, executeCommand]);

  // ==================
  // Select All / Deselect
  // ==================

  const selectAll = useCallback(() => {
    const allWidgetIds = new Set(widgetsRef.current.map(w => w.id));
    setSelectedWidgetIds(allWidgetIds);

    console.log('[Keyboard] Selected all', allWidgetIds.size, 'widget(s)');
  }, [setSelectedWidgetIds]);

  const deselectAll = useCallback(() => {
    setSelectedWidgetIds(new Set());
    if (setSelectedStickerId) {
      setSelectedStickerId(null);
    }

    console.log('[Keyboard] Deselected all');
  }, [setSelectedWidgetIds, setSelectedStickerId]);

  // ==================
  // Keyboard Event Handler
  // ==================

  useEffect(() => {
    if (!enabled || mode !== 'edit') {
      return;
    }

    const handleKeyDown = async (e: KeyboardEvent) => {
      // Skip if typing in an input
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target instanceof HTMLInputElement ||
          target instanceof HTMLTextAreaElement ||
          target instanceof HTMLSelectElement ||
          target.isContentEditable)
      ) {
        return;
      }

      const key = e.key.toLowerCase();
      const hasModifier = e.ctrlKey || e.metaKey;
      const hasShift = e.shiftKey;

      // Debug logging for keyboard shortcuts
      if (hasModifier && ['c', 'v', 'x', 'd', 'g', 'a'].includes(key)) {
        console.log('[Keyboard] Key event:', key, 'ctrl/cmd:', hasModifier, 'shift:', hasShift);
      }

      // Copy: Ctrl+C / Cmd+C
      if (hasModifier && key === 'c' && !hasShift) {
        e.preventDefault();
        copy();
        return;
      }

      // Cut: Ctrl+X / Cmd+X
      if (hasModifier && key === 'x' && !hasShift) {
        e.preventDefault();
        cut();
        return;
      }

      // Paste: Ctrl+V / Cmd+V
      if (hasModifier && key === 'v' && !hasShift) {
        e.preventDefault();
        await paste();
        return;
      }

      // Duplicate: Ctrl+D / Cmd+D
      if (hasModifier && key === 'd' && !hasShift) {
        e.preventDefault();
        duplicate();
        return;
      }

      // Delete: Delete or Backspace
      if ((key === 'delete' || key === 'backspace') && !hasModifier) {
        e.preventDefault();
        deleteSelected();
        return;
      }

      // Group: Ctrl+G / Cmd+G
      if (hasModifier && key === 'g' && !hasShift) {
        e.preventDefault();
        group();
        return;
      }

      // Ungroup: Ctrl+Shift+G / Cmd+Shift+G
      if (hasModifier && key === 'g' && hasShift) {
        e.preventDefault();
        ungroup();
        return;
      }

      // Select All: Ctrl+A / Cmd+A
      if (hasModifier && key === 'a' && !hasShift) {
        e.preventDefault();
        selectAll();
        return;
      }

      // Escape: Deselect all
      if (key === 'escape' && !hasModifier) {
        e.preventDefault();
        deselectAll();
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled, mode, copy, cut, paste, duplicate, deleteSelected, group, ungroup, selectAll, deselectAll]);

  return {
    copy,
    cut,
    paste,
    duplicate,
    deleteSelected,
    group,
    ungroup,
    selectAll,
    deselectAll,
  };
}

export default useCanvasKeyboardShortcuts;
