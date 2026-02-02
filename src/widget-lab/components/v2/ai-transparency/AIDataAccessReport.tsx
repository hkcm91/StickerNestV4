/**
 * StickerNest Widget Lab - AI Data Access Report
 *
 * Shows a detailed report of what data an AI widget has accessed,
 * when it was accessed, and what it was used for. Gives users
 * full visibility into AI behavior.
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { AICapabilityBadge, AICapabilityType, getRiskColor } from './AICapabilityBadge';
import {
    PermissionManager,
    PermissionGrant,
    PermissionScope,
} from '../../../../runtime/PermissionManager';

/**
 * Data access event record
 */
export interface DataAccessEvent {
    /** Event ID */
    id: string;
    /** Widget that accessed the data */
    widgetId: string;
    /** Widget name */
    widgetName: string;
    /** Type of data accessed */
    dataType: string;
    /** What capability was used */
    capability: AICapabilityType | PermissionScope;
    /** What the data was used for */
    purpose?: string;
    /** Whether data was sent externally */
    sentExternally: boolean;
    /** Timestamp */
    timestamp: number;
    /** Size of data accessed (if known) */
    dataSize?: number;
    /** Was access successful */
    success: boolean;
}

/**
 * Aggregated access statistics
 */
interface AccessStatistics {
    totalEvents: number;
    uniqueDataTypes: number;
    externalTransfers: number;
    lastAccess: number | null;
    byDataType: Record<string, number>;
    byCapability: Record<string, number>;
    timeline: Array<{ date: string; count: number }>;
}

