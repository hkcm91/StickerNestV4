/**
 * StickerNest v2 - ConflictToast Tests
 * Comprehensive unit tests for the conflict notification component including:
 * - Rendering conflict information
 * - Resolution actions
 * - Auto-dismiss behavior
 * - Container stacking
 *
 * @vitest-environment happy-dom
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import {
  ConflictToast,
  ConflictToastContainer,
  type CollaborationConflict,
  type ConflictType,
} from '../ConflictToast';

// Helper to create mock conflict
const createMockConflict = (
  id: string,
  overrides?: Partial<CollaborationConflict>
): CollaborationConflict => ({
  id,
  type: 'widget:concurrent_edit',
  targetId: `widget-${id}`,
  targetName: `Widget ${id}`,
  localChange: { x: 100 },
  remoteChange: { x: 200 },
  remoteUserId: 'user-remote',
  remoteUserName: 'Remote User',
  timestamp: Date.now(),
  ...overrides,
});

describe('ConflictToast', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  describe('Rendering', () => {
    it('should render conflict toast', () => {
      const conflict = createMockConflict('1');
      const onResolve = vi.fn();
      const onDismiss = vi.fn();

      render(
        <ConflictToast
          conflict={conflict}
          onResolve={onResolve}
          onDismiss={onDismiss}
        />
      );

      expect(screen.getByRole('alert')).toBeInTheDocument();
    });

    it('should display conflict title based on type', () => {
      const conflict = createMockConflict('1', { type: 'widget:concurrent_edit' });
      const onResolve = vi.fn();
      const onDismiss = vi.fn();

      render(
        <ConflictToast
          conflict={conflict}
          onResolve={onResolve}
          onDismiss={onDismiss}
        />
      );

      expect(screen.getByText('Edit Conflict')).toBeInTheDocument();
    });

    it('should display remote user name', () => {
      const conflict = createMockConflict('1', { remoteUserName: 'Alice' });
      const onResolve = vi.fn();
      const onDismiss = vi.fn();

      render(
        <ConflictToast
          conflict={conflict}
          onResolve={onResolve}
          onDismiss={onDismiss}
        />
      );

      expect(screen.getByText(/Alice/)).toBeInTheDocument();
    });

    it('should display "Another user" when remoteUserName is not provided', () => {
      const conflict = createMockConflict('1', { remoteUserName: undefined });
      const onResolve = vi.fn();
      const onDismiss = vi.fn();

      render(
        <ConflictToast
          conflict={conflict}
          onResolve={onResolve}
          onDismiss={onDismiss}
        />
      );

      expect(screen.getByText(/Another user/)).toBeInTheDocument();
    });

    it('should display target name when provided', () => {
      const conflict = createMockConflict('1', { targetName: 'My Important Widget' });
      const onResolve = vi.fn();
      const onDismiss = vi.fn();

      render(
        <ConflictToast
          conflict={conflict}
          onResolve={onResolve}
          onDismiss={onDismiss}
        />
      );

      expect(screen.getByText(/My Important Widget/)).toBeInTheDocument();
    });

    it('should display resolution buttons', () => {
      const conflict = createMockConflict('1');
      const onResolve = vi.fn();
      const onDismiss = vi.fn();

      render(
        <ConflictToast
          conflict={conflict}
          onResolve={onResolve}
          onDismiss={onDismiss}
        />
      );

      expect(screen.getByText('Keep Mine')).toBeInTheDocument();
      expect(screen.getByText('Accept Theirs')).toBeInTheDocument();
    });
  });

  describe('Conflict Types', () => {
    const conflictTypeMappings: Array<{
      type: ConflictType;
      expectedTitle: string;
    }> = [
      { type: 'widget:concurrent_edit', expectedTitle: 'Edit Conflict' },
      { type: 'widget:deleted_while_editing', expectedTitle: 'Widget Deleted' },
      { type: 'widget:move_conflict', expectedTitle: 'Move Conflict' },
      { type: 'canvas:concurrent_update', expectedTitle: 'Canvas Conflict' },
      { type: 'stale_data', expectedTitle: 'Outdated Data' },
    ];

    conflictTypeMappings.forEach(({ type, expectedTitle }) => {
      it(`should display "${expectedTitle}" for ${type} conflict`, () => {
        const conflict = createMockConflict('1', { type });
        const onResolve = vi.fn();
        const onDismiss = vi.fn();

        render(
          <ConflictToast
            conflict={conflict}
            onResolve={onResolve}
            onDismiss={onDismiss}
          />
        );

        expect(screen.getByText(expectedTitle)).toBeInTheDocument();
      });
    });
  });

  describe('Resolution Actions', () => {
    it('should call onResolve with local_wins when Keep Mine is clicked', () => {
      const conflict = createMockConflict('1');
      const onResolve = vi.fn();
      const onDismiss = vi.fn();

      render(
        <ConflictToast
          conflict={conflict}
          onResolve={onResolve}
          onDismiss={onDismiss}
        />
      );

      fireEvent.click(screen.getByText('Keep Mine'));

      expect(onResolve).toHaveBeenCalledWith('1', 'local_wins');
    });

    it('should call onResolve with remote_wins when Accept Theirs is clicked', () => {
      const conflict = createMockConflict('1');
      const onResolve = vi.fn();
      const onDismiss = vi.fn();

      render(
        <ConflictToast
          conflict={conflict}
          onResolve={onResolve}
          onDismiss={onDismiss}
        />
      );

      fireEvent.click(screen.getByText('Accept Theirs'));

      expect(onResolve).toHaveBeenCalledWith('1', 'remote_wins');
    });

    it('should call onResolve with dismiss when dismiss button is clicked', () => {
      const conflict = createMockConflict('1');
      const onResolve = vi.fn();
      const onDismiss = vi.fn();

      render(
        <ConflictToast
          conflict={conflict}
          onResolve={onResolve}
          onDismiss={onDismiss}
        />
      );

      const dismissButton = screen.getByLabelText('Dismiss conflict');
      fireEvent.click(dismissButton);

      expect(onResolve).toHaveBeenCalledWith('1', 'dismiss');
    });
  });

  describe('Auto-dismiss', () => {
    it('should auto-dismiss after duration', async () => {
      const conflict = createMockConflict('1');
      const onResolve = vi.fn();
      const onDismiss = vi.fn();

      render(
        <ConflictToast
          conflict={conflict}
          onResolve={onResolve}
          onDismiss={onDismiss}
          duration={5000}
        />
      );

      // Initially visible
      expect(screen.getByRole('alert')).toBeInTheDocument();

      // Advance time past duration + animation
      vi.advanceTimersByTime(5500);

      await waitFor(() => {
        expect(onDismiss).toHaveBeenCalled();
      });
    });

    it('should use default duration of 10 seconds', () => {
      const conflict = createMockConflict('1');
      const onResolve = vi.fn();
      const onDismiss = vi.fn();

      render(
        <ConflictToast
          conflict={conflict}
          onResolve={onResolve}
          onDismiss={onDismiss}
        />
      );

      // Should still be visible before 10 seconds
      vi.advanceTimersByTime(9000);
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('should have role="alert"', () => {
      const conflict = createMockConflict('1');
      const onResolve = vi.fn();
      const onDismiss = vi.fn();

      render(
        <ConflictToast
          conflict={conflict}
          onResolve={onResolve}
          onDismiss={onDismiss}
        />
      );

      expect(screen.getByRole('alert')).toBeInTheDocument();
    });

    it('should have aria-live="assertive"', () => {
      const conflict = createMockConflict('1');
      const onResolve = vi.fn();
      const onDismiss = vi.fn();

      render(
        <ConflictToast
          conflict={conflict}
          onResolve={onResolve}
          onDismiss={onDismiss}
        />
      );

      expect(screen.getByRole('alert')).toHaveAttribute('aria-live', 'assertive');
    });

    it('should have accessible dismiss button', () => {
      const conflict = createMockConflict('1');
      const onResolve = vi.fn();
      const onDismiss = vi.fn();

      render(
        <ConflictToast
          conflict={conflict}
          onResolve={onResolve}
          onDismiss={onDismiss}
        />
      );

      expect(screen.getByLabelText('Dismiss conflict')).toBeInTheDocument();
    });
  });
});

describe('ConflictToastContainer', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('should render multiple conflicts', () => {
    const conflicts = [
      createMockConflict('1'),
      createMockConflict('2'),
    ];
    const onResolve = vi.fn();
    const onDismiss = vi.fn();

    render(
      <ConflictToastContainer
        conflicts={conflicts}
        onResolve={onResolve}
        onDismiss={onDismiss}
      />
    );

    const alerts = screen.getAllByRole('alert');
    expect(alerts).toHaveLength(2);
  });

  it('should limit visible conflicts to 3', () => {
    const conflicts = [
      createMockConflict('1'),
      createMockConflict('2'),
      createMockConflict('3'),
      createMockConflict('4'),
      createMockConflict('5'),
    ];
    const onResolve = vi.fn();
    const onDismiss = vi.fn();

    render(
      <ConflictToastContainer
        conflicts={conflicts}
        onResolve={onResolve}
        onDismiss={onDismiss}
      />
    );

    const alerts = screen.getAllByRole('alert');
    expect(alerts).toHaveLength(3);
  });

  it('should show hidden count indicator', () => {
    const conflicts = [
      createMockConflict('1'),
      createMockConflict('2'),
      createMockConflict('3'),
      createMockConflict('4'),
      createMockConflict('5'),
    ];
    const onResolve = vi.fn();
    const onDismiss = vi.fn();

    render(
      <ConflictToastContainer
        conflicts={conflicts}
        onResolve={onResolve}
        onDismiss={onDismiss}
      />
    );

    expect(screen.getByText('+2 more conflicts')).toBeInTheDocument();
  });

  it('should use singular form for 1 hidden conflict', () => {
    const conflicts = [
      createMockConflict('1'),
      createMockConflict('2'),
      createMockConflict('3'),
      createMockConflict('4'),
    ];
    const onResolve = vi.fn();
    const onDismiss = vi.fn();

    render(
      <ConflictToastContainer
        conflicts={conflicts}
        onResolve={onResolve}
        onDismiss={onDismiss}
      />
    );

    expect(screen.getByText('+1 more conflict')).toBeInTheDocument();
  });

  it('should not show hidden count when 3 or fewer conflicts', () => {
    const conflicts = [
      createMockConflict('1'),
      createMockConflict('2'),
    ];
    const onResolve = vi.fn();
    const onDismiss = vi.fn();

    render(
      <ConflictToastContainer
        conflicts={conflicts}
        onResolve={onResolve}
        onDismiss={onDismiss}
      />
    );

    expect(screen.queryByText(/more conflict/)).not.toBeInTheDocument();
  });

  it('should call onResolve for individual conflict', () => {
    const conflicts = [
      createMockConflict('1'),
      createMockConflict('2'),
    ];
    const onResolve = vi.fn();
    const onDismiss = vi.fn();

    render(
      <ConflictToastContainer
        conflicts={conflicts}
        onResolve={onResolve}
        onDismiss={onDismiss}
      />
    );

    const keepMineButtons = screen.getAllByText('Keep Mine');
    fireEvent.click(keepMineButtons[0]);

    expect(onResolve).toHaveBeenCalledWith('1', 'local_wins');
  });

  it('should call onDismiss for individual conflict', () => {
    const conflicts = [
      createMockConflict('1'),
      createMockConflict('2'),
    ];
    const onResolve = vi.fn();
    const onDismiss = vi.fn();

    render(
      <ConflictToastContainer
        conflicts={conflicts}
        onResolve={onResolve}
        onDismiss={onDismiss}
      />
    );

    const dismissButtons = screen.getAllByLabelText('Dismiss conflict');
    fireEvent.click(dismissButtons[0]);

    // onDismiss is called after animation completes
    vi.advanceTimersByTime(400);
    expect(onDismiss).toHaveBeenCalledWith('1');
  });

  it('should render empty when no conflicts', () => {
    const onResolve = vi.fn();
    const onDismiss = vi.fn();

    const { container } = render(
      <ConflictToastContainer
        conflicts={[]}
        onResolve={onResolve}
        onDismiss={onDismiss}
      />
    );

    expect(container.querySelector('[role="alert"]')).not.toBeInTheDocument();
  });
});
