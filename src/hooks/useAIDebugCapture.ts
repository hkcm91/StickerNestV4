/**
 * StickerNest v2 - AI Debug Capture Hook
 * Provides hooks for capturing errors and actions for AI debugging
 */

import { useEffect, useCallback, useRef } from 'react';
import { AIDebugService } from '../services/dev/AIDebugService';
import { useAIDebugStore } from '../state/useAIDebugStore';
import { debug } from '../utils/debug';

// ============================================
// Types
// ============================================

interface UseAIDebugCaptureOptions {
  /** Whether to capture console errors */
  captureConsole?: boolean;
  /** Whether to capture unhandled promise rejections */
  capturePromises?: boolean;
  /** Whether to capture network errors */
  captureNetwork?: boolean;
  /** Whether to auto-open panel on critical errors */
  autoOpenOnCritical?: boolean;
  /** Error categories to auto-analyze */
  autoAnalyzeCategories?: string[];
}

interface AIDebugCapture {
  /** Capture an error manually */
  captureError: (error: Error, context?: Record<string, unknown>) => string;
  /** Record a user action */
  recordAction: (action: string) => void;
  /** Ask AI a question */
  askAI: (question: string) => Promise<string>;
  /** Analyze the last error */
  analyzeLastError: () => Promise<void>;
  /** Open the AI debug panel */
  openPanel: () => void;
  /** Close the AI debug panel */
  closePanel: () => void;
}

// ============================================
// Main Hook
// ============================================

export function useAIDebugCapture(options: UseAIDebugCaptureOptions = {}): AIDebugCapture {
  const {
    captureConsole = true,
    capturePromises = true,
    captureNetwork = true,
    autoOpenOnCritical = true,
  } = options;

  const { open, close, addError, setLoading, addMessage } = useAIDebugStore.getState();
  const initialized = useRef(false);

  // Initialize capture listeners
  useEffect(() => {
    if (!import.meta.env.DEV || initialized.current) return;
    initialized.current = true;

    debug.info('AI Debug Capture initialized');

    // Network error capture
    if (captureNetwork) {
      const originalFetch = window.fetch;
      window.fetch = async (...args) => {
        try {
          const response = await originalFetch(...args);
          if (!response.ok && response.status >= 400) {
            const url = typeof args[0] === 'string' ? args[0] : args[0] instanceof Request ? args[0].url : 'unknown';
            AIDebugService.recordAction(`Network error: ${response.status} ${response.statusText} - ${url}`);
          }
          return response;
        } catch (error) {
          const url = typeof args[0] === 'string' ? args[0] : 'unknown';
          AIDebugService.captureError(error as Error, {
            sourceFile: 'network',
            route: window.location.pathname,
          });
          AIDebugService.recordAction(`Network failure: ${url}`);
          throw error;
        }
      };

      return () => {
        window.fetch = originalFetch;
      };
    }
  }, [captureConsole, capturePromises, captureNetwork]);

  // Capture error manually
  const captureError = useCallback((error: Error, context?: Record<string, unknown>): string => {
    const errorId = AIDebugService.captureError(error, {
      route: window.location.pathname,
      ...context,
    });

    addError({
      id: errorId,
      error,
      context: context || {},
      timestamp: Date.now(),
      analyzed: false,
    });

    // Auto-open on critical errors
    if (autoOpenOnCritical && error.name === 'TypeError') {
      open();
    }

    return errorId;
  }, [addError, open, autoOpenOnCritical]);

  // Record action
  const recordAction = useCallback((action: string): void => {
    AIDebugService.recordAction(action);
  }, []);

  // Ask AI
  const askAI = useCallback(async (question: string): Promise<string> => {
    setLoading(true);
    try {
      const response = await AIDebugService.askQuestion(question);
      addMessage({ role: 'user', content: question });
      addMessage({ role: 'assistant', content: response });
      return response;
    } finally {
      setLoading(false);
    }
  }, [setLoading, addMessage]);

  // Analyze last error
  const analyzeLastError = useCallback(async (): Promise<void> => {
    const errors = AIDebugService.getRecentErrors(1);
    if (errors.length === 0) {
      debug.warn('No errors to analyze');
      return;
    }

    setLoading(true);
    try {
      const analysis = await AIDebugService.analyzeError(errors[0].id);
      addMessage({
        role: 'assistant',
        content: `Analysis: ${analysis.summary}\n\nRoot cause: ${analysis.rootCause}\n\nExplanation: ${analysis.explanation}`,
      });
    } finally {
      setLoading(false);
    }
  }, [setLoading, addMessage]);

  return {
    captureError,
    recordAction,
    askAI,
    analyzeLastError,
    openPanel: open,
    closePanel: close,
  };
}

// ============================================
// Action Recording Hook
// ============================================

/**
 * Hook to automatically record component interactions
 */
export function useActionRecorder(componentName: string) {
  const record = useCallback((action: string, details?: Record<string, unknown>) => {
    const detailStr = details ? ` - ${JSON.stringify(details)}` : '';
    AIDebugService.recordAction(`[${componentName}] ${action}${detailStr}`);
  }, [componentName]);

  const recordClick = useCallback((target: string) => {
    record(`Clicked ${target}`);
  }, [record]);

  const recordChange = useCallback((field: string, value: unknown) => {
    record(`Changed ${field}`, { value });
  }, [record]);

  const recordNavigation = useCallback((to: string) => {
    record(`Navigated to ${to}`);
  }, [record]);

  return { record, recordClick, recordChange, recordNavigation };
}

// ============================================
// Performance Monitoring Hook
// ============================================

/**
 * Hook to capture performance issues for AI analysis
 */
export function usePerformanceCapture(threshold = 100) {
  useEffect(() => {
    if (!import.meta.env.DEV) return;

    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.duration > threshold) {
          AIDebugService.recordAction(
            `Slow operation detected: ${entry.name} took ${entry.duration.toFixed(2)}ms`
          );
        }
      }
    });

    observer.observe({ entryTypes: ['measure', 'longtask'] });

    return () => observer.disconnect();
  }, [threshold]);
}

// ============================================
// Render Tracking Hook
// ============================================

/**
 * Hook to track excessive re-renders
 */
export function useRenderTracking(componentName: string, maxRenders = 10) {
  const renderCount = useRef(0);
  const lastResetTime = useRef(Date.now());

  useEffect(() => {
    renderCount.current += 1;

    // Reset counter every 5 seconds
    const now = Date.now();
    if (now - lastResetTime.current > 5000) {
      renderCount.current = 1;
      lastResetTime.current = now;
    }

    // Warn if too many renders
    if (renderCount.current > maxRenders) {
      AIDebugService.recordAction(
        `Excessive renders detected: ${componentName} rendered ${renderCount.current} times in 5s`
      );
      debug.warn(`[${componentName}] Excessive renders: ${renderCount.current}`);
    }
  });

  return renderCount.current;
}

export default useAIDebugCapture;
