/**
 * StickerNest Widget Lab - AI Trust Settings
 *
 * Settings panel for managing AI permission preferences, trusted/blocked
 * users, and custom permission rules.
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
    PermissionManager,
    PermissionPreferences,
    PermissionRule,
    PermissionScope
} from '../../../../runtime/PermissionManager';

interface AITrustSettingsProps {
    /** Optional CSS class */
    className?: string;
}

type SettingsTab = 'general' | 'trusted' | 'blocked' | 'rules';

const SCOPE_OPTIONS: { value: PermissionScope; label: string }[] = [
    { value: 'event', label: 'Events' },
    { value: 'data', label: 'Data Access' },
    { value: 'widget-control', label: 'Widget Control' },
    { value: 'canvas-access', label: 'Canvas Access' },
    { value: 'pipeline', label: 'Pipeline' },
    { value: 'all', label: 'Full Access' }
];

/**
 * User list item component
 */
const UserListItem: React.FC<{
    userId: string;
    onRemove: (id: string) => void;
    type: 'trusted' | 'blocked';
}> = ({ userId, onRemove, type }) => (
    <div style={styles.userItem}>
        <div style={styles.userAvatar}>
            {userId[0].toUpperCase()}
        </div>
        <span style={styles.userId}>{userId}</span>
        <button
            style={styles.removeButton}
            onClick={() => onRemove(userId)}
            title={type === 'trusted' ? 'Remove from trusted' : 'Unblock'}
        >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
        </button>
    </div>
);

/**
 * Rule card component
 */
const RuleCard: React.FC<{
    rule: PermissionRule;
    onToggle: (id: string) => void;
    onDelete: (id: string) => void;
}> = ({ rule, onToggle, onDelete }) => (
    <div style={{
        ...styles.ruleCard,
        opacity: rule.enabled ? 1 : 0.6
    }}>
        <div style={styles.ruleHeader}>
            <label style={styles.ruleToggle}>
                <input
                    type="checkbox"
                    checked={rule.enabled}
                    onChange={() => onToggle(rule.id)}
                />
                <span style={styles.ruleName}>{rule.name}</span>
            </label>
            <div style={styles.ruleActions}>
                <span style={{
                    ...styles.actionBadge,
                    backgroundColor: rule.action === 'allow' ? '#22c55e' :
                        rule.action === 'deny' ? '#ef4444' : '#f59e0b',
                    color: 'white'
                }}>
                    {rule.action.toUpperCase()}
                </span>
                <button
                    style={styles.deleteButton}
                    onClick={() => onDelete(rule.id)}
                    title="Delete rule"
                >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    </svg>
                </button>
            </div>
        </div>
        {rule.description && (
            <p style={styles.ruleDescription}>{rule.description}</p>
        )}
        <div style={styles.ruleConditions}>
            {rule.conditions.scopes && rule.conditions.scopes.length > 0 && (
                <span style={styles.conditionTag}>
                    Scopes: {rule.conditions.scopes.join(', ')}
                </span>
            )}
            {rule.conditions.eventTypes && rule.conditions.eventTypes.length > 0 && (
                <span style={styles.conditionTag}>
                    Events: {rule.conditions.eventTypes.join(', ')}
                </span>
            )}
            {rule.conditions.sameCanvas && (
                <span style={styles.conditionTag}>Same canvas only</span>
            )}
            {rule.conditions.isCollaborator && (
                <span style={styles.conditionTag}>Collaborators only</span>
            )}
        </div>
    </div>
);

/**
 * New rule form component
 */
