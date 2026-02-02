/**
 * StickerNest Widget Lab - Widget Selector
 *
 * Allows users to select widgets from the canvas, templates, or library
 * to add to the pipeline. Provides search and category filtering.
 */

import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { SNIcon } from '../../../shared-ui/SNIcon';
import { theme } from '../../theme';
import { useWidgets } from '../../../state/canvasStore/selectors';
import { WIDGET_TEMPLATES, type WidgetTemplate } from './WidgetTemplateLibrary';
import type { SelectableWidget } from '../../../types/widgetLabExtended';
import type { WidgetInstance } from '../../../types/domain';

// =============================================================================
// TYPES
// =============================================================================

export interface WidgetSelectorProps {
  onSelectWidget: (widget: SelectableWidget) => void;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  allowedSources?: Array<SelectableWidget['source']>;
  registryWidgets?: SelectableWidget[];
  requireTemplateDefinition?: boolean;
}

type TabType = 'canvas' | 'template' | 'registry';

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Convert a WidgetInstance to a SelectableWidget
 */
function widgetInstanceToSelectable(widget: WidgetInstance): SelectableWidget {
  const manifest = widget.metadata?.generatedContent?.manifest;
  const io = manifest?.io || {};

  return {
    id: `canvas-${widget.id}`,
    name: widget.name || manifest?.name || widget.widgetDefId.split('/').pop() || 'Widget',
    source: 'canvas',
    category: manifest?.category || 'display',
    description: manifest?.description,
    inputs: (io.inputs || []).map((input: any) => ({
      id: input.id || input.name,
      name: input.name || input.id,
      type: input.type || 'any',
      description: input.description,
    })),
    outputs: (io.outputs || []).map((output: any) => ({
      id: output.id || output.name,
      name: output.name || output.id,
      type: output.type || 'any',
      description: output.description,
    })),
    instanceId: widget.id,
    kind: manifest?.kind || '2d',
  };
}

/**
 * Convert a WidgetTemplate to a SelectableWidget
 */
function templateToSelectable(template: WidgetTemplate): SelectableWidget {
  return {
    id: `template-${template.id}`,
    name: template.name,
    source: 'template',
    category: template.category,
    description: template.description,
    inputs: (template.suggestedInputs || []).map(name => ({
      id: name.replace(/[\[\]]/g, ''),
      name: name.replace(/[\[\]]/g, ''),
      type: name.includes('[]') ? 'array' : 'any',
    })),
    outputs: (template.suggestedOutputs || []).map(name => ({
      id: name,
      name: name,
      type: 'any',
    })),
    definitionId: template.definitionId || template.id,
  };
}

// =============================================================================
// COMPONENT
// =============================================================================

