/**
 * StickerNest v3 - Selection Actions Bar
 *
 * Contextual action bar that appears when items are selected.
 */

import React from 'react';
import { Scissors, Copy, Trash2, MoreHorizontal, X } from 'lucide-react';
import { TOUCH_TARGETS } from '../constants';
import styles from './SelectionActionsBar.module.css';

export interface SelectionActionsBarProps {
  selectionCount: number;
  onCut: () => void;
  onCopy: () => void;
  onDelete: () => void;
  onMore?: () => void;
  onDeselect: () => void;
}

export const SelectionActionsBar: React.FC<SelectionActionsBarProps> = ({
  selectionCount,
  onCut,
  onCopy,
  onDelete,
  onMore,
  onDeselect,
}) => {
  return (
    <div className={styles.container}>
      <div className={styles.selectionInfo}>
        <span className={styles.count}>{selectionCount}</span>
        <span className={styles.label}>selected</span>
        <button
          className={styles.deselectButton}
          onClick={onDeselect}
          aria-label="Deselect all"
        >
          <X size={14} />
        </button>
      </div>

      <div className={styles.actions}>
        <button
          className={styles.actionButton}
          onClick={onCut}
          aria-label="Cut"
          style={{ minWidth: TOUCH_TARGETS.MIN_SIZE, minHeight: TOUCH_TARGETS.MIN_SIZE }}
        >
          <Scissors size={18} />
        </button>

        <button
          className={styles.actionButton}
          onClick={onCopy}
          aria-label="Copy"
          style={{ minWidth: TOUCH_TARGETS.MIN_SIZE, minHeight: TOUCH_TARGETS.MIN_SIZE }}
        >
          <Copy size={18} />
        </button>

        <button
          className={`${styles.actionButton} ${styles.danger}`}
          onClick={onDelete}
          aria-label="Delete"
          style={{ minWidth: TOUCH_TARGETS.MIN_SIZE, minHeight: TOUCH_TARGETS.MIN_SIZE }}
        >
          <Trash2 size={18} />
        </button>

        {onMore && (
          <button
            className={styles.actionButton}
            onClick={onMore}
            aria-label="More actions"
            style={{ minWidth: TOUCH_TARGETS.MIN_SIZE, minHeight: TOUCH_TARGETS.MIN_SIZE }}
          >
            <MoreHorizontal size={18} />
          </button>
        )}
      </div>
    </div>
  );
};

export default SelectionActionsBar;