interface AIDataAccessReportProps {
    /** Widget ID to show report for */
    widgetId: string;
    /** Widget name */
    widgetName: string;
    /** Access events (normally would come from a service) */
    events?: DataAccessEvent[];
    /** Grants associated with this widget */
    grants?: PermissionGrant[];
    /** Time range filter */
    timeRange?: '24h' | '7d' | '30d' | 'all';
    /** Show delete option */
    showDeleteOption?: boolean;
    /** Delete callback */
    onDeleteData?: () => void;
    /** Revoke access callback */
    onRevokeAccess?: () => void;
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
 * Format timestamp
 */
function formatTimestamp(timestamp: number): string {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;

    return date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

/**
 * Format date for timeline
 */
function formatTimelineDate(date: Date): string {
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export const AIDataAccessReport: React.FC<AIDataAccessReportProps> = ({
    widgetId,
    widgetName,
    events = [],
    grants = [],
    timeRange = '7d',
    showDeleteOption = false,
    onDeleteData,
    onRevokeAccess,
}) => {
    const [selectedTimeRange, setSelectedTimeRange] = useState(timeRange);
    const [expandedEvents, setExpandedEvents] = useState<Set<string>>(new Set());
    const [showAllEvents, setShowAllEvents] = useState(false);

    // Filter events by time range
    const filteredEvents = useMemo(() => {
        const now = Date.now();
        const ranges: Record<string, number> = {
            '24h': 24 * 60 * 60 * 1000,
            '7d': 7 * 24 * 60 * 60 * 1000,
            '30d': 30 * 24 * 60 * 60 * 1000,
            'all': Infinity,
        };
        const cutoff = now - ranges[selectedTimeRange];
        return events.filter(e => e.timestamp >= cutoff);
    }, [events, selectedTimeRange]);

    // Calculate statistics
    const stats: AccessStatistics = useMemo(() => {
        const byDataType: Record<string, number> = {};
        const byCapability: Record<string, number> = {};
        let externalTransfers = 0;
        let lastAccess: number | null = null;

        filteredEvents.forEach(event => {
            byDataType[event.dataType] = (byDataType[event.dataType] || 0) + 1;
            byCapability[event.capability] = (byCapability[event.capability] || 0) + 1;
            if (event.sentExternally) externalTransfers++;
            if (!lastAccess || event.timestamp > lastAccess) lastAccess = event.timestamp;
        });

        // Generate timeline (last 7 days)
        const timeline: Array<{ date: string; count: number }> = [];
        for (let i = 6; i >= 0; i--) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            date.setHours(0, 0, 0, 0);
            const nextDate = new Date(date);
            nextDate.setDate(nextDate.getDate() + 1);

            const count = filteredEvents.filter(
                e => e.timestamp >= date.getTime() && e.timestamp < nextDate.getTime()
            ).length;

            timeline.push({ date: formatTimelineDate(date), count });
        }

        return {
            totalEvents: filteredEvents.length,
            uniqueDataTypes: Object.keys(byDataType).length,
            externalTransfers,
            lastAccess,
            byDataType,
            byCapability,
            timeline,
        };
    }, [filteredEvents]);

    const toggleEventExpanded = (eventId: string) => {
        setExpandedEvents(prev => {
            const next = new Set(prev);
            if (next.has(eventId)) {
                next.delete(eventId);
            } else {
                next.add(eventId);
            }
            return next;
        });
    };

    const visibleEvents = showAllEvents ? filteredEvents : filteredEvents.slice(0, 10);
    const maxTimelineCount = Math.max(...stats.timeline.map(t => t.count), 1);

    return (
        <div style={styles.container}>
            {/* Header */}
            <div style={styles.header}>
                <div style={styles.headerLeft}>
                    <div style={styles.widgetIcon}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M12 2a2 2 0 0 1 2 2c0 .74-.4 1.39-1 1.73V7h1a7 7 0 0 1 7 7h1a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-1v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1H2a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h1a7 7 0 0 1 7-7h1V5.73c-.6-.34-1-.99-1-1.73a2 2 0 0 1 2-2z" />
                        </svg>
                    </div>
                    <div>
                        <h3 style={styles.title}>Data Access Report</h3>
                        <div style={styles.subtitle}>{widgetName}</div>
                    </div>
                </div>
                <div style={styles.timeRangeSelector}>
                    {(['24h', '7d', '30d', 'all'] as const).map(range => (
                        <button
                            key={range}
                            style={{
                                ...styles.timeRangeButton,
                                ...(selectedTimeRange === range ? styles.timeRangeButtonActive : {}),
                            }}
                            onClick={() => setSelectedTimeRange(range)}
                        >
                            {range === 'all' ? 'All' : range}
                        </button>
                    ))}
                </div>
            </div>

            {/* Statistics */}
            <div style={styles.statsGrid}>
                <div style={styles.statCard}>
                    <div style={styles.statValue}>{stats.totalEvents}</div>
                    <div style={styles.statLabel}>Total Accesses</div>
                </div>
                <div style={styles.statCard}>
                    <div style={styles.statValue}>{stats.uniqueDataTypes}</div>
                    <div style={styles.statLabel}>Data Types</div>
                </div>
                <div style={styles.statCard}>
                    <div style={{
                        ...styles.statValue,
                        color: stats.externalTransfers > 0 ? '#f59e0b' : '#22c55e',
                    }}>
                        {stats.externalTransfers}
                    </div>
                    <div style={styles.statLabel}>External Transfers</div>
                </div>
                <div style={styles.statCard}>
                    <div style={styles.statValue}>
                        {stats.lastAccess ? formatTimestamp(stats.lastAccess) : 'Never'}
                    </div>
                    <div style={styles.statLabel}>Last Access</div>
                </div>
            </div>

            {/* Timeline */}
            <div style={styles.section}>
                <h4 style={styles.sectionTitle}>Activity Timeline (7 days)</h4>
                <div style={styles.timeline}>
                    {stats.timeline.map((day, i) => (
                        <div key={i} style={styles.timelineDay}>
                            <div style={styles.timelineBarContainer}>
                                <div
                                    style={{
                                        ...styles.timelineBar,
                                        height: `${(day.count / maxTimelineCount) * 100}%`,
                                        backgroundColor: day.count > 0 ? '#60a5fa' : '#374151',
                                    }}
                                />
                            </div>
                            <div style={styles.timelineLabel}>{day.date}</div>
                            <div style={styles.timelineCount}>{day.count}</div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Data Types Breakdown */}
            {Object.keys(stats.byDataType).length > 0 && (
                <div style={styles.section}>
                    <h4 style={styles.sectionTitle}>Data Types Accessed</h4>
                    <div style={styles.breakdownList}>
                        {Object.entries(stats.byDataType)
                            .sort((a, b) => b[1] - a[1])
                            .map(([dataType, count]) => (
                                <div key={dataType} style={styles.breakdownItem}>
                                    <span style={styles.breakdownLabel}>{dataType}</span>
                                    <div style={styles.breakdownBarOuter}>
                                        <div
                                            style={{
                                                ...styles.breakdownBar,
                                                width: `${(count / stats.totalEvents) * 100}%`,
                                            }}
                                        />
                                    </div>
                                    <span style={styles.breakdownCount}>{count}</span>
                                </div>
                            ))}
                    </div>
                </div>
            )}

            {/* Capabilities Used */}
            {Object.keys(stats.byCapability).length > 0 && (
                <div style={styles.section}>
                    <h4 style={styles.sectionTitle}>Capabilities Used</h4>
                    <div style={styles.capabilityList}>
                        {Object.entries(stats.byCapability)
                            .sort((a, b) => b[1] - a[1])
                            .map(([capability, count]) => (
                                <div key={capability} style={styles.capabilityItem}>
                                    <AICapabilityBadge
                                        capability={capability as AICapabilityType}
                                        size="sm"
                                    />
                                    <span style={styles.capabilityCount}>x{count}</span>
                                </div>
                            ))}
                    </div>
                </div>
            )}

            {/* Event Log */}
            <div style={styles.section}>
                <h4 style={styles.sectionTitle}>
                    Recent Activity
                    <span style={styles.eventCount}>{filteredEvents.length} events</span>
                </h4>
                {filteredEvents.length === 0 ? (
                    <div style={styles.emptyState}>
                        <p>No data access events recorded</p>
                    </div>
                ) : (
                    <>
                        <div style={styles.eventList}>
                            {visibleEvents.map(event => (
                                <div
                                    key={event.id}
                                    style={styles.eventItem}
                                    onClick={() => toggleEventExpanded(event.id)}
                                >
                                    <div style={styles.eventHeader}>
                                        <div style={{
                                            ...styles.eventDot,
                                            backgroundColor: event.success ? '#22c55e' : '#ef4444',
                                        }} />
                                        <span style={styles.eventDataType}>{event.dataType}</span>
                                        {event.sentExternally && (
                                            <span style={styles.externalTag}>
                                                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                                                    <polyline points="15 3 21 3 21 9" />
                                                    <line x1="10" y1="14" x2="21" y2="3" />
                                                </svg>
                                                External
                                            </span>
                                        )}
                                        <span style={styles.eventTime}>
                                            {formatTimestamp(event.timestamp)}
                                        </span>
                                    </div>

                                    {expandedEvents.has(event.id) && (
                                        <div style={styles.eventDetails}>
                                            <div style={styles.eventDetail}>
                                                <span style={styles.eventDetailLabel}>Capability:</span>
                                                <AICapabilityBadge
                                                    capability={event.capability}
                                                    size="sm"
                                                />
                                            </div>
                                            {event.purpose && (
                                                <div style={styles.eventDetail}>
                                                    <span style={styles.eventDetailLabel}>Purpose:</span>
                                                    <span>{event.purpose}</span>
                                                </div>
                                            )}
                                            {event.dataSize && (
                                                <div style={styles.eventDetail}>
                                                    <span style={styles.eventDetailLabel}>Data Size:</span>
                                                    <span>{formatBytes(event.dataSize)}</span>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>

                        {filteredEvents.length > 10 && (
                            <button
                                style={styles.showMoreButton}
                                onClick={() => setShowAllEvents(!showAllEvents)}
                            >
                                {showAllEvents
                                    ? 'Show Less'
                                    : `Show ${filteredEvents.length - 10} More Events`}
                            </button>
                        )}
                    </>
                )}
            </div>

            {/* Actions */}
            <div style={styles.actions}>
                {onRevokeAccess && (
                    <button style={styles.revokeButton} onClick={onRevokeAccess}>
                        Revoke Access
                    </button>
                )}
                {showDeleteOption && onDeleteData && (
                    <button style={styles.deleteButton} onClick={onDeleteData}>
                        Delete My Data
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
    header: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 16,
        borderBottom: '1px solid #374151',
    },
    headerLeft: {
        display: 'flex',
        alignItems: 'center',
        gap: 12,
    },
    widgetIcon: {
        width: 40,
        height: 40,
        borderRadius: 8,
        backgroundColor: '#374151',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#a78bfa',
    },
    title: {
        margin: 0,
        fontSize: 16,
        fontWeight: 600,
    },
    subtitle: {
        fontSize: 12,
        color: '#9ca3af',
        marginTop: 2,
    },
    timeRangeSelector: {
        display: 'flex',
        gap: 4,
        backgroundColor: '#111827',
        padding: 4,
        borderRadius: 6,
    },
    timeRangeButton: {
        padding: '6px 12px',
        border: 'none',
        borderRadius: 4,
        backgroundColor: 'transparent',
        color: '#9ca3af',
        fontSize: 12,
        cursor: 'pointer',
    },
    timeRangeButtonActive: {
        backgroundColor: '#374151',
        color: '#f9fafb',
    },
    statsGrid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: 12,
        padding: 16,
    },
    statCard: {
        backgroundColor: '#111827',
        padding: 12,
        borderRadius: 8,
        textAlign: 'center',
    },
    statValue: {
        fontSize: 20,
        fontWeight: 700,
        color: '#60a5fa',
    },
    statLabel: {
        fontSize: 11,
        color: '#9ca3af',
        marginTop: 4,
    },
    section: {
        padding: 16,
        borderTop: '1px solid #374151',
    },
    sectionTitle: {
        margin: '0 0 12px 0',
        fontSize: 13,
        fontWeight: 600,
        color: '#d1d5db',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    eventCount: {
        fontSize: 11,
        fontWeight: 400,
        color: '#9ca3af',
    },
    timeline: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
        height: 100,
        gap: 8,
    },
    timelineDay: {
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 4,
    },
    timelineBarContainer: {
        flex: 1,
        width: '100%',
        display: 'flex',
        alignItems: 'flex-end',
    },
    timelineBar: {
        width: '100%',
        minHeight: 4,
        borderRadius: 2,
        transition: 'height 0.3s ease',
    },
    timelineLabel: {
        fontSize: 9,
        color: '#9ca3af',
    },
    timelineCount: {
        fontSize: 10,
        fontWeight: 600,
        color: '#d1d5db',
    },
    breakdownList: {
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
    },
    breakdownItem: {
        display: 'flex',
        alignItems: 'center',
        gap: 8,
    },
    breakdownLabel: {
        width: 100,
        fontSize: 12,
        color: '#d1d5db',
    },
    breakdownBarOuter: {
        flex: 1,
        height: 8,
        backgroundColor: '#374151',
        borderRadius: 4,
        overflow: 'hidden',
    },
    breakdownBar: {
        height: '100%',
        backgroundColor: '#60a5fa',
        borderRadius: 4,
    },
    breakdownCount: {
        width: 40,
        textAlign: 'right',
        fontSize: 12,
        color: '#9ca3af',
    },
    capabilityList: {
        display: 'flex',
        flexWrap: 'wrap',
        gap: 8,
    },
    capabilityItem: {
        display: 'flex',
        alignItems: 'center',
        gap: 4,
    },
    capabilityCount: {
        fontSize: 11,
        color: '#9ca3af',
    },
    eventList: {
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
    },
    eventItem: {
        padding: 12,
        backgroundColor: '#111827',
        borderRadius: 6,
        cursor: 'pointer',
    },
    eventHeader: {
        display: 'flex',
        alignItems: 'center',
        gap: 8,
    },
    eventDot: {
        width: 8,
        height: 8,
        borderRadius: '50%',
    },
    eventDataType: {
        fontSize: 12,
        fontWeight: 500,
        flex: 1,
    },
    externalTag: {
        display: 'flex',
        alignItems: 'center',
        gap: 4,
        padding: '2px 6px',
        backgroundColor: 'rgba(245, 158, 11, 0.2)',
        borderRadius: 3,
        fontSize: 10,
        color: '#fbbf24',
    },
    eventTime: {
        fontSize: 11,
        color: '#9ca3af',
    },
    eventDetails: {
        marginTop: 12,
        paddingTop: 12,
        borderTop: '1px solid #374151',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
    },
    eventDetail: {
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        fontSize: 12,
    },
    eventDetailLabel: {
        color: '#9ca3af',
        minWidth: 80,
    },
    showMoreButton: {
        width: '100%',
        padding: '10px',
        marginTop: 12,
        backgroundColor: '#374151',
        border: 'none',
        borderRadius: 6,
        color: '#d1d5db',
        fontSize: 12,
        cursor: 'pointer',
    },
    emptyState: {
        textAlign: 'center',
        padding: 24,
        color: '#9ca3af',
        fontSize: 13,
    },
    actions: {
        display: 'flex',
        gap: 8,
        padding: 16,
        borderTop: '1px solid #374151',
    },
    revokeButton: {
        padding: '10px 16px',
        backgroundColor: 'transparent',
        border: '1px solid #f59e0b',
        borderRadius: 6,
        color: '#f59e0b',
        fontSize: 12,
        fontWeight: 500,
        cursor: 'pointer',
    },
    deleteButton: {
        padding: '10px 16px',
        backgroundColor: 'transparent',
        border: '1px solid #ef4444',
        borderRadius: 6,
        color: '#ef4444',
        fontSize: 12,
        fontWeight: 500,
        cursor: 'pointer',
    },
};

export default AIDataAccessReport;
