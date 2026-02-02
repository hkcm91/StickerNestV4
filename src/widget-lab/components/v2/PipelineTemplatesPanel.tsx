/**
 * StickerNest Widget Lab - Pipeline Templates Panel
 *
 * Panel for browsing, loading, and managing saved pipeline templates.
 */

import React, { useState, useMemo, useCallback } from 'react';
import { SNIcon } from '../../../shared-ui/SNIcon';
import { theme } from '../../theme';
import type { PipelineTemplate, PipelineTemplateCategory } from '../../../types/domain';
import { pipelineTemplateService } from '../../../services/pipelineTemplateService';

// =============================================================================
// TYPES
// =============================================================================

export interface PipelineTemplatesPanelProps {
  onClose: () => void;
  onLoadTemplate: (templateId: string) => void;
}

// =============================================================================
// CONSTANTS
// =============================================================================

const CATEGORY_COLORS: Record<PipelineTemplateCategory, string> = {
  'data-flow': '#3B82F6',
  'ui-interaction': '#8B5CF6',
  'automation': '#F59E0B',
  'integration': '#10B981',
  'ai': '#EC4899',
  'utility': '#6B7280',
  'custom': '#14B8A6',
};

const CATEGORY_LABELS: Record<PipelineTemplateCategory, string> = {
  'data-flow': 'Data Flow',
  'ui-interaction': 'UI Interaction',
  'automation': 'Automation',
  'integration': 'Integration',
  'ai': 'AI',
  'utility': 'Utility',
  'custom': 'Custom',
};

// =============================================================================
// COMPONENT
// =============================================================================

