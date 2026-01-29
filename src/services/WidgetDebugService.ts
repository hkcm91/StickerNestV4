/**
 * StickerNest - Widget Debug Service
 *
 * Tracks widget connection states, issues, and events for debugging.
 * Integrates with EventBus for real-time monitoring and the Debug Console.
 *
 * Features:
 * - Connection status tracking per widget
 * - Issue detection and logging
 * - Event history per widget
 * - Debug console integration
 * - AI-friendly issue descriptions
 *
 * @version 1.0.0
 */

import type { Event, EventHandler, UnsubscribeFn } from '../types/runtime';
import type {
  ConnectionStatus,
  ConnectionIssue,
  WidgetConnectionState,
  DebugEvent,
  DebugEventType,
  ConnectionIssueCode,
  IssueSeverity,
} from '../types/connectionStatus';
import {
  calculateStatus,
  createIssue,
  ISSUE_CODE_DESCRIPTIONS,
} from '../types/connectionStatus';
import type { EventBus } from '../runtime/EventBus';

// =============================================================================
// TYPES
// =============================================================================

/**
 * Debug filter options for querying events and issues.
 */
export interface DebugFilter {
  widgetId?: string;
  eventTypes?: DebugEventType[];
  severity?: IssueSeverity[];
  since?: number;
  limit?: number;
}

/**
 * Listener for connection state changes.
 */
export type ConnectionStateListener = (state: WidgetConnectionState) => void;

/**
 * Listener for debug events.
 */
export type DebugEventListener = (event: DebugEvent) => void;

// =============================================================================
// WIDGET DEBUG SERVICE
// =============================================================================

export class WidgetDebugService {
  private eventBus: EventBus;
  private unsubscribe: UnsubscribeFn | null = null;

  /** Connection states per widget */
  private connectionStates: Map<string, WidgetConnectionState> = new Map();

  /** Debug events per widget (circular buffer) */
  private widgetEvents: Map<string, DebugEvent[]> = new Map();

  /** Global event log (circular buffer) */
  private globalEvents: DebugEvent[] = [];

  /** Max events to keep per widget */
  private maxEventsPerWidget: number = 100;

  /** Max global events */
  private maxGlobalEvents: number = 500;

  /** State change listeners per widget */
  private stateListeners: Map<string, Set<ConnectionStateListener>> = new Map();

  /** Global debug event listeners */
  private eventListeners: Set<DebugEventListener> = new Set();

  /** Debug mode flag */
  private debugMode: boolean = false;

  constructor(eventBus: EventBus) {
    this.eventBus = eventBus;
  }

  // ===========================================================================
  // INITIALIZATION
  // ===========================================================================

  /**
   * Start listening to EventBus for debug events.
   */
  start(): void {
    if (this.unsubscribe) return;

    // Subscribe to all events via wildcard
    this.unsubscribe = this.eventBus.on('*', this.handleEvent.bind(this));
    console.log('[WidgetDebugService] Started monitoring');
  }

  /**
   * Stop listening to EventBus.
   */
  stop(): void {
    if (this.unsubscribe) {
      this.unsubscribe();
      this.unsubscribe = null;
      console.log('[WidgetDebugService] Stopped monitoring');
    }
  }

  /**
   * Enable verbose debug logging.
   */
  setDebugMode(enabled: boolean): void {
    this.debugMode = enabled;
  }

  // ===========================================================================
  // EVENT HANDLING
  // ===========================================================================

  /**
   * Handle incoming events from EventBus.
   */
  private handleEvent(event: Event): void {
    const debugEvent = this.convertToDebugEvent(event);
    if (!debugEvent) return;

    // Log to widget-specific buffer
    if (debugEvent.widgetId) {
      this.addWidgetEvent(debugEvent.widgetId, debugEvent);
    }

    // Log to global buffer
    this.addGlobalEvent(debugEvent);

    // Update connection state if relevant
    this.updateConnectionStateFromEvent(debugEvent);

    // Notify listeners
    this.notifyEventListeners(debugEvent);

    if (this.debugMode) {
      console.log('[WidgetDebugService] Event:', debugEvent);
    }
  }

