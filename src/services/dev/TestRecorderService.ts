/**
 * StickerNest v2 - Test Recorder Service
 * Captures user interactions for automated test generation
 */

import { debug } from '../../utils/debug';

// ============================================
// Types
// ============================================

export type ActionType =
  | 'click'
  | 'dblclick'
  | 'type'
  | 'fill'
  | 'check'
  | 'uncheck'
  | 'select'
  | 'hover'
  | 'scroll'
  | 'navigate'
  | 'wait'
  | 'assertion';

export interface RecordedAction {
  id: string;
  type: ActionType;
  timestamp: number;
  selector: string;
  value?: string;
  position?: { x: number; y: number };
  metadata: {
    tagName: string;
    className: string;
    id: string;
    text?: string;
    role?: string;
    testId?: string;
  };
}

export interface RecordingSession {
  id: string;
  name: string;
  startTime: number;
  endTime?: number;
  actions: RecordedAction[];
  baseUrl: string;
  description?: string;
}

export interface SelectorStrategy {
  type: 'testId' | 'role' | 'text' | 'css' | 'id' | 'class';
  selector: string;
  confidence: number;
}

// ============================================
// Selector Generation Helpers
// ============================================

function getTestId(element: Element): string | null {
  return element.getAttribute('data-testid') ||
         element.getAttribute('data-test-id') ||
         element.getAttribute('data-cy');
}

function getRole(element: Element): string | null {
  return element.getAttribute('role') ||
         (element as HTMLElement).getAttribute('aria-label');
}

function getText(element: Element): string | null {
  const text = element.textContent?.trim();
  if (text && text.length > 0 && text.length < 50) {
    return text;
  }
  return null;
}

function generateSelectors(element: Element): SelectorStrategy[] {
  const strategies: SelectorStrategy[] = [];

  // 1. Test ID (highest priority)
  const testId = getTestId(element);
  if (testId) {
    strategies.push({
      type: 'testId',
      selector: `[data-testid="${testId}"]`,
      confidence: 1.0,
    });
  }

  // 2. Role + name
  const role = getRole(element);
  const ariaLabel = element.getAttribute('aria-label');
  if (role && ariaLabel) {
    strategies.push({
      type: 'role',
      selector: `getByRole('${role}', { name: '${ariaLabel}' })`,
      confidence: 0.95,
    });
  }

  // 3. Text content
  const text = getText(element);
  if (text) {
    strategies.push({
      type: 'text',
      selector: `text=${text}`,
      confidence: 0.85,
    });
  }

  // 4. ID attribute
  const id = element.id;
  if (id) {
    strategies.push({
      type: 'id',
      selector: `#${id}`,
      confidence: 0.9,
    });
  }

  // 5. CSS selector fallback
  const tagName = element.tagName.toLowerCase();
  const className = element.className;
  if (className && typeof className === 'string') {
    const mainClass = className.split(' ')[0];
    if (mainClass && !mainClass.includes('_') && mainClass.length < 30) {
      strategies.push({
        type: 'class',
        selector: `${tagName}.${mainClass}`,
        confidence: 0.6,
      });
    }
  }

  // 6. Generate unique CSS path
  strategies.push({
    type: 'css',
    selector: generateCSSPath(element),
    confidence: 0.5,
  });

  return strategies.sort((a, b) => b.confidence - a.confidence);
}

function generateCSSPath(element: Element): string {
  const path: string[] = [];
  let current: Element | null = element;

  while (current && current !== document.body) {
    let selector = current.tagName.toLowerCase();

    if (current.id) {
      selector = `#${current.id}`;
      path.unshift(selector);
      break;
    }

    const className = current.className;
    if (className && typeof className === 'string') {
      const mainClass = className.split(' ')[0];
      if (mainClass && !mainClass.includes('_')) {
        selector += `.${mainClass}`;
      }
    }

    // Add nth-child if needed
    const parent = current.parentElement;
    if (parent) {
      const siblings = Array.from(parent.children).filter(
        (c) => c.tagName === current!.tagName
      );
      if (siblings.length > 1) {
        const index = siblings.indexOf(current) + 1;
        selector += `:nth-child(${index})`;
      }
    }

    path.unshift(selector);
    current = current.parentElement;
  }

  return path.join(' > ');
}

// ============================================
// Test Recorder Service
// ============================================

