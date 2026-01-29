/**
 * StickerNest v3 - Slot Overlay Component
 *
 * Renders an overlay during drag operations showing compatible targets.
 * Features:
 * - Dims incompatible slots
 * - Highlights compatible slots with green glow
 * - Shows compatibility badges (exact, coercible, lossy)
 * - Displays temporary wire from source to mouse
 *
 * @module SlotOverlay
 * @version 1.0.0
 */

import React, { useMemo } from 'react';
import { PortCompatibility, type CompatibilityResult } from '../../types/portTypes';
import { TempWire, WireContainer, getDataTypeColor } from './ConnectionWire';
import { useSlotDragContext, getCompatibilityStyle, type CompatibleTarget } from './useSlotDrag';
import { SNIcon } from '../../shared-ui/SNIcon';

// =============================================================================
// Types
// =============================================================================

export interface SlotOverlayProps {
  /** Container width for wire rendering */
  containerWidth: number;
  /** Container height for wire rendering */
  containerHeight: number;
  /** Additional class name */
  className?: string;
  /** Custom z-index */
  zIndex?: number;
}

export interface CompatibilityBadgeProps {
  /** Compatibility result to display */
  compatibility: CompatibilityResult;
  /** Position */
  x: number;
  y: number;
  /** Badge size */
  size?: 'sm' | 'md' | 'lg';
}

export interface SlotHighlightProps {
  /** Target slot information */
  target: CompatibleTarget;
  /** Whether mouse is over this target */
  isHovered?: boolean;
  /** Click handler */
  onClick?: () => void;
}

// =============================================================================
// Compatibility Badge Component
// =============================================================================

/**
 * Small badge showing compatibility level
 */
