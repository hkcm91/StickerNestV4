/**
 * StickerNest Widget Lab - Widget Template Library
 *
 * A library of pre-built widget templates that can be quickly
 * added to the canvas as planned nodes. Organized by category
 * with search and filtering capabilities.
 */

import React, { useState, useMemo, useCallback } from 'react';
import { SNIcon } from '../../../shared-ui/SNIcon';
import { theme } from '../../theme';

// =============================================================================
// TYPES
// =============================================================================

export interface WidgetTemplate {
  id: string;
  name: string;
  description: string;
  category: TemplateCategory;
  icon: string;
  tags: string[];
  suggestedInputs?: string[];
  suggestedOutputs?: string[];
  complexity: 'simple' | 'moderate' | 'complex';
  previewImage?: string;
}

export type TemplateCategory =
  | 'data'
  | 'ui'
  | 'input'
  | 'display'
  | 'logic'
  | 'integration'
  | 'ai'
  | 'utility';

export interface WidgetTemplateLibraryProps {
  onSelectTemplate: (template: WidgetTemplate) => void;
  onClose?: () => void;
}

// =============================================================================
// TEMPLATE DATA
// =============================================================================

const WIDGET_TEMPLATES: WidgetTemplate[] = [
  // Data Templates
  {
    id: 'data-list',
    name: 'Data List',
    description: 'Display a scrollable list of items with selection',
    category: 'data',
    icon: 'list',
    tags: ['list', 'items', 'scroll', 'select'],
    suggestedInputs: ['items[]'],
    suggestedOutputs: ['selectedItem', 'selectedIndex'],
    complexity: 'simple',
  },
  {
    id: 'data-table',
    name: 'Data Table',
    description: 'Tabular data display with sorting and filtering',
    category: 'data',
    icon: 'table',
    tags: ['table', 'grid', 'sort', 'filter'],
    suggestedInputs: ['rows[]', 'columns[]'],
    suggestedOutputs: ['selectedRow', 'sortConfig'],
    complexity: 'moderate',
  },
  {
    id: 'data-chart',
    name: 'Chart Widget',
    description: 'Visualize data with bar, line, or pie charts',
    category: 'data',
    icon: 'barChart2',
    tags: ['chart', 'graph', 'visualization', 'analytics'],
    suggestedInputs: ['data[]', 'chartType'],
    suggestedOutputs: ['hoveredPoint'],
    complexity: 'moderate',
  },

  // UI Templates
  {
    id: 'ui-card',
    name: 'Content Card',
    description: 'Versatile card with image, title, and actions',
    category: 'ui',
    icon: 'square',
    tags: ['card', 'content', 'image', 'actions'],
    suggestedInputs: ['title', 'image', 'content'],
    suggestedOutputs: ['onClick'],
    complexity: 'simple',
  },
  {
    id: 'ui-modal',
    name: 'Modal Dialog',
    description: 'Popup modal with customizable content',
    category: 'ui',
    icon: 'maximize2',
    tags: ['modal', 'dialog', 'popup', 'overlay'],
    suggestedInputs: ['title', 'content', 'isOpen'],
    suggestedOutputs: ['onClose', 'onConfirm'],
    complexity: 'moderate',
  },
  {
    id: 'ui-tabs',
    name: 'Tab Container',
    description: 'Tabbed interface for organizing content',
    category: 'ui',
    icon: 'layers',
    tags: ['tabs', 'navigation', 'organize'],
    suggestedInputs: ['tabs[]'],
    suggestedOutputs: ['activeTab'],
    complexity: 'moderate',
  },

  // Input Templates
  {
    id: 'input-form',
    name: 'Form Builder',
    description: 'Dynamic form with validation',
    category: 'input',
    icon: 'edit3',
    tags: ['form', 'input', 'validation', 'fields'],
    suggestedInputs: ['fields[]', 'initialValues'],
    suggestedOutputs: ['values', 'isValid', 'onSubmit'],
    complexity: 'complex',
  },
  {
    id: 'input-search',
    name: 'Search Box',
    description: 'Search input with suggestions',
    category: 'input',
    icon: 'search',
    tags: ['search', 'filter', 'autocomplete'],
    suggestedInputs: ['placeholder', 'suggestions[]'],
    suggestedOutputs: ['query', 'onSearch'],
    complexity: 'simple',
  },
  {
    id: 'input-slider',
    name: 'Range Slider',
    description: 'Numeric range input with visual feedback',
    category: 'input',
    icon: 'sliders',
    tags: ['slider', 'range', 'number', 'adjust'],
    suggestedInputs: ['min', 'max', 'step', 'value'],
    suggestedOutputs: ['value', 'onChange'],
    complexity: 'simple',
  },

  // Display Templates
  {
    id: 'display-avatar',
    name: 'Avatar Display',
    description: 'User avatar with status indicator',
    category: 'display',
    icon: 'user',
    tags: ['avatar', 'profile', 'user', 'image'],
    suggestedInputs: ['imageUrl', 'name', 'status'],
    suggestedOutputs: ['onClick'],
    complexity: 'simple',
  },
  {
    id: 'display-gallery',
    name: 'Image Gallery',
    description: 'Grid gallery with lightbox preview',
    category: 'display',
    icon: 'grid',
    tags: ['gallery', 'images', 'grid', 'lightbox'],
    suggestedInputs: ['images[]'],
    suggestedOutputs: ['selectedImage'],
    complexity: 'moderate',
  },
  {
    id: 'display-timeline',
    name: 'Timeline View',
    description: 'Chronological event timeline',
    category: 'display',
    icon: 'clock',
    tags: ['timeline', 'history', 'events', 'chronological'],
    suggestedInputs: ['events[]'],
    suggestedOutputs: ['selectedEvent'],
    complexity: 'moderate',
  },

  // Logic Templates
  {
    id: 'logic-filter',
    name: 'Data Filter',
    description: 'Filter and transform data streams',
    category: 'logic',
    icon: 'filter',
    tags: ['filter', 'transform', 'logic', 'process'],
    suggestedInputs: ['data[]', 'conditions'],
    suggestedOutputs: ['filtered[]'],
    complexity: 'moderate',
  },
  {
    id: 'logic-switch',
    name: 'Conditional Switch',
    description: 'Route data based on conditions',
    category: 'logic',
    icon: 'gitBranch',
    tags: ['switch', 'condition', 'route', 'branch'],
    suggestedInputs: ['value', 'conditions[]'],
    suggestedOutputs: ['result', 'matchedCase'],
    complexity: 'simple',
  },
  {
    id: 'logic-timer',
    name: 'Timer/Scheduler',
    description: 'Trigger actions at intervals',
    category: 'logic',
    icon: 'clock',
    tags: ['timer', 'schedule', 'interval', 'trigger'],
    suggestedInputs: ['interval', 'enabled'],
    suggestedOutputs: ['onTick', 'count'],
    complexity: 'simple',
  },

  // Integration Templates
  {
    id: 'integration-api',
    name: 'API Connector',
    description: 'Connect to external REST APIs',
    category: 'integration',
    icon: 'cloud',
    tags: ['api', 'rest', 'fetch', 'external'],
    suggestedInputs: ['endpoint', 'method', 'body'],
    suggestedOutputs: ['response', 'loading', 'error'],
    complexity: 'complex',
  },
  {
    id: 'integration-webhook',
    name: 'Webhook Handler',
    description: 'Receive and process webhooks',
    category: 'integration',
    icon: 'zap',
    tags: ['webhook', 'trigger', 'receive', 'event'],
    suggestedInputs: ['path', 'secret'],
    suggestedOutputs: ['payload', 'headers'],
    complexity: 'moderate',
  },

  // AI Templates
  {
    id: 'ai-chat',
    name: 'AI Chat Interface',
    description: 'Conversational AI chat widget',
    category: 'ai',
    icon: 'messageCircle',
    tags: ['ai', 'chat', 'conversation', 'assistant'],
    suggestedInputs: ['systemPrompt', 'context'],
    suggestedOutputs: ['messages[]', 'response'],
    complexity: 'complex',
  },
  {
    id: 'ai-summarize',
    name: 'AI Summarizer',
    description: 'Summarize text content with AI',
    category: 'ai',
    icon: 'fileText',
    tags: ['ai', 'summarize', 'text', 'nlp'],
    suggestedInputs: ['content', 'maxLength'],
    suggestedOutputs: ['summary'],
    complexity: 'moderate',
  },
  {
    id: 'ai-classifier',
    name: 'AI Classifier',
    description: 'Classify content into categories',
    category: 'ai',
    icon: 'tag',
    tags: ['ai', 'classify', 'categorize', 'ml'],
    suggestedInputs: ['content', 'categories[]'],
    suggestedOutputs: ['category', 'confidence'],
    complexity: 'moderate',
  },

  // Utility Templates
  {
    id: 'utility-debug',
    name: 'Debug Logger',
    description: 'Log and inspect data flow',
    category: 'utility',
    icon: 'terminal',
    tags: ['debug', 'log', 'inspect', 'dev'],
    suggestedInputs: ['data'],
    suggestedOutputs: ['passthrough'],
    complexity: 'simple',
  },
  {
    id: 'utility-notification',
    name: 'Notification',
    description: 'Display toast notifications',
    category: 'utility',
    icon: 'bell',
    tags: ['notification', 'toast', 'alert', 'message'],
    suggestedInputs: ['message', 'type', 'duration'],
    suggestedOutputs: ['onDismiss'],
    complexity: 'simple',
  },
];

