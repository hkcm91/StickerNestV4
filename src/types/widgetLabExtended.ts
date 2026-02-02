/**
 * StickerNest - Widget Lab Extended Types
 *
 * Extended types for the full Widget Lab experience including:
 * - Node Graph visualization
 * - Timeline/playback system
 * - Inspector panel configuration
 * - Debug overlays
 * - AI-assisted generation
 *
 * @version 1.0.0
 */

import type { LabSession, DraftWidget, PipelinePlan, ValidationResult, LabAction } from './widgetLab';
import type { WidgetInstance } from './domain';
import type { Event } from './runtime';
import type { WidgetStateSchema, StateFieldDefinition } from './widgetState';

// =============================================================================
// LAB SESSION EXTENDED
// =============================================================================

/**
 * Extended lab session with UI state and debugging features.
 */
export interface WidgetLabSession extends LabSession {
  /** Current view mode */
  view: LabViewMode;
  /** Debug mode enabled */
  debugMode: boolean;
  /** Selected node IDs in graph */
  selectedNodeIds: Set<string>;
  /** Expanded node IDs in outliner/graph */
  expandedNodeIds: Set<string>;
  /** Node graph state */
  nodeGraph: NodeGraphState;
  /** Timeline state */
  timeline: TimelineState;
  /** Systems status */
  systems: SystemsState;
  /** Inspector state */
  inspector: InspectorState;
  /** Preview canvas state */
  preview: PreviewState;
  /** Planned/slot nodes state */
  plannedNodes: PlannedNodesState;
}

export type LabViewMode = 'hierarchy' | 'preview' | 'split' | 'canvas';

// =============================================================================
// NODE GRAPH SYSTEM
// =============================================================================

/**
 * State of the node graph visualization.
 */
export interface NodeGraphState {
  /** Current zoom level (1.0 = 100%) */
  zoom: number;
  /** Pan offset */
  pan: { x: number; y: number };
  /** Layout mode */
  layout: 'auto' | 'manual' | 'hierarchical';
  /** Manual node positions (when layout = 'manual') */
  nodePositions?: Map<string, Position2D>;
  /** Connection animation enabled */
  animateConnections: boolean;
  /** Show mini-map */
  showMiniMap: boolean;
  /** Show grid */
  showGrid: boolean;
}

/**
 * A node in the lab graph visualization.
 */
export interface LabGraphNode {
  /** Unique node ID */
  id: string;
  /** Node type determines rendering */
  type: LabGraphNodeType;
  /** Display label */
  label: string;
  /** Position in graph canvas */
  position: Position2D;
  /** Size (calculated or fixed) */
  size: { width: number; height: number };
  /** Node-specific data */
  data: LabGraphNodeData;
  /** Child nodes (for composite nodes) */
  children?: LabGraphNode[];
  /** Whether children are visible */
  expanded: boolean;
  /** Validation status */
  validationStatus: ValidationStatus;
  /** Input ports */
  inputs: LabGraphPort[];
  /** Output ports */
  outputs: LabGraphPort[];
  /** Visual styling */
  style?: LabGraphNodeStyle;
}

export type LabGraphNodeType =
  | 'canvas'     // Root canvas node
  | 'widget'     // Widget/sticker
  | 'planned'    // Planned/slot node (not yet generated)
  | 'state'      // State container
  | 'field'      // Individual state field
  | 'bindings'   // Bindings container
  | 'binding'    // Individual binding
  | 'events'     // Events container
  | 'event'      // Individual event
  | 'outputs'    // Outputs container
  | 'output'     // Individual output connection
  | 'system'     // System (EventBus, DataStore, Runtime)
  | 'group';     // Widget group

export type ValidationStatus = 'valid' | 'warning' | 'error';

/**
 * Data payload for different node types.
 */
export type LabGraphNodeData =
  | CanvasNodeData
  | WidgetNodeData
  | PlannedNodeData
  | StateNodeData
  | FieldNodeData
  | BindingNodeData
  | EventNodeData
  | OutputNodeData
  | SystemNodeData;

