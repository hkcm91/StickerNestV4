/**
 * StickerNest - DraftListItem
 * Individual draft widget item in the lab panel
 */

import React, { useState, useCallback } from 'react';
import type { DraftWidget } from '../../types/widgetLab';
import { DraftStatusBadge } from './DraftStatusBadge';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNButton } from '../../shared-ui/SNButton';

export interface DraftListItemProps {
  /** The draft widget to display */
  draft: DraftWidget;
  /** Whether this item is selected */
  isSelected?: boolean;
  /** Called when item is clicked */
  onSelect?: (draftId: string) => void;
  /** Called when preview button is clicked */
  onPreview?: (draftId: string) => void;
  /** Called when confirm button is clicked */
  onConfirm?: (draftId: string) => void;
  /** Called when discard button is clicked */
  onDiscard?: (draftId: string) => void;
  /** Called when edit button is clicked */
  onEdit?: (draftId: string) => void;
}

export const DraftListItem: React.FC<DraftListItemProps> = ({
  draft,
  isSelected = false,
  onSelect,
  onPreview,
  onConfirm,
  onDiscard,
  onEdit,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const handleClick = useCallback(() => {
    onSelect?.(draft.draftId);
  }, [draft.draftId, onSelect]);

  const handleExpandToggle = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setIsExpanded((prev) => !prev);
  }, []);

  const canPreview = ['preview', 'testing', 'editing'].includes(draft.status);
  const canConfirm = ['preview', 'testing', 'editing'].includes(draft.status);
  const canEdit = ['preview', 'confirmed'].includes(draft.status);
  const isInProgress = ['planning', 'generating', 'validating'].includes(draft.status);

  // Format timestamp
  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const containerStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    padding: 'var(--sn-space-3, 12px)',
    background: isSelected
      ? 'var(--sn-accent-primary-alpha, rgba(139, 92, 246, 0.15))'
      : isHovered
        ? 'var(--sn-bg-tertiary, rgba(255, 255, 255, 0.05))'
        : 'transparent',
    borderRadius: 'var(--sn-radius-md, 8px)',
    cursor: 'pointer',
    transition: 'background var(--sn-transition-fast, 150ms)',
    border: isSelected
      ? '1px solid var(--sn-accent-primary, #8b5cf6)'
      : '1px solid transparent',
  };

  const headerStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 'var(--sn-space-2, 8px)',
  };

  const contentStyle: React.CSSProperties = {
    flex: 1,
    minWidth: 0,
  };

  const promptStyle: React.CSSProperties = {
    fontSize: 'var(--sn-text-sm, 14px)',
    color: 'var(--sn-text-primary, #f0f4f8)',
    fontWeight: 500,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: isExpanded ? 'normal' : 'nowrap',
    marginBottom: 'var(--sn-space-1, 4px)',
  };

  const metaStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--sn-space-2, 8px)',
    fontSize: 'var(--sn-text-xs, 12px)',
    color: 'var(--sn-text-tertiary, #64748b)',
  };

  const actionsStyle: React.CSSProperties = {
    display: 'flex',
    gap: 'var(--sn-space-1, 4px)',
    marginTop: 'var(--sn-space-2, 8px)',
    paddingTop: 'var(--sn-space-2, 8px)',
    borderTop: '1px solid var(--sn-border-primary, rgba(255, 255, 255, 0.08))',
  };

  const expandButtonStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 24,
    height: 24,
    borderRadius: 'var(--sn-radius-sm, 4px)',
    background: 'transparent',
    border: 'none',
    cursor: 'pointer',
    color: 'var(--sn-text-tertiary, #64748b)',
    transition: 'all var(--sn-transition-fast, 150ms)',
  };

  const errorStyle: React.CSSProperties = {
    marginTop: 'var(--sn-space-2, 8px)',
    padding: 'var(--sn-space-2, 8px)',
    background: 'rgba(239, 68, 68, 0.1)',
    borderRadius: 'var(--sn-radius-sm, 4px)',
    fontSize: 'var(--sn-text-xs, 12px)',
    color: '#ef4444',
  };

  const interpretationStyle: React.CSSProperties = {
    marginTop: 'var(--sn-space-2, 8px)',
    padding: 'var(--sn-space-2, 8px)',
    background: 'var(--sn-bg-tertiary, rgba(255, 255, 255, 0.03))',
    borderRadius: 'var(--sn-radius-sm, 4px)',
    fontSize: 'var(--sn-text-xs, 12px)',
    color: 'var(--sn-text-secondary, #a0aec0)',
    fontStyle: 'italic',
  };

  return (
    <div
      style={containerStyle}
      onClick={handleClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div style={headerStyle}>
        <button
          style={expandButtonStyle}
          onClick={handleExpandToggle}
          title={isExpanded ? 'Collapse' : 'Expand'}
        >
          <SNIcon
            name={isExpanded ? 'chevronDown' : 'chevronRight'}
            size={14}
          />
        </button>

        <div style={contentStyle}>
          <div style={promptStyle}>{draft.prompt}</div>
          <div style={metaStyle}>
            <DraftStatusBadge status={draft.status} size="sm" />
            <span>{formatTime(draft.updatedAt)}</span>
            {draft.manifest?.name && (
              <span style={{ color: 'var(--sn-text-secondary)' }}>
                {draft.manifest.name}
              </span>
            )}
          </div>
        </div>

        {isInProgress && (
          <SNIcon name="loading" size={16} spin style={{ color: '#3b82f6' }} />
        )}
      </div>

      {isExpanded && (
        <>
          {draft.interpretation && (
            <div style={interpretationStyle}>
              <strong>AI Interpretation:</strong> {draft.interpretation}
            </div>
          )}

          {draft.error && (
            <div style={errorStyle}>
              <SNIcon name="alertCircle" size={12} style={{ marginRight: 4 }} />
              {draft.error}
            </div>
          )}

          <div style={actionsStyle}>
            {canPreview && (
              <SNButton
                size="sm"
                variant="ghost"
                leftIcon="eye"
                onClick={(e) => {
                  e.stopPropagation();
                  onPreview?.(draft.draftId);
                }}
              >
                Preview
              </SNButton>
            )}
            {canEdit && (
              <SNButton
                size="sm"
                variant="ghost"
                leftIcon="edit"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit?.(draft.draftId);
                }}
              >
                Edit
              </SNButton>
            )}
            {canConfirm && (
              <SNButton
                size="sm"
                variant="success"
                leftIcon="check"
                onClick={(e) => {
                  e.stopPropagation();
                  onConfirm?.(draft.draftId);
                }}
              >
                Confirm
              </SNButton>
            )}
            <SNButton
              size="sm"
              variant="ghost"
              leftIcon="trash"
              onClick={(e) => {
                e.stopPropagation();
                onDiscard?.(draft.draftId);
              }}
              style={{ marginLeft: 'auto' }}
            >
              Discard
            </SNButton>
          </div>
        </>
      )}
    </div>
  );
};

export default DraftListItem;
