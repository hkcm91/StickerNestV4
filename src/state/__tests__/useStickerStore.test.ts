/**
 * Unit tests for useStickerStore
 * Tests sticker management, dock zones, and docking operations
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { useStickerStore } from '../useStickerStore';
import type {
  StickerInstance,
  DockZone,
  DockedWidgetState,
  StickerLibraryItem,
  DockConfiguration,
} from '../../types/domain';

describe('useStickerStore', () => {
  beforeEach(() => {
    // Reset store state to initial values
    useStickerStore.setState({
      stickers: new Map(),
      dockZones: new Map(),
      dockedWidgets: new Map(),
      savedDockConfigs: [],
      stickerLibrary: [],
      selectedStickerId: null,
      selectedDockZoneId: null,
      isStickerLibraryOpen: false,
      isDockPanelOpen: false,
      draggedStickerId: null,
      draggedWidgetId: null,
      dropTargetZoneId: null,
    });
  });

  // ==================
  // Sticker CRUD Tests
  // ==================

  describe('Sticker CRUD', () => {
    const createTestSticker = (id: string, canvasId = 'canvas-1'): StickerInstance => ({
      id,
      canvasId,
      name: `Sticker ${id}`,
      mediaType: 'image',
      mediaSrc: '/stickers/test.png',
      position: { x: 100, y: 100 },
      width: 64,
      height: 64,
      rotation: 0,
      zIndex: 1,
      clickBehavior: 'none',
    });

    it('should add a sticker', () => {
      const sticker = createTestSticker('sticker-1');
      useStickerStore.getState().addSticker(sticker);

      const result = useStickerStore.getState().getSticker('sticker-1');
      expect(result).toEqual(sticker);
    });

    it('should add multiple stickers', () => {
      const sticker1 = createTestSticker('sticker-1');
      const sticker2 = createTestSticker('sticker-2');

      useStickerStore.getState().addSticker(sticker1);
      useStickerStore.getState().addSticker(sticker2);

      const stickers = useStickerStore.getState().getStickers();
      expect(stickers).toHaveLength(2);
      expect(stickers).toContainEqual(sticker1);
      expect(stickers).toContainEqual(sticker2);
    });

    it('should update a sticker', () => {
      const sticker = createTestSticker('sticker-1');
      useStickerStore.getState().addSticker(sticker);

      useStickerStore.getState().updateSticker('sticker-1', {
        name: 'Updated Sticker',
        width: 128,
      });

      const updated = useStickerStore.getState().getSticker('sticker-1');
      expect(updated?.name).toBe('Updated Sticker');
      expect(updated?.width).toBe(128);
      expect(updated?.height).toBe(64); // unchanged
    });

    it('should not update a non-existent sticker', () => {
      useStickerStore.getState().updateSticker('non-existent', { name: 'Test' });
      const result = useStickerStore.getState().getSticker('non-existent');
      expect(result).toBeUndefined();
    });

    it('should remove a sticker', () => {
      const sticker = createTestSticker('sticker-1');
      useStickerStore.getState().addSticker(sticker);

      useStickerStore.getState().removeSticker('sticker-1');

      const result = useStickerStore.getState().getSticker('sticker-1');
      expect(result).toBeUndefined();
    });

    it('should get all stickers', () => {
      const sticker1 = createTestSticker('sticker-1', 'canvas-1');
      const sticker2 = createTestSticker('sticker-2', 'canvas-2');

      useStickerStore.getState().addSticker(sticker1);
      useStickerStore.getState().addSticker(sticker2);

      const stickers = useStickerStore.getState().getStickers();
      expect(stickers).toHaveLength(2);
    });

    it('should get stickers by canvas', () => {
      const sticker1 = createTestSticker('sticker-1', 'canvas-1');
      const sticker2 = createTestSticker('sticker-2', 'canvas-1');
      const sticker3 = createTestSticker('sticker-3', 'canvas-2');

      useStickerStore.getState().addSticker(sticker1);
      useStickerStore.getState().addSticker(sticker2);
      useStickerStore.getState().addSticker(sticker3);

      const canvas1Stickers = useStickerStore.getState().getStickersByCanvas('canvas-1');
      expect(canvas1Stickers).toHaveLength(2);
      expect(canvas1Stickers.every((s) => s.canvasId === 'canvas-1')).toBe(true);
    });
  });

  // ==================
  // Sticker Transform Tests
  // ==================

  describe('Sticker Transforms', () => {
    const createTestSticker = (id: string): StickerInstance => ({
      id,
      canvasId: 'canvas-1',
      name: `Sticker ${id}`,
      mediaType: 'image',
      mediaSrc: '/stickers/test.png',
      position: { x: 100, y: 100 },
      width: 64,
      height: 64,
      rotation: 0,
      zIndex: 1,
      clickBehavior: 'none',
    });

    it('should move a sticker', () => {
      const sticker = createTestSticker('sticker-1');
      useStickerStore.getState().addSticker(sticker);

      useStickerStore.getState().moveSticker('sticker-1', { x: 200, y: 300 });

      const updated = useStickerStore.getState().getSticker('sticker-1');
      expect(updated?.position).toEqual({ x: 200, y: 300 });
    });

    it('should resize a sticker', () => {
      const sticker = createTestSticker('sticker-1');
      useStickerStore.getState().addSticker(sticker);

      useStickerStore.getState().resizeSticker('sticker-1', 128, 128);

      const updated = useStickerStore.getState().getSticker('sticker-1');
      expect(updated?.width).toBe(128);
      expect(updated?.height).toBe(128);
    });

    it('should rotate a sticker', () => {
      const sticker = createTestSticker('sticker-1');
      useStickerStore.getState().addSticker(sticker);

      useStickerStore.getState().rotateSticker('sticker-1', 45);

      const updated = useStickerStore.getState().getSticker('sticker-1');
      expect(updated?.rotation).toBe(45);
    });
  });

  // ==================
  // Widget-Sticker Association Tests
  // ==================

  describe('Widget-Sticker Association', () => {
    const createTestSticker = (id: string): StickerInstance => ({
      id,
      canvasId: 'canvas-1',
      name: `Sticker ${id}`,
      mediaType: 'image',
      mediaSrc: '/stickers/test.png',
      position: { x: 100, y: 100 },
      width: 64,
      height: 64,
      rotation: 0,
      zIndex: 1,
      clickBehavior: 'none',
    });

    it('should link a widget to a sticker', () => {
      const sticker = createTestSticker('sticker-1');
      useStickerStore.getState().addSticker(sticker);

      useStickerStore.getState().linkWidgetToSticker('sticker-1', 'widget-def-1');

      const updated = useStickerStore.getState().getSticker('sticker-1');
      expect(updated?.linkedWidgetDefId).toBe('widget-def-1');
      expect(updated?.clickBehavior).toBe('toggle-widget');
    });

    it('should unlink a widget from a sticker', () => {
      const sticker = createTestSticker('sticker-1');
      useStickerStore.getState().addSticker(sticker);
      useStickerStore.getState().linkWidgetToSticker('sticker-1', 'widget-def-1');

      useStickerStore.getState().unlinkWidgetFromSticker('sticker-1');

      const updated = useStickerStore.getState().getSticker('sticker-1');
      expect(updated?.linkedWidgetDefId).toBeUndefined();
      expect(updated?.linkedWidgetInstanceId).toBeUndefined();
      expect(updated?.widgetVisible).toBe(false);
      expect(updated?.clickBehavior).toBe('none');
    });

    it('should set widget visibility', () => {
      const sticker = createTestSticker('sticker-1');
      useStickerStore.getState().addSticker(sticker);

      useStickerStore.getState().setWidgetVisible('sticker-1', true);

      const updated = useStickerStore.getState().getSticker('sticker-1');
      expect(updated?.widgetVisible).toBe(true);
    });

    it('should set linked widget instance', () => {
      const sticker = createTestSticker('sticker-1');
      useStickerStore.getState().addSticker(sticker);

      useStickerStore.getState().setLinkedWidgetInstance('sticker-1', 'widget-instance-1');

      const updated = useStickerStore.getState().getSticker('sticker-1');
      expect(updated?.linkedWidgetInstanceId).toBe('widget-instance-1');
    });

    it('should clear linked widget instance', () => {
      const sticker = createTestSticker('sticker-1');
      useStickerStore.getState().addSticker(sticker);
      useStickerStore.getState().setLinkedWidgetInstance('sticker-1', 'widget-instance-1');

      useStickerStore.getState().setLinkedWidgetInstance('sticker-1', undefined);

      const updated = useStickerStore.getState().getSticker('sticker-1');
      expect(updated?.linkedWidgetInstanceId).toBeUndefined();
    });
  });

  // ==================
  // Dock Zone CRUD Tests
  // ==================

  describe('Dock Zone CRUD', () => {
    const createTestDockZone = (id: string, canvasId = 'canvas-1'): DockZone => ({
      id,
      canvasId,
      type: 'sidebar',
      name: `Dock Zone ${id}`,
      position: { x: 20, y: 100 },
      width: 300,
      height: 400,
      dockedWidgetIds: [],
      layout: 'vertical',
      gap: 8,
      padding: 8,
      acceptsDrops: true,
      zIndex: 1,
      visible: true,
    });

    it('should add a dock zone', () => {
      const zone = createTestDockZone('zone-1');
      useStickerStore.getState().addDockZone(zone);

      const result = useStickerStore.getState().getDockZone('zone-1');
      expect(result).toEqual(zone);
    });

    it('should add multiple dock zones', () => {
      const zone1 = createTestDockZone('zone-1');
      const zone2 = createTestDockZone('zone-2');

      useStickerStore.getState().addDockZone(zone1);
      useStickerStore.getState().addDockZone(zone2);

      const zones = useStickerStore.getState().getDockZones();
      expect(zones).toHaveLength(2);
    });

    it('should update a dock zone', () => {
      const zone = createTestDockZone('zone-1');
      useStickerStore.getState().addDockZone(zone);

      useStickerStore.getState().updateDockZone('zone-1', {
        name: 'Updated Zone',
        width: 400,
      });

      const updated = useStickerStore.getState().getDockZone('zone-1');
      expect(updated?.name).toBe('Updated Zone');
      expect(updated?.width).toBe(400);
      expect(updated?.height).toBe(400); // unchanged
    });

    it('should not update a non-existent dock zone', () => {
      useStickerStore.getState().updateDockZone('non-existent', { name: 'Test' });
      const result = useStickerStore.getState().getDockZone('non-existent');
      expect(result).toBeUndefined();
    });

    it('should remove a dock zone', () => {
      const zone = createTestDockZone('zone-1');
      useStickerStore.getState().addDockZone(zone);

      useStickerStore.getState().removeDockZone('zone-1');

      const result = useStickerStore.getState().getDockZone('zone-1');
      expect(result).toBeUndefined();
    });

    it('should remove docked widgets when removing dock zone', () => {
      const zone = createTestDockZone('zone-1');
      useStickerStore.getState().addDockZone(zone);
      useStickerStore.getState().dockWidget('widget-1', 'zone-1');

      useStickerStore.getState().removeDockZone('zone-1');

      const dockedState = useStickerStore.getState().getDockedWidgetState('widget-1');
      expect(dockedState).toBeUndefined();
    });

    it('should get all dock zones', () => {
      const zone1 = createTestDockZone('zone-1', 'canvas-1');
      const zone2 = createTestDockZone('zone-2', 'canvas-2');

      useStickerStore.getState().addDockZone(zone1);
      useStickerStore.getState().addDockZone(zone2);

      const zones = useStickerStore.getState().getDockZones();
      expect(zones).toHaveLength(2);
    });

    it('should get dock zones by canvas', () => {
      const zone1 = createTestDockZone('zone-1', 'canvas-1');
      const zone2 = createTestDockZone('zone-2', 'canvas-1');
      const zone3 = createTestDockZone('zone-3', 'canvas-2');

      useStickerStore.getState().addDockZone(zone1);
      useStickerStore.getState().addDockZone(zone2);
      useStickerStore.getState().addDockZone(zone3);

      const canvas1Zones = useStickerStore.getState().getDockZonesByCanvas('canvas-1');
      expect(canvas1Zones).toHaveLength(2);
      expect(canvas1Zones.every((z) => z.canvasId === 'canvas-1')).toBe(true);
    });
  });

  // ==================
  // Docking Operations Tests
  // ==================

  describe('Docking Operations', () => {
    const createTestDockZone = (id: string): DockZone => ({
      id,
      canvasId: 'canvas-1',
      type: 'sidebar',
      name: `Dock Zone ${id}`,
      position: { x: 20, y: 100 },
      width: 300,
      height: 400,
      dockedWidgetIds: [],
      layout: 'vertical',
      gap: 8,
      padding: 8,
      acceptsDrops: true,
      zIndex: 1,
      visible: true,
    });

    it('should dock a widget', () => {
      const zone = createTestDockZone('zone-1');
      useStickerStore.getState().addDockZone(zone);

      useStickerStore.getState().dockWidget('widget-1', 'zone-1', 0, {
        position: { x: 100, y: 200 },
        size: { width: 300, height: 200 },
      });

      const dockedState = useStickerStore.getState().getDockedWidgetState('widget-1');
      expect(dockedState).toBeDefined();
      expect(dockedState?.dockZoneId).toBe('zone-1');
      expect(dockedState?.widgetInstanceId).toBe('widget-1');
      expect(dockedState?.originalPosition).toEqual({ x: 100, y: 200 });
      expect(dockedState?.originalSize).toEqual({ width: 300, height: 200 });
    });

    it('should add widget to zone dockedWidgetIds when docking', () => {
      const zone = createTestDockZone('zone-1');
      useStickerStore.getState().addDockZone(zone);

      useStickerStore.getState().dockWidget('widget-1', 'zone-1');

      const updatedZone = useStickerStore.getState().getDockZone('zone-1');
      expect(updatedZone?.dockedWidgetIds).toContain('widget-1');
    });

    it('should not dock widget to non-existent zone', () => {
      useStickerStore.getState().dockWidget('widget-1', 'non-existent');

      const dockedState = useStickerStore.getState().getDockedWidgetState('widget-1');
      expect(dockedState).toBeUndefined();
    });

    it('should not dock widget if already docked', () => {
      const zone = createTestDockZone('zone-1');
      useStickerStore.getState().addDockZone(zone);

      useStickerStore.getState().dockWidget('widget-1', 'zone-1');
      const stateBeforeDuplicate = useStickerStore.getState();

      useStickerStore.getState().dockWidget('widget-1', 'zone-1');
      const stateAfterDuplicate = useStickerStore.getState();

      expect(stateBeforeDuplicate).toBe(stateAfterDuplicate);
    });

    it('should not dock widget when zone is at max capacity', () => {
      const zone = createTestDockZone('zone-1');
      zone.maxWidgets = 2;
      useStickerStore.getState().addDockZone(zone);

      useStickerStore.getState().dockWidget('widget-1', 'zone-1');
      useStickerStore.getState().dockWidget('widget-2', 'zone-1');
      useStickerStore.getState().dockWidget('widget-3', 'zone-1');

      const dockedState = useStickerStore.getState().getDockedWidgetState('widget-3');
      expect(dockedState).toBeUndefined();

      const zone1 = useStickerStore.getState().getDockZone('zone-1');
      expect(zone1?.dockedWidgetIds).toHaveLength(2);
    });

    it('should undock a widget', () => {
      const zone = createTestDockZone('zone-1');
      useStickerStore.getState().addDockZone(zone);
      useStickerStore.getState().dockWidget('widget-1', 'zone-1');

      useStickerStore.getState().undockWidget('widget-1');

      const dockedState = useStickerStore.getState().getDockedWidgetState('widget-1');
      expect(dockedState).toBeUndefined();
    });

    it('should remove widget from zone dockedWidgetIds when undocking', () => {
      const zone = createTestDockZone('zone-1');
      useStickerStore.getState().addDockZone(zone);
      useStickerStore.getState().dockWidget('widget-1', 'zone-1');

      useStickerStore.getState().undockWidget('widget-1');

      const updatedZone = useStickerStore.getState().getDockZone('zone-1');
      expect(updatedZone?.dockedWidgetIds).not.toContain('widget-1');
    });

    it('should not error when undocking non-docked widget', () => {
      expect(() => {
        useStickerStore.getState().undockWidget('non-existent');
      }).not.toThrow();
    });

    it('should move docked widget to another zone', () => {
      const zone1 = createTestDockZone('zone-1');
      const zone2 = createTestDockZone('zone-2');
      useStickerStore.getState().addDockZone(zone1);
      useStickerStore.getState().addDockZone(zone2);

      useStickerStore.getState().dockWidget('widget-1', 'zone-1');
      useStickerStore.getState().moveDockWidget('widget-1', 'zone-2');

      const dockedState = useStickerStore.getState().getDockedWidgetState('widget-1');
      expect(dockedState?.dockZoneId).toBe('zone-2');

      const updatedZone1 = useStickerStore.getState().getDockZone('zone-1');
      const updatedZone2 = useStickerStore.getState().getDockZone('zone-2');
      expect(updatedZone1?.dockedWidgetIds).not.toContain('widget-1');
      expect(updatedZone2?.dockedWidgetIds).toContain('widget-1');
    });

    it('should get widgets in a zone', () => {
      const zone = createTestDockZone('zone-1');
      useStickerStore.getState().addDockZone(zone);

      useStickerStore.getState().dockWidget('widget-1', 'zone-1');
      useStickerStore.getState().dockWidget('widget-2', 'zone-1');

      const widgets = useStickerStore.getState().getWidgetsInZone('zone-1');
      expect(widgets).toHaveLength(2);
      expect(widgets.every((w) => w.dockZoneId === 'zone-1')).toBe(true);
    });

    it('should check if widget is docked', () => {
      const zone = createTestDockZone('zone-1');
      useStickerStore.getState().addDockZone(zone);

      expect(useStickerStore.getState().isWidgetDocked('widget-1')).toBe(false);

      useStickerStore.getState().dockWidget('widget-1', 'zone-1');

      expect(useStickerStore.getState().isWidgetDocked('widget-1')).toBe(true);
    });

    it('should use default position when not specified', () => {
      const zone = createTestDockZone('zone-1');
      useStickerStore.getState().addDockZone(zone);

      useStickerStore.getState().dockWidget('widget-1', 'zone-1');
      useStickerStore.getState().dockWidget('widget-2', 'zone-1');

      const widget1State = useStickerStore.getState().getDockedWidgetState('widget-1');
      const widget2State = useStickerStore.getState().getDockedWidgetState('widget-2');

      expect(widget1State?.dockPosition).toBe(0);
      expect(widget2State?.dockPosition).toBe(1);
    });

    it('should clear draggedWidgetId when docking', () => {
      const zone = createTestDockZone('zone-1');
      useStickerStore.getState().addDockZone(zone);
      useStickerStore.getState().setDraggedWidget('widget-1');

      useStickerStore.getState().dockWidget('widget-1', 'zone-1');

      expect(useStickerStore.getState().draggedWidgetId).toBeNull();
    });
  });

  // ==================
  // Sticker Library Tests
  // ==================

  describe('Sticker Library', () => {
    const createTestLibraryItem = (id: string, category = 'default'): StickerLibraryItem => ({
      id,
      name: `Library Item ${id}`,
      mediaType: 'image',
      mediaSrc: '/stickers/test.png',
      category,
      tags: ['test'],
      defaultWidth: 64,
      defaultHeight: 64,
    });

    it('should add item to library', () => {
      const item = createTestLibraryItem('item-1');
      useStickerStore.getState().addToLibrary(item);

      const items = useStickerStore.getState().getLibraryItems();
      expect(items).toHaveLength(1);
      expect(items[0]).toEqual(item);
    });

    it('should add multiple items to library', () => {
      const item1 = createTestLibraryItem('item-1');
      const item2 = createTestLibraryItem('item-2');

      useStickerStore.getState().addToLibrary(item1);
      useStickerStore.getState().addToLibrary(item2);

      const items = useStickerStore.getState().getLibraryItems();
      expect(items).toHaveLength(2);
    });

    it('should remove item from library', () => {
      const item = createTestLibraryItem('item-1');
      useStickerStore.getState().addToLibrary(item);

      useStickerStore.getState().removeFromLibrary('item-1');

      const items = useStickerStore.getState().getLibraryItems();
      expect(items).toHaveLength(0);
    });

    it('should get library items by category', () => {
      const item1 = createTestLibraryItem('item-1', 'emoji');
      const item2 = createTestLibraryItem('item-2', 'emoji');
      const item3 = createTestLibraryItem('item-3', 'icon');

      useStickerStore.getState().addToLibrary(item1);
      useStickerStore.getState().addToLibrary(item2);
      useStickerStore.getState().addToLibrary(item3);

      const emojiItems = useStickerStore.getState().getLibraryItemsByCategory('emoji');
      expect(emojiItems).toHaveLength(2);
      expect(emojiItems.every((i) => i.category === 'emoji')).toBe(true);
    });

    it('should return empty array for non-existent category', () => {
      const items = useStickerStore.getState().getLibraryItemsByCategory('non-existent');
      expect(items).toHaveLength(0);
    });
  });

  // ==================
  // Selection Tests
  // ==================

  describe('Selection', () => {
    it('should select a sticker', () => {
      useStickerStore.getState().selectSticker('sticker-1');
      expect(useStickerStore.getState().selectedStickerId).toBe('sticker-1');
    });

    it('should deselect a sticker', () => {
      useStickerStore.getState().selectSticker('sticker-1');
      useStickerStore.getState().selectSticker(null);
      expect(useStickerStore.getState().selectedStickerId).toBeNull();
    });

    it('should select a dock zone', () => {
      useStickerStore.getState().selectDockZone('zone-1');
      expect(useStickerStore.getState().selectedDockZoneId).toBe('zone-1');
    });

    it('should deselect a dock zone', () => {
      useStickerStore.getState().selectDockZone('zone-1');
      useStickerStore.getState().selectDockZone(null);
      expect(useStickerStore.getState().selectedDockZoneId).toBeNull();
    });

    it('should allow selecting different items', () => {
      useStickerStore.getState().selectSticker('sticker-1');
      useStickerStore.getState().selectSticker('sticker-2');
      expect(useStickerStore.getState().selectedStickerId).toBe('sticker-2');
    });
  });

  // ==================
  // UI State Tests
  // ==================

  describe('UI State', () => {
    it('should set sticker library open', () => {
      useStickerStore.getState().setStickerLibraryOpen(true);
      expect(useStickerStore.getState().isStickerLibraryOpen).toBe(true);
    });

    it('should set sticker library closed', () => {
      useStickerStore.getState().setStickerLibraryOpen(true);
      useStickerStore.getState().setStickerLibraryOpen(false);
      expect(useStickerStore.getState().isStickerLibraryOpen).toBe(false);
    });

    it('should set dock panel open', () => {
      useStickerStore.getState().setDockPanelOpen(true);
      expect(useStickerStore.getState().isDockPanelOpen).toBe(true);
    });

    it('should set dock panel closed', () => {
      useStickerStore.getState().setDockPanelOpen(true);
      useStickerStore.getState().setDockPanelOpen(false);
      expect(useStickerStore.getState().isDockPanelOpen).toBe(false);
    });
  });

  // ==================
  // Drag & Drop Tests
  // ==================

  describe('Drag & Drop', () => {
    it('should set dragged sticker', () => {
      useStickerStore.getState().setDraggedSticker('sticker-1');
      expect(useStickerStore.getState().draggedStickerId).toBe('sticker-1');
    });

    it('should clear dragged sticker', () => {
      useStickerStore.getState().setDraggedSticker('sticker-1');
      useStickerStore.getState().setDraggedSticker(null);
      expect(useStickerStore.getState().draggedStickerId).toBeNull();
    });

    it('should set dragged widget', () => {
      useStickerStore.getState().setDraggedWidget('widget-1');
      expect(useStickerStore.getState().draggedWidgetId).toBe('widget-1');
    });

    it('should clear dragged widget', () => {
      useStickerStore.getState().setDraggedWidget('widget-1');
      useStickerStore.getState().setDraggedWidget(null);
      expect(useStickerStore.getState().draggedWidgetId).toBeNull();
    });

    it('should set drop target zone', () => {
      useStickerStore.getState().setDropTargetZone('zone-1');
      expect(useStickerStore.getState().dropTargetZoneId).toBe('zone-1');
    });

    it('should clear drop target zone', () => {
      useStickerStore.getState().setDropTargetZone('zone-1');
      useStickerStore.getState().setDropTargetZone(null);
      expect(useStickerStore.getState().dropTargetZoneId).toBeNull();
    });
  });

  // ==================
  // Bulk Operations Tests
  // ==================

  describe('Bulk Operations', () => {
    const createTestSticker = (id: string, canvasId: string): StickerInstance => ({
      id,
      canvasId,
      name: `Sticker ${id}`,
      mediaType: 'image',
      mediaSrc: '/stickers/test.png',
      position: { x: 100, y: 100 },
      width: 64,
      height: 64,
      rotation: 0,
      zIndex: 1,
      clickBehavior: 'none',
    });

    const createTestDockZone = (id: string, canvasId: string): DockZone => ({
      id,
      canvasId,
      type: 'sidebar',
      name: `Dock Zone ${id}`,
      position: { x: 20, y: 100 },
      width: 300,
      height: 400,
      dockedWidgetIds: [],
      layout: 'vertical',
      gap: 8,
      padding: 8,
      acceptsDrops: true,
      zIndex: 1,
      visible: true,
    });

    it('should clear stickers for specific canvas', () => {
      const sticker1 = createTestSticker('sticker-1', 'canvas-1');
      const sticker2 = createTestSticker('sticker-2', 'canvas-1');
      const sticker3 = createTestSticker('sticker-3', 'canvas-2');

      useStickerStore.getState().addSticker(sticker1);
      useStickerStore.getState().addSticker(sticker2);
      useStickerStore.getState().addSticker(sticker3);

      useStickerStore.getState().clearStickers('canvas-1');

      const remainingStickers = useStickerStore.getState().getStickers();
      expect(remainingStickers).toHaveLength(1);
      expect(remainingStickers[0].canvasId).toBe('canvas-2');
    });

    it('should not affect other canvases when clearing stickers', () => {
      const sticker1 = createTestSticker('sticker-1', 'canvas-1');
      const sticker2 = createTestSticker('sticker-2', 'canvas-2');

      useStickerStore.getState().addSticker(sticker1);
      useStickerStore.getState().addSticker(sticker2);

      useStickerStore.getState().clearStickers('canvas-1');

      expect(useStickerStore.getState().getSticker('sticker-2')).toBeDefined();
    });

    it('should clear dock zones for specific canvas', () => {
      const zone1 = createTestDockZone('zone-1', 'canvas-1');
      const zone2 = createTestDockZone('zone-2', 'canvas-1');
      const zone3 = createTestDockZone('zone-3', 'canvas-2');

      useStickerStore.getState().addDockZone(zone1);
      useStickerStore.getState().addDockZone(zone2);
      useStickerStore.getState().addDockZone(zone3);

      useStickerStore.getState().clearDockZones('canvas-1');

      const remainingZones = useStickerStore.getState().getDockZones();
      expect(remainingZones).toHaveLength(1);
      expect(remainingZones[0].canvasId).toBe('canvas-2');
    });

    it('should clear docked widgets when clearing dock zones', () => {
      const zone1 = createTestDockZone('zone-1', 'canvas-1');
      useStickerStore.getState().addDockZone(zone1);
      useStickerStore.getState().dockWidget('widget-1', 'zone-1');

      useStickerStore.getState().clearDockZones('canvas-1');

      const dockedState = useStickerStore.getState().getDockedWidgetState('widget-1');
      expect(dockedState).toBeUndefined();
    });
  });

  // ==================
  // Serialization Tests
  // ==================

  describe('Serialization', () => {
    const createTestSticker = (id: string, canvasId: string): StickerInstance => ({
      id,
      canvasId,
      name: `Sticker ${id}`,
      mediaType: 'image',
      mediaSrc: '/stickers/test.png',
      position: { x: 100, y: 100 },
      width: 64,
      height: 64,
      rotation: 0,
      zIndex: 1,
      clickBehavior: 'none',
    });

    const createTestDockZone = (id: string, canvasId: string): DockZone => ({
      id,
      canvasId,
      type: 'sidebar',
      name: `Dock Zone ${id}`,
      position: { x: 20, y: 100 },
      width: 300,
      height: 400,
      dockedWidgetIds: [],
      layout: 'vertical',
      gap: 8,
      padding: 8,
      acceptsDrops: true,
      zIndex: 1,
      visible: true,
    });

    it('should export stickers for a canvas', () => {
      const sticker1 = createTestSticker('sticker-1', 'canvas-1');
      const sticker2 = createTestSticker('sticker-2', 'canvas-2');

      useStickerStore.getState().addSticker(sticker1);
      useStickerStore.getState().addSticker(sticker2);

      const exported = useStickerStore.getState().exportStickers('canvas-1');

      expect(exported.stickers).toHaveLength(1);
      expect(exported.stickers[0].id).toBe('sticker-1');
    });

    it('should export dock zones for a canvas', () => {
      const zone1 = createTestDockZone('zone-1', 'canvas-1');
      const zone2 = createTestDockZone('zone-2', 'canvas-2');

      useStickerStore.getState().addDockZone(zone1);
      useStickerStore.getState().addDockZone(zone2);

      const exported = useStickerStore.getState().exportStickers('canvas-1');

      expect(exported.dockZones).toHaveLength(1);
      expect(exported.dockZones[0].id).toBe('zone-1');
    });

    it('should export docked widgets for canvas zones', () => {
      const zone1 = createTestDockZone('zone-1', 'canvas-1');
      useStickerStore.getState().addDockZone(zone1);
      useStickerStore.getState().dockWidget('widget-1', 'zone-1');

      const exported = useStickerStore.getState().exportStickers('canvas-1');

      expect(exported.dockedWidgets).toHaveLength(1);
      expect(exported.dockedWidgets[0].widgetInstanceId).toBe('widget-1');
    });

    it('should not export docked widgets from other canvases', () => {
      const zone1 = createTestDockZone('zone-1', 'canvas-1');
      const zone2 = createTestDockZone('zone-2', 'canvas-2');
      useStickerStore.getState().addDockZone(zone1);
      useStickerStore.getState().addDockZone(zone2);
      useStickerStore.getState().dockWidget('widget-1', 'zone-1');
      useStickerStore.getState().dockWidget('widget-2', 'zone-2');

      const exported = useStickerStore.getState().exportStickers('canvas-1');

      expect(exported.dockedWidgets).toHaveLength(1);
      expect(exported.dockedWidgets[0].dockZoneId).toBe('zone-1');
    });

    it('should import stickers', () => {
      const sticker = createTestSticker('sticker-1', 'canvas-1');
      const data = {
        stickers: [sticker],
        dockZones: [],
        dockedWidgets: [],
      };

      useStickerStore.getState().importStickers(data);

      const imported = useStickerStore.getState().getSticker('sticker-1');
      expect(imported).toEqual(sticker);
    });

    it('should import dock zones', () => {
      const zone = createTestDockZone('zone-1', 'canvas-1');
      const data = {
        stickers: [],
        dockZones: [zone],
        dockedWidgets: [],
      };

      useStickerStore.getState().importStickers(data);

      const imported = useStickerStore.getState().getDockZone('zone-1');
      expect(imported).toEqual(zone);
    });

    it('should import docked widgets', () => {
      const zone = createTestDockZone('zone-1', 'canvas-1');
      const dockedWidget: DockedWidgetState = {
        widgetInstanceId: 'widget-1',
        dockZoneId: 'zone-1',
        dockPosition: 0,
        originalPosition: { x: 100, y: 200 },
        originalSize: { width: 300, height: 200 },
      };
      const data = {
        stickers: [],
        dockZones: [zone],
        dockedWidgets: [dockedWidget],
      };

      useStickerStore.getState().importStickers(data);

      const imported = useStickerStore.getState().getDockedWidgetState('widget-1');
      expect(imported).toEqual(dockedWidget);
    });

    it('should preserve data in export/import round-trip', () => {
      const sticker = createTestSticker('sticker-1', 'canvas-1');
      const zone = createTestDockZone('zone-1', 'canvas-1');
      useStickerStore.getState().addSticker(sticker);
      useStickerStore.getState().addDockZone(zone);
      useStickerStore.getState().dockWidget('widget-1', 'zone-1');

      const exported = useStickerStore.getState().exportStickers('canvas-1');

      // Clear and re-import
      useStickerStore.getState().clearStickers('canvas-1');
      useStickerStore.getState().clearDockZones('canvas-1');
      useStickerStore.getState().importStickers(exported);

      const importedSticker = useStickerStore.getState().getSticker('sticker-1');
      const importedZone = useStickerStore.getState().getDockZone('zone-1');
      const importedWidget = useStickerStore.getState().getDockedWidgetState('widget-1');

      expect(importedSticker).toEqual(sticker);
      expect(importedZone).toBeDefined();
      expect(importedWidget).toBeDefined();
    });
  });

  // ==================
  // Dock Config Management Tests
  // ==================

  describe('Dock Config Management', () => {
    const createTestDockZone = (id: string, canvasId: string): DockZone => ({
      id,
      canvasId,
      type: 'sidebar',
      name: `Dock Zone ${id}`,
      position: { x: 20, y: 100 },
      width: 300,
      height: 400,
      dockedWidgetIds: [],
      layout: 'vertical',
      gap: 8,
      padding: 8,
      acceptsDrops: true,
      zIndex: 1,
      visible: true,
    });

    it('should save dock configuration', () => {
      const zone = createTestDockZone('zone-1', 'canvas-1');
      useStickerStore.getState().addDockZone(zone);

      const config = useStickerStore.getState().saveDockConfig(
        'My Config',
        'canvas-1',
        'Test description',
        ['tag1', 'tag2']
      );

      expect(config.name).toBe('My Config');
      expect(config.description).toBe('Test description');
      expect(config.tags).toEqual(['tag1', 'tag2']);
      expect(config.zones).toHaveLength(1);
      expect(config.isFavorite).toBe(false);
    });

    it('should include all zones in saved config', () => {
      const zone1 = createTestDockZone('zone-1', 'canvas-1');
      const zone2 = createTestDockZone('zone-2', 'canvas-1');
      useStickerStore.getState().addDockZone(zone1);
      useStickerStore.getState().addDockZone(zone2);

      const config = useStickerStore.getState().saveDockConfig('My Config', 'canvas-1');

      expect(config.zones).toHaveLength(2);
    });

    it('should not include zones from other canvases', () => {
      const zone1 = createTestDockZone('zone-1', 'canvas-1');
      const zone2 = createTestDockZone('zone-2', 'canvas-2');
      useStickerStore.getState().addDockZone(zone1);
      useStickerStore.getState().addDockZone(zone2);

      const config = useStickerStore.getState().saveDockConfig('My Config', 'canvas-1');

      expect(config.zones).toHaveLength(1);
    });

    it('should load dock configuration', () => {
      const zone = createTestDockZone('zone-1', 'canvas-1');
      useStickerStore.getState().addDockZone(zone);

      const config = useStickerStore.getState().saveDockConfig('My Config', 'canvas-1');

      // Clear zones and reload
      useStickerStore.getState().clearDockZones('canvas-1');
      useStickerStore.getState().loadDockConfig(config.id, 'canvas-2', { width: 1920, height: 1080 });

      const zones = useStickerStore.getState().getDockZonesByCanvas('canvas-2');
      expect(zones).toHaveLength(1);
      expect(zones[0].name).toBe('Dock Zone zone-1');
    });

    it('should not load non-existent config', () => {
      useStickerStore.getState().loadDockConfig('non-existent', 'canvas-1', { width: 1920, height: 1080 });

      const zones = useStickerStore.getState().getDockZones();
      expect(zones).toHaveLength(0);
    });

    it('should update dock configuration', () => {
      const zone = createTestDockZone('zone-1', 'canvas-1');
      useStickerStore.getState().addDockZone(zone);

      const config = useStickerStore.getState().saveDockConfig('My Config', 'canvas-1');
      const originalUpdatedAt = config.updatedAt;

      useStickerStore.getState().updateDockConfig(config.id, {
        name: 'Updated Config',
        description: 'Updated description',
      });

      const configs = useStickerStore.getState().getSavedDockConfigs();
      const updated = configs.find((c) => c.id === config.id);

      expect(updated?.name).toBe('Updated Config');
      expect(updated?.description).toBe('Updated description');
      expect(updated?.updatedAt).toBeGreaterThanOrEqual(originalUpdatedAt);
    });

    it('should delete dock configuration', () => {
      const zone = createTestDockZone('zone-1', 'canvas-1');
      useStickerStore.getState().addDockZone(zone);

      const config = useStickerStore.getState().saveDockConfig('My Config', 'canvas-1');

      useStickerStore.getState().deleteDockConfig(config.id);

      const configs = useStickerStore.getState().getSavedDockConfigs();
      expect(configs).toHaveLength(0);
    });

    it('should get all saved dock configs', () => {
      const zone = createTestDockZone('zone-1', 'canvas-1');
      useStickerStore.getState().addDockZone(zone);

      useStickerStore.getState().saveDockConfig('Config 1', 'canvas-1');
      useStickerStore.getState().saveDockConfig('Config 2', 'canvas-1');

      const configs = useStickerStore.getState().getSavedDockConfigs();
      expect(configs).toHaveLength(2);
    });

    it('should toggle dock config favorite', () => {
      const zone = createTestDockZone('zone-1', 'canvas-1');
      useStickerStore.getState().addDockZone(zone);

      const config = useStickerStore.getState().saveDockConfig('My Config', 'canvas-1');
      expect(config.isFavorite).toBe(false);

      useStickerStore.getState().toggleDockConfigFavorite(config.id);

      const configs = useStickerStore.getState().getSavedDockConfigs();
      const updated = configs.find((c) => c.id === config.id);
      expect(updated?.isFavorite).toBe(true);

      useStickerStore.getState().toggleDockConfigFavorite(config.id);

      const configs2 = useStickerStore.getState().getSavedDockConfigs();
      const updated2 = configs2.find((c) => c.id === config.id);
      expect(updated2?.isFavorite).toBe(false);
    });
  });

  // ==================
  // Tab Management Tests
  // ==================

  describe('Tab Management', () => {
    const createTestDockZone = (id: string): DockZone => ({
      id,
      canvasId: 'canvas-1',
      type: 'panel',
      name: `Dock Zone ${id}`,
      position: { x: 20, y: 100 },
      width: 300,
      height: 400,
      dockedWidgetIds: [],
      layout: 'tabs',
      gap: 8,
      padding: 8,
      acceptsDrops: true,
      zIndex: 1,
      visible: true,
      tabLabels: ['Tab 1', 'Tab 2'],
    });

    it('should set tab label', () => {
      const zone = createTestDockZone('zone-1');
      useStickerStore.getState().addDockZone(zone);

      useStickerStore.getState().setTabLabel('zone-1', 0, 'Custom Tab');

      const updated = useStickerStore.getState().getDockZone('zone-1');
      expect(updated?.tabLabels?.[0]).toBe('Custom Tab');
    });

    it('should extend tab labels array if needed', () => {
      const zone = createTestDockZone('zone-1');
      useStickerStore.getState().addDockZone(zone);

      useStickerStore.getState().setTabLabel('zone-1', 5, 'New Tab');

      const updated = useStickerStore.getState().getDockZone('zone-1');
      expect(updated?.tabLabels).toHaveLength(6);
      expect(updated?.tabLabels?.[5]).toBe('New Tab');
    });

    it('should not update non-existent zone tabs', () => {
      const stateBefore = useStickerStore.getState();
      useStickerStore.getState().setTabLabel('non-existent', 0, 'Test');
      const stateAfter = useStickerStore.getState();

      expect(stateBefore).toBe(stateAfter);
    });

    it('should set active tab', () => {
      const zone = createTestDockZone('zone-1');
      useStickerStore.getState().addDockZone(zone);

      useStickerStore.getState().setActiveTab('zone-1', 1);

      const updated = useStickerStore.getState().getDockZone('zone-1');
      expect(updated?.activeTab).toBe(1);
    });

    it('should not set active tab on non-existent zone', () => {
      const stateBefore = useStickerStore.getState();
      useStickerStore.getState().setActiveTab('non-existent', 0);
      const stateAfter = useStickerStore.getState();

      expect(stateBefore).toBe(stateAfter);
    });

    it('should rename dock zone', () => {
      const zone = createTestDockZone('zone-1');
      useStickerStore.getState().addDockZone(zone);

      useStickerStore.getState().renameDockZone('zone-1', 'Renamed Zone');

      const updated = useStickerStore.getState().getDockZone('zone-1');
      expect(updated?.name).toBe('Renamed Zone');
    });

    it('should not rename non-existent zone', () => {
      const stateBefore = useStickerStore.getState();
      useStickerStore.getState().renameDockZone('non-existent', 'Test');
      const stateAfter = useStickerStore.getState();

      expect(stateBefore).toBe(stateAfter);
    });
  });

  // ==================
  // Dock Zone Creation Tests
  // ==================

  describe('Dock Zone Creation', () => {
    it('should create dock zone with minimal options', () => {
      const zone = useStickerStore.getState().createDockZone('canvas-1', 'New Zone');

      expect(zone.id).toBeDefined();
      expect(zone.canvasId).toBe('canvas-1');
      expect(zone.name).toBe('New Zone');
      expect(zone.type).toBe('sidebar');
      expect(zone.layout).toBe('vertical');
      expect(zone.dockedWidgetIds).toEqual([]);
    });

    it('should create dock zone with custom options', () => {
      const zone = useStickerStore.getState().createDockZone('canvas-1', 'Custom Zone', {
        type: 'panel',
        position: { x: 50, y: 200 },
        width: 400,
        height: 500,
        layout: 'tabs',
        background: '#000000',
      });

      expect(zone.type).toBe('panel');
      expect(zone.position).toEqual({ x: 50, y: 200 });
      expect(zone.width).toBe(400);
      expect(zone.height).toBe(500);
      expect(zone.layout).toBe('tabs');
      expect(zone.background).toBe('#000000');
    });

    it('should add created zone to store', () => {
      const zone = useStickerStore.getState().createDockZone('canvas-1', 'New Zone');

      const retrieved = useStickerStore.getState().getDockZone(zone.id);
      expect(retrieved).toEqual(zone);
    });

    it('should duplicate dock zone', () => {
      const original = useStickerStore.getState().createDockZone('canvas-1', 'Original Zone', {
        position: { x: 100, y: 100 },
        background: '#ff0000',
      });

      const duplicate = useStickerStore.getState().duplicateDockZone(original.id);

      expect(duplicate).toBeDefined();
      expect(duplicate?.id).not.toBe(original.id);
      expect(duplicate?.name).toBe('Original Zone (Copy)');
      expect(duplicate?.canvasId).toBe(original.canvasId);
      expect(duplicate?.background).toBe(original.background);
      expect(duplicate?.dockedWidgetIds).toEqual([]);
    });

    it('should offset duplicate zone position', () => {
      const original = useStickerStore.getState().createDockZone('canvas-1', 'Original Zone', {
        position: { x: 100, y: 100 },
      });

      const duplicate = useStickerStore.getState().duplicateDockZone(original.id);

      expect(duplicate?.position).toEqual({ x: 130, y: 130 });
    });

    it('should not duplicate non-existent zone', () => {
      const result = useStickerStore.getState().duplicateDockZone('non-existent');
      expect(result).toBeNull();
    });

    it('should not copy docked widgets when duplicating', () => {
      const original = useStickerStore.getState().createDockZone('canvas-1', 'Original Zone');
      useStickerStore.getState().dockWidget('widget-1', original.id);

      const duplicate = useStickerStore.getState().duplicateDockZone(original.id);

      expect(duplicate?.dockedWidgetIds).toEqual([]);
      expect(useStickerStore.getState().getWidgetsInZone(duplicate!.id)).toHaveLength(0);
    });

    it('should add duplicate to store', () => {
      const original = useStickerStore.getState().createDockZone('canvas-1', 'Original Zone');
      const duplicate = useStickerStore.getState().duplicateDockZone(original.id);

      const zones = useStickerStore.getState().getDockZones();
      expect(zones).toHaveLength(2);
      expect(zones.some((z) => z.id === duplicate?.id)).toBe(true);
    });
  });

  // ==================
  // Edge Cases and Complex Scenarios
  // ==================

  describe('Edge Cases', () => {
    it('should handle empty export', () => {
      const exported = useStickerStore.getState().exportStickers('canvas-1');

      expect(exported.stickers).toEqual([]);
      expect(exported.dockZones).toEqual([]);
      expect(exported.dockedWidgets).toEqual([]);
    });

    it('should handle empty import', () => {
      const data = {
        stickers: [],
        dockZones: [],
        dockedWidgets: [],
      };

      expect(() => {
        useStickerStore.getState().importStickers(data);
      }).not.toThrow();
    });

    it('should maintain Map integrity after multiple operations', () => {
      const sticker1: StickerInstance = {
        id: 'sticker-1',
        canvasId: 'canvas-1',
        name: 'Sticker 1',
        mediaType: 'image',
        mediaSrc: '/test.png',
        position: { x: 0, y: 0 },
        width: 64,
        height: 64,
        rotation: 0,
        zIndex: 1,
        clickBehavior: 'none',
      };

      useStickerStore.getState().addSticker(sticker1);
      useStickerStore.getState().updateSticker('sticker-1', { name: 'Updated' });
      useStickerStore.getState().removeSticker('sticker-1');
      useStickerStore.getState().addSticker(sticker1);

      const result = useStickerStore.getState().getSticker('sticker-1');
      expect(result).toBeDefined();
      expect(result?.id).toBe('sticker-1');
    });

    it('should handle zone with undefined position in duplicate', () => {
      const zone: DockZone = {
        id: 'zone-1',
        canvasId: 'canvas-1',
        type: 'sidebar',
        name: 'Test Zone',
        width: 300,
        height: 400,
        dockedWidgetIds: [],
        layout: 'vertical',
        gap: 8,
        padding: 8,
        acceptsDrops: true,
        zIndex: 1,
        visible: true,
      };

      useStickerStore.getState().addDockZone(zone);
      const duplicate = useStickerStore.getState().duplicateDockZone('zone-1');

      expect(duplicate?.position).toBeUndefined();
    });

    it('should handle docking with default originalState', () => {
      const zone: DockZone = {
        id: 'zone-1',
        canvasId: 'canvas-1',
        type: 'sidebar',
        name: 'Test Zone',
        position: { x: 20, y: 100 },
        width: 300,
        height: 400,
        dockedWidgetIds: [],
        layout: 'vertical',
        gap: 8,
        padding: 8,
        acceptsDrops: true,
        zIndex: 1,
        visible: true,
      };

      useStickerStore.getState().addDockZone(zone);
      useStickerStore.getState().dockWidget('widget-1', 'zone-1');

      const dockedState = useStickerStore.getState().getDockedWidgetState('widget-1');
      expect(dockedState?.originalPosition).toEqual({ x: 0, y: 0 });
      expect(dockedState?.originalSize).toEqual({ width: 300, height: 200 });
    });

    it('should handle multiple zones reaching max capacity', () => {
      const zone1: DockZone = {
        id: 'zone-1',
        canvasId: 'canvas-1',
        type: 'sidebar',
        name: 'Zone 1',
        position: { x: 20, y: 100 },
        width: 300,
        height: 400,
        dockedWidgetIds: [],
        layout: 'vertical',
        maxWidgets: 1,
        gap: 8,
        padding: 8,
        acceptsDrops: true,
        zIndex: 1,
        visible: true,
      };

      const zone2: DockZone = {
        ...zone1,
        id: 'zone-2',
        name: 'Zone 2',
      };

      useStickerStore.getState().addDockZone(zone1);
      useStickerStore.getState().addDockZone(zone2);

      useStickerStore.getState().dockWidget('widget-1', 'zone-1');
      useStickerStore.getState().dockWidget('widget-2', 'zone-1'); // Should fail
      useStickerStore.getState().dockWidget('widget-2', 'zone-2'); // Should succeed

      expect(useStickerStore.getState().isWidgetDocked('widget-1')).toBe(true);
      expect(useStickerStore.getState().isWidgetDocked('widget-2')).toBe(true);
      expect(useStickerStore.getState().getDockedWidgetState('widget-1')?.dockZoneId).toBe('zone-1');
      expect(useStickerStore.getState().getDockedWidgetState('widget-2')?.dockZoneId).toBe('zone-2');
    });

    it('should generate unique IDs for dock zones', () => {
      const zone1 = useStickerStore.getState().createDockZone('canvas-1', 'Zone 1');
      const zone2 = useStickerStore.getState().createDockZone('canvas-1', 'Zone 2');

      expect(zone1.id).not.toBe(zone2.id);
      expect(zone1.id).toContain('dock-canvas-1-');
      expect(zone2.id).toContain('dock-canvas-1-');
    });

    it('should preserve zone properties when converting to template', () => {
      const zone = useStickerStore.getState().createDockZone('canvas-1', 'Test Zone', {
        type: 'panel',
        layout: 'tabs',
        gridColumns: 3,
        gap: 16,
        padding: 12,
        tabLabels: ['Tab A', 'Tab B'],
        background: '#ff0000',
        border: '1px solid #000',
        borderRadius: 8,
      });

      const config = useStickerStore.getState().saveDockConfig('Test Config', 'canvas-1');
      const template = config.zones[0];

      expect(template.type).toBe('panel');
      expect(template.layout).toBe('tabs');
      expect(template.gridColumns).toBe(3);
      expect(template.gap).toBe(16);
      expect(template.padding).toBe(12);
      expect(template.tabLabels).toEqual(['Tab A', 'Tab B']);
      expect(template.background).toBe('#ff0000');
      expect(template.border).toBe('1px solid #000');
      expect(template.borderRadius).toBe(8);
    });
  });
});