  /**
   * Convert an EventBus event to a DebugEvent.
   */
  private convertToDebugEvent(event: Event): DebugEvent | null {
    const type = this.mapEventType(event.type);
    if (!type) return null;

    return {
      id: `debug-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      type,
      widgetId: event.sourceWidgetId || 'unknown',
      timestamp: event.timestamp || Date.now(),
      data: event.payload as Record<string, unknown> | undefined,
      portId: (event.payload as any)?.portId,
      connectionId: (event.payload as any)?.connectionId,
    };
  }

  /**
   * Map EventBus event types to DebugEventTypes.
   */
  private mapEventType(eventType: string): DebugEventType | null {
    const mapping: Record<string, DebugEventType> = {
      'widget:connected': 'connection:established',
      'widget:disconnected': 'connection:broken',
      'widget:connection_error': 'connection:error',
      'widget:output': 'data:sent',
      'widget:input': 'data:received',
      'widget:validation_failed': 'data:validation_failed',
      'widget:mounted': 'lifecycle:mount',
      'widget:unmounted': 'lifecycle:unmount',
      'widget:state_changed': 'lifecycle:state_change',
      'performance:slow_render': 'performance:slow_render',
      'performance:memory_warning': 'performance:memory_warning',
    };

    return mapping[eventType] || null;
  }

  /**
   * Add event to widget's event buffer.
   */
  private addWidgetEvent(widgetId: string, event: DebugEvent): void {
    if (!this.widgetEvents.has(widgetId)) {
      this.widgetEvents.set(widgetId, []);
    }

    const events = this.widgetEvents.get(widgetId)!;
    events.push(event);

    // Trim to max size
    while (events.length > this.maxEventsPerWidget) {
      events.shift();
    }
  }

  /**
   * Add event to global buffer.
   */
  private addGlobalEvent(event: DebugEvent): void {
    this.globalEvents.push(event);

    // Trim to max size
    while (this.globalEvents.length > this.maxGlobalEvents) {
      this.globalEvents.shift();
    }
  }

  // ===========================================================================
  // CONNECTION STATE MANAGEMENT
  // ===========================================================================

  /**
   * Update connection state from a debug event.
   */
  private updateConnectionStateFromEvent(event: DebugEvent): void {
    const state = this.getOrCreateState(event.widgetId);

    switch (event.type) {
      case 'connection:established':
        if (event.portId) {
          const portDir = (event.data as any)?.direction;
          if (portDir === 'input') {
            if (!state.connectedInputs.includes(event.portId)) {
              state.connectedInputs.push(event.portId);
            }
            // Remove from missing required if applicable
            const idx = state.missingRequired.indexOf(event.portId);
            if (idx !== -1) state.missingRequired.splice(idx, 1);
          } else if (portDir === 'output') {
            if (!state.connectedOutputs.includes(event.portId)) {
              state.connectedOutputs.push(event.portId);
            }
          }
        }
        this.recalculateStatus(event.widgetId);
        break;

      case 'connection:broken':
        if (event.portId) {
          const inputIdx = state.connectedInputs.indexOf(event.portId);
          if (inputIdx !== -1) state.connectedInputs.splice(inputIdx, 1);

          const outputIdx = state.connectedOutputs.indexOf(event.portId);
          if (outputIdx !== -1) state.connectedOutputs.splice(outputIdx, 1);
        }
        this.recalculateStatus(event.widgetId);
        break;

      case 'connection:error':
        const issue = createIssue(
          (event.data as any)?.code || 'RUNTIME_ERROR',
          (event.data as any)?.message || 'Connection error',
          'error',
          { portId: event.portId }
        );
        this.addIssue(event.widgetId, issue);
        break;

      case 'data:validation_failed':
        const validationIssue = createIssue(
          'VALIDATION_FAILED',
          (event.data as any)?.message || 'Data validation failed',
          'warning',
          { portId: event.portId }
        );
        this.addIssue(event.widgetId, validationIssue);
        break;
    }

    state.lastUpdated = Date.now();
    this.notifyStateListeners(event.widgetId, state);
  }

  /**
   * Get or create connection state for a widget.
   */
  private getOrCreateState(widgetId: string): WidgetConnectionState {
    if (!this.connectionStates.has(widgetId)) {
      this.connectionStates.set(widgetId, {
        widgetId,
        status: 'disconnected',
        issues: [],
        connectedInputs: [],
        connectedOutputs: [],
        missingRequired: [],
        lastUpdated: Date.now(),
      });
    }
    return this.connectionStates.get(widgetId)!;
  }

  /**
   * Recalculate connection status for a widget.
   */
  private recalculateStatus(widgetId: string): void {
    const state = this.getOrCreateState(widgetId);

    const hasConnections =
      state.connectedInputs.length > 0 || state.connectedOutputs.length > 0;
    const allRequiredConnected = state.missingRequired.length === 0;

    state.status = calculateStatus(state.issues, hasConnections, allRequiredConnected);
  }

  // ===========================================================================
  // ISSUE MANAGEMENT
  // ===========================================================================

  /**
   * Add an issue to a widget's state.
   */
  addIssue(widgetId: string, issue: ConnectionIssue): void {
    const state = this.getOrCreateState(widgetId);
    state.issues.push(issue);
    this.recalculateStatus(widgetId);
    this.notifyStateListeners(widgetId, state);
  }

  /**
   * Remove an issue by ID.
   */
  removeIssue(widgetId: string, issueId: string): void {
    const state = this.connectionStates.get(widgetId);
    if (!state) return;

    const idx = state.issues.findIndex(i => i.id === issueId);
    if (idx !== -1) {
      state.issues.splice(idx, 1);
      this.recalculateStatus(widgetId);
      this.notifyStateListeners(widgetId, state);
    }
  }

  /**
   * Clear all issues for a widget.
   */
  clearIssues(widgetId: string): void {
    const state = this.connectionStates.get(widgetId);
    if (!state) return;

    state.issues = [];
    this.recalculateStatus(widgetId);
    this.notifyStateListeners(widgetId, state);
  }

  /**
   * Report a connection issue programmatically.
   */
  reportIssue(
    widgetId: string,
    code: ConnectionIssueCode,
    message: string,
    severity: IssueSeverity = 'error',
    extra?: Partial<ConnectionIssue>
  ): ConnectionIssue {
    const issue = createIssue(code, message, severity, extra);
    this.addIssue(widgetId, issue);
    return issue;
  }

  /**
   * Set required inputs for a widget (for missing input detection).
   */
  setRequiredInputs(widgetId: string, requiredPorts: string[]): void {
    const state = this.getOrCreateState(widgetId);

    // Find which required ports are not connected
    state.missingRequired = requiredPorts.filter(
      port => !state.connectedInputs.includes(port)
    );

    // Add issues for missing required inputs
    for (const port of state.missingRequired) {
      const existingIssue = state.issues.find(
        i => i.code === 'REQUIRED_INPUT_MISSING' && i.portId === port
      );
      if (!existingIssue) {
        const issue = createIssue(
          'REQUIRED_INPUT_MISSING',
          `Required input "${port}" is not connected`,
          'warning',
          { portId: port, portDirection: 'input' }
        );
        state.issues.push(issue);
      }
    }

    this.recalculateStatus(widgetId);
    this.notifyStateListeners(widgetId, state);
  }

  // ===========================================================================
  // QUERIES
  // ===========================================================================

  /**
   * Get connection state for a widget.
   */
  getConnectionState(widgetId: string): WidgetConnectionState | undefined {
    return this.connectionStates.get(widgetId);
  }

  /**
   * Get connection status for a widget.
   */
  getStatus(widgetId: string): ConnectionStatus {
    return this.connectionStates.get(widgetId)?.status || 'disconnected';
  }

  /**
   * Get all issues for a widget.
   */
  getIssues(widgetId: string): ConnectionIssue[] {
    return this.connectionStates.get(widgetId)?.issues || [];
  }

  /**
   * Get events for a widget.
   */
  getWidgetEvents(widgetId: string, limit?: number): DebugEvent[] {
    const events = this.widgetEvents.get(widgetId) || [];
    return limit ? events.slice(-limit) : events;
  }

  /**
   * Get global events with optional filtering.
   */
  getGlobalEvents(filter?: DebugFilter): DebugEvent[] {
    let events = [...this.globalEvents];

    if (filter?.widgetId) {
      events = events.filter(e => e.widgetId === filter.widgetId);
    }

    if (filter?.eventTypes?.length) {
      events = events.filter(e => filter.eventTypes!.includes(e.type));
    }

    if (filter?.since) {
      events = events.filter(e => e.timestamp >= filter.since!);
    }

    if (filter?.limit) {
      events = events.slice(-filter.limit);
    }

    return events;
  }

  /**
   * Get all widgets with issues.
   */
  getWidgetsWithIssues(severity?: IssueSeverity): string[] {
    const result: string[] = [];

    for (const [widgetId, state] of this.connectionStates) {
      const hasMatchingIssue = severity
        ? state.issues.some(i => i.severity === severity)
        : state.issues.length > 0;

      if (hasMatchingIssue) {
        result.push(widgetId);
      }
    }

    return result;
  }

  /**
   * Get human-readable issue description (for AI and tooltips).
   */
  getIssueDescription(issue: ConnectionIssue): string {
    const baseDesc = ISSUE_CODE_DESCRIPTIONS[issue.code];
    return issue.suggestedFix
      ? `${baseDesc}. Suggested fix: ${issue.suggestedFix}`
      : baseDesc;
  }

  // ===========================================================================
  // LISTENERS
  // ===========================================================================

  /**
   * Subscribe to connection state changes for a widget.
   */
  onStateChange(widgetId: string, listener: ConnectionStateListener): UnsubscribeFn {
    if (!this.stateListeners.has(widgetId)) {
      this.stateListeners.set(widgetId, new Set());
    }
    this.stateListeners.get(widgetId)!.add(listener);

    // Immediately call with current state if exists
    const currentState = this.connectionStates.get(widgetId);
    if (currentState) {
      listener(currentState);
    }

    return () => {
      this.stateListeners.get(widgetId)?.delete(listener);
    };
  }

  /**
   * Subscribe to all debug events.
   */
  onDebugEvent(listener: DebugEventListener): UnsubscribeFn {
    this.eventListeners.add(listener);
    return () => {
      this.eventListeners.delete(listener);
    };
  }

  /**
   * Notify state listeners for a widget.
   */
  private notifyStateListeners(widgetId: string, state: WidgetConnectionState): void {
    const listeners = this.stateListeners.get(widgetId);
    if (listeners) {
      listeners.forEach(listener => {
        try {
          listener(state);
        } catch (error) {
          console.error('[WidgetDebugService] Error in state listener:', error);
        }
      });
    }
  }

  /**
   * Notify event listeners.
   */
  private notifyEventListeners(event: DebugEvent): void {
    this.eventListeners.forEach(listener => {
      try {
        listener(event);
      } catch (error) {
        console.error('[WidgetDebugService] Error in event listener:', error);
      }
    });
  }

  // ===========================================================================
  // CLEANUP
  // ===========================================================================

  /**
   * Clear all state for a widget.
   */
  clearWidget(widgetId: string): void {
    this.connectionStates.delete(widgetId);
    this.widgetEvents.delete(widgetId);
    this.stateListeners.delete(widgetId);
  }

  /**
   * Clear all data.
   */
  clearAll(): void {
    this.connectionStates.clear();
    this.widgetEvents.clear();
    this.globalEvents = [];
    this.stateListeners.clear();
  }

  /**
   * Export debug data (for saving or sharing).
   */
  exportDebugData(): {
    connectionStates: Record<string, WidgetConnectionState>;
    globalEvents: DebugEvent[];
  } {
    const states: Record<string, WidgetConnectionState> = {};
    for (const [id, state] of this.connectionStates) {
      states[id] = state;
    }

    return {
      connectionStates: states,
      globalEvents: [...this.globalEvents],
    };
  }
}

// =============================================================================
// SINGLETON EXPORT
// =============================================================================

let debugServiceInstance: WidgetDebugService | null = null;

/**
 * Get or create the singleton debug service instance.
 * Must be initialized with an EventBus before use.
 */
export function getDebugService(eventBus?: EventBus): WidgetDebugService {
  if (!debugServiceInstance) {
    if (!eventBus) {
      throw new Error(
        '[WidgetDebugService] Must be initialized with an EventBus'
      );
    }
    debugServiceInstance = new WidgetDebugService(eventBus);
  }
  return debugServiceInstance;
}

/**
 * Initialize the debug service (call once at app startup).
 */
export function initDebugService(eventBus: EventBus): WidgetDebugService {
  debugServiceInstance = new WidgetDebugService(eventBus);
  debugServiceInstance.start();
  return debugServiceInstance;
}

export default WidgetDebugService;
