/**
 * StickerNest v2 - AI Context Types
 *
 * Extended context types for the AI assistant to understand canvas state,
 * pipeline structure, widget details, and provide intelligent suggestions.
 *
 * These types are used to serialize the current state of the canvas and
 * pipeline for AI analysis, explanation, and improvement suggestions.
 *
 * @version 1.0.0
 */

import type { WidgetManifest } from '../../types/manifest';
import type { Pipeline, PipelineNode, PipelineConnection } from '../../types/domain';

// =============================================================================
// MAIN CONTEXT TYPES
// =============================================================================

/**
 * Extended context provided to AI for understanding the canvas state.
 * This is the primary interface used to serialize the complete state
 * of a canvas/pipeline for AI analysis.
 */
export interface AICanvasContext {
  /** Pipeline structure and metadata */
  pipeline: {
    id: string;
    name: string;
    description?: string;
    nodes: AINodeContext[];
    connections: AIConnectionContext[];
    /** Whether pipeline is enabled and routing events */
    enabled: boolean;
    /** Pipeline version for migrations */
    version?: number;
  };

  /** Analysis results from automated pipeline inspection */
  analysis: {
    strengths: PipelineStrength[];
    issues: PipelineIssue[];
    suggestions: SuggestionBlueprint[];
    /** Overall health score (0-100) */
    healthScore?: number;
    /** Timestamp of analysis */
    analyzedAt: number;
  };

  /** Detailed widget information */
  widgets: AIWidgetContext[];

  /** Canvas viewport and selection state */
  canvas: {
    id: string;
    name?: string;
    viewport: { x: number; y: number; zoom: number };
    selectedNodeIds: string[];
    /** Canvas dimensions */
    size?: { width: number; height: number };
    /** Current interaction mode */
    mode?: 'view' | 'edit' | 'connect';
  };

  /** Session metadata */
  session?: {
    /** User goal/intent if provided */
    userGoal?: string;
    /** Previous conversation context */
    conversationHistory?: AIConversationTurn[];
    /** Time since pipeline was last modified */
    lastModifiedAt?: number;
  };
}

// =============================================================================
// NODE CONTEXT TYPES
// =============================================================================

/**
 * Context for a single node in the pipeline.
 * Contains all information the AI needs to understand the node's role
 * and its connections to other nodes.
 */
export interface AINodeContext {
  /** Unique node ID */
  id: string;
  /** Widget definition ID this node is backed by */
  widgetId: string;
  /** Human-readable widget name */
  widgetName: string;
  /** Widget description for additional context */
  description?: string;
  /** Position on the node graph canvas */
  position: { x: number; y: number };
  /** Node dimensions (if available) */
  size?: { width: number; height: number };

  /** Input port definitions */
  inputs: AIPortContext[];
  /** Output port definitions */
  outputs: AIPortContext[];

  /** Names of input ports that have active connections */
  connectedInputs: string[];
  /** Names of output ports that have active connections */
  connectedOutputs: string[];

  /** Whether this node has a valid manifest loaded */
  hasManifest: boolean;
  /** Node type: widget, transform, or system */
  nodeType: 'widget' | 'transform' | 'system';

  /** Widget kind (2d, 3d, audio, etc.) */
  widgetKind?: string;
  /** Widget category (display, create, data, etc.) */
  widgetCategory?: string;

  /** Processing status for live pipelines */
  status?: AINodeStatus;
}

/**
 * Status information for a pipeline node.
 * Used for live pipeline monitoring and debugging.
 */
export interface AINodeStatus {
  /** Current processing state */
  state: 'idle' | 'processing' | 'error' | 'disabled';
  /** Last error message if in error state */
  lastError?: string;
  /** Timestamp of last data processed */
  lastProcessedAt?: number;
  /** Number of times this node has processed data */
  processCount?: number;
}

// =============================================================================
// PORT CONTEXT TYPES
// =============================================================================

/**
 * Context for a widget port (input or output).
 * Contains type information and connection status.
 */
