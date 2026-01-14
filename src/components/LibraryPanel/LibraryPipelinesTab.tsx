/**
 * StickerNest v2 - Library Pipelines Tab
 *
 * Displays pre-configured widget pipelines for common use cases.
 * Features:
 * - Pipeline preset cards
 * - Add all widgets at once
 * - Pipeline descriptions and widget lists
 */

import React, { useState, useCallback, useMemo, memo } from 'react';
import {
  Package,
  Plus,
  ChevronDown,
  ChevronRight,
  Layers,
  Search,
  PanelTop,
  PanelTopOpen,
} from 'lucide-react';
import { useIsMobile } from '../../hooks/useResponsive';
import type { WidgetManifest } from '../../types/manifest';
import { useCanvasStore } from '../../state/useCanvasStore';
import { usePanelsStore } from '../../state/usePanelsStore';
import { PIPELINE_PRESETS, type PipelinePreset } from '../../presets/PipelinePresets';

// ============================================
// Types
// ============================================

interface LibraryPipelinesTabProps {
  widgetManifests: Map<string, WidgetManifest>;
  onAddWidget?: (widgetId: string) => void;
  onAddMultipleWidgets?: (widgetIds: string[]) => void;
}

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  container: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
  },

  header: {
    padding: '16px',
    borderBottom: '1px solid var(--sn-border-secondary)',
  },

  headerTitle: {
    fontSize: 14,
    fontWeight: 600,
    color: 'var(--sn-text-primary)',
    marginBottom: 4,
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },

  headerSubtitle: {
    fontSize: 12,
    color: 'var(--sn-text-muted)',
  },

  searchContainer: {
    padding: '0 16px 12px',
    borderBottom: '1px solid var(--sn-border-secondary)',
  },

  searchInput: {
    width: '100%',
    padding: '10px 12px 10px 40px',
    background: 'var(--sn-bg-tertiary)',
    border: '1px solid var(--sn-border-primary)',
    borderRadius: 10,
    color: 'var(--sn-text-primary)',
    fontSize: 14,
    outline: 'none',
    transition: 'var(--sn-transition-fast)',
  },

  searchIcon: {
    position: 'absolute',
    left: 28,
    top: '50%',
    transform: 'translateY(-50%)',
    color: 'var(--sn-text-muted)',
    pointerEvents: 'none',
  },

  categoryChips: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 6,
    padding: '8px 16px',
    borderBottom: '1px solid var(--sn-border-secondary)',
  },

  categoryChip: {
    padding: '6px 12px',
    borderRadius: 16,
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'var(--sn-transition-fast)',
    border: '1px solid var(--sn-border-secondary)',
    background: 'transparent',
    color: 'var(--sn-text-secondary)',
  },

  categoryChipActive: {
    background: 'var(--sn-accent-primary)',
    borderColor: 'var(--sn-accent-primary)',
    color: '#fff',
  },

  content: {
    flex: 1,
    overflow: 'auto',
    padding: 12,
  },

  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
    gap: 12,
  },

  // Mobile grid (single column)
  gridMobile: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },

  pipelineCard: {
    background: 'var(--sn-bg-tertiary)',
    border: '1px solid var(--sn-border-secondary)',
    borderRadius: 12,
    padding: 16,
    cursor: 'pointer',
    transition: 'var(--sn-transition-fast)',
  },

  cardHeader: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 12,
  },

  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#fff',
    flexShrink: 0,
  },

  cardInfo: {
    flex: 1,
    minWidth: 0,
  },

  cardTitle: {
    fontSize: 14,
    fontWeight: 600,
    color: 'var(--sn-text-primary)',
    marginBottom: 4,
  },

  cardDescription: {
    fontSize: 12,
    color: 'var(--sn-text-secondary)',
    lineHeight: 1.4,
  },

  cardMeta: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },

  categoryBadge: {
    fontSize: 10,
    fontWeight: 500,
    padding: '2px 8px',
    borderRadius: 4,
    background: 'var(--sn-bg-elevated)',
    color: 'var(--sn-text-secondary)',
  },

  widgetCount: {
    fontSize: 11,
    color: 'var(--sn-text-muted)',
    display: 'flex',
    alignItems: 'center',
    gap: 4,
  },

  widgetList: {
    marginBottom: 12,
  },

  widgetListToggle: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 11,
    color: 'var(--sn-text-muted)',
    cursor: 'pointer',
    marginBottom: 8,
  },

  widgetListItems: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: 4,
  },

  widgetTag: {
    fontSize: 10,
    padding: '2px 6px',
    borderRadius: 4,
    background: 'var(--sn-bg-secondary)',
    color: 'var(--sn-text-secondary)',
    border: '1px solid var(--sn-border-secondary)',
  },

  addAllButton: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: '10px 16px',
    background: 'var(--sn-accent-primary)',
    border: 'none',
    borderRadius: 8,
    color: '#fff',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'var(--sn-transition-fast)',
  },

  // Mobile button (larger touch target)
  addAllButtonMobile: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: '14px 20px',
    minHeight: 52,
    background: 'var(--sn-accent-primary)',
    border: 'none',
    borderRadius: 12,
    color: '#fff',
    fontSize: 15,
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'var(--sn-transition-fast)',
  },

  buttonRow: {
    display: 'flex',
    gap: 8,
    marginTop: 8,
  },

  dockButton: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: '8px 12px',
    background: 'var(--sn-bg-elevated)',
    border: '1px solid var(--sn-border-secondary)',
    borderRadius: 8,
    color: 'var(--sn-text-secondary)',
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'var(--sn-transition-fast)',
  },

  dockButtonMobile: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: '12px 16px',
    minHeight: 44,
    background: 'var(--sn-bg-elevated)',
    border: '1px solid var(--sn-border-secondary)',
    borderRadius: 10,
    color: 'var(--sn-text-secondary)',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'var(--sn-transition-fast)',
  },

  dockDropdown: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    marginTop: 4,
    background: 'var(--sn-bg-secondary)',
    border: '1px solid var(--sn-border-secondary)',
    borderRadius: 8,
    padding: 8,
    zIndex: 100,
    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
  },

  dockOption: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '10px 12px',
    borderRadius: 6,
    cursor: 'pointer',
    transition: 'var(--sn-transition-fast)',
    color: 'var(--sn-text-primary)',
    fontSize: 13,
  },

  dockOptionHover: {
    background: 'var(--sn-bg-tertiary)',
  },

  dockOptionNew: {
    borderTop: '1px solid var(--sn-border-secondary)',
    marginTop: 4,
    paddingTop: 12,
    color: 'var(--sn-accent-primary)',
  },

  emptyState: {
    padding: 40,
    textAlign: 'center',
    color: 'var(--sn-text-muted)',
  },

  emptyIcon: {
    marginBottom: 12,
    opacity: 0.5,
  },

  emptyTitle: {
    fontSize: 14,
    fontWeight: 500,
    color: 'var(--sn-text-secondary)',
    marginBottom: 4,
  },

  emptyText: {
    fontSize: 12,
  },
};

