/**
 * StickerNest v2 - State Diff Viewer
 * Visual side-by-side state comparison with highlighting
 */

import React, { useMemo, useState } from 'react';
import { useStateHistoryStore } from '../../state/useStateHistoryStore';
import type { FullDiff, StoreDiff, StateDiff } from '../../services/dev/StateSnapshotService';

// ============================================
// Styles
// ============================================

const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column' as const,
    height: '100%',
    background: 'rgba(15, 15, 25, 0.98)',
  },
  header: {
    padding: '12px 16px',
    borderBottom: '1px solid rgba(139, 92, 246, 0.2)',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    color: '#8b5cf6',
    fontWeight: 600,
    fontSize: 14,
  },
  selector: {
    display: 'flex',
    gap: 12,
    padding: '12px 16px',
    borderBottom: '1px solid rgba(139, 92, 246, 0.2)',
    background: 'rgba(30, 30, 50, 0.3)',
  },
  selectorColumn: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 6,
  },
  selectorLabel: {
    fontSize: 10,
    color: '#94a3b8',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.5px',
  },
  select: {
    padding: '8px 12px',
    background: 'rgba(30, 30, 50, 0.8)',
    border: '1px solid rgba(139, 92, 246, 0.3)',
    borderRadius: 6,
    color: '#e2e8f0',
    fontSize: 12,
    cursor: 'pointer',
  },
  summary: {
    padding: '12px 16px',
    borderBottom: '1px solid rgba(139, 92, 246, 0.2)',
    display: 'flex',
    gap: 16,
    flexWrap: 'wrap' as const,
  },
  summaryItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 11,
  },
  badge: {
    padding: '2px 8px',
    borderRadius: 10,
    fontSize: 10,
    fontWeight: 600,
  },
  content: {
    flex: 1,
    overflow: 'auto',
    padding: 16,
  },
  storeSection: {
    marginBottom: 16,
    border: '1px solid rgba(139, 92, 246, 0.2)',
    borderRadius: 8,
    overflow: 'hidden',
  },
  storeHeader: {
    padding: '10px 14px',
    background: 'rgba(139, 92, 246, 0.1)',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    cursor: 'pointer',
  },
  storeName: {
    color: '#a78bfa',
    fontWeight: 600,
    fontSize: 13,
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  changeCount: {
    fontSize: 10,
    color: '#64748b',
    background: 'rgba(100, 116, 139, 0.2)',
    padding: '2px 8px',
    borderRadius: 10,
  },
  diffContent: {
    padding: 12,
    background: 'rgba(0, 0, 0, 0.2)',
  },
  diffRow: {
    display: 'flex',
    padding: '6px 10px',
    borderRadius: 4,
    marginBottom: 4,
    fontFamily: 'monospace',
    fontSize: 11,
  },
  diffKey: {
    flex: 1,
    color: '#e2e8f0',
    wordBreak: 'break-all' as const,
  },
  diffValue: {
    flex: 2,
    display: 'flex',
    gap: 8,
  },
  beforeValue: {
    flex: 1,
    color: '#fca5a5',
    background: 'rgba(239, 68, 68, 0.1)',
    padding: '2px 6px',
    borderRadius: 3,
    wordBreak: 'break-all' as const,
  },
  afterValue: {
    flex: 1,
    color: '#86efac',
    background: 'rgba(34, 197, 94, 0.1)',
    padding: '2px 6px',
    borderRadius: 3,
    wordBreak: 'break-all' as const,
  },
  addedRow: {
    background: 'rgba(34, 197, 94, 0.1)',
    borderLeft: '3px solid #22c55e',
  },
  removedRow: {
    background: 'rgba(239, 68, 68, 0.1)',
    borderLeft: '3px solid #ef4444',
  },
  changedRow: {
    background: 'rgba(251, 191, 36, 0.1)',
    borderLeft: '3px solid #fbbf24',
  },
  noChanges: {
    padding: 20,
    textAlign: 'center' as const,
    color: '#64748b',
    fontSize: 12,
  },
  emptyState: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
    color: '#64748b',
    gap: 12,
    padding: 40,
  },
  emptyIcon: {
    fontSize: 48,
    opacity: 0.5,
  },
  button: {
    padding: '8px 16px',
    background: 'rgba(139, 92, 246, 0.2)',
    border: '1px solid rgba(139, 92, 246, 0.4)',
    borderRadius: 6,
    color: '#a78bfa',
    cursor: 'pointer',
    fontSize: 12,
  },
  filterBar: {
    display: 'flex',
    gap: 8,
    padding: '8px 16px',
    borderBottom: '1px solid rgba(139, 92, 246, 0.2)',
    flexWrap: 'wrap' as const,
  },
  filterButton: {
    padding: '4px 10px',
    background: 'transparent',
    border: '1px solid rgba(100, 116, 139, 0.3)',
    borderRadius: 4,
    color: '#94a3b8',
    cursor: 'pointer',
    fontSize: 10,
    transition: 'all 0.15s',
  },
  filterButtonActive: {
    background: 'rgba(139, 92, 246, 0.2)',
    borderColor: 'rgba(139, 92, 246, 0.4)',
    color: '#a78bfa',
  },
};