export interface AIPortContext {
  /** Port name (identifier) */
  name: string;
  /** Data type this port accepts/produces */
  type: string;
  /** Semantic port type for enhanced compatibility checking */
  portType?: string;
  /** Human-readable description */
  description?: string;
  /** Whether this input is required for the widget to function */
  required?: boolean;
  /** Whether this port is currently connected */
  connected: boolean;
  /** Default value (for inputs) */
  defaultValue?: unknown;
  /** IDs of nodes this port is connected to */
  connectedTo?: string[];
}

// =============================================================================
// CONNECTION CONTEXT TYPES
// =============================================================================

/**
 * Context for a pipeline connection between two nodes.
 * Includes validation status and type compatibility information.
 */
export interface AIConnectionContext {
  /** Unique connection ID */
  id: string;
  /** Source endpoint */
  from: {
    nodeId: string;
    nodeName: string;
    port: string;
    portType?: string;
  };
  /** Target endpoint */
  to: {
    nodeId: string;
    nodeName: string;
    port: string;
    portType?: string;
  };
  /** Data type being transferred (derived from source port) */
  dataType?: string;
  /** Whether this connection is valid */
  isValid: boolean;
  /** Validation message if connection is invalid */
  validationMessage?: string;
  /** Whether connection is currently enabled */
  enabled?: boolean;
  /** Compatibility level: exact match, compatible, or requires conversion */
  compatibility?: 'exact' | 'compatible' | 'conversion-needed' | 'incompatible';
}

// =============================================================================
// WIDGET CONTEXT TYPES
// =============================================================================

/**
 * Detailed context for a widget in the pipeline.
 * Includes manifest, source code, and version information.
 */
export interface AIWidgetContext {
  /** Widget instance/definition ID */
  id: string;
  /** Widget display name */
  name: string;
  /** Widget description */
  description?: string;
  /** Full widget manifest (if available) */
  manifest: WidgetManifest | null;

  /** Source code information (if available) */
  code?: {
    /** HTML/JS content */
    html: string;
    /** Source of the code */
    source: 'draft' | 'metadata' | 'builtin' | 'localStorage' | 'unknown';
    /** Size of the code in bytes */
    size?: number;
  };

  /** Version and modification tracking */
  version?: {
    /** Current version number */
    current: number;
    /** Timestamp of last modification */
    lastModified: number;
    /** Description of last action performed */
    lastAction: string;
  };

  /** Widget capabilities */
  capabilities?: {
    /** Can persist state */
    storage?: boolean;
    /** Can make network requests */
    network?: boolean;
    /** Has audio features */
    audio?: boolean;
    /** Has 3D rendering */
    threeD?: boolean;
    /** Other declared capabilities */
    other?: string[];
  };

  /** AI-generated widget metadata */
  aiMetadata?: {
    /** Original generation prompt */
    originalPrompt?: string;
    /** AI model used for generation */
    model?: string;
    /** Generation timestamp */
    generatedAt?: number;
    /** Confidence score (0-1) */
    confidence?: number;
  };
}

// =============================================================================
// ANALYSIS TYPES
// =============================================================================

/**
 * Strength identified in the pipeline architecture.
 * Used to highlight positive aspects of the pipeline design.
 */
export interface PipelineStrength {
  /** Category of the strength */
  category: 'architecture' | 'connection' | 'widget' | 'performance' | 'maintainability';
  /** Short title */
  title: string;
  /** Detailed description */
  description: string;
  /** Node IDs that contribute to this strength */
  affectedNodeIds?: string[];
  /** Strength score (0-100) */
  score?: number;
  /** Specific pattern detected */
  pattern?: string;
}

/**
 * Issue detected in the pipeline that may need attention.
 * Includes severity, details, and suggested fixes.
 */
