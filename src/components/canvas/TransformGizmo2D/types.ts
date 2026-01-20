/**
 * TransformGizmo2D Types
 *
 * Type definitions for 2D transform gizmo handles, drag state, and configuration.
 * Follows the Widget3DHandles pattern adapted for DOM-based 2D manipulation.
 */

// ============================================================================
// RESIZE MODE
// ============================================================================

/**
 * Resize mode determines how edge handles behave:
 * - 'proportional': Edge handles scale both dimensions proportionally (like corners)
 * - 'crop': Edge handles only change the dimension they represent (default legacy behavior)
 */
export type ResizeMode = 'proportional' | 'crop';

// ============================================================================
// HANDLE TYPES
// ============================================================================

/** Types of handles available on the gizmo */
export type HandleType =
  | 'corner-nw' | 'corner-ne' | 'corner-sw' | 'corner-se'  // Corner resize handles
  | 'edge-n' | 'edge-e' | 'edge-s' | 'edge-w'               // Edge resize handles
  | 'rotate';                                                 // Rotation handle

/** Handle position in screen coordinates */
export interface HandlePosition {
  x: number;
  y: number;
}

/** Corner handle configuration */
export interface CornerConfig {
  type: HandleType;
  position: HandlePosition;
  cursor: string;
}

/** Edge handle configuration */
export interface EdgeConfig {
  type: HandleType;
  position: HandlePosition;
  orientation: 'horizontal' | 'vertical';
  cursor: string;
}

// ============================================================================
// DRAG STATE
// ============================================================================

/** Current drag operation state */
export interface DragState {
  /** Starting mouse/touch position */
  startPoint: { x: number; y: number } | null;
  /** Initial widget bounds when drag started */
  initialBounds: {
    x: number;
    y: number;
    width: number;
    height: number;
  } | null;
  /** Initial rotation when drag started */
  initialRotation: number;
  /** Widget aspect ratio for locked resizing */
  aspectRatio: number;
  /** Which handle is being dragged */
  handleType: HandleType | null;
}

/** Manipulation state for the entire gizmo */
export interface ManipulationState {
  /** Currently active handle being dragged */
  activeHandle: HandleType | null;
  /** Is any handle being hovered */
  isHovering: boolean;
  /** Did the last operation snap to grid/angle */
  isSnapped: boolean;
  /** Is shift key held (for constrained operations) */
  shiftHeld: boolean;
}

// ============================================================================
// COMPONENT PROPS
// ============================================================================

/** Main TransformGizmo2D component props */
export interface TransformGizmo2DProps {
  /** Widget instance ID */
  widgetId: string;
  /** Current bounds of the widget */
  bounds: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  /** Current rotation in degrees */
  rotation: number;
  /** Whether the widget is selected (gizmo visible) */
  selected: boolean;
  /** Whether interaction is allowed */
  interactive?: boolean;
  /** Accent color for visual feedback */
  accentColor?: string;
  /** Enable grid snapping */
  snapToGrid?: boolean;
  /** Grid size in pixels */
  gridSize?: number;
  /** Enable angle snapping */
  snapAngles?: boolean;
  /** Angle snap increment in degrees */
  snapAngleIncrement?: number;
  /** Lock aspect ratio during resize */
  lockAspectRatio?: boolean;
  /**
   * Resize mode for edge handles:
   * - 'proportional': Scales both dimensions (default)
   * - 'crop': Only changes the edge dimension
   */
  resizeMode?: ResizeMode;

  // Callbacks
  /** Called when resize starts */
  onResizeStart?: (handle: HandleType) => void;
  /** Called during resize with new dimensions */
  onResize?: (width: number, height: number, deltaX: number, deltaY: number, handle: HandleType) => void;
  /** Called when resize ends */
  onResizeEnd?: () => void;
  /** Called when rotation starts */
  onRotateStart?: () => void;
  /** Called during rotation with delta angle in degrees */
  onRotate?: (angle: number) => void;
  /** Called when rotation ends */
  onRotateEnd?: () => void;
  /** Called to toggle aspect ratio lock */
  onToggleAspectLock?: () => void;
}

