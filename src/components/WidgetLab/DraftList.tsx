/**
 * StickerNest - DraftList
 * Scrollable list of draft widgets in the lab panel
 */

import React, { useMemo } from 'react';
import type { DraftWidget } from '../../types/widgetLab';
import { DraftListItem } from './DraftListItem';
import { SNIcon } from '../../shared-ui/SNIcon';

export interface DraftListProps {
  /** Map of draft widgets */
  drafts: Map<string, DraftWidget>;
  /** Currently selected draft ID */
  selectedId?: string;
  /** Called when a draft is selected */
  onSelect?: (draftId: string) => void;
  /** Called when preview is requested */
  onPreview?: (draftId: string) => void;
  /** Called when confirm is requested */
  onConfirm?: (draftId: string) => void;
  /** Called when discard is requested */
  onDiscard?: (draftId: string) => void;
  /** Called when edit is requested */
  onEdit?: (draftId: string) => void;
  /** Filter by status */
  statusFilter?: string[];
  /** Sort order */
  sortOrder?: 'newest' | 'oldest' | 'status';
}

export const DraftList: React.FC<DraftListProps> = ({
  drafts,
  selectedId,
  onSelect,
  onPreview,
  onConfirm,
  onDiscard,
  onEdit,
  statusFilter,
  sortOrder = 'newest',
}) => {
  // Convert Map to sorted array
  const sortedDrafts = useMemo(() => {
    let draftArray = Array.from(drafts.values());

    // Apply status filter
    if (statusFilter && statusFilter.length > 0) {
      draftArray = draftArray.filter((d) => statusFilter.includes(d.status));
    }

    // Apply sorting
    switch (sortOrder) {
      case 'newest':
        draftArray.sort((a, b) => b.updatedAt - a.updatedAt);
        break;
      case 'oldest':
        draftArray.sort((a, b) => a.updatedAt - b.updatedAt);
        break;
      case 'status':
        const statusOrder = [
          'generating',
          'planning',
          'validating',
          'preview',
          'testing',
          'editing',
          'confirmed',
          'saved',
          'error',
          'idle',
        ];
        draftArray.sort(
          (a, b) => statusOrder.indexOf(a.status) - statusOrder.indexOf(b.status)
        );
        break;
    }

    return draftArray;
  }, [drafts, statusFilter, sortOrder]);

  const containerStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--sn-space-1, 4px)',
    flex: 1,
    overflowY: 'auto',
    padding: 'var(--sn-space-2, 8px)',
  };

  const emptyStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 'var(--sn-space-8, 32px)',
    color: 'var(--sn-text-tertiary, #64748b)',
    textAlign: 'center',
    gap: 'var(--sn-space-3, 12px)',
  };

  const emptyTextStyle: React.CSSProperties = {
    fontSize: 'var(--sn-text-sm, 14px)',
  };

  const emptyHintStyle: React.CSSProperties = {
    fontSize: 'var(--sn-text-xs, 12px)',
    opacity: 0.8,
  };

  if (sortedDrafts.length === 0) {
    return (
      <div style={emptyStyle}>
        <SNIcon name="flask" size={32} style={{ opacity: 0.5 }} />
        <div style={emptyTextStyle}>No drafts yet</div>
        <div style={emptyHintStyle}>
          Describe a widget above to start generating
        </div>
      </div>
    );
  }

  return (
    <div style={containerStyle}>
      {sortedDrafts.map((draft) => (
        <DraftListItem
          key={draft.draftId}
          draft={draft}
          isSelected={draft.draftId === selectedId}
          onSelect={onSelect}
          onPreview={onPreview}
          onConfirm={onConfirm}
          onDiscard={onDiscard}
          onEdit={onEdit}
        />
      ))}
    </div>
  );
};

export default DraftList;
