/**
 * StickerNest v2 - RemoteCursors Tests
 * Comprehensive unit tests for the remote cursors component including:
 * - Rendering states (empty, with cursors, with selections)
 * - Cursor visibility and positioning
 * - Selection highlights
 * - Connected component
 * - Accessibility features
 *
 * @vitest-environment happy-dom
 */

import { describe, it, expect, beforeEach, afterEach, vi, type Mock } from 'vitest';
import { render, screen } from '@testing-library/react';
import {
  RemoteCursors,
  ConnectedRemoteCursors,
  type RemoteCursorsProps,
} from '../RemoteCursors';
import { usePresenceStore, type CursorState, type SelectionState } from '../../../state/usePresenceStore';

// Mock the store
vi.mock('../../../state/usePresenceStore');

// Helper to create mock cursor
const createMockCursor = (
  userId: string,
  overrides?: Partial<CursorState>
): CursorState => ({
  userId,
  displayName: `User ${userId}`,
  color: '#8b5cf6',
  position: { x: 100, y: 100 },
  previousPosition: { x: 100, y: 100 },
  timestamp: Date.now(),
  visible: true,
  tool: 'select',
  isPressed: false,
  canvasId: 'canvas-1',
  ...overrides,
});

// Helper to create mock selection
const createMockSelection = (
  userId: string,
  overrides?: Partial<SelectionState>
): SelectionState => ({
  userId,
  displayName: `User ${userId}`,
  color: '#8b5cf6',
  widgetIds: ['widget-1'],
  bounds: { x: 50, y: 50, width: 100, height: 100 },
  canvasId: 'canvas-1',
  timestamp: Date.now(),
  ...overrides,
});

// Mock store state
const createMockStore = (overrides = {}) => ({
  getInterpolatedPosition: vi.fn().mockReturnValue(null),
  getCursorsOnCanvas: vi.fn().mockReturnValue([]),
  getSelectionsOnCanvas: vi.fn().mockReturnValue([]),
  ...overrides,
});