/** Corner handle component props */
export interface CornerHandleProps {
  /** Handle type (which corner) */
  type: HandleType;
  /** Position in parent coordinates */
  position: HandlePosition;
  /** Color when not active */
  color: string;
  /** Color when active/hovered */
  accentColor: string;
  /** Cursor style when hovering */
  cursor: string;
  /** Whether this handle is currently being dragged */
  active?: boolean;
  /** Called when drag starts */
  onDragStart: (type: HandleType, point: { x: number; y: number }) => void;
  /** Called during drag */
  onDrag: (point: { x: number; y: number }) => void;
  /** Called when drag ends */
  onDragEnd: () => void;
  /** Called when hover state changes */
  onHover: (hovered: boolean) => void;
  /** Called on double-click */
  onDoubleClick?: () => void;
}

/** Edge handle component props */
export interface EdgeHandleProps {
  /** Handle type (which edge) */
  type: HandleType;
  /** Position in parent coordinates */
  position: HandlePosition;
  /** Handle orientation */
  orientation: 'horizontal' | 'vertical';
  /** Color when not active */
  color: string;
  /** Color when active/hovered */
  accentColor: string;
  /** Cursor style when hovering */
  cursor: string;
  /** Whether this handle is currently being dragged */
  active?: boolean;
  /** Called when drag starts */
  onDragStart: (type: HandleType, point: { x: number; y: number }) => void;
  /** Called during drag */
  onDrag: (point: { x: number; y: number }) => void;
  /** Called when drag ends */
  onDragEnd: () => void;
  /** Called when hover state changes */
  onHover: (hovered: boolean) => void;
}

/** Rotation handle component props */
export interface RotationHandleProps {
  /** Position in parent coordinates */
  position: HandlePosition;
  /** Current rotation in degrees */
  currentRotation: number;
  /** Color when not active */
  color: string;
  /** Color when active/hovered */
  accentColor: string;
  /** Whether angle snapping is enabled */
  snapEnabled?: boolean;
  /** Angle snap increment in degrees */
  snapIncrement?: number;
  /** Whether this handle is currently being dragged */
  active?: boolean;
  /** Called when drag starts */
  onDragStart: (point: { x: number; y: number }) => void;
  /** Called during drag with angle delta */
  onDrag: (point: { x: number; y: number }) => void;
  /** Called when drag ends */
  onDragEnd: () => void;
  /** Called when hover state changes */
  onHover: (hovered: boolean) => void;
}

// ============================================================================
// CONSTANTS
// ============================================================================

export const GIZMO_CONSTANTS = {
  /** Handle size in pixels */
  HANDLE_SIZE: 10,
  /** Edge handle length in pixels */
  EDGE_HANDLE_LENGTH: 24,
  /** Edge handle thickness in pixels */
  EDGE_HANDLE_THICKNESS: 6,
  /** Rotation handle offset from top edge */
  ROTATION_OFFSET: 30,
  /** Rotation handle radius */
  ROTATION_HANDLE_SIZE: 12,
  /** Minimum widget size in pixels */
  MIN_SIZE: 20,
  /** Maximum widget size in pixels */
  MAX_SIZE: 10000,
  /** Selection border width */
  BORDER_WIDTH: 2,
  /** Grid snap threshold in pixels */
  SNAP_THRESHOLD: 8,
  /** Angle snap threshold in degrees */
  ANGLE_SNAP_THRESHOLD: 5,
};

/** Cursor styles for each handle type */
export const HANDLE_CURSORS: Record<HandleType, string> = {
  'corner-nw': 'nwse-resize',
  'corner-ne': 'nesw-resize',
  'corner-sw': 'nesw-resize',
  'corner-se': 'nwse-resize',
  'edge-n': 'ns-resize',
  'edge-s': 'ns-resize',
  'edge-e': 'ew-resize',
  'edge-w': 'ew-resize',
  'rotate': 'grab',
};
