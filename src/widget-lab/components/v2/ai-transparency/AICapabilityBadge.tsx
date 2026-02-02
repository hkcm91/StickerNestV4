/**
 * StickerNest Widget Lab - AI Capability Badge
 *
 * Visual badge component for displaying individual AI capabilities.
 * Used in marketplace listings and widget inspector to show what
 * an AI widget can do at a glance.
 */

import React from 'react';
import type { PermissionScope } from '../../../../runtime/PermissionManager';

/**
 * AI capability types beyond basic permissions
 */
export type AICapabilityType =
    // Data capabilities
    | 'read-canvas'
    | 'write-canvas'
    | 'read-widgets'
    | 'control-widgets'
    | 'access-pipelines'
    // AI-specific capabilities
    | 'generate-content'
    | 'process-images'
    | 'analyze-text'
    | 'voice-recognition'
    | 'external-api'
    | 'persistent-memory'
    | 'learn-from-user'
    // Network capabilities
    | 'internet-access'
    | 'third-party-services'
    // Risk indicators
    | 'executes-code'
    | 'modifies-files';

/**
 * Capability metadata for display
 */
interface CapabilityInfo {
    label: string;
    description: string;
    icon: string;
    riskLevel: 'safe' | 'low' | 'medium' | 'high';
    category: 'data' | 'ai' | 'network' | 'system';
}

/**
 * Capability registry with metadata
 */
const CAPABILITY_INFO: Record<AICapabilityType | PermissionScope, CapabilityInfo> = {
    // Permission scopes
    'event': {
        label: 'Events',
        description: 'Can send and receive events',
        icon: '📡',
        riskLevel: 'low',
        category: 'data',
    },
    'data': {
        label: 'Data Access',
        description: 'Can access and share data',
        icon: '📊',
        riskLevel: 'medium',
        category: 'data',
    },
    'widget-control': {
        label: 'Widget Control',
        description: 'Can control other widgets',
        icon: '🎛️',
        riskLevel: 'medium',
        category: 'system',
    },
    'canvas-access': {
        label: 'Canvas Access',
        description: 'Can access canvas contents',
        icon: '🖼️',
        riskLevel: 'high',
        category: 'data',
    },
    'pipeline': {
        label: 'Pipelines',
        description: 'Can trigger pipelines',
        icon: '⚡',
        riskLevel: 'medium',
        category: 'system',
    },
    'all': {
        label: 'Full Access',
        description: 'Has full system access',
        icon: '🔓',
        riskLevel: 'high',
        category: 'system',
    },
    // Data capabilities
    'read-canvas': {
        label: 'Read Canvas',
        description: 'Can view canvas layout and items',
        icon: '👁️',
        riskLevel: 'low',
        category: 'data',
    },
    'write-canvas': {
        label: 'Write Canvas',
        description: 'Can modify canvas layout',
        icon: '✏️',
        riskLevel: 'medium',
        category: 'data',
    },
    'read-widgets': {
        label: 'Read Widgets',
        description: 'Can view other widget data',
        icon: '📖',
        riskLevel: 'low',
        category: 'data',
    },
    'control-widgets': {
        label: 'Control Widgets',
        description: 'Can send commands to widgets',
        icon: '🎮',
        riskLevel: 'medium',
        category: 'system',
    },
    'access-pipelines': {
        label: 'Access Pipelines',
        description: 'Can read and trigger pipelines',
        icon: '🔗',
        riskLevel: 'medium',
        category: 'system',
    },
    // AI capabilities
    'generate-content': {
        label: 'Generate Content',
        description: 'Can create text, images, or other content',
        icon: '✨',
        riskLevel: 'safe',
        category: 'ai',
    },
    'process-images': {
        label: 'Process Images',
        description: 'Can analyze and modify images',
        icon: '🖼️',
        riskLevel: 'low',
        category: 'ai',
    },
    'analyze-text': {
        label: 'Analyze Text',
        description: 'Can analyze and understand text',
        icon: '📝',
        riskLevel: 'safe',
        category: 'ai',
    },
    'voice-recognition': {
        label: 'Voice Recognition',
        description: 'Can listen and process voice',
        icon: '🎤',
        riskLevel: 'medium',
        category: 'ai',
    },
    'external-api': {
        label: 'External APIs',
        description: 'Calls external AI services',
        icon: '🌐',
        riskLevel: 'medium',
        category: 'network',
    },
    'persistent-memory': {
        label: 'Memory',
        description: 'Remembers across sessions',
        icon: '🧠',
        riskLevel: 'medium',
        category: 'ai',
    },
    'learn-from-user': {
        label: 'Learning',
        description: 'Learns from your interactions',
        icon: '📚',
        riskLevel: 'medium',
        category: 'ai',
    },
    // Network capabilities
    'internet-access': {
        label: 'Internet',
        description: 'Can access the internet',
        icon: '🌍',
        riskLevel: 'medium',
        category: 'network',
    },
    'third-party-services': {
        label: 'Third-Party',
        description: 'Connects to external services',
        icon: '🔌',
        riskLevel: 'medium',
        category: 'network',
    },
    // System capabilities
    'executes-code': {
        label: 'Code Execution',
        description: 'Can execute custom code',
        icon: '⚙️',
        riskLevel: 'high',
        category: 'system',
    },
    'modifies-files': {
        label: 'File Access',
        description: 'Can read or write files',
        icon: '📁',
        riskLevel: 'high',
        category: 'system',
    },
};