export interface PlannedNodeData {
  type: 'planned';
  plannedNode: PlannedNode;
}

export interface CanvasNodeData {
  type: 'canvas';
  canvasId: string;
  canvasName: string;
  itemCount: number;
}

export interface WidgetNodeData {
  type: 'widget';
  widgetId: string;
  widgetDefId: string;
  instanceName?: string;
  category?: string;
  lifecycleState: string;
}

export interface StateNodeData {
  type: 'state';
  schema?: WidgetStateSchema;
  fieldCount: number;
  errorCount: number;
}

export interface FieldNodeData {
  type: 'field';
  field: StateFieldDefinition;
  currentValue: unknown;
  validation?: ValidationResult;
}

export interface BindingNodeData {
  type: 'binding';
  sourceField: string;
  targetProperty: string;
  transform?: string;
  active: boolean;
}

export interface EventNodeData {
  type: 'event';
  eventType: string;
  direction: 'emit' | 'listen';
  handler?: string;
  lastTriggered?: number;
}

export interface OutputNodeData {
  type: 'output';
  outputType: 'eventbus' | 'datastore' | 'runtime' | 'pipeline';
  targetId?: string;
  targetName?: string;
  connectionStatus: 'connected' | 'disconnected' | 'error';
}

export interface SystemNodeData {
  type: 'system';
  systemType: 'eventbus' | 'datastore' | 'runtime';
  status: SystemStatus;
  stats: {
    eventCount?: number;
    activeSubscriptions?: number;
    dataSize?: number;
  };
}

/**
 * A port on a graph node for connections.
 */
export interface LabGraphPort {
  id: string;
  name: string;
  type: string;
  direction: 'input' | 'output';
  connected: boolean;
  position: 'top' | 'right' | 'bottom' | 'left';
  offset: number;
}

/**
 * A connection between nodes in the graph.
 */
export interface LabGraphConnection {
  /** Unique connection ID */
  id: string;
  /** Source node ID */
  sourceNodeId: string;
  /** Source port ID */
  sourcePortId: string;
  /** Target node ID */
  targetNodeId: string;
  /** Target port ID */
  targetPortId: string;
  /** Connection type */
  type: ConnectionType;
  /** Currently active (data flowing) */
  active: boolean;
  /** Data flow status */
  dataFlow: DataFlowStatus;
  /** Visual styling */
  style?: ConnectionStyle;
}

export type ConnectionType = 'binding' | 'event' | 'output' | 'hierarchy';
export type DataFlowStatus = 'flowing' | 'idle' | 'error' | 'blocked';

export interface ConnectionStyle {
  color?: string;
  width?: number;
  dashed?: boolean;
  animated?: boolean;
}

export interface LabGraphNodeStyle {
  backgroundColor?: string;
  borderColor?: string;
  borderWidth?: number;
  opacity?: number;
  highlighted?: boolean;
}

export interface Position2D {
  x: number;
  y: number;
}

// =============================================================================
// TIMELINE SYSTEM
// =============================================================================

/**
 * State of the timeline/playback system.
 */
export interface TimelineState {
  /** Currently recording */
  recording: boolean;
  /** Currently playing back */
  playing: boolean;
  /** Playback paused */
  paused: boolean;
  /** Current playback time (ms from start) */
  currentTime: number;
  /** Playback speed (1.0 = real-time) */
  playbackSpeed: number;
  /** Total duration of recorded session */
  duration: number;
  /** Recorded events */
  events: TimelineEvent[];
  /** State snapshots for scrubbing */
  snapshots: TimelineSnapshot[];
  /** Max events to keep */
  maxEvents: number;
}

/**
 * An event recorded in the timeline.
 */
export interface TimelineEvent {
  /** Unique event ID */
  id: string;
  /** Timestamp (ms from session start) */
  timestamp: number;
  /** Event category */
  category: TimelineEventCategory;
  /** Event type/name */
  type: string;
  /** Source widget/system ID */
  sourceId?: string;
  /** Source name for display */
  sourceName?: string;
  /** Event payload */
  payload?: unknown;
  /** Severity level */
  severity: 'info' | 'warning' | 'error';
  /** Related events (cause/effect chain) */
  relatedEventIds?: string[];
}

