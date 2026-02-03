/**
 * StickerNest Widget Lab - AI Memory Card
 *
 * Card component for displaying individual memory entries
 * with type-specific formatting and actions.
 */

import React from 'react';
import type { MemoryEntry, MemoryType } from '../../../../types/ai-memory';
import { MEMORY_TYPE_METADATA } from '../../../../types/ai-memory';

// ============================================
// Types
// ============================================

interface AIMemoryCardProps {
    /** Memory entry to display */
    memory: MemoryEntry;
    /** Whether the card is selected */
    selected?: boolean;
    /** Compact mode for list views */
    compact?: boolean;
    /** Callback when card is clicked */
    onClick?: () => void;
    /** Callback to delete memory */
    onDelete?: () => void;
    /** Callback to update importance */
    onUpdateImportance?: (importance: number) => void;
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

function formatRelativeTime(date: Date): string {
    const now = Date.now();
    const diff = now - date.getTime();
    const mins = Math.floor(diff / 60000);
    const hours = Math.floor(mins / 60);
    const days = Math.floor(hours / 24);

    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 30) return `${days}d ago`;
    return date.toLocaleDateString();
}

function truncateContent(content: string, maxLength: number = 150): string {
    if (content.length <= maxLength) return content;
    return content.slice(0, maxLength).trim() + '...';
}

// ============================================
// Metadata Renderers
// ============================================

function renderConversationMeta(metadata: Record<string, unknown>): React.ReactNode {
    const role = metadata.role as string;
    return (
        <span style={{
            ...styles.metaBadge,
            backgroundColor: role === 'user' ? 'rgba(96, 165, 250, 0.2)' : 'rgba(52, 211, 153, 0.2)',
            color: role === 'user' ? '#60a5fa' : '#34d399',
        }}>
            {role === 'user' ? '👤 User' : '🤖 Assistant'}
        </span>
    );
}

function renderFactMeta(metadata: Record<string, unknown>): React.ReactNode {
    const confidence = metadata.confidence as number;
    const source = metadata.source as string;
    return (
        <>
            <span style={styles.metaText}>
                Subject: {metadata.subject as string}
            </span>
            <span style={{
                ...styles.metaBadge,
                backgroundColor: source === 'stated' ? 'rgba(52, 211, 153, 0.2)' : 'rgba(251, 191, 36, 0.2)',
                color: source === 'stated' ? '#34d399' : '#fbbf24',
            }}>
                {source === 'stated' ? '✓ Stated' : '💭 Inferred'}
            </span>
            <span style={styles.metaText}>
                {Math.round(confidence * 100)}% confident
            </span>
        </>
    );
}

function renderPreferenceMeta(metadata: Record<string, unknown>): React.ReactNode {
    const strength = metadata.strength as number;
    return (
        <>
            <span style={{
                ...styles.metaBadge,
                backgroundColor: 'rgba(244, 114, 182, 0.2)',
                color: '#f472b6',
            }}>
                {metadata.category as string}
            </span>
            <span style={styles.metaText}>
                Strength: {Math.round(strength * 100)}%
            </span>
        </>
    );
}

function renderTaskMeta(metadata: Record<string, unknown>): React.ReactNode {
    const status = metadata.status as string;
    const statusColors: Record<string, string> = {
        pending: '#fbbf24',
        in_progress: '#60a5fa',
        completed: '#34d399',
        cancelled: '#9ca3af',
    };
    return (
        <>
            <span style={{
                ...styles.metaBadge,
                backgroundColor: `${statusColors[status]}20`,
                color: statusColors[status],
            }}>
                {status.replace('_', ' ')}
            </span>
            {metadata.priority && (
                <span style={styles.metaText}>
                    Priority: {metadata.priority as string}
                </span>
            )}
        </>
    );
}

function renderMetadata(memory: MemoryEntry): React.ReactNode {
    switch (memory.type) {
        case 'conversation':
            return renderConversationMeta(memory.metadata);
        case 'fact':
            return renderFactMeta(memory.metadata);
        case 'preference':
            return renderPreferenceMeta(memory.metadata);
        case 'task':
            return renderTaskMeta(memory.metadata);
        default:
            return null;
    }
}

// ============================================
// Component
// ============================================

