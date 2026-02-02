/**
 * TransformGizmo2D - Main 2D Transform Gizmo Component
 *
 * Industry-standard widget manipulation handles for 2D canvas:
 * - Corner handles for resize (8 total)
 * - Edge handles for one-axis resize (4 total)
 * - Rotation handle with angle snap
 * - Grid snapping support
 * - Aspect ratio locking
 *
 * Follows the Widget3DHandles pattern adapted for DOM rendering.
 */

import React, { useState, useCallback, useRef, useMemo, useEffect } from 'react';

// Types
import type {
  TransformGizmo2DProps,
  HandleType,
  DragState,
  ManipulationState,
  CornerConfig,
  EdgeConfig,
  ResizeMode,
} from './types';
import { GIZMO_CONSTANTS, HANDLE_CURSORS } from './types';

// Handle Components
import { CornerHandle, EdgeHandle, RotationHandle } from './handles';

// Utilities
import {
  applyGridSnap,
  applyAngleSnap,
  calculateAspectLockedSize,
  calculateResizeFromHandle,
  calculateAngleFromCenter,
  clampDimensions,
} from './utils/snapUtils';

// Store integration
import { useTransformStore } from '../../../state/useTransformStore';

const { HANDLE_SIZE, BORDER_WIDTH, ROTATION_OFFSET } = GIZMO_CONSTANTS;

