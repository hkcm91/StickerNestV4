/**
 * CornerHandle - Resize handle for widget corners
 *
 * Renders a draggable square handle at widget corners for resizing.
 * Supports double-click to toggle aspect ratio lock.
 */

import React, { useCallback, useState, useRef } from 'react';
import type { CornerHandleProps } from '../types';
import { GIZMO_CONSTANTS } from '../types';

const { HANDLE_SIZE } = GIZMO_CONSTANTS;

export function CornerHandle({
  type,
  position,
  color,
  accentColor,
  cursor,
  active = false,
  onDragStart,
  onDrag,
  onDragEnd,
  onHover,
  onDoubleClick,
}: CornerHandleProps) {
  const [isHovered, setIsHovered] = useState(false);
  const isDraggingRef = useRef(false);
  const lastClickTimeRef = useRef(0);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    // Check for double-click
    const now = Date.now();
    if (now - lastClickTimeRef.current < 300) {
      onDoubleClick?.();
      lastClickTimeRef.current = 0;
      return;
    }
    lastClickTimeRef.current = now;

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
  }, [type, onDragStart, onDrag, onDragEnd, onDoubleClick]);

  const handleMouseEnter = useCallback(() => {
    setIsHovered(true);
    onHover(true);
  }, [onHover]);

  const handleMouseLeave = useCallback(() => {
    setIsHovered(false);
    onHover(false);
  }, [onHover]);

  const isActive = active || isHovered;

  return (
    <div
      onMouseDown={handleMouseDown}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      style={{
        position: 'absolute',
        left: position.x - HANDLE_SIZE / 2,
        top: position.y - HANDLE_SIZE / 2,
        width: HANDLE_SIZE,
        height: HANDLE_SIZE,
        backgroundColor: isActive ? accentColor : color,
        border: `2px solid ${accentColor}`,
        borderRadius: 2,
        cursor,
        transform: isActive ? 'scale(1.2)' : 'scale(1)',
        transition: 'transform 0.1s ease, background-color 0.1s ease',
        boxShadow: isActive
          ? `0 0 8px ${accentColor}40, 0 2px 4px rgba(0,0,0,0.2)`
          : '0 1px 3px rgba(0,0,0,0.2)',
        zIndex: 1000,
        pointerEvents: 'auto',
      }}
      title={onDoubleClick ? 'Double-click to toggle aspect lock' : undefined}
    />
  );
}

export default CornerHandle;
