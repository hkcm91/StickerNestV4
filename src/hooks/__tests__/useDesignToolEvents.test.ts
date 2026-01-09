/**
 * StickerNest v3 - useDesignToolEvents Tests
 * Comprehensive unit tests for design tool events hook including
 * widget creation, style application, and event bus integration
 * @vitest-environment happy-dom
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useDesignToolEvents } from '../useDesignToolEvents';
import type { EventBus } from '../../runtime/EventBus';
import type { RuntimeContext } from '../../runtime/RuntimeContext';
import type { WidgetInstance } from '../../types/domain';

// Mock widget instances
let mockWidgets: Map<string, WidgetInstance> = new Map();

// Mock functions
const mockFunctions = {
  addWidget: vi.fn((widget: WidgetInstance) => {
    mockWidgets.set(widget.id, widget);
  }),
  updateWidget: vi.fn((id: string, updates: Partial<WidgetInstance>) => {
    const widget = mockWidgets.get(id);
    if (widget) {
      mockWidgets.set(id, { ...widget, ...updates });
    }
  }),
  getSelectedWidgets: vi.fn(() => []),
  saveSnapshot: vi.fn(),
};

// Mock canvas store state
let mockCanvasState = {
  ...mockFunctions,
  selection: {
    selectedIds: new Set<string>(),
    primaryId: null as string | null,
  },
  getState: vi.fn(() => mockCanvasState),
};

// Mock canvas store
vi.mock('../../state/useCanvasStore', () => ({
  useCanvasStore: Object.assign(
    (selector?: any) => {
      if (typeof selector === 'function') {
        return selector(mockCanvasState);
      }
      return mockCanvasState;
    },
    {
      getState: () => mockCanvasState,
    }
  ),
}));

// Mock EventBus
class MockEventBus implements Partial<EventBus> {
  private listeners: Map<string, Array<(event: any) => void>> = new Map();
  public emittedEvents: any[] = [];

  on(eventType: string, handler: (event: any) => void): () => void {
    if (!this.listeners.has(eventType)) {
      this.listeners.set(eventType, []);
    }
    this.listeners.get(eventType)!.push(handler);

    // Return unsubscribe function
    return () => {
      const handlers = this.listeners.get(eventType);
      if (handlers) {
        const index = handlers.indexOf(handler);
        if (index > -1) {
          handlers.splice(index, 1);
        }
      }
    };
  }

  emit(event: any): void {
    this.emittedEvents.push(event);
    const handlers = this.listeners.get(event.type);
    if (handlers) {
      handlers.forEach(handler => handler(event));
    }
  }

  clearEvents(): void {
    this.emittedEvents = [];
  }
}

// Mock RuntimeContext
class MockRuntimeContext implements Partial<RuntimeContext> {
  public instances: Map<string, WidgetInstance> = new Map();

  addWidgetInstance(widget: WidgetInstance): void {
    this.instances.set(widget.id, widget);
  }

  removeWidgetInstance(id: string): void {
    this.instances.delete(id);
  }
}

describe('useDesignToolEvents', () => {
  let eventBus: MockEventBus;
  let runtime: MockRuntimeContext;
  const canvasId = 'test-canvas-1';

  beforeEach(() => {
    vi.clearAllMocks();
    mockWidgets.clear();
    eventBus = new MockEventBus();
    runtime = new MockRuntimeContext();

    // Reset canvas state
    mockCanvasState.selection = {
      selectedIds: new Set(),
      primaryId: null,
    };
    mockFunctions.getSelectedWidgets.mockReturnValue([]);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('Hook Initialization', () => {
    it('should initialize and return helper functions', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      expect(result.current.createTextWidget).toBeDefined();
      expect(result.current.createShapeWidget).toBeDefined();
      expect(result.current.createImageWidget).toBeDefined();
      expect(result.current.handleStyleChange).toBeDefined();
    });

    it('should listen for design tool events when enabled', () => {
      const onSpy = vi.spyOn(eventBus, 'on');

      renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
          enabled: true,
        })
      );

      expect(onSpy).toHaveBeenCalledWith('canvas:add-text', expect.any(Function));
      expect(onSpy).toHaveBeenCalledWith('canvas:add-shape', expect.any(Function));
      expect(onSpy).toHaveBeenCalledWith('canvas:add-image', expect.any(Function));
      expect(onSpy).toHaveBeenCalledWith('canvas:style-changed', expect.any(Function));
    });

    it('should not listen for events when disabled', () => {
      const onSpy = vi.spyOn(eventBus, 'on');

      renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
          enabled: false,
        })
      );

      expect(onSpy).not.toHaveBeenCalled();
    });

    it('should cleanup event listeners on unmount', () => {
      const unsubscribeFns: Array<() => void> = [];
      const onSpy = vi.spyOn(eventBus, 'on').mockImplementation((type, handler) => {
        const unsubscribe = vi.fn();
        unsubscribeFns.push(unsubscribe);
        return unsubscribe;
      });

      const { unmount } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      expect(onSpy).toHaveBeenCalledTimes(4);

      unmount();

      // Check all unsubscribe functions were called
      unsubscribeFns.forEach(fn => {
        expect(fn).toHaveBeenCalled();
      });
    });
  });

  describe('Text Widget Creation', () => {
    it('should create text widget with default properties', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createTextWidget({});

      expect(widgetId).toBeDefined();
      expect(mockFunctions.addWidget).toHaveBeenCalled();

      const widget = mockWidgets.get(widgetId);
      expect(widget).toBeDefined();
      expect(widget?.widgetDefId).toBe('text-entity');
      expect(widget?.canvasId).toBe(canvasId);
      expect(widget?.state?.entityType).toBe('text');
    });

    it('should create text widget with custom content', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const content = 'Hello World';
      const widgetId = result.current.createTextWidget({ content });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.state?.content).toBe(content);
    });

    it('should create text widget with custom font properties', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const fontProperties = {
        fontFamily: 'Roboto, sans-serif',
        fontSize: 48,
        fontWeight: 'bold' as const,
        color: '#ff0000',
      };

      const widgetId = result.current.createTextWidget(fontProperties);

      const widget = mockWidgets.get(widgetId);
      expect(widget?.state?.fontFamily).toBe(fontProperties.fontFamily);
      expect(widget?.state?.fontSize).toBe(fontProperties.fontSize);
      expect(widget?.state?.fontWeight).toBe(fontProperties.fontWeight);
      expect(widget?.state?.color).toBe(fontProperties.color);
    });

    it('should create text widget with custom position', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const position = { x: 250, y: 300 };
      const widgetId = result.current.createTextWidget({ position });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.position).toEqual(position);
    });

    it('should calculate width based on content length and font size', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createTextWidget({
        content: 'Short',
        fontSize: 32,
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.width).toBeGreaterThan(0);
    });

    it('should calculate height based on font size and line height', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createTextWidget({
        fontSize: 32,
        lineHeight: 1.5,
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.height).toBeGreaterThanOrEqual(60);
    });

    it('should add widget to runtime', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createTextWidget({});

      expect(runtime.instances.has(widgetId)).toBe(true);
    });

    it('should emit widget:created event', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      eventBus.clearEvents();
      const widgetId = result.current.createTextWidget({});

      const createdEvent = eventBus.emittedEvents.find(e => e.type === 'widget:created');
      expect(createdEvent).toBeDefined();
      expect(createdEvent.payload.widgetInstanceId).toBe(widgetId);
      expect(createdEvent.payload.entityType).toBe('text');
    });

    it('should generate unique IDs for multiple widgets', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const id1 = result.current.createTextWidget({});
      const id2 = result.current.createTextWidget({});
      const id3 = result.current.createTextWidget({});

      expect(id1).not.toBe(id2);
      expect(id2).not.toBe(id3);
      expect(id1).not.toBe(id3);
    });

    it('should include all text style properties', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createTextWidget({
        letterSpacing: 2,
        lineHeight: 1.8,
        textAlign: 'center',
        textTransform: 'uppercase',
        fontStyle: 'italic',
        textDecoration: 'underline',
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.state?.letterSpacing).toBe(2);
      expect(widget?.state?.lineHeight).toBe(1.8);
      expect(widget?.state?.textAlign).toBe('center');
      expect(widget?.state?.textTransform).toBe('uppercase');
      expect(widget?.state?.fontStyle).toBe('italic');
      expect(widget?.state?.textDecoration).toBe('underline');
    });

    it('should create widget with generated HTML content', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createTextWidget({ content: 'Test' });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.metadata?.generatedContent?.html).toBeDefined();
      expect(widget?.metadata?.generatedContent?.html).toContain('Test');
      expect(widget?.metadata?.generatedContent?.html).toContain('<!DOCTYPE html>');
    });

    it('should handle empty content gracefully', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createTextWidget({ content: '' });

      const widget = mockWidgets.get(widgetId);
      expect(widget).toBeDefined();
      expect(widget?.metadata?.generatedContent?.html).toContain('New Text');
    });
  });

  describe('Shape Widget Creation', () => {
    it('should create shape widget with default properties', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createShapeWidget({});

      expect(widgetId).toBeDefined();
      expect(mockFunctions.addWidget).toHaveBeenCalled();

      const widget = mockWidgets.get(widgetId);
      expect(widget).toBeDefined();
      expect(widget?.widgetDefId).toBe('shape-entity');
      expect(widget?.state?.entityType).toBe('shape');
    });

    it('should create shape widget with custom fill color', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createShapeWidget({
        fill: { enabled: true, color: '#ff0000' },
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.state?.fill).toEqual({ enabled: true, color: '#ff0000' });
    });

    it('should create shape widget with stroke properties', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createShapeWidget({
        stroke: { enabled: true, color: '#0000ff', width: 3 },
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.state?.stroke).toEqual({ enabled: true, color: '#0000ff', width: 3 });
    });

    it('should create shape widget with opacity', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createShapeWidget({
        opacity: 75,
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.state?.opacity).toBe(75);
    });

    it('should create shape widget with custom SVG', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const customSvg = '<svg><circle cx="50" cy="50" r="40" fill="red"/></svg>';
      const widgetId = result.current.createShapeWidget({
        svg: customSvg,
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.state?.svg).toBe(customSvg);
      expect(widget?.metadata?.generatedContent?.html).toContain(customSvg);
    });

    it('should create shape widget with corner radius', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createShapeWidget({
        cornerRadius: 8,
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.state?.cornerRadius).toBe(8);
    });

    it('should create shape widget with shadow', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createShapeWidget({
        shadow: { enabled: true, blur: 10, color: '#000000' },
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.state?.shadow).toEqual({ enabled: true, blur: 10, color: '#000000' });
    });

    it('should emit widget:created event for shape', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      eventBus.clearEvents();
      const widgetId = result.current.createShapeWidget({});

      const createdEvent = eventBus.emittedEvents.find(e => e.type === 'widget:created');
      expect(createdEvent).toBeDefined();
      expect(createdEvent.payload.entityType).toBe('shape');
    });

    it('should set default size for shape widget', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createShapeWidget({});

      const widget = mockWidgets.get(widgetId);
      expect(widget?.width).toBe(150);
      expect(widget?.height).toBe(150);
    });

    it('should handle disabled fill', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createShapeWidget({
        fill: { enabled: false, color: '#000000' },
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.state?.fill?.enabled).toBe(false);
    });

    it('should handle disabled stroke', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createShapeWidget({
        stroke: { enabled: false, color: '#000000', width: 0 },
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.state?.stroke?.enabled).toBe(false);
    });
  });

  describe('Image Widget Creation', () => {
    it('should create image widget with source', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const src = 'https://example.com/image.jpg';
      const widgetId = result.current.createImageWidget({ src });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.widgetDefId).toBe('image-entity');
      expect(widget?.state?.src).toBe(src);
      expect(widget?.state?.entityType).toBe('image');
    });

    it('should create image widget with natural dimensions', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createImageWidget({
        src: 'test.jpg',
        naturalWidth: 800,
        naturalHeight: 600,
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.state?.naturalWidth).toBe(800);
      expect(widget?.state?.naturalHeight).toBe(600);
    });

    it('should limit widget size based on natural dimensions', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createImageWidget({
        src: 'test.jpg',
        naturalWidth: 1920,
        naturalHeight: 1080,
      });

      const widget = mockWidgets.get(widgetId);
      // Should be limited to max 400x300
      expect(widget?.width).toBeLessThanOrEqual(400);
      expect(widget?.height).toBeLessThanOrEqual(300);
    });

    it('should create image widget with object fit', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createImageWidget({
        src: 'test.jpg',
        objectFit: 'contain',
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.state?.objectFit).toBe('contain');
    });

    it('should create image widget with opacity', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createImageWidget({
        src: 'test.jpg',
        opacity: 80,
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.state?.opacity).toBe(80);
    });

    it('should create image widget with border radius', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createImageWidget({
        src: 'test.jpg',
        borderRadius: 12,
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.state?.borderRadius).toBe(12);
    });

    it('should create image widget with mask', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createImageWidget({
        src: 'test.jpg',
        mask: 'circle',
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.state?.mask).toBe('circle');
    });

    it('should create image widget with filters', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const filters = {
        brightness: 120,
        contrast: 110,
        saturation: 90,
        blur: 2,
        grayscale: 50,
      };

      const widgetId = result.current.createImageWidget({
        src: 'test.jpg',
        filters,
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.state?.filters).toEqual(filters);
    });

    it('should create image widget with shadow', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createImageWidget({
        src: 'test.jpg',
        shadow: { enabled: true, blur: 15 },
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.state?.shadow).toEqual({ enabled: true, blur: 15 });
    });

    it('should emit widget:created event for image', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      eventBus.clearEvents();
      const widgetId = result.current.createImageWidget({ src: 'test.jpg' });

      const createdEvent = eventBus.emittedEvents.find(e => e.type === 'widget:created');
      expect(createdEvent).toBeDefined();
      expect(createdEvent.payload.entityType).toBe('image');
    });

    it('should use default dimensions when not provided', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createImageWidget({ src: 'test.jpg' });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.width).toBe(300);
      expect(widget?.height).toBe(200);
    });
  });

  describe('Style Change Handling', () => {
    // Create a separate event bus that doesn't trigger infinite loops
    let isolatedEventBus: MockEventBus;

    beforeEach(() => {
      isolatedEventBus = new MockEventBus();
      // Override emit to not trigger handlers (prevent infinite loop)
      isolatedEventBus.emit = function(event: any): void {
        this.emittedEvents.push(event);
      };
    });

    it('should update specific widget by targetId', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: isolatedEventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createTextWidget({ content: 'Test' });

      result.current.handleStyleChange({
        targetType: 'text',
        targetId: widgetId,
        styles: { fontSize: 64 },
      });

      expect(mockFunctions.updateWidget).toHaveBeenCalledWith(
        widgetId,
        expect.objectContaining({
          state: expect.objectContaining({ fontSize: 64, entityType: 'text' }),
        })
      );
    });

    it('should update all selected widgets of matching type', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: isolatedEventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const textWidget1 = result.current.createTextWidget({ content: 'Text 1' });
      const textWidget2 = result.current.createTextWidget({ content: 'Text 2' });
      const shapeWidget = result.current.createShapeWidget({});

      const selectedWidgets = [
        mockWidgets.get(textWidget1)!,
        mockWidgets.get(textWidget2)!,
        mockWidgets.get(shapeWidget)!,
      ];

      mockFunctions.getSelectedWidgets.mockReturnValue(selectedWidgets);

      result.current.handleStyleChange({
        targetType: 'text',
        styles: { fontSize: 48 },
      });

      // Should update text widgets but not shape widget
      expect(mockFunctions.updateWidget).toHaveBeenCalledWith(
        textWidget1,
        expect.objectContaining({
          state: expect.objectContaining({ fontSize: 48 }),
        })
      );
      expect(mockFunctions.updateWidget).toHaveBeenCalledWith(
        textWidget2,
        expect.objectContaining({
          state: expect.objectContaining({ fontSize: 48 }),
        })
      );
    });

    it('should broadcast style-changed event', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: isolatedEventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      isolatedEventBus.clearEvents();

      result.current.handleStyleChange({
        targetType: 'text',
        styles: { color: '#ff0000' },
      });

      const broadcastEvent = isolatedEventBus.emittedEvents.find(e => e.type === 'canvas:style-changed');
      expect(broadcastEvent).toBeDefined();
      expect(broadcastEvent.payload.targetType).toBe('text');
      expect(broadcastEvent.payload.styles).toEqual({ color: '#ff0000' });
    });

    it('should not update widgets with different entity type', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: isolatedEventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const textWidget = result.current.createTextWidget({ content: 'Text' });
      const shapeWidget = result.current.createShapeWidget({});

      const selectedWidgets = [mockWidgets.get(textWidget)!, mockWidgets.get(shapeWidget)!];
      mockFunctions.getSelectedWidgets.mockReturnValue(selectedWidgets);

      vi.clearAllMocks();

      result.current.handleStyleChange({
        targetType: 'shape',
        styles: { fill: { enabled: true, color: '#00ff00' } },
      });

      // Should only update shape widget
      expect(mockFunctions.updateWidget).toHaveBeenCalledTimes(1);
      expect(mockFunctions.updateWidget).toHaveBeenCalledWith(
        shapeWidget,
        expect.any(Object)
      );
    });

    it('should merge new styles with existing state', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: isolatedEventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createTextWidget({
        content: 'Test',
        fontSize: 32,
        fontFamily: 'Arial',
      });

      const widget = mockWidgets.get(widgetId)!;
      mockFunctions.getSelectedWidgets.mockReturnValue([widget]);

      result.current.handleStyleChange({
        targetType: 'text',
        styles: { fontSize: 48 },
      });

      expect(mockFunctions.updateWidget).toHaveBeenCalledWith(
        widgetId,
        expect.objectContaining({
          state: expect.objectContaining({
            fontSize: 48,
            fontFamily: 'Arial', // Should preserve existing
          }),
        })
      );
    });
  });

  describe('Event Bus Integration', () => {
    it('should respond to canvas:add-text event', () => {
      renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      eventBus.emit({
        type: 'canvas:add-text',
        scope: 'canvas',
        payload: { content: 'Event Text', fontSize: 40 },
      });

      expect(mockFunctions.addWidget).toHaveBeenCalled();
      const widgets = Array.from(mockWidgets.values());
      const textWidget = widgets.find(w => w.state?.content === 'Event Text');
      expect(textWidget).toBeDefined();
      expect(textWidget?.state?.fontSize).toBe(40);
    });

    it('should respond to canvas:add-shape event', () => {
      renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      eventBus.emit({
        type: 'canvas:add-shape',
        scope: 'canvas',
        payload: { fill: { enabled: true, color: '#ff0000' } },
      });

      expect(mockFunctions.addWidget).toHaveBeenCalled();
      const widgets = Array.from(mockWidgets.values());
      const shapeWidget = widgets.find(w => w.widgetDefId === 'shape-entity');
      expect(shapeWidget).toBeDefined();
      expect(shapeWidget?.state?.fill?.color).toBe('#ff0000');
    });

    it('should respond to canvas:add-image event', () => {
      renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      eventBus.emit({
        type: 'canvas:add-image',
        scope: 'canvas',
        payload: { src: 'test-image.jpg', opacity: 90 },
      });

      expect(mockFunctions.addWidget).toHaveBeenCalled();
      const widgets = Array.from(mockWidgets.values());
      const imageWidget = widgets.find(w => w.state?.src === 'test-image.jpg');
      expect(imageWidget).toBeDefined();
      expect(imageWidget?.state?.opacity).toBe(90);
    });

    it('should respond to canvas:style-changed event', () => {
      renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = 'test-widget-1';
      mockWidgets.set(widgetId, {
        id: widgetId,
        canvasId,
        widgetDefId: 'text-entity',
        state: { entityType: 'text', content: 'Test' },
      } as WidgetInstance);

      eventBus.emit({
        type: 'canvas:style-changed',
        scope: 'canvas',
        payload: {
          targetType: 'text',
          targetId: widgetId,
          styles: { fontSize: 72 },
        },
      });

      expect(mockFunctions.updateWidget).toHaveBeenCalledWith(
        widgetId,
        expect.any(Object)
      );
    });

    it('should ignore events with no payload', () => {
      renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      eventBus.emit({
        type: 'canvas:add-text',
        scope: 'canvas',
      });

      expect(mockFunctions.addWidget).not.toHaveBeenCalled();
    });
  });

  describe('Selection Events', () => {
    it('should emit entity:selected event when selection changes', () => {
      const { rerender } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = 'test-widget-1';
      const widget: WidgetInstance = {
        id: widgetId,
        canvasId,
        widgetDefId: 'text-entity',
        state: { entityType: 'text', content: 'Test', fontSize: 32 },
        position: { x: 0, y: 0 },
        width: 200,
        height: 60,
        rotation: 0,
        zIndex: 0,
        sizePreset: 'md',
      };

      mockWidgets.set(widgetId, widget);
      mockCanvasState.selection.selectedIds.add(widgetId);
      mockFunctions.getSelectedWidgets.mockReturnValue([widget]);

      eventBus.clearEvents();

      // Trigger re-render to emit selection event
      rerender();

      const selectedEvent = eventBus.emittedEvents.find(e => e.type === 'entity:selected');
      expect(selectedEvent).toBeDefined();
      expect(selectedEvent.payload.id).toBe(widgetId);
      expect(selectedEvent.payload.entityType).toBe('text');
      expect(selectedEvent.payload.styles).toEqual(widget.state);
    });

    it('should not emit selection event when no widgets selected', () => {
      renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      mockFunctions.getSelectedWidgets.mockReturnValue([]);

      eventBus.clearEvents();

      const selectedEvent = eventBus.emittedEvents.find(e => e.type === 'entity:selected');
      expect(selectedEvent).toBeUndefined();
    });

    it('should emit multiple selection events for multiple widgets', () => {
      const widget1: WidgetInstance = {
        id: 'widget-1',
        canvasId,
        widgetDefId: 'text-entity',
        state: { entityType: 'text', content: 'Text 1' },
        position: { x: 0, y: 0 },
        width: 200,
        height: 60,
        rotation: 0,
        zIndex: 0,
        sizePreset: 'md',
      };

      const widget2: WidgetInstance = {
        id: 'widget-2',
        canvasId,
        widgetDefId: 'shape-entity',
        state: { entityType: 'shape' },
        position: { x: 0, y: 0 },
        width: 150,
        height: 150,
        rotation: 0,
        zIndex: 0,
        sizePreset: 'md',
      };

      mockWidgets.set(widget1.id, widget1);
      mockWidgets.set(widget2.id, widget2);
      mockCanvasState.selection.selectedIds = new Set([widget1.id, widget2.id]);
      mockFunctions.getSelectedWidgets.mockReturnValue([widget1, widget2]);

      eventBus.clearEvents();

      const { rerender } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      // Trigger re-render to emit selection events
      rerender();

      const selectedEvents = eventBus.emittedEvents.filter(e => e.type === 'entity:selected');
      expect(selectedEvents.length).toBe(2);
    });

    it('should not emit selection events when disabled', () => {
      const { rerender } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
          enabled: false,
        })
      );

      const widget: WidgetInstance = {
        id: 'widget-1',
        canvasId,
        widgetDefId: 'text-entity',
        state: { entityType: 'text' },
        position: { x: 0, y: 0 },
        width: 200,
        height: 60,
        rotation: 0,
        zIndex: 0,
        sizePreset: 'md',
      };

      mockWidgets.set(widget.id, widget);
      mockFunctions.getSelectedWidgets.mockReturnValue([widget]);

      eventBus.clearEvents();

      rerender();

      const selectedEvent = eventBus.emittedEvents.find(e => e.type === 'entity:selected');
      expect(selectedEvent).toBeUndefined();
    });
  });

  describe('Security Concerns', () => {
    it('should handle SVG with script tags (XSS prevention)', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      // Malicious SVG with script tag
      const maliciousSvg = '<svg><script>alert("XSS")</script><circle cx="50" cy="50" r="40"/></svg>';
      const widgetId = result.current.createShapeWidget({
        svg: maliciousSvg,
      });

      const widget = mockWidgets.get(widgetId);
      // Widget should be created (sanitization should happen at render time in the sandbox)
      expect(widget).toBeDefined();
      expect(widget?.state?.svg).toBe(maliciousSvg);
    });

    it('should handle SVG with event handlers (XSS prevention)', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const maliciousSvg = '<svg><circle cx="50" cy="50" r="40" onclick="alert(\'XSS\')"/></svg>';
      const widgetId = result.current.createShapeWidget({
        svg: maliciousSvg,
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget).toBeDefined();
    });

    it('should handle text content with HTML tags', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const contentWithHtml = '<script>alert("XSS")</script><b>Bold</b>';
      const widgetId = result.current.createTextWidget({
        content: contentWithHtml,
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.state?.content).toBe(contentWithHtml);
      // Note: Content should be sanitized at render time in the widget sandbox
    });

    it('should handle image source with javascript: protocol', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const maliciousSrc = 'javascript:alert("XSS")';
      const widgetId = result.current.createImageWidget({
        src: maliciousSrc,
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget).toBeDefined();
      // Note: Image src validation should happen at render time
    });

    it('should handle extremely long text content', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const longContent = 'A'.repeat(10000);
      const widgetId = result.current.createTextWidget({
        content: longContent,
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget).toBeDefined();
      expect(widget?.state?.content).toBe(longContent);
    });

    it('should handle special characters in text content', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const specialContent = '< > & " \' \n \t \\ / ';
      const widgetId = result.current.createTextWidget({
        content: specialContent,
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.state?.content).toBe(specialContent);
    });
  });

  describe('Edge Cases', () => {
    it('should handle rapid widget creation', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const ids: string[] = [];
      for (let i = 0; i < 100; i++) {
        ids.push(result.current.createTextWidget({ content: `Text ${i}` }));
      }

      expect(ids.length).toBe(100);
      expect(new Set(ids).size).toBe(100); // All unique
      expect(mockWidgets.size).toBe(100);
    });

    it('should handle style changes with no selected widgets', () => {
      // Use isolated event bus to prevent infinite loop
      const isolatedBus = new MockEventBus();
      isolatedBus.emit = function(event: any): void {
        this.emittedEvents.push(event);
      };

      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: isolatedBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      mockFunctions.getSelectedWidgets.mockReturnValue([]);

      expect(() => {
        result.current.handleStyleChange({
          targetType: 'text',
          styles: { fontSize: 48 },
        });
      }).not.toThrow();

      expect(mockFunctions.updateWidget).not.toHaveBeenCalled();
    });

    it('should handle widget creation with undefined position', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createTextWidget({
        content: 'Test',
        position: undefined,
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.position).toBeDefined();
      expect(widget?.position.x).toBe(100); // Default center
      expect(widget?.position.y).toBe(100);
    });

    it('should handle numeric fontWeight values', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createTextWidget({
        fontWeight: 600,
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.state?.fontWeight).toBe(600);
    });

    it('should handle string fontWeight values', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createTextWidget({
        fontWeight: 'bold',
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.state?.fontWeight).toBe('bold');
    });

    it('should handle zero opacity', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createShapeWidget({
        opacity: 0,
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.state?.opacity).toBe(0);
    });

    it('should handle maximum opacity', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createImageWidget({
        src: 'test.jpg',
        opacity: 100,
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.state?.opacity).toBe(100);
    });

    it('should handle negative filter values', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createImageWidget({
        src: 'test.jpg',
        filters: {
          brightness: -50, // Invalid but should be stored
        },
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.state?.filters?.brightness).toBe(-50);
    });

    it('should handle all mask types', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const masks = ['rect', 'rounded', 'circle', 'triangle', 'diamond', 'hexagon', 'star'];

      masks.forEach(mask => {
        const widgetId = result.current.createImageWidget({
          src: 'test.jpg',
          mask,
        });

        const widget = mockWidgets.get(widgetId);
        expect(widget?.state?.mask).toBe(mask);
      });
    });

    it('should handle empty filters object', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createImageWidget({
        src: 'test.jpg',
        filters: {},
      });

      const widget = mockWidgets.get(widgetId);
      expect(widget?.state?.filters).toEqual({});
    });

    it('should set zIndex based on timestamp', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId1 = result.current.createTextWidget({});
      const widgetId2 = result.current.createTextWidget({});

      const widget1 = mockWidgets.get(widgetId1);
      const widget2 = mockWidgets.get(widgetId2);

      expect(widget2!.zIndex).toBeGreaterThanOrEqual(widget1!.zIndex);
    });

    it('should include manifest in widget metadata', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createTextWidget({});

      const widget = mockWidgets.get(widgetId);
      expect(widget?.metadata?.generatedContent?.manifest).toBeDefined();
      expect(widget?.metadata?.generatedContent?.manifest.id).toBe('text-entity');
      expect(widget?.metadata?.generatedContent?.manifest.capabilities).toBeDefined();
    });

    it('should mark widgets as draggable and resizable', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createShapeWidget({});

      const widget = mockWidgets.get(widgetId);
      expect(widget?.metadata?.generatedContent?.manifest.capabilities.draggable).toBe(true);
      expect(widget?.metadata?.generatedContent?.manifest.capabilities.resizable).toBe(true);
    });
  });

  describe('Widget HTML Generation', () => {
    it('should generate valid HTML structure for text widget', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createTextWidget({ content: 'Test' });
      const widget = mockWidgets.get(widgetId);
      const html = widget?.metadata?.generatedContent?.html;

      expect(html).toContain('<!DOCTYPE html>');
      expect(html).toContain('<html>');
      expect(html).toContain('<head>');
      expect(html).toContain('<body>');
      expect(html).toContain('</body>');
      expect(html).toContain('</html>');
    });

    it('should include WidgetAPI initialization script', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createTextWidget({});
      const widget = mockWidgets.get(widgetId);
      const html = widget?.metadata?.generatedContent?.html;

      expect(html).toContain('window.WidgetAPI');
      expect(html).toContain('widget.ready');
    });

    it('should include Google Fonts link for text widgets', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createTextWidget({});
      const widget = mockWidgets.get(widgetId);
      const html = widget?.metadata?.generatedContent?.html;

      expect(html).toContain('fonts.googleapis.com');
      expect(html).toContain('Inter');
      expect(html).toContain('Roboto');
    });

    it('should listen for canvas:style-changed events in widget', () => {
      const { result } = renderHook(() =>
        useDesignToolEvents({
          eventBus: eventBus as any,
          runtime: runtime as any,
          canvasId,
        })
      );

      const widgetId = result.current.createShapeWidget({});
      const widget = mockWidgets.get(widgetId);
      const html = widget?.metadata?.generatedContent?.html;

      expect(html).toContain('canvas:style-changed');
      expect(html).toContain('updateStyles');
    });
  });
});
