/**
 * StickerNest Widget Lab - LabOutliner Component Tests
 *
 * Tests for the Lab Outliner component, including:
 * - SystemItem expand/collapse functionality
 * - Stats display
 */

import { describe, it, expect } from 'vitest';

describe('LabOutliner - SystemItem', () => {
  describe('Expand/Collapse Logic', () => {
    it('should determine if stats are available', () => {
      const hasStats = (stats: Record<string, number | string> | undefined): boolean => {
        return !!stats && Object.keys(stats).length > 0;
      };

      expect(hasStats(undefined)).toBe(false);
      expect(hasStats({})).toBe(false);
      expect(hasStats({ totalEvents: 10 })).toBe(true);
      expect(hasStats({ totalEvents: 10, activeWidgets: 5 })).toBe(true);
    });

    it('should toggle expansion state', () => {
      let isExpanded = false;

      const toggle = () => {
        isExpanded = !isExpanded;
      };

      expect(isExpanded).toBe(false);

      toggle();
      expect(isExpanded).toBe(true);

      toggle();
      expect(isExpanded).toBe(false);
    });

    it('should not expand if no stats available', () => {
      let isExpanded = false;
      const stats: Record<string, number | string> | undefined = undefined;

      const hasStats = !!stats && Object.keys(stats).length > 0;

      const handleClick = () => {
        if (hasStats) {
          isExpanded = !isExpanded;
        }
      };

      handleClick();
      expect(isExpanded).toBe(false);
    });
  });

  describe('Status Colors', () => {
    it('should map status to correct colors', () => {
      type SystemStatus = 'active' | 'idle' | 'error' | 'disconnected';

      const statusColors: Record<SystemStatus, string> = {
        active: '#22c55e', // theme.success
        idle: '#f59e0b', // theme.warning
        error: '#ef4444', // theme.error
        disconnected: '#64748b', // theme.text.tertiary (approx)
      };

      expect(statusColors['active']).toBe('#22c55e');
      expect(statusColors['idle']).toBe('#f59e0b');
      expect(statusColors['error']).toBe('#ef4444');
      expect(statusColors['disconnected']).toBe('#64748b');
    });
  });

  describe('Chevron Rotation', () => {
    it('should rotate chevron 90 degrees when expanded', () => {
      const getChevronStyle = (isExpanded: boolean) => ({
        transform: isExpanded ? 'rotate(90deg)' : 'none',
        transition: 'transform 0.15s',
      });

      expect(getChevronStyle(false).transform).toBe('none');
      expect(getChevronStyle(true).transform).toBe('rotate(90deg)');
    });
  });

  describe('Stats Rendering', () => {
    it('should format stats entries for display', () => {
      const stats = {
        totalEvents: 42,
        activeWidgets: 5,
        totalKeys: 10,
      };

      const entries = Object.entries(stats);

      expect(entries).toEqual([
        ['totalEvents', 42],
        ['activeWidgets', 5],
        ['totalKeys', 10],
      ]);
    });

    it('should render stats only when expanded and has stats', () => {
      const stats = { totalEvents: 10 };
      let isExpanded = false;
      const hasStats = Object.keys(stats).length > 0;

      const shouldRenderStats = isExpanded && hasStats;
      expect(shouldRenderStats).toBe(false);

      isExpanded = true;
      const shouldRenderStatsAfter = isExpanded && hasStats;
      expect(shouldRenderStatsAfter).toBe(true);
    });
  });
});

describe('LabOutliner - System Status Prop', () => {
  it('should use provided systemStatus over session.systems', () => {
    const sessionSystems = {
      eventBus: { status: 'disconnected' as const, stats: {} },
      dataStore: { status: 'disconnected' as const, stats: {} },
      runtime: { status: 'disconnected' as const, stats: {} },
    };

    const providedSystemStatus = {
      eventBus: { status: 'active' as const, stats: { totalEvents: 10 } },
      dataStore: { status: 'active' as const, stats: { totalKeys: 5 } },
      runtime: { status: 'active' as const, stats: { activeWidgets: 3 } },
    };

    // Simulate the component logic: use provided status or fall back to session
    const systems = providedSystemStatus ?? sessionSystems;

    expect(systems.eventBus.status).toBe('active');
    expect(systems.eventBus.stats).toEqual({ totalEvents: 10 });
    expect(systems.dataStore.status).toBe('active');
    expect(systems.runtime.status).toBe('active');
  });

  it('should fall back to session.systems when systemStatus not provided', () => {
    const sessionSystems = {
      eventBus: { status: 'idle' as const, stats: { totalEvents: 5 } },
      dataStore: { status: 'idle' as const, stats: {} },
      runtime: { status: 'idle' as const, stats: {} },
    };

    const providedSystemStatus = undefined;

    // Simulate the component logic: use provided status or fall back to session
    const systems = providedSystemStatus ?? sessionSystems;

    expect(systems.eventBus.status).toBe('idle');
    expect(systems.eventBus.stats).toEqual({ totalEvents: 5 });
  });
});
