/**
 * RotationHandle - Handle for rotating widgets
 *
 * Renders a circular handle above the widget connected by a stem.
 * Supports angle snapping with visual feedback.
 */

import React, { useCallback, useState, useRef } from 'react';
import type { RotationHandleProps } from '../types';
import { GIZMO_CONSTANTS } from '../types';

const { ROTATION_HANDLE_SIZE, ROTATION_OFFSET } = GIZMO_CONSTANTS;

export function RotationHandle({
  position,
  currentRotation,
  color,
  accentColor,
  snapEnabled = true,
  snapIncrement = 15,
  active = false,
  onDragStart,
  onDrag,
  onDragEnd,
  onHover,
}: RotationHandleProps) {
  const [isHovered, setIsHovered] = useState(false);
  const isDraggingRef = useRef(false);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    isDraggingRef.current = true;
    const point = { x: e.clientX, y: e.clientY };
    onDragStart(point);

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
  }, [onDragStart, onDrag, onDragEnd]);

  const handleMouseEnter = useCallback(() => {
    setIsHovered(true);
    onHover(true);
  }, [onHover]);

  const handleMouseLeave = useCallback(() => {
    setIsHovered(false);
    onHover(false);
  }, [onHover]);

  const isActive = active || isHovered;

  // Calculate stem position (from widget center-top to rotation handle)
  const stemLength = ROTATION_OFFSET - ROTATION_HANDLE_SIZE / 2;

  return (
    <>
      {/* Stem connecting widget to rotation handle */}
      <div
        style={{
          position: 'absolute',
          left: position.x - 1,
          top: position.y + ROTATION_HANDLE_SIZE / 2,
          width: 2,
          height: stemLength,
          backgroundColor: accentColor,
          opacity: 0.5,
          pointerEvents: 'none',
          zIndex: 998,
        }}
      />

      {/* Rotation handle circle */}
      <div
        onMouseDown={handleMouseDown}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        style={{
          position: 'absolute',
          left: position.x - ROTATION_HANDLE_SIZE / 2,
          top: position.y - ROTATION_HANDLE_SIZE / 2,
          width: ROTATION_HANDLE_SIZE,
          height: ROTATION_HANDLE_SIZE,
          backgroundColor: isActive ? accentColor : color,
          border: `2px solid ${accentColor}`,
          borderRadius: '50%',
          cursor: isActive ? 'grabbing' : 'grab',
          transform: isActive ? 'scale(1.2)' : 'scale(1)',
          transition: 'transform 0.1s ease, background-color 0.1s ease',
          boxShadow: isActive
            ? `0 0 10px ${accentColor}60, 0 2px 6px rgba(0,0,0,0.25)`
            : '0 2px 4px rgba(0,0,0,0.2)',
          zIndex: 1001,
          pointerEvents: 'auto',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
        title={`Rotation: ${Math.round(currentRotation)}°${snapEnabled ? ` (snaps to ${snapIncrement}°)` : ''}`}
      >
        {/* Rotation icon (curved arrow) */}
        <svg
          width={ROTATION_HANDLE_SIZE - 4}
          height={ROTATION_HANDLE_SIZE - 4}
          viewBox="0 0 24 24"
          fill="none"
          stroke={isActive ? color : accentColor}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ opacity: 0.8 }}
        >
          <path d="M21 12a9 9 0 1 1-6.219-8.56" />
          <polyline points="21 3 21 9 15 9" />
        </svg>
      </div>

      {/* Current angle indicator when dragging */}
      {isActive && (
        <div
          style={{
            position: 'absolute',
            left: position.x + ROTATION_HANDLE_SIZE,
            top: position.y - ROTATION_HANDLE_SIZE / 2,
            backgroundColor: 'rgba(0, 0, 0, 0.8)',
            color: '#fff',
            padding: '2px 6px',
            borderRadius: 4,
            fontSize: 11,
            fontWeight: 500,
            fontFamily: 'monospace',
            whiteSpace: 'nowrap',
            zIndex: 1002,
            pointerEvents: 'none',
          }}
        >
          {Math.round(currentRotation)}°
        </div>
      )}
    </>
  );
}

export default RotationHandle;
