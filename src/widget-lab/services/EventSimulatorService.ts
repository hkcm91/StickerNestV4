/**
 * StickerNest Widget Lab - Event Simulator Service
 *
 * Simulates user interactions and custom events for widget testing.
 * Supports click, hover, keyboard, and custom event injection.
 */

import type { WidgetInstance } from '../../types/domain';
import type {
  SimulatedEvent,
  SimulatedEventType,
  EventSimulationResult,
  StressTestConfig,
  StressTestResult,
} from '../types/testing.types';

// =============================================================================
// SERVICE CLASS
// =============================================================================

export class EventSimulatorService {
  private eventHistory: EventSimulationResult[] = [];
  private maxHistorySize = 100;
  private activeStressTest: AbortController | null = null;

  /**
   * Simulate a single event on a widget
   */
  async simulateEvent(
    widget: WidgetInstance,
    event: SimulatedEvent
  ): Promise<EventSimulationResult> {
    const startTime = Date.now();
    const handlersCalled: string[] = [];
    const stateChanges: EventSimulationResult['stateChanges'] = [];
    const eventsEmitted: EventSimulationResult['eventsEmitted'] = [];

    try {
      // Capture initial state
      const initialState = widget.state ? { ...widget.state } : {};

      // Dispatch the event
      const dispatchResult = await this.dispatchEvent(widget, event);

      if (!dispatchResult.success) {
        return this.createResult(event, 'error', startTime, {
          error: dispatchResult.error,
          handlersCalled,
          stateChanges,
          eventsEmitted,
        });
      }

      handlersCalled.push(...dispatchResult.handlers);

      // Detect state changes
      const finalState = widget.state ? { ...widget.state } : {};
      for (const key of Object.keys(finalState)) {
        if (JSON.stringify(initialState[key]) !== JSON.stringify(finalState[key])) {
          stateChanges.push({
            path: key,
            before: initialState[key],
            after: finalState[key],
          });
        }
      }

      // Collect emitted events
      eventsEmitted.push(...dispatchResult.emittedEvents);

      const status = handlersCalled.length > 0 ? 'handled' : 'dispatched';

      const result = this.createResult(event, status, startTime, {
        handlersCalled,
        stateChanges,
        eventsEmitted,
      });

      this.addToHistory(result);
      return result;
    } catch (error) {
      const result = this.createResult(event, 'error', startTime, {
        error: error instanceof Error ? error.message : 'Event simulation failed',
        handlersCalled,
        stateChanges,
        eventsEmitted,
      });

      this.addToHistory(result);
      return result;
    }
  }

  /**
   * Simulate a click event
   */
  async simulateClick(
    widget: WidgetInstance,
    target?: string,
    options?: { modifiers?: SimulatedEvent['options'] }
  ): Promise<EventSimulationResult> {
    return this.simulateEvent(widget, {
      type: 'click',
      target,
      options: options?.modifiers,
    });
  }

  /**
   * Simulate a double-click event
   */
  async simulateDoubleClick(
    widget: WidgetInstance,
    target?: string
  ): Promise<EventSimulationResult> {
    return this.simulateEvent(widget, {
      type: 'dblclick',
      target,
    });
  }

  /**
   * Simulate hover (mouseenter)
   */
  async simulateHover(
    widget: WidgetInstance,
    target?: string
  ): Promise<EventSimulationResult> {
    return this.simulateEvent(widget, {
      type: 'mouseenter',
      target,
    });
  }

  /**
   * Simulate keyboard event
   */
  async simulateKeyboard(
    widget: WidgetInstance,
    key: string,
    modifiers?: {
      ctrl?: boolean;
      shift?: boolean;
      alt?: boolean;
      meta?: boolean;
    }
  ): Promise<EventSimulationResult> {
    return this.simulateEvent(widget, {
      type: 'keydown',
      options: {
        key,
        code: key,
        modifiers,
      },
    });
  }

