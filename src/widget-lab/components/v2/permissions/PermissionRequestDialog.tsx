/**
 * StickerNest Widget Lab - Permission Request Dialog
 *
 * Modal dialog for users to approve or deny AI/widget permission requests.
 * Shows clear information about what access is being requested and why.
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
    PermissionManager,
    PermissionRequest,
    PermissionScope
} from '../../../../runtime/PermissionManager';

interface PermissionRequestDialogProps {
    /** Whether the dialog is open */
    isOpen: boolean;
    /** Callback when dialog closes */
    onClose: () => void;
    /** Optional specific request to show (otherwise shows next pending) */
    requestId?: string;
}

/**
 * Get human-readable description for permission scope
 */
function getScopeDescription(scope: PermissionScope): string {
    switch (scope) {
        case 'event':
            return 'Send events to your widgets';
        case 'data':
            return 'Access and share data with your widgets';
        case 'widget-control':
            return 'Control and modify your widgets';
        case 'canvas-access':
            return 'Access your canvas and its contents';
        case 'pipeline':
            return 'Trigger and interact with your pipelines';
        case 'all':
            return 'Full access to all capabilities';
        default:
            return 'Unknown permission type';
    }
}

/**
 * Get risk level for permission scope
 */
function getScopeRiskLevel(scope: PermissionScope): 'low' | 'medium' | 'high' {
    switch (scope) {
        case 'event':
            return 'low';
        case 'data':
            return 'medium';
        case 'widget-control':
            return 'medium';
        case 'canvas-access':
            return 'high';
        case 'pipeline':
            return 'medium';
        case 'all':
            return 'high';
        default:
            return 'medium';
    }
}

/**
 * Format timestamp for display
 */
