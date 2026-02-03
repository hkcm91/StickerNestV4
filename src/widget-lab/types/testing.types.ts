/**
 * StickerNest Widget Lab - Testing Types
 *
 * Type definitions for widget testing infrastructure including:
 * - Lifecycle testing
 * - Event simulation
 * - Data binding tests
 * - Hierarchy testing
 * - Protocol compliance
 * - Theme auditing
 */

import type { WidgetInstance } from '../../types/domain';
import type { WidgetManifest } from '../../types/manifest';

// =============================================================================
// LIFECYCLE TESTING
// =============================================================================

export type LifecycleHookName = 'onMount' | 'onDestroy' | 'onDataChange' | 'onStateChange' | 'onResize';

export interface LifecycleHookResult {
  hook: LifecycleHookName;
  status: 'pass' | 'fail' | 'skip' | 'timeout';
  duration: number;
  error?: string;
  timestamp: number;
}

export interface LifecycleTestResult {
  widgetId: string;
  widgetDefId: string;
  hooks: LifecycleHookResult[];
  sequence: LifecycleHookName[];
  sequenceValid: boolean;
  totalDuration: number;
  status: 'pass' | 'fail' | 'partial';
  errors: string[];
}

export interface LifecycleTestOptions {
  timeout?: number;
  testHooks?: LifecycleHookName[];
  validateSequence?: boolean;
  mockData?: Record<string, unknown>;
}

// =============================================================================
// EVENT SIMULATION
// =============================================================================

export type SimulatedEventType =
  | 'click'
  | 'dblclick'
  | 'hover'
  | 'mouseenter'
  | 'mouseleave'
  | 'keydown'
  | 'keyup'
  | 'focus'
  | 'blur'
  | 'change'
  | 'input'
  | 'submit'
  | 'custom';

export interface SimulatedEvent {
  type: SimulatedEventType;
  target?: string; // CSS selector or element ID
  payload?: Record<string, unknown>;
  options?: {
    bubbles?: boolean;
    cancelable?: boolean;
    key?: string;
    code?: string;
    modifiers?: {
      ctrl?: boolean;
      shift?: boolean;
      alt?: boolean;
      meta?: boolean;
    };
  };
}

export interface EventSimulationResult {
  event: SimulatedEvent;
  status: 'dispatched' | 'handled' | 'blocked' | 'error';
  handlersCalled: string[];
  stateChanges: Array<{
    path: string;
    before: unknown;
    after: unknown;
  }>;
  eventsEmitted: Array<{
    name: string;
    payload: unknown;
  }>;
  duration: number;
  error?: string;
}

export interface StressTestConfig {
  eventType: SimulatedEventType;
  eventsPerSecond: number;
  totalEvents: number;
  target?: string;
  payload?: Record<string, unknown>;
}

export interface StressTestResult {
  config: StressTestConfig;
  eventsDispatched: number;
  eventsHandled: number;
  eventsDropped: number;
  averageLatency: number;
  maxLatency: number;
  errors: string[];
  raceConditionsDetected: number;
}

// =============================================================================
// DATA BINDING TESTING
// =============================================================================

export type DataBindingScenario =
  | 'empty'
  | 'single'
  | 'large'
  | 'missing-fields'
  | 'type-mismatch'
  | 'unicode'
  | 'null-values'
  | 'nested-deep'
  | 'circular-ref'
  | 'live-update';

export interface DataBindingTestCase {
  scenario: DataBindingScenario;
  name: string;
  description: string;
  data: unknown;
  expectedBehavior: string;
}

export interface DataBindingTestResult {
  scenario: DataBindingScenario;
  status: 'pass' | 'fail' | 'warning';
  renderTime?: number;
  memoryDelta?: number;
  errors: string[];
  warnings: string[];
  details: {
    fieldsRendered: number;
    fieldsMissing: string[];
    typeCoercions: Array<{
      field: string;
      expected: string;
      received: string;
    }>;
  };
}

export interface MockDataConfig {
  schema?: string;
  recordCount?: number;
  includeNulls?: boolean;
  includeUnicode?: boolean;
  maxNestingDepth?: number;
}

// =============================================================================
// HIERARCHY TESTING
// =============================================================================

export type HierarchyTestType =
  | 'transform-inheritance'
  | 'event-bubbling'
  | 'lifecycle-coordination'
  | 'visibility-cascade'
  | 'z-index-order'
  | 'reparent'
  | 'destroy-cleanup';

export interface HierarchyTestCase {
  type: HierarchyTestType;
  name: string;
  description: string;
  action: () => Promise<void>;
  verify: () => Promise<boolean>;
}

export interface HierarchyTestResult {
  type: HierarchyTestType;
  status: 'pass' | 'fail';
  parentId: string;
  childIds: string[];
  details: Record<string, unknown>;
  error?: string;
}

export interface TransformTestResult extends HierarchyTestResult {
  type: 'transform-inheritance';
  details: {
    parentTransform: { x: number; y: number; rotation: number; scale: number };
    expectedChildTransforms: Array<{ id: string; x: number; y: number; rotation: number; scale: number }>;
    actualChildTransforms: Array<{ id: string; x: number; y: number; rotation: number; scale: number }>;
    deviations: Array<{ id: string; field: string; expected: number; actual: number }>;
  };
}

// =============================================================================
// PROTOCOL COMPLIANCE
// =============================================================================

