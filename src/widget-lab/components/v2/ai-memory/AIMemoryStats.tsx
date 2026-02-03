/**
 * StickerNest Widget Lab - AI Memory Stats
 *
 * Statistics display component for AI memory system.
 * Shows memory counts by type, storage usage, and activity.
 */

import React from 'react';
import type { MemoryStats, MemoryType } from '../../../../types/ai-memory';
import { MEMORY_TYPE_METADATA } from '../../../../types/ai-memory';

// ============================================
// Types
// ============================================

interface AIMemoryStatsProps {
    /** Memory statistics */
    stats: MemoryStats | null;
    /** Whether stats are loading */
    isLoading?: boolean;
    /** Compact mode for inline display */
    compact?: boolean;
    /** Callback to refresh stats */
    onRefresh?: () => void;
}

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

function getTypeColor(type: MemoryType): string {
    const colors: Record<MemoryType, string> = {
        conversation: '#60a5fa',
        fact: '#34d399',
        preference: '#f472b6',
        context: '#a78bfa',
        task: '#fbbf24',
        relationship: '#fb7185',
    };
    return colors[type] || '#9ca3af';
}

function formatDate(date: Date): string {
    return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    });
}

// ============================================
// Component
// ============================================

export const AIMemoryStats: React.FC<AIMemoryStatsProps> = ({
    stats,
    isLoading = false,
    compact = false,
    onRefresh,
}) => {
    if (isLoading) {
        return (
            <div style={styles.container}>
                <div style={styles.loading}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ animation: 'spin 1s linear infinite' }}>
                        <line x1="12" y1="2" x2="12" y2="6" />
                        <line x1="12" y1="18" x2="12" y2="22" />
                        <line x1="4.93" y1="4.93" x2="7.76" y2="7.76" />
                        <line x1="16.24" y1="16.24" x2="19.07" y2="19.07" />
                        <line x1="2" y1="12" x2="6" y2="12" />
                        <line x1="18" y1="12" x2="22" y2="12" />
                        <line x1="4.93" y1="19.07" x2="7.76" y2="16.24" />
                        <line x1="16.24" y1="7.76" x2="19.07" y2="4.93" />
                    </svg>
                    <span>Loading stats...</span>
                </div>
            </div>
        );
    }

    if (!stats) {
        return (
            <div style={styles.container}>
                <div style={styles.empty}>
                    <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                    </svg>
                    <span>No memory statistics available</span>
                </div>
            </div>
        );
    }

    if (compact) {
        return (
            <div style={styles.compactContainer}>
                <div style={styles.compactStat}>
                    <span style={styles.compactValue}>{stats.totalMemories}</span>
                    <span style={styles.compactLabel}>memories</span>
                </div>
                <div style={styles.compactDivider} />
                <div style={styles.compactStat}>
                    <span style={styles.compactValue}>{Math.round(stats.avgImportance * 100)}%</span>
                    <span style={styles.compactLabel}>avg importance</span>
                </div>
                {onRefresh && (
                    <button style={styles.compactRefresh} onClick={onRefresh} title="Refresh stats">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <polyline points="23 4 23 10 17 10" />
                            <polyline points="1 20 1 14 7 14" />
                            <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
                        </svg>
                    </button>
                )}
            </div>
        );
    }

    const memoryTypes: MemoryType[] = ['conversation', 'fact', 'preference', 'context', 'task', 'relationship'];
    const maxCount = Math.max(...Object.values(stats.byType), 1);

    return (
        <div style={styles.container}>
            {/* Header */}
            <div style={styles.header}>
                <div style={styles.headerTitle}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                    </svg>
                    <span>Memory Statistics</span>
                </div>
                {onRefresh && (
                    <button style={styles.refreshBtn} onClick={onRefresh} title="Refresh stats">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <polyline points="23 4 23 10 17 10" />
                            <polyline points="1 20 1 14 7 14" />
                            <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
                        </svg>
                    </button>
                )}
            </div>

            {/* Summary Stats */}
            <div style={styles.summaryRow}>
                <div style={styles.summaryCard}>
                    <div style={styles.summaryValue}>{stats.totalMemories}</div>
                    <div style={styles.summaryLabel}>Total Memories</div>
                </div>
                <div style={styles.summaryCard}>
                    <div style={styles.summaryValue}>{Math.round(stats.avgImportance * 100)}%</div>
                    <div style={styles.summaryLabel}>Avg Importance</div>
                </div>
            </div>

            {/* Type Breakdown */}
            <div style={styles.section}>
                <div style={styles.sectionTitle}>By Type</div>
                <div style={styles.typeList}>
                    {memoryTypes.map(type => {
                        const count = stats.byType[type] || 0;
                        const percentage = maxCount > 0 ? (count / maxCount) * 100 : 0;
                        const typeInfo = MEMORY_TYPE_METADATA[type];

                        return (
                            <div key={type} style={styles.typeRow}>
                                <div style={styles.typeInfo}>
                                    <span style={styles.typeIcon}>{getTypeIcon(type)}</span>
                                    <span style={styles.typeName}>{typeInfo?.label || type}</span>
                                </div>
                                <div style={styles.typeBar}>
                                    <div
                                        style={{
                                            ...styles.typeBarFill,
                                            width: `${percentage}%`,
                                            backgroundColor: getTypeColor(type),
                                        }}
                                    />
                                </div>
                                <span style={styles.typeCount}>{count}</span>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Time Range */}
            {(stats.oldestMemory || stats.newestMemory) && (
                <div style={styles.section}>
                    <div style={styles.sectionTitle}>Time Range</div>
                    <div style={styles.timeRange}>
                        {stats.oldestMemory && (
                            <div style={styles.timeRow}>
                                <span style={styles.timeLabel}>Oldest:</span>
                                <span style={styles.timeValue}>{formatDate(stats.oldestMemory)}</span>
                            </div>
                        )}
                        {stats.newestMemory && (
                            <div style={styles.timeRow}>
                                <span style={styles.timeLabel}>Newest:</span>
                                <span style={styles.timeValue}>{formatDate(stats.newestMemory)}</span>
                            </div>
                        )}
                    </div>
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
        backgroundColor: '#1f2937',
        borderRadius: 8,
        padding: 16,
        color: '#f9fafb',
    },
    compactContainer: {
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '8px 12px',
        backgroundColor: '#111827',
        borderRadius: 6,
    },
    compactStat: {
        display: 'flex',
        alignItems: 'baseline',
        gap: 4,
    },
    compactValue: {
        fontSize: 14,
        fontWeight: 600,
        color: '#60a5fa',
    },
    compactLabel: {
        fontSize: 11,
        color: '#9ca3af',
    },
    compactDivider: {
        width: 1,
        height: 16,
        backgroundColor: '#374151',
    },
    compactRefresh: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 4,
        backgroundColor: 'transparent',
        border: 'none',
        borderRadius: 4,
        color: '#9ca3af',
        cursor: 'pointer',
        marginLeft: 'auto',
    },
    loading: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        padding: 24,
        color: '#9ca3af',
        fontSize: 13,
    },
    empty: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        padding: 24,
        color: '#6b7280',
        fontSize: 13,
    },
    header: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 16,
    },
    headerTitle: {
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        fontSize: 14,
        fontWeight: 600,
    },
    refreshBtn: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 6,
        backgroundColor: '#374151',
        border: 'none',
        borderRadius: 6,
        color: '#d1d5db',
        cursor: 'pointer',
        transition: 'all 0.2s ease',
    },
    summaryRow: {
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: 12,
        marginBottom: 16,
    },
    summaryCard: {
        padding: 12,
        backgroundColor: '#111827',
        borderRadius: 6,
        textAlign: 'center',
    },
    summaryValue: {
        fontSize: 24,
        fontWeight: 700,
        color: '#60a5fa',
    },
    summaryLabel: {
        fontSize: 11,
        color: '#9ca3af',
        marginTop: 4,
    },
    section: {
        marginBottom: 16,
    },
    sectionTitle: {
        fontSize: 11,
        fontWeight: 600,
        color: '#9ca3af',
        textTransform: 'uppercase',
        marginBottom: 8,
    },
    typeList: {
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
    },
    typeRow: {
        display: 'flex',
        alignItems: 'center',
        gap: 8,
    },
    typeInfo: {
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        width: 100,
    },
    typeIcon: {
        fontSize: 14,
    },
    typeName: {
        fontSize: 12,
        color: '#d1d5db',
    },
    typeBar: {
        flex: 1,
        height: 8,
        backgroundColor: '#374151',
        borderRadius: 4,
        overflow: 'hidden',
    },
    typeBarFill: {
        height: '100%',
        borderRadius: 4,
        transition: 'width 0.3s ease',
    },
    typeCount: {
        width: 30,
        fontSize: 12,
        color: '#9ca3af',
        textAlign: 'right',
    },
    timeRange: {
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
    },
    timeRow: {
        display: 'flex',
        justifyContent: 'space-between',
        fontSize: 12,
    },
    timeLabel: {
        color: '#9ca3af',
    },
    timeValue: {
        color: '#d1d5db',
    },
};

export default AIMemoryStats;
