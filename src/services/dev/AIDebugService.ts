/**
 * StickerNest v2 - AI Debug Service
 * Provides AI-powered error analysis, debugging suggestions, and code fixes
 */

import { debug } from '../../utils/debug';

// ============================================
// Utilities
// ============================================

/**
 * Safely stringify an object, handling circular references
 */
function safeStringify(obj: unknown, indent?: number): string {
  const seen = new WeakSet();
  return JSON.stringify(obj, (_key, value) => {
    if (typeof value === 'object' && value !== null) {
      if (seen.has(value)) {
        return '[Circular]';
      }
      seen.add(value);
    }
    // Handle functions
    if (typeof value === 'function') {
      return '[Function]';
    }
    return value;
  }, indent);
}

// ============================================
// Types
// ============================================

export interface DebugContext {
  /** Component stack if available */
  componentStack?: string;
  /** Recent user actions */
  recentActions?: string[];
  /** Current route */
  route?: string;
  /** Active widgets */
  activeWidgets?: string[];
  /** Recent console logs */
  consoleLogs?: ConsoleLog[];
  /** Current state snapshot */
  stateSnapshot?: Record<string, unknown>;
  /** Source file if known */
  sourceFile?: string;
  /** Line number if known */
  lineNumber?: number;
}

export interface ConsoleLog {
  level: 'log' | 'warn' | 'error' | 'info';
  message: string;
  timestamp: number;
  stack?: string;
}

export interface AIAnalysis {
  /** Summary of the error */
  summary: string;
  /** Root cause analysis */
  rootCause: string;
  /** Severity level */
  severity: 'low' | 'medium' | 'high' | 'critical';
  /** Category of error */
  category: ErrorCategory;
  /** Detailed explanation */
  explanation: string;
  /** Related files/components */
  relatedFiles: string[];
  /** Confidence score 0-1 */
  confidence: number;
}

export interface CodeSuggestion {
  /** Description of the fix */
  description: string;
  /** The suggested code change */
  code: string;
  /** File to apply fix to (if known) */
  file?: string;
  /** Confidence in this fix */
  confidence: number;
  /** Whether this is an automated fix or manual */
  automated: boolean;
  /** Risk level of applying this fix */
  risk: 'low' | 'medium' | 'high';
}

export interface TestSuggestion {
  /** Test name */
  name: string;
  /** Test code (Playwright format) */
  code: string;
  /** What this test covers */
  coverage: string;
}

export type ErrorCategory =
  | 'runtime'
  | 'type'
  | 'network'
  | 'state'
  | 'render'
  | 'lifecycle'
  | 'widget'
  | 'pipeline'
  | 'async'
  | 'memory'
  | 'unknown';

export interface DebugSession {
  id: string;
  startedAt: number;
  errors: CapturedError[];
  analyses: Map<string, AIAnalysis>;
  suggestions: Map<string, CodeSuggestion[]>;
}

export interface CapturedError {
  id: string;
  error: Error;
  context: DebugContext;
  timestamp: number;
  analyzed: boolean;
}

// ============================================
// AI Debug Service
// ============================================

class AIDebugServiceImpl {
  private session: DebugSession | null = null;
  private errorQueue: CapturedError[] = [];
  private consoleLogs: ConsoleLog[] = [];
  private maxLogs = 100;
  private recentActions: string[] = [];
  private maxActions = 50;
  private originalConsole: Partial<Console> = {};
  private isCapturing = false;

  constructor() {
    // Auto-start in dev mode
    if (import.meta.env.DEV) {
      this.startSession();
    }
  }

  // ----------------------------------------
  // Session Management
  // ----------------------------------------

  startSession(): DebugSession {
    this.session = {
      id: `debug-${Date.now()}`,
      startedAt: Date.now(),
      errors: [],
      analyses: new Map(),
      suggestions: new Map(),
    };

    this.startCapturing();
    debug.info('AI Debug Session started:', this.session.id);
    return this.session;
  }

  endSession(): void {
    this.stopCapturing();
    this.session = null;
    this.errorQueue = [];
    debug.info('AI Debug Session ended');
  }

  getSession(): DebugSession | null {
    return this.session;
  }