  /**
   * Simulate a custom event with payload
   */
  async simulateCustomEvent(
    widget: WidgetInstance,
    eventName: string,
    payload?: Record<string, unknown>
  ): Promise<EventSimulationResult> {
    return this.simulateEvent(widget, {
      type: 'custom',
      payload: {
        eventName,
        ...payload,
      },
    });
  }

  /**
   * Run a stress test with rapid-fire events
   */
  async runStressTest(
    widget: WidgetInstance,
    config: StressTestConfig
  ): Promise<StressTestResult> {
    const {
      eventType,
      eventsPerSecond,
      totalEvents,
      target,
      payload,
    } = config;

    this.activeStressTest = new AbortController();
    const signal = this.activeStressTest.signal;

    const intervalMs = 1000 / eventsPerSecond;
    let eventsDispatched = 0;
    let eventsHandled = 0;
    let eventsDropped = 0;
    const latencies: number[] = [];
    const errors: string[] = [];
    let raceConditionsDetected = 0;

    const event: SimulatedEvent = {
      type: eventType,
      target,
      payload,
    };

    // Track concurrent events for race condition detection
    let activeEvents = 0;
    const maxConcurrent = 5;

    const dispatchEvent = async (index: number) => {
      if (signal.aborted) return;

      activeEvents++;
      if (activeEvents > maxConcurrent) {
        raceConditionsDetected++;
      }

      const start = performance.now();
      try {
        const result = await this.simulateEvent(widget, event);
        const latency = performance.now() - start;
        latencies.push(latency);

        eventsDispatched++;
        if (result.status === 'handled') {
          eventsHandled++;
        } else if (result.status === 'error') {
          errors.push(result.error || 'Unknown error');
          eventsDropped++;
        }
      } catch (error) {
        eventsDropped++;
        errors.push(error instanceof Error ? error.message : 'Event failed');
      } finally {
        activeEvents--;
      }
    };

    // Dispatch events at specified rate
    const promises: Promise<void>[] = [];
    for (let i = 0; i < totalEvents; i++) {
      if (signal.aborted) break;

      promises.push(dispatchEvent(i));

      // Wait for interval before next event
      if (i < totalEvents - 1) {
        await this.delay(intervalMs);
      }
    }

    // Wait for all events to complete
    await Promise.allSettled(promises);

    this.activeStressTest = null;

    return {
      config,
      eventsDispatched,
      eventsHandled,
      eventsDropped,
      averageLatency: latencies.length > 0
        ? latencies.reduce((a, b) => a + b, 0) / latencies.length
        : 0,
      maxLatency: latencies.length > 0 ? Math.max(...latencies) : 0,
      errors: [...new Set(errors)], // Dedupe errors
      raceConditionsDetected,
    };
  }

  /**
   * Cancel active stress test
   */
  cancelStressTest(): void {
    if (this.activeStressTest) {
      this.activeStressTest.abort();
      this.activeStressTest = null;
    }
  }

  /**
   * Get event history
   */
  getHistory(): EventSimulationResult[] {
    return [...this.eventHistory];
  }

  /**
   * Clear event history
   */
  clearHistory(): void {
    this.eventHistory = [];
  }

  /**
   * Get available event types for a widget
   */
  getAvailableEventTypes(widget: WidgetInstance): SimulatedEventType[] {
    const types: SimulatedEventType[] = [
      'click',
      'dblclick',
      'hover',
      'mouseenter',
      'mouseleave',
      'keydown',
      'keyup',
      'focus',
      'blur',
    ];

    // Check if widget has form elements
    const html = widget.metadata?.generatedContent?.html;
    if (html && typeof html === 'string') {
      if (html.includes('<input') || html.includes('<textarea') || html.includes('<select')) {
        types.push('change', 'input');
      }
      if (html.includes('<form')) {
        types.push('submit');
      }
    }

    types.push('custom');
    return types;
  }