export const PipelineTemplatesPanel: React.FC<PipelineTemplatesPanelProps> = ({
  onClose,
  onLoadTemplate,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<PipelineTemplateCategory | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [templates, setTemplates] = useState(() => pipelineTemplateService.getAllTemplates());

  // Filter templates
  const filteredTemplates = useMemo(() => {
    let result = templates;

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(t =>
        t.name.toLowerCase().includes(query) ||
        t.description.toLowerCase().includes(query) ||
        t.tags.some(tag => tag.toLowerCase().includes(query))
      );
    }

    if (selectedCategory) {
      result = result.filter(t => t.category === selectedCategory);
    }

    // Sort by favorite first, then by name
    return result.sort((a, b) => {
      if (a.isFavorite && !b.isFavorite) return -1;
      if (!a.isFavorite && b.isFavorite) return 1;
      return a.name.localeCompare(b.name);
    });
  }, [templates, searchQuery, selectedCategory]);

  // Get unique categories from templates
  const availableCategories = useMemo(() => {
    const cats = new Set(templates.map(t => t.category));
    return Array.from(cats);
  }, [templates]);

  const handleDelete = useCallback((templateId: string) => {
    pipelineTemplateService.deleteTemplate(templateId);
    setTemplates(pipelineTemplateService.getAllTemplates());
    setDeleteConfirmId(null);
  }, []);

  const handleToggleFavorite = useCallback((templateId: string) => {
    const template = templates.find(t => t.id === templateId);
    if (template) {
      pipelineTemplateService.updateTemplate(templateId, { isFavorite: !template.isFavorite });
      setTemplates(pipelineTemplateService.getAllTemplates());
    }
  }, [templates]);

  const handleExport = useCallback((templateId: string) => {
    pipelineTemplateService.downloadTemplate(templateId);
  }, []);

  const handleExportAll = useCallback(() => {
    pipelineTemplateService.downloadAllTemplates();
  }, []);

  const handleImport = useCallback(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      const text = await file.text();
      const result = pipelineTemplateService.importTemplate(text);
      if (result.success) {
        setTemplates(pipelineTemplateService.getAllTemplates());
      } else {
        // Try importing as backup
        const backupResult = pipelineTemplateService.importTemplatesBackup(text);
        if (backupResult.success) {
          setTemplates(pipelineTemplateService.getAllTemplates());
        }
      }
    };
    input.click();
  }, []);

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
          width: 700,
          maxWidth: '90vw',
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
            <SNIcon name="layers" size="md" color={theme.accent} />
            <span style={{ fontSize: 16, fontWeight: 600, color: theme.text.primary }}>
              Saved Pipeline Templates
            </span>
            <span style={{
              fontSize: 11,
              padding: '2px 8px',
              background: theme.bg.tertiary,
              borderRadius: 10,
              color: theme.text.secondary,
            }}>
              {templates.length}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              onClick={handleImport}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 12px',
                background: 'transparent',
                border: `1px solid ${theme.border}`,
                borderRadius: 6,
                color: theme.text.secondary,
                fontSize: 12,
                cursor: 'pointer',
              }}
              title="Import templates"
            >
              <SNIcon name="upload" size="sm" />
              Import
            </button>
            {templates.length > 0 && (
              <button
                onClick={handleExportAll}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 12px',
                  background: 'transparent',
                  border: `1px solid ${theme.border}`,
                  borderRadius: 6,
                  color: theme.text.secondary,
                  fontSize: 12,
                  cursor: 'pointer',
                }}
                title="Export all templates"
              >
                <SNIcon name="download" size="sm" />
                Export All
              </button>
            )}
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
        </div>

        {/* Search and Filter */}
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
          <div style={{ flex: 1, position: 'relative' }}>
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
              placeholder="Search templates..."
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
            onChange={e => setSelectedCategory((e.target.value as PipelineTemplateCategory) || null)}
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
            {availableCategories.map(cat => (
              <option key={cat} value={cat}>
                {CATEGORY_LABELS[cat]}
              </option>
            ))}
          </select>
        </div>

        {/* Template List */}
        <div style={{ flex: 1, overflow: 'auto', padding: 20 }}>
          {filteredTemplates.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: 40,
                color: theme.text.tertiary,
              }}
            >
              <SNIcon name="box" size="lg" style={{ marginBottom: 12, opacity: 0.5 }} />
              <div style={{ fontSize: 14 }}>
                {templates.length === 0
                  ? 'No saved templates yet. Create one by clicking "Save Pipeline" when you have planned nodes.'
                  : 'No templates match your search.'}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {filteredTemplates.map(template => (
                <TemplateCard
                  key={template.id}
                  template={template}
                  onLoad={() => onLoadTemplate(template.id)}
                  onDelete={() => setDeleteConfirmId(template.id)}
                  onToggleFavorite={() => handleToggleFavorite(template.id)}
                  onExport={() => handleExport(template.id)}
                  showDeleteConfirm={deleteConfirmId === template.id}
                  onConfirmDelete={() => handleDelete(template.id)}
                  onCancelDelete={() => setDeleteConfirmId(null)}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// =============================================================================
// TEMPLATE CARD
// =============================================================================

interface TemplateCardProps {
  template: PipelineTemplate;
  onLoad: () => void;
  onDelete: () => void;
  onToggleFavorite: () => void;
  onExport: () => void;
  showDeleteConfirm: boolean;
  onConfirmDelete: () => void;
  onCancelDelete: () => void;
}

const TemplateCard: React.FC<TemplateCardProps> = ({
  template,
  onLoad,
  onDelete,
  onToggleFavorite,
  onExport,
  showDeleteConfirm,
  onConfirmDelete,
  onCancelDelete,
}) => {
  const [isHovered, setIsHovered] = useState(false);

  const categoryColor = CATEGORY_COLORS[template.category] || '#6B7280';

  const complexityColors = {
    simple: '#10B981',
    moderate: '#F59E0B',
    complex: '#EF4444',
  };

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        padding: 16,
        background: isHovered ? theme.bg.tertiary : theme.bg.secondary,
        border: `1px solid ${isHovered ? categoryColor : theme.border}`,
        borderRadius: 8,
        transition: 'all 0.15s',
      }}
    >
      {showDeleteConfirm ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ color: theme.error, fontSize: 13 }}>
            Delete "{template.name}"?
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              onClick={onCancelDelete}
              style={{
                padding: '6px 12px',
                background: 'transparent',
                border: `1px solid ${theme.border}`,
                borderRadius: 4,
                color: theme.text.secondary,
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
            <button
              onClick={onConfirmDelete}
              style={{
                padding: '6px 12px',
                background: theme.error,
                border: 'none',
                borderRadius: 4,
                color: '#fff',
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              Delete
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Header */}
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {/* Favorite */}
              <button
                onClick={onToggleFavorite}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: 2,
                  display: 'flex',
                }}
              >
                <SNIcon
                  name="star"
                  size="sm"
                  color={template.isFavorite ? '#F59E0B' : theme.text.tertiary}
                  style={{ fill: template.isFavorite ? '#F59E0B' : 'none' }}
                />
              </button>

              {/* Category badge */}
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 500,
                  padding: '2px 8px',
                  borderRadius: 4,
                  background: `${categoryColor}20`,
                  color: categoryColor,
                }}
              >
                {CATEGORY_LABELS[template.category]}
              </span>

              {/* Complexity badge */}
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 500,
                  padding: '2px 8px',
                  borderRadius: 4,
                  background: `${complexityColors[template.complexity]}20`,
                  color: complexityColors[template.complexity],
                }}
              >
                {template.complexity}
              </span>
            </div>

            {/* Actions */}
            <div style={{ display: 'flex', gap: 4 }}>
              <button
                onClick={onExport}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: 4,
                  opacity: isHovered ? 1 : 0.5,
                  transition: 'opacity 0.15s',
                }}
                title="Export template"
              >
                <SNIcon name="download" size="sm" color={theme.text.tertiary} />
              </button>
              <button
                onClick={onDelete}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: 4,
                  opacity: isHovered ? 1 : 0.5,
                  transition: 'opacity 0.15s',
                }}
                title="Delete template"
              >
                <SNIcon name="trash2" size="sm" color={theme.text.tertiary} />
              </button>
            </div>
          </div>

          {/* Name */}
          <div style={{ fontSize: 14, fontWeight: 600, color: theme.text.primary, marginBottom: 4 }}>
            {template.name}
          </div>

          {/* Description */}
          {template.description && (
            <div
              style={{
                fontSize: 12,
                color: theme.text.tertiary,
                marginBottom: 10,
                lineHeight: 1.4,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
              }}
            >
              {template.description}
            </div>
          )}

          {/* Footer */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', gap: 8 }}>
              {/* Node count */}
              <span
                style={{
                  fontSize: 11,
                  color: theme.text.tertiary,
                  background: theme.bg.primary,
                  padding: '3px 8px',
                  borderRadius: 4,
                }}
              >
                {template.nodes.length} node{template.nodes.length !== 1 ? 's' : ''}
              </span>

              {/* Tags */}
              {template.tags.slice(0, 3).map(tag => (
                <span
                  key={tag}
                  style={{
                    fontSize: 10,
                    color: theme.text.tertiary,
                    background: theme.bg.primary,
                    padding: '2px 6px',
                    borderRadius: 3,
                  }}
                >
                  {tag}
                </span>
              ))}
            </div>

            {/* Load button */}
            <button
              onClick={onLoad}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 14px',
                background: 'linear-gradient(135deg, #3B82F6 0%, #2563EB 100%)',
                border: 'none',
                borderRadius: 6,
                color: '#fff',
                fontSize: 12,
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              <SNIcon name="download" size="sm" />
              Load
            </button>
          </div>
        </>
      )}
    </div>
  );
};

export default PipelineTemplatesPanel;