  // ----------------------------------------
  // Console Capture
  // ----------------------------------------

  private startCapturing(): void {
    if (this.isCapturing) return;
    this.isCapturing = true;

    // Store original console methods
    this.originalConsole = {
      log: console.log,
      warn: console.warn,
      error: console.error,
      info: console.info,
    };

    // Intercept console methods
    const captureLog = (level: ConsoleLog['level']) => (...args: unknown[]) => {
      // Call original
      this.originalConsole[level]?.apply(console, args);

      // Capture for AI analysis (use safeStringify to handle circular references)
      const message = args.map(arg =>
        typeof arg === 'object' ? safeStringify(arg, 2) : String(arg)
      ).join(' ');

      this.consoleLogs.push({
        level,
        message,
        timestamp: Date.now(),
        stack: level === 'error' ? new Error().stack : undefined,
      });

      // Keep only recent logs
      if (this.consoleLogs.length > this.maxLogs) {
        this.consoleLogs = this.consoleLogs.slice(-this.maxLogs);
      }
    };

    console.log = captureLog('log');
    console.warn = captureLog('warn');
    console.error = captureLog('error');
    console.info = captureLog('info');

    // Capture unhandled errors
    window.addEventListener('error', this.handleGlobalError);
    window.addEventListener('unhandledrejection', this.handleUnhandledRejection);
  }

  private stopCapturing(): void {
    if (!this.isCapturing) return;
    this.isCapturing = false;

    // Restore original console
    if (this.originalConsole.log) console.log = this.originalConsole.log;
    if (this.originalConsole.warn) console.warn = this.originalConsole.warn;
    if (this.originalConsole.error) console.error = this.originalConsole.error;
    if (this.originalConsole.info) console.info = this.originalConsole.info;

    window.removeEventListener('error', this.handleGlobalError);
    window.removeEventListener('unhandledrejection', this.handleUnhandledRejection);
  }

  private handleGlobalError = (event: ErrorEvent): void => {
    this.captureError(event.error || new Error(event.message), {
      sourceFile: event.filename,
      lineNumber: event.lineno,
    });
  };

  private handleUnhandledRejection = (event: PromiseRejectionEvent): void => {
    const error = event.reason instanceof Error
      ? event.reason
      : new Error(String(event.reason));
    this.captureError(error, { componentStack: 'Unhandled Promise Rejection' });
  };

  // ----------------------------------------
  // Error Capture
  // ----------------------------------------

