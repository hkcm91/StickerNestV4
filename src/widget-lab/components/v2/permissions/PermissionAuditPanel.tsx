/**
 * StickerNest Widget Lab - Permission Audit Panel
 *
 * Shows history of permission grants, usage statistics, and allows
 * users to review and revoke permissions they've given to AI widgets.
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
    PermissionManager,
    PermissionGrant,
    PermissionRequest,
    PermissionScope
} from '../../../../runtime/PermissionManager';

interface PermissionAuditPanelProps {
    /** Optional CSS class */
    className?: string;
}

type AuditTab = 'active' | 'given' | 'received' | 'history';

/**
 * Format date for display
 */
function formatDate(timestamp: number): string {
    return new Date(timestamp).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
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
    if (days < 7) return `${days}d ago`;
    return formatDate(timestamp);
}

/**
 * Get icon for permission scope
 */
function getScopeIcon(scope: PermissionScope): string {
    switch (scope) {
        case 'event': return '📡';
        case 'data': return '📊';
        case 'widget-control': return '🎛️';
        case 'canvas-access': return '🖼️';
        case 'pipeline': return '⚡';
        case 'all': return '🔓';
        default: return '🔒';
    }
}

/**
 * Get scope display name
 */
function getScopeName(scope: PermissionScope): string {
    switch (scope) {
        case 'event': return 'Events';
        case 'data': return 'Data';
        case 'widget-control': return 'Widget Control';
        case 'canvas-access': return 'Canvas Access';
        case 'pipeline': return 'Pipeline';
        case 'all': return 'Full Access';
        default: return scope;
    }
}

/**
 * Permission grant card component
 */
const GrantCard: React.FC<{
    grant: PermissionGrant;
    type: 'given' | 'received';
    onRevoke?: (id: string) => void;
}> = ({ grant, type, onRevoke }) => {
    const isExpired = grant.expiresAt && grant.expiresAt < Date.now();
    const isMaxedOut = grant.maxUses && grant.usageCount >= grant.maxUses;
    const isInactive = !grant.isActive || isExpired || isMaxedOut;

    return (
        <div style={{
            ...styles.grantCard,
            opacity: isInactive ? 0.6 : 1,
            borderLeftColor: isInactive ? '#6b7280' : '#22c55e'
        }}>
            <div style={styles.grantHeader}>
                <span style={styles.scopeIcon}>{getScopeIcon(grant.scope)}</span>
                <div style={styles.grantInfo}>
                    <div style={styles.grantTitle}>
                        {type === 'given' ? (
                            <>To: <strong>{grant.granteeName || grant.granteeId}</strong></>
                        ) : (
                            <>From: <strong>{grant.granterName || grant.granterId}</strong></>
                        )}
                    </div>
                    <div style={styles.grantScope}>{getScopeName(grant.scope)}</div>
                </div>
                <div style={styles.grantStatus}>
                    {isInactive ? (
                        <span style={styles.statusInactive}>
                            {isExpired ? 'Expired' : isMaxedOut ? 'Max uses' : 'Revoked'}
                        </span>
                    ) : (
                        <span style={styles.statusActive}>Active</span>
                    )}
                </div>
            </div>

            <div style={styles.grantDetails}>
                <div style={styles.detailRow}>
                    <span style={styles.detailLabel}>Created:</span>
                    <span>{formatDate(grant.createdAt)}</span>
                </div>

                {grant.expiresAt && (
                    <div style={styles.detailRow}>
                        <span style={styles.detailLabel}>Expires:</span>
                        <span style={{ color: isExpired ? '#ef4444' : '#d1d5db' }}>
                            {formatDate(grant.expiresAt)}
                        </span>
                    </div>
                )}

                <div style={styles.detailRow}>
                    <span style={styles.detailLabel}>Usage:</span>
                    <span>
                        {grant.usageCount} time{grant.usageCount !== 1 ? 's' : ''}
                        {grant.maxUses && ` / ${grant.maxUses} max`}
                    </span>
                </div>

                {grant.lastUsedAt && (
                    <div style={styles.detailRow}>
                        <span style={styles.detailLabel}>Last used:</span>
                        <span>{formatRelativeTime(grant.lastUsedAt)}</span>
                    </div>
                )}

                {grant.eventTypes && grant.eventTypes.length > 0 && (
                    <div style={styles.detailRow}>
                        <span style={styles.detailLabel}>Events:</span>
                        <span style={styles.eventList}>
                            {grant.eventTypes.join(', ')}
                        </span>
                    </div>
                )}

                {grant.bidirectional && (
                    <div style={styles.detailRow}>
                        <span style={styles.bidirectionalBadge}>↔️ Bidirectional</span>
                    </div>
                )}
            </div>

            {type === 'given' && grant.isActive && onRevoke && (
                <div style={styles.grantActions}>
                    <button
                        style={styles.revokeButton}
                        onClick={() => onRevoke(grant.id)}
                    >
                        Revoke Permission
                    </button>
                </div>
            )}
        </div>
    );
};

