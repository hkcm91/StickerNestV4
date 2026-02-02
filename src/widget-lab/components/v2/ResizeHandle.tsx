/**
 * ResizeHandle - Draggable divider for resizable panels
 *
 * Creates IDE-style draggable dividers between panels.
 * Supports both horizontal (column resize) and vertical (row resize) orientations.
 */

import React, { useCallback, useRef, useEffect, useState } from 'react';
import { theme } from '../../theme';

export type ResizeDirection = 'horizontal' | 'vertical';

export interface ResizeHandleProps {
  /** Direction of resize: 'horizontal' for left/right, 'vertical' for up/down */
  direction: ResizeDirection;
  /** Callback with delta movement in pixels */
  onResize: (delta: number) => void;
  /** Optional callback when resize starts */
  onResizeStart?: () => void;
  /** Optional callback when resize ends */
  onResizeEnd?: () => void;
  /** Handle thickness in pixels (default: 4) */
  size?: number;
  /** Hit area thickness for easier grabbing (default: 8) */
  hitArea?: number;
  /** Custom styles */
  style?: React.CSSProperties;
}

export const ResizeHandle: React.FC<ResizeHandleProps> = ({
  direction,
  onResize,
  onResizeStart,
  onResizeEnd,
  size = 4,
  hitArea = 8,
  style,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const startPosRef = useRef<number>(0);
  const handleRef = useRef<HTMLDivElement>(null);

  const isHorizontal = direction === 'horizontal';

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    setIsDragging(true);
    startPosRef.current = isHorizontal ? e.clientX : e.clientY;
    onResizeStart?.();
  }, [isHorizontal, onResizeStart]);

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      const currentPos = isHorizontal ? e.clientX : e.clientY;
      const delta = currentPos - startPosRef.current;

      if (delta !== 0) {
        onResize(delta);
        startPosRef.current = currentPos;
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      onResizeEnd?.();
    };

    // Add listeners to document to capture mouse events outside the handle
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    // Add cursor style to body during drag
    document.body.style.cursor = isHorizontal ? 'col-resize' : 'row-resize';
    document.body.style.userSelect = 'none';

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isDragging, isHorizontal, onResize, onResizeEnd]);

  const isActive = isDragging || isHovered;

  return (
    <div
      ref={handleRef}
      onMouseDown={handleMouseDown}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        // Positioning
        position: 'relative',
        flexShrink: 0,

        // Size based on direction
        ...(isHorizontal
          ? { width: size, height: '100%' }
          : { width: '100%', height: size }
        ),

        // Cursor
        cursor: isHorizontal ? 'col-resize' : 'row-resize',

        // Visual feedback
        background: isActive ? theme.accent : 'transparent',
        transition: isDragging ? 'none' : 'background 0.15s ease',

        // Expand hit area
        ...(isHorizontal
          ? {
              marginLeft: -(hitArea - size) / 2,
              marginRight: -(hitArea - size) / 2,
              paddingLeft: (hitArea - size) / 2,
              paddingRight: (hitArea - size) / 2,
            }
          : {
              marginTop: -(hitArea - size) / 2,
              marginBottom: -(hitArea - size) / 2,
              paddingTop: (hitArea - size) / 2,
              paddingBottom: (hitArea - size) / 2,
            }
        ),

        // Z-index to ensure it's clickable
        zIndex: 10,

        ...style,
      }}
    >
      {/* Visual handle indicator */}
      <div
        style={{
          position: 'absolute',
          ...(isHorizontal
            ? {
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                width: 2,
                height: 24,
              }
            : {
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                width: 24,
                height: 2,
              }
          ),
          background: isActive ? 'rgba(255, 255, 255, 0.8)' : 'rgba(255, 255, 255, 0.2)',
          borderRadius: 1,
          opacity: isActive ? 1 : 0,
          transition: 'opacity 0.15s ease',
        }}
      />
    </div>
  );
};

/**
 * Hook to manage panel resize state with constraints
 */
export interface UseResizableOptions {
  initialSize: number;
  minSize: number;
  maxSize: number;
  /** If true, delta is inverted (for right-side panels) */
  invertDelta?: boolean;
}

export function useResizable({
  initialSize,
  minSize,
  maxSize,
  invertDelta = false,
}: UseResizableOptions) {
  const [size, setSize] = useState(initialSize);

  const handleResize = useCallback((delta: number) => {
    setSize(prev => {
      const effectiveDelta = invertDelta ? -delta : delta;
      const newSize = prev + effectiveDelta;
      return Math.max(minSize, Math.min(maxSize, newSize));
    });
  }, [minSize, maxSize, invertDelta]);

  const resetSize = useCallback(() => {
    setSize(initialSize);
  }, [initialSize]);

  return {
    size,
    setSize,
    handleResize,
    resetSize,
  };
}

export default ResizeHandle;
