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
  /** Optional widget definition ID to instantiate on canvas */
  definitionId?: string;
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
  | 'utility'
  | 'vector'
  | 'social'
  | 'analytics'
  | 'media';

export interface WidgetTemplateLibraryProps {
  onSelectTemplate: (template: WidgetTemplate) => void;
  onClose?: () => void;
}

// =============================================================================
// TEMPLATE DATA
// =============================================================================

export const WIDGET_TEMPLATES: WidgetTemplate[] = [
  // Data Templates
  {
    id: 'data-list',
    name: 'Data List',
    description: 'Display a scrollable list of items with selection',
    category: 'data',
    icon: 'list',
    tags: ['list', 'items', 'scroll', 'select'],
    definitionId: 'notes-database-widget',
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
    definitionId: 'notes-database-widget',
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
    definitionId: 'transport-monitor',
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
    definitionId: 'polaroid-widget',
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
    definitionId: 'prompt-options-widget',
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
    definitionId: 'folder-widget',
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
    definitionId: 'word-processor-widget',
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
    definitionId: 'text-tool',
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
    definitionId: 'gradient-maker',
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
    definitionId: 'identity-debugger',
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
    definitionId: 'gallery-widget',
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
    definitionId: 'preview-player-widget',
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

  // Vector Templates
  {
    id: 'vector-color-picker',
    name: 'Color Picker',
    description: 'Advanced color selection with palettes and eyedropper',
    category: 'vector',
    icon: 'droplet',
    tags: ['color', 'picker', 'palette', 'eyedropper', 'hsl', 'rgb'],
    suggestedInputs: ['initialColor', 'palette[]', 'format'],
    suggestedOutputs: ['color', 'onChange'],
    complexity: 'moderate',
  },
  {
    id: 'vector-shape-spawner',
    name: 'Shape Spawner',
    description: 'Generate and spawn vector shapes on canvas',
    category: 'vector',
    icon: 'hexagon',
    tags: ['shape', 'spawn', 'vector', 'circle', 'rectangle', 'polygon'],
    suggestedInputs: ['shapeType', 'size', 'position', 'style'],
    suggestedOutputs: ['shapeId', 'onSpawn'],
    complexity: 'moderate',
  },
  {
    id: 'vector-transform-panel',
    name: 'Transform Panel',
    description: 'Control position, rotation, and scale of elements',
    category: 'vector',
    icon: 'move',
    tags: ['transform', 'position', 'rotation', 'scale', 'move'],
    suggestedInputs: ['target', 'constraints'],
    suggestedOutputs: ['transform', 'onChange'],
    complexity: 'simple',
  },
  {
    id: 'vector-layer-manager',
    name: 'Layer Manager',
    description: 'Manage canvas layers with ordering and visibility',
    category: 'vector',
    icon: 'layers',
    tags: ['layers', 'order', 'visibility', 'lock', 'organize'],
    suggestedInputs: ['layers[]'],
    suggestedOutputs: ['selectedLayer', 'layerOrder', 'onReorder'],
    complexity: 'complex',
  },

  // Social Templates
  {
    id: 'social-presence',
    name: 'Presence Indicator',
    description: 'Show online/offline status of users',
    category: 'social',
    icon: 'circle',
    tags: ['presence', 'online', 'offline', 'status', 'user'],
    suggestedInputs: ['userId', 'showLastSeen'],
    suggestedOutputs: ['status', 'lastSeen'],
    complexity: 'simple',
  },
  {
    id: 'social-reactions',
    name: 'Reaction Buttons',
    description: 'Emoji reactions with counts and animations',
    category: 'social',
    icon: 'heart',
    tags: ['reactions', 'emoji', 'like', 'love', 'feedback'],
    suggestedInputs: ['reactions[]', 'allowedEmojis', 'userId'],
    suggestedOutputs: ['reactionCounts', 'onReact'],
    complexity: 'moderate',
  },
  {
    id: 'social-comments',
    name: 'Comment Thread',
    description: 'Nested comment thread with replies',
    category: 'social',
    icon: 'messageSquare',
    tags: ['comments', 'thread', 'reply', 'discussion', 'chat'],
    suggestedInputs: ['comments[]', 'userId', 'maxDepth'],
    suggestedOutputs: ['newComment', 'onReply', 'onDelete'],
    complexity: 'complex',
  },

  // Analytics Templates
  {
    id: 'analytics-counter',
    name: 'Live Counter',
    description: 'Animated counter with formatting options',
    category: 'analytics',
    icon: 'hash',
    tags: ['counter', 'number', 'live', 'animate', 'count'],
    suggestedInputs: ['value', 'prefix', 'suffix', 'format'],
    suggestedOutputs: ['displayValue'],
    complexity: 'simple',
  },
  {
    id: 'analytics-sparkline',
    name: 'Sparkline Chart',
    description: 'Compact inline chart for trend visualization',
    category: 'analytics',
    icon: 'trendingUp',
    tags: ['sparkline', 'chart', 'trend', 'mini', 'inline'],
    suggestedInputs: ['data[]', 'color', 'height'],
    suggestedOutputs: ['hoveredValue'],
    complexity: 'simple',
  },
  {
    id: 'analytics-gauge',
    name: 'Gauge Meter',
    description: 'Circular gauge for displaying metrics',
    category: 'analytics',
    icon: 'activity',
    tags: ['gauge', 'meter', 'progress', 'circular', 'metric'],
    suggestedInputs: ['value', 'min', 'max', 'thresholds[]'],
    suggestedOutputs: ['percentage', 'status'],
    complexity: 'moderate',
  },

  // Media Templates
  {
    id: 'media-audio',
    name: 'Audio Player',
    description: 'Audio playback with waveform visualization',
    category: 'media',
    icon: 'volume2',
    tags: ['audio', 'music', 'player', 'waveform', 'sound'],
    suggestedInputs: ['src', 'autoplay', 'showWaveform'],
    suggestedOutputs: ['currentTime', 'duration', 'isPlaying'],
    complexity: 'moderate',
  },
  {
    id: 'media-video',
    name: 'Video Embed',
    description: 'Video player with controls and subtitles',
    category: 'media',
    icon: 'video',
    tags: ['video', 'player', 'embed', 'youtube', 'vimeo'],
    suggestedInputs: ['src', 'poster', 'subtitles', 'autoplay'],
    suggestedOutputs: ['currentTime', 'duration', 'isPlaying'],
    complexity: 'moderate',
  },
  {
    id: 'media-camera',
    name: 'Camera Capture',
    description: 'Webcam feed with snapshot capability',
    category: 'media',
    icon: 'camera',
    tags: ['camera', 'webcam', 'capture', 'snapshot', 'stream'],
    suggestedInputs: ['facingMode', 'resolution'],
    suggestedOutputs: ['snapshot', 'stream', 'onCapture'],
    complexity: 'complex',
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
  vector: { label: 'Vector', icon: 'penTool', color: '#F97316' },
  social: { label: 'Social', icon: 'users', color: '#14B8A6' },
  analytics: { label: 'Analytics', icon: 'barChart2', color: '#8B5CF6' },
  media: { label: 'Media', icon: 'video', color: '#EF4444' },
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
            <SNIcon name="box" size="lg" style={{ marginBottom: 12 }} />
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

// Complexity colors for indicator dots
const COMPLEXITY_COLORS: Record<WidgetTemplate['complexity'], string> = {
  simple: '#10B981',    // Green
  moderate: '#F59E0B',  // Amber
  complex: '#EF4444',   // Red
};

const TemplateCard: React.FC<TemplateCardProps> = ({
  template,
  isHovered,
  onHover,
  onLeave,
  onSelect,
}) => {
  const categoryColor = CATEGORY_INFO[template.category].color;
  const complexityColor = COMPLEXITY_COLORS[template.complexity];
  const inputCount = template.suggestedInputs?.length || 0;
  const outputCount = template.suggestedOutputs?.length || 0;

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
        transform: isHovered ? 'translateY(-2px)' : 'none',
        boxShadow: isHovered ? `0 4px 12px ${categoryColor}20` : 'none',
      }}
    >
      {/* Header: Icon + Complexity */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 8 }}>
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
            color: categoryColor,
          }}
        >
          <SNIcon name={template.icon as any} size="sm" />
        </div>

        {/* Complexity Dot */}
        <div
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: complexityColor,
          }}
          title={`Complexity: ${template.complexity}`}
        />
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
          marginBottom: 8,
        }}
      >
        {template.description}
      </div>

      {/* Footer: Port counts */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {/* Inputs */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 3,
            fontSize: 9,
            color: theme.text.tertiary,
          }}
          title={`${inputCount} input(s)`}
        >
          <SNIcon name="download" size="xs" style={{ opacity: 0.7 }} />
          <span>{inputCount}</span>
        </div>

        {/* Outputs */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 3,
            fontSize: 9,
            color: theme.text.tertiary,
          }}
          title={`${outputCount} output(s)`}
        >
          <SNIcon name="upload" size="xs" style={{ opacity: 0.7 }} />
          <span>{outputCount}</span>
        </div>

        {/* Spacer */}
        <div style={{ flex: 1 }} />

        {/* Complexity Badge (smaller, right-aligned) */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            padding: '2px 5px',
            background: `${complexityColor}15`,
            borderRadius: 3,
            fontSize: 8,
            color: complexityColor,
            fontWeight: 500,
            textTransform: 'uppercase',
          }}
        >
          {template.complexity}
        </div>
      </div>
    </div>
  );
};

export default WidgetTemplateLibrary;
