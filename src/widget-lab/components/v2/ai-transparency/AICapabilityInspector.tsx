/**
 * StickerNest Widget Lab - AI Capability Inspector
 *
 * Inspector panel component for viewing AI widget capabilities
 * in the widget inspector/properties panel.
 */

import React, { useState } from 'react';
import {
    AICapabilityList,
    AIRiskSummary,
    AICapabilityType,
    CAPABILITY_INFO,
    getRiskColor,
    getCategoryColor,
} from './AICapabilityBadge';
import type { PermissionScope } from '../../../../runtime/PermissionManager';

/**
 * AI widget inspection data
 */
export interface AIWidgetInspection {
    /** Widget ID */
    widgetId: string;
    /** Widget name */
    name: string;
    /** Whether this is an AI widget */
    isAIWidget: boolean;
    /** AI model used */
    aiModel?: string;
    /** AI provider */
    aiProvider?: string;
    /** All capabilities */
    capabilities: Array<AICapabilityType | PermissionScope>;
    /** Active permissions granted */
    activePermissions: number;
    /** Data access events count */
    dataAccessCount: number;
    /** Last activity timestamp */
    lastActivity?: number;
    /** Memory usage (if tracking) */
    memoryUsage?: number;
    /** Whether widget has persistent memory */
    hasPersistentMemory: boolean;
}

interface AICapabilityInspectorProps {
    /** Inspection data */
    inspection: AIWidgetInspection;
    /** Show full details */
    detailed?: boolean;
    /** Callback to view data access report */
    onViewDataAccess?: () => void;
    /** Callback to manage permissions */
    onManagePermissions?: () => void;
    /** Callback to view disclosure */
    onViewDisclosure?: () => void;
    /** Callback to clear memory */
    onClearMemory?: () => void;
}

/**
 * Format bytes to human readable
 */
function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Format relative time
 */
function formatRelativeTime(timestamp: number): string {
    const now = Date.now();
    const diff = now - timestamp;
    const mins = Math.floor(diff / 60000);
    const hours = Math.floor(mins / 60);
    const days = Math.floor(hours / 24);

    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    if (hours < 24) return `${hours}h ago`;
    return `${days}d ago`;
}

export const AICapabilityInspector: React.FC<AICapabilityInspectorProps> = ({
    inspection,
    detailed = false,
    onViewDataAccess,
    onManagePermissions,
    onViewDisclosure,
    onClearMemory,
}) => {
    const [showCapabilities, setShowCapabilities] = useState(false);

    // Group capabilities by category
    const capabilitiesByCategory: Record<string, Array<AICapabilityType | PermissionScope>> = {};
    inspection.capabilities.forEach(cap => {
        const info = CAPABILITY_INFO[cap];
        if (info) {
            const category = info.category;
            if (!capabilitiesByCategory[category]) capabilitiesByCategory[category] = [];
            capabilitiesByCategory[category].push(cap);
        }
    });

    // Check for high-risk capabilities
    const hasHighRisk = inspection.capabilities.some(cap => {
        const info = CAPABILITY_INFO[cap];
        return info?.riskLevel === 'high';
    });

    if (!inspection.isAIWidget) {
        return (
            <div style={styles.container}>
                <div style={styles.notAIWidget}>
                    <span style={styles.notAIIcon}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <circle cx="12" cy="12" r="10" />
                            <line x1="12" y1="8" x2="12" y2="12" />
                            <line x1="12" y1="16" x2="12.01" y2="16" />
                        </svg>
                    </span>
                    <span>This widget does not use AI capabilities</span>
                </div>
            </div>
        );
    }

    return (
        <div style={styles.container}>
            {/* Header */}
            <div style={styles.header}>
                <div style={styles.aiIcon}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M12 2a2 2 0 0 1 2 2c0 .74-.4 1.39-1 1.73V7h1a7 7 0 0 1 7 7h1a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-1v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1H2a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h1a7 7 0 0 1 7-7h1V5.73c-.6-.34-1-.99-1-1.73a2 2 0 0 1 2-2z" />
                    </svg>
                </div>
                <div style={styles.headerInfo}>
                    <div style={styles.headerTitle}>AI Widget</div>
                    {inspection.aiProvider && (
                        <div style={styles.headerSubtitle}>
                            {inspection.aiProvider}
                            {inspection.aiModel && ` • ${inspection.aiModel}`}
                        </div>
                    )}
                </div>
                {hasHighRisk && (
                    <div style={styles.warningIcon} title="High-risk capabilities">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2">
                            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                            <line x1="12" y1="9" x2="12" y2="13" />
                            <line x1="12" y1="17" x2="12.01" y2="17" />
                        </svg>
                    </div>
                )}
            </div>

            {/* Quick Stats */}
            <div style={styles.statsRow}>
                <div style={styles.stat}>
                    <div style={styles.statValue}>{inspection.capabilities.length}</div>
                    <div style={styles.statLabel}>Capabilities</div>
                </div>
                <div style={styles.stat}>
                    <div style={styles.statValue}>{inspection.activePermissions}</div>
                    <div style={styles.statLabel}>Permissions</div>
                </div>
                <div style={styles.stat}>
                    <div style={styles.statValue}>{inspection.dataAccessCount}</div>
                    <div style={styles.statLabel}>Accesses</div>
                </div>
            </div>

            {/* Risk Summary */}
            <div style={styles.section}>
                <AIRiskSummary capabilities={inspection.capabilities} />
            </div>

            {/* Capabilities Toggle */}
            <div style={styles.section}>
                <button
                    style={styles.toggleButton}
                    onClick={() => setShowCapabilities(!showCapabilities)}
                >
                    <span>
                        {showCapabilities ? 'Hide Capabilities' : 'View All Capabilities'}
                    </span>
                    <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        style={{
                            transform: showCapabilities ? 'rotate(180deg)' : 'rotate(0deg)',
                            transition: 'transform 0.2s ease',
                        }}
                    >
                        <polyline points="6 9 12 15 18 9" />
                    </svg>
                </button>

                {showCapabilities && (
                    <div style={styles.capabilitiesExpanded}>
                        <AICapabilityList
                            capabilities={inspection.capabilities}
                            groupByCategory
                            size="sm"
                        />
                    </div>
                )}
            </div>

            {/* Activity */}
            {(inspection.lastActivity || inspection.memoryUsage) && (
                <div style={styles.section}>
                    <div style={styles.sectionTitle}>Activity</div>
                    {inspection.lastActivity && (
                        <div style={styles.activityRow}>
                            <span style={styles.activityLabel}>Last active:</span>
                            <span>{formatRelativeTime(inspection.lastActivity)}</span>
                        </div>
                    )}
                    {inspection.memoryUsage !== undefined && (
                        <div style={styles.activityRow}>
                            <span style={styles.activityLabel}>Memory:</span>
                            <span>{formatBytes(inspection.memoryUsage)}</span>
                        </div>
                    )}
                    {inspection.hasPersistentMemory && (
                        <div style={styles.memoryWarning}>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                            </svg>
                            <span>Has persistent memory across sessions</span>
                        </div>
                    )}
                </div>
            )}

            {/* Actions */}
            <div style={styles.actions}>
                {onViewDataAccess && (
                    <button style={styles.actionButton} onClick={onViewDataAccess}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                            <polyline points="14 2 14 8 20 8" />
                            <line x1="16" y1="13" x2="8" y2="13" />
                            <line x1="16" y1="17" x2="8" y2="17" />
                        </svg>
                        Data Report
                    </button>
                )}
                {onManagePermissions && (
                    <button style={styles.actionButton} onClick={onManagePermissions}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                        </svg>
                        Permissions
                    </button>
                )}
                {onViewDisclosure && (
                    <button style={styles.actionButton} onClick={onViewDisclosure}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <circle cx="12" cy="12" r="10" />
                            <line x1="12" y1="16" x2="12" y2="12" />
                            <line x1="12" y1="8" x2="12.01" y2="8" />
                        </svg>
                        Disclosure
                    </button>
                )}
                {inspection.hasPersistentMemory && onClearMemory && (
                    <button
                        style={{ ...styles.actionButton, color: '#ef4444', borderColor: '#ef4444' }}
                        onClick={onClearMemory}
                    >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        </svg>
                        Clear Memory
                    </button>
                )}
            </div>
        </div>
    );
};

