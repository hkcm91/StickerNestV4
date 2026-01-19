/**
 * StickerNest v2 - Docker Widget Slot
 * Individual docked widget slot in the Properties Panel
 * Collapsible header with widget content, drag handle, and controls
 */

import React, { useState, useRef, useCallback } from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNIconButton } from '../../shared-ui/SNIconButton';
import { getCapabilityRegistry } from '../../ai/CapabilityRegistry';
import { usePropertiesDockerStore } from '../../state/usePropertiesDockerStore';
import type { EntityType } from '../../types/entities';
import type { DockerWidgetSlot as DockerWidgetSlotType } from '../../types/propertiesDocker';
import type { WidgetInstance } from '../../types/domain';

interface DockerWidgetSlotProps {
  /** The docked widget slot configuration */
  slot: DockerWidgetSlotType;
  /** Entity type this slot is for */
  entityType: EntityType | 'global';
  /** The currently selected widget (for context passing) */
  selectedWidget?: WidgetInstance;
  /** Called when slot order changes (drag) */
  onDragStart?: (widgetDefId: string) => void;
  onDragEnd?: () => void;
  onDragOver?: (widgetDefId: string) => void;
}

export const DockerWidgetSlot: React.FC<DockerWidgetSlotProps> = ({
  slot,
  entityType,
  selectedWidget,
  onDragStart,
  onDragEnd,
  onDragOver,
}) => {
  const [isResizing, setIsResizing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const startHeightRef = useRef<number>(0);
  const startYRef = useRef<number>(0);

  const toggleCollapsed = usePropertiesDockerStore((state) => state.toggleCollapsed);
  const undockWidget = usePropertiesDockerStore((state) => state.undockWidget);
  const setWidgetHeight = usePropertiesDockerStore((state) => state.setWidgetHeight);

  // Get widget manifest info
  const registry = getCapabilityRegistry();
  const manifest = registry.getWidgetManifest(slot.widgetDefId);
  const widgetName = manifest?.name || slot.widgetDefId;

  // Handle collapse toggle
  const handleToggleCollapse = () => {
    toggleCollapsed(entityType, slot.widgetDefId);
  };

  // Handle undock
  const handleUndock = () => {
    undockWidget(entityType, slot.widgetDefId);
  };

  // Handle resize start
  const handleResizeStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsResizing(true);
    startYRef.current = e.clientY;
    startHeightRef.current = containerRef.current?.offsetHeight || 150;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const delta = moveEvent.clientY - startYRef.current;
      const newHeight = Math.max(80, Math.min(400, startHeightRef.current + delta));
      setWidgetHeight(entityType, slot.widgetDefId, newHeight);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  }, [entityType, slot.widgetDefId, setWidgetHeight]);

  // Handle drag start
  const handleDragStart = useCallback((e: React.DragEvent) => {
    setIsDragging(true);
    e.dataTransfer.setData('text/plain', slot.widgetDefId);
    e.dataTransfer.effectAllowed = 'move';
    onDragStart?.(slot.widgetDefId);
  }, [slot.widgetDefId, onDragStart]);

  const handleDragEnd = useCallback(() => {
    setIsDragging(false);
    onDragEnd?.();
  }, [onDragEnd]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    onDragOver?.(slot.widgetDefId);
  }, [slot.widgetDefId, onDragOver]);

  // Content height
  const contentHeight = slot.collapsed ? 0 : (slot.height || 150);

  return (
    <div
      ref={containerRef}
      style={{
        ...styles.container,
        opacity: isDragging ? 0.5 : 1,
      }}
      draggable={!isResizing && !slot.collapsed}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragOver={handleDragOver}
    >
      {/* Header */}
      <div style={styles.header}>
        <div style={styles.headerLeft}>
          <div
            style={styles.dragHandle}
            title="Drag to reorder"
          >
            <SNIcon name="grip" size="xs" />
          </div>
          <button
            style={styles.collapseButton}
            onClick={handleToggleCollapse}
            title={slot.collapsed ? 'Expand' : 'Collapse'}
          >
            <SNIcon
              name={slot.collapsed ? 'chevronRight' : 'chevronDown'}
              size="xs"
            />
          </button>
          <SNIcon name="widget" size="xs" />
          <span style={styles.widgetName}>{widgetName}</span>
        </div>
        <div style={styles.headerRight}>
          <SNIconButton
            icon="close"
            size="xs"
            variant="ghost"
            tooltip="Remove from docker"
            onClick={handleUndock}
          />
        </div>
      </div>

      {/* Content Area */}
      {!slot.collapsed && (
        <div
          style={{
            ...styles.content,
            height: contentHeight,
          }}
        >
          {/* Widget render placeholder - in a real implementation, this would render the widget */}
          <div style={styles.widgetPlaceholder}>
            <SNIcon name="widget" size="lg" />
            <span style={styles.placeholderText}>
              {widgetName}
            </span>
            {selectedWidget && (
              <span style={styles.contextInfo}>
                Editing: {selectedWidget.widgetDefId}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Resize Handle */}
      {!slot.collapsed && (
        <div
          style={{
            ...styles.resizeHandle,
            cursor: isResizing ? 'row-resize' : 'row-resize',
          }}
          onMouseDown={handleResizeStart}
        >
          <div style={styles.resizeIndicator} />
        </div>
      )}
    </div>
  );
};

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  container: {
    background: 'var(--sn-glass-bg-light, rgba(255, 255, 255, 0.03))',
    border: '1px solid var(--sn-border-primary, rgba(255, 255, 255, 0.08))',
    borderRadius: 'var(--sn-radius-md, 8px)',
    overflow: 'hidden',
    transition: 'opacity var(--sn-transition-fast, 100ms ease-out)',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '8px 10px',
    background: 'var(--sn-glass-bg, rgba(0, 0, 0, 0.2))',
    borderBottom: '1px solid var(--sn-border-secondary, rgba(255, 255, 255, 0.04))',
    cursor: 'grab',
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },
  headerRight: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
  },
  dragHandle: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 16,
    height: 16,
    color: 'var(--sn-text-tertiary, #718096)',
    cursor: 'grab',
  },
  collapseButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 20,
    height: 20,
    padding: 0,
    border: 'none',
    background: 'transparent',
    color: 'var(--sn-text-tertiary, #718096)',
    cursor: 'pointer',
    borderRadius: 'var(--sn-radius-sm, 4px)',
    transition: 'all var(--sn-transition-fast, 100ms ease-out)',
  },
  widgetName: {
    fontSize: 'var(--sn-text-xs, 11px)',
    fontWeight: 500,
    color: 'var(--sn-text-secondary, #a0aec0)',
  },
  content: {
    overflow: 'hidden',
    transition: 'height var(--sn-transition-fast, 100ms ease-out)',
  },
  widgetPlaceholder: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    gap: 8,
    padding: 16,
    color: 'var(--sn-text-tertiary, #718096)',
    textAlign: 'center',
  },
  placeholderText: {
    fontSize: 'var(--sn-text-sm, 12px)',
    fontWeight: 500,
  },
  contextInfo: {
    fontSize: 'var(--sn-text-xs, 10px)',
    color: 'var(--sn-text-tertiary, #718096)',
    opacity: 0.7,
  },
  resizeHandle: {
    height: 6,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'var(--sn-glass-bg, rgba(0, 0, 0, 0.2))',
    cursor: 'row-resize',
    transition: 'background var(--sn-transition-fast, 100ms ease-out)',
  },
  resizeIndicator: {
    width: 32,
    height: 3,
    background: 'var(--sn-border-primary, rgba(255, 255, 255, 0.1))',
    borderRadius: 2,
  },
};

export default DockerWidgetSlot;
