/**
 * StickerNest Widget Lab - AI Disclosure Card
 *
 * Full disclosure card for AI widgets in marketplace listings.
 * Shows all capabilities, data access, and privacy information
 * before users install an AI widget.
 */

import React, { useState } from 'react';
import {
    AICapabilityBadge,
    AICapabilityList,
    AIRiskSummary,
    AICapabilityType,
    CAPABILITY_INFO,
    getRiskColor,
} from './AICapabilityBadge';
import type { PermissionScope } from '../../../../runtime/PermissionManager';

/**
 * AI widget disclosure data
 */
export interface AIWidgetDisclosure {
    /** Widget ID */
    widgetId: string;
    /** Widget name */
    name: string;
    /** Widget version */
    version: string;
    /** Publisher name */
    publisher: string;
    /** Whether publisher is verified */
    isVerified: boolean;
    /** AI model/provider used */
    aiModel?: string;
    /** AI provider (OpenAI, Anthropic, etc.) */
    aiProvider?: string;
    /** All capabilities this widget requires */
    capabilities: Array<AICapabilityType | PermissionScope>;
    /** Data types this widget accesses */
    dataAccess: DataAccessDeclaration[];
    /** Privacy policy URL */
    privacyPolicyUrl?: string;
    /** Whether data is sent to external services */
    sendsDataExternally: boolean;
    /** External services data is sent to */
    externalServices?: string[];
    /** Whether the widget stores user data */
    storesUserData: boolean;
    /** Data retention policy */
    dataRetention?: string;
    /** Last security audit date */
    lastAuditDate?: string;
    /** Security audit provider */
    auditProvider?: string;
}

/**
 * Data access declaration
 */
export interface DataAccessDeclaration {
    /** Type of data */
    dataType: string;
    /** Purpose of access */
    purpose: string;
    /** Whether this is required or optional */
    required: boolean;
    /** Whether data leaves the device */
    leavesDevice: boolean;
}

interface AIDisclosureCardProps {
    /** Disclosure data */
    disclosure: AIWidgetDisclosure;
    /** Whether card is expandable */
    expandable?: boolean;
    /** Initial expanded state */
    initialExpanded?: boolean;
    /** Show install button */
    showInstallButton?: boolean;
    /** Install callback */
    onInstall?: () => void;
    /** View full details callback */
    onViewDetails?: () => void;
}

