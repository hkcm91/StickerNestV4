/**
 * StickerNest - Debug Service Initialization
 *
 * Wires WidgetDebugService to the EventBus and sets up global debug utilities.
 * Import and call `initializeDebugServices` during app startup.
 *
 * Features:
 * - Connects WidgetDebugService to EventBus for real-time monitoring
 * - Exposes debug utilities on window for developer console access
 * - Configures debug mode based on environment
 * - Sets up console commands for debugging
 *
 * Usage:
 *   import { initializeDebugServices } from '@/services/debugServiceInit';
 *   initializeDebugServices(eventBus);
 *
 * Console Commands (in dev mode):
 *   window.snDebug.getStatus(widgetId)
 *   window.snDebug.getIssues(widgetId)
 *   window.snDebug.getEvents(widgetId)
 *   window.snDebug.exportAll()
 *   window.snDebug.clearAll()
 *
 * @version 1.0.0
 */

import type { EventBus } from '../runtime/EventBus';
import {
  WidgetDebugService,
  initDebugService,
  getDebugService,
} from './WidgetDebugService';
import type { ConnectionStatus, WidgetConnectionState } from '../types/connectionStatus';

// =============================================================================
// TYPES
// =============================================================================

/**
 * Debug utilities exposed on window for console access
 */
export interface SNDebugUtils {
  /** Get connection status for a widget */
  getStatus: (widgetId: string) => ConnectionStatus;

  /** Get all issues for a widget */
  getIssues: (widgetId: string) => ReturnType<WidgetDebugService['getIssues']>;

  /** Get events for a widget */
  getEvents: (widgetId: string, limit?: number) => ReturnType<WidgetDebugService['getWidgetEvents']>;

  /** Get connection state for a widget */
  getState: (widgetId: string) => WidgetConnectionState | undefined;

  /** Get all widgets with issues */
  getWidgetsWithIssues: () => string[];

  /** Export all debug data */
  exportAll: () => ReturnType<WidgetDebugService['exportDebugData']>;

  /** Clear all debug data */
  clearAll: () => void;

  /** Clear data for a specific widget */
  clearWidget: (widgetId: string) => void;

  /** Enable/disable verbose debug logging */
  setVerbose: (enabled: boolean) => void;

  /** Log current debug stats to console */
  logStats: () => void;

  /** Get the debug service instance */
  service: WidgetDebugService;
}

// Extend Window interface for TypeScript
declare global {
  interface Window {
    snDebug?: SNDebugUtils;
  }
}

// =============================================================================
// INITIALIZATION
// =============================================================================

let initialized = false;

/**
 * Initialize the debug services and wire them to the EventBus.
 * Call this once during app startup.
 *
 * @param eventBus - The main EventBus instance
 * @param options - Configuration options
 */
export function initializeDebugServices(
  eventBus: EventBus,
  options: {
    /** Enable verbose logging (defaults to dev mode check) */
    verbose?: boolean;
    /** Expose utilities on window (defaults to dev mode check) */
    exposeOnWindow?: boolean;
  } = {}
): WidgetDebugService {
  if (initialized) {
    console.warn('[debugServiceInit] Already initialized, returning existing service');
    return getDebugService();
  }

  const isDev = import.meta.env?.DEV ?? process.env.NODE_ENV !== 'production';
  const verbose = options.verbose ?? isDev;
  const exposeOnWindow = options.exposeOnWindow ?? isDev;

  // Initialize the debug service with EventBus
  const debugService = initDebugService(eventBus);
  debugService.setDebugMode(verbose);

  console.log('[debugServiceInit] WidgetDebugService initialized and connected to EventBus');

  // Expose debug utilities on window in development
  if (exposeOnWindow && typeof window !== 'undefined') {
    exposeDebugUtilities(debugService);
  }

  initialized = true;
  return debugService;
}

/**
 * Expose debug utilities on the window object for console access.
 */
