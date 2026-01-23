/**
 * StickerNest v2 - Enhanced State Inspector
 * Time-travel debugging with multi-store support and snapshot history
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useStateHistoryStore } from '../../state/useStateHistoryStore';
import { StateSnapshotService, type StateSnapshot } from '../../services/dev/StateSnapshotService';
import { StateDiffViewer } from './StateDiffViewer';

// Import all stores for registration
import { useCanvasStore } from '../../state/useCanvasStore';
import { useStickerStore } from '../../state/useStickerStore';
import { useSelectionStore } from '../../state/useSelectionStore';
import { useLayerStore } from '../../state/useLayerStore';
import { useThemeStore } from '../../state/useThemeStore';
import { usePanelsStore } from '../../state/usePanelsStore';
import { useNotificationStore } from '../../state/useNotificationStore';
import { useToolStore } from '../../state/useToolStore';

// ============================================
// Types
// ============================================

interface TreeNodeProps {
  label: string;
  value: unknown;
  depth?: number;
  defaultExpanded?: boolean;
  searchQuery?: string;
  maxDepth?: number;
}

// ============================================
// Styles
// ============================================

const styles = {
  container: {
    position: 'fixed' as const,
    top: 0,
    right: 0,
    width: 420,
    height: '100vh',
    background: 'rgba(15, 15, 25, 0.98)',
    borderLeft: '1px solid rgba(139, 92, 246, 0.3)',
    zIndex: 99997,
    display: 'flex',
    flexDirection: 'column' as const,
    fontFamily: 'ui-monospace, SFMono-Regular, monospace',
    fontSize: 12,
  },
  header: {
    padding: '12px 16px',
    borderBottom: '1px solid rgba(139, 92, 246, 0.2)',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    color: '#8b5cf6',
    fontWeight: 600,
  },
  closeButton: {
    background: 'none',
    border: 'none',
    color: '#64748b',
    cursor: 'pointer',
    fontSize: 16,
    padding: 4,
  },
  tabs: {
    display: 'flex',
    borderBottom: '1px solid rgba(139, 92, 246, 0.2)',
  },
  tab: {
    flex: 1,
    padding: '10px 12px',
    background: 'transparent',
    border: 'none',
    borderBottom: '2px solid transparent',
    color: '#94a3b8',
    cursor: 'pointer',
    fontSize: 11,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    transition: 'all 0.15s',
  },
  tabActive: {
    background: 'rgba(139, 92, 246, 0.1)',
    borderBottomColor: '#8b5cf6',
    color: '#8b5cf6',
  },
  toolbar: {
    padding: '8px 12px',
    borderBottom: '1px solid rgba(139, 92, 246, 0.2)',
    display: 'flex',
    gap: 8,
    alignItems: 'center',
    flexWrap: 'wrap' as const,
  },
  searchInput: {
    flex: 1,
    minWidth: 120,
    padding: '6px 10px',
    background: 'rgba(30, 30, 50, 0.5)',
    border: '1px solid rgba(139, 92, 246, 0.2)',
    borderRadius: 4,
    color: '#e2e8f0',
    fontSize: 11,
    outline: 'none',
  },
  button: {
    padding: '6px 10px',
    background: 'rgba(139, 92, 246, 0.2)',
    border: '1px solid rgba(139, 92, 246, 0.3)',
    borderRadius: 4,
    color: '#a78bfa',
    cursor: 'pointer',
    fontSize: 10,
    whiteSpace: 'nowrap' as const,
  },
  content: {
    flex: 1,
    overflow: 'auto',
    padding: 12,
  },
  storeList: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 8,
  },
  storeCard: {
    border: '1px solid rgba(139, 92, 246, 0.2)',
    borderRadius: 8,
    overflow: 'hidden',
  },
  storeHeader: {
    padding: '10px 12px',
    background: 'rgba(139, 92, 246, 0.08)',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    cursor: 'pointer',
  },
  storeName: {
    color: '#a78bfa',
    fontWeight: 500,
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },
  storeContent: {
    padding: 10,
    background: 'rgba(0, 0, 0, 0.2)',
    maxHeight: 300,
    overflow: 'auto',
  },
  categorySection: {
    marginBottom: 16,
  },
  categoryTitle: {
    fontSize: 10,
    color: '#64748b',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.5px',
    marginBottom: 8,
    padding: '4px 8px',
    background: 'rgba(100, 116, 139, 0.1)',
    borderRadius: 4,
  },
  snapshotList: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 6,
  },
  snapshotCard: {
    padding: '10px 12px',
    background: 'rgba(30, 30, 50, 0.4)',
    border: '1px solid rgba(139, 92, 246, 0.2)',
    borderRadius: 6,
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    cursor: 'pointer',
  },
  snapshotSelected: {
    borderColor: '#8b5cf6',
    background: 'rgba(139, 92, 246, 0.15)',
  },
  snapshotInfo: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 2,
  },
  snapshotTime: {
    color: '#e2e8f0',
    fontSize: 12,
  },
  snapshotLabel: {
    color: '#64748b',
    fontSize: 10,
  },
  snapshotActions: {
    display: 'flex',
    gap: 6,
  },
  smallButton: {
    padding: '4px 8px',
    background: 'rgba(100, 116, 139, 0.2)',
    border: '1px solid rgba(100, 116, 139, 0.3)',
    borderRadius: 4,
    color: '#94a3b8',
    cursor: 'pointer',
    fontSize: 9,
  },
  badge: {
    padding: '2px 6px',
    borderRadius: 8,
    fontSize: 9,
    fontWeight: 500,
  },
  footer: {
    padding: '8px 12px',
    borderTop: '1px solid rgba(139, 92, 246, 0.2)',
    display: 'flex',
    justifyContent: 'space-between',
    color: '#64748b',
    fontSize: 10,
  },
};

// ============================================
// Tree Node Component
// ============================================

const TreeNode: React.FC<TreeNodeProps> = ({
  label,
  value,
  depth = 0,
  defaultExpanded = false,
  searchQuery = '',
  maxDepth = 5,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);

  const isExpandable = value !== null && typeof value === 'object' && depth < maxDepth;
  const isMap = value && typeof value === 'object' && '_type' in (value as object) && (value as { _type: string })._type === 'Map';
  const isSet = value && typeof value === 'object' && '_type' in (value as object) && (value as { _type: string })._type === 'Set';
  const isArray = Array.isArray(value);

  const matchesSearch = searchQuery && label.toLowerCase().includes(searchQuery.toLowerCase());

  const getValuePreview = (): string => {
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    if (typeof value === 'string') return `"${value.slice(0, 40)}${value.length > 40 ? '...' : ''}"`;
    if (typeof value === 'number') return String(value);
    if (typeof value === 'boolean') return String(value);
    if (isMap) return `Map(${(value as { _size: number })._size})`;
    if (isSet) return `Set(${(value as { _size: number })._size})`;
    if (isArray) return `Array(${value.length})`;
    if (typeof value === 'object') return `{${Object.keys(value).length}}`;
    return String(value);
  };

  const getValueColor = (): string => {
    if (value === null || value === undefined) return '#94a3b8';
    if (typeof value === 'string') return '#22c55e';
    if (typeof value === 'number') return '#3b82f6';
    if (typeof value === 'boolean') return '#f59e0b';
    return '#e2e8f0';
  };

  const getChildren = (): [string, unknown][] => {
    if (!value || typeof value !== 'object') return [];
    if (isSet) return ((value as { _values: unknown[] })._values || []).map((v, i) => [String(i), v]);
    if (isArray) return value.map((v, i) => [String(i), v]);
    return Object.entries(value).filter(([k]) => !k.startsWith('_type') && !k.startsWith('_size'));
  };

  return (
    <div style={{ marginLeft: depth * 12 }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          padding: '2px 0',
          cursor: isExpandable ? 'pointer' : 'default',
          background: matchesSearch ? 'rgba(251, 191, 36, 0.2)' : 'transparent',
          borderRadius: 2,
        }}
        onClick={() => isExpandable && setExpanded(!expanded)}
      >
        {isExpandable ? (
          <span style={{ color: '#64748b', fontSize: 10, width: 12 }}>
            {expanded ? '▼' : '▶'}
          </span>
        ) : (
          <span style={{ width: 12 }} />
        )}
        <span style={{ color: '#a78bfa' }}>{label}</span>
        <span style={{ color: '#64748b' }}>:</span>
        <span style={{ color: getValueColor(), fontSize: 11 }}>{getValuePreview()}</span>
      </div>
      {expanded && isExpandable && (
        <div>
          {getChildren().map(([key, val]) => (
            <TreeNode
              key={key}
              label={key}
              value={val}
              depth={depth + 1}
              searchQuery={searchQuery}
              maxDepth={maxDepth}
            />
          ))}
        </div>
      )}
    </div>
  );
};

// ============================================
// Store Registration
// ============================================

const STORE_CONFIGS: Array<{ name: string; getState: () => unknown; category: string }> = [
  { name: 'canvas', getState: () => useCanvasStore.getState(), category: 'core' },
  { name: 'sticker', getState: () => useStickerStore.getState(), category: 'core' },
  { name: 'selection', getState: () => useSelectionStore.getState(), category: 'core' },
  { name: 'layer', getState: () => useLayerStore.getState(), category: 'core' },
  { name: 'tool', getState: () => useToolStore.getState(), category: 'core' },
  { name: 'theme', getState: () => useThemeStore.getState(), category: 'ui' },
  { name: 'panels', getState: () => usePanelsStore.getState(), category: 'ui' },
  { name: 'notification', getState: () => useNotificationStore.getState(), category: 'ui' },
];

// ============================================
// Main Component
// ============================================

interface EnhancedStateInspectorProps {
  isOpen: boolean;
  onClose: () => void;
}

export const EnhancedStateInspector: React.FC<EnhancedStateInspectorProps> = ({ isOpen, onClose }) => {
  const {
    activeTab,
    setActiveTab,
    searchQuery,
    setSearchQuery,
    snapshots,
    selectedSnapshotId,
    selectSnapshot,
    captureSnapshot,
    deleteSnapshot,
    labelSnapshot,
    autoSnapshot,
    setAutoSnapshot,
    refreshSnapshots,
  } = useStateHistoryStore();

  const [expandedStores, setExpandedStores] = useState<Set<string>>(new Set(['canvas', 'sticker']));
  const [refreshKey, setRefreshKey] = useState(0);

  // Register stores on mount
  useEffect(() => {
    if (!import.meta.env.DEV) return;

    STORE_CONFIGS.forEach(({ name, getState }) => {
      StateSnapshotService.registerStore(name, getState);
    });

    refreshSnapshots();
  }, [refreshSnapshots]);

  // Auto-refresh current state
  useEffect(() => {
    if (!isOpen || activeTab !== 'inspector') return;
    const interval = setInterval(() => setRefreshKey((k) => k + 1), 500);
    return () => clearInterval(interval);
  }, [isOpen, activeTab]);

  // Toggle store expansion
  const toggleStore = useCallback((name: string) => {
    setExpandedStores((prev) => {
      const next = new Set(prev);
      if (next.has(name)) {
        next.delete(name);
      } else {
        next.add(name);
      }
      return next;
    });
  }, []);

  // Get current state for inspector
  const currentStates = useMemo(() => {
    return STORE_CONFIGS.map(({ name, getState, category }) => ({
      name,
      category,
      state: getState(),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey]);

  // Group stores by category
  const storesByCategory = useMemo(() => {
    const grouped: Record<string, typeof currentStates> = {};
    currentStates.forEach((store) => {
      if (!grouped[store.category]) {
        grouped[store.category] = [];
      }
      grouped[store.category].push(store);
    });
    return grouped;
  }, [currentStates]);

  // Filter stores by search
  const filterState = useCallback((state: unknown): unknown => {
    if (!searchQuery || typeof state !== 'object' || state === null) return state;

    const filtered: Record<string, unknown> = {};
    Object.entries(state).forEach(([key, value]) => {
      if (key.toLowerCase().includes(searchQuery.toLowerCase())) {
        filtered[key] = value;
      }
    });
    return Object.keys(filtered).length > 0 ? filtered : state;
  }, [searchQuery]);

  if (!import.meta.env.DEV || !isOpen) return null;

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div style={styles.headerTitle}>
          <span style={{ fontSize: 16 }}>🔍</span>
          <span>Enhanced State Inspector</span>
        </div>
        <button style={styles.closeButton} onClick={onClose}>✕</button>
      </div>

      {/* Tabs */}
      <div style={styles.tabs}>
        {[
          { id: 'inspector', icon: '📊', label: 'Live State' },
          { id: 'history', icon: '📜', label: 'History' },
          { id: 'diff', icon: '🔀', label: 'Diff' },
        ].map((tab) => (
          <button
            key={tab.id}
            style={{
              ...styles.tab,
              ...(activeTab === tab.id ? styles.tabActive : {}),
            }}
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
          >
            <span>{tab.icon}</span>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Toolbar */}
      <div style={styles.toolbar}>
        {activeTab === 'inspector' && (
          <>
            <input
              type="text"
              placeholder="Filter state..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={styles.searchInput}
            />
            <button style={styles.button} onClick={() => captureSnapshot()}>
              📸 Snapshot
            </button>
          </>
        )}
        {activeTab === 'history' && (
          <>
            <button style={styles.button} onClick={() => captureSnapshot()}>
              📸 Capture
            </button>
            <button
              style={{
                ...styles.button,
                background: autoSnapshot ? 'rgba(34, 197, 94, 0.2)' : undefined,
                borderColor: autoSnapshot ? 'rgba(34, 197, 94, 0.4)' : undefined,
                color: autoSnapshot ? '#22c55e' : undefined,
              }}
              onClick={() => setAutoSnapshot(!autoSnapshot)}
            >
              {autoSnapshot ? '⏸ Stop Auto' : '▶ Auto (5s)'}
            </button>
            <span style={{ flex: 1 }} />
            <span style={{ color: '#64748b', fontSize: 10 }}>
              {snapshots.length} snapshots
            </span>
          </>
        )}
      </div>

      {/* Content */}
      <div style={styles.content}>
        {/* Inspector Tab */}
        {activeTab === 'inspector' && (
          <div style={styles.storeList}>
            {Object.entries(storesByCategory).map(([category, stores]) => (
              <div key={category} style={styles.categorySection}>
                <div style={styles.categoryTitle}>
                  {category} stores ({stores.length})
                </div>
                {stores.map(({ name, state }) => (
                  <div key={name} style={styles.storeCard}>
                    <div
                      style={styles.storeHeader}
                      onClick={() => toggleStore(name)}
                    >
                      <div style={styles.storeName}>
                        <span style={{ fontSize: 10, color: '#64748b' }}>
                          {expandedStores.has(name) ? '▼' : '▶'}
                        </span>
                        {name}Store
                      </div>
                      <span style={{
                        ...styles.badge,
                        background: 'rgba(139, 92, 246, 0.2)',
                        color: '#a78bfa',
                      }}>
                        {typeof state === 'object' && state
                          ? Object.keys(state).filter(k => typeof (state as Record<string, unknown>)[k] !== 'function').length
                          : 0} keys
                      </span>
                    </div>
                    {expandedStores.has(name) && (
                      <div style={styles.storeContent}>
                        {Object.entries(filterState(state) as Record<string, unknown>)
                          .filter(([, v]) => typeof v !== 'function')
                          .map(([key, value]) => (
                            <TreeNode
                              key={key}
                              label={key}
                              value={value}
                              defaultExpanded={['widgets', 'selection', 'stickers'].includes(key)}
                              searchQuery={searchQuery}
                            />
                          ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}

        {/* History Tab */}
        {activeTab === 'history' && (
          <div style={styles.snapshotList}>
            {snapshots.length === 0 ? (
              <div style={{ textAlign: 'center', color: '#64748b', padding: 40 }}>
                <div style={{ fontSize: 32, marginBottom: 12, opacity: 0.5 }}>📸</div>
                <div>No snapshots captured yet</div>
                <div style={{ fontSize: 10, marginTop: 8 }}>
                  Click "Capture" to save current state
                </div>
              </div>
            ) : (
              [...snapshots].reverse().map((snapshot) => (
                <div
                  key={snapshot.id}
                  style={{
                    ...styles.snapshotCard,
                    ...(selectedSnapshotId === snapshot.id ? styles.snapshotSelected : {}),
                  }}
                  onClick={() => selectSnapshot(snapshot.id)}
                >
                  <div style={styles.snapshotInfo}>
                    <div style={styles.snapshotTime}>
                      {new Date(snapshot.timestamp).toLocaleTimeString()}
                    </div>
                    <div style={styles.snapshotLabel}>
                      {snapshot.label || snapshot.metadata.trigger}
                      {' · '}
                      {Object.keys(snapshot.stores).length} stores
                    </div>
                  </div>
                  <div style={styles.snapshotActions}>
                    <button
                      style={styles.smallButton}
                      onClick={(e) => {
                        e.stopPropagation();
                        const label = prompt('Enter label:', snapshot.label || '');
                        if (label !== null) labelSnapshot(snapshot.id, label);
                      }}
                    >
                      🏷
                    </button>
                    <button
                      style={styles.smallButton}
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteSnapshot(snapshot.id);
                      }}
                    >
                      🗑
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Diff Tab */}
        {activeTab === 'diff' && <StateDiffViewer />}
      </div>

      {/* Footer */}
      <div style={styles.footer}>
        <span>
          {activeTab === 'inspector'
            ? `${currentStates.length} stores · Live`
            : activeTab === 'history'
              ? `${snapshots.length} snapshots`
              : 'Compare snapshots'}
        </span>
        <span>{new Date().toLocaleTimeString()}</span>
      </div>
    </div>
  );
};

export default EnhancedStateInspector;
