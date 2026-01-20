/**
 * Snap Utilities for TransformGizmo2D
 *
 * Grid snapping, angle snapping, and size clamping utilities.
 */

import { GIZMO_CONSTANTS } from '../types';

const { MIN_SIZE, MAX_SIZE, SNAP_THRESHOLD, ANGLE_SNAP_THRESHOLD } = GIZMO_CONSTANTS;

// ============================================================================
// GRID SNAPPING
// ============================================================================

/**
 * Apply grid snapping to a value.
 *
 * @param value - The value to snap
 * @param gridSize - Size of grid cells in pixels
 * @param threshold - Distance from grid line to trigger snap (default: SNAP_THRESHOLD)
 * @returns Object with snapped value and whether snap occurred
 */
export function applyGridSnap(
  value: number,
  gridSize: number,
  threshold: number = SNAP_THRESHOLD
): { value: number; snapped: boolean } {
  if (gridSize <= 0) {
    return { value, snapped: false };
  }

  const nearestGridLine = Math.round(value / gridSize) * gridSize;
  const distance = Math.abs(value - nearestGridLine);

  if (distance <= threshold) {
    return { value: nearestGridLine, snapped: true };
  }

  return { value, snapped: false };
}

/**
 * Snap a position to the grid.
 *
 * @param x - X coordinate
 * @param y - Y coordinate
 * @param gridSize - Size of grid cells in pixels
 * @returns Snapped position
 */
export function snapPositionToGrid(
  x: number,
  y: number,
  gridSize: number
): { x: number; y: number; snapped: boolean } {
  const snappedX = applyGridSnap(x, gridSize);
  const snappedY = applyGridSnap(y, gridSize);

  return {
    x: snappedX.value,
    y: snappedY.value,
    snapped: snappedX.snapped || snappedY.snapped,
  };
}

// ============================================================================
// ANGLE SNAPPING
// ============================================================================

/**
 * Apply angle snapping to a rotation value.
 *
 * @param angle - Angle in degrees
 * @param snapIncrement - Snap increment in degrees (e.g., 15 for 15° snapping)
 * @param threshold - Angle difference to trigger snap (default: ANGLE_SNAP_THRESHOLD)
 * @returns Object with snapped angle and whether snap occurred
 */
export function applyAngleSnap(
  angle: number,
  snapIncrement: number = 15,
  threshold: number = ANGLE_SNAP_THRESHOLD
): { angle: number; snapped: boolean } {
  if (snapIncrement <= 0) {
    return { angle, snapped: false };
  }

  // Normalize angle to 0-360 range
  const normalizedAngle = ((angle % 360) + 360) % 360;
  const nearestSnapAngle = Math.round(normalizedAngle / snapIncrement) * snapIncrement;
  const distance = Math.abs(normalizedAngle - nearestSnapAngle);

  if (distance <= threshold || distance >= (360 - threshold)) {
    return { angle: nearestSnapAngle % 360, snapped: true };
  }

  return { angle: normalizedAngle, snapped: false };
}

/**
 * Get common snap angles for visual indicators.
 *
 * @param increment - Snap increment in degrees
 * @returns Array of snap angles (0-360)
 */
export function getSnapAngles(increment: number = 15): number[] {
  const angles: number[] = [];
  for (let angle = 0; angle < 360; angle += increment) {
    angles.push(angle);
  }
  return angles;
}

// ============================================================================
// SIZE CLAMPING
// ============================================================================

/**
 * Clamp a size value to valid bounds.
 *
 * @param value - Size value to clamp
 * @param min - Minimum size (default: MIN_SIZE)
 * @param max - Maximum size (default: MAX_SIZE)
 * @returns Clamped value
 */
export function clampSize(
  value: number,
  min: number = MIN_SIZE,
  max: number = MAX_SIZE
): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Clamp both width and height.
 *
 * @param width - Width to clamp
 * @param height - Height to clamp
 * @returns Clamped dimensions
 */
export function clampDimensions(
  width: number,
  height: number
): { width: number; height: number } {
  return {
    width: clampSize(width),
    height: clampSize(height),
  };
}

// ============================================================================
// ASPECT RATIO
// ============================================================================

/**
 * Calculate new dimensions while maintaining aspect ratio.
 *
 * @param deltaX - X movement delta
 * @param deltaY - Y movement delta
 * @param initialWidth - Starting width
 * @param initialHeight - Starting height
 * @param aspectRatio - Aspect ratio to maintain (width/height)
 * @returns New dimensions maintaining aspect ratio
 */
export function calculateAspectLockedSize(
  deltaX: number,
  deltaY: number,
  initialWidth: number,
  initialHeight: number,
  aspectRatio: number
): { width: number; height: number } {
  // Use the larger delta to determine scaling
  const absX = Math.abs(deltaX);
  const absY = Math.abs(deltaY);

  let newWidth: number;
  let newHeight: number;

  if (absX >= absY) {
    // X delta is dominant - calculate height from width
    newWidth = initialWidth + deltaX;
    newHeight = newWidth / aspectRatio;
  } else {
    // Y delta is dominant - calculate width from height
    newHeight = initialHeight + deltaY;
    newWidth = newHeight * aspectRatio;
  }

  return clampDimensions(newWidth, newHeight);
}

