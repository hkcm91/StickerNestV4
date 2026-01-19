/**
 * StickerNest v2 - Data Source Details
 *
 * Details panel shown when a data source is selected.
 * Shows:
 * - Source information
 * - Field list with types
 * - Quick stats
 * - Edit/Delete actions
 */

import React, { useCallback } from 'react';
import { X, Edit2, Trash2, ExternalLink, Table2 } from 'lucide-react';
import type { DataSourceSummary } from '../../state/useDatabaseManagerStore';
import { useDatabaseManagerStore } from '../../state/useDatabaseManagerStore';
import { useSchemaRegistryStore } from '../../state/useSchemaRegistryStore';
import { SourceTypeIcon } from './shared/SourceTypeIcon';
import { FieldTypeIcon } from './shared/FieldTypeIcon';
import { SyncStatusBadge } from './shared/SyncStatusBadge';

// ============================================
// Types
// ============================================

interface DataSourceDetailsProps {
  /** The selected data source */
  source: DataSourceSummary;
  /** Close handler */
  onClose: () => void;
}

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  container: {
    borderTop: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
    background: 'var(--dm-bg-secondary, rgba(0, 0, 0, 0.15))',
    maxHeight: '40%',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
  },

  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '12px 12px 8px',
    borderBottom: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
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

  headerContent: {
    flex: 1,
    minWidth: 0,
  },

  title: {
    fontSize: 13,
    fontWeight: 500,
    color: 'var(--dm-text-primary, rgba(255, 255, 255, 0.9))',
    margin: 0,
  },

  subtitle: {
    fontSize: 11,
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
    margin: 0,
  },

  headerActions: {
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

  content: {
    flex: 1,
    overflow: 'auto',
    padding: 12,
  },

  section: {
    marginBottom: 16,
  },

  sectionTitle: {
    fontSize: 10,
    fontWeight: 600,
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    marginBottom: 8,
  },

  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: 8,
  },

  statCard: {
    padding: 8,
    background: 'var(--dm-bg-card, rgba(255, 255, 255, 0.03))',
    borderRadius: 6,
    textAlign: 'center',
  },

  statValue: {
    fontSize: 16,
    fontWeight: 600,
    color: 'var(--dm-text-primary, rgba(255, 255, 255, 0.9))',
  },

  statLabel: {
    fontSize: 10,
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
    marginTop: 2,
  },

  fieldList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },

  fieldItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '6px 8px',
    background: 'var(--dm-bg-card, rgba(255, 255, 255, 0.03))',
    borderRadius: 4,
    fontSize: 12,
  },

  fieldIcon: {
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
    flexShrink: 0,
  },

  fieldName: {
    flex: 1,
    color: 'var(--dm-text-primary, rgba(255, 255, 255, 0.9))',
  },

  fieldType: {
    fontSize: 10,
    color: 'var(--dm-text-muted, rgba(255, 255, 255, 0.4))',
  },

  requiredBadge: {
    fontSize: 8,
    padding: '1px 4px',
    background: 'rgba(239, 68, 68, 0.2)',
    color: '#ef4444',
    borderRadius: 2,
  },

  actions: {
    display: 'flex',
    gap: 8,
    padding: '12px',
    borderTop: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
  },

  actionButton: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: '8px 12px',
    fontSize: 12,
    fontWeight: 500,
    borderRadius: 6,
    cursor: 'pointer',
    transition: 'all 150ms ease',
    border: 'none',
  },

  primaryButton: {
    background: 'var(--dm-accent, #8b5cf6)',
    color: 'white',
  },

  secondaryButton: {
    background: 'var(--dm-bg-card, rgba(255, 255, 255, 0.03))',
    color: 'var(--dm-text-secondary, rgba(255, 255, 255, 0.6))',
    border: '1px solid var(--dm-border-secondary, rgba(255, 255, 255, 0.04))',
  },

  dangerButton: {
    background: 'rgba(239, 68, 68, 0.1)',
    color: '#ef4444',
    border: '1px solid rgba(239, 68, 68, 0.2)',
  },

  description: {
    fontSize: 12,
    color: 'var(--dm-text-secondary, rgba(255, 255, 255, 0.6))',
    lineHeight: 1.5,
    margin: 0,
  },
};

// ============================================
// Component
// ============================================

