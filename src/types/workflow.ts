/**
 * StickerNest v2 - Workflow & Automation Types
 *
 * Types for the visual node-based automation editor (n8n/Zapier-style).
 * Extends the existing Pipeline system with automation-specific concepts.
 */

// ============================================================================
// Node Categories
// ============================================================================

/** Categories of automation nodes */
export type WorkflowNodeCategory =
  | 'trigger'      // Entry points (webhooks, schedules, events)
  | 'action'       // Perform actions (API calls, widget updates)
  | 'condition'    // Branching logic (if/else, switch)
  | 'transform'    // Data transformation (map, filter, reduce)
  | 'loop'         // Iteration (forEach, while)
  | 'utility'      // Helpers (delay, log, variable)
  | 'integration'  // External services (Notion, Sheets, etc.)
  | 'widget'       // Widget I/O nodes
  | 'ai'           // AI-powered nodes (generate, classify, extract)
  | 'custom';      // User-defined nodes

/** Built-in trigger types */
export type TriggerType =
  | 'manual'           // Manual execution
  | 'schedule'         // Cron/interval
  | 'webhook'          // HTTP webhook
  | 'event'            // EventBus event
  | 'widget-output'    // Widget emits data
  | 'canvas-event'     // Canvas lifecycle events
  | 'realtime'         // Supabase realtime
  | 'hotkey';          // Keyboard shortcut

/** Built-in action types */
export type ActionType =
  | 'widget-input'     // Send data to widget
  | 'api-call'         // HTTP request
  | 'set-variable'     // Store in workflow variable
  | 'emit-event'       // Emit to EventBus
  | 'update-entity'    // Update canvas entity
  | 'notification'     // Show notification
  | 'navigate'         // Navigate to URL/canvas
  | 'script';          // Run custom script

/** Built-in condition types */
export type ConditionType =
  | 'if'               // Simple if/else
  | 'switch'           // Multi-branch switch
  | 'filter'           // Filter array items
  | 'exists'           // Check if value exists
  | 'compare';         // Compare two values

// ============================================================================
// Workflow Node Definition
// ============================================================================

/** Visual position on the workflow grid */
export interface WorkflowPosition {
  x: number;
  y: number;
}

/** Port definition for workflow nodes */
export interface WorkflowPort {
  id: string;
  name: string;
  direction: 'input' | 'output';
  type: WorkflowDataType;
  description?: string;
  required?: boolean;
  multiple?: boolean;  // Can connect multiple inputs
}

/** Data types for workflow ports */
export type WorkflowDataType =
  | 'any'
  | 'string'
  | 'number'
  | 'boolean'
  | 'object'
  | 'array'
  | 'trigger'     // Special: trigger signal
  | 'widget-ref'  // Widget instance reference
  | 'entity-ref'; // Entity reference

/** Configuration for a workflow node */
export interface WorkflowNodeConfig {
  [key: string]: unknown;
}

/** Base workflow node */
export interface WorkflowNode {
  id: string;
  type: string;                    // e.g., 'trigger.webhook', 'action.api-call'
  category: WorkflowNodeCategory;
  label: string;
  description?: string;
  position: WorkflowPosition;
  inputs: WorkflowPort[];
  outputs: WorkflowPort[];
  config: WorkflowNodeConfig;
  /** Visual customization */
  color?: string;
  icon?: string;
  /** Execution state (runtime) */
  state?: WorkflowNodeState;
  /** Whether node is disabled */
  disabled?: boolean;
  /** Notes/comments */
  notes?: string;
}

/** Runtime state of a node */
export interface WorkflowNodeState {
  status: 'idle' | 'running' | 'success' | 'error' | 'waiting';
  lastRun?: number;
  lastOutput?: unknown;
  error?: string;
  executionTime?: number;
}

// ============================================================================
// Connections
// ============================================================================

/** Connection between two nodes */
export interface WorkflowConnection {
  id: string;
  fromNodeId: string;
  fromPortId: string;
  toNodeId: string;
  toPortId: string;
  /** Whether connection is active */
  enabled?: boolean;
  /** Visual path style */
  style?: 'bezier' | 'step' | 'straight';
}

// ============================================================================
// Workflow Definition
// ============================================================================

