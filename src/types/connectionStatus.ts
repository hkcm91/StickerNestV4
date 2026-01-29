/**
 * StickerNest - Connection Status Types
 *
 * Types for tracking widget connection states, debugging information,
 * and visual indicators in the hierarchy and node views.
 *
 * @version 1.0.0
 */

// =============================================================================
// CONNECTION STATUS
// =============================================================================

/**
 * Possible states for a widget's connection status.
 * Used for visual indicators (glowing, dim, warning colors).
 */
export type ConnectionStatus =
  | 'connected'      // All required inputs connected, outputs flowing
  | 'disconnected'   // No connections at all
  | 'partial'        // Some but not all required inputs connected
  | 'warning'        // Connected but with compatibility concerns
  | 'error'          // Connection error (type mismatch, circular ref, etc.)
  | 'incompatible';  // Cannot connect to current drag target

/**
 * Severity levels for connection issues.
 */
export type IssueSeverity = 'info' | 'warning' | 'error';

/**
 * Issue codes for specific connection problems.
 * Used for programmatic handling and i18n.
 */
export type ConnectionIssueCode =
  | 'TYPE_MISMATCH'           // Port types don't match
  | 'CIRCULAR_REFERENCE'      // Would create a cycle
  | 'REQUIRED_INPUT_MISSING'  // Required input not connected
  | 'OUTPUT_DISCONNECTED'     // Output has no consumers
  | 'VALIDATION_FAILED'       // Data failed schema validation
  | 'TIMEOUT'                 // Connection timed out
  | 'PERMISSION_DENIED'       // Widget lacks required permissions
  | 'INCOMPATIBLE_VERSION'    // Widget version incompatibility
  | 'RUNTIME_ERROR'           // Error during data flow
  | 'UNKNOWN';

/**
 * Describes a specific issue with a widget connection.
 */
export interface ConnectionIssue {
  /** Unique identifier for this issue instance */
  id: string;
  /** Issue classification code */
  code: ConnectionIssueCode;
  /** Severity level */
  severity: IssueSeverity;
  /** Human-readable message */
  message: string;
  /** Timestamp when issue was detected */
  timestamp: number;
  /** ID of the affected port (if applicable) */
  portId?: string;
  /** Port direction */
  portDirection?: 'input' | 'output';
  /** ID of the connected widget (if applicable) */
  connectedWidgetId?: string;
  /** Additional context data */
  context?: Record<string, unknown>;
  /** Suggested fix (for AI and UI hints) */
  suggestedFix?: string;
}

/**
 * Complete connection state for a widget.
 */
export interface WidgetConnectionState {
  /** Widget ID */
  widgetId: string;
  /** Overall connection status */
  status: ConnectionStatus;
  /** List of active issues */
  issues: ConnectionIssue[];
  /** Connected input ports */
  connectedInputs: string[];
  /** Connected output ports */
  connectedOutputs: string[];
  /** Required inputs that are missing */
  missingRequired: string[];
  /** Last update timestamp */
  lastUpdated: number;
}

// =============================================================================
// VISUAL INDICATORS
// =============================================================================

/**
 * Visual style configuration for connection status indicators.
 */
export interface ConnectionIndicatorStyle {
  /** Primary color for the indicator */
  color: string;
  /** Glow/shadow color (for connected state) */
  glowColor?: string;
  /** Whether to show glow effect */
  showGlow: boolean;
  /** Glow intensity (0-1) */
  glowIntensity?: number;
  /** Icon to display */
  icon?: string;
  /** Pulse animation */
  pulse?: boolean;
  /** Tooltip text */
  tooltip: string;
}

/**
 * Default visual styles for each connection status.
 */
