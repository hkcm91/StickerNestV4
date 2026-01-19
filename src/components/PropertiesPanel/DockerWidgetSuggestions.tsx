/**
 * StickerNest v2 - Docker Widget Suggestions
 * Horizontal scrollable list of widgets that can edit the selected entity type
 * Each chip shows widget icon + name + "Add" button
 */

import React, { useMemo } from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNIconButton } from '../../shared-ui/SNIconButton';
import { getCapabilityRegistry } from '../../ai/CapabilityRegistry';
import { usePropertiesDockerStore, useDismissedSuggestions } from '../../state/usePropertiesDockerStore';
import type { EntityType } from '../../types/entities';
import type { CapabilityScanResult } from '../../types/capabilities';

interface DockerWidgetSuggestionsProps {
  /** The entity type to find widgets for */
  entityType: EntityType;
  /** Maximum suggestions to display */
  maxSuggestions?: number;
  /** Called when a widget is added */
  onWidgetAdded?: (widgetDefId: string) => void;
}

export const DockerWidgetSuggestions: React.FC<DockerWidgetSuggestionsProps> = ({
  entityType,
  maxSuggestions = 6,
  onWidgetAdded,
}) => {
  const dockWidget = usePropertiesDockerStore((state) => state.dockWidget);
  const dismissSuggestion = usePropertiesDockerStore((state) => state.dismissSuggestion);
  const isWidgetDocked = usePropertiesDockerStore((state) => state.isWidgetDocked);
  const dismissedSuggestions = useDismissedSuggestions();

  // Get suggested widgets from capability registry
  const suggestions = useMemo((): CapabilityScanResult[] => {
    const registry = getCapabilityRegistry();
    const entityWidgets = registry.findWidgetsThatCanEdit(entityType);
    const universalWidgets = registry.findUniversalToolWidgets();

    // Combine and deduplicate
    const widgetMap = new Map<string, CapabilityScanResult>();
    for (const widget of entityWidgets) {
      widgetMap.set(widget.widgetId, widget);
    }
    for (const widget of universalWidgets) {
      if (!widgetMap.has(widget.widgetId)) {
        widgetMap.set(widget.widgetId, widget);
      }
    }

    // Filter out already docked and dismissed widgets
    const filtered = Array.from(widgetMap.values()).filter((widget) => {
      // Skip if already docked
      if (isWidgetDocked(entityType, widget.widgetId)) {
        return false;
      }
      // Skip if dismissed
      if (dismissedSuggestions.has(widget.widgetId)) {
        return false;
      }
      return true;
    });

    // Limit results
    return filtered.slice(0, maxSuggestions);
  }, [entityType, maxSuggestions, isWidgetDocked, dismissedSuggestions]);

  const handleAddWidget = (widgetDefId: string) => {
    dockWidget(entityType, widgetDefId);
    onWidgetAdded?.(widgetDefId);
  };

  const handleDismiss = (widgetDefId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    dismissSuggestion(widgetDefId);
  };

  if (suggestions.length === 0) {
    return null;
  }

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <SNIcon name="sparkles" size="xs" />
        <span style={styles.headerText}>Suggested Tools</span>
      </div>
      <div style={styles.scrollContainer}>
        <div style={styles.chipList}>
          {suggestions.map((widget) => (
            <div key={widget.widgetId} style={styles.chip}>
              <div style={styles.chipContent}>
                <SNIcon name="widget" size="xs" />
                <span style={styles.chipName}>{widget.widgetName}</span>
              </div>
              <div style={styles.chipActions}>
                <SNIconButton
                  icon="plus"
                  size="xs"
                  variant="ghost"
                  tooltip={`Add ${widget.widgetName}`}
                  onClick={() => handleAddWidget(widget.widgetId)}
                />
                <SNIconButton
                  icon="close"
                  size="xs"
                  variant="ghost"
                  tooltip="Dismiss"
                  onClick={(e) => handleDismiss(widget.widgetId, e)}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  container: {
    padding: '8px 0',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '0 16px 8px',
    fontSize: 11,
    fontWeight: 600,
    color: 'var(--sn-text-tertiary, #718096)',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  headerText: {
    opacity: 0.8,
  },
  scrollContainer: {
    overflowX: 'auto',
    overflowY: 'hidden',
    padding: '0 16px',
    scrollbarWidth: 'thin',
    scrollbarColor: 'var(--sn-border-primary, rgba(255, 255, 255, 0.1)) transparent',
  },
  chipList: {
    display: 'flex',
    gap: 8,
    paddingBottom: 4,
  },
  chip: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    padding: '6px 8px',
    background: 'var(--sn-glass-bg-light, rgba(255, 255, 255, 0.05))',
    border: '1px solid var(--sn-border-primary, rgba(255, 255, 255, 0.08))',
    borderRadius: 'var(--sn-radius-md, 8px)',
    cursor: 'default',
    transition: 'all var(--sn-transition-fast, 100ms ease-out)',
    flexShrink: 0,
  },
  chipContent: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },
  chipName: {
    fontSize: 'var(--sn-text-xs, 11px)',
    color: 'var(--sn-text-secondary, #a0aec0)',
    whiteSpace: 'nowrap',
  },
  chipActions: {
    display: 'flex',
    alignItems: 'center',
    gap: 2,
    marginLeft: 4,
  },
};

export default DockerWidgetSuggestions;
