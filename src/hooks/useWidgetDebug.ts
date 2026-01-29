/**
 * StickerNest - useWidgetDebug Hook
 *
 * React hook for accessing widget debug state and connection status.
 * Provides reactive updates when connection states change.
 *
 * @version 1.0.0
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import type {
  ConnectionStatus,
  ConnectionIssue,
  WidgetConnectionState,
  DebugEvent,
  ConnectionIndicatorStyle,
} from '../types/connectionStatus';
import { getStatusStyle } from '../types/connectionStatus';
import {
  getDebugService,
  type DebugFilter,
} from '../services/WidgetDebugService';

// =============================================================================
// HOOK: useWidgetConnectionStatus
// =============================================================================

/**
 * Subscribe to a widget's connection status.
 * Returns current status and visual style.
 */
export function useWidgetConnectionStatus(widgetId: string): {
  status: ConnectionStatus;
  style: ConnectionIndicatorStyle;
  issues: ConnectionIssue[];
  hasErrors: boolean;
  hasWarnings: boolean;
} {
  const [state, setState] = useState<WidgetConnectionState | null>(null);

  useEffect(() => {
    try {
      const debugService = getDebugService();
      const unsubscribe = debugService.onStateChange(widgetId, setState);
      return unsubscribe;
    } catch {
      // Debug service not initialized yet
      return undefined;
    }
  }, [widgetId]);

  const status = state?.status || 'disconnected';
  const style = getStatusStyle(status);
  const issues = state?.issues || [];

  return {
    status,
    style,
    issues,
    hasErrors: issues.some(i => i.severity === 'error'),
    hasWarnings: issues.some(i => i.severity === 'warning'),
  };
}

// =============================================================================
// HOOK: useWidgetDebugEvents
// =============================================================================

/**
 * Subscribe to debug events for a specific widget.
 */
export function useWidgetDebugEvents(
  widgetId: string,
  limit: number = 50
): DebugEvent[] {
  const [events, setEvents] = useState<DebugEvent[]>([]);

  useEffect(() => {
    try {
      const debugService = getDebugService();

      // Get initial events
      setEvents(debugService.getWidgetEvents(widgetId, limit));

      // Subscribe to new events
      const unsubscribe = debugService.onDebugEvent((event) => {
        if (event.widgetId === widgetId) {
          setEvents(prev => {
            const updated = [...prev, event];
            // Keep only last N events
            return updated.slice(-limit);
          });
        }
      });

      return unsubscribe;
    } catch {
      return undefined;
    }
  }, [widgetId, limit]);

  return events;
}

// =============================================================================
// HOOK: useGlobalDebugEvents
// =============================================================================

/**
 * Subscribe to all debug events with optional filtering.
 */
export function useGlobalDebugEvents(filter?: DebugFilter): DebugEvent[] {
  const [events, setEvents] = useState<DebugEvent[]>([]);

  useEffect(() => {
    try {
      const debugService = getDebugService();

      // Get initial events
      setEvents(debugService.getGlobalEvents(filter));

      // Subscribe to new events
      const unsubscribe = debugService.onDebugEvent((event) => {
        // Apply filter
        if (filter?.widgetId && event.widgetId !== filter.widgetId) return;
        if (filter?.eventTypes?.length && !filter.eventTypes.includes(event.type)) return;

        setEvents(prev => {
          const updated = [...prev, event];
          const limit = filter?.limit || 100;
          return updated.slice(-limit);
        });
      });

      return unsubscribe;
    } catch {
      return undefined;
    }
  }, [filter?.widgetId, filter?.eventTypes?.join(','), filter?.limit]);

  return events;
}

// =============================================================================
// HOOK: useDebugService
// =============================================================================

/**
 * Access the full debug service for advanced operations.
 */
export function useDebugService() {
  const reportIssue = useCallback(
    (
      widgetId: string,
      code: Parameters<ReturnType<typeof getDebugService>['reportIssue']>[1],
      message: string,
      severity?: 'info' | 'warning' | 'error'
    ) => {
      try {
        const debugService = getDebugService();
        return debugService.reportIssue(widgetId, code, message, severity);
      } catch {
        return null;
      }
    },
    []
  );

  const clearIssues = useCallback((widgetId: string) => {
    try {
      const debugService = getDebugService();
      debugService.clearIssues(widgetId);
    } catch {
      // Service not initialized
    }
  }, []);

  const setRequiredInputs = useCallback(
    (widgetId: string, requiredPorts: string[]) => {
      try {
        const debugService = getDebugService();
        debugService.setRequiredInputs(widgetId, requiredPorts);
      } catch {
        // Service not initialized
      }
    },
    []
  );

  const getWidgetsWithIssues = useCallback(
    (severity?: 'info' | 'warning' | 'error') => {
      try {
        const debugService = getDebugService();
        return debugService.getWidgetsWithIssues(severity);
      } catch {
        return [];
      }
    },
    []
  );

  const exportDebugData = useCallback(() => {
    try {
      const debugService = getDebugService();
      return debugService.exportDebugData();
    } catch {
      return { connectionStates: {}, globalEvents: [] };
    }
  }, []);

  return {
    reportIssue,
    clearIssues,
    setRequiredInputs,
    getWidgetsWithIssues,
    exportDebugData,
  };
}

// =============================================================================
// HOOK: useConnectionIndicator
// =============================================================================

/**
 * Get the visual indicator props for a widget's connection status.
 * Useful for rendering the glow/badge in hierarchy items.
 */
export function useConnectionIndicator(widgetId: string): {
  color: string;
  glowColor: string | undefined;
  showGlow: boolean;
  glowIntensity: number;
  icon: string;
  pulse: boolean;
  tooltip: string;
  issueCount: number;
} {
  const { status, style, issues } = useWidgetConnectionStatus(widgetId);

  return useMemo(
    () => ({
      color: style.color,
      glowColor: style.glowColor,
      showGlow: style.showGlow,
      glowIntensity: style.glowIntensity || 0,
      icon: style.icon || 'circle',
      pulse: style.pulse || false,
      tooltip: style.tooltip,
      issueCount: issues.length,
    }),
    [style, issues.length]
  );
}

// =============================================================================
// EXPORT
// =============================================================================

export default {
  useWidgetConnectionStatus,
  useWidgetDebugEvents,
  useGlobalDebugEvents,
  useDebugService,
  useConnectionIndicator,
};
