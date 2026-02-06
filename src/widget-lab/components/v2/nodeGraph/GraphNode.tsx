/**
 * StickerNest Widget Lab - Graph Node Components
 *
 * Renders individual nodes in the node graph view with activity indicators.
 */

import React, { useMemo } from 'react';
import { SNIcon } from '../../../../shared-ui/SNIcon';
import { theme } from '../../../theme';
import { Port } from './Port';
import { ProcessingGlow, ActivityBorder } from './ProcessingGlow';
import { useActivityStore } from '../../../hooks/useActivityStore';
import type { PortDataType } from '../../../theme';
import type { GraphNode, GraphSection } from './types';
import type { PlannedNodeStatus } from '../../../../types/widgetLabExtended';

// =============================================================================
// GRAPH NODE COMPONENT
// =============================================================================

export interface GraphNodeComponentProps {
  node: GraphNode;
  isSelected: boolean;
  onSelect: (e: React.MouseEvent) => void;
  onToggleExpand: () => void;
  onAddPlannedChild?: (parentId: string | null) => void;
  onDragStart?: (e: React.MouseEvent) => void;
  isDragging?: boolean;
  onPortDragStart?: (portId: string, portType: 'input' | 'output', e: React.MouseEvent) => void;
  onPortHover?: (portId: string, portType: 'input' | 'output') => void;
  onPortLeave?: () => void;
  isPortHovered?: boolean;
}