const CATEGORY_INFO: Record<TemplateCategory, { label: string; icon: string; color: string }> = {
  data: { label: 'Data', icon: 'database', color: '#3B82F6' },
  ui: { label: 'UI Components', icon: 'layout', color: '#8B5CF6' },
  input: { label: 'Input', icon: 'edit3', color: '#10B981' },
  display: { label: 'Display', icon: 'monitor', color: '#F59E0B' },
  logic: { label: 'Logic', icon: 'gitBranch', color: '#EC4899' },
  integration: { label: 'Integration', icon: 'cloud', color: '#06B6D4' },
  ai: { label: 'AI', icon: 'sparkles', color: '#A855F7' },
  utility: { label: 'Utility', icon: 'tool', color: '#6B7280' },
};

// =============================================================================
// COMPONENT
// =============================================================================

export const WidgetTemplateLibrary: React.FC<WidgetTemplateLibraryProps> = ({
  onSelectTemplate,
  onClose,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<TemplateCategory | 'all'>('all');
  const [hoveredTemplate, setHoveredTemplate] = useState<string | null>(null);

  // Filter templates
  const filteredTemplates = useMemo(() => {
    let result = WIDGET_TEMPLATES;

    // Filter by category
    if (selectedCategory !== 'all') {
      result = result.filter(t => t.category === selectedCategory);
    }

    // Filter by search
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(t =>
        t.name.toLowerCase().includes(query) ||
        t.description.toLowerCase().includes(query) ||
        t.tags.some(tag => tag.includes(query))
      );
    }

    return result;
  }, [selectedCategory, searchQuery]);

  // Group templates by category for display
  const groupedTemplates = useMemo(() => {
    if (selectedCategory !== 'all') {
      return { [selectedCategory]: filteredTemplates };
    }
    return filteredTemplates.reduce((acc, template) => {
      if (!acc[template.category]) {
        acc[template.category] = [];
      }
      acc[template.category].push(template);
      return acc;
    }, {} as Record<TemplateCategory, WidgetTemplate[]>);
  }, [filteredTemplates, selectedCategory]);

  const handleSelect = useCallback((template: WidgetTemplate) => {
    onSelectTemplate(template);
  }, [onSelectTemplate]);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        background: theme.bg.secondary,
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 16px',
          borderBottom: `1px solid ${theme.border}`,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <SNIcon name="grid" size="sm" style={{ color: theme.accentPurple }} />
          <span style={{ fontSize: 14, fontWeight: 600, color: theme.text.primary }}>
            Widget Templates
          </span>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 24,
              height: 24,
              padding: 0,
              background: 'transparent',
              border: 'none',
              borderRadius: 4,
              color: theme.text.tertiary,
              cursor: 'pointer',
            }}
          >
            <SNIcon name="x" size="sm" />
          </button>
        )}
      </div>

      {/* Search */}
      <div style={{ padding: '12px 16px' }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '8px 12px',
            background: theme.bg.tertiary,
            borderRadius: 6,
            border: `1px solid ${theme.border}`,
          }}
        >
          <SNIcon name="search" size="sm" style={{ color: theme.text.tertiary }} />
          <input
            type="text"
            placeholder="Search templates..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              fontSize: 13,
              color: theme.text.primary,
            }}
          />
        </div>
      </div>

      {/* Category Tabs */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 4,
          padding: '0 16px 12px',
        }}
      >
        <CategoryTab
          label="All"
          active={selectedCategory === 'all'}
          onClick={() => setSelectedCategory('all')}
        />
        {(Object.keys(CATEGORY_INFO) as TemplateCategory[]).map(cat => (
          <CategoryTab
            key={cat}
            label={CATEGORY_INFO[cat].label}
            icon={CATEGORY_INFO[cat].icon}
            color={CATEGORY_INFO[cat].color}
            active={selectedCategory === cat}
            onClick={() => setSelectedCategory(cat)}
          />
        ))}
      </div>

      {/* Template Grid */}
      <div
        style={{
          flex: 1,
          overflow: 'auto',
          padding: '0 16px 16px',
        }}
      >
        {Object.entries(groupedTemplates).map(([category, templates]) => (
          <div key={category} style={{ marginBottom: 16 }}>
            {selectedCategory === 'all' && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  marginBottom: 8,
                  color: CATEGORY_INFO[category as TemplateCategory].color,
                  fontSize: 12,
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px',
                }}
              >
                <SNIcon
                  name={CATEGORY_INFO[category as TemplateCategory].icon as any}
                  size="xs"
                />
                {CATEGORY_INFO[category as TemplateCategory].label}
              </div>
            )}

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
                gap: 8,
              }}
            >
              {templates.map(template => (
                <TemplateCard
                  key={template.id}
                  template={template}
                  isHovered={hoveredTemplate === template.id}
                  onHover={() => setHoveredTemplate(template.id)}
                  onLeave={() => setHoveredTemplate(null)}
                  onSelect={() => handleSelect(template)}
                />
              ))}
            </div>
          </div>
        ))}

        {filteredTemplates.length === 0 && (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 32,
              color: theme.text.tertiary,
            }}
          >
            <SNIcon name="inbox" size="lg" style={{ marginBottom: 12 }} />
            <span style={{ fontSize: 13 }}>No templates found</span>
          </div>
        )}
      </div>
    </div>
  );
};

