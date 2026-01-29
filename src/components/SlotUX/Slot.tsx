/**
 * StickerNest v3 - Slot UX Component
 *
 * A slot component that can hold canvas items/widgets with visual feedback
 * for drag-and-drop interactions.
 *
 * States:
 * - empty: No item in slot, shows placeholder
 * - occupied: Contains an item
 * - highlighted: Slot is being hovered during drag
 * - drop-target: Valid drop target during drag operation
 *
 * Features:
 * - Size constraints (min/max width/height)
 * - Accepted item type filtering
 * - Visual feedback for all interaction states
 * - Smooth animations and transitions
 */

import React, { useState, useCallback, useRef, useMemo } from 'react';
import type {
  SlotDefinition,
  SlotConstraints,
  SlotType,
} from '../../types/slot';
import { canWidgetFitSlot, calculateSlotDimensions } from '../../types/slot';
import { SNIcon } from '../../shared-ui/SNIcon';

// ============================================
// Types
// ============================================

export type SlotState = 'empty' | 'occupied' | 'highlighted' | 'drop-target';

export interface SlotProps {
  /** Slot definition with constraints and type */
  definition: SlotDefinition;
  /** Current state of the slot */
  state?: SlotState;
  /** ID of the item currently in the slot */
  occupiedItemId?: string | null;
  /** Callback when an item is dropped into the slot */
  onDrop?: (itemId: string, slotId: string) => void;
  /** Callback when an item is removed from the slot */
  onRemove?: (itemId: string, slotId: string) => void;
  /** Callback when slot is clicked */
  onClick?: (slotId: string) => void;
  /** Container dimensions for constraint calculations */
  containerWidth?: number;
  containerHeight?: number;
  /** Whether the slot is disabled */
  disabled?: boolean;
  /** Custom placeholder content */
  placeholder?: React.ReactNode;
  /** Children to render when occupied */
  children?: React.ReactNode;
  /** Custom class name */
  className?: string;
  /** Custom styles */
  style?: React.CSSProperties;
  /** Accent color for highlights */
  accentColor?: string;
  /** Show slot label */
  showLabel?: boolean;
  /** Compact mode for smaller slots */
  compact?: boolean;
}

export interface DragData {
  itemId: string;
  itemType: string;
  fitsSlotTypes?: SlotType[];
  fitsSlotTags?: string[];
}

// ============================================
// Helper Functions
// ============================================

const getSlotIcon = (slotType: SlotType): string => {
  switch (slotType) {
    case 'image': return 'image';
    case 'text': return 'text';
    case 'button': return 'pointer';
    case 'data': return 'database';
    case 'custom': return 'settings';
    case 'any':
    default: return 'widget';
  }
};

const getSlotTypeLabel = (slotType: SlotType): string => {
  switch (slotType) {
    case 'image': return 'Image';
    case 'text': return 'Text';
    case 'button': return 'Button';
    case 'data': return 'Data';
    case 'custom': return 'Custom';
    case 'any':
    default: return 'Any Widget';
  }
};

// ============================================
// Slot Component
// ============================================

