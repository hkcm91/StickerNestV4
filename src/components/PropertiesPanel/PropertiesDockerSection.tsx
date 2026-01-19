/**
 * StickerNest v2 - Properties Docker Section
 * Main container for the widget docker in the Properties Panel
 * Shows suggested widgets and docked widget slots
 */

import React, { useState, useCallback } from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNIconButton } from '../../shared-ui/SNIconButton';
import { DockerWidgetSuggestions } from './DockerWidgetSuggestions';
import { DockerWidgetSlot } from './DockerWidgetSlot';
import {
  usePropertiesDockerStore,
  useDockerConfig,
  useDockedWidgets,
} from '../../state/usePropertiesDockerStore';
import type { EntityType } from '../../types/entities';
import type { WidgetInstance } from '../../types/domain';

interface PropertiesDockerSectionProps {
  /** The detected entity type of the selected widget */
  entityType: EntityType | null;
  /** The currently selected widget */
  selectedWidget?: WidgetInstance;
}

export const PropertiesDockerSection: React.FC<PropertiesDockerSectionProps> = ({
  entityType,
  selectedWidget,
}) => {
  const [draggedWidgetId, setDraggedWidgetId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);

  const config = useDockerConfig();
  const toggleDockerExpanded = usePropertiesDockerStore((state) => state.toggleDockerExpanded);
  const reorderDockedWidgets = usePropertiesDockerStore((state) => state.reorderDockedWidgets);
  const clearDismissedSuggestions = usePropertiesDockerStore((state) => state.clearDismissedSuggestions);

  // Get docked widgets for this entity type - use 'widget' as fallback
  const effectiveEntityType = entityType || 'widget';
  const dockedWidgets = useDockedWidgets(effectiveEntityType);

  // Debug log to verify component is rendering
  console.log('[PropertiesDockerSection] Rendering with entityType:', entityType, 'effective:', effectiveEntityType);

  // Always render the docker section (removed early return for null entityType)
  // The section will use 'widget' as fallback if no specific entity type detected

  // Handle drag operations for reordering
  const handleDragStart = useCallback((widgetDefId: string) => {
    setDraggedWidgetId(widgetDefId);
  }, []);

  const handleDragEnd = useCallback(() => {
    if (draggedWidgetId && dropTargetId && draggedWidgetId !== dropTargetId) {
      // Reorder the widgets
      const currentOrder = dockedWidgets.map((w) => w.widgetDefId);
      const fromIndex = currentOrder.indexOf(draggedWidgetId);
      const toIndex = currentOrder.indexOf(dropTargetId);

      if (fromIndex !== -1 && toIndex !== -1) {
        const newOrder = [...currentOrder];
        newOrder.splice(fromIndex, 1);
        newOrder.splice(toIndex, 0, draggedWidgetId);
        reorderDockedWidgets(effectiveEntityType, newOrder);
      }
    }
    setDraggedWidgetId(null);
    setDropTargetId(null);
  }, [draggedWidgetId, dropTargetId, dockedWidgets, effectiveEntityType, reorderDockedWidgets]);

  const handleDragOver = useCallback((widgetDefId: string) => {
    setDropTargetId(widgetDefId);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    handleDragEnd();
  }, [handleDragEnd]);

  return (
    <div style={styles.container}>
      {/* Section Header */}
      <div style={styles.header}>
        <button
          style={styles.headerButton}
          onClick={toggleDockerExpanded}
        >
          <SNIcon
            name={config.isExpanded ? 'chevronDown' : 'chevronRight'}
            size="xs"
          />
          <SNIcon name="dock" size="xs" />
          <span style={styles.headerTitle}>Widget Tools</span>
          {dockedWidgets.length > 0 && (
            <span style={styles.badge}>{dockedWidgets.length}</span>
          )}
        </button>
        <div style={styles.headerActions}>
          <SNIconButton
            icon="refresh"
            size="xs"
            variant="ghost"
            tooltip="Show all suggestions"
            onClick={clearDismissedSuggestions}
          />
        </div>
      </div>

      {/* Collapsible Content */}
      {config.isExpanded && (
        <div style={styles.content}>
          {/* Suggestions */}
          {config.showSuggestions && (
            <DockerWidgetSuggestions
              entityType={effectiveEntityType}
              maxSuggestions={config.maxSuggestions}
            />
          )}

          {/* Docked Widgets */}
          {dockedWidgets.length > 0 ? (
            <div
              style={styles.dockedList}
              onDrop={handleDrop}
              onDragOver={(e) => e.preventDefault()}
            >
              {dockedWidgets.map((slot) => (
                <DockerWidgetSlot
                  key={slot.widgetDefId}
                  slot={slot}
                  entityType={effectiveEntityType}
                  selectedWidget={selectedWidget}
                  onDragStart={handleDragStart}
                  onDragEnd={handleDragEnd}
                  onDragOver={handleDragOver}
                />
              ))}
            </div>
          ) : (
            <div style={styles.emptyState}>
              <SNIcon name="widget" size="md" />
              <span style={styles.emptyText}>
                Add widgets from suggestions above
              </span>
              <span style={styles.emptyHint}>
                These tools can help edit the selected {effectiveEntityType} widget
              </span>
            </div>
          )}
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
    borderTop: '1px solid var(--sn-border-primary, rgba(255, 255, 255, 0.08))',
    marginTop: 8,
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px 16px 8px',
  },
  headerButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: 0,
    border: 'none',
    background: 'transparent',
    cursor: 'pointer',
    color: 'var(--sn-text-tertiary, #718096)',
    fontSize: 11,
    fontWeight: 600,
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    transition: 'color var(--sn-transition-fast, 100ms ease-out)',
  },
  headerTitle: {
    color: 'var(--sn-text-tertiary, #718096)',
  },
  headerActions: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
  },
  badge: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 18,
    height: 18,
    padding: '0 5px',
    background: 'var(--sn-accent-primary, #8b5cf6)',
    borderRadius: 9,
    fontSize: 10,
    fontWeight: 600,
    color: '#fff',
  },
  content: {
    padding: '0 0 12px',
  },
  dockedList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    padding: '8px 16px',
  },
  emptyState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 8,
    padding: '24px 16px',
    textAlign: 'center',
    color: 'var(--sn-text-tertiary, #718096)',
  },
  emptyText: {
    fontSize: 'var(--sn-text-sm, 12px)',
    fontWeight: 500,
    color: 'var(--sn-text-secondary, #a0aec0)',
  },
  emptyHint: {
    fontSize: 'var(--sn-text-xs, 11px)',
    opacity: 0.7,
    maxWidth: 200,
    lineHeight: 1.4,
  },
};

export default PropertiesDockerSection;