export const WidgetSelector: React.FC<WidgetSelectorProps> = ({
  onSelectWidget,
  onClose,
  title,
  subtitle,
  allowedSources,
  registryWidgets,
  requireTemplateDefinition = false,
}) => {
  const allowed = allowedSources ?? ['canvas', 'template'];
  const showCanvasTab = allowed.includes('canvas');
  const showTemplatesTab = allowed.includes('template');
  const showRegistryTab = allowed.includes('registry');
  const defaultTab: TabType = showCanvasTab ? 'canvas' : (showTemplatesTab ? 'template' : 'registry');

  const [activeTab, setActiveTab] = useState<TabType>('template');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const hasSetInitialTab = useRef(false);

  // Get canvas widgets
  const canvasWidgets = useWidgets();

  // Set initial tab based on whether canvas widgets exist (only once)
  useEffect(() => {
    if (!hasSetInitialTab.current) {
      hasSetInitialTab.current = true;
      if (showCanvasTab && canvasWidgets.length > 0) {
        setActiveTab('canvas');
      } else {
        setActiveTab(defaultTab);
      }
    }
  }, [canvasWidgets.length, defaultTab, showCanvasTab]);

  useEffect(() => {
    if (activeTab === 'canvas' && !showCanvasTab) {
      setActiveTab(defaultTab);
    }
    if (activeTab === 'template' && !showTemplatesTab) {
      setActiveTab(defaultTab);
    }
    if (activeTab === 'registry' && !showRegistryTab) {
      setActiveTab(defaultTab);
    }
  }, [activeTab, defaultTab, showCanvasTab, showRegistryTab, showTemplatesTab]);

  // Convert to selectable widgets
  const selectableCanvasWidgets = useMemo(() => {
    return canvasWidgets.map(widgetInstanceToSelectable);
  }, [canvasWidgets]);

  const selectableTemplates = useMemo(() => {
    return WIDGET_TEMPLATES.map(templateToSelectable);
  }, []);

  const selectableRegistryWidgets = useMemo(() => {
    return registryWidgets || [];
  }, [registryWidgets]);

  const registryDefinitionIds = useMemo(() => {
    const ids = new Set<string>();
    selectableRegistryWidgets.forEach(widget => {
      if (widget.definitionId) {
        ids.add(widget.definitionId);
      }
    });
    return ids;
  }, [selectableRegistryWidgets]);

  const tabs = useMemo(() => {
    const list: TabType[] = [];
    if (showCanvasTab) list.push('canvas');
    if (showTemplatesTab) list.push('template');
    if (showRegistryTab) list.push('registry');
    return list;
  }, [showCanvasTab, showRegistryTab, showTemplatesTab]);

  const resolvedTab: TabType = (activeTab === 'canvas' && showCanvasTab)
    || (activeTab === 'template' && showTemplatesTab)
    || (activeTab === 'registry' && showRegistryTab)
    ? activeTab
    : defaultTab;

  // Get current list based on tab
  const currentList = resolvedTab === 'canvas'
    ? selectableCanvasWidgets
    : resolvedTab === 'template'
      ? selectableTemplates
      : selectableRegistryWidgets;

  // Get unique categories
  const categories = useMemo(() => {
    const cats = new Set(currentList.map(w => w.category));
    return Array.from(cats).sort();
  }, [currentList]);

  // Filter widgets
  const filteredWidgets = useMemo(() => {
    return currentList.filter(widget => {
      // Search filter
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const matchesName = widget.name.toLowerCase().includes(query);
        const matchesDesc = widget.description?.toLowerCase().includes(query);
        if (!matchesName && !matchesDesc) return false;
      }
      // Category filter
      if (selectedCategory && widget.category !== selectedCategory) {
        return false;
      }
      return true;
    });
  }, [currentList, searchQuery, selectedCategory]);

  const handleSelect = useCallback((widget: SelectableWidget) => {
    onSelectWidget(widget);
  }, [onSelectWidget]);

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(0, 0, 0, 0.6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: theme.bg.primary,
          borderRadius: 12,
          width: 600,
          maxHeight: '80vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)',
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '16px 20px',
            borderBottom: `1px solid ${theme.border}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <SNIcon name="plus" size="md" color={theme.accent} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <span style={{ fontSize: 16, fontWeight: 600, color: theme.text.primary }}>
                {title || 'Add Widget'}
              </span>
              {subtitle && (
                <span style={{ fontSize: 12, color: theme.text.tertiary }}>
                  {subtitle}
                </span>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              padding: 4,
              display: 'flex',
            }}
          >
            <SNIcon name="x" size="md" color={theme.text.tertiary} />
          </button>
        </div>

        {/* Tabs */}
        {tabs.length > 1 && (
          <div
            style={{
              display: 'flex',
              borderBottom: `1px solid ${theme.border}`,
              padding: '0 20px',
            }}
          >
            {tabs.map(tab => (
              <button
                key={tab}
                onClick={() => {
                  setActiveTab(tab);
                  setSelectedCategory(null);
                }}
                style={{
                  padding: '12px 16px',
                  background: 'none',
                  border: 'none',
                  borderBottom: resolvedTab === tab ? `2px solid ${theme.accent}` : '2px solid transparent',
                  color: resolvedTab === tab ? theme.accent : theme.text.secondary,
                  fontSize: 13,
                  fontWeight: resolvedTab === tab ? 600 : 400,
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                }}
              >
                {tab === 'canvas' ? (
                  <>
                    <SNIcon name="layout" size="sm" style={{ marginRight: 6 }} />
                    Canvas Widgets ({selectableCanvasWidgets.length})
                  </>
                ) : tab === 'template' ? (
                  <>
                    <SNIcon name="grid" size="sm" style={{ marginRight: 6 }} />
                    Templates ({selectableTemplates.length})
                  </>
                ) : (
                  <>
                    <SNIcon name="library" size="sm" style={{ marginRight: 6 }} />
                    Library ({selectableRegistryWidgets.length})
                  </>
                )}
              </button>
            ))}
          </div>
        )}

        {/* Search and Filters */}
        <div
          style={{
            padding: '12px 20px',
            borderBottom: `1px solid ${theme.border}`,
            display: 'flex',
            gap: 12,
            alignItems: 'center',
          }}
        >
          {/* Search */}
          <div
            style={{
              flex: 1,
              position: 'relative',
            }}
          >
            <SNIcon
              name="search"
              size="sm"
              color={theme.text.tertiary}
              style={{
                position: 'absolute',
                left: 10,
                top: '50%',
                transform: 'translateY(-50%)',
              }}
            />
            <input
              type="text"
              placeholder="Search widgets..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 12px 8px 32px',
                background: theme.bg.secondary,
                border: `1px solid ${theme.border}`,
                borderRadius: 6,
                color: theme.text.primary,
                fontSize: 13,
                outline: 'none',
              }}
            />
          </div>

          {/* Category filter */}
          <select
            value={selectedCategory || ''}
            onChange={e => setSelectedCategory(e.target.value || null)}
            style={{
              padding: '8px 12px',
              background: theme.bg.secondary,
              border: `1px solid ${theme.border}`,
              borderRadius: 6,
              color: theme.text.primary,
              fontSize: 13,
              cursor: 'pointer',
            }}
          >
            <option value="">All Categories</option>
            {categories.map(cat => (
              <option key={cat} value={cat}>
                {cat.charAt(0).toUpperCase() + cat.slice(1)}
              </option>
            ))}
          </select>
        </div>

        {/* Widget List */}
        <div
          style={{
            flex: 1,
            overflow: 'auto',
            padding: 20,
          }}
        >
          {filteredWidgets.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: 40,
                color: theme.text.tertiary,
              }}
            >
              <SNIcon name="box" size="lg" style={{ marginBottom: 12, opacity: 0.5 }} />
              <div style={{ fontSize: 14, marginBottom: 8 }}>
                {resolvedTab === 'canvas'
                  ? 'No widgets on canvas yet'
                  : resolvedTab === 'template'
                    ? 'No templates match your search'
                    : 'No library widgets match your search'}
              </div>
              {resolvedTab === 'canvas' && (
                <div style={{ fontSize: 12, color: theme.text.tertiary, marginBottom: 16 }}>
                  {showTemplatesTab
                    ? 'Add widgets to the main canvas first, or switch to the Templates tab'
                    : 'Add widgets to the main canvas first'}
                </div>
              )}
              {resolvedTab === 'canvas' && showTemplatesTab && selectableTemplates.length > 0 && (
                <button
                  onClick={() => setActiveTab('template')}
                  style={{
                    padding: '8px 16px',
                    background: theme.accent,
                    border: 'none',
                    borderRadius: 6,
                    color: '#fff',
                    fontSize: 13,
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  Browse Templates ({selectableTemplates.length})
                </button>
              )}
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, 1fr)',
                gap: 12,
              }}
            >
              {filteredWidgets.map(widget => {
                const isDisabled = requireTemplateDefinition
                  && widget.source === 'template'
                  && !registryDefinitionIds.has(widget.definitionId || '');
                return (
                  <WidgetCard
                    key={widget.id}
                    widget={widget}
                    onSelect={() => handleSelect(widget)}
                    disabled={isDisabled}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// =============================================================================
// WIDGET CARD
// =============================================================================

interface WidgetCardProps {
  widget: SelectableWidget;
  onSelect: () => void;
  disabled?: boolean;
}

const WidgetCard: React.FC<WidgetCardProps> = ({ widget, onSelect, disabled = false }) => {
  const [isHovered, setIsHovered] = useState(false);

  const categoryColors: Record<string, string> = {
    data: '#3B82F6',
    ui: '#8B5CF6',
    input: '#10B981',
    display: '#F59E0B',
    logic: '#EF4444',
    integration: '#14B8A6',
    ai: '#EC4899',
    utility: '#6B7280',
  };

  const categoryColor = categoryColors[widget.category] || '#6B7280';

  return (
    <div
      onClick={disabled ? undefined : onSelect}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        padding: 14,
        background: isHovered ? theme.bg.tertiary : theme.bg.secondary,
        border: `1px solid ${isHovered ? categoryColor : theme.border}`,
        borderRadius: 8,
        cursor: disabled ? 'not-allowed' : 'pointer',
        transition: 'all 0.15s',
        opacity: disabled ? 0.6 : 1,
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        {/* Source badge */}
        <div
          style={{
            fontSize: 9,
            fontWeight: 600,
            textTransform: 'uppercase',
            padding: '2px 6px',
            borderRadius: 3,
            background: widget.source === 'canvas' ? 'rgba(59, 130, 246, 0.2)' : 'rgba(139, 92, 246, 0.2)',
            color: widget.source === 'canvas' ? '#3B82F6' : '#8B5CF6',
          }}
        >
          {widget.source}
        </div>
        {/* Category badge */}
        <div
          style={{
            fontSize: 9,
            fontWeight: 500,
            padding: '2px 6px',
            borderRadius: 3,
            background: `${categoryColor}20`,
            color: categoryColor,
          }}
        >
          {widget.category}
        </div>
      </div>
      {disabled && (
        <div style={{
          marginTop: 6,
          fontSize: 11,
          color: theme.text.tertiary,
        }}>
          Not available for pipeline yet
        </div>
      )}

      {/* Name */}
      <div
        style={{
          fontSize: 14,
          fontWeight: 600,
          color: theme.text.primary,
          marginBottom: 4,
        }}
      >
        {widget.name}
      </div>

      {/* Description */}
      {widget.description && (
        <div
          style={{
            fontSize: 11,
            color: theme.text.tertiary,
            lineHeight: 1.4,
            marginBottom: 10,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
          }}
        >
          {widget.description}
        </div>
      )}

      {/* Ports */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {widget.inputs.length > 0 && (
          <div
            style={{
              fontSize: 10,
              color: theme.text.tertiary,
              background: theme.bg.primary,
              padding: '3px 8px',
              borderRadius: 4,
              display: 'flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <span style={{ color: '#10B981' }}>IN</span>
            {widget.inputs.length}
          </div>
        )}
        {widget.outputs.length > 0 && (
          <div
            style={{
              fontSize: 10,
              color: theme.text.tertiary,
              background: theme.bg.primary,
              padding: '3px 8px',
              borderRadius: 4,
              display: 'flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <span style={{ color: '#F59E0B' }}>OUT</span>
            {widget.outputs.length}
          </div>
        )}
      </div>
    </div>
  );
};

export default WidgetSelector;