  captureError(error: Error, additionalContext?: Partial<DebugContext>): string {
    const captured: CapturedError = {
      id: `error-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      error,
      context: {
        ...this.buildContext(),
        ...additionalContext,
      },
      timestamp: Date.now(),
      analyzed: false,
    };

    this.errorQueue.push(captured);
    this.session?.errors.push(captured);

    debug.error('Captured error for AI analysis:', error.message);
    return captured.id;
  }

  recordAction(action: string): void {
    this.recentActions.push(`[${new Date().toISOString()}] ${action}`);
    if (this.recentActions.length > this.maxActions) {
      this.recentActions = this.recentActions.slice(-this.maxActions);
    }
  }

  private buildContext(): DebugContext {
    return {
      recentActions: [...this.recentActions],
      route: window.location.pathname,
      consoleLogs: this.consoleLogs.slice(-20),
      activeWidgets: this.getActiveWidgets(),
    };
  }

  private getActiveWidgets(): string[] {
    const widgets: string[] = [];
    document.querySelectorAll('[data-widget-id]').forEach(el => {
      const id = el.getAttribute('data-widget-id');
      if (id) widgets.push(id);
    });
    return widgets;
  }

  // ----------------------------------------
  // AI Analysis
  // ----------------------------------------

  async analyzeError(errorId: string): Promise<AIAnalysis> {
    const captured = this.errorQueue.find(e => e.id === errorId);
    if (!captured) {
      throw new Error(`Error ${errorId} not found`);
    }

    // Check cache
    const cached = this.session?.analyses.get(errorId);
    if (cached) return cached;

    const prompt = this.buildAnalysisPrompt(captured);
    const analysis = await this.callAI(prompt, 'analysis');

    captured.analyzed = true;
    this.session?.analyses.set(errorId, analysis);

    return analysis;
  }

  async suggestFixes(errorId: string): Promise<CodeSuggestion[]> {
    const captured = this.errorQueue.find(e => e.id === errorId);
    if (!captured) {
      throw new Error(`Error ${errorId} not found`);
    }

    // Check cache
    const cached = this.session?.suggestions.get(errorId);
    if (cached) return cached;

    // Get analysis first if not done
    let analysis = this.session?.analyses.get(errorId);
    if (!analysis) {
      analysis = await this.analyzeError(errorId);
    }

    const prompt = this.buildFixPrompt(captured, analysis);
    const suggestions = await this.callAI(prompt, 'suggestions');

    this.session?.suggestions.set(errorId, suggestions);
    return suggestions;
  }

  async generateTestCase(errorId: string): Promise<TestSuggestion> {
    const captured = this.errorQueue.find(e => e.id === errorId);
    if (!captured) {
      throw new Error(`Error ${errorId} not found`);
    }

    const prompt = this.buildTestPrompt(captured);
    return this.callAI(prompt, 'test');
  }

  async explainError(error: Error, context?: DebugContext): Promise<string> {
    const prompt = `
Explain this JavaScript/TypeScript error in simple terms:

Error: ${error.name}
Message: ${error.message}
Stack: ${error.stack?.slice(0, 1000) || 'No stack trace'}

${context?.componentStack ? `React Component Stack:\n${context.componentStack}` : ''}

Provide:
1. What this error means in plain English
2. Common causes
3. How to debug it

Keep the response concise and actionable.
`;

    const result = await this.callAI(prompt, 'explanation');
    return result as string;
  }

  async askQuestion(question: string, context?: DebugContext): Promise<string> {
    const recentErrors = this.errorQueue.slice(-5).map(e => ({
      message: e.error.message,
      timestamp: e.timestamp,
    }));

    const prompt = `
You are an AI debugging assistant for StickerNest, a React/TypeScript canvas application with widget system and WebXR support.

Developer Question: ${question}

Current Context:
- Route: ${context?.route || window.location.pathname}
- Active Widgets: ${context?.activeWidgets?.join(', ') || this.getActiveWidgets().join(', ') || 'None'}
- Recent Errors: ${recentErrors.length > 0 ? JSON.stringify(recentErrors) : 'None'}

Recent Console Logs:
${this.consoleLogs.slice(-10).map(l => `[${l.level}] ${l.message}`).join('\n')}

Provide a helpful, concise answer focused on debugging and fixing issues.
`;

    return this.callAI(prompt, 'question');
  }

  // ----------------------------------------
  // Prompt Building
  // ----------------------------------------

  private buildAnalysisPrompt(captured: CapturedError): string {
    return `
Analyze this JavaScript/TypeScript error:

Error Type: ${captured.error.name}
Message: ${captured.error.message}
Stack Trace:
${captured.error.stack || 'No stack trace available'}

Context:
- Route: ${captured.context.route || 'Unknown'}
- Active Widgets: ${captured.context.activeWidgets?.join(', ') || 'None'}
- Source File: ${captured.context.sourceFile || 'Unknown'}
- Line Number: ${captured.context.lineNumber || 'Unknown'}

Recent User Actions:
${captured.context.recentActions?.slice(-10).join('\n') || 'None recorded'}

Recent Console Logs:
${captured.context.consoleLogs?.slice(-10).map(l => `[${l.level}] ${l.message}`).join('\n') || 'None'}

${captured.context.componentStack ? `React Component Stack:\n${captured.context.componentStack}` : ''}

Respond with a JSON object (no markdown):
{
  "summary": "Brief one-line summary",
  "rootCause": "Most likely root cause",
  "severity": "low|medium|high|critical",
  "category": "runtime|type|network|state|render|lifecycle|widget|pipeline|async|memory|unknown",
  "explanation": "Detailed explanation of what went wrong and why",
  "relatedFiles": ["array of likely related files based on stack trace"],
  "confidence": 0.0-1.0
}
`;
  }

  private buildFixPrompt(captured: CapturedError, analysis: AIAnalysis): string {
    return `
Suggest fixes for this error:

Error: ${captured.error.message}
Root Cause: ${analysis.rootCause}
Category: ${analysis.category}
Explanation: ${analysis.explanation}

Stack Trace:
${captured.error.stack?.slice(0, 1500) || 'No stack trace'}

Respond with a JSON array of fix suggestions (no markdown):
[
  {
    "description": "What this fix does",
    "code": "The code change to make (use \\n for newlines)",
    "file": "Filename if identifiable from stack",
    "confidence": 0.0-1.0,
    "automated": true/false,
    "risk": "low|medium|high"
  }
]

Provide 1-3 suggestions, prioritized by likelihood of success.
`;
  }

  private buildTestPrompt(captured: CapturedError): string {
    return `
Generate a Playwright E2E test to reproduce and verify fix for this error:

Error: ${captured.error.message}
Route: ${captured.context.route}
Active Widgets: ${captured.context.activeWidgets?.join(', ')}

Recent Actions Leading to Error:
${captured.context.recentActions?.slice(-10).join('\n') || 'None recorded'}

Generate a Playwright test in TypeScript. Respond with JSON (no markdown):
{
  "name": "Test name following pattern: should [expected behavior]",
  "code": "Full Playwright test code",
  "coverage": "What this test verifies"
}
`;
  }

  // ----------------------------------------
  // AI API Call
  // ----------------------------------------

  private async callAI<T>(prompt: string, type: 'analysis' | 'suggestions' | 'test' | 'explanation' | 'question'): Promise<T> {
    try {
      const response = await fetch('/api/anthropic', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'claude-3-5-haiku-20241022', // Fast model for debugging
          max_tokens: 2000,
          system: `You are an expert JavaScript/TypeScript debugger specializing in React, Zustand, and WebXR applications.
Analyze errors precisely and provide actionable solutions.
For JSON responses, output ONLY valid JSON without any markdown formatting or code blocks.
Be concise but thorough.`,
          messages: [
            { role: 'user', content: prompt }
          ],
          temperature: 0.3, // Lower temperature for more consistent debugging
        }),
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(error.error?.message || error.error || 'AI API call failed');
      }

      const result = await response.json();
      const content = result.content?.[0]?.text || '';

      // Parse based on expected return type
      if (type === 'explanation' || type === 'question') {
        return content as T;
      }

      // Try to parse JSON for structured responses
      try {
        // Clean potential markdown code blocks
        const cleanedContent = content
          .replace(/```json\n?/g, '')
          .replace(/```\n?/g, '')
          .trim();
        return JSON.parse(cleanedContent) as T;
      } catch (parseError) {
        debug.warn('Failed to parse AI response as JSON, returning raw:', parseError);
        // Return a default structure based on type
        if (type === 'analysis') {
          return {
            summary: content.slice(0, 100),
            rootCause: 'Unable to determine',
            severity: 'medium',
            category: 'unknown',
            explanation: content,
            relatedFiles: [],
            confidence: 0.3,
          } as T;
        }
        if (type === 'suggestions') {
          return [{
            description: content.slice(0, 200),
            code: '',
            confidence: 0.3,
            automated: false,
            risk: 'medium',
          }] as T;
        }
        return content as T;
      }
    } catch (error) {
      debug.error('AI Debug Service call failed:', error);
      throw error;
    }
  }

  // ----------------------------------------
  // Getters
  // ----------------------------------------

  getRecentErrors(count = 10): CapturedError[] {
    return this.errorQueue.slice(-count);
  }

  getConsoleLogs(count = 50): ConsoleLog[] {
    return this.consoleLogs.slice(-count);
  }

  getRecentActions(count = 20): string[] {
    return this.recentActions.slice(-count);
  }

  clearErrors(): void {
    this.errorQueue = [];
    if (this.session) {
      this.session.errors = [];
      this.session.analyses.clear();
      this.session.suggestions.clear();
    }
  }

  clearLogs(): void {
    this.consoleLogs = [];
  }
}

// Export singleton instance
export const AIDebugService = new AIDebugServiceImpl();

// Export for global access in dev mode
if (import.meta.env.DEV && typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).snAIDebug = AIDebugService;
}