export const AIMemoryCard: React.FC<AIMemoryCardProps> = ({
    memory,
    selected = false,
    compact = false,
    onClick,
    onDelete,
    onUpdateImportance,
}) => {
    const typeColor = getTypeColor(memory.type);
    const typeInfo = MEMORY_TYPE_METADATA[memory.type];

    const handleDeleteClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        onDelete?.();
    };

    if (compact) {
        return (
            <div
                style={{
                    ...styles.compactCard,
                    borderColor: selected ? typeColor : '#374151',
                    backgroundColor: selected ? `${typeColor}10` : '#1f2937',
                }}
                onClick={onClick}
            >
                <span style={{ ...styles.typeIcon, fontSize: 14 }}>
                    {getTypeIcon(memory.type)}
                </span>
                <span style={styles.compactContent}>
                    {truncateContent(memory.content, 80)}
                </span>
                <span style={styles.compactTime}>
                    {formatRelativeTime(memory.createdAt)}
                </span>
                {onDelete && (
                    <button
                        style={styles.compactDeleteBtn}
                        onClick={handleDeleteClick}
                        title="Delete memory"
                    >
                        ×
                    </button>
                )}
            </div>
        );
    }

    return (
        <div
            style={{
                ...styles.card,
                borderColor: selected ? typeColor : '#374151',
                backgroundColor: selected ? `${typeColor}10` : '#1f2937',
            }}
            onClick={onClick}
        >
            {/* Header */}
            <div style={styles.header}>
                <div style={styles.headerLeft}>
                    <span style={{ ...styles.typeIcon, color: typeColor }}>
                        {getTypeIcon(memory.type)}
                    </span>
                    <span style={{ ...styles.typeLabel, color: typeColor }}>
                        {typeInfo?.label || memory.type}
                    </span>
                </div>
                <div style={styles.headerRight}>
                    <span style={styles.time}>
                        {formatRelativeTime(memory.createdAt)}
                    </span>
                    {onDelete && (
                        <button
                            style={styles.deleteBtn}
                            onClick={handleDeleteClick}
                            title="Delete memory"
                        >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <polyline points="3 6 5 6 21 6" />
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                            </svg>
                        </button>
                    )}
                </div>
            </div>

            {/* Content */}
            <div style={styles.content}>
                {memory.content}
            </div>

            {/* Metadata */}
            <div style={styles.metadata}>
                {renderMetadata(memory)}
            </div>

            {/* Footer */}
            <div style={styles.footer}>
                {/* Importance Slider */}
                {onUpdateImportance && (
                    <div style={styles.importanceSection}>
                        <label style={styles.importanceLabel}>
                            Importance: {Math.round(memory.importance * 100)}%
                        </label>
                        <input
                            type="range"
                            min="0"
                            max="100"
                            value={Math.round(memory.importance * 100)}
                            onChange={(e) => onUpdateImportance(Number(e.target.value) / 100)}
                            onClick={(e) => e.stopPropagation()}
                            style={styles.importanceSlider}
                        />
                    </div>
                )}

                {/* Stats */}
                <div style={styles.stats}>
                    <span style={styles.stat}>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                            <circle cx="12" cy="12" r="3" />
                        </svg>
                        {memory.accessCount} views
                    </span>
                    {memory.expiresAt && (
                        <span style={styles.stat}>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <circle cx="12" cy="12" r="10" />
                                <polyline points="12 6 12 12 16 14" />
                            </svg>
                            Expires {formatRelativeTime(memory.expiresAt)}
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
};

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
    card: {
        backgroundColor: '#1f2937',
        border: '1px solid #374151',
        borderRadius: 8,
        padding: 16,
        cursor: 'pointer',
        transition: 'all 0.2s ease',
    },
    compactCard: {
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        backgroundColor: '#1f2937',
        border: '1px solid #374151',
        borderRadius: 6,
        padding: '8px 12px',
        cursor: 'pointer',
        transition: 'all 0.2s ease',
    },
    header: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 12,
    },
    headerLeft: {
        display: 'flex',
        alignItems: 'center',
        gap: 8,
    },
    headerRight: {
        display: 'flex',
        alignItems: 'center',
        gap: 8,
    },
    typeIcon: {
        fontSize: 18,
    },
    typeLabel: {
        fontSize: 12,
        fontWeight: 600,
        textTransform: 'uppercase',
    },
    time: {
        fontSize: 11,
        color: '#9ca3af',
    },
    deleteBtn: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 4,
        backgroundColor: 'transparent',
        border: 'none',
        borderRadius: 4,
        color: '#9ca3af',
        cursor: 'pointer',
        opacity: 0.7,
        transition: 'all 0.2s ease',
    },
    compactDeleteBtn: {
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
        marginLeft: 'auto',
    },
    content: {
        fontSize: 14,
        color: '#f3f4f6',
        lineHeight: 1.5,
        marginBottom: 12,
        whiteSpace: 'pre-wrap',
    },
    compactContent: {
        flex: 1,
        fontSize: 13,
        color: '#d1d5db',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
    },
    compactTime: {
        fontSize: 10,
        color: '#6b7280',
        whiteSpace: 'nowrap',
    },
    metadata: {
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 8,
        marginBottom: 12,
    },
    metaBadge: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        padding: '2px 8px',
        borderRadius: 4,
        fontSize: 11,
        fontWeight: 500,
    },
    metaText: {
        fontSize: 11,
        color: '#9ca3af',
    },
    footer: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: 12,
        borderTop: '1px solid #374151',
    },
    importanceSection: {
        display: 'flex',
        alignItems: 'center',
        gap: 8,
    },
    importanceLabel: {
        fontSize: 11,
        color: '#9ca3af',
    },
    importanceSlider: {
        width: 80,
        height: 4,
        appearance: 'none',
        backgroundColor: '#374151',
        borderRadius: 2,
        outline: 'none',
        cursor: 'pointer',
    },
    stats: {
        display: 'flex',
        alignItems: 'center',
        gap: 12,
    },
    stat: {
        display: 'flex',
        alignItems: 'center',
        gap: 4,
        fontSize: 11,
        color: '#6b7280',
    },
};

export default AIMemoryCard;