// ============================================
// Pipeline Card Component
// ============================================

interface PipelineCardProps {
  pipeline: PipelinePreset;
  availableWidgets: string[];
  existingWidgets: Set<string>;
  onAddAll: (widgetIds: string[]) => void;
  onDockToPanel: (widgetIds: string[], panelId: string | null, panelName?: string) => void;
  existingPanels: Array<{ id: string; title: string }>;
  isMobile?: boolean;
}

const PipelineCard: React.FC<PipelineCardProps> = ({
  pipeline,
  availableWidgets,
  existingWidgets,
  onAddAll,
  onDockToPanel,
  existingPanels,
  isMobile = false,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [showDockDropdown, setShowDockDropdown] = useState(false);
  const [hoveredOption, setHoveredOption] = useState<string | null>(null);

  // Use mobile button style
  const buttonStyle = isMobile ? styles.addAllButtonMobile : styles.addAllButton;
  const dockButtonStyle = isMobile ? styles.dockButtonMobile : styles.dockButton;

  // Filter to only available widgets
  const availableInPipeline = pipeline.widgetIds.filter((id) =>
    availableWidgets.includes(id)
  );

  // Count new widgets (not already on canvas)
  const newWidgets = availableInPipeline.filter((id) => !existingWidgets.has(id));
  const newCount = newWidgets.length;
  const existingCount = availableInPipeline.length - newCount;
  const totalCount = pipeline.widgetIds.length;

  const handleAddAll = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      onAddAll(availableInPipeline);
    },
    [availableInPipeline, onAddAll]
  );

  return (
    <div
      style={{
        ...styles.pipelineCard,
        borderColor: isHovered
          ? pipeline.accentColor
          : 'var(--sn-border-secondary)',
        boxShadow: isHovered
          ? `0 4px 12px ${pipeline.accentColor}20`
          : 'none',
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Header */}
      <div style={styles.cardHeader}>
        <div
          style={{
            ...styles.iconContainer,
            background: pipeline.accentColor,
          }}
        >
          {pipeline.icon}
        </div>
        <div style={styles.cardInfo}>
          <div style={styles.cardTitle}>{pipeline.name}</div>
          <div style={styles.cardDescription}>{pipeline.description}</div>
        </div>
      </div>

      {/* Meta */}
      <div style={styles.cardMeta}>
        <span style={styles.categoryBadge}>{pipeline.category}</span>
        <span style={styles.widgetCount}>
          <Layers size={12} />
          {newCount} new{existingCount > 0 ? ` (${existingCount} on canvas)` : ''} / {totalCount} total
        </span>
      </div>

      {/* Widget List */}
      <div style={styles.widgetList}>
        <div
          style={styles.widgetListToggle}
          onClick={() => setIsExpanded(!isExpanded)}
        >
          {isExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
          {isExpanded ? 'Hide widgets' : 'Show widgets'}
        </div>
        {isExpanded && (
          <div style={styles.widgetListItems}>
            {pipeline.widgetIds.map((id) => {
              const isAvailable = availableWidgets.includes(id);
              const isOnCanvas = existingWidgets.has(id);
              return (
                <span
                  key={id}
                  style={{
                    ...styles.widgetTag,
                    opacity: isAvailable ? 1 : 0.5,
                    textDecoration: isAvailable ? 'none' : 'line-through',
                    background: isOnCanvas
                      ? 'var(--sn-accent-primary)'
                      : 'var(--sn-bg-secondary)',
                    color: isOnCanvas ? '#fff' : 'var(--sn-text-secondary)',
                    borderColor: isOnCanvas
                      ? 'var(--sn-accent-primary)'
                      : 'var(--sn-border-secondary)',
                  }}
                  title={
                    !isAvailable
                      ? `${id} (not available)`
                      : isOnCanvas
                        ? `${id} (already on canvas)`
                        : id
                  }
                >
                  {isOnCanvas ? '✓ ' : ''}{id.replace(/-widget$/, '')}
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Add All Button */}
      <button
        style={{
          ...buttonStyle,
          background: newCount > 0 ? pipeline.accentColor : 'var(--sn-bg-elevated)',
          cursor: newCount > 0 ? 'pointer' : 'not-allowed',
          opacity: newCount > 0 ? 1 : 0.5,
        }}
        onClick={handleAddAll}
        disabled={newCount === 0}
      >
        <Plus size={isMobile ? 20 : 16} />
        {newCount > 0
          ? `Add ${newCount} Widget${newCount !== 1 ? 's' : ''} to Canvas`
          : 'All Widgets on Canvas'}
      </button>

      {/* Dock to Panel Button Row */}
      <div style={{ ...styles.buttonRow, position: 'relative' }}>
        <button
          style={{
            ...dockButtonStyle,
            borderColor: showDockDropdown ? pipeline.accentColor : 'var(--sn-border-secondary)',
            color: showDockDropdown ? pipeline.accentColor : 'var(--sn-text-secondary)',
          }}
          onClick={(e) => {
            e.stopPropagation();
            setShowDockDropdown(!showDockDropdown);
          }}
        >
          <PanelTop size={isMobile ? 18 : 14} />
          Dock to Panel
          <ChevronDown size={isMobile ? 16 : 12} style={{ marginLeft: 'auto' }} />
        </button>

        {/* Dock Dropdown */}
        {showDockDropdown && (
          <div style={styles.dockDropdown as React.CSSProperties}>
            {existingPanels.length > 0 && (
              <>
                <div style={{
                  fontSize: 10,
                  color: 'var(--sn-text-muted)',
                  padding: '4px 12px',
                  textTransform: 'uppercase',
                  letterSpacing: 0.5,
                }}>
                  Existing Panels
                </div>
                {existingPanels.map((panel) => (
                  <div
                    key={panel.id}
                    style={{
                      ...styles.dockOption,
                      ...(hoveredOption === panel.id ? styles.dockOptionHover : {}),
                    }}
                    onMouseEnter={() => setHoveredOption(panel.id)}
                    onMouseLeave={() => setHoveredOption(null)}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDockToPanel(availableInPipeline, panel.id);
                      setShowDockDropdown(false);
                    }}
                  >
                    <PanelTop size={14} />
                    {panel.title}
                  </div>
                ))}
              </>
            )}
            <div
              style={{
                ...styles.dockOption,
                ...styles.dockOptionNew,
                ...(hoveredOption === 'new' ? styles.dockOptionHover : {}),
              }}
              onMouseEnter={() => setHoveredOption('new')}
              onMouseLeave={() => setHoveredOption(null)}
              onClick={(e) => {
                e.stopPropagation();
                onDockToPanel(availableInPipeline, null, pipeline.name);
                setShowDockDropdown(false);
              }}
            >
              <PanelTopOpen size={14} />
              Create New Panel
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================
// Main Component
// ============================================

export const LibraryPipelinesTab: React.FC<LibraryPipelinesTabProps> = memo(({
  widgetManifests,
  onAddWidget,
  onAddMultipleWidgets,
}) => {
  // Mobile detection
  const isMobile = useIsMobile();

  // Search and filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  // Get existing widget definition IDs from the canvas (for deduplication) - with defensive check for hydration
  const canvasWidgets = useCanvasStore((state) => state?.widgets ?? new Map());
  const currentCanvasId = useCanvasStore((state) => state?.canvasId ?? '');
  const existingWidgetDefIds = useMemo(() => {
    const ids = new Set<string>();
    canvasWidgets.forEach((widget) => {
      ids.add(widget.widgetDefId);
    });
    return ids;
  }, [canvasWidgets]);

  // Get panels store for docking functionality
  const panelsMap = usePanelsStore((state) => state.panels);
  const createPanel = usePanelsStore((state) => state.createPanel);
  const addWidgetToPanelTab = usePanelsStore((state) => state.addWidgetToPanelTab);
  const addTab = usePanelsStore((state) => state.addTab);

  // Get existing panels for the current canvas
  const existingPanels = useMemo(() => {
    const panels: Array<{ id: string; title: string }> = [];
    panelsMap.forEach((panel) => {
      if (panel.canvasId === currentCanvasId && panel.visible) {
        panels.push({ id: panel.id, title: panel.title });
      }
    });
    return panels;
  }, [panelsMap, currentCanvasId]);

  // Get list of available widget IDs
  const availableWidgetIds = Array.from(widgetManifests.keys());

  // Get unique categories
  const categories = useMemo(() => {
    const cats = new Set(PIPELINE_PRESETS.map(p => p.category));
    return Array.from(cats);
  }, []);

  // Filter pipelines based on search and category
  const filteredPipelines = useMemo(() => {
    return PIPELINE_PRESETS.filter(pipeline => {
      // Search filter
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesName = pipeline.name.toLowerCase().includes(query);
        const matchesDescription = pipeline.description.toLowerCase().includes(query);
        const matchesCategory = pipeline.category.toLowerCase().includes(query);
        if (!matchesName && !matchesDescription && !matchesCategory) {
          return false;
        }
      }
      // Category filter
      if (selectedCategory && pipeline.category !== selectedCategory) {
        return false;
      }
      return true;
    });
  }, [searchQuery, selectedCategory]);

  const handleAddAll = useCallback(
    (widgetIds: string[]) => {
      // Filter out widgets that already exist on the canvas
      const newWidgetIds = widgetIds.filter((id) => !existingWidgetDefIds.has(id));

      if (newWidgetIds.length === 0) {
        // All widgets already exist on canvas
        return;
      }

      if (onAddMultipleWidgets) {
        onAddMultipleWidgets(newWidgetIds);
      } else if (onAddWidget) {
        // Fall back to adding one at a time
        newWidgetIds.forEach((id) => onAddWidget(id));
      }
    },
    [onAddWidget, onAddMultipleWidgets, existingWidgetDefIds]
  );

  // Handle docking widgets to a panel
  const handleDockToPanel = useCallback(
    (widgetIds: string[], panelId: string | null, panelName?: string) => {
      if (!currentCanvasId) return;

      // First add widgets to canvas if they don't exist
      const newWidgetDefIds = widgetIds.filter((id) => !existingWidgetDefIds.has(id));

      // Add widgets to canvas first
      if (newWidgetDefIds.length > 0) {
        if (onAddMultipleWidgets) {
          onAddMultipleWidgets(newWidgetDefIds);
        } else if (onAddWidget) {
          newWidgetDefIds.forEach((id) => onAddWidget(id));
        }
      }

      // Create or use existing panel
      let targetPanelId = panelId;
      let targetTabId: string | undefined;

      if (!targetPanelId) {
        // Create a new panel
        const newPanel = createPanel({
          canvasId: currentCanvasId,
          title: panelName || 'Pipeline Panel',
          position: { x: 100, y: 100 },
          size: { width: 400, height: 300 },
        });
        targetPanelId = newPanel.id;
        targetTabId = newPanel.activeTab;
      } else {
        // Use existing panel - add a new tab for this pipeline
        const panel = panelsMap.get(targetPanelId);
        if (panel) {
          const newTab = addTab(targetPanelId, {
            label: panelName || 'Pipeline',
          });
          targetTabId = newTab?.id;
        }
      }

      // Wait for widgets to be added to canvas, then dock them
      // Using setTimeout to let React state update propagate
      setTimeout(() => {
        // Get all widget instance IDs that match the definition IDs we want to dock
        const currentWidgets = useCanvasStore.getState().widgets ?? new Map();
        const widgetsToDock: Array<{
          instanceId: string;
          position: { x: number; y: number };
          width: number;
          height: number;
          zIndex: number;
          rotation: number;
        }> = [];

        currentWidgets.forEach((widget) => {
          if (widgetIds.includes(widget.widgetDefId)) {
            widgetsToDock.push({
              instanceId: widget.id,
              position: widget.position,
              width: widget.width,
              height: widget.height,
              zIndex: widget.zIndex,
              rotation: widget.rotation,
            });
          }
        });

        // Dock each widget to the panel tab
        if (targetPanelId && targetTabId) {
          widgetsToDock.forEach((widget) => {
            addWidgetToPanelTab(targetPanelId!, targetTabId!, widget.instanceId, {
              position: widget.position,
              size: { width: widget.width, height: widget.height },
              zIndex: widget.zIndex,
              rotation: widget.rotation,
            });
          });
        }
      }, 100); // Small delay to ensure state has propagated
    },
    [currentCanvasId, existingWidgetDefIds, onAddWidget, onAddMultipleWidgets, createPanel, addTab, addWidgetToPanelTab, panelsMap]
  );

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div style={styles.headerTitle}>
          <Package size={16} />
          Widget Pipelines
        </div>
        <div style={styles.headerSubtitle}>
          Pre-configured widget collections for common use cases
        </div>
      </div>

      {/* Search Bar */}
      <div style={styles.searchContainer}>
        <div style={{ position: 'relative' }}>
          <Search size={16} style={styles.searchIcon as React.CSSProperties} />
          <input
            type="text"
            placeholder="Search pipelines..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={styles.searchInput}
          />
        </div>
      </div>

      {/* Category Chips */}
      <div style={styles.categoryChips}>
        <button
          style={{
            ...styles.categoryChip,
            ...(selectedCategory === null ? styles.categoryChipActive : {}),
          }}
          onClick={() => setSelectedCategory(null)}
        >
          All
        </button>
        {categories.map((category) => (
          <button
            key={category}
            style={{
              ...styles.categoryChip,
              ...(selectedCategory === category ? styles.categoryChipActive : {}),
            }}
            onClick={() => setSelectedCategory(selectedCategory === category ? null : category)}
          >
            {category}
          </button>
        ))}
      </div>

      {/* Content */}
      <div style={styles.content}>
        {filteredPipelines.length > 0 ? (
          <div style={isMobile ? styles.gridMobile : styles.grid}>
            {filteredPipelines.map((pipeline) => (
              <PipelineCard
                key={pipeline.id}
                pipeline={pipeline}
                availableWidgets={availableWidgetIds}
                existingWidgets={existingWidgetDefIds}
                onAddAll={handleAddAll}
                onDockToPanel={handleDockToPanel}
                existingPanels={existingPanels}
                isMobile={isMobile}
              />
            ))}
          </div>
        ) : (
          <div style={styles.emptyState}>
            <Search size={48} style={styles.emptyIcon} />
            <div style={styles.emptyTitle}>No Pipelines Found</div>
            <div style={styles.emptyText}>
              {searchQuery
                ? `No pipelines match "${searchQuery}"`
                : 'No pipelines available in this category'}
            </div>
          </div>
        )}
      </div>
    </div>
  );
});

export default LibraryPipelinesTab;
