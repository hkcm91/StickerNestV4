/**
 * Widget Lab V2 - System Status Hook
 *
 * Monitors system status for EventBus, DataStore, and Runtime.
 * Updates periodically without polluting session history.
 */

import { useState, useEffect, useRef } from 'react';
import type { RuntimeContext } from '../../runtime/RuntimeContext';
import type { SystemStatus } from '../../types/widgetLabExtended';

export interface SystemStatusState {
  eventBus: { status: SystemStatus; stats: Record<string, any> };
  dataStore: { status: SystemStatus; stats: Record<string, any> };
  runtime: { status: SystemStatus; stats: Record<string, any> };
}

export interface UseSystemStatusOptions {
  runtime: RuntimeContext;
  widgetCount: number;
  eventCount: number;
  updateInterval?: number;
}

/**
 * Hook to monitor and update system status
 */
export function useSystemStatus({
  runtime,
  widgetCount,
  eventCount,
  updateInterval = 2000,
}: UseSystemStatusOptions): SystemStatusState {
  const [systemStatus, setSystemStatus] = useState<SystemStatusState>({
    eventBus: { status: 'disconnected', stats: {} },
    dataStore: { status: 'disconnected', stats: {} },
    runtime: { status: 'disconnected', stats: {} },
  });

  // Track event count via ref to avoid stale closure
  const eventCountRef = useRef(eventCount);
  eventCountRef.current = eventCount;

  useEffect(() => {
    const updateSystemStatusLocal = () => {
      setSystemStatus({
        eventBus: {
          status: runtime.eventBus ? 'active' : 'disconnected',
          stats: {
            totalEvents: eventCountRef.current,
          },
        },
        dataStore: {
          status: 'active',
          stats: {
            totalKeys: runtime.globalState?.size ?? 0,
          },
        },
        runtime: {
          status: 'active',
          stats: {
            activeWidgets: widgetCount,
          },
        },
      });
    };

    updateSystemStatusLocal();
    const interval = setInterval(updateSystemStatusLocal, updateInterval);
    return () => clearInterval(interval);
  }, [runtime, widgetCount, updateInterval]);

  return systemStatus;
}

export default useSystemStatus;