/**
 * Usage statistics component
 */
const UsageStats: React.FC<{ grants: PermissionGrant[] }> = ({ grants }) => {
    const activeGrants = grants.filter(g => g.isActive);
    const totalUsage = grants.reduce((sum, g) => sum + g.usageCount, 0);

    const scopeCounts: Record<string, number> = {};
    grants.forEach(g => {
        scopeCounts[g.scope] = (scopeCounts[g.scope] || 0) + 1;
    });

    const recentActivity = grants
        .filter(g => g.lastUsedAt)
        .sort((a, b) => (b.lastUsedAt || 0) - (a.lastUsedAt || 0))
        .slice(0, 5);

    return (
        <div style={styles.statsContainer}>
            <div style={styles.statsGrid}>
                <div style={styles.statCard}>
                    <div style={styles.statValue}>{activeGrants.length}</div>
                    <div style={styles.statLabel}>Active Grants</div>
                </div>
                <div style={styles.statCard}>
                    <div style={styles.statValue}>{grants.length - activeGrants.length}</div>
                    <div style={styles.statLabel}>Expired/Revoked</div>
                </div>
                <div style={styles.statCard}>
                    <div style={styles.statValue}>{totalUsage}</div>
                    <div style={styles.statLabel}>Total Uses</div>
                </div>
            </div>

            {Object.keys(scopeCounts).length > 0 && (
                <div style={styles.scopeBreakdown}>
                    <h4 style={styles.sectionTitle}>Permission Types</h4>
                    <div style={styles.scopeGrid}>
                        {Object.entries(scopeCounts).map(([scope, count]) => (
                            <div key={scope} style={styles.scopeItem}>
                                <span>{getScopeIcon(scope as PermissionScope)}</span>
                                <span>{getScopeName(scope as PermissionScope)}</span>
                                <span style={styles.scopeCount}>{count}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {recentActivity.length > 0 && (
                <div style={styles.recentActivity}>
                    <h4 style={styles.sectionTitle}>Recent Activity</h4>
                    {recentActivity.map(grant => (
                        <div key={grant.id} style={styles.activityItem}>
                            <span>{getScopeIcon(grant.scope)}</span>
                            <span style={styles.activityText}>
                                {grant.granteeName || grant.granteeId}
                            </span>
                            <span style={styles.activityTime}>
                                {formatRelativeTime(grant.lastUsedAt!)}
                            </span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

export const PermissionAuditPanel: React.FC<PermissionAuditPanelProps> = ({ className }) => {
    const [activeTab, setActiveTab] = useState<AuditTab>('active');
    const [grantsGiven, setGrantsGiven] = useState<PermissionGrant[]>([]);
    const [grantsReceived, setGrantsReceived] = useState<PermissionGrant[]>([]);
    const [pendingRequests, setPendingRequests] = useState<PermissionRequest[]>([]);
    const [searchQuery, setSearchQuery] = useState('');

    // Load data
    const loadData = useCallback(() => {
        setGrantsGiven(PermissionManager.getState().grantsGiven);
        setGrantsReceived(PermissionManager.getState().grantsReceived);
        setPendingRequests(PermissionManager.getPendingRequests());
    }, []);

    useEffect(() => {
        loadData();

        // Subscribe to changes
        const unsubscribe = PermissionManager.on('*', () => {
            loadData();
        });

        return unsubscribe;
    }, [loadData]);

    const handleRevoke = useCallback((grantId: string) => {
        if (confirm('Are you sure you want to revoke this permission?')) {
            PermissionManager.revokeGrant(grantId);
        }
    }, []);

    const handleRevokeAll = useCallback(() => {
        if (confirm('Are you sure you want to revoke ALL active permissions?')) {
            grantsGiven.filter(g => g.isActive).forEach(g => {
                PermissionManager.revokeGrant(g.id);
            });
        }
    }, [grantsGiven]);

    // Filter grants based on search
    const filterGrants = (grants: PermissionGrant[]) => {
        if (!searchQuery) return grants;
        const query = searchQuery.toLowerCase();
        return grants.filter(g =>
            g.granteeName?.toLowerCase().includes(query) ||
            g.granteeId.toLowerCase().includes(query) ||
            g.granterName?.toLowerCase().includes(query) ||
            g.granterId.toLowerCase().includes(query) ||
            g.scope.toLowerCase().includes(query)
        );
    };

    const filteredGiven = filterGrants(grantsGiven);
    const filteredReceived = filterGrants(grantsReceived);
    const activeGrantsGiven = filteredGiven.filter(g => g.isActive);
    const inactiveGrantsGiven = filteredGiven.filter(g => !g.isActive);

    return (
        <div style={styles.container} className={className}>
            {/* Header */}
            <div style={styles.header}>
                <h3 style={styles.title}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                    </svg>
                    Permission Audit
                </h3>
                {pendingRequests.length > 0 && (
                    <span style={styles.pendingBadge}>
                        {pendingRequests.length} pending
                    </span>
                )}
            </div>

            {/* Search */}
            <div style={styles.searchBar}>
                <input
                    type="text"
                    placeholder="Search by name, scope..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    style={styles.searchInput}
                />
            </div>

            {/* Tabs */}
            <div style={styles.tabs}>
                <button
                    style={{
                        ...styles.tab,
                        ...(activeTab === 'active' ? styles.tabActive : {})
                    }}
                    onClick={() => setActiveTab('active')}
                >
                    Overview
                </button>
                <button
                    style={{
                        ...styles.tab,
                        ...(activeTab === 'given' ? styles.tabActive : {})
                    }}
                    onClick={() => setActiveTab('given')}
                >
                    Given ({activeGrantsGiven.length})
                </button>
                <button
                    style={{
                        ...styles.tab,
                        ...(activeTab === 'received' ? styles.tabActive : {})
                    }}
                    onClick={() => setActiveTab('received')}
                >
                    Received ({filteredReceived.filter(g => g.isActive).length})
                </button>
                <button
                    style={{
                        ...styles.tab,
                        ...(activeTab === 'history' ? styles.tabActive : {})
                    }}
                    onClick={() => setActiveTab('history')}
                >
                    History
                </button>
            </div>

            {/* Content */}
            <div style={styles.content}>
                {activeTab === 'active' && (
                    <UsageStats grants={grantsGiven} />
                )}

                {activeTab === 'given' && (
                    <div style={styles.grantsList}>
                        {activeGrantsGiven.length > 0 && (
                            <div style={styles.listHeader}>
                                <span>Active Permissions You've Granted</span>
                                <button style={styles.revokeAllButton} onClick={handleRevokeAll}>
                                    Revoke All
                                </button>
                            </div>
                        )}

                        {activeGrantsGiven.length === 0 ? (
                            <div style={styles.emptyState}>
                                <p>No active permissions granted</p>
                            </div>
                        ) : (
                            activeGrantsGiven.map(grant => (
                                <GrantCard
                                    key={grant.id}
                                    grant={grant}
                                    type="given"
                                    onRevoke={handleRevoke}
                                />
                            ))
                        )}
                    </div>
                )}

                {activeTab === 'received' && (
                    <div style={styles.grantsList}>
                        {filteredReceived.filter(g => g.isActive).length === 0 ? (
                            <div style={styles.emptyState}>
                                <p>No permissions received from others</p>
                            </div>
                        ) : (
                            filteredReceived.filter(g => g.isActive).map(grant => (
                                <GrantCard
                                    key={grant.id}
                                    grant={grant}
                                    type="received"
                                />
                            ))
                        )}
                    </div>
                )}

                {activeTab === 'history' && (
                    <div style={styles.grantsList}>
                        <div style={styles.listHeader}>
                            <span>Expired & Revoked Permissions</span>
                        </div>

                        {inactiveGrantsGiven.length === 0 ? (
                            <div style={styles.emptyState}>
                                <p>No permission history</p>
                            </div>
                        ) : (
                            inactiveGrantsGiven.map(grant => (
                                <GrantCard
                                    key={grant.id}
                                    grant={grant}
                                    type="given"
                                />
                            ))
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    container: {
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        backgroundColor: '#1f2937',
        color: '#f9fafb',
        borderRadius: '8px',
        overflow: 'hidden'
    },
    header: {
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        padding: '16px',
        borderBottom: '1px solid #374151'
    },
    title: {
        margin: 0,
        fontSize: '16px',
        fontWeight: 600,
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        flex: 1
    },
    pendingBadge: {
        backgroundColor: '#ef4444',
        color: 'white',
        fontSize: '12px',
        padding: '2px 8px',
        borderRadius: '10px',
        fontWeight: 500
    },
    searchBar: {
        padding: '12px 16px'
    },
    searchInput: {
        width: '100%',
        backgroundColor: '#374151',
        border: '1px solid #4b5563',
        borderRadius: '6px',
        padding: '8px 12px',
        color: '#f9fafb',
        fontSize: '14px'
    },
    tabs: {
        display: 'flex',
        borderBottom: '1px solid #374151',
        padding: '0 16px'
    },
    tab: {
        padding: '10px 16px',
        border: 'none',
        background: 'none',
        color: '#9ca3af',
        fontSize: '14px',
        cursor: 'pointer',
        borderBottom: '2px solid transparent',
        marginBottom: '-1px'
    },
    tabActive: {
        color: '#60a5fa',
        borderBottomColor: '#60a5fa'
    },
    content: {
        flex: 1,
        overflow: 'auto',
        padding: '16px'
    },
    statsContainer: {
        display: 'flex',
        flexDirection: 'column',
        gap: '20px'
    },
    statsGrid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(3, 1fr)',
        gap: '12px'
    },
    statCard: {
        backgroundColor: '#111827',
        padding: '16px',
        borderRadius: '8px',
        textAlign: 'center'
    },
    statValue: {
        fontSize: '28px',
        fontWeight: 700,
        color: '#60a5fa'
    },
    statLabel: {
        fontSize: '12px',
        color: '#9ca3af',
        marginTop: '4px'
    },
    sectionTitle: {
        margin: '0 0 12px 0',
        fontSize: '14px',
        fontWeight: 600,
        color: '#d1d5db'
    },
    scopeBreakdown: {
        backgroundColor: '#111827',
        padding: '16px',
        borderRadius: '8px'
    },
    scopeGrid: {
        display: 'flex',
        flexDirection: 'column',
        gap: '8px'
    },
    scopeItem: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        fontSize: '14px'
    },
    scopeCount: {
        marginLeft: 'auto',
        color: '#9ca3af'
    },
    recentActivity: {
        backgroundColor: '#111827',
        padding: '16px',
        borderRadius: '8px'
    },
    activityItem: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        padding: '8px 0',
        borderBottom: '1px solid #374151',
        fontSize: '14px'
    },
    activityText: {
        flex: 1
    },
    activityTime: {
        color: '#9ca3af',
        fontSize: '12px'
    },
    grantsList: {
        display: 'flex',
        flexDirection: 'column',
        gap: '12px'
    },
    listHeader: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: '8px'
    },
    revokeAllButton: {
        padding: '6px 12px',
        borderRadius: '4px',
        fontSize: '12px',
        backgroundColor: 'transparent',
        border: '1px solid #dc2626',
        color: '#dc2626',
        cursor: 'pointer'
    },
    grantCard: {
        backgroundColor: '#111827',
        borderRadius: '8px',
        padding: '16px',
        borderLeft: '3px solid #22c55e'
    },
    grantHeader: {
        display: 'flex',
        alignItems: 'flex-start',
        gap: '12px',
        marginBottom: '12px'
    },
    scopeIcon: {
        fontSize: '24px'
    },
    grantInfo: {
        flex: 1
    },
    grantTitle: {
        fontSize: '14px',
        color: '#f9fafb'
    },
    grantScope: {
        fontSize: '12px',
        color: '#9ca3af',
        marginTop: '2px'
    },
    grantStatus: {
        fontSize: '12px'
    },
    statusActive: {
        color: '#22c55e'
    },
    statusInactive: {
        color: '#6b7280'
    },
    grantDetails: {
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
        fontSize: '13px',
        color: '#d1d5db'
    },
    detailRow: {
        display: 'flex',
        gap: '8px'
    },
    detailLabel: {
        color: '#9ca3af',
        minWidth: '80px'
    },
    eventList: {
        color: '#9ca3af',
        fontFamily: 'monospace',
        fontSize: '12px'
    },
    bidirectionalBadge: {
        fontSize: '12px',
        color: '#60a5fa'
    },
    grantActions: {
        marginTop: '12px',
        paddingTop: '12px',
        borderTop: '1px solid #374151'
    },
    revokeButton: {
        padding: '6px 12px',
        borderRadius: '4px',
        fontSize: '12px',
        backgroundColor: 'transparent',
        border: '1px solid #dc2626',
        color: '#dc2626',
        cursor: 'pointer'
    },
    emptyState: {
        textAlign: 'center',
        padding: '32px',
        color: '#9ca3af'
    }
};

export default PermissionAuditPanel;
