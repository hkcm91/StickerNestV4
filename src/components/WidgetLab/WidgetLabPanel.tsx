/**
 * StickerNest - WidgetLabPanel
 * Main panel for the AI-powered Widget Lab
 */

import React, { useCallback } from 'react';
import { PromptInput } from './PromptInput';
import { DraftList } from './DraftList';
import { useWidgetLab } from './useWidgetLab';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNButton } from '../../shared-ui/SNButton';
import type { DraftWidget } from '../../types/widgetLab';
import type { WidgetCategory } from '../../types/widgetCategory';

export interface WidgetLabPanelProps {
  /** Called when a widget is confirmed and ready to be added */
  onWidgetConfirmed?: (draft: DraftWidget) => void;
  /** Called when preview is requested */
  onPreviewWidget?: (draft: DraftWidget) => void;
  /** Panel width */
  width?: number | string;
  /** Panel height */
  height?: number | string;
  /** Whether panel is collapsed */
  collapsed?: boolean;
  /** Called when collapse state changes */
  onCollapsedChange?: (collapsed: boolean) => void;
}

export const WidgetLabPanel: React.FC<WidgetLabPanelProps> = ({
  onWidgetConfirmed,
  onPreviewWidget,
  width = 380,
  height = '100%',
  collapsed = false,
  onCollapsedChange,
}) => {
  const {
    session,
    selectedDraftId,
    isGenerating,
    startGeneration,
    updateDraftStatus,
    selectDraft,
    confirmDraft,
    discardDraft,
    clearSession,
    draftsArray,
    activeDraftCount,
  } = useWidgetLab({
    onWidgetConfirmed,
    onError: (error, draftId) => {
      console.error('[WidgetLab] Generation error:', error, draftId);
    },
  });

  const [sortOrder, setSortOrder] = React.useState<'newest' | 'oldest' | 'status'>('newest');

  const handleGenerate = useCallback(
    async (prompt: string, options: { categoryHint?: WidgetCategory; outputType: 'inline' | 'component' }) => {
      const draftId = startGeneration(prompt, options);

      // Simulate generation progress (in real implementation, this would call the AI service)
      setTimeout(() => {
        updateDraftStatus(draftId, 'generating', {
          interpretation: `Creating a ${options.categoryHint || 'custom'} widget based on: "${prompt.slice(0, 50)}..."`,
        });
      }, 500);

      setTimeout(() => {
        updateDraftStatus(draftId, 'validating');
      }, 2000);

      setTimeout(() => {
        updateDraftStatus(draftId, 'preview', {
          manifest: {
            name: 'Generated Widget',
            version: '1.0.0',
            description: prompt.slice(0, 100),
          },
          html: `<div style="padding: 20px; background: #1a1a3a; border-radius: 8px; color: white;">
            <h3>Generated Widget</h3>
            <p>${prompt}</p>
          </div>`,
          validation: {
            valid: true,
            errors: [],
            warnings: [],
          },
        });
      }, 3500);
    },
    [startGeneration, updateDraftStatus]
  );

  const handlePreview = useCallback(
    (draftId: string) => {
      const draft = session.drafts.get(draftId);
      if (draft) {
        onPreviewWidget?.(draft);
      }
    },
    [session.drafts, onPreviewWidget]
  );

  const handleConfirm = useCallback(
    (draftId: string) => {
      confirmDraft(draftId);
    },
    [confirmDraft]
  );

  const handleDiscard = useCallback(
    (draftId: string) => {
      discardDraft(draftId);
    },
    [discardDraft]
  );

  const handleEdit = useCallback(
    (draftId: string) => {
      selectDraft(draftId);
      // Could open an edit modal here
    },
    [selectDraft]
  );

  // Styles
  const panelStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    width: collapsed ? 48 : width,
    height,
    background: 'var(--sn-bg-secondary, #0f0f24)',
    borderLeft: '1px solid var(--sn-border-primary, rgba(255, 255, 255, 0.08))',
    transition: 'width var(--sn-transition-normal, 200ms)',
    overflow: 'hidden',
  };

  const headerStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 'var(--sn-space-3, 12px)',
    borderBottom: '1px solid var(--sn-border-primary, rgba(255, 255, 255, 0.08))',
    minHeight: 56,
  };

  const titleStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--sn-space-2, 8px)',
    fontSize: 'var(--sn-text-sm, 14px)',
    fontWeight: 600,
    color: 'var(--sn-text-primary, #f0f4f8)',
  };

  const badgeStyle: React.CSSProperties = {
    padding: '2px 8px',
    background: 'var(--sn-accent-primary-alpha, rgba(139, 92, 246, 0.2))',
    borderRadius: 'var(--sn-radius-full, 9999px)',
    fontSize: 'var(--sn-text-xs, 12px)',
    color: 'var(--sn-accent-primary, #8b5cf6)',
  };

  const contentStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    flex: 1,
    overflow: 'hidden',
  };

  const toolbarStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 'var(--sn-space-2, 8px) var(--sn-space-3, 12px)',
    borderBottom: '1px solid var(--sn-border-primary, rgba(255, 255, 255, 0.08))',
  };

  const selectStyle: React.CSSProperties = {
    padding: '4px 8px',
    background: 'var(--sn-bg-primary, #0a0a1a)',
    border: '1px solid var(--sn-border-primary, rgba(255, 255, 255, 0.08))',
    borderRadius: 'var(--sn-radius-sm, 4px)',
    color: 'var(--sn-text-primary, #f0f4f8)',
    fontSize: 'var(--sn-text-xs, 12px)',
    outline: 'none',
  };

  // Collapsed view
  if (collapsed) {
    return (
      <div style={panelStyle}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            padding: 'var(--sn-space-2, 8px)',
            gap: 'var(--sn-space-2, 8px)',
          }}
        >
          <SNButton
            variant="ghost"
            iconOnly
            leftIcon="chevronLeft"
            onClick={() => onCollapsedChange?.(false)}
            tooltip="Expand Widget Lab"
          />
          <SNIcon name="flask" size={20} style={{ color: 'var(--sn-accent-primary)' }} />
          {activeDraftCount > 0 && (
            <span style={badgeStyle}>{activeDraftCount}</span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div style={panelStyle}>
      {/* Header */}
      <div style={headerStyle}>
        <div style={titleStyle}>
          <SNIcon name="flask" size={18} style={{ color: 'var(--sn-accent-primary)' }} />
          <span>Widget Lab</span>
          {activeDraftCount > 0 && <span style={badgeStyle}>{activeDraftCount}</span>}
        </div>
        <div style={{ display: 'flex', gap: 'var(--sn-space-1, 4px)' }}>
          <SNButton
            variant="ghost"
            size="sm"
            iconOnly
            leftIcon="trash"
            onClick={clearSession}
            tooltip="Clear all drafts"
            disabled={draftsArray.length === 0}
          />
          <SNButton
            variant="ghost"
            size="sm"
            iconOnly
            leftIcon="chevronRight"
            onClick={() => onCollapsedChange?.(true)}
            tooltip="Collapse panel"
          />
        </div>
      </div>

      <div style={contentStyle}>
        {/* Prompt Input */}
        <div style={{ padding: 'var(--sn-space-3, 12px)' }}>
          <PromptInput
            onGenerate={handleGenerate}
            isGenerating={isGenerating}
          />
        </div>

        {/* Toolbar */}
        <div style={toolbarStyle}>
          <span
            style={{
              fontSize: 'var(--sn-text-xs, 12px)',
              color: 'var(--sn-text-tertiary, #64748b)',
            }}
          >
            {draftsArray.length} draft{draftsArray.length !== 1 ? 's' : ''}
          </span>
          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as typeof sortOrder)}
            style={selectStyle}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="status">By status</option>
          </select>
        </div>

        {/* Draft List */}
        <DraftList
          drafts={session.drafts}
          selectedId={selectedDraftId}
          onSelect={selectDraft}
          onPreview={handlePreview}
          onConfirm={handleConfirm}
          onDiscard={handleDiscard}
          onEdit={handleEdit}
          sortOrder={sortOrder}
        />
      </div>
    </div>
  );
};

export default WidgetLabPanel;