// ============================================
// Helper Components
// ============================================

interface DiffRowProps {
  type: 'added' | 'removed' | 'changed';
  keyPath: string;
  value?: unknown;
  before?: unknown;
  after?: unknown;
}

const DiffRow: React.FC<DiffRowProps> = ({ type, keyPath, value, before, after }) => {
  const formatValue = (v: unknown): string => {
    if (v === null) return 'null';
    if (v === undefined) return 'undefined';
    if (typeof v === 'object') return JSON.stringify(v);
    return String(v);
  };

  const rowStyle = {
    ...styles.diffRow,
    ...(type === 'added' ? styles.addedRow : {}),
    ...(type === 'removed' ? styles.removedRow : {}),
    ...(type === 'changed' ? styles.changedRow : {}),
  };

  return (
    <div style={rowStyle}>
      <div style={styles.diffKey}>
        <span style={{ color: type === 'added' ? '#22c55e' : type === 'removed' ? '#ef4444' : '#fbbf24' }}>
          {type === 'added' ? '+' : type === 'removed' ? '-' : '~'}
        </span>
        {' '}{keyPath}
      </div>
      <div style={styles.diffValue}>
        {type === 'changed' ? (
          <>
            <span style={styles.beforeValue}>{formatValue(before)}</span>
            <span style={{ color: '#64748b' }}>→</span>
            <span style={styles.afterValue}>{formatValue(after)}</span>
          </>
        ) : (
          <span style={type === 'added' ? styles.afterValue : styles.beforeValue}>
            {formatValue(value)}
          </span>
        )}
      </div>
    </div>
  );
};

interface StoreDiffSectionProps {
  storeDiff: StoreDiff;
  defaultExpanded?: boolean;
}

const StoreDiffSection: React.FC<StoreDiffSectionProps> = ({ storeDiff, defaultExpanded = false }) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const { diff, storeName, hasChanges } = storeDiff;

  const changeCount = Object.keys(diff.added).length +
                     Object.keys(diff.removed).length +
                     Object.keys(diff.changed).length;

  if (!hasChanges) return null;

  return (
    <div style={styles.storeSection}>
      <div style={styles.storeHeader} onClick={() => setExpanded(!expanded)}>
        <div style={styles.storeName}>
          <span style={{ color: '#64748b', fontSize: 10 }}>{expanded ? '▼' : '▶'}</span>
          {storeName}Store
        </div>
        <span style={styles.changeCount}>{changeCount} changes</span>
      </div>

      {expanded && (
        <div style={styles.diffContent}>
          {/* Added */}
          {Object.entries(diff.added).map(([key, value]) => (
            <DiffRow key={`add-${key}`} type="added" keyPath={key} value={value} />
          ))}

          {/* Removed */}
          {Object.entries(diff.removed).map(([key, value]) => (
            <DiffRow key={`rem-${key}`} type="removed" keyPath={key} value={value} />
          ))}

          {/* Changed */}
          {Object.entries(diff.changed).map(([key, { before, after }]) => (
            <DiffRow key={`chg-${key}`} type="changed" keyPath={key} before={before} after={after} />
          ))}
        </div>
      )}
    </div>
  );
};

// ============================================
// Main Component
// ============================================