export const DataSourceDetails: React.FC<DataSourceDetailsProps> = ({
  source,
  onClose,
}) => {
  const schemas = useSchemaRegistryStore((s) => s.schemas);
  const deleteSchema = useSchemaRegistryStore((s) => s.deleteSchema);
  const setActiveTab = useDatabaseManagerStore((s) => s.setActiveTab);
  const selectSource = useDatabaseManagerStore((s) => s.selectSource);

  // Find the full schema definition if this is a schema source
  const schemaDefinition = React.useMemo(() => {
    if (source.type !== 'schema') return null;
    return schemas.find(
      (s) =>
        s.id === source.id ||
        (s.namespace === source.namespace && s.name === source.name)
    );
  }, [schemas, source]);

  const handleBrowseData = useCallback(() => {
    selectSource(source.id, source.type);
    setActiveTab('browser');
  }, [source.id, source.type, selectSource, setActiveTab]);

  const handleDelete = useCallback(async () => {
    if (source.type !== 'schema' || !schemaDefinition?.id) return;

    const confirmed = window.confirm(
      `Are you sure you want to delete "${source.displayName}"? This will also delete all associated data.`
    );

    if (confirmed) {
      try {
        await deleteSchema(schemaDefinition.id);
        onClose();
      } catch (error) {
        console.error('[DataSourceDetails] Failed to delete schema:', error);
      }
    }
  }, [source, schemaDefinition, deleteSchema, onClose]);

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div style={styles.iconContainer}>
          <SourceTypeIcon
            type={source.type}
            provider={source.bridgeProvider}
            size={16}
          />
        </div>

        <div style={styles.headerContent}>
          <h3 style={styles.title}>{source.displayName}</h3>
          {source.namespace && (
            <p style={styles.subtitle}>
              {source.namespace}.{source.name}
            </p>
          )}
        </div>

        <div style={styles.headerActions}>
          <SyncStatusBadge status={source.status} />
          <button
            style={styles.iconButton}
            onClick={onClose}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)';
              e.currentTarget.style.color = 'var(--dm-text-primary)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'transparent';
              e.currentTarget.style.color = 'var(--dm-text-muted)';
            }}
            aria-label="Close details"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Content */}
      <div style={styles.content}>
        {/* Description */}
        {source.description && (
          <div style={styles.section}>
            <p style={styles.description}>{source.description}</p>
          </div>
        )}

        {/* Stats */}
        <div style={styles.section}>
          <h4 style={styles.sectionTitle}>Statistics</h4>
          <div style={styles.statsGrid}>
            <div style={styles.statCard}>
              <div style={styles.statValue}>{source.fieldCount}</div>
              <div style={styles.statLabel}>Fields</div>
            </div>
            <div style={styles.statCard}>
              <div style={styles.statValue}>{source.recordCount}</div>
              <div style={styles.statLabel}>Records</div>
            </div>
            <div style={styles.statCard}>
              <div style={styles.statValue}>
                {schemaDefinition?.version ?? 1}
              </div>
              <div style={styles.statLabel}>Version</div>
            </div>
          </div>
        </div>

        {/* Field List */}
        {schemaDefinition && schemaDefinition.fields.length > 0 && (
          <div style={styles.section}>
            <h4 style={styles.sectionTitle}>
              Fields ({schemaDefinition.fields.length})
            </h4>
            <div style={styles.fieldList}>
              {schemaDefinition.fields.slice(0, 8).map((field) => (
                <div key={field.name} style={styles.fieldItem}>
                  <span style={styles.fieldIcon}>
                    <FieldTypeIcon type={field.type} size={12} />
                  </span>
                  <span style={styles.fieldName}>
                    {field.displayName ?? field.name}
                  </span>
                  <span style={styles.fieldType}>{field.type}</span>
                  {field.required && (
                    <span style={styles.requiredBadge}>Required</span>
                  )}
                </div>
              ))}
              {schemaDefinition.fields.length > 8 && (
                <div
                  style={{
                    ...styles.fieldItem,
                    justifyContent: 'center',
                    color: 'var(--dm-text-muted)',
                  }}
                >
                  +{schemaDefinition.fields.length - 8} more fields
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Actions */}
      <div style={styles.actions}>
        <button
          style={{ ...styles.actionButton, ...styles.primaryButton }}
          onClick={handleBrowseData}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'var(--dm-accent-hover, #a78bfa)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'var(--dm-accent, #8b5cf6)';
          }}
        >
          <Table2 size={14} />
          Browse Data
        </button>

        {source.type === 'schema' && (
          <button
            style={{ ...styles.actionButton, ...styles.dangerButton }}
            onClick={handleDelete}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(239, 68, 68, 0.2)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(239, 68, 68, 0.1)';
            }}
          >
            <Trash2 size={14} />
            Delete
          </button>
        )}
      </div>
    </div>
  );
};

export default DataSourceDetails;