// =============================================================================
// Styles
// =============================================================================

const styles: Record<string, React.CSSProperties> = {
    container: {
        backgroundColor: '#1f2937',
        borderRadius: 8,
        color: '#f9fafb',
        overflow: 'hidden',
    },
    notAIWidget: {
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: 16,
        color: '#9ca3af',
        fontSize: 12,
    },
    notAIIcon: {
        color: '#6b7280',
    },
    header: {
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: 16,
        borderBottom: '1px solid #374151',
    },
    aiIcon: {
        width: 36,
        height: 36,
        borderRadius: 8,
        background: 'linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'white',
    },
    headerInfo: {
        flex: 1,
    },
    headerTitle: {
        fontSize: 14,
        fontWeight: 600,
    },
    headerSubtitle: {
        fontSize: 11,
        color: '#9ca3af',
        marginTop: 2,
    },
    warningIcon: {
        padding: 4,
    },
    statsRow: {
        display: 'flex',
        padding: '12px 16px',
        borderBottom: '1px solid #374151',
    },
    stat: {
        flex: 1,
        textAlign: 'center',
    },
    statValue: {
        fontSize: 18,
        fontWeight: 700,
        color: '#60a5fa',
    },
    statLabel: {
        fontSize: 10,
        color: '#9ca3af',
        marginTop: 2,
    },
    section: {
        padding: 12,
        borderBottom: '1px solid #374151',
    },
    sectionTitle: {
        fontSize: 11,
        fontWeight: 600,
        color: '#9ca3af',
        marginBottom: 8,
        textTransform: 'uppercase',
    },
    toggleButton: {
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '8px 12px',
        backgroundColor: '#111827',
        border: 'none',
        borderRadius: 6,
        color: '#d1d5db',
        fontSize: 12,
        cursor: 'pointer',
    },
    capabilitiesExpanded: {
        marginTop: 12,
        padding: 12,
        backgroundColor: '#111827',
        borderRadius: 6,
    },
    activityRow: {
        display: 'flex',
        justifyContent: 'space-between',
        fontSize: 12,
        padding: '4px 0',
        color: '#d1d5db',
    },
    activityLabel: {
        color: '#9ca3af',
    },
    memoryWarning: {
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        marginTop: 8,
        padding: '8px 12px',
        backgroundColor: 'rgba(96, 165, 250, 0.1)',
        borderRadius: 6,
        fontSize: 11,
        color: '#60a5fa',
    },
    actions: {
        display: 'flex',
        flexWrap: 'wrap',
        gap: 8,
        padding: 12,
    },
    actionButton: {
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        padding: '8px 12px',
        backgroundColor: 'transparent',
        border: '1px solid #374151',
        borderRadius: 6,
        color: '#d1d5db',
        fontSize: 11,
        cursor: 'pointer',
    },
};

export default AICapabilityInspector;