/**
 * Calculate resize delta from handle movement.
 *
 * @param handleType - Which handle is being dragged
 * @param deltaX - X movement from start
 * @param deltaY - Y movement from start
 * @param initialWidth - Starting width
 * @param initialHeight - Starting height
 * @param proportionalEdges - If true, edge handles also scale proportionally
 * @param aspectRatio - Aspect ratio for proportional edge resize (width/height)
 * @returns New dimensions and position offsets
 */
export function calculateResizeFromHandle(
  handleType: string,
  deltaX: number,
  deltaY: number,
  initialWidth: number,
  initialHeight: number,
  proportionalEdges: boolean = false,
  aspectRatio?: number
): {
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
} {
  let width = initialWidth;
  let height = initialHeight;
  let offsetX = 0;
  let offsetY = 0;

  const ratio = aspectRatio ?? (initialWidth / initialHeight);
  const isEdge = handleType.startsWith('edge-');

  // Handle corner resizing
  switch (handleType) {
    case 'corner-se':
      width = initialWidth + deltaX;
      height = initialHeight + deltaY;
      break;
    case 'corner-sw':
      width = initialWidth - deltaX;
      height = initialHeight + deltaY;
      offsetX = deltaX;
      break;
    case 'corner-ne':
      width = initialWidth + deltaX;
      height = initialHeight - deltaY;
      offsetY = deltaY;
      break;
    case 'corner-nw':
      width = initialWidth - deltaX;
      height = initialHeight - deltaY;
      offsetX = deltaX;
      offsetY = deltaY;
      break;
    // Handle edge resizing - with proportional mode support
    case 'edge-e':
      width = initialWidth + deltaX;
      if (proportionalEdges) {
        const newHeight = width / ratio;
        // Center the height change
        const heightDiff = newHeight - initialHeight;
        height = newHeight;
        offsetY = -heightDiff / 2;
      }
      break;
    case 'edge-w':
      width = initialWidth - deltaX;
      offsetX = deltaX;
      if (proportionalEdges) {
        const newHeight = width / ratio;
        // Center the height change
        const heightDiff = newHeight - initialHeight;
        height = newHeight;
        offsetY = -heightDiff / 2;
        // Recalculate offsetX to account for the proportional width
        offsetX = initialWidth - width;
      }
      break;
    case 'edge-s':
      height = initialHeight + deltaY;
      if (proportionalEdges) {
        const newWidth = height * ratio;
        // Center the width change
        const widthDiff = newWidth - initialWidth;
        width = newWidth;
        offsetX = -widthDiff / 2;
      }
      break;
    case 'edge-n':
      height = initialHeight - deltaY;
      offsetY = deltaY;
      if (proportionalEdges) {
        const newWidth = height * ratio;
        // Center the width change
        const widthDiff = newWidth - initialWidth;
        width = newWidth;
        offsetX = -widthDiff / 2;
        // Recalculate offsetY to account for the proportional height
        offsetY = initialHeight - height;
      }
      break;
  }

  // Clamp dimensions
  const clamped = clampDimensions(width, height);

  // Adjust offsets if clamping occurred
  if (clamped.width !== width) {
    const widthDiff = width - clamped.width;
    if (handleType.includes('w') || (proportionalEdges && isEdge)) {
      // For proportional edge resize, adjust offset for centered scaling
      if (proportionalEdges && (handleType === 'edge-n' || handleType === 'edge-s')) {
        offsetX += widthDiff / 2;
      } else if (handleType.includes('w')) {
        offsetX -= widthDiff;
      }
    }
  }
  if (clamped.height !== height) {
    const heightDiff = height - clamped.height;
    if (handleType.includes('n') || (proportionalEdges && isEdge)) {
      // For proportional edge resize, adjust offset for centered scaling
      if (proportionalEdges && (handleType === 'edge-e' || handleType === 'edge-w')) {
        offsetY += heightDiff / 2;
      } else if (handleType.includes('n')) {
        offsetY -= heightDiff;
      }
    }
  }

  return {
    width: clamped.width,
    height: clamped.height,
    offsetX,
    offsetY,
  };
}

// ============================================================================
// ROTATION UTILITIES
// ============================================================================

/**
 * Calculate rotation angle from center point to cursor.
 *
 * @param centerX - Center X coordinate
 * @param centerY - Center Y coordinate
 * @param cursorX - Cursor X coordinate
 * @param cursorY - Cursor Y coordinate
 * @returns Angle in degrees (0-360)
 */
export function calculateAngleFromCenter(
  centerX: number,
  centerY: number,
  cursorX: number,
  cursorY: number
): number {
  const dx = cursorX - centerX;
  const dy = cursorY - centerY;
  const radians = Math.atan2(dy, dx);
  const degrees = radians * (180 / Math.PI);
  // Convert from standard angle (0 = right, counter-clockwise) to rotation (0 = up, clockwise)
  return ((degrees + 90) + 360) % 360;
}

/**
 * Normalize angle to 0-360 range.
 *
 * @param angle - Angle in degrees
 * @returns Normalized angle
 */
export function normalizeAngle(angle: number): number {
  return ((angle % 360) + 360) % 360;
}