export const GraphNodeComponent: React.FC<GraphNodeComponentProps> = ({
  node,
  isSelected,
  onSelect,
  onToggleExpand,
  onAddPlannedChild,
  onDragStart,
  isDragging,
  onPortDragStart,
  onPortHover,
  onPortLeave,
  isPortHovered,
}) => {
  // Activity state from store
  const isNodeActive = useActivityStore((s) => s.isNodeActive(node.id));
  const isInputPortActive = useActivityStore((s) => s.isPortActive(node.id, 'in', 600));
  const isOutputPortActive = useActivityStore((s) => s.isPortActive(node.id, 'out', 600));

  // Determine activity type for border animation
  const activityType = useMemo(() => {
    if (isNodeActive) return 'processing';
    if (isInputPortActive) return 'receiving';
    if (isOutputPortActive) return 'sending';
    return 'processing';
  }, [isNodeActive, isInputPortActive, isOutputPortActive]);

  const hasActivity = isNodeActive || isInputPortActive || isOutputPortActive;

  const getNodeStyle = (): React.CSSProperties => {
    const baseStyle: React.CSSProperties = {
      position: 'absolute',
      left: node.x,
      top: node.y,
      width: node.width,
      background: theme.bg.secondary,
      border: `2px solid ${isSelected ? theme.accentPurple : theme.border}`,
      borderRadius: 12,
      boxShadow: isSelected
        ? `0 0 0 3px ${theme.accentPurple}40, 0 4px 16px rgba(0, 0, 0, 0.3)`
        : isDragging
          ? `0 0 0 2px ${theme.accentPurple}60, 0 8px 24px rgba(0, 0, 0, 0.4)`
          : '0 4px 16px rgba(0, 0, 0, 0.2)',
      overflow: 'hidden',
      cursor: isDragging ? 'grabbing' : 'grab',
      transition: isDragging ? 'none' : 'box-shadow 0.15s, border-color 0.15s',
      zIndex: isDragging ? 1000 : isSelected ? 2 : 1,
      userSelect: 'none',
    };

    if (node.type === 'canvas') {
      return {
        ...baseStyle,
        background: 'linear-gradient(135deg, #1e3a5f 0%, #2d4a6f 100%)',
      };
    }

    return baseStyle;
  };

  return (
    <ProcessingGlow isProcessing={isNodeActive}>
      <div
        style={getNodeStyle()}
        onClick={onSelect}
        className={hasActivity ? 'sn-node-active' : ''}
      >
        {/* Activity Border Overlay */}
        {hasActivity && (
          <ActivityBorder
            width={node.width}
            height={node.height}
            borderRadius={12}
            isActive={hasActivity}
            activityType={activityType as 'processing' | 'receiving' | 'sending' | 'error'}
          />
        )}

        {/* Header - Drag Handle */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '10px 12px',
          background: node.type === 'canvas'
            ? 'rgba(255, 255, 255, 0.1)'
            : theme.bg.tertiary,
          borderBottom: node.sections ? `1px solid ${theme.border}` : undefined,
          cursor: isDragging ? 'grabbing' : 'grab',
        }}
        onMouseDown={(e) => {
          e.stopPropagation();
          onDragStart?.(e);
        }}
      >
        {/* Icon */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 24,
          height: 24,
          borderRadius: 6,
          background: node.type === 'canvas'
            ? 'rgba(255, 255, 255, 0.15)'
            : theme.accentPurpleMuted,
        }}>
          <SNIcon
            name={node.type === 'canvas' ? 'layout' : 'widget'}
            size="sm"
          />
        </div>

        {/* Label */}
        <span style={{
          flex: 1,
          fontSize: 13,
          fontWeight: 500,
          color: theme.text.primary,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}>
          {node.label}
        </span>

        {/* Selection indicator for multi-select */}
        {isSelected && (
          <div style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: theme.accentPurple,
            flexShrink: 0,
          }} />
        )}

        {/* Expand Toggle */}
        {node.sections && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleExpand();
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 20,
              height: 20,
              padding: 0,
              background: 'transparent',
              border: 'none',
              color: theme.text.tertiary,
              cursor: 'pointer',
              transform: node.expanded ? 'rotate(180deg)' : 'none',
              transition: 'transform 0.15s',
            }}
          >
            <SNIcon name="chevronDown" size="xs" />
          </button>
        )}
      </div>

      {/* UI Layer indicator */}
      {node.type === 'widget' && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 12px',
          borderBottom: `1px solid ${theme.border}`,
          fontSize: 11,
          color: theme.text.tertiary,
        }}>
          <SNIcon name="layout" size="xs" />
          UI Layer
        </div>
      )}

      {/* Sections */}
      {node.expanded && node.sections?.map(section => (
        <NodeSection key={section.id} section={section} />
      ))}

      {/* Connection Ports */}
      {node.type !== 'canvas' && (
        <>
          {/* Input Port */}
          <Port
            nodeId={node.id}
            portId="in"
            direction="input"
            dataType={(node.inputDataType as PortDataType) || 'any'}
            isConnected={!!node.inputConnected}
            onDragStart={(e) => onPortDragStart?.('in', 'input', e)}
            onHover={() => onPortHover?.('in', 'input')}
            onLeave={() => onPortLeave?.()}
          />
          {/* Output Port */}
          <Port
            nodeId={node.id}
            portId="out"
            direction="output"
            dataType={(node.outputDataType as PortDataType) || 'any'}
            isConnected={!!node.outputConnected}
            onDragStart={(e) => onPortDragStart?.('out', 'output', e)}
            onHover={() => onPortHover?.('out', 'output')}
            onLeave={() => onPortLeave?.()}
          />
        </>
      )}

      {/* Canvas Output Port */}
      {node.type === 'canvas' && (
        <Port
          nodeId={node.id}
          portId="out"
          direction="output"
          dataType="any"
          isConnected={!!node.outputConnected}
          onDragStart={(e) => onPortDragStart?.('out', 'output', e)}
          onHover={() => onPortHover?.('out', 'output')}
          onLeave={() => onPortLeave?.()}
          style={{ top: '50%', transform: 'translateY(-50%)' }}
        />
      )}
      </div>
    </ProcessingGlow>
  );
};

// =============================================================================
// NODE SECTION
// =============================================================================

interface NodeSectionProps {
  section: GraphSection;
}

