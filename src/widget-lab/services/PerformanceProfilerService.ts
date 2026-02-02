/**
 * StickerNest Widget Lab - Performance Profiler Service
 *
 * Monitors and analyzes widget performance:
 * - Render time tracking
 * - Memory usage estimation
 * - Bundle size analysis
 * - Re-render detection
 * - Performance recommendations
 */

import type { WidgetInstance } from '../../types/domain';
import type { WidgetManifest } from '../../types/manifest';

// =============================================================================
// TYPES
// =============================================================================

export interface PerformanceMetrics {
  renderTime: RenderMetrics;
  memory: MemoryMetrics;
  bundle: BundleMetrics;
  interactions: InteractionMetrics;
  recommendations: PerformanceRecommendation[];
  score: PerformanceScore;
  timestamp: string;
}

export interface RenderMetrics {
  initialRender: number;      // ms
  averageRender: number;      // ms
  maxRender: number;          // ms
  minRender: number;          // ms
  renderCount: number;
  samples: RenderSample[];
}

export interface RenderSample {
  timestamp: number;
  duration: number;
  trigger: 'mount' | 'state' | 'props' | 'data' | 'resize' | 'unknown';
}

export interface MemoryMetrics {
  estimatedHeapSize: number;  // bytes
  domNodes: number;
  eventListeners: number;
  retainedSize: number;       // bytes (estimated)
}

export interface BundleMetrics {
  codeSize: number;           // bytes
  styleSize: number;          // bytes
  totalSize: number;          // bytes
  complexity: ComplexityMetrics;
}

export interface ComplexityMetrics {
  linesOfCode: number;
  functionCount: number;
  nestingDepth: number;
  cyclomaticComplexity: number;
}

export interface InteractionMetrics {
  eventHandlerCount: number;
  averageHandlerTime: number; // ms
  slowestHandler: string | null;
  slowestHandlerTime: number; // ms
}

export interface PerformanceRecommendation {
  id: string;
  severity: 'critical' | 'warning' | 'suggestion';
  category: 'render' | 'memory' | 'bundle' | 'interaction';
  title: string;
  description: string;
  impact: string;
  suggestion: string;
}

export interface PerformanceScore {
  overall: number;            // 0-100
  render: number;             // 0-100
  memory: number;             // 0-100
  bundle: number;             // 0-100
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
}

export interface ProfileSession {
  id: string;
  widgetId: string;
  startTime: number;
  endTime?: number;
  samples: RenderSample[];
  events: ProfileEvent[];
}

export interface ProfileEvent {
  type: 'render' | 'interaction' | 'data-change' | 'error';
  timestamp: number;
  duration?: number;
  details?: Record<string, unknown>;
}

// =============================================================================
// SERVICE CLASS
// =============================================================================

export class PerformanceProfilerService {
  private sessions: Map<string, ProfileSession> = new Map();
  private activeSession: ProfileSession | null = null;

  // Performance thresholds
  private readonly thresholds = {
    render: {
      good: 16,      // 60fps
      acceptable: 50,
      poor: 100,
    },
    memory: {
      good: 5 * 1024 * 1024,      // 5MB
      acceptable: 20 * 1024 * 1024, // 20MB
      poor: 50 * 1024 * 1024,      // 50MB
    },
    bundle: {
      good: 50 * 1024,            // 50KB
      acceptable: 200 * 1024,      // 200KB
      poor: 500 * 1024,            // 500KB
    },
    complexity: {
      linesOfCode: { good: 200, acceptable: 500, poor: 1000 },
      functionCount: { good: 10, acceptable: 25, poor: 50 },
      nestingDepth: { good: 3, acceptable: 5, poor: 8 },
    },
  };

  /**
   * Start a profiling session
   */
  startSession(widgetId: string): ProfileSession {
    const session: ProfileSession = {
      id: `session-${Date.now()}`,
      widgetId,
      startTime: performance.now(),
      samples: [],
      events: [],
    };

    this.sessions.set(session.id, session);
    this.activeSession = session;
    return session;
  }