export interface PipelineIssue {
  /** Severity level */
  severity: 'error' | 'warning' | 'info';
  /** Issue category */
  category: 'connection' | 'manifest' | 'port' | 'structure' | 'performance' | 'security';
  /** Short title */
  title: string;
  /** Detailed description */
  description: string;
  /** Node IDs affected by this issue */
  affectedNodeIds?: string[];
  /** Connection IDs affected by this issue */
  affectedConnectionIds?: string[];
  /** Suggested fix description */
  suggestedFix?: string;
  /** Issue code for programmatic handling */
  code?: string;
  /** Whether this issue is auto-fixable */
  autoFixable?: boolean;
}

// =============================================================================
// SUGGESTION TYPES
// =============================================================================

/**
 * Blueprint for a suggested pipeline improvement.
 * Can be used to generate widgets, add connections, or modify existing nodes.
 */
export interface SuggestionBlueprint {
  /** Type of suggestion */
  type: 'add-widget' | 'add-connection' | 'modify-widget' | 'remove-node' | 'restructure';
  /** Short title */
  title: string;
  /** Detailed description of what this suggestion does */
  description: string;
  /** Confidence score (0-1) */
  confidence: number;
  /** Priority level */
  priority?: 'high' | 'medium' | 'low';

  // For add-widget suggestions
  /** Widget type/category to add */
  widgetType?: string;
  /** Prompt for AI to generate the widget */
  widgetPrompt?: string;
  /** Suggested position on the canvas */
  suggestedPosition?: { x: number; y: number };
  /** Suggested ports for the new widget */
  suggestedPorts?: {
    inputs?: Array<{ name: string; type: string; description: string }>;
    outputs?: Array<{ name: string; type: string; description: string }>;
  };

  // For add-connection suggestions
  /** Connection details */
  connection?: {
    fromNodeId: string;
    fromPort: string;
    toNodeId: string;
    toPort: string;
  };

  // For modify-widget suggestions
  /** Target node ID to modify */
  targetNodeId?: string;
  /** Code changes to apply */
  codeChanges?: {
    /** Original code snippet */
    before: string;
    /** Modified code snippet */
    after: string;
    /** Description of the change */
    description: string;
    /** Type of change */
    changeType?: 'add-handler' | 'add-emitter' | 'modify-manifest' | 'add-state' | 'refactor';
  };

  // For restructure suggestions
  /** Nodes to reorganize */
  affectedNodes?: string[];
  /** New layout positions */
  newPositions?: Array<{ nodeId: string; position: { x: number; y: number } }>;

  /** Estimated complexity of implementing this suggestion */
  complexity?: 'trivial' | 'simple' | 'moderate' | 'complex';
  /** Related issue codes this suggestion addresses */
  addressesIssues?: string[];
}

// =============================================================================
// CONVERSATION TYPES
// =============================================================================

/**
 * A single turn in the AI conversation history.
 * Used to maintain context across multiple interactions.
 */
export interface AIConversationTurn {
  /** Role of the message author */
  role: 'user' | 'assistant' | 'system';
  /** Message content */
  content: string;
  /** Timestamp */
  timestamp: number;
  /** Related node IDs discussed */
  relatedNodeIds?: string[];
  /** Actions taken as a result of this turn */
  actions?: AIAction[];
}

/**
 * An action taken by the AI assistant.
 * Used for tracking what changes were made.
 */
export interface AIAction {
  /** Type of action */
  type: 'explain' | 'diagnose' | 'suggest' | 'generate' | 'modify' | 'connect';
  /** Description of what was done */
  description: string;
  /** Whether the action was successful */
  success: boolean;
  /** Timestamp */
  timestamp: number;
  /** Related data */
  data?: Record<string, unknown>;
}

// =============================================================================
// SERIALIZATION TYPES
// =============================================================================

/**
 * Options for context serialization.
 */