export type ComplianceCheckCategory =
  | 'manifest'
  | 'data-binding'
  | 'pipeline-io'
  | 'lifecycle'
  | 'state-persistence'
  | 'theme-tokens'
  | 'file-structure'
  | 'naming-conventions'
  | 'events';

export type ComplianceSeverity = 'error' | 'warning' | 'info';

export interface ComplianceCheck {
  id: string;
  category: ComplianceCheckCategory;
  name: string;
  description: string;
  severity: ComplianceSeverity;
  check: (widget: WidgetInstance, manifest: WidgetManifest | null, code?: string) => ComplianceCheckResult;
}

export interface ComplianceCheckResult {
  checkId: string;
  passed: boolean;
  severity: ComplianceSeverity;
  message: string;
  details?: string;
  suggestion?: string;
  location?: {
    file?: string;
    line?: number;
    column?: number;
  };
}

export interface ProtocolComplianceResult {
  widgetId: string;
  widgetDefId: string;
  timestamp: number;
  overallStatus: 'compliant' | 'non-compliant' | 'warnings-only';
  checksRun: number;
  checksPassed: number;
  checksFailed: number;
  checksWarning: number;
  results: ComplianceCheckResult[];
  byCategory: Record<ComplianceCheckCategory, {
    passed: number;
    failed: number;
    warnings: number;
  }>;
}

// =============================================================================
// THEME AUDITING
// =============================================================================

export type ThemeTokenType = 'color' | 'spacing' | 'typography' | 'border' | 'shadow' | 'animation';

export interface HardcodedValue {
  type: ThemeTokenType;
  value: string;
  location: {
    line: number;
    column: number;
    context: string;
  };
  suggestedToken?: string;
}

export interface ThemeAuditResult {
  widgetId: string;
  timestamp: number;
  status: 'pass' | 'fail' | 'warning';
  hardcodedValues: HardcodedValue[];
  tokenUsage: {
    total: number;
    byType: Record<ThemeTokenType, number>;
  };
  suggestions: Array<{
    original: string;
    suggested: string;
    type: ThemeTokenType;
  }>;
}

// =============================================================================
// TEST REPORTS
// =============================================================================

export interface WidgetTestReport {
  widgetId: string;
  widgetDefId: string;
  widgetName: string;
  version?: string;
  timestamp: number;
  duration: number;

  lifecycle?: LifecycleTestResult;
  dataBinding?: DataBindingTestResult[];
  compliance?: ProtocolComplianceResult;
  themeAudit?: ThemeAuditResult;
  hierarchy?: HierarchyTestResult[];

  summary: {
    totalTests: number;
    passed: number;
    failed: number;
    warnings: number;
    skipped: number;
  };

  overallStatus: 'pass' | 'fail' | 'warning';
  readyForPublish: boolean;
  blockers: string[];
  recommendations: string[];
}

export interface PipelineTestReport {
  pipelineId: string;
  pipelineName: string;
  timestamp: number;
  duration: number;

  widgets: WidgetTestReport[];
  connections: Array<{
    from: string;
    fromPort: string;
    to: string;
    toPort: string;
    status: 'pass' | 'fail';
    latency?: number;
    error?: string;
  }>;

  eventFlow: Array<{
    event: string;
    from: string;
    to: string;
    received: boolean;
    latency: number;
  }>;

  stressTest?: StressTestResult;

  summary: {
    widgetsPassed: number;
    widgetsFailed: number;
    connectionsPassed: number;
    connectionsFailed: number;
  };

  overallStatus: 'pass' | 'fail';
}

// =============================================================================
// PUBLISHING READINESS
// =============================================================================

export interface PublishReadinessCheck {
  id: string;
  name: string;
  description: string;
  required: boolean;
  check: (widget: WidgetInstance, manifest: WidgetManifest | null, testReport?: WidgetTestReport) => PublishReadinessResult;
}

export interface PublishReadinessResult {
  checkId: string;
  passed: boolean;
  required: boolean;
  message: string;
  details?: string;
}

export interface PublishReadinessReport {
  widgetId: string;
  timestamp: number;
  ready: boolean;
  requiredChecksPassed: number;
  requiredChecksFailed: number;
  optionalChecksPassed: number;
  optionalChecksFailed: number;
  results: PublishReadinessResult[];
  blockers: string[];
  suggestions: string[];
}

// =============================================================================
// VERSIONING
// =============================================================================

export type VersionBumpType = 'major' | 'minor' | 'patch';

export interface VersionAnalysis {
  currentVersion: string;
  suggestedVersion: string;
  suggestedBump: VersionBumpType;
  reasoning: string;
  breakingChanges: string[];
  newFeatures: string[];
  bugFixes: string[];
  changesSinceLastVersion: number;
}

// =============================================================================
// ACCESSIBILITY
// =============================================================================

export type AccessibilityLevel = 'A' | 'AA' | 'AAA';

export interface AccessibilityIssue {
  id: string;
  type: 'error' | 'warning' | 'info';
  wcagCriteria: string;
  level: AccessibilityLevel;
  message: string;
  element?: string;
  suggestion?: string;
}

export interface AccessibilityTestResult {
  widgetId: string;
  timestamp: number;
  level: AccessibilityLevel;
  status: 'pass' | 'fail' | 'warning';
  issues: AccessibilityIssue[];
  passedCriteria: string[];
  failedCriteria: string[];
  score: number; // 0-100
}