class TestRecorderServiceClass {
  private isRecording = false;
  private currentSession: RecordingSession | null = null;
  private subscribers: Set<(session: RecordingSession | null) => void> = new Set();
  private actionBuffer: RecordedAction[] = [];
  private lastActionTime = 0;
  private debounceMs = 100;

  // Event handlers
  private boundHandleClick: ((e: MouseEvent) => void) | null = null;
  private boundHandleInput: ((e: Event) => void) | null = null;
  private boundHandleChange: ((e: Event) => void) | null = null;
  private boundHandleKeydown: ((e: KeyboardEvent) => void) | null = null;

  constructor() {
    if (typeof window !== 'undefined' && import.meta.env.DEV) {
      debug.info('TestRecorderService initialized');
    }
  }

  // ============================================
  // Recording Control
  // ============================================

  startRecording(name?: string): RecordingSession {
    if (this.isRecording) {
      this.stopRecording();
    }

    this.currentSession = {
      id: `rec_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      name: name || `Recording ${new Date().toLocaleTimeString()}`,
      startTime: Date.now(),
      actions: [],
      baseUrl: window.location.origin,
    };

    this.isRecording = true;
    this.attachEventListeners();
    this.notifySubscribers();

    // Record initial navigation
    this.recordAction({
      type: 'navigate',
      selector: window.location.pathname,
      metadata: {
        tagName: 'window',
        className: '',
        id: '',
      },
    });

    debug.success('Recording started:', this.currentSession.name);
    return this.currentSession;
  }

  stopRecording(): RecordingSession | null {
    if (!this.isRecording || !this.currentSession) {
      return null;
    }

    this.currentSession.endTime = Date.now();
    this.isRecording = false;
    this.detachEventListeners();

    const session = { ...this.currentSession };
    this.notifySubscribers();

    debug.success('Recording stopped:', session.name, `(${session.actions.length} actions)`);
    return session;
  }

  isCurrentlyRecording(): boolean {
    return this.isRecording;
  }

  getCurrentSession(): RecordingSession | null {
    return this.currentSession;
  }

  // ============================================
  // Event Listeners
  // ============================================

  private attachEventListeners(): void {
    this.boundHandleClick = (e) => this.handleClick(e);
    this.boundHandleInput = (e) => this.handleInput(e);
    this.boundHandleChange = (e) => this.handleChange(e);
    this.boundHandleKeydown = (e) => this.handleKeydown(e);

    document.addEventListener('click', this.boundHandleClick, true);
    document.addEventListener('input', this.boundHandleInput, true);
    document.addEventListener('change', this.boundHandleChange, true);
    document.addEventListener('keydown', this.boundHandleKeydown, true);
  }

  private detachEventListeners(): void {
    if (this.boundHandleClick) {
      document.removeEventListener('click', this.boundHandleClick, true);
    }
    if (this.boundHandleInput) {
      document.removeEventListener('input', this.boundHandleInput, true);
    }
    if (this.boundHandleChange) {
      document.removeEventListener('change', this.boundHandleChange, true);
    }
    if (this.boundHandleKeydown) {
      document.removeEventListener('keydown', this.boundHandleKeydown, true);
    }
  }

  private handleClick(e: MouseEvent): void {
    const target = e.target as Element;
    if (!target || this.isDevToolElement(target)) return;

    const selectors = generateSelectors(target);
    const bestSelector = selectors[0];

    this.recordAction({
      type: 'click',
      selector: bestSelector?.selector || '',
      position: { x: e.clientX, y: e.clientY },
      metadata: {
        tagName: target.tagName.toLowerCase(),
        className: target.className?.toString() || '',
        id: target.id || '',
        text: getText(target) || undefined,
        role: getRole(target) || undefined,
        testId: getTestId(target) || undefined,
      },
    });
  }

  private handleInput(e: Event): void {
    const target = e.target as HTMLInputElement | HTMLTextAreaElement;
    if (!target || this.isDevToolElement(target)) return;

    // Debounce typing
    const now = Date.now();
    if (now - this.lastActionTime < this.debounceMs) {
      // Update last action if it's a type action on same element
      const lastAction = this.currentSession?.actions[this.currentSession.actions.length - 1];
      if (lastAction && lastAction.type === 'type' && lastAction.metadata.id === target.id) {
        lastAction.value = target.value;
        lastAction.timestamp = now;
        this.notifySubscribers();
        return;
      }
    }

    const selectors = generateSelectors(target);
    const bestSelector = selectors[0];

    this.recordAction({
      type: 'type',
      selector: bestSelector?.selector || '',
      value: target.value,
      metadata: {
        tagName: target.tagName.toLowerCase(),
        className: target.className?.toString() || '',
        id: target.id || '',
      },
    });

    this.lastActionTime = now;
  }

  private handleChange(e: Event): void {
    const target = e.target as HTMLSelectElement | HTMLInputElement;
    if (!target || this.isDevToolElement(target)) return;

    const selectors = generateSelectors(target);
    const bestSelector = selectors[0];

    if (target.tagName === 'SELECT') {
      this.recordAction({
        type: 'select',
        selector: bestSelector?.selector || '',
        value: (target as HTMLSelectElement).value,
        metadata: {
          tagName: 'select',
          className: target.className?.toString() || '',
          id: target.id || '',
        },
      });
    } else if (target.type === 'checkbox') {
      this.recordAction({
        type: (target as HTMLInputElement).checked ? 'check' : 'uncheck',
        selector: bestSelector?.selector || '',
        metadata: {
          tagName: 'input',
          className: target.className?.toString() || '',
          id: target.id || '',
        },
      });
    }
  }

  private handleKeydown(e: KeyboardEvent): void {
    // Record Enter key presses as potential form submissions
    if (e.key === 'Enter') {
      const target = e.target as Element;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        // Already handled by input event
        return;
      }
    }
  }

  private isDevToolElement(element: Element): boolean {
    // Skip dev tool UI elements
    return element.closest('[data-dev-tool]') !== null ||
           element.closest('.dev-toolbar') !== null;
  }

  // ============================================
  // Action Recording
  // ============================================

  private recordAction(action: Omit<RecordedAction, 'id' | 'timestamp'>): void {
    if (!this.currentSession) return;

    const recordedAction: RecordedAction = {
      id: `act_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      ...action,
    };

    this.currentSession.actions.push(recordedAction);
    this.notifySubscribers();
  }