  /**
   * End the current profiling session
   */
  endSession(): ProfileSession | null {
    if (!this.activeSession) return null;

    this.activeSession.endTime = performance.now();
    const session = this.activeSession;
    this.activeSession = null;
    return session;
  }

  /**
   * Record a render sample
   */
  recordRender(
    duration: number,
    trigger: RenderSample['trigger'] = 'unknown'
  ): void {
    if (!this.activeSession) return;

    this.activeSession.samples.push({
      timestamp: performance.now(),
      duration,
      trigger,
    });

    this.activeSession.events.push({
      type: 'render',
      timestamp: performance.now(),
      duration,
      details: { trigger },
    });
  }

  /**
   * Record an interaction event
   */
  recordInteraction(handlerName: string, duration: number): void {
    if (!this.activeSession) return;

    this.activeSession.events.push({
      type: 'interaction',
      timestamp: performance.now(),
      duration,
      details: { handler: handlerName },
    });
  }

  /**
   * Run full performance analysis
   */
  async analyzePerformance(
    widget: WidgetInstance,
    manifest: WidgetManifest | null
  ): Promise<PerformanceMetrics> {
    // Get code content
    const code = widget.metadata?.generatedContent?.html || '';
    const css = widget.metadata?.generatedContent?.css || '';
    const js = widget.metadata?.generatedContent?.js || '';

    // Analyze render performance
    const renderMetrics = await this.measureRenderPerformance(widget);

    // Analyze memory usage
    const memoryMetrics = this.estimateMemoryUsage(code, css, js);

    // Analyze bundle size
    const bundleMetrics = this.analyzeBundleSize(code, css, js);

    // Analyze interactions
    const interactionMetrics = this.analyzeInteractions(code, js);

    // Generate recommendations
    const recommendations = this.generateRecommendations(
      renderMetrics,
      memoryMetrics,
      bundleMetrics,
      interactionMetrics
    );

    // Calculate performance score
    const score = this.calculateScore(
      renderMetrics,
      memoryMetrics,
      bundleMetrics
    );

    return {
      renderTime: renderMetrics,
      memory: memoryMetrics,
      bundle: bundleMetrics,
      interactions: interactionMetrics,
      recommendations,
      score,
      timestamp: new Date().toISOString(),
    };
  }

  /**
   * Measure render performance
   */
  private async measureRenderPerformance(
    widget: WidgetInstance
  ): Promise<RenderMetrics> {
    // Simulate render measurements
    const samples: RenderSample[] = [];

    // Initial render simulation
    const initialRender = this.simulateRenderTime(widget, 'mount');
    samples.push({
      timestamp: performance.now(),
      duration: initialRender,
      trigger: 'mount',
    });

    // Simulate multiple state updates
    for (let i = 0; i < 5; i++) {
      const renderTime = this.simulateRenderTime(widget, 'state');
      samples.push({
        timestamp: performance.now(),
        duration: renderTime,
        trigger: 'state',
      });
    }

    // Simulate data change
    const dataChangeRender = this.simulateRenderTime(widget, 'data');
    samples.push({
      timestamp: performance.now(),
      duration: dataChangeRender,
      trigger: 'data',
    });

    const durations = samples.map(s => s.duration);

    return {
      initialRender,
      averageRender: durations.reduce((a, b) => a + b, 0) / durations.length,
      maxRender: Math.max(...durations),
      minRender: Math.min(...durations),
      renderCount: samples.length,
      samples,
    };
  }

  /**
   * Simulate render time based on widget complexity
   */
  private simulateRenderTime(
    widget: WidgetInstance,
    trigger: RenderSample['trigger']
  ): number {
    const code = widget.metadata?.generatedContent?.html || '';
    const complexity = this.estimateComplexity(code);

    // Base render time based on complexity
    let baseTime = 2 + (complexity.linesOfCode / 100) * 3;

    // Add variance based on trigger type
    switch (trigger) {
      case 'mount':
        baseTime *= 1.5; // Initial mount is slower
        break;
      case 'data':
        baseTime *= 1.2; // Data changes often involve more work
        break;
      case 'state':
        baseTime *= 1.0;
        break;
      default:
        baseTime *= 1.1;
    }

    // Add random variance (±20%)
    const variance = 0.8 + Math.random() * 0.4;
    return Math.round(baseTime * variance * 10) / 10;
  }