// =============================================================================
// SUB-COMPONENTS
// =============================================================================

interface CategoryTabProps {
  label: string;
  icon?: string;
  color?: string;
  active: boolean;
  onClick: () => void;
}

const CategoryTab: React.FC<CategoryTabProps> = ({
  label,
  icon,
  color,
  active,
  onClick,
}) => (
  <button
    onClick={onClick}
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: 4,
      padding: '4px 10px',
      background: active ? (color || theme.accentPurple) : 'transparent',
      border: `1px solid ${active ? 'transparent' : theme.border}`,
      borderRadius: 4,
      color: active ? 'white' : theme.text.tertiary,
      fontSize: 11,
      fontWeight: 500,
      cursor: 'pointer',
      transition: 'all 0.15s',
    }}
  >
    {icon && <SNIcon name={icon as any} size="xs" />}
    {label}
  </button>
);

interface TemplateCardProps {
  template: WidgetTemplate;
  isHovered: boolean;
  onHover: () => void;
  onLeave: () => void;
  onSelect: () => void;
}

const TemplateCard: React.FC<TemplateCardProps> = ({
  template,
  isHovered,
  onHover,
  onLeave,
  onSelect,
}) => {
  const categoryColor = CATEGORY_INFO[template.category].color;

  return (
    <div
      onClick={onSelect}
      onMouseEnter={onHover}
      onMouseLeave={onLeave}
      style={{
        padding: 12,
        background: isHovered ? theme.bg.tertiary : theme.bg.primary,
        border: `1px solid ${isHovered ? categoryColor : theme.border}`,
        borderRadius: 8,
        cursor: 'pointer',
        transition: 'all 0.15s',
      }}
    >
      {/* Icon */}
      <div
        style={{
          width: 32,
          height: 32,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: `${categoryColor}20`,
          borderRadius: 6,
          marginBottom: 8,
          color: categoryColor,
        }}
      >
        <SNIcon name={template.icon as any} size="sm" />
      </div>

      {/* Name */}
      <div
        style={{
          fontSize: 12,
          fontWeight: 600,
          color: theme.text.primary,
          marginBottom: 4,
        }}
      >
        {template.name}
      </div>

      {/* Description */}
      <div
        style={{
          fontSize: 10,
          color: theme.text.tertiary,
          lineHeight: 1.4,
        }}
      >
        {template.description}
      </div>

      {/* Complexity Badge */}
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          marginTop: 8,
          padding: '2px 6px',
          background: theme.bg.tertiary,
          borderRadius: 3,
          fontSize: 9,
          color: theme.text.tertiary,
          textTransform: 'uppercase',
        }}
      >
        {template.complexity}
      </div>
    </div>
  );
};

export default WidgetTemplateLibrary;
