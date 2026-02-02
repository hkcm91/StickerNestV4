/**
 * StickerNest Widget Lab - Graph Geometry Utilities
 *
 * Coordinate transforms, hit testing, and geometry calculations
 * for the node graph visualization.
 */

import type { GraphNode, SelectionBox } from '../components/v2/nodeGraph/types';
import { GRID_SIZE } from '../components/v2/nodeGraph/types';

// =============================================================================
// COORDINATE TRANSFORMS
// =============================================================================

/**
 * Convert screen coordinates to graph coordinates
 */
export function screenToGraphCoords(
  screenX: number,
  screenY: number,
  container: HTMLElement | null,
  pan: { x: number; y: number },
  zoom: number
): { x: number; y: number } {
  if (!container) return { x: screenX, y: screenY };

  const rect = container.getBoundingClientRect();
  return {
    x: (screenX - rect.left - pan.x) / zoom,
    y: (screenY - rect.top - pan.y) / zoom,
  };
}

/**
 * Convert graph coordinates to screen coordinates
 */
export function graphToScreenCoords(
  graphX: number,
  graphY: number,
  pan: { x: number; y: number },
  zoom: number
): { x: number; y: number } {
  return {
    x: graphX * zoom + pan.x,
    y: graphY * zoom + pan.y,
  };
}

// =============================================================================
// SNAP TO GRID
// =============================================================================

/**
 * Snap a position to the grid if enabled
 */
export function snapPositionToGrid(
  position: { x: number; y: number },
  enabled: boolean,
  gridSize: number = GRID_SIZE
): { x: number; y: number } {
  if (!enabled) return position;
  return {
    x: Math.round(position.x / gridSize) * gridSize,
    y: Math.round(position.y / gridSize) * gridSize,
  };
}

// =============================================================================
// HIT TESTING
// =============================================================================

/**
 * Check if a node intersects with a selection box
 */
export function nodeIntersectsSelectionBox(
  node: GraphNode,
  box: SelectionBox
): boolean {
  // Normalize box coordinates (handle dragging in any direction)
  const boxLeft = Math.min(box.startX, box.endX);
  const boxRight = Math.max(box.startX, box.endX);
  const boxTop = Math.min(box.startY, box.endY);
  const boxBottom = Math.max(box.startY, box.endY);

  const nodeRight = node.x + node.width;
  const nodeBottom = node.y + node.height;

  // Check for intersection (AABB collision)
  return !(node.x > boxRight || nodeRight < boxLeft || node.y > boxBottom || nodeBottom < boxTop);
}

/**
 * Calculate selection box in screen coordinates for rendering
 */
export function getSelectionBoxScreenCoords(
  selectionBox: SelectionBox | null,
  zoom: number,
  pan: { x: number; y: number }
): { left: number; top: number; width: number; height: number } | null {
  if (!selectionBox) return null;

  // Convert graph coordinates back to screen coordinates for rendering
  const startX = selectionBox.startX * zoom + pan.x;
  const startY = selectionBox.startY * zoom + pan.y;
  const endX = selectionBox.endX * zoom + pan.x;
  const endY = selectionBox.endY * zoom + pan.y;

  return {
    left: Math.min(startX, endX),
    top: Math.min(startY, endY),
    width: Math.abs(endX - startX),
    height: Math.abs(endY - startY),
  };
}

// =============================================================================
// CONNECTION PATH CALCULATIONS
// =============================================================================

/**
 * Calculate bezier curve path for a connection between two nodes
 */
export function calculateConnectionPath(
  fromNode: GraphNode,
  toNode: GraphNode,
  controlOffset: number = 50
): string {
  const startX = fromNode.x + fromNode.width;
  const startY = fromNode.y + fromNode.height / 2;
  const endX = toNode.x;
  const endY = toNode.y + 30;

  const controlX1 = startX + controlOffset;
  const controlX2 = endX - controlOffset;

  return `M ${startX} ${startY} C ${controlX1} ${startY}, ${controlX2} ${endY}, ${endX} ${endY}`;
}

/**
 * Calculate the midpoint of a connection path (for indicators)
 */
export function getConnectionMidpoint(
  fromNode: GraphNode,
  toNode: GraphNode
): { x: number; y: number } {
  const startX = fromNode.x + fromNode.width;
  const startY = fromNode.y + fromNode.height / 2;
  const endX = toNode.x;
  const endY = toNode.y + 30;

  return {
    x: (startX + endX) / 2,
    y: (startY + endY) / 2,
  };
}

/**
 * Calculate port position on a node
 */
export function getPortPosition(
  node: GraphNode,
  portType: 'input' | 'output'
): { x: number; y: number } {
  return {
    x: portType === 'output' ? node.x + node.width : node.x,
    y: node.y + 18, // Approximate port position
  };
}