/**
 * Get risk color based on level
 */
function getRiskColor(riskLevel: CapabilityInfo['riskLevel']): string {
    switch (riskLevel) {
        case 'safe': return '#22c55e';
        case 'low': return '#84cc16';
        case 'medium': return '#f59e0b';
        case 'high': return '#ef4444';
        default: return '#9ca3af';
    }
}

/**
 * Get category color
 */
function getCategoryColor(category: CapabilityInfo['category']): string {
    switch (category) {
        case 'data': return '#60a5fa';
        case 'ai': return '#a78bfa';
        case 'network': return '#34d399';
        case 'system': return '#f472b6';
        default: return '#9ca3af';
    }
}

// =============================================================================
// AICapabilityBadge Component
// =============================================================================

interface AICapabilityBadgeProps {
    /** The capability to display */
    capability: AICapabilityType | PermissionScope;
    /** Badge size */
    size?: 'sm' | 'md' | 'lg';
    /** Show description tooltip */
    showTooltip?: boolean;
    /** Compact mode (icon only) */
    compact?: boolean;
    /** Click handler */
    onClick?: () => void;
}

export const AICapabilityBadge: React.FC<AICapabilityBadgeProps> = ({
    capability,
    size = 'md',
    showTooltip = true,
    compact = false,
    onClick,
}) => {
    const info = CAPABILITY_INFO[capability];
    if (!info) return null;

    const sizeStyles = {
        sm: { padding: '2px 6px', fontSize: 10, iconSize: 12 },
        md: { padding: '4px 10px', fontSize: 12, iconSize: 14 },
        lg: { padding: '6px 14px', fontSize: 14, iconSize: 18 },
    };

    const style = sizeStyles[size];
    const riskColor = getRiskColor(info.riskLevel);

    return (
        <span
            style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: compact ? 0 : 4,
                padding: compact ? '4px' : style.padding,
                backgroundColor: `${riskColor}15`,
                border: `1px solid ${riskColor}40`,
                borderRadius: compact ? '50%' : 4,
                fontSize: style.fontSize,
                color: riskColor,
                cursor: onClick ? 'pointer' : 'default',
                transition: 'all 0.2s ease',
            }}
            title={showTooltip ? `${info.label}: ${info.description}` : undefined}
            onClick={onClick}
        >
            <span style={{ fontSize: style.iconSize }}>{info.icon}</span>
            {!compact && <span style={{ fontWeight: 500 }}>{info.label}</span>}
        </span>
    );
};

// =============================================================================
// AICapabilityList Component
// =============================================================================

interface AICapabilityListProps {
    /** Capabilities to display */
    capabilities: Array<AICapabilityType | PermissionScope>;
    /** Maximum items to show before collapsing */
    maxVisible?: number;
    /** Badge size */
    size?: 'sm' | 'md' | 'lg';
    /** Group by category */
    groupByCategory?: boolean;
}

