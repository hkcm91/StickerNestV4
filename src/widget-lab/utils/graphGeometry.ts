/**
 * StickerNest Widget Lab - Graph Geometry Utilities
 *
 * Coordinate transforms, hit testing, and geometry calculations
 * for the node graph visualization.
 */

import type { GraphNode, SelectionBox, HoveredPort } from '../components/v2/nodeGraph/types';
import { GRID_SIZE } from '../components/v2/nodeGraph/types';

// =============================================================================
// MAGNETIC SNAP CONSTANTS
// =============================================================================

/** Distance at which port starts pulling the cursor (outer ring) */
export const MAGNETIC_PULL_DISTANCE = 40;

/** Distance at which connection snaps to port center (inner ring) */
export const MAGNETIC_SNAP_DISTANCE = 16;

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

// =============================================================================
// MAGNETIC SNAP UTILITIES
// =============================================================================

/**
 * Calculate the Euclidean distance between two points
 */
export function distanceBetweenPoints(
  p1: { x: number; y: number },
  p2: { x: number; y: number }
): number {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Find the nearest compatible port to a given position
 * Returns the port info and its position, or null if none found within maxDistance
 */
export function findNearestPort(
  position: { x: number; y: number },
  nodes: GraphNode[],
  sourceNodeId: string,
  sourcePortType: 'input' | 'output',
  maxDistance: number = MAGNETIC_PULL_DISTANCE
): { port: HoveredPort; position: { x: number; y: number }; distance: number } | null {
  // When dragging from an output, we're looking for input ports, and vice versa
  const targetPortType = sourcePortType === 'output' ? 'input' : 'output';

  let nearest: { port: HoveredPort; position: { x: number; y: number }; distance: number } | null = null;
  let minDistance = maxDistance;

  for (const node of nodes) {
    // Skip source node and canvas node (which only has output ports)
    if (node.id === sourceNodeId) continue;
    if (node.type === 'canvas' && targetPortType === 'input') continue;

    // Calculate port position
    const portPos = getPortPosition(node, targetPortType);
    const distance = distanceBetweenPoints(position, portPos);

    if (distance < minDistance) {
      minDistance = distance;
      nearest = {
        port: {
          nodeId: node.id,
          portId: targetPortType === 'input' ? 'in' : 'out',
          type: targetPortType,
        },
        position: portPos,
        distance,
      };
    }
  }

  return nearest;
}

/**
 * Determine the magnetic phase based on distance
 */
export function getMagneticPhase(distance: number): 'none' | 'pull' | 'snap' {
  if (distance <= MAGNETIC_SNAP_DISTANCE) {
    return 'snap';
  } else if (distance <= MAGNETIC_PULL_DISTANCE) {
    return 'pull';
  }
  return 'none';
}

/**
 * Interpolate cursor position toward target with easing based on distance
 * Uses exponential easing for smooth, natural-feeling attraction
 */
export function interpolateMagneticPosition(
  currentPos: { x: number; y: number },
  targetPos: { x: number; y: number },
  distance: number
): { x: number; y: number } {
  const phase = getMagneticPhase(distance);

  if (phase === 'none') {
    return currentPos;
  }

  if (phase === 'snap') {
    // Full snap to target position
    return targetPos;
  }

  // Pull phase: interpolate with easing
  // Calculate interpolation factor based on distance within the pull zone
  // Closer = stronger pull (higher factor)
  const pullZoneSize = MAGNETIC_PULL_DISTANCE - MAGNETIC_SNAP_DISTANCE;
  const distanceInPullZone = distance - MAGNETIC_SNAP_DISTANCE;
  const normalizedDistance = distanceInPullZone / pullZoneSize;

  // Use exponential easing: stronger pull as we get closer
  // Factor goes from ~0.3 (far) to ~0.9 (close to snap)
  const factor = 1 - Math.pow(normalizedDistance, 2);
  const interpolationStrength = 0.3 + factor * 0.6;

  return {
    x: currentPos.x + (targetPos.x - currentPos.x) * interpolationStrength,
    y: currentPos.y + (targetPos.y - currentPos.y) * interpolationStrength,
  };
}