export type TimelineEventCategory =
  | 'state'       // State change
  | 'event'       // EventBus event
  | 'binding'     // Binding update
  | 'lifecycle'   // Widget lifecycle
  | 'validation'  // Validation result
  | 'user'        // User interaction
  | 'system';     // System event

/**
 * A snapshot of state at a point in time (for scrubbing).
 */
export interface TimelineSnapshot {
  timestamp: number;
  widgetStates: Map<string, unknown>;
  systemStates: {
    eventBus: unknown;
    dataStore: unknown;
    runtime: unknown;
  };
}

// =============================================================================
// SYSTEMS STATUS
// =============================================================================

export type SystemStatus = 'active' | 'idle' | 'error' | 'disconnected';

export interface SystemsState {
  eventBus: SystemInstanceState;
  dataStore: SystemInstanceState;
  runtime: SystemInstanceState;
}

export interface SystemInstanceState {
  status: SystemStatus;
  lastActivity?: number;
  errorMessage?: string;
  stats: SystemStats;
}

export interface SystemStats {
  // EventBus stats
  totalEvents?: number;
  eventsPerSecond?: number;
  activeSubscriptions?: number;
  // DataStore stats
  totalKeys?: number;
  dataSize?: number;
  // Runtime stats
  activeWidgets?: number;
  runningPipelines?: number;
}

// =============================================================================
// INSPECTOR PANEL
// =============================================================================

export interface InspectorState {
  /** Currently active tab */
  activeTab: string;
  /** Available tabs (based on selection) */
  tabs: InspectorTab[];
  /** Pinned fields */
  pinnedFields: string[];
  /** Search query */
  searchQuery: string;
  /** Show advanced fields */
  showAdvanced: boolean;
}

export interface InspectorTab {
  id: string;
  label: string;
  icon: string;
  badge?: string | number;
  badgeType?: 'info' | 'warning' | 'error';
}

export interface InspectorSection {
  id: string;
  label: string;
  icon?: string;
  expanded: boolean;
  fields: InspectorField[];
}

export interface InspectorField {
  /** Field key */
  name: string;
  /** Display label */
  label: string;
  /** Field type */
  type: InspectorFieldType;
  /** Current value */
  value: unknown;
  /** Default value */
  defaultValue?: unknown;
  /** Read-only */
  readonly?: boolean;
  /** Validation result */
  validation?: FieldValidation;
  /** Associated bindings */
  bindings?: BindingInfo[];
  /** Associated events */
  events?: EventInfo[];
  /** Field options (for select, enum) */
  options?: FieldOption[];
  /** Value constraints */
  constraints?: FieldConstraints;
}

export type InspectorFieldType =
  | 'string'
  | 'number'
  | 'boolean'
  | 'date'
  | 'datetime'
  | 'color'
  | 'select'
  | 'multiselect'
  | 'slider'
  | 'vector2'
  | 'vector3'
  | 'rect'
  | 'json'
  | 'code'
  | 'asset'
  | 'widget-ref'
  | 'custom';

export interface FieldValidation {
  valid: boolean;
  message?: string;
  severity?: 'warning' | 'error';
  suggestion?: string;
}

export interface BindingInfo {
  id: string;
  sourceField: string;
  active: boolean;
}

export interface EventInfo {
  id: string;
  eventType: string;
  direction: 'emit' | 'listen';
  triggerCondition?: string;
}

export interface FieldOption {
  label: string;
  value: unknown;
  icon?: string;
  disabled?: boolean;
}

export interface FieldConstraints {
  min?: number;
  max?: number;
  step?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  required?: boolean;
}

// =============================================================================
// PREVIEW CANVAS
// =============================================================================

export interface PreviewState {
  /** Canvas mode */
  mode: '2d' | '3d';
  /** Currently running */
  running: boolean;
  /** Isolated sandbox mode */
  isolated: boolean;
  /** Background settings */
  background: PreviewBackground;
  /** Debug overlays enabled */
  overlays: PreviewOverlays;
  /** Viewport settings */
  viewport: PreviewViewport;
  /** Mock data for testing */
  mockData?: Map<string, unknown>;
}