  /**
   * Get detected event handlers in widget
   */
  getDetectedHandlers(widget: WidgetInstance): string[] {
    const handlers: string[] = [];
    const html = widget.metadata?.generatedContent?.html;

    if (!html || typeof html !== 'string') return handlers;

    // Look for event handler patterns
    const patterns = [
      /on(click|Click)\s*[=:]/gi,
      /on(dblclick|DblClick)\s*[=:]/gi,
      /on(mouseenter|MouseEnter)\s*[=:]/gi,
      /on(mouseleave|MouseLeave)\s*[=:]/gi,
      /on(keydown|KeyDown)\s*[=:]/gi,
      /on(keyup|KeyUp)\s*[=:]/gi,
      /on(focus|Focus)\s*[=:]/gi,
      /on(blur|Blur)\s*[=:]/gi,
      /on(change|Change)\s*[=:]/gi,
      /on(input|Input)\s*[=:]/gi,
      /on(submit|Submit)\s*[=:]/gi,
      /addEventListener\s*\(\s*['"](\w+)['"]/gi,
    ];

    for (const pattern of patterns) {
      const matches = html.matchAll(pattern);
      for (const match of matches) {
        const handlerName = match[1]?.toLowerCase() || match[0];
        if (!handlers.includes(handlerName)) {
          handlers.push(handlerName);
        }
      }
    }

    return handlers;
  }

  // ===========================================================================
  // PRIVATE METHODS
  // ===========================================================================

  private async dispatchEvent(
    widget: WidgetInstance,
    event: SimulatedEvent
  ): Promise<{
    success: boolean;
    handlers: string[];
    emittedEvents: Array<{ name: string; payload: unknown }>;
    error?: string;
  }> {
    // In a real implementation, this would interact with the widget runtime
    // For now, we simulate the dispatch

    const handlers: string[] = [];
    const emittedEvents: Array<{ name: string; payload: unknown }> = [];

    try {
      // Simulate event processing delay
      await this.delay(10 + Math.random() * 20);

      // Check if widget likely has a handler for this event
      const detectedHandlers = this.getDetectedHandlers(widget);
      const eventName = event.type === 'custom'
        ? (event.payload?.eventName as string) || 'custom'
        : event.type;

      if (detectedHandlers.some(h => h.includes(eventName.toLowerCase()))) {
        handlers.push(`handle${eventName.charAt(0).toUpperCase()}${eventName.slice(1)}`);
      }

      // For custom events, simulate event emission
      if (event.type === 'custom' && event.payload?.eventName) {
        emittedEvents.push({
          name: event.payload.eventName as string,
          payload: event.payload,
        });
      }

      return {
        success: true,
        handlers,
        emittedEvents,
      };
    } catch (error) {
      return {
        success: false,
        handlers,
        emittedEvents,
        error: error instanceof Error ? error.message : 'Dispatch failed',
      };
    }
  }

  private createResult(
    event: SimulatedEvent,
    status: EventSimulationResult['status'],
    startTime: number,
    data: {
      handlersCalled: string[];
      stateChanges: EventSimulationResult['stateChanges'];
      eventsEmitted: EventSimulationResult['eventsEmitted'];
      error?: string;
    }
  ): EventSimulationResult {
    return {
      event,
      status,
      handlersCalled: data.handlersCalled,
      stateChanges: data.stateChanges,
      eventsEmitted: data.eventsEmitted,
      duration: Date.now() - startTime,
      error: data.error,
    };
  }

  private addToHistory(result: EventSimulationResult): void {
    this.eventHistory.push(result);
    if (this.eventHistory.length > this.maxHistorySize) {
      this.eventHistory.shift();
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let instance: EventSimulatorService | null = null;

export function getEventSimulatorService(): EventSimulatorService {
  if (!instance) {
    instance = new EventSimulatorService();
  }
  return instance;
}