const NodeSection: React.FC<NodeSectionProps> = ({ section }) => (
  <div>
    {/* Section Header */}
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        padding: '8px 12px',
        background: 'rgba(139, 92, 246, 0.08)',
        borderBottom: `1px solid ${theme.border}`,
      }}
    >
      <SNIcon name={section.icon as any} size="sm" />
      <span style={{
        flex: 1,
        fontSize: 12,
        fontWeight: 500,
        color: theme.text.primary,
      }}>
        {section.label}
      </span>
    </div>

    {/* Section Items */}
    {section.items.map(item => (
      <div
        key={item.id}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '6px 12px 6px 24px',
          borderBottom: `1px solid ${theme.border}`,
        }}
      >
        <SNIcon
          name={item.connected ? 'arrowRight' : 'arrowRight'}
          size="xs"
          style={{ color: theme.text.tertiary }}
        />
        <span style={{
          fontSize: 11,
          color: theme.text.secondary,
        }}>
          {item.label}
        </span>
        {item.status === 'warning' && (
          <SNIcon name="alertTriangle" size="xs" style={{ color: theme.warning }} />
        )}
        {item.value && (
          <span style={{
            marginLeft: 'auto',
            fontSize: 11,
            color: item.status === 'warning' ? theme.warning : theme.text.tertiary,
          }}>
            {item.value}
          </span>
        )}
        {item.connected && (
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: theme.warning,
              marginLeft: item.value ? 8 : 'auto',
            }}
          />
        )}
      </div>
    ))}
  </div>
);

// =============================================================================
// PLANNED NODE COMPONENT
// =============================================================================

export interface PlannedGraphNodeComponentProps {
  node: GraphNode;
  isSelected: boolean;
  onSelect: () => void;
  onGenerate?: () => void;
  onConfirm?: () => void;
  onDragStart?: (e: React.MouseEvent) => void;
  isDragging?: boolean;
  onPortDragStart?: (portId: string, portType: 'input' | 'output', e: React.MouseEvent) => void;
  onPortHover?: (portId: string, portType: 'input' | 'output') => void;
  onPortLeave?: () => void;
  isPortHovered?: boolean;
}

const getStatusColor = (status?: PlannedNodeStatus) => {
  switch (status) {
    case 'empty': return theme.text.tertiary;
    case 'described': return theme.warning;
    case 'generating': return theme.accentPurple;
    case 'generated': return theme.success;
    case 'confirmed': return '#10B981';
    case 'error': return theme.error;
    default: return theme.text.tertiary;
  }
};

const getStatusLabel = (status?: PlannedNodeStatus) => {
  switch (status) {
    case 'empty': return 'Empty';
    case 'described': return 'Ready';
    case 'generating': return 'Generating...';
    case 'generated': return 'Generated';
    case 'confirmed': return 'Confirmed';
    case 'error': return 'Error';
    default: return 'Unknown';
  }
};