  addAssertion(selector: string, type: 'visible' | 'hidden' | 'text' | 'value', expectedValue?: string): void {
    if (!this.currentSession) return;

    this.recordAction({
      type: 'assertion',
      selector,
      value: expectedValue,
      metadata: {
        tagName: 'assertion',
        className: type,
        id: '',
      },
    });
  }

  addWait(ms: number): void {
    if (!this.currentSession) return;

    this.recordAction({
      type: 'wait',
      selector: String(ms),
      metadata: {
        tagName: 'wait',
        className: '',
        id: '',
      },
    });
  }

  // ============================================
  // Session Management
  // ============================================

  deleteAction(actionId: string): void {
    if (!this.currentSession) return;

    this.currentSession.actions = this.currentSession.actions.filter(
      (a) => a.id !== actionId
    );
    this.notifySubscribers();
  }

  reorderAction(actionId: string, newIndex: number): void {
    if (!this.currentSession) return;

    const actions = [...this.currentSession.actions];
    const currentIndex = actions.findIndex((a) => a.id === actionId);
    if (currentIndex === -1) return;

    const [action] = actions.splice(currentIndex, 1);
    actions.splice(newIndex, 0, action);
    this.currentSession.actions = actions;
    this.notifySubscribers();
  }

  updateSessionName(name: string): void {
    if (this.currentSession) {
      this.currentSession.name = name;
      this.notifySubscribers();
    }
  }

  updateSessionDescription(description: string): void {
    if (this.currentSession) {
      this.currentSession.description = description;
      this.notifySubscribers();
    }
  }

  // ============================================
  // Subscriptions
  // ============================================

  subscribe(callback: (session: RecordingSession | null) => void): () => void {
    this.subscribers.add(callback);
    return () => this.subscribers.delete(callback);
  }

  private notifySubscribers(): void {
    this.subscribers.forEach((cb) => cb(this.currentSession));
  }

  // ============================================
  // Export
  // ============================================

  exportSession(): string {
    if (!this.currentSession) return '';
    return JSON.stringify(this.currentSession, null, 2);
  }

  importSession(json: string): RecordingSession | null {
    try {
      const session = JSON.parse(json) as RecordingSession;
      this.currentSession = session;
      this.notifySubscribers();
      return session;
    } catch {
      debug.error('Failed to import session');
      return null;
    }
  }
}

// Export singleton
export const TestRecorderService = new TestRecorderServiceClass();
export default TestRecorderService;