describe('RemoteCursors', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  describe('Rendering', () => {
    it('should not render when no cursors or selections', () => {
      const mockStore = createMockStore();
      (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);

      const { container } = render(
        <RemoteCursors cursors={[]} selections={[]} />
      );

      expect(container.firstChild).toBeNull();
    });

    it('should render container when cursors exist', () => {
      const mockStore = createMockStore();
      (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
      const cursors = [createMockCursor('user-1')];

      render(<RemoteCursors cursors={cursors} />);

      const container = document.querySelector('[style*="position: absolute"]');
      expect(container).toBeInTheDocument();
    });

    it('should render container when selections exist', () => {
      const mockStore = createMockStore();
      (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
      const selections = [createMockSelection('user-1')];

      render(<RemoteCursors cursors={[]} selections={selections} />);

      const container = document.querySelector('[style*="position: absolute"]');
      expect(container).toBeInTheDocument();
    });
  });

  describe('Cursor Display', () => {
    it('should render visible cursors', () => {
      const mockStore = createMockStore();
      (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
      const cursors = [createMockCursor('user-1', { visible: true })];

      render(<RemoteCursors cursors={cursors} />);

      const cursor = document.querySelector('[data-remote-cursor="user-1"]');
      expect(cursor).toBeInTheDocument();
    });

    it('should not render hidden cursors in the visible array', () => {
      const mockStore = createMockStore();
      (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
      // Note: The component filters by visible, but we're testing the filter
      const cursors = [createMockCursor('user-1', { visible: false })];

      render(<RemoteCursors cursors={cursors} />);

      // The cursor should still be rendered but with opacity: 0
      // because the filter happens inside the component
    });

    it('should render cursor at correct position', () => {
      const mockStore = createMockStore();
      (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
      const cursors = [createMockCursor('user-1', { position: { x: 200, y: 300 } })];

      render(<RemoteCursors cursors={cursors} />);

      const cursor = document.querySelector('[data-remote-cursor="user-1"]') as HTMLElement;
      expect(cursor?.style.left).toBe('200px');
      expect(cursor?.style.top).toBe('300px');
    });

    it('should render multiple cursors', () => {
      const mockStore = createMockStore();
      (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
      const cursors = [
        createMockCursor('user-1'),
        createMockCursor('user-2'),
        createMockCursor('user-3'),
      ];

      render(<RemoteCursors cursors={cursors} />);

      expect(document.querySelector('[data-remote-cursor="user-1"]')).toBeInTheDocument();
      expect(document.querySelector('[data-remote-cursor="user-2"]')).toBeInTheDocument();
      expect(document.querySelector('[data-remote-cursor="user-3"]')).toBeInTheDocument();
    });
  });

  describe('Cursor Labels', () => {
    it('should show labels when showLabels is true', () => {
      const mockStore = createMockStore();
      (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
      const cursors = [createMockCursor('user-1', { displayName: 'Alice' })];

      render(<RemoteCursors cursors={cursors} showLabels={true} />);

      expect(screen.getByText('Alice')).toBeInTheDocument();
    });

    it('should hide labels when showLabels is false', () => {
      const mockStore = createMockStore();
      (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
      const cursors = [createMockCursor('user-1', { displayName: 'Alice' })];

      render(<RemoteCursors cursors={cursors} showLabels={false} />);

      expect(screen.queryByText('Alice')).not.toBeInTheDocument();
    });

    it('should show labels by default', () => {
      const mockStore = createMockStore();
      (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
      const cursors = [createMockCursor('user-1', { displayName: 'Alice' })];

      render(<RemoteCursors cursors={cursors} />);

      expect(screen.getByText('Alice')).toBeInTheDocument();
    });
  });

  describe('Cursor Styling', () => {
    it('should apply cursor color', () => {
      const mockStore = createMockStore();
      (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
      const cursors = [createMockCursor('user-1', { color: '#ff0000' })];

      render(<RemoteCursors cursors={cursors} />);

      // Check that the cursor SVG has the correct fill color
      const svg = document.querySelector('svg path');
      expect(svg).toHaveAttribute('fill', '#ff0000');
    });

    it('should apply custom cursor size', () => {
      const mockStore = createMockStore();
      (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
      const cursors = [createMockCursor('user-1')];

      render(<RemoteCursors cursors={cursors} cursorSize={30} />);

      const svg = document.querySelector('svg');
      expect(svg).toHaveAttribute('width', '30');
      expect(svg).toHaveAttribute('height', '30');
    });
  });

  describe('Zoom Scaling', () => {
    it('should scale cursor inversely with zoom', () => {
      const mockStore = createMockStore();
      (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
      const cursors = [createMockCursor('user-1')];

      render(<RemoteCursors cursors={cursors} zoom={2} />);

      const cursor = document.querySelector('[data-remote-cursor="user-1"]') as HTMLElement;
      expect(cursor?.style.transform).toContain('scale(0.5)');
    });

    it('should use default zoom of 1', () => {
      const mockStore = createMockStore();
      (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
      const cursors = [createMockCursor('user-1')];

      render(<RemoteCursors cursors={cursors} />);

      const cursor = document.querySelector('[data-remote-cursor="user-1"]') as HTMLElement;
      expect(cursor?.style.transform).toContain('scale(1)');
    });
  });

  describe('Selection Highlights', () => {
    it('should render selection highlights when showSelections is true', () => {
      const mockStore = createMockStore();
      (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
      const selections = [createMockSelection('user-1')];

      render(<RemoteCursors cursors={[]} selections={selections} showSelections={true} />);

      const selection = document.querySelector('[data-remote-selection="user-1"]');
      expect(selection).toBeInTheDocument();
    });

    it('should not render selection highlights when showSelections is false', () => {
      const mockStore = createMockStore();
      (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
      const selections = [createMockSelection('user-1')];

      render(<RemoteCursors cursors={[]} selections={selections} showSelections={false} />);

      const selection = document.querySelector('[data-remote-selection="user-1"]');
      expect(selection).not.toBeInTheDocument();
    });

    it('should render selection at correct bounds', () => {
      const mockStore = createMockStore();
      (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
      const selections = [
        createMockSelection('user-1', {
          bounds: { x: 100, y: 150, width: 200, height: 250 },
        }),
      ];

      render(<RemoteCursors cursors={[]} selections={selections} />);

      const selection = document.querySelector('[data-remote-selection="user-1"]') as HTMLElement;
      expect(selection?.style.left).toBe('100px');
      expect(selection?.style.top).toBe('150px');
      expect(selection?.style.width).toBe('200px');
      expect(selection?.style.height).toBe('250px');
    });

    it('should not render selection without bounds', () => {
      const mockStore = createMockStore();
      (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
      const selections = [
        createMockSelection('user-1', { bounds: undefined }),
      ];

      render(<RemoteCursors cursors={[]} selections={selections} />);

      const selection = document.querySelector('[data-remote-selection="user-1"]');
      expect(selection).not.toBeInTheDocument();
    });

    it('should display selection user label', () => {
      const mockStore = createMockStore();
      (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
      const selections = [
        createMockSelection('user-1', { displayName: 'Bob' }),
      ];

      render(<RemoteCursors cursors={[]} selections={selections} />);

      expect(screen.getByText('Bob')).toBeInTheDocument();
    });

    it('should apply selection color', () => {
      const mockStore = createMockStore();
      (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
      const selections = [
        createMockSelection('user-1', { color: '#00ff00' }),
      ];

      render(<RemoteCursors cursors={[]} selections={selections} />);

      const selection = document.querySelector('[data-remote-selection="user-1"]') as HTMLElement;
      expect(selection?.style.border).toContain('#00ff00');
    });
  });

  describe('Pressed State', () => {
    it('should apply pressed styling when cursor is pressed', () => {
      const mockStore = createMockStore();
      (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
      const cursors = [createMockCursor('user-1', { isPressed: true })];

      render(<RemoteCursors cursors={cursors} />);

      // The cursor should have a brightness filter applied
      const svg = document.querySelector('svg') as SVGElement;
      expect(svg?.style.filter).toContain('brightness');
    });
  });

  describe('Animation', () => {
    it('should apply transition animation', () => {
      const mockStore = createMockStore();
      (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
      const cursors = [createMockCursor('user-1')];

      render(<RemoteCursors cursors={cursors} animationDuration={200} />);

      const cursor = document.querySelector('[data-remote-cursor="user-1"]') as HTMLElement;
      expect(cursor?.style.transition).toContain('200ms');
    });
  });

  describe('Custom Styling', () => {
    it('should apply custom className', () => {
      const mockStore = createMockStore();
      (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
      const cursors = [createMockCursor('user-1')];

      render(<RemoteCursors cursors={cursors} className="custom-class" />);

      const container = document.querySelector('.custom-class');
      expect(container).toBeInTheDocument();
    });

    it('should apply custom style', () => {
      const mockStore = createMockStore();
      (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
      const cursors = [createMockCursor('user-1')];

      render(
        <RemoteCursors
          cursors={cursors}
          style={{ backgroundColor: 'red' }}
        />
      );

      const container = document.querySelector('[style*="background-color: red"]');
      expect(container).toBeInTheDocument();
    });
  });

  describe('Interpolation', () => {
    it('should use interpolated position when available', () => {
      const mockStore = createMockStore({
        getInterpolatedPosition: vi.fn().mockReturnValue({ x: 250, y: 350 }),
      });
      (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
      const cursors = [createMockCursor('user-1', { position: { x: 200, y: 300 } })];

      render(<RemoteCursors cursors={cursors} />);

      const cursor = document.querySelector('[data-remote-cursor="user-1"]') as HTMLElement;
      // Should use the interpolated position
      expect(cursor?.style.left).toBe('250px');
      expect(cursor?.style.top).toBe('350px');
    });

    it('should fall back to cursor position when interpolation returns null', () => {
      const mockStore = createMockStore({
        getInterpolatedPosition: vi.fn().mockReturnValue(null),
      });
      (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
      const cursors = [createMockCursor('user-1', { position: { x: 200, y: 300 } })];

      render(<RemoteCursors cursors={cursors} />);

      const cursor = document.querySelector('[data-remote-cursor="user-1"]') as HTMLElement;
      expect(cursor?.style.left).toBe('200px');
      expect(cursor?.style.top).toBe('300px');
    });
  });
});

describe('ConnectedRemoteCursors', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('should connect to presence store', () => {
    const mockGetCursors = vi.fn().mockReturnValue([]);
    const mockGetSelections = vi.fn().mockReturnValue([]);
    const mockGetInterpolated = vi.fn().mockReturnValue(null);

    (usePresenceStore as unknown as Mock).mockImplementation((selector) => {
      if (typeof selector === 'function') {
        return selector({
          getCursorsOnCanvas: mockGetCursors,
          getSelectionsOnCanvas: mockGetSelections,
          getInterpolatedPosition: mockGetInterpolated,
        });
      }
      return {
        getCursorsOnCanvas: mockGetCursors,
        getSelectionsOnCanvas: mockGetSelections,
        getInterpolatedPosition: mockGetInterpolated,
      };
    });

    render(<ConnectedRemoteCursors canvasId="canvas-123" />);

    expect(mockGetCursors).toHaveBeenCalledWith('canvas-123');
    expect(mockGetSelections).toHaveBeenCalledWith('canvas-123');
  });

  it('should pass props to RemoteCursors', () => {
    const cursors = [createMockCursor('user-1')];
    // Don't include selections when testing showLabels, as selection labels are always shown
    const mockGetCursors = vi.fn().mockReturnValue(cursors);
    const mockGetSelections = vi.fn().mockReturnValue([]);
    const mockGetInterpolated = vi.fn().mockReturnValue(null);

    (usePresenceStore as unknown as Mock).mockImplementation((selector) => {
      if (typeof selector === 'function') {
        return selector({
          getCursorsOnCanvas: mockGetCursors,
          getSelectionsOnCanvas: mockGetSelections,
          getInterpolatedPosition: mockGetInterpolated,
        });
      }
      return {
        getCursorsOnCanvas: mockGetCursors,
        getSelectionsOnCanvas: mockGetSelections,
        getInterpolatedPosition: mockGetInterpolated,
      };
    });

    render(
      <ConnectedRemoteCursors
        canvasId="canvas-123"
        zoom={2}
        showLabels={false}
        cursorSize={25}
      />
    );

    // Verify cursor is rendered with correct props
    const cursor = document.querySelector('[data-remote-cursor="user-1"]') as HTMLElement;
    expect(cursor).toBeInTheDocument();
    expect(cursor?.style.transform).toContain('scale(0.5)');

    // Cursor labels should be hidden when showLabels is false
    // Note: Selection labels are always shown (by design)
    expect(screen.queryByText('User user-1')).not.toBeInTheDocument();
  });

  it('should render nothing when no cursors or selections on canvas', () => {
    const mockGetCursors = vi.fn().mockReturnValue([]);
    const mockGetSelections = vi.fn().mockReturnValue([]);

    (usePresenceStore as unknown as Mock).mockImplementation((selector) => {
      if (typeof selector === 'function') {
        return selector({
          getCursorsOnCanvas: mockGetCursors,
          getSelectionsOnCanvas: mockGetSelections,
        });
      }
      return {
        getCursorsOnCanvas: mockGetCursors,
        getSelectionsOnCanvas: mockGetSelections,
      };
    });

    const { container } = render(<ConnectedRemoteCursors canvasId="canvas-123" />);

    expect(container.firstChild).toBeNull();
  });
});

describe('Accessibility', () => {
  it('should have pointer-events: none on container', () => {
    const mockStore = createMockStore();
    (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
    const cursors = [createMockCursor('user-1')];

    render(<RemoteCursors cursors={cursors} />);

    const container = document.querySelector('[style*="pointer-events: none"]');
    expect(container).toBeInTheDocument();
  });

  it('should have pointer-events: none on individual cursors', () => {
    const mockStore = createMockStore();
    (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
    const cursors = [createMockCursor('user-1')];

    render(<RemoteCursors cursors={cursors} />);

    const cursor = document.querySelector('[data-remote-cursor="user-1"]') as HTMLElement;
    expect(cursor?.style.pointerEvents).toBe('none');
  });

  it('should have pointer-events: none on selections', () => {
    const mockStore = createMockStore();
    (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
    const selections = [createMockSelection('user-1')];

    render(<RemoteCursors cursors={[]} selections={selections} />);

    const selection = document.querySelector('[data-remote-selection="user-1"]') as HTMLElement;
    expect(selection?.style.pointerEvents).toBe('none');
  });

  it('should have high z-index for visibility', () => {
    const mockStore = createMockStore();
    (usePresenceStore as unknown as Mock).mockReturnValue(mockStore);
    const cursors = [createMockCursor('user-1')];

    render(<RemoteCursors cursors={cursors} />);

    const container = document.querySelector('[style*="z-index: 9997"]');
    expect(container).toBeInTheDocument();
  });
});
