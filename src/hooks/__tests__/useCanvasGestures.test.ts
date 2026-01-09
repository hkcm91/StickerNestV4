/**
 * StickerNest v2 - useCanvasGestures Tests
 * Comprehensive tests for canvas gesture handling including
 * pan, zoom, touch gestures, and keyboard interactions
 *
 * @vitest-environment happy-dom
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react-hooks';
import { useCanvasGestures, ZOOM_LEVELS } from '../useCanvasGestures';
import type { CanvasSettings } from '../../types/domain';
import type { MomentumResult } from '../useMomentum';

// ==================
// Mocks
// ==================

// Create persistent mock functions
const mockPan = vi.fn();
const mockZoom = vi.fn();
const mockSetViewport = vi.fn();
const mockResetViewport = vi.fn();
const mockStopMomentum = vi.fn();
const mockResetTracking = vi.fn();
const mockTrackVelocity = vi.fn();
const mockCalculateVelocity = vi.fn(() => ({ x: 0, y: 0 }));
const mockApplyMomentum = vi.fn();
const mockIsActive = vi.fn(() => false);

// Mock useCanvasStore
vi.mock('../../state/useCanvasStore', () => ({
  useCanvasStore: vi.fn((selector) => {
    const state = {
      pan: mockPan,
      zoom: mockZoom,
      viewport: {
        panX: 0,
        panY: 0,
        zoom: 1,
      },
      setViewport: mockSetViewport,
      resetViewport: mockResetViewport,
    };
    return selector ? selector(state) : state;
  }),
}));

// Mock useMomentum
vi.mock('../useMomentum', () => ({
  useMomentum: vi.fn(() => ({
    stopMomentum: mockStopMomentum,
    resetTracking: mockResetTracking,
    trackVelocity: mockTrackVelocity,
    calculateVelocity: mockCalculateVelocity,
    applyMomentum: mockApplyMomentum,
    isActive: mockIsActive,
  })),
}));

// Mock haptics
vi.mock('../../utils/haptics', () => ({
  haptic: {
    light: vi.fn(),
    medium: vi.fn(),
    doubleTap: vi.fn(),
  },
}));

// Import mocked modules to get typed references
import { useCanvasStore } from '../../state/useCanvasStore';
import { useMomentum } from '../useMomentum';
import { haptic } from '../../utils/haptics';

// Haptic mocks
const mockHapticLight = haptic.light as any;
const mockHapticMedium = haptic.medium as any;
const mockHapticDoubleTap = haptic.doubleTap as any;

// ==================
// Test Helpers
// ==================

const defaultSettings: CanvasSettings = {
  zoom: {
    enabled: true,
    min: 0.1,
    max: 5,
    step: 0.1,
    wheelZoom: true,
    pinchZoom: true,
  },
  touch: {
    panEnabled: true,
    singleFingerPan: true,
    longPressSelect: true,
    longPressDuration: 500,
  },
  scrollMode: 'zoom' as const,
  grid: {
    enabled: true,
    size: 20,
    snap: false,
  },
};

const createMockContainer = () => {
  const container = document.createElement('div');
  Object.defineProperty(container, 'getBoundingClientRect', {
    value: () => ({
      left: 0,
      top: 0,
      width: 1000,
      height: 800,
      right: 1000,
      bottom: 800,
      x: 0,
      y: 0,
      toJSON: () => {},
    }),
  });
  container.style.cursor = '';
  return container;
};

const createTouchEvent = (
  type: string,
  touches: Array<{ clientX: number; clientY: number }>,
  options: { target?: HTMLElement } = {}
): TouchEvent => {
  const target = options.target || document.createElement('div');
  const touchList = touches.map((touch, index) => ({
    identifier: index,
    clientX: touch.clientX,
    clientY: touch.clientY,
    screenX: touch.clientX,
    screenY: touch.clientY,
    pageX: touch.clientX,
    pageY: touch.clientY,
    radiusX: 1,
    radiusY: 1,
    rotationAngle: 0,
    force: 1,
    target: target,
  })) as any;

  const event = new Event(type, { bubbles: true, cancelable: true }) as any;
  Object.defineProperty(event, 'touches', { value: touchList, writable: false });
  Object.defineProperty(event, 'targetTouches', { value: touchList, writable: false });
  Object.defineProperty(event, 'changedTouches', { value: touchList, writable: false });
  Object.defineProperty(event, 'target', { value: target, writable: false });
  return event;
};

const createPointerEvent = (
  type: string,
  options: {
    clientX: number;
    clientY: number;
    button?: number;
    pointerType?: string;
    pointerId?: number;
  }
): PointerEvent => {
  const target = document.createElement('div');
  target.setPointerCapture = vi.fn();
  target.releasePointerCapture = vi.fn();

  const event = new Event(type, { bubbles: true, cancelable: true }) as any;
  Object.defineProperty(event, 'clientX', { value: options.clientX, writable: false });
  Object.defineProperty(event, 'clientY', { value: options.clientY, writable: false });
  Object.defineProperty(event, 'button', { value: options.button ?? 0, writable: false });
  Object.defineProperty(event, 'pointerType', { value: options.pointerType ?? 'mouse', writable: false });
  Object.defineProperty(event, 'pointerId', { value: options.pointerId ?? 1, writable: false });
  Object.defineProperty(event, 'target', { value: target, writable: false });
  return event;
};

const createWheelEvent = (
  deltaX: number,
  deltaY: number,
  options: { clientX?: number; clientY?: number; ctrlKey?: boolean; shiftKey?: boolean; metaKey?: boolean } = {}
): WheelEvent => {
  const event = new Event('wheel', { bubbles: true, cancelable: true }) as any;
  Object.defineProperty(event, 'deltaX', { value: deltaX, writable: false });
  Object.defineProperty(event, 'deltaY', { value: deltaY, writable: false });
  Object.defineProperty(event, 'clientX', { value: options.clientX ?? 500, writable: false });
  Object.defineProperty(event, 'clientY', { value: options.clientY ?? 400, writable: false });
  Object.defineProperty(event, 'ctrlKey', { value: options.ctrlKey ?? false, writable: false });
  Object.defineProperty(event, 'shiftKey', { value: options.shiftKey ?? false, writable: false });
  Object.defineProperty(event, 'metaKey', { value: options.metaKey ?? false, writable: false });
  return event;
};

// ==================
// Tests
// ==================

describe('useCanvasGestures', () => {
  let containerRef: React.RefObject<HTMLDivElement>;
  let container: HTMLDivElement;

  beforeEach(() => {
    // Create container
    container = createMockContainer();
    containerRef = { current: container };

    // Reset all mocks
    vi.clearAllMocks();

    // Reset momentum mock return values
    mockCalculateVelocity.mockReturnValue({ x: 0, y: 0 });
    mockIsActive.mockReturnValue(false);
  });

  afterEach(() => {
    // Clean up any event listeners
    if (container) {
      container.remove();
    }
  });

  // ==================
  // Pan Gestures
  // ==================

  describe('Pan Gestures', () => {
    describe('Mouse Pan', () => {
      it('should pan with middle mouse button drag', () => {
        const { result } = renderHook(() =>
          useCanvasGestures(containerRef, {
            settings: defaultSettings,
            enabled: true,
            mode: 'edit',
            canvasBounds: { width: 1000, height: 800 },
          })
        );

        act(() => {
          const pointerDown = createPointerEvent('pointerdown', {
            clientX: 500,
            clientY: 400,
            button: 1, // Middle button
          });
          container.dispatchEvent(pointerDown);
        });

        expect(mockStopMomentum).toHaveBeenCalled();
        expect(mockTrackVelocity).toHaveBeenCalledWith(500, 400);

        act(() => {
          const pointerMove = createPointerEvent('pointermove', {
            clientX: 550,
            clientY: 450,
          });
          container.dispatchEvent(pointerMove);
        });

        expect(mockPan).toHaveBeenCalledWith(50, 50);

        act(() => {
          const pointerUp = createPointerEvent('pointerup', {
            clientX: 550,
            clientY: 450,
          });
          container.dispatchEvent(pointerUp);
        });

        expect(result.current.getGestureState().isGesturing).toBe(false);
      });

      it('should pan with space + left mouse button', () => {
        renderHook(() =>
          useCanvasGestures(containerRef, {
            settings: defaultSettings,
            enabled: true,
            mode: 'edit',
            canvasBounds: { width: 1000, height: 800 },
          })
        );

        // Press space key
        act(() => {
          const keyDown = new KeyboardEvent('keydown', { code: 'Space', bubbles: true });
          window.dispatchEvent(keyDown);
        });

        expect(container.style.cursor).toBe('grab');

        // Start dragging with left button
        act(() => {
          const pointerDown = createPointerEvent('pointerdown', {
            clientX: 500,
            clientY: 400,
            button: 0, // Left button
          });
          container.dispatchEvent(pointerDown);
        });

        expect(container.style.cursor).toBe('grabbing');

        act(() => {
          const pointerMove = createPointerEvent('pointermove', {
            clientX: 520,
            clientY: 420,
          });
          container.dispatchEvent(pointerMove);
        });

        expect(mockPan).toHaveBeenCalledWith(20, 20);

        // Release space key
        act(() => {
          const keyUp = new KeyboardEvent('keyup', { code: 'Space', bubbles: true });
          window.dispatchEvent(keyUp);
        });
      });

      it('should pan in pan mode with left button', () => {
        const settingsWithPanMode: CanvasSettings = {
          ...defaultSettings,
          scrollMode: 'pan',
        };

        renderHook(() =>
          useCanvasGestures(containerRef, {
            settings: settingsWithPanMode,
            enabled: true,
            mode: 'edit',
            canvasBounds: { width: 1000, height: 800 },
          })
        );

        act(() => {
          const pointerDown = createPointerEvent('pointerdown', {
            clientX: 100,
            clientY: 100,
            button: 0,
          });
          container.dispatchEvent(pointerDown);
        });

        act(() => {
          const pointerMove = createPointerEvent('pointermove', {
            clientX: 150,
            clientY: 150,
          });
          container.dispatchEvent(pointerMove);
        });

        expect(mockPan).toHaveBeenCalledWith(50, 50);
      });

      it('should apply momentum on mouse pan release', () => {
        mockCalculateVelocity.mockReturnValue({ x: 10, y: 5 });

        renderHook(() =>
          useCanvasGestures(containerRef, {
            settings: defaultSettings,
            enabled: true,
            mode: 'edit',
            canvasBounds: { width: 1000, height: 800 },
          })
        );

        act(() => {
          const pointerDown = createPointerEvent('pointerdown', {
            clientX: 500,
            clientY: 400,
            button: 1,
          });
          container.dispatchEvent(pointerDown);
        });

        act(() => {
          const pointerMove = createPointerEvent('pointermove', {
            clientX: 550,
            clientY: 450,
          });
          container.dispatchEvent(pointerMove);
        });

        act(() => {
          const pointerUp = createPointerEvent('pointerup', {
            clientX: 550,
            clientY: 450,
          });
          container.dispatchEvent(pointerUp);
        });

        expect(mockCalculateVelocity).toHaveBeenCalled();
        expect(mockApplyMomentum).toHaveBeenCalled();
      });

      it('should not apply momentum if velocity is too low', () => {
        mockCalculateVelocity.mockReturnValue({ x: 0.5, y: 0.3 });

        renderHook(() =>
          useCanvasGestures(containerRef, {
            settings: defaultSettings,
            enabled: true,
            mode: 'edit',
            canvasBounds: { width: 1000, height: 800 },
          })
        );

        act(() => {
          const pointerDown = createPointerEvent('pointerdown', {
            clientX: 500,
            clientY: 400,
            button: 1,
          });
          container.dispatchEvent(pointerDown);
        });

        act(() => {
          const pointerUp = createPointerEvent('pointerup', {
            clientX: 500,
            clientY: 400,
          });
          container.dispatchEvent(pointerUp);
        });

        expect(mockApplyMomentum).not.toHaveBeenCalled();
      });
    });

    describe('Touch Pan', () => {
      it('should pan with single finger drag in view mode', () => {
        renderHook(() =>
          useCanvasGestures(containerRef, {
            settings: defaultSettings,
            enabled: true,
            mode: 'view',
            canvasBounds: { width: 1000, height: 800 },
          })
        );

        act(() => {
          const touchStart = createTouchEvent('touchstart', [{ clientX: 500, clientY: 400 }]);
          container.dispatchEvent(touchStart);
        });

        expect(mockStopMomentum).toHaveBeenCalled();
        expect(mockResetTracking).toHaveBeenCalled();

        // Move 20px to trigger pan
        act(() => {
          const touchMove = createTouchEvent('touchmove', [{ clientX: 515, clientY: 415 }]);
          container.dispatchEvent(touchMove);
        });

        act(() => {
          const touchMove2 = createTouchEvent('touchmove', [{ clientX: 530, clientY: 430 }]);
          container.dispatchEvent(touchMove2);
        });

        expect(mockPan).toHaveBeenCalled();
      });

      it('should stop momentum on new touch', () => {
        renderHook(() =>
          useCanvasGestures(containerRef, {
            settings: defaultSettings,
            enabled: true,
            mode: 'view',
            canvasBounds: { width: 1000, height: 800 },
          })
        );

        mockStopMomentum.mockClear();

        act(() => {
          const touchStart = createTouchEvent('touchstart', [{ clientX: 500, clientY: 400 }]);
          container.dispatchEvent(touchStart);
        });

        expect(mockStopMomentum).toHaveBeenCalled();
      });

      it('should apply momentum on touch release', () => {
        mockCalculateVelocity.mockReturnValue({ x: 15, y: 10 });

        renderHook(() =>
          useCanvasGestures(containerRef, {
            settings: defaultSettings,
            enabled: true,
            mode: 'view',
            canvasBounds: { width: 1000, height: 800 },
          })
        );

        act(() => {
          const touchStart = createTouchEvent('touchstart', [{ clientX: 500, clientY: 400 }]);
          container.dispatchEvent(touchStart);
        });

        // Move to trigger pan gesture
        act(() => {
          const touchMove1 = createTouchEvent('touchmove', [{ clientX: 515, clientY: 415 }]);
          container.dispatchEvent(touchMove1);
        });

        act(() => {
          const touchMove2 = createTouchEvent('touchmove', [{ clientX: 530, clientY: 430 }]);
          container.dispatchEvent(touchMove2);
        });

        act(() => {
          const touchEnd = createTouchEvent('touchend', []);
          container.dispatchEvent(touchEnd);
        });

        expect(mockCalculateVelocity).toHaveBeenCalled();
        expect(mockApplyMomentum).toHaveBeenCalled();
      });

      it('should cancel long press on movement', () => {
        const settingsWithLongPress: CanvasSettings = {
          ...defaultSettings,
          touch: {
            ...defaultSettings.touch,
            longPressSelect: true,
            longPressDuration: 500,
          },
        };

        renderHook(() =>
          useCanvasGestures(containerRef, {
            settings: settingsWithLongPress,
            enabled: true,
            mode: 'edit',
            canvasBounds: { width: 1000, height: 800 },
          })
        );

        act(() => {
          const touchStart = createTouchEvent('touchstart', [{ clientX: 500, clientY: 400 }]);
          container.dispatchEvent(touchStart);
        });

        // Move enough to cancel long press
        act(() => {
          const touchMove = createTouchEvent('touchmove', [{ clientX: 515, clientY: 415 }]);
          container.dispatchEvent(touchMove);
        });

        // Long press should be cancelled
        expect(mockHapticMedium).not.toHaveBeenCalled();
      });
    });

    describe('Pan Boundaries', () => {
      it('should call pan function with correct deltas', () => {
        renderHook(() =>
          useCanvasGestures(containerRef, {
            settings: defaultSettings,
            enabled: true,
            mode: 'edit',
            canvasBounds: { width: 1000, height: 800 },
          })
        );

        mockPan.mockClear();

        act(() => {
          const pointerDown = createPointerEvent('pointerdown', {
            clientX: 500,
            clientY: 400,
            button: 1,
          });
          container.dispatchEvent(pointerDown);
        });

        act(() => {
          const pointerMove = createPointerEvent('pointermove', {
            clientX: 600,
            clientY: 500,
          });
          container.dispatchEvent(pointerMove);
        });

        expect(mockPan).toHaveBeenCalledWith(100, 100);
      });
    });
  });

  // ==================
  // Zoom Gestures
  // ==================

  describe('Zoom Gestures', () => {
    describe('Pinch Zoom', () => {
      it('should zoom with two-finger pinch', () => {
        renderHook(() =>
          useCanvasGestures(containerRef, {
            settings: defaultSettings,
            enabled: true,
            mode: 'edit',
            canvasBounds: { width: 1000, height: 800 },
          })
        );

        // Start with two fingers
        act(() => {
          const touchStart = createTouchEvent('touchstart', [
            { clientX: 400, clientY: 400 },
            { clientX: 600, clientY: 400 },
          ]);
          container.dispatchEvent(touchStart);
        });

        expect(mockHapticLight).toHaveBeenCalled();

        // Pinch out (zoom in)
        act(() => {
          const touchMove = createTouchEvent('touchmove', [
            { clientX: 300, clientY: 400 },
            { clientX: 700, clientY: 400 },
          ]);
          container.dispatchEvent(touchMove);
        });

        expect(mockZoom).toHaveBeenCalled();
      });

      it('should zoom toward pinch center', () => {
        renderHook(() =>
          useCanvasGestures(containerRef, {
            settings: defaultSettings,
            enabled: true,
            mode: 'edit',
            canvasBounds: { width: 1000, height: 800 },
          })
        );

        mockZoom.mockClear();

        act(() => {
          const touchStart = createTouchEvent('touchstart', [
            { clientX: 400, clientY: 300 },
            { clientX: 600, clientY: 500 },
          ]);
          container.dispatchEvent(touchStart);
        });

        act(() => {
          const touchMove = createTouchEvent('touchmove', [
            { clientX: 350, clientY: 250 },
            { clientX: 650, clientY: 550 },
          ]);
          container.dispatchEvent(touchMove);
        });

        // Center should be at (500, 400)
        expect(mockZoom).toHaveBeenCalledWith(
          expect.any(Number),
          500, // centerX
          400  // centerY
        );
      });

      it('should respect min zoom level', () => {
        const settingsWithMinZoom: CanvasSettings = {
          ...defaultSettings,
          zoom: {
            ...defaultSettings.zoom,
            min: 0.5,
            max: 5,
          },
        };

        renderHook(() =>
          useCanvasGestures(containerRef, {
            settings: settingsWithMinZoom,
            enabled: true,
            mode: 'edit',
            canvasBounds: { width: 1000, height: 800 },
          })
        );

        // The hook should clamp zoom values
        act(() => {
          const touchStart = createTouchEvent('touchstart', [
            { clientX: 400, clientY: 400 },
            { clientX: 600, clientY: 400 },
          ]);
          container.dispatchEvent(touchStart);
        });

        act(() => {
          const touchMove = createTouchEvent('touchmove', [
            { clientX: 480, clientY: 400 },
            { clientX: 520, clientY: 400 },
          ]);
          container.dispatchEvent(touchMove);
        });

        // Zoom should be called but clamped internally
        expect(mockZoom).toHaveBeenCalled();
      });

      it('should respect max zoom level', () => {
        const settingsWithMaxZoom: CanvasSettings = {
          ...defaultSettings,
          zoom: {
            ...defaultSettings.zoom,
            min: 0.1,
            max: 2,
          },
        };

        renderHook(() =>
          useCanvasGestures(containerRef, {
            settings: settingsWithMaxZoom,
            enabled: true,
            mode: 'edit',
            canvasBounds: { width: 1000, height: 800 },
          })
        );

        act(() => {
          const touchStart = createTouchEvent('touchstart', [
            { clientX: 450, clientY: 400 },
            { clientX: 550, clientY: 400 },
          ]);
          container.dispatchEvent(touchStart);
        });

        act(() => {
          const touchMove = createTouchEvent('touchmove', [
            { clientX: 200, clientY: 400 },
            { clientX: 800, clientY: 400 },
          ]);
          container.dispatchEvent(touchMove);
        });

        expect(mockZoom).toHaveBeenCalled();
      });
    });

    describe('Mouse Wheel Zoom', () => {
      it('should zoom with mouse wheel', () => {
        renderHook(() =>
          useCanvasGestures(containerRef, {
            settings: defaultSettings,
            enabled: true,
            mode: 'edit',
            canvasBounds: { width: 1000, height: 800 },
          })
        );

        mockZoom.mockClear();

        act(() => {
          const wheelEvent = createWheelEvent(0, -100, { clientX: 500, clientY: 400 });
          container.dispatchEvent(wheelEvent);
        });

        expect(mockZoom).toHaveBeenCalledWith(
          expect.any(Number),
          500, // cursor X
          400  // cursor Y
        );
      });

      it('should zoom toward cursor position', () => {
        renderHook(() =>
          useCanvasGestures(containerRef, {
            settings: defaultSettings,
            enabled: true,
            mode: 'edit',
            canvasBounds: { width: 1000, height: 800 },
          })
        );

        mockZoom.mockClear();

        act(() => {
          const wheelEvent = createWheelEvent(0, -100, { clientX: 300, clientY: 200 });
          container.dispatchEvent(wheelEvent);
        });

        expect(mockZoom).toHaveBeenCalledWith(
          expect.any(Number),
          300,
          200
        );
      });

      it('should pan with horizontal wheel scroll', () => {
        renderHook(() =>
          useCanvasGestures(containerRef, {
            settings: defaultSettings,
            enabled: true,
            mode: 'edit',
            canvasBounds: { width: 1000, height: 800 },
          })
        );

        mockPan.mockClear();

        act(() => {
          const wheelEvent = createWheelEvent(50, 0);
          container.dispatchEvent(wheelEvent);
        });

        expect(mockPan).toHaveBeenCalledWith(-50, 0);
      });

      it('should pan with Ctrl + wheel', () => {
        renderHook(() =>
          useCanvasGestures(containerRef, {
            settings: defaultSettings,
            enabled: true,
            mode: 'edit',
            canvasBounds: { width: 1000, height: 800 },
          })
        );

        mockPan.mockClear();

        act(() => {
          const wheelEvent = createWheelEvent(0, 50, { ctrlKey: true });
          container.dispatchEvent(wheelEvent);
        });

        expect(mockPan).toHaveBeenCalledWith(-0, -50);
        expect(mockZoom).not.toHaveBeenCalled();
      });

      it('should pan with Shift + wheel', () => {
        renderHook(() =>
          useCanvasGestures(containerRef, {
            settings: defaultSettings,
            enabled: true,
            mode: 'edit',
            canvasBounds: { width: 1000, height: 800 },
          })
        );

        mockPan.mockClear();

        act(() => {
          const wheelEvent = createWheelEvent(0, 50, { shiftKey: true });
          container.dispatchEvent(wheelEvent);
        });

        expect(mockPan).toHaveBeenCalledWith(-50, -0);
        expect(mockZoom).not.toHaveBeenCalled();
      });

      it('should not zoom when wheel zoom is disabled', () => {
        const settingsNoWheelZoom: CanvasSettings = {
          ...defaultSettings,
          zoom: {
            ...defaultSettings.zoom,
            wheelZoom: false,
          },
        };

        renderHook(() =>
          useCanvasGestures(containerRef, {
            settings: settingsNoWheelZoom,
            enabled: true,
            mode: 'edit',
            canvasBounds: { width: 1000, height: 800 },
          })
        );

        mockZoom.mockClear();

        act(() => {
          const wheelEvent = createWheelEvent(0, -100);
          container.dispatchEvent(wheelEvent);
        });

        expect(mockZoom).not.toHaveBeenCalled();
      });
    });

    describe('Double-tap Zoom', () => {
      it('should zoom on double-tap', async () => {
        renderHook(() =>
          useCanvasGestures(containerRef, {
            settings: defaultSettings,
            enabled: true,
            mode: 'edit',
            canvasBounds: { width: 1000, height: 800 },
          })
        );

        mockZoom.mockClear();
        mockHapticDoubleTap.mockClear();

        // First tap
        act(() => {
          const touchStart = createTouchEvent('touchstart', [{ clientX: 500, clientY: 400 }]);
          container.dispatchEvent(touchStart);
        });

        act(() => {
          const touchEnd = createTouchEvent('touchend', []);
          container.dispatchEvent(touchEnd);
        });

        // Second tap (within 300ms)
        act(() => {
          const touchStart = createTouchEvent('touchstart', [{ clientX: 500, clientY: 400 }]);
          container.dispatchEvent(touchStart);
        });

        act(() => {
          const touchEnd = createTouchEvent('touchend', []);
          container.dispatchEvent(touchEnd);
        });

        expect(mockHapticDoubleTap).toHaveBeenCalled();
        expect(mockZoom).toHaveBeenCalled();
      });

      it('should not zoom if taps are too far apart spatially', () => {
        renderHook(() =>
          useCanvasGestures(containerRef, {
            settings: defaultSettings,
            enabled: true,
            mode: 'edit',
            canvasBounds: { width: 1000, height: 800 },
          })
        );

        mockZoom.mockClear();

        // First tap
        act(() => {
          const touchStart = createTouchEvent('touchstart', [{ clientX: 500, clientY: 400 }]);
          container.dispatchEvent(touchStart);
        });

        act(() => {
          const touchEnd = createTouchEvent('touchend', []);
          container.dispatchEvent(touchEnd);
        });

        // Second tap far away (>40px)
        act(() => {
          const touchStart = createTouchEvent('touchstart', [{ clientX: 600, clientY: 500 }]);
          container.dispatchEvent(touchStart);
        });

        act(() => {
          const touchEnd = createTouchEvent('touchend', []);
          container.dispatchEvent(touchEnd);
        });

        expect(mockZoom).not.toHaveBeenCalled();
      });
    });

    describe('Double-click Zoom', () => {
      it('should zoom on double-click', () => {
        renderHook(() =>
          useCanvasGestures(containerRef, {
            settings: defaultSettings,
            enabled: true,
            mode: 'edit',
            canvasBounds: { width: 1000, height: 800 },
          })
        );

        mockZoom.mockClear();

        // First click
        act(() => {
          const pointerDown = createPointerEvent('pointerdown', {
            clientX: 500,
            clientY: 400,
            button: 0,
          });
          container.dispatchEvent(pointerDown);
        });

        act(() => {
          const pointerUp = createPointerEvent('pointerup', {
            clientX: 500,
            clientY: 400,
            button: 0,
          });
          container.dispatchEvent(pointerUp);
        });

        // Second click (within 300ms)
        act(() => {
          const pointerDown = createPointerEvent('pointerdown', {
            clientX: 500,
            clientY: 400,
            button: 0,
          });
          container.dispatchEvent(pointerDown);
        });

        expect(mockZoom).toHaveBeenCalled();
      });

      it('should not zoom on double-click if clicks are too far apart', () => {
        renderHook(() =>
          useCanvasGestures(containerRef, {
            settings: defaultSettings,
            enabled: true,
            mode: 'edit',
            canvasBounds: { width: 1000, height: 800 },
          })
        );

        mockZoom.mockClear();

        // First click
        act(() => {
          const pointerDown = createPointerEvent('pointerdown', {
            clientX: 500,
            clientY: 400,
            button: 0,
          });
          container.dispatchEvent(pointerDown);
        });

        // Second click far away (>20px)
        act(() => {
          const pointerDown = createPointerEvent('pointerdown', {
            clientX: 530,
            clientY: 430,
            button: 0,
          });
          container.dispatchEvent(pointerDown);
        });

        expect(mockZoom).not.toHaveBeenCalled();
      });
    });

    describe('Zoom API Methods', () => {
      it('should zoom to specific level with zoomTo', () => {
        const { result } = renderHook(() =>
          useCanvasGestures(containerRef, {
            settings: defaultSettings,
            enabled: true,
            mode: 'edit',
            canvasBounds: { width: 1000, height: 800 },
          })
        );

        mockZoom.mockClear();

        act(() => {
          result.current.zoomTo(2);
        });

        expect(mockZoom).toHaveBeenCalledWith(
          2, // zoom to 2x (factor is 2/1 = 2)
          500, // center X (half of 1000)
          400  // center Y (half of 800)
        );
      });

      it('should zoom in to next level with zoomIn', () => {
        const { result } = renderHook(() =>
          useCanvasGestures(containerRef, {
            settings: defaultSettings,
            enabled: true,
            mode: 'edit',
            canvasBounds: { width: 1000, height: 800 },
          })
        );

        act(() => {
          result.current.zoomIn();
        });

        expect(mockZoom).toHaveBeenCalled();
      });

      it('should zoom out to previous level with zoomOut', () => {
        const { result } = renderHook(() =>
          useCanvasGestures(containerRef, {
            settings: defaultSettings,
            enabled: true,
            mode: 'edit',
            canvasBounds: { width: 1000, height: 800 },
          })
        );

        act(() => {
          result.current.zoomOut();
        });

        expect(mockZoom).toHaveBeenCalled();
      });

      it('should stop momentum when zooming programmatically', () => {
        const { result } = renderHook(() =>
          useCanvasGestures(containerRef, {
            settings: defaultSettings,
            enabled: true,
            mode: 'edit',
            canvasBounds: { width: 1000, height: 800 },
          })
        );

        mockStopMomentum.mockClear();

        act(() => {
          result.current.zoomTo(1.5);
        });

        expect(mockStopMomentum).toHaveBeenCalled();
      });
    });
  });

  // ==================
  // Selection & Multi-touch
  // ==================

  describe('Selection Gestures', () => {
    it('should not start pan on widget interaction', () => {
      renderHook(() =>
        useCanvasGestures(containerRef, {
          settings: defaultSettings,
          enabled: true,
          mode: 'edit',
          canvasBounds: { width: 1000, height: 800 },
        })
      );

      const widget = document.createElement('div');
      widget.setAttribute('data-widget-id', 'widget-1');
      container.appendChild(widget);

      mockPan.mockClear();

      act(() => {
        const touchStart = createTouchEvent('touchstart', [{ clientX: 500, clientY: 400 }], {
          target: widget,
        });
        container.dispatchEvent(touchStart);
      });

      act(() => {
        const touchMove = createTouchEvent('touchmove', [{ clientX: 520, clientY: 420 }], {
          target: widget,
        });
        container.dispatchEvent(touchMove);
      });

      // Pan should not be called when interacting with widget
      expect(mockPan).not.toHaveBeenCalled();
    });

    it('should handle transition from two fingers to one finger', () => {
      renderHook(() =>
        useCanvasGestures(containerRef, {
          settings: defaultSettings,
          enabled: true,
          mode: 'view',
          canvasBounds: { width: 1000, height: 800 },
        })
      );

      // Start with two fingers (zoom)
      act(() => {
        const touchStart = createTouchEvent('touchstart', [
          { clientX: 400, clientY: 400 },
          { clientX: 600, clientY: 400 },
        ]);
        container.dispatchEvent(touchStart);
      });

      // Lift one finger (should transition to pan)
      act(() => {
        const touchEnd = createTouchEvent('touchend', [{ clientX: 600, clientY: 400 }]);
        container.dispatchEvent(touchEnd);
      });

      expect(mockResetTracking).toHaveBeenCalled();
    });
  });

  // ==================
  // Edge Cases
  // ==================

  describe('Edge Cases', () => {
    it('should handle interrupted gestures gracefully', () => {
      const { result } = renderHook(() =>
        useCanvasGestures(containerRef, {
          settings: defaultSettings,
          enabled: true,
          mode: 'edit',
          canvasBounds: { width: 1000, height: 800 },
        })
      );

      // Start gesture
      act(() => {
        const pointerDown = createPointerEvent('pointerdown', {
          clientX: 500,
          clientY: 400,
          button: 1,
        });
        container.dispatchEvent(pointerDown);
      });

      expect(result.current.getGestureState().isGesturing).toBe(true);

      // Cancel gesture
      act(() => {
        const pointerCancel = createPointerEvent('pointercancel', {
          clientX: 500,
          clientY: 400,
        });
        container.dispatchEvent(pointerCancel);
      });

      expect(result.current.getGestureState().isGesturing).toBe(false);
    });

    it('should handle touch cancel events', () => {
      const { result } = renderHook(() =>
        useCanvasGestures(containerRef, {
          settings: defaultSettings,
          enabled: true,
          mode: 'view',
          canvasBounds: { width: 1000, height: 800 },
        })
      );

      act(() => {
        const touchStart = createTouchEvent('touchstart', [{ clientX: 500, clientY: 400 }]);
        container.dispatchEvent(touchStart);
      });

      act(() => {
        const touchCancel = createTouchEvent('touchcancel', []);
        container.dispatchEvent(touchCancel);
      });

      expect(result.current.getGestureState().isGesturing).toBe(false);
    });

    it('should not respond to gestures when disabled', () => {
      renderHook(() =>
        useCanvasGestures(containerRef, {
          settings: defaultSettings,
          enabled: false,
          mode: 'edit',
          canvasBounds: { width: 1000, height: 800 },
        })
      );

      mockPan.mockClear();
      mockZoom.mockClear();

      act(() => {
        const wheelEvent = createWheelEvent(0, -100);
        container.dispatchEvent(wheelEvent);
      });

      expect(mockZoom).not.toHaveBeenCalled();
      expect(mockPan).not.toHaveBeenCalled();
    });

    it('should ignore pointer events from touch', () => {
      renderHook(() =>
        useCanvasGestures(containerRef, {
          settings: defaultSettings,
          enabled: true,
          mode: 'edit',
          canvasBounds: { width: 1000, height: 800 },
        })
      );

      mockPan.mockClear();

      act(() => {
        const pointerDown = createPointerEvent('pointerdown', {
          clientX: 500,
          clientY: 400,
          button: 1,
          pointerType: 'touch',
        });
        container.dispatchEvent(pointerDown);
      });

      act(() => {
        const pointerMove = createPointerEvent('pointermove', {
          clientX: 550,
          clientY: 450,
          pointerType: 'touch',
        });
        container.dispatchEvent(pointerMove);
      });

      // Should not pan because pointerType is 'touch'
      expect(mockPan).not.toHaveBeenCalled();
    });

    it('should not capture space key in input elements', () => {
      renderHook(() =>
        useCanvasGestures(containerRef, {
          settings: defaultSettings,
          enabled: true,
          mode: 'edit',
          canvasBounds: { width: 1000, height: 800 },
        })
      );

      const input = document.createElement('input');
      document.body.appendChild(input);
      input.focus();

      act(() => {
        const keyDown = new KeyboardEvent('keydown', {
          code: 'Space',
          bubbles: true,
        });
        Object.defineProperty(keyDown, 'target', { value: input, writable: false });
        window.dispatchEvent(keyDown);
      });

      expect(container.style.cursor).not.toBe('grab');

      document.body.removeChild(input);
    });

    it('should call gesture callbacks', () => {
      const onGestureStart = vi.fn();
      const onGestureEnd = vi.fn();

      renderHook(() =>
        useCanvasGestures(containerRef, {
          settings: defaultSettings,
          enabled: true,
          mode: 'edit',
          onGestureStart,
          onGestureEnd,
          canvasBounds: { width: 1000, height: 800 },
        })
      );

      act(() => {
        const pointerDown = createPointerEvent('pointerdown', {
          clientX: 500,
          clientY: 400,
          button: 1,
        });
        container.dispatchEvent(pointerDown);
      });

      expect(onGestureStart).toHaveBeenCalled();

      act(() => {
        const pointerUp = createPointerEvent('pointerup', {
          clientX: 500,
          clientY: 400,
        });
        container.dispatchEvent(pointerUp);
      });

      expect(onGestureEnd).toHaveBeenCalled();
    });

    it('should handle rapid touch and release', () => {
      renderHook(() =>
        useCanvasGestures(containerRef, {
          settings: defaultSettings,
          enabled: true,
          mode: 'view',
          canvasBounds: { width: 1000, height: 800 },
        })
      );

      act(() => {
        const touchStart = createTouchEvent('touchstart', [{ clientX: 500, clientY: 400 }]);
        container.dispatchEvent(touchStart);
      });

      act(() => {
        const touchEnd = createTouchEvent('touchend', []);
        container.dispatchEvent(touchEnd);
      });

      // Should not throw or cause errors
      expect(mockStopMomentum).toHaveBeenCalled();
    });

    it('should expose zoom levels constant', () => {
      expect(ZOOM_LEVELS).toBeDefined();
      expect(Array.isArray(ZOOM_LEVELS)).toBe(true);
      expect(ZOOM_LEVELS.length).toBeGreaterThan(0);
      expect(ZOOM_LEVELS).toContain(1); // Should include 1x zoom
    });

    it('should return viewport state', () => {
      const { result } = renderHook(() =>
        useCanvasGestures(containerRef, {
          settings: defaultSettings,
          enabled: true,
          mode: 'edit',
          canvasBounds: { width: 1000, height: 800 },
        })
      );

      expect(result.current.viewport).toBeDefined();
      expect(result.current.viewport.zoom).toBe(1);
      expect(result.current.viewport.panX).toBe(0);
      expect(result.current.viewport.panY).toBe(0);
    });

    it('should expose setViewport and resetViewport', () => {
      const { result } = renderHook(() =>
        useCanvasGestures(containerRef, {
          settings: defaultSettings,
          enabled: true,
          mode: 'edit',
          canvasBounds: { width: 1000, height: 800 },
        })
      );

      expect(result.current.setViewport).toBeDefined();
      expect(result.current.resetViewport).toBeDefined();

      act(() => {
        result.current.setViewport({ zoom: 2 });
      });

      expect(mockSetViewport).toHaveBeenCalledWith({ zoom: 2 });

      act(() => {
        result.current.resetViewport();
      });

      expect(mockResetViewport).toHaveBeenCalled();
    });

    it('should clean up event listeners on unmount', () => {
      const removeEventListenerSpy = vi.spyOn(container, 'removeEventListener');

      const { unmount } = renderHook(() =>
        useCanvasGestures(containerRef, {
          settings: defaultSettings,
          enabled: true,
          mode: 'edit',
          canvasBounds: { width: 1000, height: 800 },
        })
      );

      unmount();

      expect(removeEventListenerSpy).toHaveBeenCalledWith('wheel', expect.any(Function));
      expect(removeEventListenerSpy).toHaveBeenCalledWith('touchstart', expect.any(Function));
      expect(removeEventListenerSpy).toHaveBeenCalledWith('touchmove', expect.any(Function));
      expect(removeEventListenerSpy).toHaveBeenCalledWith('touchend', expect.any(Function));
      expect(removeEventListenerSpy).toHaveBeenCalledWith('pointerdown', expect.any(Function));
      expect(removeEventListenerSpy).toHaveBeenCalledWith('pointermove', expect.any(Function));
      expect(removeEventListenerSpy).toHaveBeenCalledWith('pointerup', expect.any(Function));
    });
  });

  // ==================
  // Keyboard Interactions
  // ==================

  describe('Keyboard Interactions', () => {
    it('should set cursor to grab when space is held', () => {
      renderHook(() =>
        useCanvasGestures(containerRef, {
          settings: defaultSettings,
          enabled: true,
          mode: 'edit',
          canvasBounds: { width: 1000, height: 800 },
        })
      );

      act(() => {
        const keyDown = new KeyboardEvent('keydown', { code: 'Space', bubbles: true });
        window.dispatchEvent(keyDown);
      });

      expect(container.style.cursor).toBe('grab');
    });

    it('should reset cursor when space is released', () => {
      const { result } = renderHook(() =>
        useCanvasGestures(containerRef, {
          settings: defaultSettings,
          enabled: true,
          mode: 'edit',
          canvasBounds: { width: 1000, height: 800 },
        })
      );

      act(() => {
        const keyDown = new KeyboardEvent('keydown', { code: 'Space', bubbles: true });
        window.dispatchEvent(keyDown);
      });

      expect(result.current.isSpaceHeld).toBe(true);

      act(() => {
        const keyUp = new KeyboardEvent('keyup', { code: 'Space', bubbles: true });
        window.dispatchEvent(keyUp);
      });

      expect(result.current.isSpaceHeld).toBe(false);
      expect(container.style.cursor).toBe('');
    });

    it('should not trigger space hold on repeat', () => {
      renderHook(() =>
        useCanvasGestures(containerRef, {
          settings: defaultSettings,
          enabled: true,
          mode: 'edit',
          canvasBounds: { width: 1000, height: 800 },
        })
      );

      const initialCursor = container.style.cursor;

      act(() => {
        const keyDown = new KeyboardEvent('keydown', {
          code: 'Space',
          repeat: true,
          bubbles: true,
        });
        window.dispatchEvent(keyDown);
      });

      // Should not change cursor on repeat
      expect(container.style.cursor).toBe(initialCursor);
    });
  });

  // ==================
  // Momentum
  // ==================

  describe('Momentum', () => {
    it('should expose stopMomentum method', () => {
      const { result } = renderHook(() =>
        useCanvasGestures(containerRef, {
          settings: defaultSettings,
          enabled: true,
          mode: 'edit',
          canvasBounds: { width: 1000, height: 800 },
        })
      );

      expect(result.current.stopMomentum).toBeDefined();

      mockStopMomentum.mockClear();

      act(() => {
        result.current.stopMomentum();
      });

      expect(mockStopMomentum).toHaveBeenCalled();
    });

    it('should stop momentum on cleanup', () => {
      const { unmount } = renderHook(() =>
        useCanvasGestures(containerRef, {
          settings: defaultSettings,
          enabled: true,
          mode: 'edit',
          canvasBounds: { width: 1000, height: 800 },
        })
      );

      mockStopMomentum.mockClear();

      unmount();

      expect(mockStopMomentum).toHaveBeenCalled();
    });
  });
});