export interface PreviewBackground {
  type: 'solid' | 'gradient' | 'image' | 'transparent';
  color?: string;
  gradient?: { from: string; to: string; angle: number };
  imageUrl?: string;
}

export interface PreviewOverlays {
  /** Show connection lines between widgets */
  connections: boolean;
  /** Show widget bounds */
  bounds: boolean;
  /** Show data flow indicators */
  dataFlow: boolean;
  /** Show validation badges */
  validation: boolean;
  /** Show performance metrics */
  performance: boolean;
}

export interface PreviewViewport {
  width: number;
  height: number;
  zoom: number;
  pan: Position2D;
  responsive: boolean;
  devicePreset?: 'desktop' | 'tablet' | 'mobile' | 'custom';
}

// =============================================================================
// DEBUG CONSOLE
// =============================================================================

export interface DebugConsoleState {
  /** Console panel height */
  height: number;
  /** Console collapsed */
  collapsed: boolean;
  /** Active console tab */
  activeTab: 'log' | 'timeline' | 'inspector';
  /** Log filters */
  logFilters: LogFilters;
  /** Auto-scroll enabled */
  autoScroll: boolean;
  /** Search query */
  searchQuery: string;
}

export interface LogFilters {
  severity: Set<'info' | 'warning' | 'error'>;
  categories: Set<TimelineEventCategory>;
  sourceIds: Set<string>;
}

export interface LogEntry {
  id: string;
  timestamp: number;
  severity: 'info' | 'warning' | 'error';
  category: TimelineEventCategory;
  message: string;
  sourceId?: string;
  sourceName?: string;
  details?: unknown;
  stackTrace?: string;
}

// =============================================================================
// AI ASSISTANT
// =============================================================================

export interface AIAssistantState {
  /** Assistant panel visible */
  visible: boolean;
  /** Current conversation */
  conversation: AIMessage[];
  /** Assistant is processing */
  processing: boolean;
  /** Context awareness */
  context: AIContext;
  /** Suggestions */
  suggestions: AISuggestion[];
}

export interface AIMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  attachments?: AIAttachment[];
}

export interface AIAttachment {
  type: 'widget' | 'node' | 'connection' | 'error';
  id: string;
  name: string;
  preview?: string;
}

export interface AIContext {
  /** Currently selected items */
  selectedIds: string[];
  /** Current view */
  view: LabViewMode;
  /** Active errors/warnings */
  issues: ValidationResult[];
  /** Recent events */
  recentEvents: TimelineEvent[];
  /** Hierarchy structure */
  hierarchySummary: string;
}

export interface AISuggestion {
  id: string;
  type: 'fix' | 'enhance' | 'generate' | 'explain';
  title: string;
  description: string;
  action: () => void;
  confidence: number;
}

// =============================================================================
// PLANNED NODES (SLOTS) SYSTEM
// =============================================================================

/**
 * Status of a planned node in the hierarchy.
 */
export type PlannedNodeStatus =
  | 'empty'        // Just created, no description yet
  | 'described'    // Has description, ready for generation
  | 'generating'   // Currently being generated by AI
  | 'generated'    // Successfully generated, pending confirmation
  | 'confirmed'    // User confirmed, ready to become real widget
  | 'error';       // Generation failed

/**
 * A planned/placeholder node in the hierarchy.
 * Represents a widget that doesn't exist yet but is planned.
 */