export const StateDiffViewer: React.FC = () => {
  const {
    snapshots,
    comparison,
    setComparisonA,
    setComparisonB,
    computeDiff,
    clearComparison,
    captureSnapshot,
  } = useStateHistoryStore();

  const [filter, setFilter] = useState<'all' | 'added' | 'removed' | 'changed'>('all');

  // Format snapshot for display
  const formatSnapshot = (snapshot: { id: string; timestamp: number; label?: string }) => {
    const time = new Date(snapshot.timestamp).toLocaleTimeString();
    return snapshot.label ? `${snapshot.label} (${time})` : time;
  };

  // Filter stores based on selection
  const filteredDiff = useMemo(() => {
    if (!comparison.diff) return null;

    if (filter === 'all') return comparison.diff;

    return {
      ...comparison.diff,
      stores: comparison.diff.stores.map(store => ({
        ...store,
        diff: {
          added: filter === 'added' ? store.diff.added : {},
          removed: filter === 'removed' ? store.diff.removed : {},
          changed: filter === 'changed' ? store.diff.changed : {},
          unchanged: store.diff.unchanged,
        },
        hasChanges: filter === 'added'
          ? Object.keys(store.diff.added).length > 0
          : filter === 'removed'
            ? Object.keys(store.diff.removed).length > 0
            : Object.keys(store.diff.changed).length > 0,
      })),
    };
  }, [comparison.diff, filter]);

  // Empty state - no snapshots
  if (snapshots.length < 2) {
    return (
      <div style={styles.container}>
        <div style={styles.header}>
          <div style={styles.title}>
            <span>🔀</span>
            State Diff Viewer
          </div>
        </div>
        <div style={styles.emptyState}>
          <span style={styles.emptyIcon}>📸</span>
          <div style={{ fontSize: 14, color: '#e2e8f0' }}>Need at least 2 snapshots to compare</div>
          <div style={{ fontSize: 12 }}>Capture snapshots from the History tab</div>
          <button style={styles.button} onClick={() => captureSnapshot()}>
            Capture Snapshot
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div style={styles.title}>
          <span>🔀</span>
          State Diff Viewer
        </div>
        {comparison.diff && (
          <button
            style={{ ...styles.button, fontSize: 10, padding: '4px 10px' }}
            onClick={clearComparison}
          >
            Clear
          </button>
        )}
      </div>

      {/* Snapshot Selectors */}
      <div style={styles.selector}>
        <div style={styles.selectorColumn}>
          <span style={styles.selectorLabel}>Before (A)</span>
          <select
            style={styles.select}
            value={comparison.snapshotA || ''}
            onChange={(e) => setComparisonA(e.target.value || null)}
          >
            <option value="">Select snapshot...</option>
            {snapshots.map((snap) => (
              <option key={snap.id} value={snap.id}>
                {formatSnapshot(snap)}
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'flex-end', paddingBottom: 8 }}>
          <span style={{ color: '#64748b', fontSize: 20 }}>→</span>
        </div>

        <div style={styles.selectorColumn}>
          <span style={styles.selectorLabel}>After (B)</span>
          <select
            style={styles.select}
            value={comparison.snapshotB || ''}
            onChange={(e) => setComparisonB(e.target.value || null)}
          >
            <option value="">Select snapshot...</option>
            {snapshots.map((snap) => (
              <option key={snap.id} value={snap.id}>
                {formatSnapshot(snap)}
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'flex-end' }}>
          <button
            style={{
              ...styles.button,
              opacity: comparison.snapshotA && comparison.snapshotB ? 1 : 0.5,
            }}
            onClick={computeDiff}
            disabled={!comparison.snapshotA || !comparison.snapshotB}
          >
            Compare
          </button>
        </div>
      </div>

      {/* Summary */}
      {comparison.diff && (
        <>
          <div style={styles.summary}>
            <div style={styles.summaryItem}>
              <span style={{ ...styles.badge, background: 'rgba(139, 92, 246, 0.2)', color: '#a78bfa' }}>
                {comparison.diff.summary.totalChanges}
              </span>
              <span style={{ color: '#94a3b8' }}>total changes</span>
            </div>
            <div style={styles.summaryItem}>
              <span style={{ ...styles.badge, background: 'rgba(34, 197, 94, 0.2)', color: '#22c55e' }}>
                +{comparison.diff.summary.addedKeys}
              </span>
              <span style={{ color: '#94a3b8' }}>added</span>
            </div>
            <div style={styles.summaryItem}>
              <span style={{ ...styles.badge, background: 'rgba(239, 68, 68, 0.2)', color: '#ef4444' }}>
                -{comparison.diff.summary.removedKeys}
              </span>
              <span style={{ color: '#94a3b8' }}>removed</span>
            </div>
            <div style={styles.summaryItem}>
              <span style={{ ...styles.badge, background: 'rgba(251, 191, 36, 0.2)', color: '#fbbf24' }}>
                ~{comparison.diff.summary.modifiedKeys}
              </span>
              <span style={{ color: '#94a3b8' }}>modified</span>
            </div>
            <div style={styles.summaryItem}>
              <span style={{ color: '#64748b' }}>
                {comparison.diff.summary.storesChanged} stores affected
              </span>
            </div>
          </div>

          {/* Filter Bar */}
          <div style={styles.filterBar}>
            {(['all', 'added', 'removed', 'changed'] as const).map((f) => (
              <button
                key={f}
                style={{
                  ...styles.filterButton,
                  ...(filter === f ? styles.filterButtonActive : {}),
                }}
                onClick={() => setFilter(f)}
              >
                {f === 'all' ? 'All Changes' : f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
        </>
      )}

      {/* Diff Content */}
      <div style={styles.content}>
        {!comparison.diff ? (
          <div style={styles.emptyState}>
            <span style={{ fontSize: 32, opacity: 0.5 }}>👆</span>
            <div>Select two snapshots and click Compare</div>
          </div>
        ) : filteredDiff?.stores.filter(s => s.hasChanges).length === 0 ? (
          <div style={styles.noChanges}>
            No changes found{filter !== 'all' ? ` for filter: ${filter}` : ''}
          </div>
        ) : (
          filteredDiff?.stores
            .filter(s => s.hasChanges)
            .map((storeDiff) => (
              <StoreDiffSection
                key={storeDiff.storeName}
                storeDiff={storeDiff}
                defaultExpanded={true}
              />
            ))
        )}
      </div>
    </div>
  );
};

export default StateDiffViewer;
