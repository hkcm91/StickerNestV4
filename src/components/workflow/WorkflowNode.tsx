/**
 * StickerNest v2 - Workflow Node
 *
 * Individual automation node with:
 * - Draggable positioning
 * - Input/output ports
 * - Category-based coloring
 * - Execution state visualization
 */

import React, { useRef, useState, useCallback } from 'react';
import { useWorkflowStore } from '../../state/useWorkflowStore';
import { SNIcon } from '../../shared-ui/SNIcon';
import type { WorkflowNode as WorkflowNodeType, WorkflowPosition, WorkflowNodeCategory } from '../../types/workflow';

// ============================================================================
// Constants
// ============================================================================

/** Colors for node categories */
const CATEGORY_COLORS: Record<WorkflowNodeCategory, { bg: string; border: string; accent: string }> = {
  trigger: { bg: '#1a2e1a', border: '#22c55e', accent: '#4ade80' },
  action: { bg: '#1a1a2e', border: '#3b82f6', accent: '#60a5fa' },
  condition: { bg: '#2e2a1a', border: '#eab308', accent: '#facc15' },
  transform: { bg: '#2e1a2e', border: '#a855f7', accent: '#c084fc' },
  loop: { bg: '#2e1a1a', border: '#ef4444', accent: '#f87171' },
  utility: { bg: '#1a2e2e', border: '#06b6d4', accent: '#22d3ee' },
  integration: { bg: '#1f1f1f', border: '#6b7280', accent: '#9ca3af' },
  widget: { bg: '#1a1a2e', border: '#8b5cf6', accent: '#a78bfa' },
  ai: { bg: '#2e1a2a', border: '#ec4899', accent: '#f472b6' },
  custom: { bg: '#1f1f1f', border: '#71717a', accent: '#a1a1aa' },
};

/** Icons for node categories */
const CATEGORY_ICONS: Record<WorkflowNodeCategory, string> = {
  trigger: 'zap',
  action: 'play',
  condition: 'git-branch',
  transform: 'shuffle',
  loop: 'repeat',
  utility: 'tool',
  integration: 'plug',
  widget: 'widget',
  ai: 'sparkles',
  custom: 'code',
};

// ============================================================================
// Types
// ============================================================================

interface WorkflowNodeProps {
  node: WorkflowNodeType;
  isSelected: boolean;
  isExecuting: boolean;
  zoom: number;
  onSelect: (additive: boolean) => void;
  onMove: (position: WorkflowPosition) => void;
  onDoubleClick: () => void;
}

// ============================================================================
// Component
// ============================================================================