export const Slot: React.FC<SlotProps> = ({
  definition,
  state: externalState,
  occupiedItemId,
  onDrop,
  onRemove,
  onClick,
  containerWidth = 200,
  containerHeight = 150,
  disabled = false,
  placeholder,
  children,
  className = '',
  style,
  accentColor = '#8b5cf6',
  showLabel = true,
  compact = false,
}) => {
  // Internal state for drag interactions
  const [internalState, setInternalState] = useState<SlotState>('empty');
  const [isDragOver, setIsDragOver] = useState(false);
  const slotRef = useRef<HTMLDivElement>(null);

  // Determine actual state
  const computedState = useMemo((): SlotState => {
    if (externalState) return externalState;
    if (occupiedItemId) return 'occupied';
    if (isDragOver) return 'drop-target';
    return internalState;
  }, [externalState, occupiedItemId, isDragOver, internalState]);

  // Calculate dimensions with constraints
  const dimensions = useMemo(() => {
    return calculateSlotDimensions(
      definition.constraints || {},
      containerWidth,
      containerHeight
    );
  }, [definition.constraints, containerWidth, containerHeight]);

  // Validate if dragged item can be dropped
  const canAcceptDrop = useCallback((dragData: DragData): boolean => {
    if (disabled) return false;
    if (occupiedItemId && !definition.multiple) return false;

    return canWidgetFitSlot(
      {
        fitsSlotTypes: dragData.fitsSlotTypes,
        fitsSlotTags: dragData.fitsSlotTags,
      },
      definition
    );
  }, [disabled, occupiedItemId, definition]);

  // Drag event handlers
  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();

    try {
      const dataStr = e.dataTransfer.getData('application/json');
      if (dataStr) {
        const dragData: DragData = JSON.parse(dataStr);
        if (canAcceptDrop(dragData)) {
          setIsDragOver(true);
          setInternalState('drop-target');
        }
      } else {
        // Fallback: accept if no type data available
        setIsDragOver(true);
        setInternalState('highlighted');
      }
    } catch {
      setIsDragOver(true);
      setInternalState('highlighted');
    }
  }, [canAcceptDrop]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = isDragOver ? 'move' : 'none';
  }, [isDragOver]);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();

    // Check if we're leaving to a child element
    const relatedTarget = e.relatedTarget as Node | null;
    if (slotRef.current?.contains(relatedTarget)) return;

    setIsDragOver(false);
    setInternalState(occupiedItemId ? 'occupied' : 'empty');
  }, [occupiedItemId]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    setInternalState(occupiedItemId ? 'occupied' : 'empty');

    try {
      const dataStr = e.dataTransfer.getData('application/json');
      let itemId: string | null = null;

      if (dataStr) {
        const dragData: DragData = JSON.parse(dataStr);
        if (!canAcceptDrop(dragData)) return;
        itemId = dragData.itemId;
      } else {
        // Fallback: try plain text
        itemId = e.dataTransfer.getData('text/plain');
      }

      if (itemId && onDrop) {
        onDrop(itemId, definition.id);
      }
    } catch (err) {
      console.error('[Slot] Drop error:', err);
    }
  }, [canAcceptDrop, definition.id, onDrop, occupiedItemId]);

  // Click handler
  const handleClick = useCallback(() => {
    if (disabled) return;
    onClick?.(definition.id);
  }, [disabled, onClick, definition.id]);

  // Remove item handler
  const handleRemove = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (occupiedItemId && onRemove) {
      onRemove(occupiedItemId, definition.id);
    }
  }, [occupiedItemId, onRemove, definition.id]);

  // Style calculations
  const slotStyles = useMemo((): React.CSSProperties => {
    const baseStyles: React.CSSProperties = {
      position: 'relative',
      width: dimensions.width,
      height: dimensions.height,
      minWidth: definition.constraints?.minWidth || (compact ? 60 : 80),
      minHeight: definition.constraints?.minHeight || (compact ? 60 : 80),
      borderRadius: compact ? 8 : 12,
      transition: 'all 0.2s ease',
      cursor: disabled ? 'not-allowed' : 'pointer',
      overflow: 'hidden',
      ...style,
    };

    // State-specific styles
    switch (computedState) {
      case 'empty':
        return {
          ...baseStyles,
          background: 'rgba(30, 41, 59, 0.4)',
          border: '2px dashed rgba(148, 163, 184, 0.3)',
        };
      case 'occupied':
        return {
          ...baseStyles,
          background: 'rgba(30, 41, 59, 0.6)',
          border: `2px solid rgba(148, 163, 184, 0.2)`,
        };
      case 'highlighted':
        return {
          ...baseStyles,
          background: 'rgba(139, 92, 246, 0.1)',
          border: `2px dashed ${accentColor}`,
          boxShadow: `0 0 0 4px rgba(139, 92, 246, 0.1)`,
        };
      case 'drop-target':
        return {
          ...baseStyles,
          background: `rgba(139, 92, 246, 0.15)`,
          border: `2px solid ${accentColor}`,
          boxShadow: `0 0 0 4px rgba(139, 92, 246, 0.2), inset 0 0 20px rgba(139, 92, 246, 0.1)`,
          transform: 'scale(1.02)',
        };
      default:
        return baseStyles;
    }
  }, [dimensions, definition.constraints, compact, style, computedState, disabled, accentColor]);

  return (
    <div
      ref={slotRef}
      className={`sn-slot sn-slot--${computedState} ${className}`}
      style={slotStyles}
      onClick={handleClick}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      data-slot-id={definition.id}
      data-slot-state={computedState}
      data-slot-type={definition.type}
      role="region"
      aria-label={`Slot: ${definition.name}`}
    >
      {/* Content */}
      {computedState === 'occupied' && children ? (
        <div style={{ width: '100%', height: '100%', position: 'relative' }}>
          {children}
          {/* Remove button */}
          {!disabled && onRemove && (
            <button
              onClick={handleRemove}
              style={{
                position: 'absolute',
                top: 4,
                right: 4,
                width: 24,
                height: 24,
                borderRadius: 12,
                background: 'rgba(0, 0, 0, 0.6)',
                border: 'none',
                color: '#f1f5f9',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                opacity: 0.7,
                transition: 'opacity 0.15s ease',
                zIndex: 10,
              }}
              onMouseEnter={(e) => { e.currentTarget.style.opacity = '1'; }}
              onMouseLeave={(e) => { e.currentTarget.style.opacity = '0.7'; }}
              aria-label="Remove item from slot"
            >
              <SNIcon name="x" size="xs" />
            </button>
          )}
        </div>
      ) : (
        /* Empty/Placeholder state */
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            width: '100%',
            height: '100%',
            padding: compact ? 8 : 16,
            textAlign: 'center',
            color: computedState === 'drop-target' ? accentColor : '#64748b',
          }}
        >
          {placeholder || (
            <>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: compact ? 32 : 40,
                  height: compact ? 32 : 40,
                  borderRadius: compact ? 8 : 10,
                  background: computedState === 'drop-target'
                    ? `rgba(139, 92, 246, 0.2)`
                    : 'rgba(100, 116, 139, 0.15)',
                  marginBottom: compact ? 4 : 8,
                  transition: 'all 0.2s ease',
                }}
              >
                <SNIcon
                  name={computedState === 'drop-target' ? 'plus' : getSlotIcon(definition.type) as any}
                  size={compact ? 'sm' : 'md'}
                />
              </div>
              {showLabel && !compact && (
                <>
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 500,
                      marginBottom: 2,
                      color: computedState === 'drop-target' ? '#a78bfa' : '#94a3b8',
                    }}
                  >
                    {computedState === 'drop-target' ? 'Drop here' : definition.name}
                  </span>
                  <span
                    style={{
                      fontSize: 11,
                      color: '#64748b',
                    }}
                  >
                    {getSlotTypeLabel(definition.type)}
                  </span>
                </>
              )}
            </>
          )}
        </div>
      )}

      {/* Required indicator */}
      {definition.required && computedState === 'empty' && (
        <div
          style={{
            position: 'absolute',
            top: 4,
            right: 4,
            width: 8,
            height: 8,
            borderRadius: 4,
            background: '#ef4444',
          }}
          title="Required"
        />
      )}

      {/* Multiple indicator */}
      {definition.multiple && (
        <div
          style={{
            position: 'absolute',
            bottom: 4,
            right: 4,
            padding: '2px 6px',
            borderRadius: 4,
            background: 'rgba(139, 92, 246, 0.2)',
            color: '#a78bfa',
            fontSize: 10,
            fontWeight: 500,
          }}
        >
          +
        </div>
      )}
    </div>
  );
};

export default Slot;