const NewRuleForm: React.FC<{
    onSubmit: (rule: Omit<PermissionRule, 'id' | 'createdAt'>) => void;
    onCancel: () => void;
}> = ({ onSubmit, onCancel }) => {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [action, setAction] = useState<'allow' | 'deny' | 'prompt'>('allow');
    const [scopes, setScopes] = useState<PermissionScope[]>([]);
    const [sameCanvas, setSameCanvas] = useState(false);
    const [isCollaborator, setIsCollaborator] = useState(false);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim()) return;

        onSubmit({
            name: name.trim(),
            description: description.trim() || undefined,
            enabled: true,
            priority: 0,
            action,
            conditions: {
                scopes: scopes.length > 0 ? scopes : undefined,
                sameCanvas: sameCanvas || undefined,
                isCollaborator: isCollaborator || undefined
            }
        });
    };

    const toggleScope = (scope: PermissionScope) => {
        setScopes(prev =>
            prev.includes(scope)
                ? prev.filter(s => s !== scope)
                : [...prev, scope]
        );
    };

    return (
        <form style={styles.ruleForm} onSubmit={handleSubmit}>
            <h4 style={styles.formTitle}>Create New Rule</h4>

            <div style={styles.formGroup}>
                <label style={styles.formLabel}>Rule Name *</label>
                <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="e.g., Allow collaborator events"
                    style={styles.formInput}
                    required
                />
            </div>

            <div style={styles.formGroup}>
                <label style={styles.formLabel}>Description</label>
                <input
                    type="text"
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    placeholder="Optional description"
                    style={styles.formInput}
                />
            </div>

            <div style={styles.formGroup}>
                <label style={styles.formLabel}>Action</label>
                <div style={styles.actionButtons}>
                    {(['allow', 'deny', 'prompt'] as const).map(a => (
                        <button
                            key={a}
                            type="button"
                            style={{
                                ...styles.actionButton,
                                backgroundColor: action === a ?
                                    (a === 'allow' ? '#22c55e' : a === 'deny' ? '#ef4444' : '#f59e0b') :
                                    '#374151',
                                color: action === a ? 'white' : '#d1d5db'
                            }}
                            onClick={() => setAction(a)}
                        >
                            {a.charAt(0).toUpperCase() + a.slice(1)}
                        </button>
                    ))}
                </div>
            </div>

            <div style={styles.formGroup}>
                <label style={styles.formLabel}>Apply to Scopes</label>
                <div style={styles.scopeCheckboxes}>
                    {SCOPE_OPTIONS.map(opt => (
                        <label key={opt.value} style={styles.scopeCheckbox}>
                            <input
                                type="checkbox"
                                checked={scopes.includes(opt.value)}
                                onChange={() => toggleScope(opt.value)}
                            />
                            {opt.label}
                        </label>
                    ))}
                </div>
            </div>

            <div style={styles.formGroup}>
                <label style={styles.formLabel}>Additional Conditions</label>
                <label style={styles.checkbox}>
                    <input
                        type="checkbox"
                        checked={sameCanvas}
                        onChange={e => setSameCanvas(e.target.checked)}
                    />
                    Only apply when on same canvas
                </label>
                <label style={styles.checkbox}>
                    <input
                        type="checkbox"
                        checked={isCollaborator}
                        onChange={e => setIsCollaborator(e.target.checked)}
                    />
                    Only apply to collaborators
                </label>
            </div>

            <div style={styles.formActions}>
                <button type="button" style={styles.cancelButton} onClick={onCancel}>
                    Cancel
                </button>
                <button type="submit" style={styles.submitButton}>
                    Create Rule
                </button>
            </div>
        </form>
    );
};