export interface PlannedNode {
  /** Unique ID for this planned node */
  id: string;
  /** Parent widget/node ID this will be a child of */
  parentId: string | null;
  /** Display name for the planned widget */
  name: string;
  /** User's description of what this widget should do */
  description: string;
  /** Suggested category/type */
  suggestedCategory?: PlannedNodeCategory;
  /** Current status */
  status: PlannedNodeStatus;
  /** Planned inputs this widget should accept */
  plannedInputs: PlannedPort[];
  /** Planned outputs this widget should emit */
  plannedOutputs: PlannedPort[];
  /** Planned connections to parent or siblings */
  plannedConnections: PlannedConnection[];
  /** AI generation context */
  generationContext?: GenerationContext;
  /** Generated draft (when status is 'generated') */
  generatedDraftId?: string;
  /** Error message (when status is 'error') */
  errorMessage?: string;
  /** Creation timestamp */
  createdAt: number;
  /** Last updated timestamp */
  updatedAt: number;
  /** Position in hierarchy (for ordering siblings) */
  order: number;
  /** Tags for organization */
  tags: string[];
}

/**
 * Categories for planned nodes to help AI generation.
 */
export type PlannedNodeCategory =
  | 'display'      // Shows data (text, image, chart)
  | 'input'        // Accepts user input (form, button)
  | 'data'         // Manages data (inventory, stats, list)
  | 'behavior'     // Adds behavior (animation, timer, trigger)
  | 'ai'           // AI-powered (personality, chat, generator)
  | 'connector'    // Connects to external (API, database)
  | 'container'    // Contains other widgets (panel, tabs)
  | 'utility'      // Helper functionality (filter, transform)
  | 'custom';      // User-defined

/**
 * A planned port (input or output) for a planned node.
 */
export interface PlannedPort {
  /** Port identifier */
  id: string;
  /** Display name */
  name: string;
  /** Description of what this port does */
  description: string;
  /** Expected data type (semantic hint for AI) */
  expectedType?: string;
  /** Is this port required? */
  required: boolean;
}

/**
 * A planned connection between nodes.
 */
export interface PlannedConnection {
  /** Connection ID */
  id: string;
  /** Source - can be parent, sibling, or system */
  sourceType: 'parent' | 'sibling' | 'system';
  /** Source node ID (or system name) */
  sourceId: string;
  /** Source port/field name */
  sourcePort: string;
  /** Target port on this planned node */
  targetPort: string;
  /** Description of what data flows */
  description?: string;
}

/**
 * Context provided to AI for generation.
 */
export interface GenerationContext {
  /** Parent widget info */
  parentInfo?: {
    id: string;
    name: string;
    type: string;
    state?: Record<string, unknown>;
    outputs?: string[];
  };
  /** Sibling widgets info */
  siblings?: Array<{
    id: string;
    name: string;
    type: string;
    isPlanned: boolean;
  }>;
  /** Canvas/scene context */
  canvasContext?: {
    name: string;
    theme?: string;
    existingCategories: string[];
  };
  /** User's additional instructions */
  additionalInstructions?: string;
  /** Style preferences */
  styleHints?: {
    colorScheme?: string;
    layoutPreference?: string;
    complexity?: 'simple' | 'moderate' | 'complex';
  };
}

/**
 * State for managing planned nodes in the lab session.
 */
export interface PlannedNodesState {
  /** Map of planned node ID to PlannedNode */
  nodes: Map<string, PlannedNode>;
  /** Currently selected planned node ID */
  selectedPlannedId: string | null;
  /** Batch generation queue */
  generationQueue: string[];
  /** Is batch generation in progress */
  batchGenerating: boolean;
}

/**
 * Actions for planned nodes.
 */
export type PlannedNodeAction =
  | { type: 'ADD_PLANNED_NODE'; parentId: string | null; name?: string }
  | { type: 'UPDATE_PLANNED_NODE'; id: string; updates: Partial<PlannedNode> }
  | { type: 'REMOVE_PLANNED_NODE'; id: string }
  | { type: 'SET_PLANNED_DESCRIPTION'; id: string; description: string }
  | { type: 'ADD_PLANNED_INPUT'; nodeId: string; input: PlannedPort }
  | { type: 'ADD_PLANNED_OUTPUT'; nodeId: string; output: PlannedPort }
  | { type: 'REMOVE_PLANNED_PORT'; nodeId: string; portId: string; direction: 'input' | 'output' }
  | { type: 'ADD_PLANNED_CONNECTION'; nodeId: string; connection: PlannedConnection }
  | { type: 'REMOVE_PLANNED_CONNECTION'; nodeId: string; connectionId: string }
  | { type: 'START_GENERATION'; id: string }
  | { type: 'GENERATION_SUCCESS'; id: string; draftId: string }
  | { type: 'GENERATION_ERROR'; id: string; error: string }
  | { type: 'CONFIRM_GENERATED'; id: string }
  | { type: 'START_BATCH_GENERATION'; ids: string[] }
  | { type: 'REORDER_PLANNED_NODES'; parentId: string | null; orderedIds: string[] };