export function TransformGizmo2D({
  widgetId,
  bounds,
  rotation,
  selected,
  interactive = true,
  accentColor = '#8b5cf6',
  snapToGrid = false,
  gridSize = 20,
  snapAngles = true,
  snapAngleIncrement = 15,
  lockAspectRatio = false,
  resizeMode = 'proportional',
  onResizeStart,
  onResize,
  onResizeEnd,
  onRotateStart,
  onRotate,
  onRotateEnd,
  onToggleAspectLock,
}: TransformGizmo2DProps) {
  // Manipulation state
  const [state, setState] = useState<ManipulationState>({
    activeHandle: null,
    isHovering: false,
    isSnapped: false,
    shiftHeld: false,
  });

  // Drag tracking refs
  const dragRef = useRef<DragState>({
    startPoint: null,
    initialBounds: null,
    initialRotation: rotation,
    aspectRatio: bounds.width / bounds.height,
    handleType: null,
  });

  // Note: TransformStore not currently used here - add selectors if needed later
  // const transformStore = useTransformStore();

  // Track shift key state
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        setState(s => ({ ...s, shiftHeld: true }));
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        setState(s => ({ ...s, shiftHeld: false }));
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Don't render if not selected
  if (!selected) return null;

  // Calculate handle positions
  const cornerConfigs = useMemo((): CornerConfig[] => {
    const { x, y, width, height } = bounds;
    return [
      { type: 'corner-nw', position: { x: 0, y: 0 }, cursor: HANDLE_CURSORS['corner-nw'] },
      { type: 'corner-ne', position: { x: width, y: 0 }, cursor: HANDLE_CURSORS['corner-ne'] },
      { type: 'corner-sw', position: { x: 0, y: height }, cursor: HANDLE_CURSORS['corner-sw'] },
      { type: 'corner-se', position: { x: width, y: height }, cursor: HANDLE_CURSORS['corner-se'] },
    ];
  }, [bounds.width, bounds.height]);

  const edgeConfigs = useMemo((): EdgeConfig[] => {
    const { width, height } = bounds;
    return [
      { type: 'edge-n', position: { x: width / 2, y: 0 }, orientation: 'horizontal', cursor: HANDLE_CURSORS['edge-n'] },
      { type: 'edge-s', position: { x: width / 2, y: height }, orientation: 'horizontal', cursor: HANDLE_CURSORS['edge-s'] },
      { type: 'edge-e', position: { x: width, y: height / 2 }, orientation: 'vertical', cursor: HANDLE_CURSORS['edge-e'] },
      { type: 'edge-w', position: { x: 0, y: height / 2 }, orientation: 'vertical', cursor: HANDLE_CURSORS['edge-w'] },
    ];
  }, [bounds.width, bounds.height]);

  const rotationHandlePosition = useMemo(() => ({
    x: bounds.width / 2,
    y: -ROTATION_OFFSET,
  }), [bounds.width]);

  // Widget center for rotation calculations
  const widgetCenter = useMemo(() => ({
    x: bounds.x + bounds.width / 2,
    y: bounds.y + bounds.height / 2,
  }), [bounds]);

  // ========== Resize Handlers ==========

  const handleResizeDragStart = useCallback((type: HandleType, point: { x: number; y: number }) => {
    if (!interactive) return;

    setState(s => ({ ...s, activeHandle: type }));
    dragRef.current = {
      startPoint: point,
      initialBounds: { ...bounds },
      initialRotation: rotation,
      aspectRatio: bounds.width / bounds.height,
      handleType: type,
    };
    onResizeStart?.(type);
  }, [interactive, bounds, rotation, onResizeStart]);

  const handleResizeDrag = useCallback((point: { x: number; y: number }) => {
    const { startPoint, initialBounds, handleType, aspectRatio } = dragRef.current;
    if (!startPoint || !initialBounds || !handleType) return;

    const deltaX = point.x - startPoint.x;
    const deltaY = point.y - startPoint.y;

    // Apply aspect ratio lock (from props or shift key)
    const shouldLockAspect = lockAspectRatio || state.shiftHeld;
    const isCorner = handleType.startsWith('corner');
    const isEdge = handleType.startsWith('edge-');

    // Determine if edge handles should resize proportionally
    // In 'proportional' mode (default), edge handles scale both dimensions
    // In 'crop' mode, edge handles only change one dimension
    const proportionalEdges = resizeMode === 'proportional';

    let result: {
      width: number;
      height: number;
      offsetX: number;
      offsetY: number;
    };

    if (shouldLockAspect && isCorner) {
      const { width, height } = calculateAspectLockedSize(
        deltaX,
        deltaY,
        initialBounds.width,
        initialBounds.height,
        aspectRatio
      );
      // For aspect-locked resize, calculate offsets based on handle position
      const offsetX = handleType.includes('w') ? initialBounds.width - width : 0;
      const offsetY = handleType.includes('n') ? initialBounds.height - height : 0;
      result = { width, height, offsetX, offsetY };
    } else {
      result = calculateResizeFromHandle(
        handleType,
        deltaX,
        deltaY,
        initialBounds.width,
        initialBounds.height,
        proportionalEdges && isEdge,
        aspectRatio
      );
    }

    // Apply grid snapping if enabled
    let snapped = false;
    if (snapToGrid) {
      const snappedW = applyGridSnap(result.width, gridSize);
      const snappedH = applyGridSnap(result.height, gridSize);
      if (snappedW.snapped || snappedH.snapped) {
        snapped = true;
        result.width = snappedW.value;
        result.height = snappedH.value;
      }
    }

    setState(s => ({ ...s, isSnapped: snapped }));

    // Emit resize event
    onResize?.(result.width, result.height, result.offsetX, result.offsetY, handleType);
  }, [snapToGrid, gridSize, lockAspectRatio, resizeMode, state.shiftHeld, onResize]);

  const handleResizeDragEnd = useCallback(() => {
    setState(s => ({ ...s, activeHandle: null, isSnapped: false }));
    dragRef.current.startPoint = null;
    dragRef.current.initialBounds = null;
    dragRef.current.handleType = null;
    onResizeEnd?.();
  }, [onResizeEnd]);

  // ========== Rotation Handlers ==========

  const handleRotationDragStart = useCallback((point: { x: number; y: number }) => {
    if (!interactive) return;

    setState(s => ({ ...s, activeHandle: 'rotate' }));
    dragRef.current.startPoint = point;
    dragRef.current.initialRotation = rotation;
    onRotateStart?.();
  }, [interactive, rotation, onRotateStart]);

  const handleRotationDrag = useCallback((point: { x: number; y: number }) => {
    const { initialRotation } = dragRef.current;

    // Calculate angle from widget center to cursor
    const angle = calculateAngleFromCenter(
      widgetCenter.x,
      widgetCenter.y,
      point.x,
      point.y
    );

    // Apply angle snapping if enabled (or shift held)
    let finalAngle = angle;
    let snapped = false;

    if (snapAngles || state.shiftHeld) {
      const result = applyAngleSnap(angle, snapAngleIncrement);
      finalAngle = result.angle;
      snapped = result.snapped;
    }

    setState(s => ({ ...s, isSnapped: snapped }));
    onRotate?.(finalAngle);
  }, [widgetCenter, snapAngles, snapAngleIncrement, state.shiftHeld, onRotate]);

  const handleRotationDragEnd = useCallback(() => {
    setState(s => ({ ...s, activeHandle: null, isSnapped: false }));
    dragRef.current.startPoint = null;
    onRotateEnd?.();
  }, [onRotateEnd]);

  // ========== Hover Handler ==========

  const handleHover = useCallback((hovered: boolean) => {
    setState(s => ({ ...s, isHovering: hovered }));
  }, []);

  // ========== Aspect Lock Toggle ==========

  const handleCornerDoubleClick = useCallback(() => {
    onToggleAspectLock?.();
  }, [onToggleAspectLock]);

  // Handle colors
  const handleColor = '#ffffff';

  return (
    <div
      className="transform-gizmo-2d"
      style={{
        position: 'absolute',
        left: bounds.x,
        top: bounds.y,
        width: bounds.width,
        height: bounds.height,
        transform: rotation !== 0 ? `rotate(${rotation}deg)` : undefined,
        transformOrigin: 'center center',
        pointerEvents: 'none', // Let children handle events
        zIndex: 9999,
      }}
    >
      {/* Selection border */}
      <div
        style={{
          position: 'absolute',
          inset: -BORDER_WIDTH,
          border: `${BORDER_WIDTH}px solid ${accentColor}`,
          borderRadius: 2,
          pointerEvents: 'none',
          boxShadow: state.isSnapped
            ? `0 0 12px ${accentColor}80, inset 0 0 12px ${accentColor}40`
            : `0 0 4px ${accentColor}40`,
          transition: 'box-shadow 0.15s ease',
        }}
      />

      {/* Corner handles */}
      {cornerConfigs.map((config) => (
        <CornerHandle
          key={config.type}
          type={config.type}
          position={config.position}
          color={handleColor}
          accentColor={accentColor}
          cursor={config.cursor}
          active={state.activeHandle === config.type}
          onDragStart={handleResizeDragStart}
          onDrag={handleResizeDrag}
          onDragEnd={handleResizeDragEnd}
          onHover={handleHover}
          onDoubleClick={handleCornerDoubleClick}
        />
      ))}

      {/* Edge handles (hidden when aspect locked) */}
      {!lockAspectRatio && edgeConfigs.map((config) => (
        <EdgeHandle
          key={config.type}
          type={config.type}
          position={config.position}
          orientation={config.orientation}
          color={handleColor}
          accentColor={accentColor}
          cursor={config.cursor}
          active={state.activeHandle === config.type}
          onDragStart={handleResizeDragStart}
          onDrag={handleResizeDrag}
          onDragEnd={handleResizeDragEnd}
          onHover={handleHover}
        />
      ))}

      {/* Rotation handle */}
      <RotationHandle
        position={rotationHandlePosition}
        currentRotation={rotation}
        color={handleColor}
        accentColor={accentColor}
        snapEnabled={snapAngles}
        snapIncrement={snapAngleIncrement}
        active={state.activeHandle === 'rotate'}
        onDragStart={handleRotationDragStart}
        onDrag={handleRotationDrag}
        onDragEnd={handleRotationDragEnd}
        onHover={handleHover}
      />

      {/* Size indicator when resizing */}
      {state.activeHandle && state.activeHandle !== 'rotate' && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            bottom: -28,
            transform: 'translateX(-50%)',
            backgroundColor: 'rgba(0, 0, 0, 0.85)',
            color: '#fff',
            padding: '3px 8px',
            borderRadius: 4,
            fontSize: 11,
            fontWeight: 500,
            fontFamily: 'monospace',
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
            zIndex: 10000,
          }}
        >
          {Math.round(bounds.width)} × {Math.round(bounds.height)}
        </div>
      )}

      {/* Aspect lock indicator */}
      {lockAspectRatio && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: -24,
            transform: 'translateX(-50%)',
            backgroundColor: `${accentColor}cc`,
            color: '#fff',
            padding: '2px 6px',
            borderRadius: 4,
            fontSize: 10,
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            pointerEvents: 'none',
          }}
        >
          <span>🔗</span>
          <span>Locked</span>
        </div>
      )}

      {/* Snap indicator */}
      {state.isSnapped && (
        <div
          style={{
            position: 'absolute',
            right: -40,
            top: '50%',
            transform: 'translateY(-50%)',
            backgroundColor: accentColor,
            color: '#fff',
            padding: '2px 6px',
            borderRadius: 4,
            fontSize: 10,
            fontWeight: 600,
            pointerEvents: 'none',
          }}
        >
          SNAP
        </div>
      )}
    </div>
  );
}

export default TransformGizmo2D;