export const WorkflowNode: React.FC<WorkflowNodeProps> = ({
  node,
  isSelected,
  isExecuting,
  zoom,
  onSelect,
  onMove,
  onDoubleClick,
}) => {
  const nodeRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState<WorkflowPosition>({ x: 0, y: 0 });

  const colors = CATEGORY_COLORS[node.category];
  const icon = node.icon || CATEGORY_ICONS[node.category];

  // Start connection drag
  const startConnectionDrag = useWorkflowStore((s) => s.startConnectionDrag);
  const endConnectionDrag = useWorkflowStore((s) => s.endConnectionDrag);

  // Drag handlers
  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (e.button !== 0) return;
      e.stopPropagation();

      // Select node
      onSelect(e.shiftKey || e.ctrlKey || e.metaKey);

      // Start dragging
      setIsDragging(true);
      setDragOffset({
        x: e.clientX / zoom - node.position.x,
        y: e.clientY / zoom - node.position.y,
      });
    },
    [node.position, zoom, onSelect]
  );

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!isDragging) return;

      const newX = e.clientX / zoom - dragOffset.x;
      const newY = e.clientY / zoom - dragOffset.y;
      onMove({ x: newX, y: newY });
    },
    [isDragging, dragOffset, zoom, onMove]
  );

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
  }, []);

  // Attach global mouse events for dragging
  React.useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging, handleMouseMove, handleMouseUp]);

  // Port click handler
  const handlePortMouseDown = useCallback(
    (e: React.MouseEvent, portId: string, direction: 'input' | 'output') => {
      e.stopPropagation();
      startConnectionDrag(node.id, portId, direction);
    },
    [node.id, startConnectionDrag]
  );

  const handlePortMouseUp = useCallback(
    (e: React.MouseEvent, portId: string) => {
      e.stopPropagation();
      endConnectionDrag(node.id, portId);
    },
    [node.id, endConnectionDrag]
  );

  // Status indicator
  const getStatusColor = () => {
    if (isExecuting) return '#22c55e';
    switch (node.state?.status) {
      case 'success':
        return '#22c55e';
      case 'error':
        return '#ef4444';
      case 'waiting':
        return '#eab308';
      default:
        return 'transparent';
    }
  };

  return (
    <div
      ref={nodeRef}
      className="workflow-node"
      style={{
        position: 'absolute',
        left: node.position.x,
        top: node.position.y,
        width: 200,
        minHeight: 60,
        background: colors.bg,
        border: `2px solid ${isSelected ? colors.accent : colors.border}`,
        borderRadius: 8,
        boxShadow: isSelected
          ? `0 0 0 2px ${colors.accent}40, 0 4px 12px rgba(0,0,0,0.3)`
          : '0 2px 8px rgba(0,0,0,0.2)',
        cursor: isDragging ? 'grabbing' : 'grab',
        opacity: node.disabled ? 0.5 : 1,
        transition: isDragging ? 'none' : 'box-shadow 0.15s, border-color 0.15s',
        userSelect: 'none',
      }}
      onMouseDown={handleMouseDown}
      onDoubleClick={(e) => {
        e.stopPropagation();
        onDoubleClick();
      }}
    >
      {/* Execution pulse animation */}
      {isExecuting && (
        <div
          style={{
            position: 'absolute',
            inset: -4,
            border: `2px solid ${colors.accent}`,
            borderRadius: 10,
            animation: 'pulse 1s ease-in-out infinite',
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '8px 12px',
          borderBottom: `1px solid ${colors.border}40`,
        }}
      >
        <div
          style={{
            width: 24,
            height: 24,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: `${colors.accent}20`,
            borderRadius: 4,
            color: colors.accent,
          }}
        >
          <SNIcon name={icon} size="sm" />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: 'var(--sn-text-primary)',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {node.label}
          </div>
          <div
            style={{
              fontSize: 10,
              color: 'var(--sn-text-tertiary)',
              textTransform: 'capitalize',
            }}
          >
            {node.category}
          </div>
        </div>

        {/* Status indicator */}
        <div
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: getStatusColor(),
            boxShadow: getStatusColor() !== 'transparent' ? `0 0 8px ${getStatusColor()}` : 'none',
          }}
        />
      </div>

      {/* Ports */}
      <div style={{ padding: '8px 0' }}>
        {/* Input ports */}
        {node.inputs.map((port, index) => (
          <div
            key={port.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              padding: '4px 12px',
              fontSize: 10,
              color: 'var(--sn-text-secondary)',
            }}
          >
            <div
              className="workflow-port workflow-port-input"
              style={{
                position: 'absolute',
                left: -6,
                width: 12,
                height: 12,
                borderRadius: '50%',
                background: 'var(--sn-bg-primary)',
                border: `2px solid ${colors.border}`,
                cursor: 'crosshair',
                transition: 'transform 0.1s, background 0.1s',
              }}
              onMouseDown={(e) => handlePortMouseDown(e, port.id, 'input')}
              onMouseUp={(e) => handlePortMouseUp(e, port.id)}
              onMouseEnter={(e) => {
                (e.target as HTMLElement).style.transform = 'scale(1.3)';
                (e.target as HTMLElement).style.background = colors.accent;
              }}
              onMouseLeave={(e) => {
                (e.target as HTMLElement).style.transform = 'scale(1)';
                (e.target as HTMLElement).style.background = 'var(--sn-bg-primary)';
              }}
            />
            <span style={{ marginLeft: 8 }}>{port.name}</span>
            {port.required && (
              <span style={{ color: '#ef4444', marginLeft: 2 }}>*</span>
            )}
          </div>
        ))}

        {/* Output ports */}
        {node.outputs.map((port, index) => (
          <div
            key={port.id}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              padding: '4px 12px',
              fontSize: 10,
              color: 'var(--sn-text-secondary)',
            }}
          >
            <span style={{ marginRight: 8 }}>{port.name}</span>
            <div
              className="workflow-port workflow-port-output"
              style={{
                position: 'absolute',
                right: -6,
                width: 12,
                height: 12,
                borderRadius: '50%',
                background: 'var(--sn-bg-primary)',
                border: `2px solid ${colors.border}`,
                cursor: 'crosshair',
                transition: 'transform 0.1s, background 0.1s',
              }}
              onMouseDown={(e) => handlePortMouseDown(e, port.id, 'output')}
              onMouseUp={(e) => handlePortMouseUp(e, port.id)}
              onMouseEnter={(e) => {
                (e.target as HTMLElement).style.transform = 'scale(1.3)';
                (e.target as HTMLElement).style.background = colors.accent;
              }}
              onMouseLeave={(e) => {
                (e.target as HTMLElement).style.transform = 'scale(1)';
                (e.target as HTMLElement).style.background = 'var(--sn-bg-primary)';
              }}
            />
          </div>
        ))}
      </div>

      {/* Description preview */}
      {node.description && (
        <div
          style={{
            padding: '4px 12px 8px',
            fontSize: 10,
            color: 'var(--sn-text-tertiary)',
            borderTop: `1px solid ${colors.border}20`,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {node.description}
        </div>
      )}

      {/* Disabled overlay */}
      {node.disabled && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(0,0,0,0.3)',
            borderRadius: 6,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--sn-text-tertiary)',
          }}
        >
          <SNIcon name="ban" size="sm" />
        </div>
      )}

      {/* Pulse animation keyframes */}
      <style>
        {`
          @keyframes pulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.5; }
          }
        `}
      </style>
    </div>
  );
};

export default WorkflowNode;