// =============================================================================
// FACTORY FUNCTIONS FOR PLANNED NODES
// =============================================================================

/**
 * Create a new empty planned node.
 */
export function createPlannedNode(
  parentId: string | null,
  name?: string,
  order: number = 0
): PlannedNode {
  const now = Date.now();
  return {
    id: `planned-${now}-${Math.random().toString(36).slice(2, 8)}`,
    parentId,
    name: name || 'New Widget',
    description: '',
    status: 'empty',
    plannedInputs: [],
    plannedOutputs: [],
    plannedConnections: [],
    createdAt: now,
    updatedAt: now,
    order,
    tags: [],
  };
}

/**
 * Create a planned port.
 */
export function createPlannedPort(
  name: string,
  description: string = '',
  required: boolean = false
): PlannedPort {
  return {
    id: `port-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    description,
    required,
  };
}

/**
 * Create a planned connection.
 */
export function createPlannedConnection(
  sourceType: PlannedConnection['sourceType'],
  sourceId: string,
  sourcePort: string,
  targetPort: string
): PlannedConnection {
  return {
    id: `conn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sourceType,
    sourceId,
    sourcePort,
    targetPort,
  };
}

/**
 * Get suggested inputs based on parent widget.
 */
export function suggestInputsFromParent(
  parentInfo: GenerationContext['parentInfo']
): PlannedPort[] {
  if (!parentInfo?.outputs) return [];

  return parentInfo.outputs.map(output => createPlannedPort(
    output,
    `Data from parent: ${output}`,
    false
  ));
}

// =============================================================================
// UTILITY TYPES
// =============================================================================

/**
 * Lab context passed to components.
 */
export interface WidgetLabContext {
  session: WidgetLabSession;
  dispatch: (action: LabAction) => void;
  services: {
    eventBus: unknown; // EventBus instance
    debug: unknown;    // WidgetDebugService instance
    transform: unknown; // TransformService instance
    lab: unknown;      // WidgetLabService instance
  };
}

/**
 * Extended lab actions.
 */
export type ExtendedLabAction =
  // View actions
  | { type: 'SET_VIEW'; view: LabViewMode }
  | { type: 'TOGGLE_DEBUG_MODE' }
  // Selection actions
  | { type: 'SELECT_NODES'; nodeIds: string[]; additive?: boolean }
  | { type: 'CLEAR_SELECTION' }
  // Node graph actions
  | { type: 'SET_ZOOM'; zoom: number }
  | { type: 'SET_PAN'; pan: Position2D }
  | { type: 'TOGGLE_NODE'; nodeId: string }
  | { type: 'SET_LAYOUT'; layout: NodeGraphState['layout'] }
  // Timeline actions
  | { type: 'START_RECORDING' }
  | { type: 'STOP_RECORDING' }
  | { type: 'PLAY_TIMELINE' }
  | { type: 'PAUSE_TIMELINE' }
  | { type: 'SEEK_TIMELINE'; time: number }
  | { type: 'SET_PLAYBACK_SPEED'; speed: number }
  // Inspector actions
  | { type: 'SET_INSPECTOR_TAB'; tab: string }
  | { type: 'UPDATE_FIELD'; fieldName: string; value: unknown }
  | { type: 'PIN_FIELD'; fieldName: string }
  // Preview actions
  | { type: 'SET_PREVIEW_MODE'; mode: '2d' | '3d' }
  | { type: 'TOGGLE_OVERLAY'; overlay: keyof PreviewOverlays }
  | { type: 'SET_MOCK_DATA'; widgetId: string; data: unknown }
  // Console actions
  | { type: 'TOGGLE_CONSOLE' }
  | { type: 'SET_LOG_FILTER'; filter: Partial<LogFilters> }
  | { type: 'CLEAR_LOGS' };

