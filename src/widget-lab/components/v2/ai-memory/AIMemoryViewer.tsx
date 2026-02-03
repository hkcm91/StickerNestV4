/**
 * StickerNest Widget Lab - AI Memory Viewer
 *
 * Main viewer component for browsing and managing AI widget memories.
 * Allows users to view, filter, search, and delete memories.
 */

import React, { useState, useMemo, useCallback } from 'react';
import { AIMemoryCard } from './AIMemoryCard';
import { AIMemoryStats } from './AIMemoryStats';
import type {
    MemoryEntry,
    MemoryType,
    MemoryStats,
} from '../../../../types/ai-memory';
import { MEMORY_TYPE_METADATA, MEMORY_TYPES } from '../../../../types/ai-memory';

// ============================================
// Types
// ============================================

interface AIMemoryViewerProps {
    /** Widget ID for the memory context */
    widgetId: string;
    /** Widget name for display */
    widgetName?: string;
    /** List of memories to display */
    memories: MemoryEntry[];
    /** Memory statistics */
    stats: MemoryStats | null;
    /** Whether data is loading */
    isLoading?: boolean;
    /** Error message if any */
    error?: string | null;
    /** Currently selected memory ID */
    selectedMemoryId?: string | null;
    /** Callback when memory is selected */
    onSelectMemory?: (memory: MemoryEntry) => void;
    /** Callback to delete a memory */
    onDeleteMemory?: (memoryId: string) => void;
    /** Callback to delete all memories */
    onDeleteAll?: () => void;
    /** Callback to update memory importance */
    onUpdateImportance?: (memoryId: string, importance: number) => void;
    /** Callback to search memories */
    onSearch?: (query: string) => void;
    /** Callback to refresh data */
    onRefresh?: () => void;
    /** Callback to refresh stats */
    onRefreshStats?: () => void;
}

type ViewMode = 'list' | 'compact' | 'grid';
type FilterType = 'all' | MemoryType;

// ============================================
// Helper Functions
// ============================================

function getTypeIcon(type: MemoryType): string {
    const icons: Record<MemoryType, string> = {
        conversation: '💬',
        fact: '📚',
        preference: '⚙️',
        context: '🔍',
        task: '✅',
        relationship: '🔗',
    };
    return icons[type] || '📝';
}

// ============================================
// Component
// ============================================