/** Complete workflow definition */
export interface Workflow {
  id: string;
  name: string;
  description?: string;
  canvasId?: string;         // Optional canvas association
  nodes: WorkflowNode[];
  connections: WorkflowConnection[];
  /** Global workflow variables */
  variables: WorkflowVariable[];
  /** Workflow settings */
  settings: WorkflowSettings;
  /** Metadata */
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
  /** Version for migrations */
  version: number;
  /** Whether workflow is active */
  enabled: boolean;
  /** Tags for organization */
  tags?: string[];
}

/** Workflow variable */
export interface WorkflowVariable {
  id: string;
  name: string;
  type: WorkflowDataType;
  defaultValue?: unknown;
  description?: string;
}

/** Workflow settings */
export interface WorkflowSettings {
  /** Error handling strategy */
  onError: 'stop' | 'continue' | 'retry';
  /** Max retries on error */
  maxRetries: number;
  /** Retry delay in ms */
  retryDelay: number;
  /** Execution timeout in ms */
  timeout: number;
  /** Enable execution logging */
  logging: boolean;
  /** Concurrent execution limit */
  concurrency: number;
}

// ============================================================================
// Execution
// ============================================================================

/** Workflow execution record */
export interface WorkflowExecution {
  id: string;
  workflowId: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  startedAt: string;
  completedAt?: string;
  triggeredBy: string;          // Node ID or 'manual'
  /** Per-node execution data */
  nodeResults: Map<string, WorkflowNodeResult>;
  /** Execution error if failed */
  error?: string;
  /** Input data that triggered the execution */
  triggerData?: unknown;
}

/** Result of a single node execution */
export interface WorkflowNodeResult {
  nodeId: string;
  status: 'pending' | 'running' | 'success' | 'error' | 'skipped';
  startedAt?: string;
  completedAt?: string;
  input?: unknown;
  output?: unknown;
  error?: string;
}

// ============================================================================
// Node Registry (for built-in and custom nodes)
// ============================================================================

/** Node definition for the registry */
export interface WorkflowNodeDefinition {
  type: string;
  category: WorkflowNodeCategory;
  label: string;
  description: string;
  icon: string;
  color: string;
  inputs: Omit<WorkflowPort, 'id'>[];
  outputs: Omit<WorkflowPort, 'id'>[];
  /** Default configuration */
  defaultConfig: WorkflowNodeConfig;
  /** Configuration schema for UI */
  configSchema?: WorkflowConfigSchema;
  /** Execution function */
  execute?: WorkflowNodeExecutor;
}

/** Schema for node configuration UI */
export interface WorkflowConfigSchema {
  fields: WorkflowConfigField[];
}

/** Configuration field definition */
export interface WorkflowConfigField {
  key: string;
  label: string;
  type: 'string' | 'number' | 'boolean' | 'select' | 'code' | 'json' | 'expression';
  required?: boolean;
  defaultValue?: unknown;
  placeholder?: string;
  options?: Array<{ label: string; value: unknown }>;
  description?: string;
}

/** Node executor function type */
export type WorkflowNodeExecutor = (
  inputs: Record<string, unknown>,
  config: WorkflowNodeConfig,
  context: WorkflowExecutionContext
) => Promise<Record<string, unknown>>;

/** Execution context passed to node executors */
export interface WorkflowExecutionContext {
  workflowId: string;
  executionId: string;
  variables: Map<string, unknown>;
  eventBus: unknown;  // EventBus type
  abortSignal: AbortSignal;
  log: (message: string, level?: 'info' | 'warn' | 'error') => void;
}

// ============================================================================
// Editor State
// ============================================================================

/** Workflow editor viewport state */
export interface WorkflowViewport {
  panX: number;
  panY: number;
  zoom: number;
}

/** Selection state in the editor */
export interface WorkflowSelection {
  nodeIds: Set<string>;
  connectionIds: Set<string>;
}

/** Drag state for creating connections */
export interface WorkflowConnectionDrag {
  fromNodeId: string;
  fromPortId: string;
  fromDirection: 'input' | 'output';
  mousePosition: WorkflowPosition;
}

// ============================================================================
// Default Values
// ============================================================================

export const DEFAULT_WORKFLOW_SETTINGS: WorkflowSettings = {
  onError: 'stop',
  maxRetries: 3,
  retryDelay: 1000,
  timeout: 30000,
  logging: true,
  concurrency: 1,
};

export const DEFAULT_WORKFLOW_VIEWPORT: WorkflowViewport = {
  panX: 0,
  panY: 0,
  zoom: 1,
};