function formatTimestamp(timestamp: number): string {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins} minute${diffMins > 1 ? 's' : ''} ago`;

    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;

    return date.toLocaleDateString();
}

/**
 * Duration option for grants
 */
interface DurationOption {
    label: string;
    value: number | null; // null = forever
}

const DURATION_OPTIONS: DurationOption[] = [
    { label: 'This session only', value: 0 },
    { label: '1 hour', value: 60 * 60 * 1000 },
    { label: '24 hours', value: 24 * 60 * 60 * 1000 },
    { label: '1 week', value: 7 * 24 * 60 * 60 * 1000 },
    { label: 'Forever', value: null }
];

export const PermissionRequestDialog: React.FC<PermissionRequestDialogProps> = ({
    isOpen,
    onClose,
    requestId
}) => {
    const [pendingRequests, setPendingRequests] = useState<PermissionRequest[]>([]);
    const [currentRequest, setCurrentRequest] = useState<PermissionRequest | null>(null);
    const [selectedDuration, setSelectedDuration] = useState<number | null>(24 * 60 * 60 * 1000);
    const [bidirectional, setBidirectional] = useState(false);
    const [denyMessage, setDenyMessage] = useState('');
    const [showDenyInput, setShowDenyInput] = useState(false);
    const [trustUser, setTrustUser] = useState(false);

    // Load pending requests
    useEffect(() => {
        if (isOpen) {
            const requests = PermissionManager.getPendingRequests();
            setPendingRequests(requests);

            // Set current request
            if (requestId) {
                const specific = requests.find(r => r.id === requestId);
                setCurrentRequest(specific || requests[0] || null);
            } else {
                setCurrentRequest(requests[0] || null);
            }
        }
    }, [isOpen, requestId]);

    // Subscribe to new requests
    useEffect(() => {
        const unsubscribe = PermissionManager.on('permission:request-received', () => {
            const requests = PermissionManager.getPendingRequests();
            setPendingRequests(requests);
            if (!currentRequest && requests.length > 0) {
                setCurrentRequest(requests[0]);
            }
        });

        return unsubscribe;
    }, [currentRequest]);

    const handleApprove = useCallback(() => {
        if (!currentRequest) return;

        // If trust user is checked, add to trusted list
        if (trustUser) {
            PermissionManager.trustUser(currentRequest.requesterId);
        }

        // Approve the request
        PermissionManager.approveRequest(currentRequest.id, {
            duration: selectedDuration,
            bidirectional
        });

        // Move to next request or close
        const remaining = pendingRequests.filter(r => r.id !== currentRequest.id);
        setPendingRequests(remaining);

        if (remaining.length > 0) {
            setCurrentRequest(remaining[0]);
            resetForm();
        } else {
            onClose();
        }
    }, [currentRequest, selectedDuration, bidirectional, trustUser, pendingRequests, onClose]);

    const handleDeny = useCallback(() => {
        if (!currentRequest) return;

        if (!showDenyInput) {
            setShowDenyInput(true);
            return;
        }

        PermissionManager.denyRequest(currentRequest.id, denyMessage || undefined);

        // Move to next request or close
        const remaining = pendingRequests.filter(r => r.id !== currentRequest.id);
        setPendingRequests(remaining);

        if (remaining.length > 0) {
            setCurrentRequest(remaining[0]);
            resetForm();
        } else {
            onClose();
        }
    }, [currentRequest, showDenyInput, denyMessage, pendingRequests, onClose]);

    const handleBlock = useCallback(() => {
        if (!currentRequest) return;

        PermissionManager.blockUser(currentRequest.requesterId);
        PermissionManager.denyRequest(currentRequest.id, 'User blocked');

        // Move to next request or close
        const remaining = pendingRequests.filter(r => r.id !== currentRequest.id);
        setPendingRequests(remaining);

        if (remaining.length > 0) {
            setCurrentRequest(remaining[0]);
            resetForm();
        } else {
            onClose();
        }
    }, [currentRequest, pendingRequests, onClose]);

    const resetForm = () => {
        setSelectedDuration(24 * 60 * 60 * 1000);
        setBidirectional(false);
        setDenyMessage('');
        setShowDenyInput(false);
        setTrustUser(false);
    };

    if (!isOpen) return null;

    const riskLevel = currentRequest ? getScopeRiskLevel(currentRequest.scope) : 'medium';

    return (
        <div style={styles.overlay} onClick={onClose}>
            <div style={styles.dialog} onClick={e => e.stopPropagation()}>
                {/* Header */}
                <div style={styles.header}>
                    <div style={styles.headerIcon}>
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                        </svg>
                    </div>
                    <h2 style={styles.title}>Permission Request</h2>
                    {pendingRequests.length > 1 && (
                        <span style={styles.badge}>
                            {pendingRequests.length} pending
                        </span>
                    )}
                    <button style={styles.closeButton} onClick={onClose}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                    </button>
                </div>

                {currentRequest ? (
                    <>
                        {/* Request Info */}
                        <div style={styles.content}>
                            {/* Requester */}
                            <div style={styles.requesterSection}>
                                <div style={styles.requesterAvatar}>
                                    {(currentRequest.requesterName || 'AI')[0].toUpperCase()}
                                </div>
                                <div style={styles.requesterInfo}>
                                    <div style={styles.requesterName}>
                                        {currentRequest.requesterName || 'Unknown Widget'}
                                    </div>
                                    <div style={styles.requestTime}>
                                        {formatTimestamp(currentRequest.createdAt)}
                                    </div>
                                </div>
                            </div>

                            {/* What they're asking for */}
                            <div style={styles.permissionBox}>
                                <div style={styles.permissionHeader}>
                                    <span style={{
                                        ...styles.riskBadge,
                                        backgroundColor: riskLevel === 'high' ? '#fee2e2' :
                                            riskLevel === 'medium' ? '#fef3c7' : '#d1fae5',
                                        color: riskLevel === 'high' ? '#dc2626' :
                                            riskLevel === 'medium' ? '#d97706' : '#059669'
                                    }}>
                                        {riskLevel.toUpperCase()} RISK
                                    </span>
                                </div>
                                <div style={styles.permissionText}>
                                    <strong>Requesting permission to:</strong>
                                    <p>{getScopeDescription(currentRequest.scope)}</p>
                                </div>

                                {currentRequest.eventTypes && currentRequest.eventTypes.length > 0 && (
                                    <div style={styles.eventTypes}>
                                        <strong>Specific events:</strong>
                                        <ul>
                                            {currentRequest.eventTypes.map(type => (
                                                <li key={type}>{type}</li>
                                            ))}
                                        </ul>
                                    </div>
                                )}

                                {currentRequest.message && (
                                    <div style={styles.messageBox}>
                                        <strong>Reason:</strong>
                                        <p>{currentRequest.message}</p>
                                    </div>
                                )}

                                {currentRequest.widgetId && (
                                    <div style={styles.context}>
                                        Widget: <code>{currentRequest.widgetId}</code>
                                    </div>
                                )}

                                {currentRequest.canvasId && (
                                    <div style={styles.context}>
                                        Canvas: <code>{currentRequest.canvasId}</code>
                                    </div>
                                )}
                            </div>

                            {/* Grant options */}
                            <div style={styles.optionsSection}>
                                <label style={styles.optionLabel}>
                                    Grant duration:
                                    <select
                                        style={styles.select}
                                        value={selectedDuration ?? 'forever'}
                                        onChange={e => setSelectedDuration(
                                            e.target.value === 'forever' ? null : Number(e.target.value)
                                        )}
                                    >
                                        {DURATION_OPTIONS.map(opt => (
                                            <option key={opt.label} value={opt.value ?? 'forever'}>
                                                {opt.label}
                                            </option>
                                        ))}
                                    </select>
                                </label>

                                <label style={styles.checkbox}>
                                    <input
                                        type="checkbox"
                                        checked={bidirectional}
                                        onChange={e => setBidirectional(e.target.checked)}
                                    />
                                    Allow bidirectional communication
                                </label>

                                <label style={styles.checkbox}>
                                    <input
                                        type="checkbox"
                                        checked={trustUser}
                                        onChange={e => setTrustUser(e.target.checked)}
                                    />
                                    Always trust this requester (auto-approve future requests)
                                </label>
                            </div>

                            {/* Deny input */}
                            {showDenyInput && (
                                <div style={styles.denySection}>
                                    <input
                                        type="text"
                                        placeholder="Optional: reason for denial"
                                        value={denyMessage}
                                        onChange={e => setDenyMessage(e.target.value)}
                                        style={styles.denyInput}
                                    />
                                </div>
                            )}
                        </div>

                        {/* Actions */}
                        <div style={styles.footer}>
                            <button
                                style={styles.blockButton}
                                onClick={handleBlock}
                                title="Block this user from future requests"
                            >
                                Block
                            </button>
                            <div style={styles.footerRight}>
                                <button
                                    style={styles.denyButton}
                                    onClick={handleDeny}
                                >
                                    {showDenyInput ? 'Confirm Deny' : 'Deny'}
                                </button>
                                <button
                                    style={styles.approveButton}
                                    onClick={handleApprove}
                                >
                                    Approve
                                </button>
                            </div>
                        </div>
                    </>
                ) : (
                    <div style={styles.emptyState}>
                        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.5">
                            <path d="M9 12l2 2 4-4" />
                            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                        </svg>
                        <p>No pending permission requests</p>
                    </div>
                )}
            </div>
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    overlay: {
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10000
    },
    dialog: {
        backgroundColor: '#1f2937',
        borderRadius: '12px',
        width: '480px',
        maxWidth: '90vw',
        maxHeight: '90vh',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)'
    },
    header: {
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        padding: '16px 20px',
        borderBottom: '1px solid #374151',
        backgroundColor: '#111827'
    },
    headerIcon: {
        color: '#60a5fa'
    },
    title: {
        margin: 0,
        fontSize: '18px',
        fontWeight: 600,
        color: '#f9fafb',
        flex: 1
    },
    badge: {
        backgroundColor: '#ef4444',
        color: 'white',
        fontSize: '12px',
        padding: '2px 8px',
        borderRadius: '10px',
        fontWeight: 500
    },
    closeButton: {
        background: 'none',
        border: 'none',
        color: '#9ca3af',
        cursor: 'pointer',
        padding: '4px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: '4px'
    },
    content: {
        padding: '20px',
        overflow: 'auto',
        flex: 1
    },
    requesterSection: {
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        marginBottom: '16px'
    },
    requesterAvatar: {
        width: '48px',
        height: '48px',
        borderRadius: '50%',
        backgroundColor: '#4f46e5',
        color: 'white',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '20px',
        fontWeight: 600
    },
    requesterInfo: {
        flex: 1
    },
    requesterName: {
        fontSize: '16px',
        fontWeight: 600,
        color: '#f9fafb'
    },
    requestTime: {
        fontSize: '13px',
        color: '#9ca3af'
    },
    permissionBox: {
        backgroundColor: '#111827',
        borderRadius: '8px',
        padding: '16px',
        marginBottom: '16px'
    },
    permissionHeader: {
        marginBottom: '12px'
    },
    riskBadge: {
        fontSize: '11px',
        fontWeight: 600,
        padding: '3px 8px',
        borderRadius: '4px'
    },
    permissionText: {
        color: '#e5e7eb'
    },
    eventTypes: {
        marginTop: '12px',
        color: '#d1d5db',
        fontSize: '14px'
    },
    messageBox: {
        marginTop: '12px',
        padding: '12px',
        backgroundColor: '#1f2937',
        borderRadius: '6px',
        color: '#d1d5db',
        fontSize: '14px'
    },
    context: {
        marginTop: '8px',
        fontSize: '13px',
        color: '#9ca3af'
    },
    optionsSection: {
        display: 'flex',
        flexDirection: 'column',
        gap: '12px'
    },
    optionLabel: {
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
        color: '#d1d5db',
        fontSize: '14px'
    },
    select: {
        backgroundColor: '#374151',
        border: '1px solid #4b5563',
        borderRadius: '6px',
        padding: '8px 12px',
        color: '#f9fafb',
        fontSize: '14px'
    },
    checkbox: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        color: '#d1d5db',
        fontSize: '14px',
        cursor: 'pointer'
    },
    denySection: {
        marginTop: '12px'
    },
    denyInput: {
        width: '100%',
        backgroundColor: '#374151',
        border: '1px solid #4b5563',
        borderRadius: '6px',
        padding: '10px 12px',
        color: '#f9fafb',
        fontSize: '14px'
    },
    footer: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '16px 20px',
        borderTop: '1px solid #374151',
        backgroundColor: '#111827'
    },
    footerRight: {
        display: 'flex',
        gap: '8px'
    },
    blockButton: {
        padding: '8px 16px',
        borderRadius: '6px',
        fontSize: '14px',
        fontWeight: 500,
        cursor: 'pointer',
        backgroundColor: 'transparent',
        border: '1px solid #dc2626',
        color: '#dc2626'
    },
    denyButton: {
        padding: '8px 16px',
        borderRadius: '6px',
        fontSize: '14px',
        fontWeight: 500,
        cursor: 'pointer',
        backgroundColor: '#374151',
        border: 'none',
        color: '#f9fafb'
    },
    approveButton: {
        padding: '8px 20px',
        borderRadius: '6px',
        fontSize: '14px',
        fontWeight: 500,
        cursor: 'pointer',
        backgroundColor: '#22c55e',
        border: 'none',
        color: 'white'
    },
    emptyState: {
        padding: '48px 20px',
        textAlign: 'center',
        color: '#9ca3af'
    }
};

export default PermissionRequestDialog;