// =============================================================================
// WIDGET SELECTOR TYPES
// =============================================================================

/**
 * A widget that can be selected and added to a pipeline.
 * Can be an existing widget from the canvas or a template.
 */
export interface SelectableWidget {
  /** Unique identifier for selection */
  id: string;
  /** Display name */
  name: string;
  /** Where this widget comes from */
  source: 'canvas' | 'template' | 'registry';
  /** Widget category */
  category: string;
  /** Optional description */
  description?: string;
  /** Input ports with types */
  inputs: Array<{ id: string; name: string; type: string; description?: string }>;
  /** Output ports with types */
  outputs: Array<{ id: string; name: string; type: string; description?: string }>;
  /** For canvas widgets, the actual instance ID */
  instanceId?: string;
  /** For templates/registry, the definition ID */
  definitionId?: string;
  /** Optional thumbnail/preview image */
  thumbnail?: string;
  /** Widget kind (2d, 3d, etc.) */
  kind?: string;
}

// =============================================================================
// FACTORY FUNCTIONS
// =============================================================================

/**
 * Create a default widget lab session.
 */
export function createWidgetLabSession(name?: string): WidgetLabSession {
  const now = Date.now();
  return {
    // Base LabSession fields
    sessionId: `lab-${now}-${Math.random().toString(36).slice(2, 9)}`,
    name: name || `Lab Session ${new Date(now).toLocaleTimeString()}`,
    drafts: new Map(),
    plans: new Map(),
    createdAt: now,
    updatedAt: now,
    mode: 'idle',

    // Extended fields
    view: 'hierarchy',
    debugMode: false,
    selectedNodeIds: new Set(),
    expandedNodeIds: new Set(),

    nodeGraph: {
      zoom: 1,
      pan: { x: 0, y: 0 },
      layout: 'auto',
      animateConnections: true,
      showMiniMap: true,
      showGrid: true,
    },

    timeline: {
      recording: false,
      playing: false,
      paused: false,
      currentTime: 0,
      playbackSpeed: 1,
      duration: 0,
      events: [],
      snapshots: [],
      maxEvents: 1000,
    },

    systems: {
      eventBus: { status: 'idle', stats: {} },
      dataStore: { status: 'idle', stats: {} },
      runtime: { status: 'idle', stats: {} },
    },

    inspector: {
      activeTab: 'state',
      tabs: [],
      pinnedFields: [],
      searchQuery: '',
      showAdvanced: false,
    },

    preview: {
      mode: '2d',
      running: false,
      isolated: true,
      background: { type: 'solid', color: '#1a1a3a' },
      overlays: {
        connections: true,
        bounds: false,
        dataFlow: true,
        validation: true,
        performance: false,
      },
      viewport: {
        width: 800,
        height: 600,
        zoom: 1,
        pan: { x: 0, y: 0 },
        responsive: true,
      },
    },

    plannedNodes: {
      nodes: new Map(),
      selectedPlannedId: null,
      generationQueue: [],
      batchGenerating: false,
    },
  };
}

/**
 * Create a graph node from a widget instance.
 */
export function createWidgetGraphNode(
  widget: WidgetInstance,
  position: Position2D
): LabGraphNode {
  return {
    id: `node-${widget.id}`,
    type: 'widget',
    label: widget.name || widget.widgetDefId.split('/').pop() || 'Widget',
    position,
    size: { width: 280, height: 200 },
    data: {
      type: 'widget',
      widgetId: widget.id,
      widgetDefId: widget.widgetDefId,
      instanceName: widget.name,
      lifecycleState: 'ready',
    },
    expanded: true,
    validationStatus: 'valid',
    inputs: [],
    outputs: [],
  };
}

/**
 * Generate a unique ID for timeline events.
 */
export function generateTimelineEventId(): string {
  return `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}
