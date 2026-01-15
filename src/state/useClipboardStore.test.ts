/**
 * Unit tests for useClipboardStore
 * Tests clipboard operations for copy, cut, paste of widgets and stickers
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useClipboardStore } from './useClipboardStore';
import type { ClipboardState } from './useClipboardStore';
import type { WidgetInstance, StickerInstance } from '../types/domain';

// Mock crypto.randomUUID for consistent ID generation in tests
const mockUUID = vi.fn();
let uuidCounter = 0;
vi.stubGlobal('crypto', {
  randomUUID: () => {
    uuidCounter++;
    return `test-uuid-${uuidCounter}`;
  },
});

describe('useClipboardStore', () => {
  // Get initial state for reset
  const getInitialState = (): ClipboardState => ({
    items: [],
    isCut: false,
    cutSourceIds: [],
    sourceCanvasId: null,
    copiedAt: null,
  });

  // Helper to create test widget
  const createTestWidget = (id: string, canvasId = 'canvas-1'): WidgetInstance => ({
    id,
    canvasId,
    widgetDefId: 'widget-def-1',
    position: { x: 100, y: 200 },
    sizePreset: 'md',
    width: 300,
    height: 200,
    rotation: 0,
    zIndex: 1,
    state: { counter: 5, name: 'Test' },
    metadata: { source: 'user' },
    groupId: 'group-1',
    layerId: 'layer-1',
    parentId: undefined,
    childIds: [],
  });

  // Helper to create test sticker
  const createTestSticker = (id: string, canvasId = 'canvas-1'): StickerInstance => ({
    id,
    canvasId,
    name: `Sticker ${id}`,
    mediaType: 'image',
    mediaSrc: '/stickers/test.png',
    position: { x: 50, y: 100 },
    width: 64,
    height: 64,
    rotation: 0,
    zIndex: 2,
    clickBehavior: 'toggle-widget',
    linkedWidgetDefId: 'widget-def-1',
    linkedWidgetInstanceId: 'widget-1',
    widgetVisible: true,
    groupId: 'group-1',
    layerId: 'layer-1',
  });

  beforeEach(() => {
    // Reset store state to initial values
    useClipboardStore.setState(getInitialState());
    // Reset UUID counter for predictable IDs
    uuidCounter = 0;
  });

  // ==================
  // copyToClipboard Tests
  // ==================

  describe('copyToClipboard', () => {
    it('should copy a single widget to clipboard', () => {
      const widget = createTestWidget('widget-1');
      const { copyToClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget] }, 'canvas-1');

      const state = useClipboardStore.getState();
      expect(state.items).toHaveLength(1);
      expect(state.items[0].type).toBe('widget');
      expect(state.items[0].originalId).toBe('widget-1');
      expect(state.items[0].widget?.id).toBe('widget-1');
    });

    it('should copy multiple widgets to clipboard', () => {
      const widget1 = createTestWidget('widget-1');
      const widget2 = createTestWidget('widget-2');
      const { copyToClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget1, widget2] }, 'canvas-1');

      const state = useClipboardStore.getState();
      expect(state.items).toHaveLength(2);
      expect(state.items[0].originalId).toBe('widget-1');
      expect(state.items[1].originalId).toBe('widget-2');
    });

    it('should copy a single sticker to clipboard', () => {
      const sticker = createTestSticker('sticker-1');
      const { copyToClipboard } = useClipboardStore.getState();

      copyToClipboard({ stickers: [sticker] }, 'canvas-1');

      const state = useClipboardStore.getState();
      expect(state.items).toHaveLength(1);
      expect(state.items[0].type).toBe('sticker');
      expect(state.items[0].originalId).toBe('sticker-1');
      expect(state.items[0].sticker?.id).toBe('sticker-1');
    });

    it('should copy multiple stickers to clipboard', () => {
      const sticker1 = createTestSticker('sticker-1');
      const sticker2 = createTestSticker('sticker-2');
      const { copyToClipboard } = useClipboardStore.getState();

      copyToClipboard({ stickers: [sticker1, sticker2] }, 'canvas-1');

      const state = useClipboardStore.getState();
      expect(state.items).toHaveLength(2);
      expect(state.items[0].originalId).toBe('sticker-1');
      expect(state.items[1].originalId).toBe('sticker-2');
    });

    it('should copy mixed widgets and stickers to clipboard', () => {
      const widget = createTestWidget('widget-1');
      const sticker = createTestSticker('sticker-1');
      const { copyToClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget], stickers: [sticker] }, 'canvas-1');

      const state = useClipboardStore.getState();
      expect(state.items).toHaveLength(2);
      expect(state.items[0].type).toBe('widget');
      expect(state.items[1].type).toBe('sticker');
    });

    it('should set isCut to false', () => {
      const widget = createTestWidget('widget-1');
      const { copyToClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget] }, 'canvas-1');

      expect(useClipboardStore.getState().isCut).toBe(false);
    });

    it('should set cutSourceIds to empty array', () => {
      const widget = createTestWidget('widget-1');
      const { copyToClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget] }, 'canvas-1');

      expect(useClipboardStore.getState().cutSourceIds).toEqual([]);
    });

    it('should set sourceCanvasId', () => {
      const widget = createTestWidget('widget-1');
      const { copyToClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget] }, 'canvas-123');

      expect(useClipboardStore.getState().sourceCanvasId).toBe('canvas-123');
    });

    it('should set copiedAt timestamp', () => {
      const widget = createTestWidget('widget-1');
      const { copyToClipboard } = useClipboardStore.getState();
      const beforeTime = Date.now();

      copyToClipboard({ widgets: [widget] }, 'canvas-1');

      const afterTime = Date.now();
      const copiedAt = useClipboardStore.getState().copiedAt;
      expect(copiedAt).toBeGreaterThanOrEqual(beforeTime);
      expect(copiedAt).toBeLessThanOrEqual(afterTime);
    });

    it('should deep clone widget state', () => {
      const widget = createTestWidget('widget-1');
      widget.state = { nested: { value: 42 } };
      const { copyToClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget] }, 'canvas-1');

      // Modify original state
      widget.state.nested = { value: 100 };

      // Clipboard should have original value
      const state = useClipboardStore.getState();
      expect(state.items[0].widget?.state).toEqual({ nested: { value: 42 } });
    });

    it('should deep clone widget metadata', () => {
      const widget = createTestWidget('widget-1');
      widget.metadata = { custom: 'data' };
      const { copyToClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget] }, 'canvas-1');

      // Modify original metadata
      widget.metadata = { custom: 'modified' };

      // Clipboard should have original value
      const state = useClipboardStore.getState();
      expect(state.items[0].widget?.metadata).toEqual({ custom: 'data' });
    });

    it('should replace previous clipboard content', () => {
      const widget1 = createTestWidget('widget-1');
      const widget2 = createTestWidget('widget-2');
      const { copyToClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget1] }, 'canvas-1');
      expect(useClipboardStore.getState().items).toHaveLength(1);

      copyToClipboard({ widgets: [widget2] }, 'canvas-2');
      expect(useClipboardStore.getState().items).toHaveLength(1);
      expect(useClipboardStore.getState().items[0].originalId).toBe('widget-2');
    });

    it('should handle empty widgets array', () => {
      const { copyToClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [] }, 'canvas-1');

      expect(useClipboardStore.getState().items).toHaveLength(0);
    });

    it('should handle empty stickers array', () => {
      const { copyToClipboard } = useClipboardStore.getState();

      copyToClipboard({ stickers: [] }, 'canvas-1');

      expect(useClipboardStore.getState().items).toHaveLength(0);
    });

    it('should handle undefined widgets', () => {
      const { copyToClipboard } = useClipboardStore.getState();

      copyToClipboard({}, 'canvas-1');

      expect(useClipboardStore.getState().items).toHaveLength(0);
    });
  });

  // ==================
  // cutToClipboard Tests
  // ==================

  describe('cutToClipboard', () => {
    it('should cut a single widget to clipboard', () => {
      const widget = createTestWidget('widget-1');
      const { cutToClipboard } = useClipboardStore.getState();

      cutToClipboard({ widgets: [widget] }, 'canvas-1');

      const state = useClipboardStore.getState();
      expect(state.items).toHaveLength(1);
      expect(state.items[0].type).toBe('widget');
      expect(state.items[0].originalId).toBe('widget-1');
    });

    it('should cut multiple widgets to clipboard', () => {
      const widget1 = createTestWidget('widget-1');
      const widget2 = createTestWidget('widget-2');
      const { cutToClipboard } = useClipboardStore.getState();

      cutToClipboard({ widgets: [widget1, widget2] }, 'canvas-1');

      const state = useClipboardStore.getState();
      expect(state.items).toHaveLength(2);
    });

    it('should cut a single sticker to clipboard', () => {
      const sticker = createTestSticker('sticker-1');
      const { cutToClipboard } = useClipboardStore.getState();

      cutToClipboard({ stickers: [sticker] }, 'canvas-1');

      const state = useClipboardStore.getState();
      expect(state.items).toHaveLength(1);
      expect(state.items[0].type).toBe('sticker');
    });

    it('should cut mixed widgets and stickers', () => {
      const widget = createTestWidget('widget-1');
      const sticker = createTestSticker('sticker-1');
      const { cutToClipboard } = useClipboardStore.getState();

      cutToClipboard({ widgets: [widget], stickers: [sticker] }, 'canvas-1');

      const state = useClipboardStore.getState();
      expect(state.items).toHaveLength(2);
    });

    it('should set isCut to true', () => {
      const widget = createTestWidget('widget-1');
      const { cutToClipboard } = useClipboardStore.getState();

      cutToClipboard({ widgets: [widget] }, 'canvas-1');

      expect(useClipboardStore.getState().isCut).toBe(true);
    });

    it('should populate cutSourceIds with widget IDs', () => {
      const widget1 = createTestWidget('widget-1');
      const widget2 = createTestWidget('widget-2');
      const { cutToClipboard } = useClipboardStore.getState();

      cutToClipboard({ widgets: [widget1, widget2] }, 'canvas-1');

      expect(useClipboardStore.getState().cutSourceIds).toEqual(['widget-1', 'widget-2']);
    });

    it('should populate cutSourceIds with sticker IDs', () => {
      const sticker1 = createTestSticker('sticker-1');
      const sticker2 = createTestSticker('sticker-2');
      const { cutToClipboard } = useClipboardStore.getState();

      cutToClipboard({ stickers: [sticker1, sticker2] }, 'canvas-1');

      expect(useClipboardStore.getState().cutSourceIds).toEqual(['sticker-1', 'sticker-2']);
    });

    it('should populate cutSourceIds with mixed IDs', () => {
      const widget = createTestWidget('widget-1');
      const sticker = createTestSticker('sticker-1');
      const { cutToClipboard } = useClipboardStore.getState();

      cutToClipboard({ widgets: [widget], stickers: [sticker] }, 'canvas-1');

      expect(useClipboardStore.getState().cutSourceIds).toContain('widget-1');
      expect(useClipboardStore.getState().cutSourceIds).toContain('sticker-1');
    });

    it('should set sourceCanvasId', () => {
      const widget = createTestWidget('widget-1');
      const { cutToClipboard } = useClipboardStore.getState();

      cutToClipboard({ widgets: [widget] }, 'canvas-xyz');

      expect(useClipboardStore.getState().sourceCanvasId).toBe('canvas-xyz');
    });

    it('should set copiedAt timestamp', () => {
      const widget = createTestWidget('widget-1');
      const { cutToClipboard } = useClipboardStore.getState();
      const beforeTime = Date.now();

      cutToClipboard({ widgets: [widget] }, 'canvas-1');

      const afterTime = Date.now();
      const copiedAt = useClipboardStore.getState().copiedAt;
      expect(copiedAt).toBeGreaterThanOrEqual(beforeTime);
      expect(copiedAt).toBeLessThanOrEqual(afterTime);
    });

    it('should deep clone widget data', () => {
      const widget = createTestWidget('widget-1');
      widget.state = { deep: { nested: 'value' } };
      const { cutToClipboard } = useClipboardStore.getState();

      cutToClipboard({ widgets: [widget] }, 'canvas-1');

      // Modify original
      widget.state.deep = { nested: 'modified' };

      // Clipboard should have original
      expect(useClipboardStore.getState().items[0].widget?.state).toEqual({ deep: { nested: 'value' } });
    });
  });

  // ==================
  // pasteFromClipboard Tests
  // ==================

  describe('pasteFromClipboard', () => {
    it('should return null when clipboard is empty', () => {
      const { pasteFromClipboard } = useClipboardStore.getState();

      const result = pasteFromClipboard('canvas-1');

      expect(result).toBeNull();
    });

    it('should paste widgets with new IDs', () => {
      const widget = createTestWidget('widget-1');
      const { copyToClipboard, pasteFromClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget] }, 'canvas-1');
      const result = pasteFromClipboard('canvas-2');

      expect(result).not.toBeNull();
      expect(result?.widgets).toHaveLength(1);
      expect(result?.widgets[0].id).not.toBe('widget-1');
      expect(result?.widgets[0].id).toContain('wgt_');
    });

    it('should paste stickers with new IDs', () => {
      const sticker = createTestSticker('sticker-1');
      const { copyToClipboard, pasteFromClipboard } = useClipboardStore.getState();

      copyToClipboard({ stickers: [sticker] }, 'canvas-1');
      const result = pasteFromClipboard('canvas-2');

      expect(result).not.toBeNull();
      expect(result?.stickers).toHaveLength(1);
      expect(result?.stickers[0].id).not.toBe('sticker-1');
      expect(result?.stickers[0].id).toContain('stk_');
    });

    it('should update canvasId on pasted items', () => {
      const widget = createTestWidget('widget-1', 'canvas-1');
      const sticker = createTestSticker('sticker-1', 'canvas-1');
      const { copyToClipboard, pasteFromClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget], stickers: [sticker] }, 'canvas-1');
      const result = pasteFromClipboard('canvas-2');

      expect(result?.widgets[0].canvasId).toBe('canvas-2');
      expect(result?.stickers[0].canvasId).toBe('canvas-2');
    });

    it('should apply default position offset', () => {
      const widget = createTestWidget('widget-1');
      widget.position = { x: 100, y: 200 };
      const { copyToClipboard, pasteFromClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget] }, 'canvas-1');
      const result = pasteFromClipboard('canvas-1');

      // Default offset is { x: 20, y: 20 }
      expect(result?.widgets[0].position.x).toBe(120);
      expect(result?.widgets[0].position.y).toBe(220);
    });

    it('should apply custom offset', () => {
      const widget = createTestWidget('widget-1');
      widget.position = { x: 100, y: 200 };
      const { copyToClipboard, pasteFromClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget] }, 'canvas-1');
      const result = pasteFromClipboard('canvas-1', undefined, { x: 50, y: 50 });

      expect(result?.widgets[0].position.x).toBe(150);
      expect(result?.widgets[0].position.y).toBe(250);
    });

    it('should apply base position for first item', () => {
      const widget = createTestWidget('widget-1');
      widget.position = { x: 100, y: 200 };
      const { copyToClipboard, pasteFromClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget] }, 'canvas-1');
      const result = pasteFromClipboard('canvas-1', { x: 500, y: 500 });

      // Should position at base position (500, 500) instead of using offset
      expect(result?.widgets[0].position.x).toBe(500);
      expect(result?.widgets[0].position.y).toBe(500);
    });

    it('should clear groupId on pasted widgets', () => {
      const widget = createTestWidget('widget-1');
      widget.groupId = 'group-123';
      const { copyToClipboard, pasteFromClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget] }, 'canvas-1');
      const result = pasteFromClipboard('canvas-1');

      expect(result?.widgets[0].groupId).toBeUndefined();
    });

    it('should clear layerId on pasted widgets', () => {
      const widget = createTestWidget('widget-1');
      widget.layerId = 'layer-456';
      const { copyToClipboard, pasteFromClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget] }, 'canvas-1');
      const result = pasteFromClipboard('canvas-1');

      expect(result?.widgets[0].layerId).toBeUndefined();
    });

    it('should clear linkedWidgetInstanceId on pasted stickers', () => {
      const sticker = createTestSticker('sticker-1');
      sticker.linkedWidgetInstanceId = 'widget-instance-123';
      const { copyToClipboard, pasteFromClipboard } = useClipboardStore.getState();

      copyToClipboard({ stickers: [sticker] }, 'canvas-1');
      const result = pasteFromClipboard('canvas-1');

      expect(result?.stickers[0].linkedWidgetInstanceId).toBeUndefined();
    });

    it('should set widgetVisible to false on pasted stickers', () => {
      const sticker = createTestSticker('sticker-1');
      sticker.widgetVisible = true;
      const { copyToClipboard, pasteFromClipboard } = useClipboardStore.getState();

      copyToClipboard({ stickers: [sticker] }, 'canvas-1');
      const result = pasteFromClipboard('canvas-1');

      expect(result?.stickers[0].widgetVisible).toBe(false);
    });

    it('should return wasCut false for copy operations', () => {
      const widget = createTestWidget('widget-1');
      const { copyToClipboard, pasteFromClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget] }, 'canvas-1');
      const result = pasteFromClipboard('canvas-1');

      expect(result?.wasCut).toBe(false);
    });

    it('should return wasCut true for cut operations', () => {
      const widget = createTestWidget('widget-1');
      const { cutToClipboard, pasteFromClipboard } = useClipboardStore.getState();

      cutToClipboard({ widgets: [widget] }, 'canvas-1');
      const result = pasteFromClipboard('canvas-1');

      expect(result?.wasCut).toBe(true);
    });

    it('should return cutSourceIds for cut operations', () => {
      const widget = createTestWidget('widget-1');
      const { cutToClipboard, pasteFromClipboard } = useClipboardStore.getState();

      cutToClipboard({ widgets: [widget] }, 'canvas-1');
      const result = pasteFromClipboard('canvas-1');

      expect(result?.cutSourceIds).toEqual(['widget-1']);
    });

    it('should clear clipboard after pasting cut items', () => {
      const widget = createTestWidget('widget-1');
      const { cutToClipboard, pasteFromClipboard } = useClipboardStore.getState();

      cutToClipboard({ widgets: [widget] }, 'canvas-1');
      pasteFromClipboard('canvas-1');

      const state = useClipboardStore.getState();
      expect(state.items).toHaveLength(0);
      expect(state.isCut).toBe(false);
      expect(state.cutSourceIds).toEqual([]);
      expect(state.sourceCanvasId).toBeNull();
      expect(state.copiedAt).toBeNull();
    });

    it('should preserve clipboard after pasting copied items', () => {
      const widget = createTestWidget('widget-1');
      const { copyToClipboard, pasteFromClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget] }, 'canvas-1');
      pasteFromClipboard('canvas-1');

      const state = useClipboardStore.getState();
      expect(state.items).toHaveLength(1);
      expect(state.isCut).toBe(false);
    });

    it('should allow multiple pastes of copied items', () => {
      const widget = createTestWidget('widget-1');
      const { copyToClipboard, pasteFromClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget] }, 'canvas-1');

      const result1 = pasteFromClipboard('canvas-1');
      const result2 = pasteFromClipboard('canvas-1');
      const result3 = pasteFromClipboard('canvas-1');

      expect(result1?.widgets).toHaveLength(1);
      expect(result2?.widgets).toHaveLength(1);
      expect(result3?.widgets).toHaveLength(1);

      // Each paste should have unique IDs
      expect(result1?.widgets[0].id).not.toBe(result2?.widgets[0].id);
      expect(result2?.widgets[0].id).not.toBe(result3?.widgets[0].id);
    });

    it('should only allow single paste of cut items', () => {
      const widget = createTestWidget('widget-1');
      const { cutToClipboard, pasteFromClipboard } = useClipboardStore.getState();

      cutToClipboard({ widgets: [widget] }, 'canvas-1');

      const result1 = pasteFromClipboard('canvas-1');
      const result2 = pasteFromClipboard('canvas-1');

      expect(result1?.widgets).toHaveLength(1);
      expect(result2).toBeNull(); // Clipboard cleared after first paste
    });

    it('should remap parent/child IDs within clipboard', () => {
      const parent = createTestWidget('parent-1');
      const child = createTestWidget('child-1');
      child.parentId = 'parent-1';
      parent.childIds = ['child-1'];

      const { copyToClipboard, pasteFromClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [parent, child] }, 'canvas-1');
      const result = pasteFromClipboard('canvas-1');

      expect(result?.widgets).toHaveLength(2);

      // Find parent and child in result
      const pastedParent = result?.widgets.find((w) => w.childIds && w.childIds.length > 0);
      const pastedChild = result?.widgets.find((w) => w.parentId);

      expect(pastedParent).toBeDefined();
      expect(pastedChild).toBeDefined();
      expect(pastedChild?.parentId).toBe(pastedParent?.id);
      expect(pastedParent?.childIds).toContain(pastedChild?.id);
    });

    it('should clear parentId if parent not in clipboard', () => {
      const child = createTestWidget('child-1');
      child.parentId = 'parent-not-copied';

      const { copyToClipboard, pasteFromClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [child] }, 'canvas-1');
      const result = pasteFromClipboard('canvas-1');

      expect(result?.widgets[0].parentId).toBeUndefined();
    });

    it('should handle mobileLayout offset', () => {
      const widget = createTestWidget('widget-1');
      widget.mobileLayout = {
        position: { x: 50, y: 100 },
        width: 200,
        height: 150,
      };

      const { copyToClipboard, pasteFromClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget] }, 'canvas-1');
      const result = pasteFromClipboard('canvas-1', undefined, { x: 20, y: 20 });

      expect(result?.widgets[0].mobileLayout?.position.x).toBe(70);
      expect(result?.widgets[0].mobileLayout?.position.y).toBe(120);
    });
  });

  // ==================
  // hasClipboard Tests
  // ==================

  describe('hasClipboard', () => {
    it('should return false when clipboard is empty', () => {
      const { hasClipboard } = useClipboardStore.getState();

      expect(hasClipboard()).toBe(false);
    });

    it('should return true when clipboard has widgets', () => {
      const widget = createTestWidget('widget-1');
      const { copyToClipboard, hasClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget] }, 'canvas-1');

      expect(hasClipboard()).toBe(true);
    });

    it('should return true when clipboard has stickers', () => {
      const sticker = createTestSticker('sticker-1');
      const { copyToClipboard, hasClipboard } = useClipboardStore.getState();

      copyToClipboard({ stickers: [sticker] }, 'canvas-1');

      expect(hasClipboard()).toBe(true);
    });

    it('should return false after clipboard is cleared', () => {
      const widget = createTestWidget('widget-1');
      const { copyToClipboard, clearClipboard, hasClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget] }, 'canvas-1');
      expect(hasClipboard()).toBe(true);

      clearClipboard();
      expect(hasClipboard()).toBe(false);
    });

    it('should return false after cut paste operation', () => {
      const widget = createTestWidget('widget-1');
      const { cutToClipboard, pasteFromClipboard, hasClipboard } = useClipboardStore.getState();

      cutToClipboard({ widgets: [widget] }, 'canvas-1');
      expect(hasClipboard()).toBe(true);

      pasteFromClipboard('canvas-1');
      expect(hasClipboard()).toBe(false);
    });
  });

  // ==================
  // clearClipboard Tests
  // ==================

  describe('clearClipboard', () => {
    it('should clear all items from clipboard', () => {
      const widget = createTestWidget('widget-1');
      const { copyToClipboard, clearClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget] }, 'canvas-1');
      expect(useClipboardStore.getState().items).toHaveLength(1);

      clearClipboard();
      expect(useClipboardStore.getState().items).toHaveLength(0);
    });

    it('should reset isCut to false', () => {
      const widget = createTestWidget('widget-1');
      const { cutToClipboard, clearClipboard } = useClipboardStore.getState();

      cutToClipboard({ widgets: [widget] }, 'canvas-1');
      expect(useClipboardStore.getState().isCut).toBe(true);

      clearClipboard();
      expect(useClipboardStore.getState().isCut).toBe(false);
    });

    it('should clear cutSourceIds', () => {
      const widget = createTestWidget('widget-1');
      const { cutToClipboard, clearClipboard } = useClipboardStore.getState();

      cutToClipboard({ widgets: [widget] }, 'canvas-1');
      expect(useClipboardStore.getState().cutSourceIds).toHaveLength(1);

      clearClipboard();
      expect(useClipboardStore.getState().cutSourceIds).toEqual([]);
    });

    it('should clear sourceCanvasId', () => {
      const widget = createTestWidget('widget-1');
      const { copyToClipboard, clearClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget] }, 'canvas-1');
      expect(useClipboardStore.getState().sourceCanvasId).toBe('canvas-1');

      clearClipboard();
      expect(useClipboardStore.getState().sourceCanvasId).toBeNull();
    });

    it('should clear copiedAt', () => {
      const widget = createTestWidget('widget-1');
      const { copyToClipboard, clearClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget] }, 'canvas-1');
      expect(useClipboardStore.getState().copiedAt).not.toBeNull();

      clearClipboard();
      expect(useClipboardStore.getState().copiedAt).toBeNull();
    });

    it('should be idempotent', () => {
      const { clearClipboard } = useClipboardStore.getState();

      clearClipboard();
      clearClipboard();
      clearClipboard();

      const state = useClipboardStore.getState();
      expect(state.items).toEqual([]);
      expect(state.isCut).toBe(false);
    });
  });

  // ==================
  // Additional Helper Methods Tests
  // ==================

  describe('Helper Methods', () => {
    describe('getClipboardCount', () => {
      it('should return 0 when clipboard is empty', () => {
        const { getClipboardCount } = useClipboardStore.getState();

        expect(getClipboardCount()).toBe(0);
      });

      it('should return correct count of items', () => {
        const widget1 = createTestWidget('widget-1');
        const widget2 = createTestWidget('widget-2');
        const sticker = createTestSticker('sticker-1');
        const { copyToClipboard, getClipboardCount } = useClipboardStore.getState();

        copyToClipboard({ widgets: [widget1, widget2], stickers: [sticker] }, 'canvas-1');

        expect(getClipboardCount()).toBe(3);
      });
    });

    describe('getClipboardItems', () => {
      it('should return empty array when clipboard is empty', () => {
        const { getClipboardItems } = useClipboardStore.getState();

        expect(getClipboardItems()).toEqual([]);
      });

      it('should return clipboard items', () => {
        const widget = createTestWidget('widget-1');
        const { copyToClipboard, getClipboardItems } = useClipboardStore.getState();

        copyToClipboard({ widgets: [widget] }, 'canvas-1');
        const items = getClipboardItems();

        expect(items).toHaveLength(1);
        expect(items[0].type).toBe('widget');
      });
    });

    describe('isCutOperation', () => {
      it('should return false for copy operations', () => {
        const widget = createTestWidget('widget-1');
        const { copyToClipboard, isCutOperation } = useClipboardStore.getState();

        copyToClipboard({ widgets: [widget] }, 'canvas-1');

        expect(isCutOperation()).toBe(false);
      });

      it('should return true for cut operations', () => {
        const widget = createTestWidget('widget-1');
        const { cutToClipboard, isCutOperation } = useClipboardStore.getState();

        cutToClipboard({ widgets: [widget] }, 'canvas-1');

        expect(isCutOperation()).toBe(true);
      });
    });
  });

  // ==================
  // Selector Hooks Tests
  // ==================

  describe('Selector Hooks', () => {
    it('should export useHasClipboard selector', async () => {
      const { useHasClipboard } = await import('./useClipboardStore');
      expect(useHasClipboard).toBeDefined();
      expect(typeof useHasClipboard).toBe('function');
    });

    it('should export useClipboardCount selector', async () => {
      const { useClipboardCount } = await import('./useClipboardStore');
      expect(useClipboardCount).toBeDefined();
      expect(typeof useClipboardCount).toBe('function');
    });

    it('should export useIsCutClipboard selector', async () => {
      const { useIsCutClipboard } = await import('./useClipboardStore');
      expect(useIsCutClipboard).toBeDefined();
      expect(typeof useIsCutClipboard).toBe('function');
    });

    it('should export useClipboardActions selector', async () => {
      const { useClipboardActions } = await import('./useClipboardStore');
      expect(useClipboardActions).toBeDefined();
      expect(typeof useClipboardActions).toBe('function');
    });
  });

  // ==================
  // Edge Cases
  // ==================

  describe('Edge Cases', () => {
    it('should handle widgets with all optional properties', () => {
      const widget: WidgetInstance = {
        id: 'widget-full',
        canvasId: 'canvas-1',
        widgetDefId: 'def-1',
        position: { x: 100, y: 200 },
        sizePreset: 'lg',
        width: 400,
        height: 300,
        rotation: 45,
        zIndex: 5,
        state: { complex: { nested: { data: [1, 2, 3] } } },
        metadata: { source: 'generated', custom: 'data' },
        parentId: 'parent-1',
        isContainer: true,
        childIds: ['child-1', 'child-2'],
        name: 'Full Widget',
        groupId: 'group-1',
        layerId: 'layer-1',
        locked: true,
        visible: false,
        opacity: 0.5,
        scaleMode: 'crop',
        contentSize: { width: 800, height: 600 },
        crop: { top: 10, right: 10, bottom: 10, left: 10 },
        flipX: true,
        flipY: false,
        aspectLocked: true,
        mobileLayout: {
          position: { x: 50, y: 50 },
          width: 200,
          height: 150,
          visible: true,
        },
      };

      const { copyToClipboard, pasteFromClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget] }, 'canvas-1');
      const result = pasteFromClipboard('canvas-1');

      expect(result?.widgets).toHaveLength(1);
      const pasted = result?.widgets[0];

      // Verify key properties are preserved (with appropriate modifications)
      expect(pasted?.rotation).toBe(45);
      expect(pasted?.zIndex).toBe(5);
      expect(pasted?.locked).toBe(true);
      expect(pasted?.visible).toBe(false);
      expect(pasted?.opacity).toBe(0.5);
      expect(pasted?.scaleMode).toBe('crop');
      expect(pasted?.flipX).toBe(true);
      expect(pasted?.aspectLocked).toBe(true);

      // Verify cleared properties
      expect(pasted?.groupId).toBeUndefined();
      expect(pasted?.layerId).toBeUndefined();
    });

    it('should handle stickers with all optional properties', () => {
      const sticker: StickerInstance = {
        id: 'sticker-full',
        canvasId: 'canvas-1',
        name: 'Full Sticker',
        mediaType: 'lottie',
        mediaSrc: '/stickers/animated.json',
        position: { x: 200, y: 300 },
        width: 128,
        height: 128,
        rotation: 90,
        zIndex: 10,
        clickBehavior: 'launch-widget',
        linkedWidgetDefId: 'widget-def-1',
        linkedWidgetInstanceId: 'widget-instance-1',
        linkedUrl: 'https://example.com',
        linkedEvent: 'custom-event',
        linkedPipelineId: 'pipeline-1',
        widgetVisible: true,
        widgetSpawnPosition: 'above',
        widgetSpawnOffset: { x: 10, y: -20 },
        hoverAnimation: 'bounce',
        clickAnimation: 'ripple',
        opacity: 0.8,
        locked: true,
        layerId: 'layer-1',
        groupId: 'group-1',
        filter: 'blur(2px)',
        tooltip: 'Click me!',
        showBadge: true,
        badgeContent: 5,
      };

      const { copyToClipboard, pasteFromClipboard } = useClipboardStore.getState();

      copyToClipboard({ stickers: [sticker] }, 'canvas-1');
      const result = pasteFromClipboard('canvas-1');

      expect(result?.stickers).toHaveLength(1);
      const pasted = result?.stickers[0];

      // Verify key properties are preserved
      expect(pasted?.mediaType).toBe('lottie');
      expect(pasted?.rotation).toBe(90);
      expect(pasted?.clickBehavior).toBe('launch-widget');
      expect(pasted?.hoverAnimation).toBe('bounce');
      expect(pasted?.opacity).toBe(0.8);

      // Verify cleared properties
      expect(pasted?.linkedWidgetInstanceId).toBeUndefined();
      expect(pasted?.widgetVisible).toBe(false);
      expect(pasted?.groupId).toBeUndefined();
      expect(pasted?.layerId).toBeUndefined();
    });

    it('should handle rapid copy/cut/paste operations', () => {
      const widget1 = createTestWidget('widget-1');
      const widget2 = createTestWidget('widget-2');
      const { copyToClipboard, cutToClipboard, pasteFromClipboard, hasClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget1] }, 'canvas-1');
      expect(hasClipboard()).toBe(true);

      cutToClipboard({ widgets: [widget2] }, 'canvas-1');
      expect(hasClipboard()).toBe(true);
      expect(useClipboardStore.getState().isCut).toBe(true);

      const result = pasteFromClipboard('canvas-2');
      expect(result?.widgets[0]).toBeDefined();
      expect(hasClipboard()).toBe(false); // Cut operation clears clipboard
    });

    it('should preserve widget crop data', () => {
      const widget = createTestWidget('widget-1');
      widget.crop = { top: 5, right: 10, bottom: 15, left: 20 };

      const { copyToClipboard, pasteFromClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget] }, 'canvas-1');
      const result = pasteFromClipboard('canvas-1');

      expect(result?.widgets[0].crop).toEqual({ top: 5, right: 10, bottom: 15, left: 20 });
    });

    it('should preserve widget contentSize data', () => {
      const widget = createTestWidget('widget-1');
      widget.contentSize = { width: 1920, height: 1080 };

      const { copyToClipboard, pasteFromClipboard } = useClipboardStore.getState();

      copyToClipboard({ widgets: [widget] }, 'canvas-1');
      const result = pasteFromClipboard('canvas-1');

      expect(result?.widgets[0].contentSize).toEqual({ width: 1920, height: 1080 });
    });

    it('should handle very large clipboards', () => {
      const widgets: WidgetInstance[] = [];
      for (let i = 0; i < 100; i++) {
        widgets.push(createTestWidget(`widget-${i}`));
      }

      const { copyToClipboard, pasteFromClipboard, getClipboardCount } = useClipboardStore.getState();

      copyToClipboard({ widgets }, 'canvas-1');
      expect(getClipboardCount()).toBe(100);

      const result = pasteFromClipboard('canvas-1');
      expect(result?.widgets).toHaveLength(100);
    });
  });
});
