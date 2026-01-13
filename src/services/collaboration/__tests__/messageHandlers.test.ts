/**
 * StickerNest v2 - Collaboration Message Handlers Tests
 * Comprehensive unit tests for the WebSocket message handlers including:
 * - Widget CRUD operations
 * - Canvas updates
 * - Store synchronization
 * - Event emission
 * - Operation logging
 *
 * @vitest-environment happy-dom
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  handleRemoteWidgetCreate,
  handleRemoteWidgetUpdate,
  handleRemoteWidgetDelete,
  handleRemoteWidgetMove,
  handleRemoteWidgetResize,
  handleRemoteWidgetState,
  handleRemoteCanvasUpdate,
  type MessageHandlerContext,
} from '../messageHandlers';
import type { WSMessage } from '../types';

// Mock stores
const mockAddWidget = vi.fn();
const mockUpdateWidget = vi.fn();
const mockRemoveWidget = vi.fn();
const mockGetWidget = vi.fn();
const mockUpdateCanvas = vi.fn();

vi.mock('../../../state/useCanvasStore', () => ({
  useCanvasStore: {
    getState: () => ({
      addWidget: mockAddWidget,
      updateWidget: mockUpdateWidget,
      removeWidget: mockRemoveWidget,
      getWidget: mockGetWidget,
    }),
  },
}));

vi.mock('../../../state/useCanvasExtendedStore', () => ({
  useCanvasExtendedStore: {
    getState: () => ({
      updateCanvas: mockUpdateCanvas,
    }),
  },
}));

// Mock operation logging
const mockLogOperation = vi.fn().mockResolvedValue('op-123');

vi.mock('../canvasOperationsService', () => ({
  logOperation: (...args: unknown[]) => mockLogOperation(...args),
}));

// Helper to create mock context
const createMockContext = (overrides?: Partial<MessageHandlerContext>): MessageHandlerContext => {
  const mockEventBus = {
    emit: vi.fn(),
    subscribe: vi.fn(),
  };

  return {
    currentCanvasId: 'canvas-123',
    eventBus: mockEventBus as any,
    emitEvent: vi.fn(),
    ...overrides,
  };
};

// Helper to create base message
const createBaseMessage = (type: string, overrides?: Record<string, unknown>): WSMessage & Record<string, unknown> => ({
  type: type as any,
  id: 'msg-123',
  timestamp: Date.now(),
  canvasId: 'canvas-123',
  userId: 'user-remote',
  ...overrides,
});

describe('messageHandlers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetWidget.mockReturnValue({
      id: 'widget-1',
      position: { x: 0, y: 0 },
      width: 100,
      height: 100,
      state: { count: 0 },
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('handleRemoteWidgetCreate', () => {
    it('should add widget to canvas store', () => {
      const context = createMockContext();
      const message = createBaseMessage('widget:create', {
        widget: {
          id: 'widget-new',
          widgetDefId: 'counter',
          position: { x: 100, y: 200 },
          width: 200,
          height: 150,
          zIndex: 10,
          rotation: 45,
          sizePreset: 'md',
          state: { count: 5 },
          isLocked: false,
          isVisible: true,
        },
      });

      handleRemoteWidgetCreate(message, context);

      expect(mockAddWidget).toHaveBeenCalledWith({
        id: 'widget-new',
        widgetDefId: 'counter',
        canvasId: 'canvas-123',
        position: { x: 100, y: 200 },
        width: 200,
        height: 150,
        zIndex: 10,
        rotation: 45,
        sizePreset: 'md',
        state: { count: 5 },
        isLocked: false,
        isVisible: true,
      });
    });

    it('should use default values for optional properties', () => {
      const context = createMockContext();
      const message = createBaseMessage('widget:create', {
        widget: {
          id: 'widget-new',
          widgetDefId: 'counter',
          position: { x: 0, y: 0 },
          width: 100,
          height: 100,
          zIndex: 1,
        },
      });

      handleRemoteWidgetCreate(message, context);

      expect(mockAddWidget).toHaveBeenCalledWith(expect.objectContaining({
        rotation: 0,
        sizePreset: 'auto',
        state: {},
        isLocked: false,
        isVisible: true,
      }));
    });

    it('should emit widget:created event', () => {
      const context = createMockContext();
      const message = createBaseMessage('widget:create', {
        widget: {
          id: 'widget-new',
          widgetDefId: 'counter',
          position: { x: 0, y: 0 },
          width: 100,
          height: 100,
          zIndex: 1,
        },
      });

      handleRemoteWidgetCreate(message, context);

      expect(context.emitEvent).toHaveBeenCalledWith({
        type: 'widget:created',
        data: expect.objectContaining({ id: 'widget-new' }),
      });
    });

    it('should emit EventBus event', () => {
      const context = createMockContext();
      const message = createBaseMessage('widget:create', {
        widget: {
          id: 'widget-new',
          widgetDefId: 'counter',
          position: { x: 0, y: 0 },
          width: 100,
          height: 100,
          zIndex: 1,
        },
      });

      handleRemoteWidgetCreate(message, context);

      expect(context.eventBus?.emit).toHaveBeenCalledWith({
        type: 'collaboration:widget:created',
        scope: 'canvas',
        payload: expect.objectContaining({ id: 'widget-new' }),
      });
    });

    it('should log operation to database', () => {
      const context = createMockContext();
      const message = createBaseMessage('widget:create', {
        widget: {
          id: 'widget-new',
          widgetDefId: 'counter',
          position: { x: 0, y: 0 },
          width: 100,
          height: 100,
          zIndex: 1,
        },
        userId: 'user-remote',
        sessionId: 'session-remote',
      });

      handleRemoteWidgetCreate(message, context);

      expect(mockLogOperation).toHaveBeenCalledWith(expect.objectContaining({
        canvasId: 'canvas-123',
        operationType: 'widget:create',
        targetId: 'widget-new',
        userId: 'user-remote',
        sessionId: 'session-remote',
      }));
    });

    it('should not add widget if widget data is missing', () => {
      const context = createMockContext();
      const message = createBaseMessage('widget:create', {});

      handleRemoteWidgetCreate(message, context);

      expect(mockAddWidget).not.toHaveBeenCalled();
    });
  });

  describe('handleRemoteWidgetUpdate', () => {
    it('should update widget in canvas store', () => {
      const context = createMockContext();
      const message = createBaseMessage('widget:update', {
        widgetId: 'widget-1',
        changes: { name: 'Updated Widget' },
      });

      handleRemoteWidgetUpdate(message, context);

      expect(mockUpdateWidget).toHaveBeenCalledWith('widget-1', { name: 'Updated Widget' });
    });

    it('should emit widget:updated event', () => {
      const context = createMockContext();
      const message = createBaseMessage('widget:update', {
        widgetId: 'widget-1',
        changes: { name: 'Updated' },
      });

      handleRemoteWidgetUpdate(message, context);

      expect(context.emitEvent).toHaveBeenCalledWith({
        type: 'widget:updated',
        data: { widgetId: 'widget-1', changes: { name: 'Updated' } },
      });
    });

    it('should log operation with before state', () => {
      mockGetWidget.mockReturnValue({ id: 'widget-1', name: 'Old Name' });
      const context = createMockContext();
      const message = createBaseMessage('widget:update', {
        widgetId: 'widget-1',
        changes: { name: 'New Name' },
      });

      handleRemoteWidgetUpdate(message, context);

      expect(mockLogOperation).toHaveBeenCalledWith(expect.objectContaining({
        payload: expect.objectContaining({
          before: { id: 'widget-1', name: 'Old Name' },
          changes: { name: 'New Name' },
        }),
      }));
    });

    it('should not update if widgetId is missing', () => {
      const context = createMockContext();
      const message = createBaseMessage('widget:update', {
        changes: { name: 'Updated' },
      });

      handleRemoteWidgetUpdate(message, context);

      expect(mockUpdateWidget).not.toHaveBeenCalled();
    });

    it('should not update if changes is missing', () => {
      const context = createMockContext();
      const message = createBaseMessage('widget:update', {
        widgetId: 'widget-1',
      });

      handleRemoteWidgetUpdate(message, context);

      expect(mockUpdateWidget).not.toHaveBeenCalled();
    });
  });

  describe('handleRemoteWidgetDelete', () => {
    it('should remove widget from canvas store', () => {
      const context = createMockContext();
      const message = createBaseMessage('widget:delete', {
        widgetId: 'widget-1',
      });

      handleRemoteWidgetDelete(message, context);

      expect(mockRemoveWidget).toHaveBeenCalledWith('widget-1');
    });

    it('should emit widget:deleted event', () => {
      const context = createMockContext();
      const message = createBaseMessage('widget:delete', {
        widgetId: 'widget-1',
      });

      handleRemoteWidgetDelete(message, context);

      expect(context.emitEvent).toHaveBeenCalledWith({
        type: 'widget:deleted',
        data: { widgetId: 'widget-1' },
      });
    });

    it('should log operation with before state', () => {
      mockGetWidget.mockReturnValue({ id: 'widget-1', name: 'Deleted Widget' });
      const context = createMockContext();
      const message = createBaseMessage('widget:delete', {
        widgetId: 'widget-1',
      });

      handleRemoteWidgetDelete(message, context);

      expect(mockLogOperation).toHaveBeenCalledWith(expect.objectContaining({
        operationType: 'widget:delete',
        payload: { data: { id: 'widget-1', name: 'Deleted Widget' } },
      }));
    });

    it('should not delete if widgetId is missing', () => {
      const context = createMockContext();
      const message = createBaseMessage('widget:delete', {});

      handleRemoteWidgetDelete(message, context);

      expect(mockRemoveWidget).not.toHaveBeenCalled();
    });
  });

  describe('handleRemoteWidgetMove', () => {
    it('should update widget position in canvas store', () => {
      const context = createMockContext();
      const message = createBaseMessage('widget:move', {
        widgetId: 'widget-1',
        position: { x: 500, y: 300 },
      });

      handleRemoteWidgetMove(message, context);

      expect(mockUpdateWidget).toHaveBeenCalledWith('widget-1', { position: { x: 500, y: 300 } });
    });

    it('should emit widget:moved event', () => {
      const context = createMockContext();
      const message = createBaseMessage('widget:move', {
        widgetId: 'widget-1',
        position: { x: 500, y: 300 },
      });

      handleRemoteWidgetMove(message, context);

      expect(context.emitEvent).toHaveBeenCalledWith({
        type: 'widget:moved',
        data: { widgetId: 'widget-1', position: { x: 500, y: 300 } },
      });
    });

    it('should log operation with before and after positions', () => {
      mockGetWidget.mockReturnValue({ id: 'widget-1', position: { x: 0, y: 0 } });
      const context = createMockContext();
      const message = createBaseMessage('widget:move', {
        widgetId: 'widget-1',
        position: { x: 500, y: 300 },
      });

      handleRemoteWidgetMove(message, context);

      expect(mockLogOperation).toHaveBeenCalledWith(expect.objectContaining({
        operationType: 'widget:move',
        payload: {
          before: { position: { x: 0, y: 0 } },
          after: { position: { x: 500, y: 300 } },
        },
      }));
    });

    it('should not move if widgetId is missing', () => {
      const context = createMockContext();
      const message = createBaseMessage('widget:move', {
        position: { x: 500, y: 300 },
      });

      handleRemoteWidgetMove(message, context);

      expect(mockUpdateWidget).not.toHaveBeenCalled();
    });

    it('should not move if position is missing', () => {
      const context = createMockContext();
      const message = createBaseMessage('widget:move', {
        widgetId: 'widget-1',
      });

      handleRemoteWidgetMove(message, context);

      expect(mockUpdateWidget).not.toHaveBeenCalled();
    });
  });

  describe('handleRemoteWidgetResize', () => {
    it('should update widget dimensions in canvas store', () => {
      const context = createMockContext();
      const message = createBaseMessage('widget:resize', {
        widgetId: 'widget-1',
        dimensions: { width: 400, height: 300 },
      });

      handleRemoteWidgetResize(message, context);

      expect(mockUpdateWidget).toHaveBeenCalledWith('widget-1', { width: 400, height: 300 });
    });

    it('should emit widget:resized event', () => {
      const context = createMockContext();
      const message = createBaseMessage('widget:resize', {
        widgetId: 'widget-1',
        dimensions: { width: 400, height: 300 },
      });

      handleRemoteWidgetResize(message, context);

      expect(context.emitEvent).toHaveBeenCalledWith({
        type: 'widget:resized',
        data: { widgetId: 'widget-1', dimensions: { width: 400, height: 300 } },
      });
    });

    it('should log operation with before and after dimensions', () => {
      mockGetWidget.mockReturnValue({ id: 'widget-1', width: 100, height: 100 });
      const context = createMockContext();
      const message = createBaseMessage('widget:resize', {
        widgetId: 'widget-1',
        dimensions: { width: 400, height: 300 },
      });

      handleRemoteWidgetResize(message, context);

      expect(mockLogOperation).toHaveBeenCalledWith(expect.objectContaining({
        operationType: 'widget:resize',
        payload: {
          before: { width: 100, height: 100 },
          after: { width: 400, height: 300 },
        },
      }));
    });
  });

  describe('handleRemoteWidgetState', () => {
    it('should merge state when partial is true', () => {
      mockGetWidget.mockReturnValue({ id: 'widget-1', state: { count: 5, name: 'Test' } });
      const context = createMockContext();
      const message = createBaseMessage('widget:state', {
        widgetId: 'widget-1',
        state: { count: 10 },
        partial: true,
      });

      handleRemoteWidgetState(message, context);

      expect(mockUpdateWidget).toHaveBeenCalledWith('widget-1', {
        state: { count: 10, name: 'Test' },
      });
    });

    it('should replace state when partial is false', () => {
      mockGetWidget.mockReturnValue({ id: 'widget-1', state: { count: 5, name: 'Test' } });
      const context = createMockContext();
      const message = createBaseMessage('widget:state', {
        widgetId: 'widget-1',
        state: { newProp: 'value' },
        partial: false,
      });

      handleRemoteWidgetState(message, context);

      expect(mockUpdateWidget).toHaveBeenCalledWith('widget-1', {
        state: { newProp: 'value' },
      });
    });

    it('should emit EventBus event', () => {
      const context = createMockContext();
      const message = createBaseMessage('widget:state', {
        widgetId: 'widget-1',
        state: { count: 10 },
        partial: true,
      });

      handleRemoteWidgetState(message, context);

      expect(context.eventBus?.emit).toHaveBeenCalledWith({
        type: 'collaboration:widget:state',
        scope: 'canvas',
        payload: { widgetId: 'widget-1', state: { count: 10 }, partial: true },
      });
    });

    it('should log operation with state changes', () => {
      mockGetWidget.mockReturnValue({ id: 'widget-1', state: { count: 5 } });
      const context = createMockContext();
      const message = createBaseMessage('widget:state', {
        widgetId: 'widget-1',
        state: { count: 10 },
        partial: true,
      });

      handleRemoteWidgetState(message, context);

      expect(mockLogOperation).toHaveBeenCalledWith(expect.objectContaining({
        operationType: 'widget:state',
        payload: expect.objectContaining({
          before: { count: 5 },
          changes: { count: 10 },
          partial: true,
        }),
      }));
    });

    it('should not update if widget not found', () => {
      mockGetWidget.mockReturnValue(null);
      const context = createMockContext();
      const message = createBaseMessage('widget:state', {
        widgetId: 'widget-nonexistent',
        state: { count: 10 },
        partial: true,
      });

      handleRemoteWidgetState(message, context);

      expect(mockUpdateWidget).not.toHaveBeenCalled();
    });
  });

  describe('handleRemoteCanvasUpdate', () => {
    it('should update canvas in extended store', () => {
      const context = createMockContext();
      const message = createBaseMessage('canvas:update', {
        canvasId: 'canvas-123',
        changes: {
          name: 'Updated Canvas',
          background: '#ffffff',
        },
      });

      handleRemoteCanvasUpdate(message, context);

      expect(mockUpdateCanvas).toHaveBeenCalledWith('canvas-123', {
        name: 'Updated Canvas',
        background: '#ffffff',
      });
    });

    it('should emit canvas:updated event', () => {
      const context = createMockContext();
      const message = createBaseMessage('canvas:update', {
        canvasId: 'canvas-123',
        changes: { name: 'Updated' },
      });

      handleRemoteCanvasUpdate(message, context);

      expect(context.emitEvent).toHaveBeenCalledWith({
        type: 'canvas:updated',
        data: { canvasId: 'canvas-123', changes: { name: 'Updated' } },
      });
    });

    it('should emit EventBus event', () => {
      const context = createMockContext();
      const message = createBaseMessage('canvas:update', {
        canvasId: 'canvas-123',
        changes: { name: 'Updated' },
      });

      handleRemoteCanvasUpdate(message, context);

      expect(context.eventBus?.emit).toHaveBeenCalledWith({
        type: 'collaboration:canvas:updated',
        scope: 'canvas',
        payload: { canvasId: 'canvas-123', changes: { name: 'Updated' } },
      });
    });

    it('should log operation', () => {
      const context = createMockContext();
      const message = createBaseMessage('canvas:update', {
        canvasId: 'canvas-123',
        changes: { name: 'Updated Canvas' },
      });

      handleRemoteCanvasUpdate(message, context);

      expect(mockLogOperation).toHaveBeenCalledWith(expect.objectContaining({
        canvasId: 'canvas-123',
        operationType: 'canvas:update',
        targetId: 'canvas-123',
        payload: { changes: { name: 'Updated Canvas' } },
      }));
    });

    it('should not update if canvasId is missing', () => {
      const context = createMockContext();
      const message = createBaseMessage('canvas:update', {
        changes: { name: 'Updated' },
      });

      handleRemoteCanvasUpdate(message, context);

      expect(mockUpdateCanvas).not.toHaveBeenCalled();
    });

    it('should not update if changes is missing', () => {
      const context = createMockContext();
      const message = createBaseMessage('canvas:update', {
        canvasId: 'canvas-123',
      });

      handleRemoteCanvasUpdate(message, context);

      expect(mockUpdateCanvas).not.toHaveBeenCalled();
    });
  });

  describe('Context without EventBus', () => {
    it('should handle missing eventBus gracefully', () => {
      const context = createMockContext({ eventBus: null });
      const message = createBaseMessage('widget:create', {
        widget: {
          id: 'widget-new',
          widgetDefId: 'counter',
          position: { x: 0, y: 0 },
          width: 100,
          height: 100,
          zIndex: 1,
        },
      });

      // Should not throw
      expect(() => handleRemoteWidgetCreate(message, context)).not.toThrow();
      expect(mockAddWidget).toHaveBeenCalled();
    });
  });

  describe('Context without currentCanvasId', () => {
    it('should not add widget when currentCanvasId is missing', () => {
      const context = createMockContext({ currentCanvasId: undefined });
      const message = createBaseMessage('widget:create', {
        widget: {
          id: 'widget-new',
          widgetDefId: 'counter',
          position: { x: 0, y: 0 },
          width: 100,
          height: 100,
          zIndex: 1,
        },
      });

      handleRemoteWidgetCreate(message, context);

      expect(mockAddWidget).not.toHaveBeenCalled();
    });
  });
});