export const AIMemoryViewer: React.FC<AIMemoryViewerProps> = ({
    widgetId,
    widgetName,
    memories,
    stats,
    isLoading = false,
    error = null,
    selectedMemoryId = null,
    onSelectMemory,
    onDeleteMemory,
    onDeleteAll,
    onUpdateImportance,
    onSearch,
    onRefresh,
    onRefreshStats,
}) => {
    const [viewMode, setViewMode] = useState<ViewMode>('list');
    const [filterType, setFilterType] = useState<FilterType>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [sortBy, setSortBy] = useState<'date' | 'importance'>('date');
    const [showStats, setShowStats] = useState(true);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

    // Filter and sort memories
    const filteredMemories = useMemo(() => {
        let result = [...memories];

        // Filter by type
        if (filterType !== 'all') {
            result = result.filter(m => m.type === filterType);
        }

        // Filter by search query
        if (searchQuery.trim()) {
            const query = searchQuery.toLowerCase();
            result = result.filter(m =>
                m.content.toLowerCase().includes(query) ||
                JSON.stringify(m.metadata).toLowerCase().includes(query)
            );
        }

        // Sort
        result.sort((a, b) => {
            if (sortBy === 'importance') {
                return b.importance - a.importance;
            }
            return b.createdAt.getTime() - a.createdAt.getTime();
        });

        return result;
    }, [memories, filterType, searchQuery, sortBy]);

    // Handle search
    const handleSearch = useCallback((query: string) => {
        setSearchQuery(query);
        if (onSearch && query.trim()) {
            onSearch(query);
        }
    }, [onSearch]);

    // Handle delete all
    const handleDeleteAll = useCallback(() => {
        if (showDeleteConfirm) {
            onDeleteAll?.();
            setShowDeleteConfirm(false);
        } else {
            setShowDeleteConfirm(true);
        }
    }, [showDeleteConfirm, onDeleteAll]);

    // Cancel delete confirmation
    const cancelDelete = useCallback(() => {
        setShowDeleteConfirm(false);
    }, []);

    return (
        <div style={styles.container}>
            {/* Header */}
            <div style={styles.header}>
                <div style={styles.headerTitle}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                    </svg>
                    <div>
                        <div style={styles.title}>AI Memory</div>
                        {widgetName && (
                            <div style={styles.subtitle}>{widgetName}</div>
                        )}
                    </div>
                </div>

                <div style={styles.headerActions}>
                    {onRefresh && (
                        <button
                            style={styles.iconButton}
                            onClick={onRefresh}
                            disabled={isLoading}
                            title="Refresh memories"
                        >
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={isLoading ? { animation: 'spin 1s linear infinite' } : {}}>
                                <polyline points="23 4 23 10 17 10" />
                                <polyline points="1 20 1 14 7 14" />
                                <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
                            </svg>
                        </button>
                    )}
                    <button
                        style={{
                            ...styles.iconButton,
                            backgroundColor: showStats ? '#374151' : 'transparent',
                        }}
                        onClick={() => setShowStats(!showStats)}
                        title="Toggle statistics"
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <line x1="18" y1="20" x2="18" y2="10" />
                            <line x1="12" y1="20" x2="12" y2="4" />
                            <line x1="6" y1="20" x2="6" y2="14" />
                        </svg>
                    </button>
                </div>
            </div>

            {/* Stats Panel */}
            {showStats && (
                <div style={styles.statsPanel}>
                    <AIMemoryStats
                        stats={stats}
                        isLoading={isLoading}
                        onRefresh={onRefreshStats}
                    />
                </div>
            )}

            {/* Error Display */}
            {error && (
                <div style={styles.error}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="12" cy="12" r="10" />
                        <line x1="12" y1="8" x2="12" y2="12" />
                        <line x1="12" y1="16" x2="12.01" y2="16" />
                    </svg>
                    <span>{error}</span>
                </div>
            )}

            {/* Toolbar */}
            <div style={styles.toolbar}>
                {/* Search */}
                <div style={styles.searchBox}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="11" cy="11" r="8" />
                        <line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                    <input
                        type="text"
                        placeholder="Search memories..."
                        value={searchQuery}
                        onChange={(e) => handleSearch(e.target.value)}
                        style={styles.searchInput}
                    />
                    {searchQuery && (
                        <button
                            style={styles.clearSearch}
                            onClick={() => handleSearch('')}
                        >
                            ×
                        </button>
                    )}
                </div>

                {/* Filter */}
                <select
                    value={filterType}
                    onChange={(e) => setFilterType(e.target.value as FilterType)}
                    style={styles.select}
                >
                    <option value="all">All Types</option>
                    {MEMORY_TYPES.map(type => (
                        <option key={type} value={type}>
                            {getTypeIcon(type)} {MEMORY_TYPE_METADATA[type].label}
                        </option>
                    ))}
                </select>

                {/* Sort */}
                <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as 'date' | 'importance')}
                    style={styles.select}
                >
                    <option value="date">Sort by Date</option>
                    <option value="importance">Sort by Importance</option>
                </select>

                {/* View Mode */}
                <div style={styles.viewModeGroup}>
                    <button
                        style={{
                            ...styles.viewModeBtn,
                            backgroundColor: viewMode === 'list' ? '#374151' : 'transparent',
                        }}
                        onClick={() => setViewMode('list')}
                        title="List view"
                    >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <line x1="8" y1="6" x2="21" y2="6" />
                            <line x1="8" y1="12" x2="21" y2="12" />
                            <line x1="8" y1="18" x2="21" y2="18" />
                            <line x1="3" y1="6" x2="3.01" y2="6" />
                            <line x1="3" y1="12" x2="3.01" y2="12" />
                            <line x1="3" y1="18" x2="3.01" y2="18" />
                        </svg>
                    </button>
                    <button
                        style={{
                            ...styles.viewModeBtn,
                            backgroundColor: viewMode === 'compact' ? '#374151' : 'transparent',
                        }}
                        onClick={() => setViewMode('compact')}
                        title="Compact view"
                    >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <line x1="3" y1="6" x2="21" y2="6" />
                            <line x1="3" y1="12" x2="21" y2="12" />
                            <line x1="3" y1="18" x2="21" y2="18" />
                        </svg>
                    </button>
                    <button
                        style={{
                            ...styles.viewModeBtn,
                            backgroundColor: viewMode === 'grid' ? '#374151' : 'transparent',
                        }}
                        onClick={() => setViewMode('grid')}
                        title="Grid view"
                    >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <rect x="3" y="3" width="7" height="7" />
                            <rect x="14" y="3" width="7" height="7" />
                            <rect x="14" y="14" width="7" height="7" />
                            <rect x="3" y="14" width="7" height="7" />
                        </svg>
                    </button>
                </div>
            </div>

            {/* Delete All Action */}
            {onDeleteAll && memories.length > 0 && (
                <div style={styles.dangerZone}>
                    {showDeleteConfirm ? (
                        <div style={styles.confirmDelete}>
                            <span style={styles.confirmText}>
                                Delete all {memories.length} memories?
                            </span>
                            <button
                                style={styles.confirmBtn}
                                onClick={handleDeleteAll}
                            >
                                Yes, Delete All
                            </button>
                            <button
                                style={styles.cancelBtn}
                                onClick={cancelDelete}
                            >
                                Cancel
                            </button>
                        </div>
                    ) : (
                        <button
                            style={styles.deleteAllBtn}
                            onClick={handleDeleteAll}
                        >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <polyline points="3 6 5 6 21 6" />
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                            </svg>
                            Clear All Memory
                        </button>
                    )}
                </div>
            )}

            {/* Memory List */}
            <div style={styles.memoryList}>
                {isLoading && memories.length === 0 ? (
                    <div style={styles.loadingState}>
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ animation: 'spin 1s linear infinite' }}>
                            <line x1="12" y1="2" x2="12" y2="6" />
                            <line x1="12" y1="18" x2="12" y2="22" />
                            <line x1="4.93" y1="4.93" x2="7.76" y2="7.76" />
                            <line x1="16.24" y1="16.24" x2="19.07" y2="19.07" />
                            <line x1="2" y1="12" x2="6" y2="12" />
                            <line x1="18" y1="12" x2="22" y2="12" />
                            <line x1="4.93" y1="19.07" x2="7.76" y2="16.24" />
                            <line x1="16.24" y1="7.76" x2="19.07" y2="4.93" />
                        </svg>
                        <span>Loading memories...</span>
                    </div>
                ) : filteredMemories.length === 0 ? (
                    <div style={styles.emptyState}>
                        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
                            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                        </svg>
                        <div style={styles.emptyTitle}>
                            {searchQuery || filterType !== 'all'
                                ? 'No memories match your filters'
                                : 'No memories yet'
                            }
                        </div>
                        <div style={styles.emptyDesc}>
                            {searchQuery || filterType !== 'all'
                                ? 'Try adjusting your search or filters'
                                : 'AI memories will appear here as you interact with the widget'
                            }
                        </div>
                    </div>
                ) : (
                    <div style={{
                        ...styles.memoryGrid,
                        gridTemplateColumns: viewMode === 'grid' ? 'repeat(auto-fill, minmax(280px, 1fr))' : '1fr',
                    }}>
                        {filteredMemories.map(memory => (
                            <AIMemoryCard
                                key={memory.id}
                                memory={memory}
                                selected={memory.id === selectedMemoryId}
                                compact={viewMode === 'compact'}
                                onClick={() => onSelectMemory?.(memory)}
                                onDelete={onDeleteMemory ? () => onDeleteMemory(memory.id) : undefined}
                                onUpdateImportance={
                                    onUpdateImportance
                                        ? (importance) => onUpdateImportance(memory.id, importance)
                                        : undefined
                                }
                            />
                        ))}
                    </div>
                )}
            </div>

            {/* Results Count */}
            {!isLoading && filteredMemories.length > 0 && (
                <div style={styles.resultsCount}>
                    Showing {filteredMemories.length} of {memories.length} memories
                </div>
            )}
        </div>
    );
};

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
    container: {
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        backgroundColor: '#111827',
        color: '#f9fafb',
        overflow: 'hidden',
    },
    header: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 16,
        borderBottom: '1px solid #374151',
    },
    headerTitle: {
        display: 'flex',
        alignItems: 'center',
        gap: 12,
    },
    title: {
        fontSize: 16,
        fontWeight: 600,
    },
    subtitle: {
        fontSize: 12,
        color: '#9ca3af',
    },
    headerActions: {
        display: 'flex',
        alignItems: 'center',
        gap: 8,
    },
    iconButton: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 8,
        backgroundColor: 'transparent',
        border: 'none',
        borderRadius: 6,
        color: '#d1d5db',
        cursor: 'pointer',
        transition: 'all 0.2s ease',
    },
    statsPanel: {
        padding: 16,
        borderBottom: '1px solid #374151',
    },
    error: {
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        margin: 16,
        padding: 12,
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        border: '1px solid rgba(239, 68, 68, 0.3)',
        borderRadius: 6,
        color: '#ef4444',
        fontSize: 13,
    },
    toolbar: {
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '12px 16px',
        borderBottom: '1px solid #374151',
        flexWrap: 'wrap',
    },
    searchBox: {
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        flex: 1,
        minWidth: 200,
        padding: '8px 12px',
        backgroundColor: '#1f2937',
        border: '1px solid #374151',
        borderRadius: 6,
    },
    searchInput: {
        flex: 1,
        backgroundColor: 'transparent',
        border: 'none',
        outline: 'none',
        color: '#f9fafb',
        fontSize: 13,
    },
    clearSearch: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 20,
        height: 20,
        backgroundColor: 'transparent',
        border: 'none',
        borderRadius: 4,
        color: '#9ca3af',
        fontSize: 16,
        cursor: 'pointer',
    },
    select: {
        padding: '8px 12px',
        backgroundColor: '#1f2937',
        border: '1px solid #374151',
        borderRadius: 6,
        color: '#f9fafb',
        fontSize: 13,
        cursor: 'pointer',
        outline: 'none',
    },
    viewModeGroup: {
        display: 'flex',
        alignItems: 'center',
        gap: 2,
        padding: 2,
        backgroundColor: '#1f2937',
        borderRadius: 6,
    },
    viewModeBtn: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 6,
        backgroundColor: 'transparent',
        border: 'none',
        borderRadius: 4,
        color: '#d1d5db',
        cursor: 'pointer',
    },
    dangerZone: {
        padding: '8px 16px',
        borderBottom: '1px solid #374151',
    },
    deleteAllBtn: {
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        padding: '8px 12px',
        backgroundColor: 'transparent',
        border: '1px solid rgba(239, 68, 68, 0.3)',
        borderRadius: 6,
        color: '#ef4444',
        fontSize: 12,
        cursor: 'pointer',
        transition: 'all 0.2s ease',
    },
    confirmDelete: {
        display: 'flex',
        alignItems: 'center',
        gap: 12,
    },
    confirmText: {
        fontSize: 13,
        color: '#ef4444',
    },
    confirmBtn: {
        padding: '6px 12px',
        backgroundColor: '#ef4444',
        border: 'none',
        borderRadius: 4,
        color: 'white',
        fontSize: 12,
        cursor: 'pointer',
    },
    cancelBtn: {
        padding: '6px 12px',
        backgroundColor: '#374151',
        border: 'none',
        borderRadius: 4,
        color: '#d1d5db',
        fontSize: 12,
        cursor: 'pointer',
    },
    memoryList: {
        flex: 1,
        overflow: 'auto',
        padding: 16,
    },
    memoryGrid: {
        display: 'grid',
        gap: 12,
    },
    loadingState: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        padding: 48,
        color: '#9ca3af',
        fontSize: 13,
    },
    emptyState: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
        padding: 48,
        color: '#6b7280',
    },
    emptyTitle: {
        fontSize: 14,
        fontWeight: 500,
    },
    emptyDesc: {
        fontSize: 12,
        textAlign: 'center',
    },
    resultsCount: {
        padding: '8px 16px',
        borderTop: '1px solid #374151',
        fontSize: 11,
        color: '#6b7280',
        textAlign: 'center',
    },
};

export default AIMemoryViewer;
