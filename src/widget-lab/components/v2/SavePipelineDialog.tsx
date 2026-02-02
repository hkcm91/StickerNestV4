/**
 * StickerNest Widget Lab - Save Pipeline Dialog
 *
 * Dialog for saving the current pipeline as a reusable template.
 */

import React, { useState, useCallback } from 'react';
import { SNIcon } from '../../../shared-ui/SNIcon';
import { theme } from '../../theme';
import type { PipelineTemplateCategory } from '../../../types/domain';
import type { WidgetLabSession } from '../../../types/widgetLabExtended';
import { pipelineTemplateService } from '../../../services/pipelineTemplateService';

// =============================================================================
// TYPES
// =============================================================================

export interface SavePipelineDialogProps {
  session: WidgetLabSession;
  onClose: () => void;
  onSaved: (templateId: string) => void;
}

// =============================================================================
// CONSTANTS
// =============================================================================

const CATEGORIES: { value: PipelineTemplateCategory; label: string }[] = [
  { value: 'data-flow', label: 'Data Flow' },
  { value: 'ui-interaction', label: 'UI Interaction' },
  { value: 'automation', label: 'Automation' },
  { value: 'integration', label: 'Integration' },
  { value: 'ai', label: 'AI' },
  { value: 'utility', label: 'Utility' },
  { value: 'custom', label: 'Custom' },
];

// =============================================================================
// COMPONENT
// =============================================================================

export const SavePipelineDialog: React.FC<SavePipelineDialogProps> = ({
  session,
  onClose,
  onSaved,
}) => {
  const [name, setName] = useState(session.name || 'My Pipeline');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<PipelineTemplateCategory>('custom');
  const [tags, setTags] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const nodeCount = session.plannedNodes.nodes.size;

  const handleSave = useCallback(async () => {
    if (!name.trim()) {
      setError('Please enter a name for the template');
      return;
    }

    if (nodeCount === 0) {
      setError('No nodes to save. Add some planned widgets first.');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const result = pipelineTemplateService.saveFromSession(session, {
        name: name.trim(),
        description: description.trim(),
        category,
        tags: tags.split(',').map(t => t.trim()).filter(Boolean),
      });

      if (result.success && result.data) {
        onSaved(result.data.id);
      } else {
        setError(result.error || 'Failed to save template');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save template');
    } finally {
      setSaving(false);
    }
  }, [name, description, category, tags, session, nodeCount, onSaved]);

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
          width: 480,
          maxWidth: '90vw',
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
            <SNIcon name="save" size="md" color={theme.accent} />
            <span style={{ fontSize: 16, fontWeight: 600, color: theme.text.primary }}>
              Save Pipeline Template
            </span>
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

        {/* Content */}
        <div style={{ padding: 20 }}>
          {/* Info */}
          <div
            style={{
              padding: 12,
              background: theme.bg.tertiary,
              borderRadius: 8,
              marginBottom: 16,
              fontSize: 13,
              color: theme.text.secondary,
            }}
          >
            <strong>{nodeCount}</strong> planned node{nodeCount !== 1 ? 's' : ''} will be saved as a reusable template.
          </div>

          {/* Name */}
          <div style={{ marginBottom: 16 }}>
            <label
              style={{
                display: 'block',
                marginBottom: 6,
                fontSize: 12,
                fontWeight: 500,
                color: theme.text.secondary,
              }}
            >
              Template Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="My Pipeline Template"
              style={{
                width: '100%',
                padding: '10px 12px',
                background: theme.bg.secondary,
                border: `1px solid ${theme.border}`,
                borderRadius: 6,
                color: theme.text.primary,
                fontSize: 14,
                outline: 'none',
              }}
            />
          </div>

          {/* Description */}
          <div style={{ marginBottom: 16 }}>
            <label
              style={{
                display: 'block',
                marginBottom: 6,
                fontSize: 12,
                fontWeight: 500,
                color: theme.text.secondary,
              }}
            >
              Description
            </label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Describe what this pipeline does..."
              rows={3}
              style={{
                width: '100%',
                padding: '10px 12px',
                background: theme.bg.secondary,
                border: `1px solid ${theme.border}`,
                borderRadius: 6,
                color: theme.text.primary,
                fontSize: 14,
                outline: 'none',
                resize: 'vertical',
              }}
            />
          </div>

          {/* Category */}
          <div style={{ marginBottom: 16 }}>
            <label
              style={{
                display: 'block',
                marginBottom: 6,
                fontSize: 12,
                fontWeight: 500,
                color: theme.text.secondary,
              }}
            >
              Category
            </label>
            <select
              value={category}
              onChange={e => setCategory(e.target.value as PipelineTemplateCategory)}
              style={{
                width: '100%',
                padding: '10px 12px',
                background: theme.bg.secondary,
                border: `1px solid ${theme.border}`,
                borderRadius: 6,
                color: theme.text.primary,
                fontSize: 14,
                cursor: 'pointer',
              }}
            >
              {CATEGORIES.map(cat => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          {/* Tags */}
          <div style={{ marginBottom: 16 }}>
            <label
              style={{
                display: 'block',
                marginBottom: 6,
                fontSize: 12,
                fontWeight: 500,
                color: theme.text.secondary,
              }}
            >
              Tags (comma-separated)
            </label>
            <input
              type="text"
              value={tags}
              onChange={e => setTags(e.target.value)}
              placeholder="productivity, data, automation"
              style={{
                width: '100%',
                padding: '10px 12px',
                background: theme.bg.secondary,
                border: `1px solid ${theme.border}`,
                borderRadius: 6,
                color: theme.text.primary,
                fontSize: 14,
                outline: 'none',
              }}
            />
          </div>

          {/* Error */}
          {error && (
            <div
              style={{
                padding: 12,
                background: `${theme.error}20`,
                border: `1px solid ${theme.error}`,
                borderRadius: 6,
                marginBottom: 16,
                fontSize: 13,
                color: theme.error,
              }}
            >
              {error}
            </div>
          )}

          {/* Actions */}
          <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
            <button
              onClick={onClose}
              style={{
                padding: '10px 16px',
                background: 'transparent',
                border: `1px solid ${theme.border}`,
                borderRadius: 6,
                color: theme.text.secondary,
                fontSize: 13,
                fontWeight: 500,
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving || nodeCount === 0}
              style={{
                padding: '10px 20px',
                background: saving || nodeCount === 0
                  ? theme.text.tertiary
                  : 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                border: 'none',
                borderRadius: 6,
                color: '#fff',
                fontSize: 13,
                fontWeight: 500,
                cursor: saving || nodeCount === 0 ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              {saving ? (
                <>Saving...</>
              ) : (
                <>
                  <SNIcon name="save" size="sm" />
                  Save Template
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SavePipelineDialog;