export const AIDisclosureCard: React.FC<AIDisclosureCardProps> = ({
    disclosure,
    expandable = true,
    initialExpanded = false,
    showInstallButton = false,
    onInstall,
    onViewDetails,
}) => {
    const [expanded, setExpanded] = useState(initialExpanded);

    // Group capabilities by risk
    const highRiskCaps = disclosure.capabilities.filter(cap => {
        const info = CAPABILITY_INFO[cap];
        return info?.riskLevel === 'high';
    });

    const hasExternalData = disclosure.sendsDataExternally;
    const hasMemory = disclosure.storesUserData;
    const hasHighRisk = highRiskCaps.length > 0;

    return (
        <div style={styles.card}>
            {/* Header */}
            <div style={styles.header}>
                <div style={styles.headerLeft}>
                    <div style={styles.aiIcon}>
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M12 2a2 2 0 0 1 2 2c0 .74-.4 1.39-1 1.73V7h1a7 7 0 0 1 7 7h1a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-1v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1H2a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h1a7 7 0 0 1 7-7h1V5.73c-.6-.34-1-.99-1-1.73a2 2 0 0 1 2-2z" />
                            <circle cx="7.5" cy="14.5" r="1.5" />
                            <circle cx="16.5" cy="14.5" r="1.5" />
                        </svg>
                    </div>
                    <div>
                        <div style={styles.widgetName}>
                            {disclosure.name}
                            {disclosure.isVerified && (
                                <span style={styles.verifiedBadge} title="Verified Publisher">
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="#22c55e">
                                        <path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                </span>
                            )}
                        </div>
                        <div style={styles.publisher}>
                            by {disclosure.publisher} &bull; v{disclosure.version}
                        </div>
                    </div>
                </div>
                <div style={styles.headerRight}>
                    <span style={styles.aiTag}>AI Widget</span>
                </div>
            </div>

            {/* AI Provider Info */}
            {(disclosure.aiProvider || disclosure.aiModel) && (
                <div style={styles.aiInfo}>
                    <span style={styles.aiInfoLabel}>Powered by</span>
                    <span style={styles.aiInfoValue}>
                        {disclosure.aiProvider}
                        {disclosure.aiModel && ` (${disclosure.aiModel})`}
                    </span>
                </div>
            )}

            {/* Risk Summary */}
            <AIRiskSummary capabilities={disclosure.capabilities} detailed />

            {/* Warning Badges */}
            {(hasHighRisk || hasExternalData || hasMemory) && (
                <div style={styles.warnings}>
                    {hasHighRisk && (
                        <div style={styles.warningBadge}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2">
                                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                                <line x1="12" y1="9" x2="12" y2="13" />
                                <line x1="12" y1="17" x2="12.01" y2="17" />
                            </svg>
                            <span>Elevated permissions required</span>
                        </div>
                    )}
                    {hasExternalData && (
                        <div style={styles.warningBadge}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2">
                                <circle cx="12" cy="12" r="10" />
                                <line x1="2" y1="12" x2="22" y2="12" />
                                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                            </svg>
                            <span>Sends data to external services</span>
                        </div>
                    )}
                    {hasMemory && (
                        <div style={styles.warningBadge}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#60a5fa" strokeWidth="2">
                                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                            </svg>
                            <span>Stores data persistently</span>
                        </div>
                    )}
                </div>
            )}

            {/* Capabilities */}
            <div style={styles.section}>
                <div style={styles.sectionHeader}>
                    <span>Capabilities</span>
                    <span style={styles.sectionCount}>{disclosure.capabilities.length}</span>
                </div>
                <AICapabilityList
                    capabilities={disclosure.capabilities}
                    maxVisible={expanded ? 20 : 4}
                    size="sm"
                />
            </div>

            {/* Expanded Content */}
            {expanded && (
                <>
                    {/* Data Access */}
                    {disclosure.dataAccess.length > 0 && (
                        <div style={styles.section}>
                            <div style={styles.sectionHeader}>
                                <span>Data Access</span>
                            </div>
                            <div style={styles.dataAccessList}>
                                {disclosure.dataAccess.map((access, i) => (
                                    <div key={i} style={styles.dataAccessItem}>
                                        <div style={styles.dataAccessHeader}>
                                            <span style={styles.dataType}>{access.dataType}</span>
                                            {!access.required && (
                                                <span style={styles.optionalBadge}>Optional</span>
                                            )}
                                            {access.leavesDevice && (
                                                <span style={styles.externalBadge}>
                                                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                                                        <polyline points="15 3 21 3 21 9" />
                                                        <line x1="10" y1="14" x2="21" y2="3" />
                                                    </svg>
                                                    External
                                                </span>
                                            )}
                                        </div>
                                        <div style={styles.dataPurpose}>{access.purpose}</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* External Services */}
                    {disclosure.externalServices && disclosure.externalServices.length > 0 && (
                        <div style={styles.section}>
                            <div style={styles.sectionHeader}>
                                <span>External Services</span>
                            </div>
                            <div style={styles.servicesList}>
                                {disclosure.externalServices.map((service, i) => (
                                    <span key={i} style={styles.serviceTag}>{service}</span>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Privacy & Security */}
                    <div style={styles.section}>
                        <div style={styles.sectionHeader}>
                            <span>Privacy & Security</span>
                        </div>
                        <div style={styles.privacyInfo}>
                            {disclosure.dataRetention && (
                                <div style={styles.privacyItem}>
                                    <span style={styles.privacyLabel}>Data Retention:</span>
                                    <span>{disclosure.dataRetention}</span>
                                </div>
                            )}
                            {disclosure.lastAuditDate && (
                                <div style={styles.privacyItem}>
                                    <span style={styles.privacyLabel}>Last Audit:</span>
                                    <span>
                                        {disclosure.lastAuditDate}
                                        {disclosure.auditProvider && ` by ${disclosure.auditProvider}`}
                                    </span>
                                </div>
                            )}
                            {disclosure.privacyPolicyUrl && (
                                <a
                                    href={disclosure.privacyPolicyUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={styles.privacyLink}
                                >
                                    View Privacy Policy
                                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                                        <polyline points="15 3 21 3 21 9" />
                                        <line x1="10" y1="14" x2="21" y2="3" />
                                    </svg>
                                </a>
                            )}
                        </div>
                    </div>
                </>
            )}

            {/* Footer */}
            <div style={styles.footer}>
                {expandable && (
                    <button
                        onClick={() => setExpanded(!expanded)}
                        style={styles.expandButton}
                    >
                        {expanded ? 'Show Less' : 'Show Full Disclosure'}
                    </button>
                )}
                {onViewDetails && (
                    <button onClick={onViewDetails} style={styles.detailsButton}>
                        View Details
                    </button>
                )}
                {showInstallButton && onInstall && (
                    <button
                        onClick={onInstall}
                        style={{
                            ...styles.installButton,
                            backgroundColor: hasHighRisk ? '#f59e0b' : '#22c55e',
                        }}
                    >
                        {hasHighRisk ? 'Install (Review Permissions)' : 'Install Widget'}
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
    card: {
        backgroundColor: '#1f2937',
        borderRadius: 12,
        border: '1px solid #374151',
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
    aiIcon: {
        width: 48,
        height: 48,
        borderRadius: 10,
        background: 'linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'white',
    },
    widgetName: {
        fontSize: 16,
        fontWeight: 600,
        color: '#f9fafb',
        display: 'flex',
        alignItems: 'center',
        gap: 6,
    },
    verifiedBadge: {
        display: 'flex',
        alignItems: 'center',
    },
    publisher: {
        fontSize: 12,
        color: '#9ca3af',
        marginTop: 2,
    },
    headerRight: {},
    aiTag: {
        padding: '4px 10px',
        backgroundColor: 'rgba(139, 92, 246, 0.2)',
        color: '#a78bfa',
        borderRadius: 4,
        fontSize: 11,
        fontWeight: 600,
    },
    aiInfo: {
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '10px 16px',
        backgroundColor: '#111827',
        fontSize: 12,
    },
    aiInfoLabel: {
        color: '#9ca3af',
    },
    aiInfoValue: {
        color: '#d1d5db',
        fontWeight: 500,
    },
    warnings: {
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        padding: 16,
        borderBottom: '1px solid #374151',
    },
    warningBadge: {
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '8px 12px',
        backgroundColor: 'rgba(239, 68, 68, 0.1)',
        borderRadius: 6,
        fontSize: 12,
        color: '#fca5a5',
    },
    section: {
        padding: 16,
        borderBottom: '1px solid #374151',
    },
    sectionHeader: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 12,
        fontSize: 13,
        fontWeight: 600,
        color: '#d1d5db',
    },
    sectionCount: {
        padding: '2px 8px',
        backgroundColor: '#374151',
        borderRadius: 10,
        fontSize: 11,
        color: '#9ca3af',
    },
    dataAccessList: {
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
    },
    dataAccessItem: {
        padding: 10,
        backgroundColor: '#111827',
        borderRadius: 6,
    },
    dataAccessHeader: {
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        marginBottom: 4,
    },
    dataType: {
        fontSize: 12,
        fontWeight: 600,
        color: '#f9fafb',
    },
    optionalBadge: {
        padding: '2px 6px',
        backgroundColor: '#374151',
        borderRadius: 3,
        fontSize: 10,
        color: '#9ca3af',
    },
    externalBadge: {
        display: 'flex',
        alignItems: 'center',
        gap: 4,
        padding: '2px 6px',
        backgroundColor: 'rgba(245, 158, 11, 0.2)',
        borderRadius: 3,
        fontSize: 10,
        color: '#fbbf24',
    },
    dataPurpose: {
        fontSize: 11,
        color: '#9ca3af',
    },
    servicesList: {
        display: 'flex',
        flexWrap: 'wrap',
        gap: 6,
    },
    serviceTag: {
        padding: '4px 8px',
        backgroundColor: '#111827',
        borderRadius: 4,
        fontSize: 11,
        color: '#d1d5db',
    },
    privacyInfo: {
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
    },
    privacyItem: {
        display: 'flex',
        gap: 8,
        fontSize: 12,
        color: '#d1d5db',
    },
    privacyLabel: {
        color: '#9ca3af',
    },
    privacyLink: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        color: '#60a5fa',
        fontSize: 12,
        textDecoration: 'none',
    },
    footer: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: 8,
        padding: 16,
    },
    expandButton: {
        padding: '8px 16px',
        backgroundColor: 'transparent',
        border: '1px solid #374151',
        borderRadius: 6,
        color: '#d1d5db',
        fontSize: 12,
        cursor: 'pointer',
    },
    detailsButton: {
        padding: '8px 16px',
        backgroundColor: '#374151',
        border: 'none',
        borderRadius: 6,
        color: '#f9fafb',
        fontSize: 12,
        cursor: 'pointer',
    },
    installButton: {
        padding: '8px 20px',
        border: 'none',
        borderRadius: 6,
        color: 'white',
        fontSize: 12,
        fontWeight: 600,
        cursor: 'pointer',
    },
};

export default AIDisclosureCard;
