/**
 * StickerNest v2 - useCanvasExtendedStore Tests
 * Comprehensive unit tests for the Canvas Extended Store including:
 * - Multi-canvas support
 * - Layer management
 * - Group operations
 * - Widget locking
 * - Canvas resize/scaling
 * - Action history
 * - Canvas lock state (V3)
 * - Canvas scale operations (V3)
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { useCanvasExtendedStore } from '../useCanvasExtendedStore';
import type {
  CanvasExtended,
  CanvasLayer,
  WidgetGroup,
  CanvasBackground,
  CanvasAction,
} from '../../types/domain';

// Mock crypto.randomUUID for predictable IDs
const mockIds: string[] = [];
let mockIdIndex = 0;

const setupMockIds = (count: number) => {
  mockIds.length = 0;
  mockIdIndex = 0;
  for (let i = 0; i < count; i++) {
    mockIds.push(`mock-id-${i}`);
  }
};

const getMockId = () => {
  if (mockIdIndex >= mockIds.length) {
    return `mock-id-${mockIdIndex++}`;
  }
  return mockIds[mockIdIndex++];
};

describe('useCanvasExtendedStore', () => {
  // Store original crypto.randomUUID
  const originalRandomUUID = crypto.randomUUID;

  beforeEach(() => {
    // Mock crypto.randomUUID
    setupMockIds(100);
    crypto.randomUUID = vi.fn(() => getMockId());

    // Reset store state before each test
    useCanvasExtendedStore.setState({
      canvases: new Map(),
      activeCanvasId: null,
      layers: new Map(),
      activeLayerId: null,
      groups: new Map(),
      activeGroupId: null,
      lockedWidgetIds: new Set(),
      canvasDimensions: { width: 1920, height: 1080 },
      originalDimensions: null,
      actionHistory: {
        past: [],
        future: [],
        maxSize: 100,
        isBatching: false,
        currentBatch: [],
      },
      canvasLock: {
        isLocked: false,
        lockReason: undefined,
        lockedBy: undefined,
        lockedAt: undefined,
      },
      canvasScale: {
        scale: 1,
        minScale: 0.1,
        maxScale: 5,
        scaleWidgets: true,
        scaleOrigin: { x: 0.5, y: 0.5 },
      },
    });
  });

  afterEach(() => {
    // Restore original crypto.randomUUID
    crypto.randomUUID = originalRandomUUID;
    vi.restoreAllMocks();
  });

  describe('Initial State', () => {
    it('should have correct initial state', () => {
      const state = useCanvasExtendedStore.getState();

      expect(state.canvases.size).toBe(0);
      expect(state.activeCanvasId).toBeNull();
      expect(state.layers.size).toBe(0);
      expect(state.activeLayerId).toBeNull();
      expect(state.groups.size).toBe(0);
      expect(state.activeGroupId).toBeNull();
      expect(state.lockedWidgetIds.size).toBe(0);
      expect(state.canvasDimensions).toEqual({ width: 1920, height: 1080 });
      expect(state.originalDimensions).toBeNull();
      expect(state.actionHistory.past).toEqual([]);
      expect(state.actionHistory.future).toEqual([]);
      expect(state.canvasLock.isLocked).toBe(false);
      expect(state.canvasScale.scale).toBe(1);
    });
  });

  describe('Multi-Canvas - Create and Delete', () => {
    it('should create a new canvas with default dimensions', () => {
      const { createCanvas } = useCanvasExtendedStore.getState();

      const canvas = createCanvas('My Canvas');

      expect(canvas.id).toBe('mock-id-0');
      expect(canvas.name).toBe('My Canvas');
      expect(canvas.width).toBe(1920);
      expect(canvas.height).toBe(1080);
      expect(canvas.visibility).toBe('private');
      expect(canvas.order).toBe(0);
      expect(useCanvasExtendedStore.getState().activeCanvasId).toBe('mock-id-0');
    });

    it('should create a canvas with custom dimensions', () => {
      const { createCanvas } = useCanvasExtendedStore.getState();

      const canvas = createCanvas('Custom Canvas', 800, 600);

      expect(canvas.width).toBe(800);
      expect(canvas.height).toBe(600);
    });

    it('should create a default layer when creating a canvas', () => {
      const { createCanvas } = useCanvasExtendedStore.getState();

      createCanvas('My Canvas');

      const layers = useCanvasExtendedStore.getState().layers;
      expect(layers.size).toBe(1);
      const layer = Array.from(layers.values())[0];
      expect(layer.name).toBe('Background');
    });

    it('should set canvas as active when created', () => {
      const { createCanvas } = useCanvasExtendedStore.getState();

      const canvas = createCanvas('My Canvas');

      expect(useCanvasExtendedStore.getState().activeCanvasId).toBe(canvas.id);
    });

    it('should delete a canvas', () => {
      const { createCanvas, deleteCanvas } = useCanvasExtendedStore.getState();

      const canvas = createCanvas('Canvas 1');
      deleteCanvas(canvas.id);

      expect(useCanvasExtendedStore.getState().canvases.size).toBe(0);
      expect(useCanvasExtendedStore.getState().activeCanvasId).toBeNull();
    });

    it('should switch active canvas when deleting active canvas', () => {
      const { createCanvas, deleteCanvas } = useCanvasExtendedStore.getState();

      const canvas1 = createCanvas('Canvas 1');
      const canvas2 = createCanvas('Canvas 2');

      deleteCanvas(canvas2.id);

      expect(useCanvasExtendedStore.getState().activeCanvasId).toBe(canvas1.id);
    });

    it('should set activeCanvasId to null when deleting the last canvas', () => {
      const { createCanvas, deleteCanvas } = useCanvasExtendedStore.getState();

      const canvas = createCanvas('Canvas 1');
      deleteCanvas(canvas.id);

      expect(useCanvasExtendedStore.getState().activeCanvasId).toBeNull();
    });

    it('should assign order to canvases', () => {
      const { createCanvas } = useCanvasExtendedStore.getState();

      const canvas1 = createCanvas('Canvas 1');
      const canvas2 = createCanvas('Canvas 2');
      const canvas3 = createCanvas('Canvas 3');

      expect(canvas1.order).toBe(0);
      expect(canvas2.order).toBe(1);
      expect(canvas3.order).toBe(2);
    });
  });

  describe('Multi-Canvas - Operations', () => {
    it('should switch to an existing canvas', () => {
      const { createCanvas, switchCanvas } = useCanvasExtendedStore.getState();

      const canvas1 = createCanvas('Canvas 1');
      const canvas2 = createCanvas('Canvas 2');

      switchCanvas(canvas1.id);

      expect(useCanvasExtendedStore.getState().activeCanvasId).toBe(canvas1.id);
    });

    it('should not switch to a non-existent canvas', () => {
      const { createCanvas, switchCanvas } = useCanvasExtendedStore.getState();

      const canvas = createCanvas('Canvas 1');
      const currentActiveId = useCanvasExtendedStore.getState().activeCanvasId;

      switchCanvas('non-existent-id');

      expect(useCanvasExtendedStore.getState().activeCanvasId).toBe(currentActiveId);
    });

    it('should update canvas properties', () => {
      const { createCanvas, updateCanvas } = useCanvasExtendedStore.getState();

      const canvas = createCanvas('Canvas 1');
      updateCanvas(canvas.id, { name: 'Updated Canvas', description: 'New description' });

      const updated = useCanvasExtendedStore.getState().canvases.get(canvas.id);
      expect(updated?.name).toBe('Updated Canvas');
      expect(updated?.description).toBe('New description');
    });

    it('should not update non-existent canvas', () => {
      const { updateCanvas } = useCanvasExtendedStore.getState();

      updateCanvas('non-existent-id', { name: 'Updated' });

      expect(useCanvasExtendedStore.getState().canvases.size).toBe(0);
    });

    it('should get canvas by ID', () => {
      const { createCanvas, getCanvas } = useCanvasExtendedStore.getState();

      const canvas = createCanvas('Canvas 1');
      const retrieved = getCanvas(canvas.id);

      expect(retrieved).toBeDefined();
      expect(retrieved?.id).toBe(canvas.id);
      expect(retrieved?.name).toBe('Canvas 1');
    });

    it('should return undefined for non-existent canvas', () => {
      const { getCanvas } = useCanvasExtendedStore.getState();

      const retrieved = getCanvas('non-existent-id');

      expect(retrieved).toBeUndefined();
    });

    it('should get all canvases sorted by order', () => {
      const { createCanvas, getCanvases } = useCanvasExtendedStore.getState();

      createCanvas('Canvas A');
      createCanvas('Canvas B');
      createCanvas('Canvas C');

      const canvases = getCanvases();

      expect(canvases).toHaveLength(3);
      expect(canvases[0].order).toBe(0);
      expect(canvases[1].order).toBe(1);
      expect(canvases[2].order).toBe(2);
    });

    it('should duplicate a canvas', () => {
      const { createCanvas, duplicateCanvas } = useCanvasExtendedStore.getState();

      const original = createCanvas('Original Canvas', 800, 600);
      const duplicate = duplicateCanvas(original.id);

      expect(duplicate.name).toBe('Original Canvas (copy)');
      expect(duplicate.width).toBe(800);
      expect(duplicate.height).toBe(600);
      expect(duplicate.id).not.toBe(original.id);
      expect(useCanvasExtendedStore.getState().canvases.size).toBe(2);
    });

    it('should throw error when duplicating non-existent canvas', () => {
      const { duplicateCanvas } = useCanvasExtendedStore.getState();

      expect(() => duplicateCanvas('non-existent-id')).toThrow('Canvas non-existent-id not found');
    });

    it('should set canvas background', () => {
      const { createCanvas, setCanvasBackground } = useCanvasExtendedStore.getState();

      const canvas = createCanvas('Canvas 1');
      const background: CanvasBackground = {
        type: 'gradient',
        gradient: {
          type: 'linear',
          angle: 45,
          stops: [
            { offset: 0, color: '#ff0000' },
            { offset: 1, color: '#0000ff' },
          ],
        },
      };

      setCanvasBackground(canvas.id, background);

      const updated = useCanvasExtendedStore.getState().canvases.get(canvas.id);
      expect(updated?.background.type).toBe('gradient');
      expect(updated?.background.gradient?.type).toBe('linear');
    });

    it('should not set background for non-existent canvas', () => {
      const { setCanvasBackground } = useCanvasExtendedStore.getState();

      const background: CanvasBackground = {
        type: 'color',
        color: '#ff0000',
      };

      setCanvasBackground('non-existent-id', background);

      expect(useCanvasExtendedStore.getState().canvases.size).toBe(0);
    });
  });

  describe('Layers - Create and Delete', () => {
    it('should create a layer with auto-generated name', () => {
      const { createCanvas, createLayer } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const layer = createLayer();

      expect(layer.name).toBe('Layer 2'); // Background is Layer 1
      expect(layer.visible).toBe(true);
      expect(layer.locked).toBe(false);
      expect(layer.opacity).toBe(1);
    });

    it('should create a layer with custom name', () => {
      const { createCanvas, createLayer } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const layer = createLayer('Custom Layer');

      expect(layer.name).toBe('Custom Layer');
    });

    it('should assign increasing order to layers', () => {
      const { createCanvas, createLayer } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const layer1 = createLayer('Layer 1');
      const layer2 = createLayer('Layer 2');

      expect(layer1.order).toBeLessThan(layer2.order);
    });

    it('should set created layer as active', () => {
      const { createCanvas, createLayer } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const layer = createLayer();

      expect(useCanvasExtendedStore.getState().activeLayerId).toBe(layer.id);
    });

    it('should delete a layer', () => {
      const { createCanvas, createLayer, deleteLayer } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const layer = createLayer();
      deleteLayer(layer.id);

      expect(useCanvasExtendedStore.getState().layers.get(layer.id)).toBeUndefined();
    });

    it('should switch active layer when deleting active layer', () => {
      const { createCanvas, createLayer, deleteLayer } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const defaultLayer = Array.from(useCanvasExtendedStore.getState().layers.values())[0];
      const layer = createLayer();

      deleteLayer(layer.id);

      expect(useCanvasExtendedStore.getState().activeLayerId).toBe(defaultLayer.id);
    });

    it('should set activeLayerId to null when deleting the last layer', () => {
      const { createCanvas, getLayers, deleteLayer } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const layers = getLayers();

      layers.forEach((layer) => deleteLayer(layer.id));

      expect(useCanvasExtendedStore.getState().activeLayerId).toBeNull();
    });
  });

  describe('Layers - Operations', () => {
    it('should update layer properties', () => {
      const { createCanvas, createLayer, updateLayer } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const layer = createLayer();

      updateLayer(layer.id, { name: 'Updated Layer', opacity: 0.5 });

      const updated = useCanvasExtendedStore.getState().layers.get(layer.id);
      expect(updated?.name).toBe('Updated Layer');
      expect(updated?.opacity).toBe(0.5);
    });

    it('should not update non-existent layer', () => {
      const { updateLayer } = useCanvasExtendedStore.getState();

      updateLayer('non-existent-id', { name: 'Updated' });

      expect(useCanvasExtendedStore.getState().layers.size).toBe(0);
    });

    it('should set active layer', () => {
      const { createCanvas, createLayer, setActiveLayer } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const layer1 = createLayer();
      const layer2 = createLayer();

      setActiveLayer(layer1.id);

      expect(useCanvasExtendedStore.getState().activeLayerId).toBe(layer1.id);
    });

    it('should set active layer to null', () => {
      const { createCanvas, createLayer, setActiveLayer } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      createLayer();

      setActiveLayer(null);

      expect(useCanvasExtendedStore.getState().activeLayerId).toBeNull();
    });

    it('should get layer by ID', () => {
      const { createCanvas, createLayer, getLayer } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const layer = createLayer();
      const retrieved = getLayer(layer.id);

      expect(retrieved).toBeDefined();
      expect(retrieved?.id).toBe(layer.id);
    });

    it('should get layers for active canvas sorted by order', () => {
      const { createCanvas, createLayer, getLayers } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      createLayer('Layer A');
      createLayer('Layer B');

      const layers = getLayers();

      expect(layers.length).toBeGreaterThan(0);
      // Verify descending order (higher order = on top)
      for (let i = 0; i < layers.length - 1; i++) {
        expect(layers[i].order).toBeGreaterThanOrEqual(layers[i + 1].order);
      }
    });

    it('should only get layers for active canvas', () => {
      const { createCanvas, createLayer, switchCanvas, getLayers } = useCanvasExtendedStore.getState();

      const canvas1 = createCanvas('Canvas 1');
      createLayer('Layer A');

      const canvas2 = createCanvas('Canvas 2');
      createLayer('Layer B');

      switchCanvas(canvas1.id);
      const layers = getLayers();

      expect(layers.every((l) => l.canvasId === canvas1.id)).toBe(true);
    });

    it('should toggle layer visibility', () => {
      const { createCanvas, createLayer, toggleLayerVisibility } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const layer = createLayer();

      toggleLayerVisibility(layer.id);

      let updated = useCanvasExtendedStore.getState().layers.get(layer.id);
      expect(updated?.visible).toBe(false);

      toggleLayerVisibility(layer.id);

      updated = useCanvasExtendedStore.getState().layers.get(layer.id);
      expect(updated?.visible).toBe(true);
    });

    it('should toggle layer lock', () => {
      const { createCanvas, createLayer, toggleLayerLock } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const layer = createLayer();

      toggleLayerLock(layer.id);

      let updated = useCanvasExtendedStore.getState().layers.get(layer.id);
      expect(updated?.locked).toBe(true);

      toggleLayerLock(layer.id);

      updated = useCanvasExtendedStore.getState().layers.get(layer.id);
      expect(updated?.locked).toBe(false);
    });
  });

  describe('Layers - Order Management', () => {
    it('should move layer up', () => {
      const { createCanvas, createLayer, moveLayerUp, getLayers } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const layer1 = createLayer('Layer 1');
      const layer2 = createLayer('Layer 2');

      const initialLayers = getLayers();
      const layer2Index = initialLayers.findIndex((l) => l.id === layer2.id);
      const layer2Order = initialLayers[layer2Index].order;
      const layer1Order = initialLayers[layer2Index + 1].order;

      moveLayerUp(layer1.id);

      const updatedLayers = getLayers();
      const newLayer1 = updatedLayers.find((l) => l.id === layer1.id);
      const newLayer2 = updatedLayers.find((l) => l.id === layer2.id);

      expect(newLayer1?.order).toBe(layer2Order);
      expect(newLayer2?.order).toBe(layer1Order);
    });

    it('should not move top layer up', () => {
      const { createCanvas, createLayer, moveLayerUp, getLayers } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      createLayer('Layer 1');
      const layer2 = createLayer('Layer 2');

      const initialLayers = getLayers();
      const topLayer = initialLayers[0];
      const topLayerOrder = topLayer.order;

      moveLayerUp(topLayer.id);

      const updatedLayers = getLayers();
      const stillTopLayer = updatedLayers[0];

      expect(stillTopLayer.order).toBe(topLayerOrder);
    });

    it('should move layer down', () => {
      const { createCanvas, createLayer, moveLayerDown, getLayers } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const layer1 = createLayer('Layer 1');
      const layer2 = createLayer('Layer 2');

      const initialLayers = getLayers();
      const layer2Index = initialLayers.findIndex((l) => l.id === layer2.id);
      const layer2Order = initialLayers[layer2Index].order;
      const layer1Order = initialLayers[layer2Index + 1].order;

      moveLayerDown(layer2.id);

      const updatedLayers = getLayers();
      const newLayer1 = updatedLayers.find((l) => l.id === layer1.id);
      const newLayer2 = updatedLayers.find((l) => l.id === layer2.id);

      expect(newLayer1?.order).toBe(layer2Order);
      expect(newLayer2?.order).toBe(layer1Order);
    });

    it('should not move bottom layer down', () => {
      const { createCanvas, createLayer, moveLayerDown, getLayers } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      createLayer('Layer 1');
      createLayer('Layer 2');

      const initialLayers = getLayers();
      const bottomLayer = initialLayers[initialLayers.length - 1];
      const bottomLayerOrder = bottomLayer.order;

      moveLayerDown(bottomLayer.id);

      const updatedLayers = getLayers();
      const stillBottomLayer = updatedLayers[updatedLayers.length - 1];

      expect(stillBottomLayer.order).toBe(bottomLayerOrder);
    });
  });

  describe('Groups - Create and Delete', () => {
    it('should create a group with widget IDs', () => {
      const { createCanvas, createGroup } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const group = createGroup(['widget-1', 'widget-2'], 'My Group');

      expect(group.name).toBe('My Group');
      expect(group.widgetIds).toEqual(['widget-1', 'widget-2']);
      expect(group.locked).toBe(false);
      expect(group.visible).toBe(true);
    });

    it('should create a group with auto-generated name', () => {
      const { createCanvas, createGroup } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const group = createGroup(['widget-1', 'widget-2']);

      expect(group.name).toBe('Group 1');
    });

    it('should set created group as active', () => {
      const { createCanvas, createGroup } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const group = createGroup(['widget-1']);

      expect(useCanvasExtendedStore.getState().activeGroupId).toBe(group.id);
    });

    it('should delete a group', () => {
      const { createCanvas, createGroup, deleteGroup } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const group = createGroup(['widget-1']);

      deleteGroup(group.id);

      expect(useCanvasExtendedStore.getState().groups.get(group.id)).toBeUndefined();
      expect(useCanvasExtendedStore.getState().activeGroupId).toBeNull();
    });

    it('should not change activeGroupId when deleting non-active group', () => {
      const { createCanvas, createGroup, deleteGroup } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const group1 = createGroup(['widget-1']);
      const group2 = createGroup(['widget-2']);

      deleteGroup(group1.id);

      expect(useCanvasExtendedStore.getState().activeGroupId).toBe(group2.id);
    });
  });

  describe('Groups - Operations', () => {
    it('should update group properties', () => {
      const { createCanvas, createGroup, updateGroup } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const group = createGroup(['widget-1']);

      updateGroup(group.id, { name: 'Updated Group', locked: true });

      const updated = useCanvasExtendedStore.getState().groups.get(group.id);
      expect(updated?.name).toBe('Updated Group');
      expect(updated?.locked).toBe(true);
    });

    it('should not update non-existent group', () => {
      const { updateGroup } = useCanvasExtendedStore.getState();

      updateGroup('non-existent-id', { name: 'Updated' });

      expect(useCanvasExtendedStore.getState().groups.size).toBe(0);
    });

    it('should add widgets to group', () => {
      const { createCanvas, createGroup, addToGroup } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const group = createGroup(['widget-1']);

      addToGroup(group.id, ['widget-2', 'widget-3']);

      const updated = useCanvasExtendedStore.getState().groups.get(group.id);
      expect(updated?.widgetIds).toEqual(['widget-1', 'widget-2', 'widget-3']);
    });

    it('should not add duplicate widgets to group', () => {
      const { createCanvas, createGroup, addToGroup } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const group = createGroup(['widget-1']);

      addToGroup(group.id, ['widget-1', 'widget-2']);

      const updated = useCanvasExtendedStore.getState().groups.get(group.id);
      expect(updated?.widgetIds).toEqual(['widget-1', 'widget-2']);
    });

    it('should remove widgets from group', () => {
      const { createCanvas, createGroup, removeFromGroup } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const group = createGroup(['widget-1', 'widget-2', 'widget-3']);

      removeFromGroup(group.id, ['widget-2']);

      const updated = useCanvasExtendedStore.getState().groups.get(group.id);
      expect(updated?.widgetIds).toEqual(['widget-1', 'widget-3']);
    });

    it('should delete group when removing all widgets', () => {
      const { createCanvas, createGroup, removeFromGroup } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const group = createGroup(['widget-1']);

      removeFromGroup(group.id, ['widget-1']);

      expect(useCanvasExtendedStore.getState().groups.get(group.id)).toBeUndefined();
    });

    it('should set active group', () => {
      const { createCanvas, createGroup, setActiveGroup } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const group1 = createGroup(['widget-1']);
      const group2 = createGroup(['widget-2']);

      setActiveGroup(group1.id);

      expect(useCanvasExtendedStore.getState().activeGroupId).toBe(group1.id);
    });

    it('should set active group to null', () => {
      const { createCanvas, createGroup, setActiveGroup } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      createGroup(['widget-1']);

      setActiveGroup(null);

      expect(useCanvasExtendedStore.getState().activeGroupId).toBeNull();
    });

    it('should get group by ID', () => {
      const { createCanvas, createGroup, getGroup } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const group = createGroup(['widget-1']);
      const retrieved = getGroup(group.id);

      expect(retrieved).toBeDefined();
      expect(retrieved?.id).toBe(group.id);
    });

    it('should get all groups for active canvas', () => {
      const { createCanvas, createGroup, getGroups } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      createGroup(['widget-1']);
      createGroup(['widget-2']);

      const groups = getGroups();

      expect(groups).toHaveLength(2);
    });

    it('should only get groups for active canvas', () => {
      const { createCanvas, createGroup, switchCanvas, getGroups } = useCanvasExtendedStore.getState();

      const canvas1 = createCanvas('Canvas 1');
      createGroup(['widget-1']);

      const canvas2 = createCanvas('Canvas 2');
      createGroup(['widget-2']);

      switchCanvas(canvas1.id);
      const groups = getGroups();

      expect(groups.every((g) => g.canvasId === canvas1.id)).toBe(true);
    });

    it('should get widgets in group', () => {
      const { createCanvas, createGroup, getWidgetsInGroup } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const group = createGroup(['widget-1', 'widget-2']);

      const widgets = getWidgetsInGroup(group.id);

      expect(widgets).toEqual(['widget-1', 'widget-2']);
    });

    it('should return empty array for non-existent group', () => {
      const { getWidgetsInGroup } = useCanvasExtendedStore.getState();

      const widgets = getWidgetsInGroup('non-existent-id');

      expect(widgets).toEqual([]);
    });

    it('should get group for widget', () => {
      const { createCanvas, createGroup, getGroupForWidget } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const group = createGroup(['widget-1', 'widget-2']);

      const found = getGroupForWidget('widget-1');

      expect(found?.id).toBe(group.id);
    });

    it('should return undefined when widget is not in any group', () => {
      const { createCanvas, createGroup, getGroupForWidget } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      createGroup(['widget-1']);

      const found = getGroupForWidget('widget-2');

      expect(found).toBeUndefined();
    });

    it('should ungroup all widgets', () => {
      const { createCanvas, createGroup, ungroupAll } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const group = createGroup(['widget-1', 'widget-2']);

      ungroupAll(group.id);

      expect(useCanvasExtendedStore.getState().groups.get(group.id)).toBeUndefined();
    });
  });

  describe('Widget Lock Operations', () => {
    it('should lock a widget', () => {
      const { lockWidget } = useCanvasExtendedStore.getState();

      lockWidget('widget-1');

      expect(useCanvasExtendedStore.getState().lockedWidgetIds.has('widget-1')).toBe(true);
    });

    it('should unlock a widget', () => {
      const { lockWidget, unlockWidget } = useCanvasExtendedStore.getState();

      lockWidget('widget-1');
      unlockWidget('widget-1');

      expect(useCanvasExtendedStore.getState().lockedWidgetIds.has('widget-1')).toBe(false);
    });

    it('should toggle widget lock on', () => {
      const { toggleWidgetLock } = useCanvasExtendedStore.getState();

      toggleWidgetLock('widget-1');

      expect(useCanvasExtendedStore.getState().lockedWidgetIds.has('widget-1')).toBe(true);
    });

    it('should toggle widget lock off', () => {
      const { lockWidget, toggleWidgetLock } = useCanvasExtendedStore.getState();

      lockWidget('widget-1');
      toggleWidgetLock('widget-1');

      expect(useCanvasExtendedStore.getState().lockedWidgetIds.has('widget-1')).toBe(false);
    });

    it('should check if widget is locked directly', () => {
      const { lockWidget, isWidgetLocked } = useCanvasExtendedStore.getState();

      lockWidget('widget-1');

      expect(isWidgetLocked('widget-1')).toBe(true);
      expect(isWidgetLocked('widget-2')).toBe(false);
    });

    it('should check if widget is locked via group', () => {
      const { createCanvas, createGroup, updateGroup, isWidgetLocked } = useCanvasExtendedStore.getState();

      createCanvas('Canvas 1');
      const group = createGroup(['widget-1', 'widget-2']);
      updateGroup(group.id, { locked: true });

      expect(isWidgetLocked('widget-1')).toBe(true);
      expect(isWidgetLocked('widget-2')).toBe(true);
    });

    it('should lock multiple selected widgets', () => {
      const { lockSelectedWidgets } = useCanvasExtendedStore.getState();

      lockSelectedWidgets(['widget-1', 'widget-2', 'widget-3']);

      const locked = useCanvasExtendedStore.getState().lockedWidgetIds;
      expect(locked.has('widget-1')).toBe(true);
      expect(locked.has('widget-2')).toBe(true);
      expect(locked.has('widget-3')).toBe(true);
    });

    it('should unlock multiple selected widgets', () => {
      const { lockSelectedWidgets, unlockSelectedWidgets } = useCanvasExtendedStore.getState();

      lockSelectedWidgets(['widget-1', 'widget-2', 'widget-3']);
      unlockSelectedWidgets(['widget-1', 'widget-3']);

      const locked = useCanvasExtendedStore.getState().lockedWidgetIds;
      expect(locked.has('widget-1')).toBe(false);
      expect(locked.has('widget-2')).toBe(true);
      expect(locked.has('widget-3')).toBe(false);
    });
  });

  describe('Canvas Resize Operations', () => {
    it('should set canvas dimensions', () => {
      const { setCanvasDimensions } = useCanvasExtendedStore.getState();

      setCanvasDimensions(1024, 768);

      const dimensions = useCanvasExtendedStore.getState().canvasDimensions;
      expect(dimensions).toEqual({ width: 1024, height: 768 });
    });

    it('should store original dimensions on first resize', () => {
      const { setCanvasDimensions } = useCanvasExtendedStore.getState();

      setCanvasDimensions(1024, 768);

      const original = useCanvasExtendedStore.getState().originalDimensions;
      expect(original).toEqual({ width: 1920, height: 1080 });
    });

    it('should start resize', () => {
      const { startResize } = useCanvasExtendedStore.getState();

      startResize();

      const original = useCanvasExtendedStore.getState().originalDimensions;
      expect(original).toEqual({ width: 1920, height: 1080 });
    });

    it('should not overwrite original dimensions on start resize', () => {
      const { setCanvasDimensions, startResize } = useCanvasExtendedStore.getState();

      setCanvasDimensions(1024, 768);
      startResize();

      const original = useCanvasExtendedStore.getState().originalDimensions;
      expect(original).toEqual({ width: 1920, height: 1080 });
    });

    it('should end resize and update original dimensions', () => {
      const { setCanvasDimensions, endResize } = useCanvasExtendedStore.getState();

      setCanvasDimensions(1024, 768);
      endResize();

      const original = useCanvasExtendedStore.getState().originalDimensions;
      expect(original).toEqual({ width: 1024, height: 768 });
    });

    it('should get scale factor', () => {
      const { setCanvasDimensions, getScaleFactor } = useCanvasExtendedStore.getState();

      setCanvasDimensions(960, 540); // Half of 1920x1080

      const scale = getScaleFactor();
      expect(scale.x).toBe(0.5);
      expect(scale.y).toBe(0.5);
    });

    it('should get scale factor as 1 when no resize', () => {
      const { getScaleFactor } = useCanvasExtendedStore.getState();

      const scale = getScaleFactor();
      expect(scale.x).toBe(1);
      expect(scale.y).toBe(1);
    });
  });

  describe('Action History - Record and Undo/Redo', () => {
    it('should record an action', () => {
      const { recordAction } = useCanvasExtendedStore.getState();

      recordAction({
        type: 'widget:create',
        before: null,
        after: { widgetId: 'widget-1' },
        description: 'Create widget',
      });

      const history = useCanvasExtendedStore.getState().actionHistory;
      expect(history.past).toHaveLength(1);
      expect(history.past[0].type).toBe('widget:create');
    });

    it('should generate ID and timestamp for action', () => {
      const { recordAction } = useCanvasExtendedStore.getState();

      const beforeTime = Date.now();
      recordAction({
        type: 'widget:create',
        before: null,
        after: { widgetId: 'widget-1' },
      });

      const action = useCanvasExtendedStore.getState().actionHistory.past[0];
      expect(action.id).toBeDefined();
      expect(action.timestamp).toBeGreaterThanOrEqual(beforeTime);
    });

    it('should undo an action', () => {
      const { recordAction, undoAction } = useCanvasExtendedStore.getState();

      recordAction({
        type: 'widget:create',
        before: null,
        after: { widgetId: 'widget-1' },
      });

      const action = undoAction();

      expect(action?.type).toBe('widget:create');
      const history = useCanvasExtendedStore.getState().actionHistory;
      expect(history.past).toHaveLength(0);
      expect(history.future).toHaveLength(1);
    });

    it('should return null when undoing with empty history', () => {
      const { undoAction } = useCanvasExtendedStore.getState();

      const action = undoAction();

      expect(action).toBeNull();
    });

    it('should redo an action', () => {
      const { recordAction, undoAction, redoAction } = useCanvasExtendedStore.getState();

      recordAction({
        type: 'widget:create',
        before: null,
        after: { widgetId: 'widget-1' },
      });
      undoAction();

      const action = redoAction();

      expect(action?.type).toBe('widget:create');
      const history = useCanvasExtendedStore.getState().actionHistory;
      expect(history.past).toHaveLength(1);
      expect(history.future).toHaveLength(0);
    });

    it('should return null when redoing with empty future', () => {
      const { redoAction } = useCanvasExtendedStore.getState();

      const action = redoAction();

      expect(action).toBeNull();
    });

    it('should clear future on new action', () => {
      const { recordAction, undoAction } = useCanvasExtendedStore.getState();

      recordAction({
        type: 'widget:create',
        before: null,
        after: { widgetId: 'widget-1' },
      });
      undoAction();

      recordAction({
        type: 'widget:delete',
        before: { widgetId: 'widget-1' },
        after: null,
      });

      const history = useCanvasExtendedStore.getState().actionHistory;
      expect(history.future).toHaveLength(0);
    });

    it('should limit history to maxSize', () => {
      const { recordAction } = useCanvasExtendedStore.getState();

      // Record 150 actions (max is 100)
      for (let i = 0; i < 150; i++) {
        recordAction({
          type: 'widget:update',
          before: { widgetId: `widget-${i}` },
          after: { widgetId: `widget-${i}` },
        });
      }

      const history = useCanvasExtendedStore.getState().actionHistory;
      expect(history.past.length).toBeLessThanOrEqual(100);
    });

    it('should clear history', () => {
      const { recordAction, clearHistory } = useCanvasExtendedStore.getState();

      recordAction({
        type: 'widget:create',
        before: null,
        after: { widgetId: 'widget-1' },
      });

      clearHistory();

      const history = useCanvasExtendedStore.getState().actionHistory;
      expect(history.past).toHaveLength(0);
      expect(history.future).toHaveLength(0);
    });
  });

  describe('Action History - Batching', () => {
    it('should start batch mode', () => {
      const { startBatch } = useCanvasExtendedStore.getState();

      startBatch('Test batch');

      const history = useCanvasExtendedStore.getState().actionHistory;
      expect(history.isBatching).toBe(true);
      expect(history.currentBatch).toEqual([]);
    });

    it('should collect actions in batch mode', () => {
      const { startBatch, recordAction } = useCanvasExtendedStore.getState();

      startBatch();
      recordAction({
        type: 'widget:update',
        before: { x: 0 },
        after: { x: 10 },
      });
      recordAction({
        type: 'widget:update',
        before: { x: 10 },
        after: { x: 20 },
      });

      const history = useCanvasExtendedStore.getState().actionHistory;
      expect(history.currentBatch).toHaveLength(2);
      expect(history.past).toHaveLength(0);
    });

    it('should end batch and create batch action', () => {
      const { startBatch, recordAction, endBatch } = useCanvasExtendedStore.getState();

      startBatch();
      recordAction({
        type: 'widget:update',
        before: { x: 0 },
        after: { x: 10 },
      });
      recordAction({
        type: 'widget:update',
        before: { x: 10 },
        after: { x: 20 },
      });
      endBatch();

      const history = useCanvasExtendedStore.getState().actionHistory;
      expect(history.isBatching).toBe(false);
      expect(history.currentBatch).toHaveLength(0);
      expect(history.past).toHaveLength(1);
      expect(history.past[0].type).toBe('batch');
      expect(history.past[0].actions).toHaveLength(2);
    });

    it('should not create batch action if no actions recorded', () => {
      const { startBatch, endBatch } = useCanvasExtendedStore.getState();

      startBatch();
      endBatch();

      const history = useCanvasExtendedStore.getState().actionHistory;
      expect(history.past).toHaveLength(0);
    });

    it('should clear future when ending batch', () => {
      const { startBatch, recordAction, undoAction, endBatch } = useCanvasExtendedStore.getState();

      recordAction({
        type: 'widget:create',
        before: null,
        after: { widgetId: 'widget-1' },
      });
      undoAction();

      startBatch();
      recordAction({
        type: 'widget:update',
        before: { x: 0 },
        after: { x: 10 },
      });
      endBatch();

      const history = useCanvasExtendedStore.getState().actionHistory;
      expect(history.future).toHaveLength(0);
    });

    it('should do nothing when ending batch without starting', () => {
      const { endBatch } = useCanvasExtendedStore.getState();

      endBatch();

      const history = useCanvasExtendedStore.getState().actionHistory;
      expect(history.isBatching).toBe(false);
    });
  });

  describe('Canvas Lock Operations (V3)', () => {
    it('should lock canvas', () => {
      const { lockCanvas } = useCanvasExtendedStore.getState();

      lockCanvas();

      const lock = useCanvasExtendedStore.getState().canvasLock;
      expect(lock.isLocked).toBe(true);
    });

    it('should lock canvas with reason', () => {
      const { lockCanvas } = useCanvasExtendedStore.getState();

      lockCanvas('Editing in progress');

      const lock = useCanvasExtendedStore.getState().canvasLock;
      expect(lock.isLocked).toBe(true);
      expect(lock.lockReason).toBe('Editing in progress');
      expect(lock.lockedAt).toBeDefined();
    });

    it('should unlock canvas', () => {
      const { lockCanvas, unlockCanvas } = useCanvasExtendedStore.getState();

      lockCanvas('Test');
      unlockCanvas();

      const lock = useCanvasExtendedStore.getState().canvasLock;
      expect(lock.isLocked).toBe(false);
      expect(lock.lockReason).toBeUndefined();
      expect(lock.lockedBy).toBeUndefined();
      expect(lock.lockedAt).toBeUndefined();
    });

    it('should toggle canvas lock on', () => {
      const { toggleCanvasLock } = useCanvasExtendedStore.getState();

      toggleCanvasLock();

      const lock = useCanvasExtendedStore.getState().canvasLock;
      expect(lock.isLocked).toBe(true);
    });

    it('should toggle canvas lock off', () => {
      const { lockCanvas, toggleCanvasLock } = useCanvasExtendedStore.getState();

      lockCanvas();
      toggleCanvasLock();

      const lock = useCanvasExtendedStore.getState().canvasLock;
      expect(lock.isLocked).toBe(false);
    });

    it('should check if canvas is locked', () => {
      const { lockCanvas, isCanvasLocked } = useCanvasExtendedStore.getState();

      expect(isCanvasLocked()).toBe(false);

      lockCanvas();

      expect(isCanvasLocked()).toBe(true);
    });
  });

  describe('Canvas Scale Operations (V3)', () => {
    it('should set canvas scale', () => {
      const { setCanvasScale } = useCanvasExtendedStore.getState();

      setCanvasScale(1.5);

      const scale = useCanvasExtendedStore.getState().canvasScale.scale;
      expect(scale).toBe(1.5);
    });

    it('should clamp scale to minimum', () => {
      const { setCanvasScale } = useCanvasExtendedStore.getState();

      setCanvasScale(0.05); // Below min of 0.1

      const scale = useCanvasExtendedStore.getState().canvasScale.scale;
      expect(scale).toBe(0.1);
    });

    it('should clamp scale to maximum', () => {
      const { setCanvasScale } = useCanvasExtendedStore.getState();

      setCanvasScale(10); // Above max of 5

      const scale = useCanvasExtendedStore.getState().canvasScale.scale;
      expect(scale).toBe(5);
    });

    it('should get canvas scale', () => {
      const { setCanvasScale, getCanvasScale } = useCanvasExtendedStore.getState();

      setCanvasScale(2);

      expect(getCanvasScale()).toBe(2);
    });

    it('should reset canvas scale to 1', () => {
      const { setCanvasScale, resetCanvasScale } = useCanvasExtendedStore.getState();

      setCanvasScale(2.5);
      resetCanvasScale();

      const scale = useCanvasExtendedStore.getState().canvasScale.scale;
      expect(scale).toBe(1);
    });

    it('should set scale origin', () => {
      const { setScaleOrigin } = useCanvasExtendedStore.getState();

      setScaleOrigin({ x: 0.25, y: 0.75 });

      const origin = useCanvasExtendedStore.getState().canvasScale.scaleOrigin;
      expect(origin).toEqual({ x: 0.25, y: 0.75 });
    });

    it('should set scale widgets flag', () => {
      const { setScaleWidgets } = useCanvasExtendedStore.getState();

      setScaleWidgets(false);

      const scaleWidgets = useCanvasExtendedStore.getState().canvasScale.scaleWidgets;
      expect(scaleWidgets).toBe(false);
    });

    it('should zoom to fit', () => {
      const { zoomToFit } = useCanvasExtendedStore.getState();

      // Mock window dimensions
      vi.stubGlobal('window', {
        innerWidth: 1920,
        innerHeight: 1080,
      });

      zoomToFit();

      const scale = useCanvasExtendedStore.getState().canvasScale.scale;
      expect(scale).toBeGreaterThan(0);
      expect(scale).toBeLessThanOrEqual(1);

      vi.unstubAllGlobals();
    });

    it('should zoom to actual size', () => {
      const { setCanvasScale, zoomToActualSize } = useCanvasExtendedStore.getState();

      setCanvasScale(2);
      zoomToActualSize();

      const scale = useCanvasExtendedStore.getState().canvasScale.scale;
      expect(scale).toBe(1);
    });
  });

  describe('Edge Cases', () => {
    it('should handle operations on empty canvases map', () => {
      const { getCanvases, switchCanvas } = useCanvasExtendedStore.getState();

      expect(getCanvases()).toEqual([]);
      switchCanvas('non-existent');
      expect(useCanvasExtendedStore.getState().activeCanvasId).toBeNull();
    });

    it('should handle operations on empty layers map', () => {
      const { getLayers, moveLayerUp } = useCanvasExtendedStore.getState();

      expect(getLayers()).toEqual([]);
      moveLayerUp('non-existent');
      expect(useCanvasExtendedStore.getState().layers.size).toBe(0);
    });

    it('should handle operations on empty groups map', () => {
      const { getGroups, addToGroup } = useCanvasExtendedStore.getState();

      expect(getGroups()).toEqual([]);
      addToGroup('non-existent', ['widget-1']);
      expect(useCanvasExtendedStore.getState().groups.size).toBe(0);
    });

    it('should handle toggle visibility on non-existent layer', () => {
      const { toggleLayerVisibility } = useCanvasExtendedStore.getState();

      toggleLayerVisibility('non-existent');

      expect(useCanvasExtendedStore.getState().layers.size).toBe(0);
    });

    it('should handle toggle lock on non-existent layer', () => {
      const { toggleLayerLock } = useCanvasExtendedStore.getState();

      toggleLayerLock('non-existent');

      expect(useCanvasExtendedStore.getState().layers.size).toBe(0);
    });

    it('should handle removing widgets from non-existent group', () => {
      const { removeFromGroup } = useCanvasExtendedStore.getState();

      removeFromGroup('non-existent', ['widget-1']);

      expect(useCanvasExtendedStore.getState().groups.size).toBe(0);
    });

    it('should handle unlocking widget that was never locked', () => {
      const { unlockWidget } = useCanvasExtendedStore.getState();

      unlockWidget('widget-1');

      expect(useCanvasExtendedStore.getState().lockedWidgetIds.size).toBe(0);
    });

    it('should handle multiple lock/unlock cycles', () => {
      const { lockWidget, unlockWidget } = useCanvasExtendedStore.getState();

      lockWidget('widget-1');
      unlockWidget('widget-1');
      lockWidget('widget-1');
      unlockWidget('widget-1');

      expect(useCanvasExtendedStore.getState().lockedWidgetIds.has('widget-1')).toBe(false);
    });

    it('should handle canvas dimensions with zero values', () => {
      const { setCanvasDimensions, getScaleFactor } = useCanvasExtendedStore.getState();

      setCanvasDimensions(0, 0);

      // Should handle division by zero gracefully
      const scale = getScaleFactor();
      expect(scale.x).toBeDefined();
      expect(scale.y).toBeDefined();
    });

    it('should handle negative canvas dimensions', () => {
      const { setCanvasDimensions } = useCanvasExtendedStore.getState();

      setCanvasDimensions(-100, -100);

      const dimensions = useCanvasExtendedStore.getState().canvasDimensions;
      expect(dimensions.width).toBe(-100);
      expect(dimensions.height).toBe(-100);
    });

    it('should handle setting scale to exactly min and max values', () => {
      const { setCanvasScale } = useCanvasExtendedStore.getState();

      setCanvasScale(0.1);
      expect(useCanvasExtendedStore.getState().canvasScale.scale).toBe(0.1);

      setCanvasScale(5);
      expect(useCanvasExtendedStore.getState().canvasScale.scale).toBe(5);
    });

    it('should handle multiple canvas creation without active canvas', () => {
      const { createCanvas } = useCanvasExtendedStore.getState();

      useCanvasExtendedStore.setState({ activeCanvasId: null });

      const canvas = createCanvas('Canvas 1');

      expect(canvas.order).toBe(0);
    });

    it('should handle layer creation without active canvas', () => {
      const { createLayer } = useCanvasExtendedStore.getState();

      const layer = createLayer('Orphan Layer');

      expect(layer.canvasId).toBe('');
    });

    it('should handle group creation without active canvas', () => {
      const { createGroup } = useCanvasExtendedStore.getState();

      const group = createGroup(['widget-1']);

      expect(group.canvasId).toBe('');
    });
  });

  describe('Selector Hooks Integration', () => {
    it('should have working selector hooks', () => {
      const { createCanvas, createLayer, createGroup, lockWidget } = useCanvasExtendedStore.getState();

      // Create test data
      createCanvas('Canvas 1');
      const layer = createLayer('Test Layer');
      const group = createGroup(['widget-1']);
      lockWidget('widget-1');

      // Test that store state is accessible for selectors
      const state = useCanvasExtendedStore.getState();
      expect(state.getCanvases()).toHaveLength(1);
      expect(state.getLayers()).toContain(layer);
      expect(state.getGroups()).toContain(group);
      expect(state.isWidgetLocked('widget-1')).toBe(true);
      expect(state.actionHistory.past.length).toBeGreaterThanOrEqual(0);
    });
  });
});