export interface SerializeContextOptions {
  /** Include full widget code (can be large) */
  includeCode?: boolean;
  /** Include conversation history */
  includeHistory?: boolean;
  /** Maximum code length to include per widget */
  maxCodeLength?: number;
  /** Include processing status */
  includeStatus?: boolean;
  /** Format for the output */
  format?: 'json' | 'markdown' | 'prompt';
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Serialize AICanvasContext for inclusion in AI prompts.
 * Produces a human-readable summary optimized for AI comprehension.
 *
 * @param context - The canvas context to serialize
 * @param options - Serialization options
 * @returns Formatted string for AI prompt inclusion
 */
export function serializeContextForPrompt(
  context: AICanvasContext,
  options: SerializeContextOptions = {}
): string {
  const { includeCode = false, maxCodeLength = 2000, format = 'markdown' } = options;

  const lines: string[] = [];

  // Pipeline header
  lines.push(`## Pipeline: ${context.pipeline.name}`);
  if (context.pipeline.description) {
    lines.push(`Description: ${context.pipeline.description}`);
  }
  lines.push(`Status: ${context.pipeline.enabled ? 'Enabled' : 'Disabled'}`);
  lines.push(`Nodes: ${context.pipeline.nodes.length}, Connections: ${context.pipeline.connections.length}`);
  lines.push('');

  // Nodes section
  lines.push('## Nodes (Widgets)');
  for (const node of context.pipeline.nodes) {
    lines.push(`### ${node.widgetName} (${node.id})`);
    if (node.description) {
      lines.push(`Description: ${node.description}`);
    }
    lines.push(`Type: ${node.nodeType}${node.widgetKind ? `, Kind: ${node.widgetKind}` : ''}`);

    // Inputs
    if (node.inputs.length > 0) {
      const inputStrs = node.inputs.map(
        (i) => `${i.name}(${i.type})${i.connected ? ' [connected]' : ''}${i.required ? ' *required' : ''}`
      );
      lines.push(`Inputs: ${inputStrs.join(', ')}`);
    } else {
      lines.push('Inputs: none');
    }

    // Outputs
    if (node.outputs.length > 0) {
      const outputStrs = node.outputs.map(
        (o) => `${o.name}(${o.type})${o.connected ? ' [connected]' : ''}`
      );
      lines.push(`Outputs: ${outputStrs.join(', ')}`);
    } else {
      lines.push('Outputs: none');
    }

    lines.push('');
  }

  // Connections section
  lines.push('## Connections (Data Flow)');
  if (context.pipeline.connections.length === 0) {
    lines.push('No connections defined.');
  } else {
    for (const conn of context.pipeline.connections) {
      const validMarker = conn.isValid ? '' : ' [INVALID]';
      lines.push(
        `- ${conn.from.nodeName}:${conn.from.port} -> ${conn.to.nodeName}:${conn.to.port}${validMarker}`
      );
      if (!conn.isValid && conn.validationMessage) {
        lines.push(`  Error: ${conn.validationMessage}`);
      }
    }
  }
  lines.push('');

  // Analysis section
  if (context.analysis.issues.length > 0 || context.analysis.strengths.length > 0) {
    lines.push('## Analysis');

    if (context.analysis.healthScore !== undefined) {
      lines.push(`Health Score: ${context.analysis.healthScore}/100`);
    }

    if (context.analysis.strengths.length > 0) {
      lines.push('### Strengths');
      for (const strength of context.analysis.strengths) {
        lines.push(`- [${strength.category}] ${strength.title}: ${strength.description}`);
      }
    }

    if (context.analysis.issues.length > 0) {
      lines.push('### Issues');
      for (const issue of context.analysis.issues) {
        lines.push(`- [${issue.severity.toUpperCase()}/${issue.category}] ${issue.title}: ${issue.description}`);
        if (issue.suggestedFix) {
          lines.push(`  Suggested fix: ${issue.suggestedFix}`);
        }
      }
    }

    lines.push('');
  }

  // Widget code section (optional)
  if (includeCode && context.widgets.length > 0) {
    lines.push('## Widget Code');
    for (const widget of context.widgets) {
      if (widget.code?.html) {
        lines.push(`### ${widget.name}`);
        const code = widget.code.html.length > maxCodeLength
          ? widget.code.html.substring(0, maxCodeLength) + '\n... (truncated)'
          : widget.code.html;
        lines.push('```html');
        lines.push(code);
        lines.push('```');
        lines.push('');
      }
    }
  }

  // Canvas state
  lines.push('## Canvas State');
  lines.push(`Mode: ${context.canvas.mode || 'edit'}`);
  lines.push(`Viewport: (${context.canvas.viewport.x}, ${context.canvas.viewport.y}) @ ${context.canvas.viewport.zoom}x zoom`);
  if (context.canvas.selectedNodeIds.length > 0) {
    lines.push(`Selected nodes: ${context.canvas.selectedNodeIds.join(', ')}`);
  }
  lines.push('');

  // User goal (if provided)
  if (context.session?.userGoal) {
    lines.push('## User Goal');
    lines.push(context.session.userGoal);
    lines.push('');
  }

  return lines.join('\n');
}

/**
 * Create a minimal context for quick AI queries.
 * Includes only essential information for fast responses.
 *
 * @param context - The full canvas context
 * @returns Minimal context string
 */
export function serializeMinimalContext(context: AICanvasContext): string {
  const nodeNames = context.pipeline.nodes.map((n) => n.widgetName).join(', ');
  const connectionCount = context.pipeline.connections.length;
  const issueCount = context.analysis.issues.filter((i) => i.severity === 'error').length;

  return `Pipeline "${context.pipeline.name}" with ${context.pipeline.nodes.length} nodes (${nodeNames}) and ${connectionCount} connections. ${issueCount} errors detected.`;
}

/**
 * Extract just the issues from context for focused diagnosis.
 *
 * @param context - The full canvas context
 * @returns Issues formatted for AI analysis
 */
export function serializeIssuesForDiagnosis(context: AICanvasContext): string {
  const lines: string[] = ['## Pipeline Issues'];

  if (context.analysis.issues.length === 0) {
    lines.push('No issues detected.');
    return lines.join('\n');
  }

  for (const issue of context.analysis.issues) {
    lines.push(`\n### [${issue.severity.toUpperCase()}] ${issue.title}`);
    lines.push(`Category: ${issue.category}`);
    lines.push(`Description: ${issue.description}`);
    if (issue.affectedNodeIds?.length) {
      lines.push(`Affected nodes: ${issue.affectedNodeIds.join(', ')}`);
    }
    if (issue.suggestedFix) {
      lines.push(`Suggested fix: ${issue.suggestedFix}`);
    }
  }

  return lines.join('\n');
}

// =============================================================================
// TYPE GUARDS
// =============================================================================

/**
 * Check if a value is a valid AICanvasContext.
 */
export function isAICanvasContext(value: unknown): value is AICanvasContext {
  if (!value || typeof value !== 'object') return false;
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.pipeline === 'object' &&
    typeof obj.analysis === 'object' &&
    Array.isArray(obj.widgets) &&
    typeof obj.canvas === 'object'
  );
}

/**
 * Check if a value is a valid PipelineIssue.
 */
export function isPipelineIssue(value: unknown): value is PipelineIssue {
  if (!value || typeof value !== 'object') return false;
  const obj = value as Record<string, unknown>;
  return (
    ['error', 'warning', 'info'].includes(obj.severity as string) &&
    typeof obj.category === 'string' &&
    typeof obj.title === 'string' &&
    typeof obj.description === 'string'
  );
}

/**
 * Check if a value is a valid SuggestionBlueprint.
 */
export function isSuggestionBlueprint(value: unknown): value is SuggestionBlueprint {
  if (!value || typeof value !== 'object') return false;
  const obj = value as Record<string, unknown>;
  return (
    ['add-widget', 'add-connection', 'modify-widget', 'remove-node', 'restructure'].includes(obj.type as string) &&
    typeof obj.title === 'string' &&
    typeof obj.description === 'string' &&
    typeof obj.confidence === 'number'
  );
}