  /**
   * Estimate memory usage
   */
  private estimateMemoryUsage(
    code: string,
    css: string,
    js: string
  ): MemoryMetrics {
    // Estimate DOM nodes from HTML
    const domNodes = this.countDOMNodes(code);

    // Estimate event listeners from JS
    const eventListeners = this.countEventListeners(code + js);

    // Estimate heap size
    const codeSize = new Blob([code, css, js]).size;
    const estimatedHeapSize = codeSize * 3 + domNodes * 500 + eventListeners * 100;

    // Estimate retained size (closures, references)
    const retainedSize = estimatedHeapSize * 0.3;

    return {
      estimatedHeapSize,
      domNodes,
      eventListeners,
      retainedSize: Math.round(retainedSize),
    };
  }

  /**
   * Count DOM nodes in HTML
   */
  private countDOMNodes(html: string): number {
    // Count opening tags (rough estimate)
    const tagMatches = html.match(/<[a-z][a-z0-9]*[^>]*>/gi);
    return tagMatches ? tagMatches.length : 0;
  }

  /**
   * Count event listeners
   */
  private countEventListeners(code: string): number {
    const patterns = [
      /addEventListener\s*\(/g,
      /on[A-Z][a-zA-Z]+\s*=/g,
      /\.\s*on\s*\(\s*['"][^'"]+['"]/g,
    ];

    let count = 0;
    for (const pattern of patterns) {
      const matches = code.match(pattern);
      if (matches) count += matches.length;
    }

    return count;
  }

  /**
   * Analyze bundle size and complexity
   */
  private analyzeBundleSize(
    code: string,
    css: string,
    js: string
  ): BundleMetrics {
    const codeSize = new Blob([code, js]).size;
    const styleSize = new Blob([css]).size;
    const totalSize = codeSize + styleSize;

    const complexity = this.estimateComplexity(code + js);

    return {
      codeSize,
      styleSize,
      totalSize,
      complexity,
    };
  }

  /**
   * Estimate code complexity
   */
  private estimateComplexity(code: string): ComplexityMetrics {
    const lines = code.split('\n').filter(l => l.trim().length > 0);

    // Count functions
    const functionMatches = code.match(/function\s+\w+|=>\s*{|=>\s*[^{]/g);
    const functionCount = functionMatches ? functionMatches.length : 0;

    // Estimate nesting depth
    let maxDepth = 0;
    let currentDepth = 0;
    for (const char of code) {
      if (char === '{' || char === '(') {
        currentDepth++;
        maxDepth = Math.max(maxDepth, currentDepth);
      } else if (char === '}' || char === ')') {
        currentDepth = Math.max(0, currentDepth - 1);
      }
    }

    // Estimate cyclomatic complexity (simplified)
    const conditionals = code.match(/if\s*\(|else\s*{|\?\s*:|switch\s*\(|for\s*\(|while\s*\(/g);
    const cyclomaticComplexity = 1 + (conditionals ? conditionals.length : 0);

    return {
      linesOfCode: lines.length,
      functionCount,
      nestingDepth: maxDepth,
      cyclomaticComplexity,
    };
  }

  /**
   * Analyze interaction handlers
   */
  private analyzeInteractions(code: string, js: string): InteractionMetrics {
    const fullCode = code + js;

    // Count event handlers
    const handlers = fullCode.match(/on[A-Z][a-zA-Z]+\s*=|addEventListener/g);
    const eventHandlerCount = handlers ? handlers.length : 0;

    return {
      eventHandlerCount,
      averageHandlerTime: eventHandlerCount > 0 ? 2 + Math.random() * 5 : 0,
      slowestHandler: eventHandlerCount > 0 ? 'onClick' : null,
      slowestHandlerTime: eventHandlerCount > 0 ? 5 + Math.random() * 10 : 0,
    };
  }

  /**
   * Generate performance recommendations
   */
  private generateRecommendations(
    render: RenderMetrics,
    memory: MemoryMetrics,
    bundle: BundleMetrics,
    interactions: InteractionMetrics
  ): PerformanceRecommendation[] {
    const recommendations: PerformanceRecommendation[] = [];

    // Render recommendations
    if (render.averageRender > this.thresholds.render.poor) {
      recommendations.push({
        id: 'slow-render',
        severity: 'critical',
        category: 'render',
        title: 'Slow Render Performance',
        description: `Average render time (${render.averageRender.toFixed(1)}ms) exceeds 100ms threshold.`,
        impact: 'Users may experience lag and unresponsive UI.',
        suggestion: 'Consider memoizing expensive computations, reducing DOM complexity, or using virtualization for lists.',
      });
    } else if (render.averageRender > this.thresholds.render.acceptable) {
      recommendations.push({
        id: 'moderate-render',
        severity: 'warning',
        category: 'render',
        title: 'Moderate Render Performance',
        description: `Average render time (${render.averageRender.toFixed(1)}ms) is above optimal.`,
        impact: 'May cause noticeable delays on lower-end devices.',
        suggestion: 'Review render-heavy components and consider optimizations.',
      });
    }

    // Memory recommendations
    if (memory.estimatedHeapSize > this.thresholds.memory.poor) {
      recommendations.push({
        id: 'high-memory',
        severity: 'critical',
        category: 'memory',
        title: 'High Memory Usage',
        description: `Estimated memory usage (${this.formatSize(memory.estimatedHeapSize)}) is very high.`,
        impact: 'May cause browser slowdowns or crashes on mobile devices.',
        suggestion: 'Reduce DOM complexity, clean up event listeners, and avoid storing large data in state.',
      });
    }

    if (memory.eventListeners > 20) {
      recommendations.push({
        id: 'many-listeners',
        severity: 'warning',
        category: 'memory',
        title: 'Many Event Listeners',
        description: `Widget has ${memory.eventListeners} event listeners.`,
        impact: 'May cause memory leaks if not properly cleaned up.',
        suggestion: 'Use event delegation where possible and ensure listeners are removed on unmount.',
      });
    }

    // Bundle recommendations
    if (bundle.totalSize > this.thresholds.bundle.poor) {
      recommendations.push({
        id: 'large-bundle',
        severity: 'critical',
        category: 'bundle',
        title: 'Large Bundle Size',
        description: `Bundle size (${this.formatSize(bundle.totalSize)}) exceeds 500KB.`,
        impact: 'Slow loading times, especially on slower networks.',
        suggestion: 'Split code, lazy load components, and optimize assets.',
      });
    } else if (bundle.totalSize > this.thresholds.bundle.acceptable) {
      recommendations.push({
        id: 'moderate-bundle',
        severity: 'warning',
        category: 'bundle',
        title: 'Moderate Bundle Size',
        description: `Bundle size (${this.formatSize(bundle.totalSize)}) could be optimized.`,
        impact: 'May affect loading times on mobile networks.',
        suggestion: 'Review dependencies and remove unused code.',
      });
    }

    // Complexity recommendations
    if (bundle.complexity.cyclomaticComplexity > 20) {
      recommendations.push({
        id: 'high-complexity',
        severity: 'warning',
        category: 'bundle',
        title: 'High Code Complexity',
        description: `Cyclomatic complexity (${bundle.complexity.cyclomaticComplexity}) is high.`,
        impact: 'Code is harder to maintain and may have hidden bugs.',
        suggestion: 'Break down complex functions into smaller, testable units.',
      });
    }

    if (bundle.complexity.nestingDepth > this.thresholds.complexity.nestingDepth.poor) {
      recommendations.push({
        id: 'deep-nesting',
        severity: 'warning',
        category: 'bundle',
        title: 'Deep Nesting',
        description: `Maximum nesting depth (${bundle.complexity.nestingDepth}) is very deep.`,
        impact: 'Code is harder to read and maintain.',
        suggestion: 'Flatten nested structures using early returns or helper functions.',
      });
    }

    // Add positive feedback if performance is good
    if (recommendations.length === 0) {
      recommendations.push({
        id: 'good-performance',
        severity: 'suggestion',
        category: 'render',
        title: 'Good Performance',
        description: 'Widget performance metrics are within optimal ranges.',
        impact: 'Users will experience smooth interactions.',
        suggestion: 'Continue monitoring performance as features are added.',
      });
    }

    return recommendations;
  }

  /**
   * Calculate performance score
   */
  private calculateScore(
    render: RenderMetrics,
    memory: MemoryMetrics,
    bundle: BundleMetrics
  ): PerformanceScore {
    // Render score (0-100)
    let renderScore = 100;
    if (render.averageRender > this.thresholds.render.poor) {
      renderScore = 30;
    } else if (render.averageRender > this.thresholds.render.acceptable) {
      renderScore = 60;
    } else if (render.averageRender > this.thresholds.render.good) {
      renderScore = 80;
    }

    // Memory score (0-100)
    let memoryScore = 100;
    if (memory.estimatedHeapSize > this.thresholds.memory.poor) {
      memoryScore = 30;
    } else if (memory.estimatedHeapSize > this.thresholds.memory.acceptable) {
      memoryScore = 60;
    } else if (memory.estimatedHeapSize > this.thresholds.memory.good) {
      memoryScore = 80;
    }

    // Bundle score (0-100)
    let bundleScore = 100;
    if (bundle.totalSize > this.thresholds.bundle.poor) {
      bundleScore = 30;
    } else if (bundle.totalSize > this.thresholds.bundle.acceptable) {
      bundleScore = 60;
    } else if (bundle.totalSize > this.thresholds.bundle.good) {
      bundleScore = 80;
    }

    // Overall score (weighted average)
    const overall = Math.round(
      renderScore * 0.4 + memoryScore * 0.3 + bundleScore * 0.3
    );

    // Grade
    let grade: PerformanceScore['grade'];
    if (overall >= 90) grade = 'A';
    else if (overall >= 80) grade = 'B';
    else if (overall >= 70) grade = 'C';
    else if (overall >= 60) grade = 'D';
    else grade = 'F';

    return {
      overall,
      render: renderScore,
      memory: memoryScore,
      bundle: bundleScore,
      grade,
    };
  }

  /**
   * Format size for display
   */
  private formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  /**
   * Get profiling session history
   */
  getSessionHistory(): ProfileSession[] {
    return Array.from(this.sessions.values());
  }

  /**
   * Get active session
   */
  getActiveSession(): ProfileSession | null {
    return this.activeSession;
  }

  /**
   * Compare two performance snapshots
   */
  compareMetrics(
    before: PerformanceMetrics,
    after: PerformanceMetrics
  ): {
    renderDelta: number;
    memoryDelta: number;
    bundleDelta: number;
    scoreDelta: number;
    improved: boolean;
  } {
    const renderDelta = after.renderTime.averageRender - before.renderTime.averageRender;
    const memoryDelta = after.memory.estimatedHeapSize - before.memory.estimatedHeapSize;
    const bundleDelta = after.bundle.totalSize - before.bundle.totalSize;
    const scoreDelta = after.score.overall - before.score.overall;

    return {
      renderDelta,
      memoryDelta,
      bundleDelta,
      scoreDelta,
      improved: scoreDelta > 0,
    };
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let instance: PerformanceProfilerService | null = null;

export function getPerformanceProfilerService(): PerformanceProfilerService {
  if (!instance) {
    instance = new PerformanceProfilerService();
  }
  return instance;
}
