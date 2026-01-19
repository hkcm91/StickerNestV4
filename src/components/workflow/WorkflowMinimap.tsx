/**
 * StickerNest v2 - Workflow Minimap
 *
 * Overview minimap showing all nodes and current viewport position.
 */

import React, { useMemo, useCallback } from 'react';
import type { WorkflowNode, WorkflowViewport, WorkflowPosition } from '../../types/workflow';

// ============================================================================
// Constants
// ============================================================================

const MINIMAP_WIDTH = 180;
const MINIMAP_HEIGHT = 120;
const NODE_COLOR = '#8b5cf6';
const VIEWPORT_COLOR = '#3b82f6';

// ============================================================================
// Types
// ============================================================================

interface WorkflowMinimapProps {
  nodes: WorkflowNode[];
  viewport: WorkflowViewport;
  onNavigate: (position: WorkflowPosition) => void;
}

// ============================================================================
// Component
// ============================================================================

export const WorkflowMinimap: React.FC<WorkflowMinimapProps> = ({
  nodes,
  viewport,
  onNavigate,
}) => {
  // Calculate bounds
  const bounds = useMemo(() => {
    if (nodes.length === 0) {
      return { minX: 0, minY: 0, maxX: 1000, maxY: 1000 };
    }

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

    nodes.forEach((node) => {
      minX = Math.min(minX, node.position.x);
      minY = Math.min(minY, node.position.y);
      maxX = Math.max(maxX, node.position.x + 200); // Node width
      maxY = Math.max(maxY, node.position.y + 100); // Approx node height
    });

    // Add padding
    const padding = 100;
    minX -= padding;
    minY -= padding;
    maxX += padding;
    maxY += padding;

    return { minX, minY, maxX, maxY };
  }, [nodes]);

  // Calculate scale
  const scale = useMemo(() => {
    const contentWidth = bounds.maxX - bounds.minX;
    const contentHeight = bounds.maxY - bounds.minY;

    const scaleX = MINIMAP_WIDTH / contentWidth;
    const scaleY = MINIMAP_HEIGHT / contentHeight;

    return Math.min(scaleX, scaleY);
  }, [bounds]);

  // Convert world position to minimap position
  const worldToMinimap = useCallback(
    (x: number, y: number): WorkflowPosition => ({
      x: (x - bounds.minX) * scale,
      y: (y - bounds.minY) * scale,
    }),
    [bounds, scale]
  );

  // Convert minimap position to world position
  const minimapToWorld = useCallback(
    (x: number, y: number): WorkflowPosition => ({
      x: x / scale + bounds.minX,
      y: y / scale + bounds.minY,
    }),
    [bounds, scale]
  );

  // Handle click to navigate
  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const worldPos = minimapToWorld(x, y);
      onNavigate(worldPos);
    },
    [minimapToWorld, onNavigate]
  );

  // Calculate viewport rectangle in minimap coordinates
  const viewportRect = useMemo(() => {
    // Assume viewport is 800x600 for now (we'd need actual container size)
    const viewportWidth = 800 / viewport.zoom;
    const viewportHeight = 600 / viewport.zoom;

    const worldX = -viewport.panX / viewport.zoom;
    const worldY = -viewport.panY / viewport.zoom;

    const pos = worldToMinimap(worldX, worldY);
    const size = {
      width: viewportWidth * scale,
      height: viewportHeight * scale,
    };

    return { x: pos.x, y: pos.y, width: size.width, height: size.height };
  }, [viewport, worldToMinimap, scale]);

  return (
    <div
      className="workflow-minimap"
      style={{
        position: 'absolute',
        bottom: 60,
        right: 16,
        width: MINIMAP_WIDTH,
        height: MINIMAP_HEIGHT,
        background: 'var(--sn-glass-bg)',
        border: '1px solid var(--sn-glass-border)',
        borderRadius: 'var(--sn-radius-md)',
        backdropFilter: 'blur(8px)',
        overflow: 'hidden',
        cursor: 'crosshair',
      }}
      onClick={handleClick}
    >
      {/* Grid pattern background */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: 'radial-gradient(circle, var(--sn-border-secondary) 1px, transparent 1px)',
          backgroundSize: `${20 * scale}px ${20 * scale}px`,
          opacity: 0.5,
        }}
      />

      {/* Nodes */}
      <svg
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
        }}
        viewBox={`0 0 ${MINIMAP_WIDTH} ${MINIMAP_HEIGHT}`}
      >
        {nodes.map((node) => {
          const pos = worldToMinimap(node.position.x, node.position.y);
          const nodeWidth = 200 * scale;
          const nodeHeight = 60 * scale;

          return (
            <rect
              key={node.id}
              x={pos.x}
              y={pos.y}
              width={Math.max(nodeWidth, 4)}
              height={Math.max(nodeHeight, 3)}
              fill={node.disabled ? 'var(--sn-text-tertiary)' : NODE_COLOR}
              rx={2}
              opacity={0.8}
            />
          );
        })}

        {/* Viewport rectangle */}
        <rect
          x={viewportRect.x}
          y={viewportRect.y}
          width={viewportRect.width}
          height={viewportRect.height}
          fill="none"
          stroke={VIEWPORT_COLOR}
          strokeWidth={2}
          strokeDasharray="4,2"
          opacity={0.8}
        />
      </svg>

      {/* Zoom indicator */}
      <div
        style={{
          position: 'absolute',
          bottom: 4,
          right: 4,
          padding: '2px 6px',
          background: 'var(--sn-bg-primary)',
          borderRadius: 'var(--sn-radius-sm)',
          fontSize: 9,
          color: 'var(--sn-text-tertiary)',
        }}
      >
        {Math.round(viewport.zoom * 100)}%
      </div>
    </div>
  );
};

export default WorkflowMinimap;