function exposeDebugUtilities(debugService: WidgetDebugService): void {
  const utils: SNDebugUtils = {
    getStatus: (widgetId: string) => debugService.getStatus(widgetId),

    getIssues: (widgetId: string) => debugService.getIssues(widgetId),

    getEvents: (widgetId: string, limit?: number) =>
      debugService.getWidgetEvents(widgetId, limit),

    getState: (widgetId: string) => debugService.getConnectionState(widgetId),

    getWidgetsWithIssues: () => debugService.getWidgetsWithIssues(),

    exportAll: () => debugService.exportDebugData(),

    clearAll: () => {
      debugService.clearAll();
      console.log('[snDebug] All debug data cleared');
    },

    clearWidget: (widgetId: string) => {
      debugService.clearWidget(widgetId);
      console.log(`[snDebug] Debug data cleared for widget: ${widgetId}`);
    },

    setVerbose: (enabled: boolean) => {
      debugService.setDebugMode(enabled);
      console.log(`[snDebug] Verbose mode ${enabled ? 'enabled' : 'disabled'}`);
    },

    logStats: () => {
      const data = debugService.exportDebugData();
      const widgetCount = Object.keys(data.connectionStates).length;
      const eventCount = data.globalEvents.length;
      const issueCount = Object.values(data.connectionStates).reduce(
        (sum, state) => sum + state.issues.length,
        0
      );

      console.log('=== StickerNest Debug Stats ===');
      console.log(`Tracked Widgets: ${widgetCount}`);
      console.log(`Total Events: ${eventCount}`);
      console.log(`Total Issues: ${issueCount}`);

      if (issueCount > 0) {
        console.log('\nWidgets with Issues:');
        for (const [widgetId, state] of Object.entries(data.connectionStates)) {
          if (state.issues.length > 0) {
            console.log(`  ${widgetId}: ${state.issues.length} issue(s)`);
            state.issues.forEach((issue) => {
              console.log(`    - [${issue.severity}] ${issue.code}: ${issue.message}`);
            });
          }
        }
      }

      console.log('==============================');
    },

    service: debugService,
  };

  window.snDebug = utils;

  console.log(
    '[debugServiceInit] Debug utilities exposed on window.snDebug\n' +
    '  Available commands:\n' +
    '    snDebug.getStatus(widgetId)\n' +
    '    snDebug.getIssues(widgetId)\n' +
    '    snDebug.getEvents(widgetId)\n' +
    '    snDebug.getWidgetsWithIssues()\n' +
    '    snDebug.exportAll()\n' +
    '    snDebug.clearAll()\n' +
    '    snDebug.setVerbose(true/false)\n' +
    '    snDebug.logStats()'
  );
}

/**
 * Check if debug services have been initialized.
 */
export function isDebugServiceInitialized(): boolean {
  return initialized;
}

/**
 * Get the debug service instance (must be initialized first).
 */
export function getInitializedDebugService(): WidgetDebugService {
  if (!initialized) {
    throw new Error(
      '[debugServiceInit] Debug service not initialized. Call initializeDebugServices() first.'
    );
  }
  return getDebugService();
}

// =============================================================================
// REACT HOOK INTEGRATION
// =============================================================================

/**
 * Create a React context value for the debug service.
 * Use this when setting up DebugServiceContext.Provider.
 */
export function createDebugServiceContextValue(eventBus: EventBus) {
  const service = initializeDebugServices(eventBus);

  return {
    service,
    getStatus: service.getStatus.bind(service),
    getIssues: service.getIssues.bind(service),
    getConnectionState: service.getConnectionState.bind(service),
    onStateChange: service.onStateChange.bind(service),
    onDebugEvent: service.onDebugEvent.bind(service),
    reportIssue: service.reportIssue.bind(service),
    clearIssues: service.clearIssues.bind(service),
  };
}

export type DebugServiceContextValue = ReturnType<typeof createDebugServiceContextValue>;
