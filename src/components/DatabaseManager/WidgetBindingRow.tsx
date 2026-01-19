/**
 * StickerNest v2 - Widget Binding Row
 *
 * Single row component for displaying a widget-to-source binding.
 * Shows widget info, bound source, and field mapping controls.
 */

import React, { useCallback, useState } from 'react';
import { ChevronDown, ChevronUp, Puzzle, Database, Trash2, Edit2 } from 'lucide-react';
import type {
  WidgetBindingSummary,
  DataSourceSummary,
} from '../../state/useDatabaseManagerStore';
import { FieldMappingEditor } from './FieldMappingEditor';

// ============================================
// Types
// ============================================

interface WidgetBindingRowProps {
  /** The binding to display */
  binding: WidgetBindingSummary;
  /** Available data sources for remapping */
  dataSources: DataSourceSummary[];
  /** Update field mappings callback */
  onUpdateMapping: (mappings: Record<string, string>) => void;
  /** Remove binding callback */
  onRemove: () => void;
}

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  container: {
    background: 'var(--dm-bg-card, rgba(255, 255, 255, 0.03))',
    border: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
    borderRadius: 8,
    overflow: 'hidden',
  },

  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    cursor: 'pointer',
    transition: 'background 150ms ease',
  },

  headerHover: {
    background: 'var(--dm-bg-card-hover, rgba(255, 255, 255, 0.06))',
  },

  iconContainer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 32,
    height: 32,
    borderRadius: 6,
    background: 'var(--dm-accent-bg, rgba(139, 92, 246, 0.15))',
    color: 'var(--dm-accent, #8b5cf6)',
    flexShrink: 0,
  },

  content: {
    flex: 1,
    minWidth: 0,
  },

  widgetName: {
    fontSize: 13,
    fontWeight: 500,
    color: 'var(--dm-text-primary, rgba(255, 255, 255, 0.9))',
    margin: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  },

  binding: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 11,
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
    marginTop: 2,
  },

  bindingArrow: {
    color: 'var(--dm-accent, #8b5cf6)',
  },

  actions: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
  },

  iconButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 28,
    padding: 0,
    background: 'transparent',
    border: 'none',
    borderRadius: 4,
    cursor: 'pointer',
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
    transition: 'all 150ms ease',
  },

  expandIcon: {
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
    transition: 'transform 200ms ease',
  },

  expandedContent: {
    borderTop: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
    padding: 12,
    background: 'var(--dm-bg-secondary, rgba(0, 0, 0, 0.1))',
  },

  mappingCount: {
    fontSize: 10,
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
    marginLeft: 8,
  },
};

// ============================================
// Component
// ============================================

export const WidgetBindingRow: React.FC<WidgetBindingRowProps> = ({
  binding,
  dataSources,
  onUpdateMapping,
  onRemove,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const mappingCount = Object.keys(binding.fieldMappings).length;

  const handleToggleExpand = useCallback(() => {
    setIsExpanded((prev) => !prev);
  }, []);

  const handleRemove = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      const confirmed = window.confirm(
        `Remove binding for "${binding.widgetName}"? The widget will no longer receive data.`
      );
      if (confirmed) {
        onRemove();
      }
    },
    [binding.widgetName, onRemove]
  );

  return (
    <div style={styles.container}>
      {/* Header */}
      <div
        style={{
          ...styles.header,
          ...(isHovered ? styles.headerHover : {}),
        }}
        onClick={handleToggleExpand}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {/* Widget Icon */}
        <div style={styles.iconContainer}>
          <Puzzle size={16} />
        </div>

        {/* Content */}
        <div style={styles.content}>
          <h4 style={styles.widgetName}>{binding.widgetName}</h4>
          <div style={styles.binding}>
            <span>{binding.widgetType}</span>
            <span style={styles.bindingArrow}>→</span>
            <Database size={10} />
            <span>{binding.sourceName}</span>
            <span style={styles.mappingCount}>
              ({mappingCount} {mappingCount === 1 ? 'mapping' : 'mappings'})
            </span>
          </div>
        </div>

        {/* Actions */}
        <div style={styles.actions}>
          <button
            style={styles.iconButton}
            onClick={handleRemove}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)';
              e.currentTarget.style.color = '#ef4444';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'transparent';
              e.currentTarget.style.color = 'var(--dm-text-muted)';
            }}
            title="Remove binding"
          >
            <Trash2 size={14} />
          </button>

          <div
            style={{
              ...styles.expandIcon,
              transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
            }}
          >
            <ChevronDown size={16} />
          </div>
        </div>
      </div>

      {/* Expanded Content */}
      {isExpanded && (
        <div style={styles.expandedContent}>
          <FieldMappingEditor
            fieldMappings={binding.fieldMappings}
            sourceId={binding.sourceId}
            dataSources={dataSources}
            onUpdate={onUpdateMapping}
          />
        </div>
      )}
    </div>
  );
};

export default WidgetBindingRow;