export const CompatibilityBadge: React.FC<CompatibilityBadgeProps> = ({
  compatibility,
  x,
  y,
  size = 'sm',
}) => {
  const style = getCompatibilityStyle(compatibility.level);

  const sizeMap = {
    sm: { badge: 20, icon: 12, font: 9 },
    md: { badge: 28, icon: 16, font: 11 },
    lg: { badge: 36, icon: 20, font: 13 },
  };

  const { badge, icon: iconSize, font } = sizeMap[size];

  return (
    <div
      className="compatibility-badge"
      style={{
        position: 'absolute',
        left: x - badge / 2,
        top: y - badge / 2,
        width: badge,
        height: badge,
        borderRadius: badge / 2,
        backgroundColor: style.backgroundColor,
        border: `2px solid ${style.borderColor}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: style.color,
        fontSize: font,
        fontWeight: 600,
        zIndex: 1000,
        pointerEvents: 'none',
        boxShadow: `0 2px 8px ${style.backgroundColor}`,
      }}
      title={compatibility.message}
    >
      <SNIcon name={style.icon as any} size="xs" />
    </div>
  );
};

// =============================================================================
// Slot Highlight Component
// =============================================================================

/**
 * Visual highlight for a compatible slot
 */
export const SlotHighlight: React.FC<SlotHighlightProps> = ({
  target,
  isHovered = false,
  onClick,
}) => {
  const style = getCompatibilityStyle(target.compatibility.level);

  if (!target.position) return null;

  const size = isHovered ? 56 : 48;

  return (
    <div
      className="slot-highlight"
      style={{
        position: 'absolute',
        left: target.position.x - size / 2,
        top: target.position.y - size / 2,
        width: size,
        height: size,
        borderRadius: size / 2,
        border: `3px solid ${style.borderColor}`,
        backgroundColor: style.backgroundColor,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'all 0.15s ease',
        cursor: 'pointer',
        boxShadow: isHovered
          ? `0 0 0 4px ${style.backgroundColor}, 0 4px 12px rgba(0,0,0,0.3)`
          : `0 2px 8px rgba(0,0,0,0.2)`,
        transform: isHovered ? 'scale(1.1)' : 'scale(1)',
        zIndex: isHovered ? 1001 : 1000,
      }}
      onClick={onClick}
    >
      <SNIcon name={style.icon as any} size="sm" />
    </div>
  );
};

// =============================================================================
// Incompatible Overlay
// =============================================================================

interface IncompatibleOverlayProps {
  /** Element bounds for positioning */
  bounds?: DOMRect;
}

/**
 * Dim overlay for incompatible slots
 */
export const IncompatibleSlotOverlay: React.FC<IncompatibleOverlayProps> = () => {
  return (
    <div
      className="incompatible-overlay"
      style={{
        position: 'absolute',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.4)',
        borderRadius: 'inherit',
        pointerEvents: 'none',
        zIndex: 999,
      }}
    />
  );
};

// =============================================================================
// Main Slot Overlay Component
// =============================================================================

/**
 * Full overlay shown during drag operations
 */
export const SlotOverlay: React.FC<SlotOverlayProps> = ({
  containerWidth,
  containerHeight,
  className = '',
  zIndex = 9999,
}) => {
  const {
    isDragging,
    dragSource,
    dragPosition,
    compatibleTargets,
  } = useSlotDragContext();

  // Get source position for wire rendering
  const sourcePosition = useMemo(() => {
    if (!dragSource) return null;
    return dragSource.position;
  }, [dragSource]);

  // Get data type color for wire
  const wireDataType = useMemo(() => {
    if (!dragSource) return 'any';
    return dragSource.dataTypes[0] || 'any';
  }, [dragSource]);

  // Check if drag position is over a compatible target
  const hoveredTarget = useMemo(() => {
    if (!dragPosition || !compatibleTargets.length) return null;

    for (const target of compatibleTargets) {
      if (!target.position) continue;

      const dx = dragPosition.x - target.position.x;
      const dy = dragPosition.y - target.position.y;
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance < 30) {
        return target;
      }
    }

    return null;
  }, [dragPosition, compatibleTargets]);

  if (!isDragging || !dragSource) {
    return null;
  }

  return (
    <div
      className={`slot-overlay ${className}`}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex,
        pointerEvents: 'none',
      }}
    >
      {/* Background dim layer */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.3)',
          transition: 'opacity 0.2s ease',
        }}
      />

      {/* Wire container for temporary wire */}
      <WireContainer width={containerWidth} height={containerHeight}>
        {sourcePosition && dragPosition && (
          <TempWire
            fromX={sourcePosition.x}
            fromY={sourcePosition.y}
            toX={hoveredTarget?.position?.x ?? dragPosition.x}
            toY={hoveredTarget?.position?.y ?? dragPosition.y}
            dataType={wireDataType}
            isValid={!hoveredTarget || hoveredTarget.compatibility.canConnect}
          />
        )}
      </WireContainer>

      {/* Compatible target highlights */}
      <div className="target-highlights" style={{ pointerEvents: 'auto' }}>
        {compatibleTargets.map((target) => (
          <SlotHighlight
            key={`${target.nodeId}:${target.slotId}`}
            target={target}
            isHovered={hoveredTarget?.nodeId === target.nodeId && hoveredTarget?.slotId === target.slotId}
          />
        ))}
      </div>

      {/* Drag info tooltip */}
      {dragPosition && (
        <DragInfoTooltip
          x={dragPosition.x}
          y={dragPosition.y}
          dataType={wireDataType}
          targetCount={compatibleTargets.length}
          hoveredTarget={hoveredTarget}
        />
      )}
    </div>
  );
};

// =============================================================================
// Drag Info Tooltip
// =============================================================================

interface DragInfoTooltipProps {
  x: number;
  y: number;
  dataType: string;
  targetCount: number;
  hoveredTarget: CompatibleTarget | null;
}

const DragInfoTooltip: React.FC<DragInfoTooltipProps> = ({
  x,
  y,
  dataType,
  targetCount,
  hoveredTarget,
}) => {
  const color = getDataTypeColor(dataType);

  return (
    <div
      className="drag-info-tooltip"
      style={{
        position: 'absolute',
        left: x + 20,
        top: y - 40,
        padding: '6px 12px',
        borderRadius: 8,
        backgroundColor: 'rgba(15, 23, 42, 0.95)',
        border: `1px solid ${color}`,
        color: '#f1f5f9',
        fontSize: 12,
        fontWeight: 500,
        whiteSpace: 'nowrap',
        pointerEvents: 'none',
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.4)',
        zIndex: 10000,
      }}
    >
      {hoveredTarget ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: getCompatibilityStyle(hoveredTarget.compatibility.level).color,
            }}
          />
          <span>{hoveredTarget.compatibility.message}</span>
        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: color,
            }}
          />
          <span>
            {targetCount > 0
              ? `${targetCount} compatible target${targetCount > 1 ? 's' : ''}`
              : 'No compatible targets'}
          </span>
        </div>
      )}
    </div>
  );
};

// =============================================================================
// Utility Components
// =============================================================================

/**
 * Wrapper to conditionally dim a slot based on compatibility
 */
export interface SlotCompatibilityWrapperProps {
  /** Slot node ID */
  nodeId: string;
  /** Slot ID */
  slotId: string;
  /** Children to render */
  children: React.ReactNode;
}

export const SlotCompatibilityWrapper: React.FC<SlotCompatibilityWrapperProps> = ({
  nodeId,
  slotId,
  children,
}) => {
  const { isDragging, dragSource, isCompatibleTarget } = useSlotDragContext();

  // Determine if this slot should be dimmed
  const shouldDim = useMemo(() => {
    if (!isDragging || !dragSource) return false;

    // Don't dim the source slot
    if (dragSource.nodeId === nodeId && dragSource.slotId === slotId) return false;

    // Dim if not a compatible target
    return !isCompatibleTarget(nodeId, slotId);
  }, [isDragging, dragSource, nodeId, slotId, isCompatibleTarget]);

  const isCompatible = useMemo(() => {
    if (!isDragging) return false;
    return isCompatibleTarget(nodeId, slotId);
  }, [isDragging, isCompatibleTarget, nodeId, slotId]);

  return (
    <div
      className="slot-compatibility-wrapper"
      style={{
        position: 'relative',
        opacity: shouldDim ? 0.4 : 1,
        transition: 'opacity 0.2s ease',
        outline: isCompatible ? '2px solid #22c55e' : 'none',
        outlineOffset: 2,
        borderRadius: 'inherit',
      }}
    >
      {children}
    </div>
  );
};

export default SlotOverlay;