export const AITrustSettings: React.FC<AITrustSettingsProps> = ({ className }) => {
    const [activeTab, setActiveTab] = useState<SettingsTab>('general');
    const [preferences, setPreferences] = useState<PermissionPreferences | null>(null);
    const [rules, setRules] = useState<PermissionRule[]>([]);
    const [newUserId, setNewUserId] = useState('');
    const [showNewRuleForm, setShowNewRuleForm] = useState(false);

    // Load data
    const loadData = useCallback(() => {
        setPreferences(PermissionManager.getPreferences());
        setRules(PermissionManager.getRules());
    }, []);

    useEffect(() => {
        loadData();
    }, [loadData]);

    // Preference handlers
    const updatePreference = <K extends keyof PermissionPreferences>(
        key: K,
        value: PermissionPreferences[K]
    ) => {
        PermissionManager.updatePreferences({ [key]: value });
        setPreferences(PermissionManager.getPreferences());
    };

    // Trust/Block handlers
    const addTrustedUser = () => {
        if (!newUserId.trim()) return;
        PermissionManager.trustUser(newUserId.trim());
        setNewUserId('');
        loadData();
    };

    const removeTrustedUser = (userId: string) => {
        PermissionManager.untrustUser(userId);
        loadData();
    };

    const addBlockedUser = () => {
        if (!newUserId.trim()) return;
        PermissionManager.blockUser(newUserId.trim());
        setNewUserId('');
        loadData();
    };

    const removeBlockedUser = (userId: string) => {
        PermissionManager.unblockUser(userId);
        loadData();
    };

    // Rule handlers
    const addRule = (rule: Omit<PermissionRule, 'id' | 'createdAt'>) => {
        PermissionManager.addRule(rule);
        setShowNewRuleForm(false);
        loadData();
    };

    const toggleRule = (ruleId: string) => {
        const rule = rules.find(r => r.id === ruleId);
        if (rule) {
            PermissionManager.updateRule(ruleId, { enabled: !rule.enabled });
            loadData();
        }
    };

    const deleteRule = (ruleId: string) => {
        if (confirm('Delete this rule?')) {
            PermissionManager.removeRule(ruleId);
            loadData();
        }
    };

    if (!preferences) return null;

    return (
        <div style={styles.container} className={className}>
            {/* Header */}
            <div style={styles.header}>
                <h3 style={styles.title}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="12" cy="12" r="3" />
                        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
                    </svg>
                    AI Trust Settings
                </h3>
            </div>

            {/* Tabs */}
            <div style={styles.tabs}>
                {(['general', 'trusted', 'blocked', 'rules'] as const).map(tab => (
                    <button
                        key={tab}
                        style={{
                            ...styles.tab,
                            ...(activeTab === tab ? styles.tabActive : {})
                        }}
                        onClick={() => setActiveTab(tab)}
                    >
                        {tab.charAt(0).toUpperCase() + tab.slice(1)}
                        {tab === 'trusted' && preferences.trustedUsers.length > 0 && (
                            <span style={styles.tabBadge}>{preferences.trustedUsers.length}</span>
                        )}
                        {tab === 'blocked' && preferences.blockedUsers.length > 0 && (
                            <span style={styles.tabBadge}>{preferences.blockedUsers.length}</span>
                        )}
                    </button>
                ))}
            </div>

            {/* Content */}
            <div style={styles.content}>
                {/* General Settings */}
                {activeTab === 'general' && (
                    <div style={styles.settingsSection}>
                        <div style={styles.settingGroup}>
                            <label style={styles.settingLabel}>Default action for unknown requests</label>
                            <select
                                style={styles.select}
                                value={preferences.defaultAction}
                                onChange={e => updatePreference('defaultAction', e.target.value as 'prompt' | 'deny')}
                            >
                                <option value="prompt">Prompt me to decide</option>
                                <option value="deny">Deny automatically</option>
                            </select>
                            <p style={styles.settingHelp}>
                                What to do when a permission request doesn't match any rules
                            </p>
                        </div>

                        <div style={styles.settingGroup}>
                            <label style={styles.toggleSetting}>
                                <input
                                    type="checkbox"
                                    checked={preferences.autoApproveCollaborators}
                                    onChange={e => updatePreference('autoApproveCollaborators', e.target.checked)}
                                />
                                <div>
                                    <span style={styles.settingLabel}>Auto-approve collaborators</span>
                                    <p style={styles.settingHelp}>
                                        Automatically approve requests from people you're collaborating with
                                    </p>
                                </div>
                            </label>
                        </div>

                        <div style={styles.settingGroup}>
                            <label style={styles.toggleSetting}>
                                <input
                                    type="checkbox"
                                    checked={preferences.autoApproveSameCanvas}
                                    onChange={e => updatePreference('autoApproveSameCanvas', e.target.checked)}
                                />
                                <div>
                                    <span style={styles.settingLabel}>Auto-approve same canvas</span>
                                    <p style={styles.settingHelp}>
                                        Automatically approve requests from widgets on the same canvas
                                    </p>
                                </div>
                            </label>
                        </div>

                        <div style={styles.settingGroup}>
                            <label style={styles.toggleSetting}>
                                <input
                                    type="checkbox"
                                    checked={preferences.showNotifications}
                                    onChange={e => updatePreference('showNotifications', e.target.checked)}
                                />
                                <div>
                                    <span style={styles.settingLabel}>Show notifications</span>
                                    <p style={styles.settingHelp}>
                                        Display notifications for new permission requests
                                    </p>
                                </div>
                            </label>
                        </div>

                        <div style={styles.settingGroup}>
                            <label style={styles.settingLabel}>Request timeout</label>
                            <select
                                style={styles.select}
                                value={preferences.requestTimeout ?? 'never'}
                                onChange={e => updatePreference(
                                    'requestTimeout',
                                    e.target.value === 'never' ? null : Number(e.target.value)
                                )}
                            >
                                <option value="60000">1 minute</option>
                                <option value="300000">5 minutes</option>
                                <option value="900000">15 minutes</option>
                                <option value="3600000">1 hour</option>
                                <option value="never">Never expire</option>
                            </select>
                            <p style={styles.settingHelp}>
                                Automatically deny requests after this timeout
                            </p>
                        </div>

                        <div style={styles.dangerZone}>
                            <h4 style={styles.dangerTitle}>Danger Zone</h4>
                            <button
                                style={styles.dangerButton}
                                onClick={() => {
                                    if (confirm('Reset all permission settings to defaults?')) {
                                        PermissionManager.resetPreferences();
                                        loadData();
                                    }
                                }}
                            >
                                Reset to Defaults
                            </button>
                        </div>
                    </div>
                )}

                {/* Trusted Users */}
                {activeTab === 'trusted' && (
                    <div style={styles.userListSection}>
                        <p style={styles.sectionDescription}>
                            Trusted users will have their permission requests automatically approved.
                        </p>

                        <div style={styles.addUserForm}>
                            <input
                                type="text"
                                value={newUserId}
                                onChange={e => setNewUserId(e.target.value)}
                                placeholder="Enter user ID to trust"
                                style={styles.userInput}
                            />
                            <button style={styles.addButton} onClick={addTrustedUser}>
                                Add
                            </button>
                        </div>

                        <div style={styles.userList}>
                            {preferences.trustedUsers.length === 0 ? (
                                <div style={styles.emptyState}>
                                    <p>No trusted users yet</p>
                                </div>
                            ) : (
                                preferences.trustedUsers.map(userId => (
                                    <UserListItem
                                        key={userId}
                                        userId={userId}
                                        type="trusted"
                                        onRemove={removeTrustedUser}
                                    />
                                ))
                            )}
                        </div>
                    </div>
                )}

                {/* Blocked Users */}
                {activeTab === 'blocked' && (
                    <div style={styles.userListSection}>
                        <p style={styles.sectionDescription}>
                            Blocked users cannot send you any events or data. Their requests are automatically denied.
                        </p>

                        <div style={styles.addUserForm}>
                            <input
                                type="text"
                                value={newUserId}
                                onChange={e => setNewUserId(e.target.value)}
                                placeholder="Enter user ID to block"
                                style={styles.userInput}
                            />
                            <button style={styles.blockButton} onClick={addBlockedUser}>
                                Block
                            </button>
                        </div>

                        <div style={styles.userList}>
                            {preferences.blockedUsers.length === 0 ? (
                                <div style={styles.emptyState}>
                                    <p>No blocked users</p>
                                </div>
                            ) : (
                                preferences.blockedUsers.map(userId => (
                                    <UserListItem
                                        key={userId}
                                        userId={userId}
                                        type="blocked"
                                        onRemove={removeBlockedUser}
                                    />
                                ))
                            )}
                        </div>
                    </div>
                )}

                {/* Rules */}
                {activeTab === 'rules' && (
                    <div style={styles.rulesSection}>
                        <p style={styles.sectionDescription}>
                            Create custom rules to automatically handle permission requests.
                            Rules are evaluated in priority order.
                        </p>

                        {!showNewRuleForm ? (
                            <button
                                style={styles.newRuleButton}
                                onClick={() => setShowNewRuleForm(true)}
                            >
                                + Create New Rule
                            </button>
                        ) : (
                            <NewRuleForm
                                onSubmit={addRule}
                                onCancel={() => setShowNewRuleForm(false)}
                            />
                        )}

                        <div style={styles.rulesList}>
                            {rules.length === 0 ? (
                                <div style={styles.emptyState}>
                                    <p>No custom rules defined</p>
                                </div>
                            ) : (
                                rules.map(rule => (
                                    <RuleCard
                                        key={rule.id}
                                        rule={rule}
                                        onToggle={toggleRule}
                                        onDelete={deleteRule}
                                    />
                                ))
                            )}
                        </div>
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
        padding: '16px',
        borderBottom: '1px solid #374151'
    },
    title: {
        margin: 0,
        fontSize: '16px',
        fontWeight: 600,
        display: 'flex',
        alignItems: 'center',
        gap: '8px'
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
        marginBottom: '-1px',
        display: 'flex',
        alignItems: 'center',
        gap: '6px'
    },
    tabActive: {
        color: '#60a5fa',
        borderBottomColor: '#60a5fa'
    },
    tabBadge: {
        backgroundColor: '#374151',
        color: '#d1d5db',
        fontSize: '11px',
        padding: '1px 6px',
        borderRadius: '8px'
    },
    content: {
        flex: 1,
        overflow: 'auto',
        padding: '16px'
    },
    settingsSection: {
        display: 'flex',
        flexDirection: 'column',
        gap: '20px'
    },
    settingGroup: {
        display: 'flex',
        flexDirection: 'column',
        gap: '8px'
    },
    settingLabel: {
        fontSize: '14px',
        fontWeight: 500,
        color: '#f9fafb'
    },
    settingHelp: {
        fontSize: '12px',
        color: '#9ca3af',
        margin: 0
    },
    toggleSetting: {
        display: 'flex',
        alignItems: 'flex-start',
        gap: '12px',
        cursor: 'pointer'
    },
    select: {
        backgroundColor: '#374151',
        border: '1px solid #4b5563',
        borderRadius: '6px',
        padding: '8px 12px',
        color: '#f9fafb',
        fontSize: '14px',
        width: '200px'
    },
    dangerZone: {
        marginTop: '20px',
        paddingTop: '20px',
        borderTop: '1px solid #374151'
    },
    dangerTitle: {
        margin: '0 0 12px 0',
        fontSize: '14px',
        fontWeight: 500,
        color: '#ef4444'
    },
    dangerButton: {
        padding: '8px 16px',
        borderRadius: '6px',
        fontSize: '14px',
        backgroundColor: 'transparent',
        border: '1px solid #dc2626',
        color: '#dc2626',
        cursor: 'pointer'
    },
    userListSection: {
        display: 'flex',
        flexDirection: 'column',
        gap: '16px'
    },
    sectionDescription: {
        fontSize: '13px',
        color: '#9ca3af',
        margin: 0
    },
    addUserForm: {
        display: 'flex',
        gap: '8px'
    },
    userInput: {
        flex: 1,
        backgroundColor: '#374151',
        border: '1px solid #4b5563',
        borderRadius: '6px',
        padding: '8px 12px',
        color: '#f9fafb',
        fontSize: '14px'
    },
    addButton: {
        padding: '8px 16px',
        borderRadius: '6px',
        fontSize: '14px',
        backgroundColor: '#22c55e',
        border: 'none',
        color: 'white',
        cursor: 'pointer'
    },
    blockButton: {
        padding: '8px 16px',
        borderRadius: '6px',
        fontSize: '14px',
        backgroundColor: '#dc2626',
        border: 'none',
        color: 'white',
        cursor: 'pointer'
    },
    userList: {
        display: 'flex',
        flexDirection: 'column',
        gap: '8px'
    },
    userItem: {
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        padding: '12px',
        backgroundColor: '#111827',
        borderRadius: '6px'
    },
    userAvatar: {
        width: '36px',
        height: '36px',
        borderRadius: '50%',
        backgroundColor: '#4f46e5',
        color: 'white',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '14px',
        fontWeight: 600
    },
    userId: {
        flex: 1,
        fontSize: '14px'
    },
    removeButton: {
        padding: '4px',
        background: 'none',
        border: 'none',
        color: '#9ca3af',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
    },
    rulesSection: {
        display: 'flex',
        flexDirection: 'column',
        gap: '16px'
    },
    newRuleButton: {
        padding: '10px 16px',
        borderRadius: '6px',
        fontSize: '14px',
        backgroundColor: '#374151',
        border: '1px dashed #6b7280',
        color: '#d1d5db',
        cursor: 'pointer',
        textAlign: 'center'
    },
    ruleForm: {
        backgroundColor: '#111827',
        borderRadius: '8px',
        padding: '16px',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px'
    },
    formTitle: {
        margin: 0,
        fontSize: '14px',
        fontWeight: 600
    },
    formGroup: {
        display: 'flex',
        flexDirection: 'column',
        gap: '8px'
    },
    formLabel: {
        fontSize: '13px',
        color: '#d1d5db'
    },
    formInput: {
        backgroundColor: '#374151',
        border: '1px solid #4b5563',
        borderRadius: '6px',
        padding: '8px 12px',
        color: '#f9fafb',
        fontSize: '14px'
    },
    actionButtons: {
        display: 'flex',
        gap: '8px'
    },
    actionButton: {
        padding: '6px 12px',
        borderRadius: '4px',
        fontSize: '13px',
        border: 'none',
        cursor: 'pointer'
    },
    scopeCheckboxes: {
        display: 'grid',
        gridTemplateColumns: 'repeat(2, 1fr)',
        gap: '8px'
    },
    scopeCheckbox: {
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        fontSize: '13px',
        color: '#d1d5db',
        cursor: 'pointer'
    },
    checkbox: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        fontSize: '13px',
        color: '#d1d5db',
        cursor: 'pointer'
    },
    formActions: {
        display: 'flex',
        justifyContent: 'flex-end',
        gap: '8px',
        marginTop: '8px'
    },
    cancelButton: {
        padding: '8px 16px',
        borderRadius: '6px',
        fontSize: '14px',
        backgroundColor: '#374151',
        border: 'none',
        color: '#d1d5db',
        cursor: 'pointer'
    },
    submitButton: {
        padding: '8px 16px',
        borderRadius: '6px',
        fontSize: '14px',
        backgroundColor: '#60a5fa',
        border: 'none',
        color: 'white',
        cursor: 'pointer'
    },
    rulesList: {
        display: 'flex',
        flexDirection: 'column',
        gap: '12px'
    },
    ruleCard: {
        backgroundColor: '#111827',
        borderRadius: '8px',
        padding: '16px'
    },
    ruleHeader: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between'
    },
    ruleToggle: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        cursor: 'pointer'
    },
    ruleName: {
        fontSize: '14px',
        fontWeight: 500
    },
    ruleActions: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px'
    },
    actionBadge: {
        fontSize: '11px',
        fontWeight: 600,
        padding: '2px 8px',
        borderRadius: '4px'
    },
    deleteButton: {
        padding: '4px',
        background: 'none',
        border: 'none',
        color: '#9ca3af',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
    },
    ruleDescription: {
        fontSize: '13px',
        color: '#9ca3af',
        margin: '8px 0 0 0'
    },
    ruleConditions: {
        display: 'flex',
        flexWrap: 'wrap',
        gap: '6px',
        marginTop: '12px'
    },
    conditionTag: {
        fontSize: '11px',
        backgroundColor: '#374151',
        padding: '3px 8px',
        borderRadius: '4px',
        color: '#d1d5db'
    },
    emptyState: {
        textAlign: 'center',
        padding: '32px',
        color: '#9ca3af'
    }
};

export default AITrustSettings;