export const PlannedGraphNodeComponent: React.FC<PlannedGraphNodeComponentProps> = ({
  node,
  isSelected,
  onSelect,
  onGenerate,
  onConfirm,
  onDragStart,
  isDragging,
  onPortDragStart,
  onPortHover,
  onPortLeave,
  isPortHovered,
}) => {
  const statusColor = getStatusColor(node.plannedStatus);
  const canGenerate = node.plannedStatus === 'described';
  const canConfirm = node.plannedStatus === 'generated';

  return (
    <div
      style={{
        position: 'absolute',
        left: node.x,
        top: node.y,
        width: node.width,
        minHeight: node.height,
        background: 'linear-gradient(135deg, rgba(251, 191, 36, 0.08) 0%, rgba(251, 191, 36, 0.04) 100%)',
        border: `2px dashed ${isSelected ? theme.warning : 'rgba(251, 191, 36, 0.4)'}`,
        borderRadius: 12,
        boxShadow: isSelected
          ? `0 0 0 2px rgba(251, 191, 36, 0.3), 0 4px 16px rgba(0, 0, 0, 0.3)`
          : isDragging
            ? `0 0 0 2px rgba(251, 191, 36, 0.5), 0 8px 24px rgba(0, 0, 0, 0.4)`
            : '0 4px 16px rgba(0, 0, 0, 0.2)',
        overflow: 'hidden',
        cursor: isDragging ? 'grabbing' : 'grab',
        transition: isDragging ? 'none' : 'box-shadow 0.15s, border-color 0.15s',
        zIndex: isDragging ? 1000 : 1,
        userSelect: 'none',
      }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
    >
      {/* Header - Drag Handle */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '10px 12px',
          background: 'rgba(251, 191, 36, 0.1)',
          borderBottom: '1px dashed rgba(251, 191, 36, 0.2)',
          cursor: isDragging ? 'grabbing' : 'grab',
        }}
        onMouseDown={(e) => {
          e.stopPropagation();
          onDragStart?.(e);
        }}
      >
        {/* Icon */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 24,
          height: 24,
          borderRadius: 6,
          background: 'rgba(251, 191, 36, 0.2)',
        }}>
          <SNIcon
            name="plus"
            size="sm"
            style={{ color: theme.warning }}
          />
        </div>

        {/* Label */}
        <span style={{
          flex: 1,
          fontSize: 13,
          fontWeight: 500,
          color: theme.warning,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}>
          {node.label}
        </span>

        {/* Status Badge */}
        <span style={{
          padding: '2px 8px',
          borderRadius: 10,
          background: `${statusColor}20`,
          fontSize: 10,
          fontWeight: 500,
          color: statusColor,
          textTransform: 'uppercase',
        }}>
          {getStatusLabel(node.plannedStatus)}
        </span>
      </div>

      {/* Content */}
      <div style={{ padding: '8px 12px' }}>
        {/* Category */}
        {node.plannedCategory && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            marginBottom: 6,
            fontSize: 11,
            color: theme.text.tertiary,
          }}>
            <SNIcon name="folder" size="xs" />
            {node.plannedCategory}
          </div>
        )}

        {/* Description preview */}
        {node.plannedDescription ? (
          <p style={{
            margin: 0,
            fontSize: 11,
            color: theme.text.secondary,
            lineHeight: 1.4,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
          }}>
            {node.plannedDescription}
          </p>
        ) : (
          <p style={{
            margin: 0,
            fontSize: 11,
            color: theme.text.tertiary,
            fontStyle: 'italic',
          }}>
            No description yet...
          </p>
        )}

        {/* Generate Button */}
        {canGenerate && onGenerate && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onGenerate();
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              width: '100%',
              marginTop: 8,
              padding: '6px 12px',
              background: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)',
              border: 'none',
              borderRadius: 6,
              fontSize: 11,
              fontWeight: 500,
              color: '#fff',
              cursor: 'pointer',
              transition: 'opacity 0.15s',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.opacity = '0.9'; }}
            onMouseLeave={(e) => { e.currentTarget.style.opacity = '1'; }}
          >
            <SNIcon name="sparkles" size="xs" />
            Generate Widget
          </button>
        )}

        {/* Generating indicator */}
        {node.plannedStatus === 'generating' && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            marginTop: 8,
            padding: '6px 12px',
            background: 'rgba(139, 92, 246, 0.15)',
            borderRadius: 6,
            fontSize: 11,
            color: theme.accentPurple,
          }}>
            <div style={{
              width: 12,
              height: 12,
              border: `2px solid ${theme.accentPurple}`,
              borderTopColor: 'transparent',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite',
            }} />
            Generating...
          </div>
        )}

        {/* Add to Canvas button - shows when widget is generated */}
        {canConfirm && onConfirm && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onConfirm();
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              width: '100%',
              marginTop: 8,
              padding: '6px 12px',
              background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
              border: 'none',
              borderRadius: 6,
              fontSize: 11,
              fontWeight: 500,
              color: '#fff',
              cursor: 'pointer',
              transition: 'opacity 0.15s',
            }}
            onMouseEnter={(e) => { e.currentTarget.style.opacity = '0.9'; }}
            onMouseLeave={(e) => { e.currentTarget.style.opacity = '1'; }}
          >
            <SNIcon name="check" size="xs" />
            Add to Canvas
          </button>
        )}
      </div>

      {/* Input Port */}
      <Port
        nodeId={node.id}
        portId="in"
        direction="input"
        dataType={(node.inputDataType as PortDataType) || 'any'}
        isConnected={!!node.inputConnected}
        onDragStart={(e) => onPortDragStart?.('in', 'input', e)}
        onHover={() => onPortHover?.('in', 'input')}
        onLeave={() => onPortLeave?.()}
        style={{ top: 14 }}
      />

      {/* Output Port */}
      <Port
        nodeId={node.id}
        portId="out"
        direction="output"
        dataType={(node.outputDataType as PortDataType) || 'any'}
        isConnected={!!node.outputConnected}
        onDragStart={(e) => onPortDragStart?.('out', 'output', e)}
        onHover={() => onPortHover?.('out', 'output')}
        onLeave={() => onPortLeave?.()}
        style={{ top: 14 }}
      />
    </div>
  );
};

export default GraphNodeComponent;
