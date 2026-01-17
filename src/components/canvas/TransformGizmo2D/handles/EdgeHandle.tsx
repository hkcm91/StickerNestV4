/**
 * EdgeHandle - Resize handle for widget edges
 *
 * Renders a draggable bar handle on widget edges for one-axis resizing.
 * Hidden when aspect ratio is locked.
 */

import React, { useCallback, useState, useRef } from 'react';
import type { EdgeHandleProps } from '../types';
import { GIZMO_CONSTANTS } from '../types';

const { EDGE_HANDLE_LENGTH, EDGE_HANDLE_THICKNESS } = GIZMO_CONSTANTS;

export function EdgeHandle({
  type,
  position,
  orientation,
  color,
  accentColor,
  cursor,
  active = false,
  onDragStart,
  onDrag,
  onDragEnd,
  onHover,
}: EdgeHandleProps) {
  const [isHovered, setIsHovered] = useState(false);
  const isDraggingRef = useRef(false);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    isDraggingRef.current = true;
    const point = { x: e.clientX, y: e.clientY };
    onDragStart(type, point);

    const handleMouseMove = (moveEvent: MouseEvent) => {
      if (!isDraggingRef.current) return;
      onDrag({ x: moveEvent.clientX, y: moveEvent.clientY });
    };

    const handleMouseUp = () => {
      isDraggingRef.current = false;
      onDragEnd();
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  }, [type, onDragStart, onDrag, onDragEnd]);

  const handleMouseEnter = useCallback(() => {
    setIsHovered(true);
    onHover(true);
  }, [onHover]);

  const handleMouseLeave = useCallback(() => {
    setIsHovered(false);
    onHover(false);
  }, [onHover]);

  const isActive = active || isHovered;
  const isHorizontal = orientation === 'horizontal';

  const width = isHorizontal ? EDGE_HANDLE_LENGTH : EDGE_HANDLE_THICKNESS;
  const height = isHorizontal ? EDGE_HANDLE_THICKNESS : EDGE_HANDLE_LENGTH;

  return (
    <div
      onMouseDown={handleMouseDown}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      style={{
        position: 'absolute',
        left: position.x - width / 2,
        top: position.y - height / 2,
        width,
        height,
        backgroundColor: isActive ? accentColor : color,
        border: `1px solid ${accentColor}`,
        borderRadius: 3,
        cursor,
        transform: isActive ? 'scale(1.1)' : 'scale(1)',
        transition: 'transform 0.1s ease, background-color 0.1s ease',
        boxShadow: isActive
          ? `0 0 6px ${accentColor}40`
          : '0 1px 2px rgba(0,0,0,0.15)',
        zIndex: 999,
        pointerEvents: 'auto',
        opacity: 0.9,
      }}
    />
  );
}

export default EdgeHandle;