export const AICapabilityList: React.FC<AICapabilityListProps> = ({
    capabilities,
    maxVisible = 5,
    size = 'sm',
    groupByCategory = false,
}) => {
    const [expanded, setExpanded] = React.useState(false);

    const visibleCapabilities = expanded ? capabilities : capabilities.slice(0, maxVisible);
    const hiddenCount = capabilities.length - maxVisible;

    if (groupByCategory) {
        const grouped: Record<string, Array<AICapabilityType | PermissionScope>> = {};
        capabilities.forEach(cap => {
            const info = CAPABILITY_INFO[cap];
            if (info) {
                const category = info.category;
                if (!grouped[category]) grouped[category] = [];
                grouped[category].push(cap);
            }
        });

        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {Object.entries(grouped).map(([category, caps]) => (
                    <div key={category}>
                        <div style={{
                            fontSize: 10,
                            fontWeight: 600,
                            textTransform: 'uppercase',
                            color: getCategoryColor(category as CapabilityInfo['category']),
                            marginBottom: 4,
                        }}>
                            {category}
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                            {caps.map(cap => (
                                <AICapabilityBadge key={cap} capability={cap} size={size} />
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        );
    }

    return (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>
            {visibleCapabilities.map(cap => (
                <AICapabilityBadge key={cap} capability={cap} size={size} />
            ))}
            {!expanded && hiddenCount > 0 && (
                <button
                    onClick={() => setExpanded(true)}
                    style={{
                        padding: '2px 8px',
                        fontSize: 11,
                        backgroundColor: '#374151',
                        border: 'none',
                        borderRadius: 4,
                        color: '#9ca3af',
                        cursor: 'pointer',
                    }}
                >
                    +{hiddenCount} more
                </button>
            )}
            {expanded && hiddenCount > 0 && (
                <button
                    onClick={() => setExpanded(false)}
                    style={{
                        padding: '2px 8px',
                        fontSize: 11,
                        backgroundColor: '#374151',
                        border: 'none',
                        borderRadius: 4,
                        color: '#9ca3af',
                        cursor: 'pointer',
                    }}
                >
                    Show less
                </button>
            )}
        </div>
    );
};

// =============================================================================
// AIRiskSummary Component
// =============================================================================

interface AIRiskSummaryProps {
    /** Capabilities to analyze */
    capabilities: Array<AICapabilityType | PermissionScope>;
    /** Show detailed breakdown */
    detailed?: boolean;
}

export const AIRiskSummary: React.FC<AIRiskSummaryProps> = ({
    capabilities,
    detailed = false,
}) => {
    // Calculate risk levels
    const riskCounts = { safe: 0, low: 0, medium: 0, high: 0 };
    capabilities.forEach(cap => {
        const info = CAPABILITY_INFO[cap];
        if (info) riskCounts[info.riskLevel]++;
    });

    // Determine overall risk
    let overallRisk: CapabilityInfo['riskLevel'] = 'safe';
    if (riskCounts.high > 0) overallRisk = 'high';
    else if (riskCounts.medium > 1) overallRisk = 'medium';
    else if (riskCounts.medium > 0 || riskCounts.low > 2) overallRisk = 'low';

    const riskLabels = {
        safe: 'Safe',
        low: 'Low Risk',
        medium: 'Medium Risk',
        high: 'High Risk',
    };

    return (
        <div style={{
            padding: 12,
            backgroundColor: `${getRiskColor(overallRisk)}10`,
            border: `1px solid ${getRiskColor(overallRisk)}30`,
            borderRadius: 8,
        }}>
            <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                marginBottom: detailed ? 8 : 0,
            }}>
                <div style={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    backgroundColor: getRiskColor(overallRisk),
                }} />
                <span style={{
                    fontSize: 14,
                    fontWeight: 600,
                    color: getRiskColor(overallRisk),
                }}>
                    {riskLabels[overallRisk]}
                </span>
                <span style={{ fontSize: 12, color: '#9ca3af' }}>
                    {capabilities.length} capabilities
                </span>
            </div>

            {detailed && (
                <div style={{
                    display: 'flex',
                    gap: 12,
                    marginTop: 8,
                    fontSize: 11,
                    color: '#d1d5db',
                }}>
                    {riskCounts.high > 0 && (
                        <span style={{ color: getRiskColor('high') }}>
                            {riskCounts.high} high risk
                        </span>
                    )}
                    {riskCounts.medium > 0 && (
                        <span style={{ color: getRiskColor('medium') }}>
                            {riskCounts.medium} medium
                        </span>
                    )}
                    {riskCounts.low > 0 && (
                        <span style={{ color: getRiskColor('low') }}>
                            {riskCounts.low} low
                        </span>
                    )}
                    {riskCounts.safe > 0 && (
                        <span style={{ color: getRiskColor('safe') }}>
                            {riskCounts.safe} safe
                        </span>
                    )}
                </div>
            )}
        </div>
    );
};

// Export capability info for use in other components
export { CAPABILITY_INFO, getRiskColor, getCategoryColor };
export type { CapabilityInfo };
