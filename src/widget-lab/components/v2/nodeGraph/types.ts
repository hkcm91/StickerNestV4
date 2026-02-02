/**
 * StickerNest Widget Lab - Node Graph Types
 *
 * Type definitions for the node graph visualization system.
 */

import type { PlannedNodeStatus } from '../../../../types/widgetLabExtended';
import type { PortDataType } from '../../../theme';

// =============================================================================
// CONSTANTS
// =============================================================================

export const GRID_SIZE = 20; // Grid size in pixels for snap-to-grid functionality

// =============================================================================
// GRAPH NODE TYPES
// =============================================================================

export interface GraphNode {
  id: string;
  type: 'canvas' | 'widget' | 'section' | 'planned';
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  expanded: boolean;
  parentId?: string;
  data?: any;
  sections?: GraphSection[];
  // Port data types and connection status
  inputDataType?: PortDataType;
  outputDataType?: PortDataType;
  inputConnected?: boolean;
  outputConnected?: boolean;
  // Planned node specific
  plannedStatus?: PlannedNodeStatus;
  plannedDescription?: string;
  plannedCategory?: string;
}

export interface GraphSection {
  id: string;
  label: string;
  icon: string;
  items: GraphSectionItem[];
  expanded: boolean;
}

export interface GraphSectionItem {
  id: string;
  label: string;
  value?: string;
  status?: 'valid' | 'warning' | 'error';
  connected?: boolean;
}

export interface GraphConnection {
  id: string;
  from: { nodeId: string; portId: string };
  to: { nodeId: string; portId: string };
  type: 'binding' | 'event' | 'output' | 'planned' | 'pipeline';
  active?: boolean;
  isPlanned?: boolean;
}

// =============================================================================
// SELECTION & DRAG TYPES
// =============================================================================

/** Selection box rectangle in graph coordinates */
export interface SelectionBox {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

/** Dragging state - supports pan, node drag, connection, and box selection */
export interface DragState {
  type: 'pan' | 'node' | 'connection' | 'selection';
  nodeId?: string;
  startPosition?: { x: number; y: number };
  currentPosition?: { x: number; y: number };
  fromPort?: { nodeId: string; portId: string; x: number; y: number };
  /** Screen coordinates for selection box start */
  selectionStart?: { x: number; y: number };
}

// =============================================================================
// PORT TYPES
// =============================================================================

export interface HoveredPort {
  nodeId: string;
  portId: string;
  type: 'input' | 'output';
}

// =============================================================================
// VALIDATION TYPES
// =============================================================================

export interface ConnectionValidationResult {
  valid: boolean;
  message?: string;
}

// =============================================================================
// MAGNETIC SNAP TYPES
// =============================================================================

/** State of magnetic snap during connection drag */
export interface MagneticSnapState {
  /** Target port being snapped to, if any */
  targetPort: HoveredPort | null;
  /** Distance to nearest compatible port */
  distance: number;
  /** Current magnetic phase */
  phase: 'none' | 'pull' | 'snap';
  /** Position of the target port in graph coordinates */
  portPosition: { x: number; y: number } | null;
}