export const CONNECTION_STATUS_STYLES: Record<ConnectionStatus, ConnectionIndicatorStyle> = {
  connected: {
    color: '#10B981',      // Green
    glowColor: '#10B98140',
    showGlow: true,
    glowIntensity: 0.6,
    icon: 'check-circle',
    pulse: false,
    tooltip: 'All connections active',
  },
  disconnected: {
    color: '#6B7280',      // Gray
    showGlow: false,
    icon: 'circle',
    pulse: false,
    tooltip: 'No connections',
  },
  partial: {
    color: '#F59E0B',      // Amber
    glowColor: '#F59E0B30',
    showGlow: true,
    glowIntensity: 0.3,
    icon: 'alert-circle',
    pulse: true,
    tooltip: 'Some required inputs missing',
  },
  warning: {
    color: '#F59E0B',      // Amber
    glowColor: '#F59E0B40',
    showGlow: true,
    glowIntensity: 0.4,
    icon: 'alert-triangle',
    pulse: false,
    tooltip: 'Connection warnings present',
  },
  error: {
    color: '#EF4444',      // Red
    glowColor: '#EF444440',
    showGlow: true,
    glowIntensity: 0.5,
    icon: 'x-circle',
    pulse: true,
    tooltip: 'Connection errors detected',
  },
  incompatible: {
    color: '#9CA3AF',      // Light gray
    showGlow: false,
    icon: 'slash',
    pulse: false,
    tooltip: 'Cannot connect to target',
  },
};

// =============================================================================
// DEBUG EVENT TYPES
// =============================================================================

/**
 * Event types emitted by the debug system.
 */
export type DebugEventType =
  | 'connection:established'
  | 'connection:broken'
  | 'connection:error'
  | 'data:sent'
  | 'data:received'
  | 'data:validation_failed'
  | 'lifecycle:mount'
  | 'lifecycle:unmount'
  | 'lifecycle:state_change'
  | 'performance:slow_render'
  | 'performance:memory_warning';

/**
 * A debug event logged by the system.
 */
export interface DebugEvent {
  /** Unique event ID */
  id: string;
  /** Event type */
  type: DebugEventType;
  /** Widget ID that triggered the event */
  widgetId: string;
  /** Timestamp */
  timestamp: number;
  /** Event-specific data */
  data?: Record<string, unknown>;
  /** Related port ID */
  portId?: string;
  /** Related connection ID */
  connectionId?: string;
  /** Stack trace (for errors) */
  stack?: string;
}

// =============================================================================
// UTILITIES
// =============================================================================

/**
 * Get the visual style for a connection status.
 */
export function getStatusStyle(status: ConnectionStatus): ConnectionIndicatorStyle {
  return CONNECTION_STATUS_STYLES[status];
}

/**
 * Determine overall status from a list of issues.
 */
export function calculateStatus(
  issues: ConnectionIssue[],
  hasConnections: boolean,
  allRequiredConnected: boolean
): ConnectionStatus {
  // Check for errors first
  if (issues.some(i => i.severity === 'error')) {
    return 'error';
  }

  // Check for warnings
  if (issues.some(i => i.severity === 'warning')) {
    return 'warning';
  }

  // Check connection state
  if (!hasConnections) {
    return 'disconnected';
  }

  if (!allRequiredConnected) {
    return 'partial';
  }

  return 'connected';
}

/**
 * Create a new connection issue.
 */
export function createIssue(
  code: ConnectionIssueCode,
  message: string,
  severity: IssueSeverity = 'error',
  extra?: Partial<ConnectionIssue>
): ConnectionIssue {
  return {
    id: `issue-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    code,
    severity,
    message,
    timestamp: Date.now(),
    ...extra,
  };
}

/**
 * Human-readable descriptions for issue codes.
 */
export const ISSUE_CODE_DESCRIPTIONS: Record<ConnectionIssueCode, string> = {
  TYPE_MISMATCH: 'The connected port types are not compatible',
  CIRCULAR_REFERENCE: 'This connection would create a circular dependency',
  REQUIRED_INPUT_MISSING: 'A required input port is not connected',
  OUTPUT_DISCONNECTED: 'This output has no connected consumers',
  VALIDATION_FAILED: 'Data did not pass schema validation',
  TIMEOUT: 'The connection timed out waiting for data',
  PERMISSION_DENIED: 'Widget lacks required permissions for this connection',
  INCOMPATIBLE_VERSION: 'Connected widgets have incompatible versions',
  RUNTIME_ERROR: 'An error occurred while processing data',
  UNKNOWN: 'An unknown error occurred',
};
