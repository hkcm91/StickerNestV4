/**
 * StickerNest v2 - Widget Consent Dialog
 * Dialog for requesting user consent when widgets attempt sensitive actions.
 * Shows what permissions the widget is requesting and allows approve/deny.
 *
 * This dialog is shown when:
 * - Third-party widgets request social actions (follow/unfollow)
 * - Widgets request data access beyond their declared permissions
 * - Widgets attempt to call external APIs
 */

import React, { useState, useCallback } from 'react';
import { SNIcon } from '../shared-ui/SNIcon';
import { SNIconButton } from '../shared-ui/SNIconButton';
import { SNButton } from '../shared-ui/SNButton';

export type ConsentActionType =
  | 'social:follow'
  | 'social:unfollow'
  | 'document:create'
  | 'document:update'
  | 'document:delete'
  | 'storage:write'
  | 'network:fetch'
  | 'canvas:modify';

export interface WidgetConsentRequest {
  /** Unique request ID for tracking */
  requestId: string;
  /** Widget instance ID */
  widgetInstanceId: string;
  /** Widget name for display */
  widgetName: string;
  /** Widget ID (e.g., 'third-party.my-widget') */
  widgetId: string;
  /** Type of action being requested */
  actionType: ConsentActionType;
  /** Human-readable description of the action */
  actionDescription: string;
  /** Additional details about the action */
  actionDetails?: Record<string, unknown>;
  /** Whether to allow "remember choice" option */
  allowRemember?: boolean;
}

interface WidgetConsentDialogProps {
  request: WidgetConsentRequest | null;
  onApprove: (requestId: string, remember: boolean) => void;
  onDeny: (requestId: string, remember: boolean) => void;
  onClose: () => void;
}

const ACTION_INFO: Record<ConsentActionType, {
  icon: string;
  title: string;
  riskLevel: 'low' | 'medium' | 'high';
  description: string;
}> = {
  'social:follow': {
    icon: 'user-plus',
    title: 'Follow User',
    riskLevel: 'low',
    description: 'This widget wants to follow a user on your behalf.',
  },
  'social:unfollow': {
    icon: 'user-minus',
    title: 'Unfollow User',
    riskLevel: 'low',
    description: 'This widget wants to unfollow a user on your behalf.',
  },
  'document:create': {
    icon: 'file-plus',
    title: 'Create Document',
    riskLevel: 'low',
    description: 'This widget wants to create a new document in your collection.',
  },
  'document:update': {
    icon: 'file-edit',
    title: 'Update Document',
    riskLevel: 'medium',
    description: 'This widget wants to modify an existing document.',
  },
  'document:delete': {
    icon: 'trash',
    title: 'Delete Document',
    riskLevel: 'high',
    description: 'This widget wants to permanently delete a document.',
  },
  'storage:write': {
    icon: 'database',
    title: 'Write Data',
    riskLevel: 'medium',
    description: 'This widget wants to store data on your account.',
  },
  'network:fetch': {
    icon: 'globe',
    title: 'External Network Request',
    riskLevel: 'medium',
    description: 'This widget wants to make a request to an external server.',
  },
  'canvas:modify': {
    icon: 'layout',
    title: 'Modify Canvas',
    riskLevel: 'medium',
    description: 'This widget wants to change canvas settings or content.',
  },
};

const RISK_COLORS = {
  low: { bg: 'rgba(16, 185, 129, 0.1)', border: 'rgba(16, 185, 129, 0.3)', text: '#10b981' },
  medium: { bg: 'rgba(245, 158, 11, 0.1)', border: 'rgba(245, 158, 11, 0.3)', text: '#f59e0b' },
  high: { bg: 'rgba(239, 68, 68, 0.1)', border: 'rgba(239, 68, 68, 0.3)', text: '#ef4444' },
};

export const WidgetConsentDialog: React.FC<WidgetConsentDialogProps> = ({
  request,
  onApprove,
  onDeny,
  onClose,
}) => {
  const [rememberChoice, setRememberChoice] = useState(false);

  const handleApprove = useCallback(() => {
    if (request) {
      onApprove(request.requestId, rememberChoice);
    }
    setRememberChoice(false);
  }, [request, rememberChoice, onApprove]);

  const handleDeny = useCallback(() => {
    if (request) {
      onDeny(request.requestId, rememberChoice);
    }
    setRememberChoice(false);
  }, [request, rememberChoice, onDeny]);

  const handleClose = useCallback(() => {
    // Closing without choice is equivalent to deny
    if (request) {
      onDeny(request.requestId, false);
    }
    setRememberChoice(false);
    onClose();
  }, [request, onDeny, onClose]);

  if (!request) return null;

  const actionInfo = ACTION_INFO[request.actionType] || {
    icon: 'alert-triangle',
    title: 'Unknown Action',
    riskLevel: 'high' as const,
    description: 'This widget is requesting an unknown permission.',
  };

  const riskColors = RISK_COLORS[actionInfo.riskLevel];
  const isThirdParty = !request.widgetId.startsWith('stickernest.');

  return (
    <div style={styles.overlay} onClick={handleClose}>
      <div style={styles.dialog} onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div style={styles.header}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <SNIcon name="shield" size="lg" />
            <h2 style={styles.title}>Permission Request</h2>
          </div>
          <SNIconButton
            icon="close"
            variant="ghost"
            size="sm"
            tooltip="Close"
            onClick={handleClose}
          />
        </div>

        {/* Content */}
        <div style={styles.content}>
          {/* Widget info */}
          <div style={styles.widgetInfo}>
            <div style={styles.widgetIcon}>
              <SNIcon name="puzzle" size="xl" />
            </div>
            <div>
              <div style={styles.widgetName}>{request.widgetName}</div>
              <div style={styles.widgetId}>{request.widgetId}</div>
              {isThirdParty && (
                <div style={styles.thirdPartyBadge}>
                  <SNIcon name="alert-circle" size="xs" />
                  Third-party widget
                </div>
              )}
            </div>
          </div>

          {/* Action being requested */}
          <div
            style={{
              ...styles.actionBox,
              background: riskColors.bg,
              borderColor: riskColors.border,
            }}
          >
            <div style={styles.actionHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <SNIcon name={actionInfo.icon as any} size="md" color={riskColors.text} />
                <span style={{ ...styles.actionTitle, color: riskColors.text }}>
                  {actionInfo.title}
                </span>
              </div>
              <span
                style={{
                  ...styles.riskBadge,
                  background: riskColors.bg,
                  color: riskColors.text,
                  borderColor: riskColors.border,
                }}
              >
                {actionInfo.riskLevel} risk
              </span>
            </div>
            <p style={styles.actionDescription}>
              {request.actionDescription || actionInfo.description}
            </p>

            {/* Action details */}
            {request.actionDetails && Object.keys(request.actionDetails).length > 0 && (
              <div style={styles.actionDetails}>
                {Object.entries(request.actionDetails).map(([key, value]) => (
                  <div key={key} style={styles.detailRow}>
                    <span style={styles.detailKey}>{key}:</span>
                    <span style={styles.detailValue}>
                      {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Warning for third-party widgets */}
          {isThirdParty && (
            <div style={styles.warningBox}>
              <SNIcon name="alert-triangle" size="sm" color="#f59e0b" />
              <span>
                This is a third-party widget. Only approve if you trust the source.
              </span>
            </div>
          )}

          {/* Remember choice checkbox */}
          {request.allowRemember !== false && (
            <label style={styles.rememberLabel}>
              <input
                type="checkbox"
                checked={rememberChoice}
                onChange={(e) => setRememberChoice(e.target.checked)}
                style={styles.checkbox}
              />
              Remember my choice for this widget
            </label>
          )}
        </div>

        {/* Footer */}
        <div style={styles.footer}>
          <SNButton variant="ghost" onClick={handleDeny}>
            Deny
          </SNButton>
          <SNButton
            variant="gradient"
            leftIcon="check"
            onClick={handleApprove}
          >
            Allow
          </SNButton>
        </div>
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
    background: 'var(--sn-bg-overlay, rgba(0, 0, 0, 0.7))',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10001, // Above other dialogs
    backdropFilter: 'blur(8px)',
    WebkitBackdropFilter: 'blur(8px)',
  },
  dialog: {
    background: 'var(--sn-glass-bg, rgba(15, 15, 36, 0.95))',
    borderRadius: 'var(--sn-radius-xl, 16px)',
    width: '90%',
    maxWidth: 440,
    maxHeight: '90vh',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5), 0 0 100px rgba(139, 92, 246, 0.1)',
    border: '1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.2))',
    backdropFilter: 'blur(20px)',
    WebkitBackdropFilter: 'blur(20px)',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '20px 24px',
    borderBottom: '1px solid var(--sn-border-primary, rgba(255, 255, 255, 0.1))',
    color: 'var(--sn-accent-primary, #8b5cf6)',
  },
  title: {
    margin: 0,
    color: 'var(--sn-text-primary, #f0f4f8)',
    fontSize: 'var(--sn-text-xl, 20px)',
    fontWeight: 600,
  },
  content: {
    padding: 24,
    flex: 1,
    overflow: 'auto',
  },
  widgetInfo: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
    marginBottom: 20,
    padding: 16,
    background: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    border: '1px solid rgba(255, 255, 255, 0.1)',
  },
  widgetIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    background: 'linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'white',
  },
  widgetName: {
    color: '#e2e8f0',
    fontSize: 16,
    fontWeight: 600,
    marginBottom: 2,
  },
  widgetId: {
    color: '#64748b',
    fontSize: 12,
    fontFamily: 'monospace',
  },
  thirdPartyBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
    padding: '2px 8px',
    background: 'rgba(245, 158, 11, 0.1)',
    border: '1px solid rgba(245, 158, 11, 0.3)',
    borderRadius: 4,
    color: '#f59e0b',
    fontSize: 10,
    fontWeight: 500,
  },
  actionBox: {
    padding: 16,
    borderRadius: 12,
    border: '1px solid',
    marginBottom: 16,
  },
  actionHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  actionTitle: {
    fontSize: 15,
    fontWeight: 600,
  },
  riskBadge: {
    padding: '4px 10px',
    borderRadius: 20,
    fontSize: 11,
    fontWeight: 500,
    border: '1px solid',
    textTransform: 'capitalize',
  },
  actionDescription: {
    color: '#94a3b8',
    fontSize: 13,
    lineHeight: 1.5,
    margin: 0,
  },
  actionDetails: {
    marginTop: 12,
    padding: 12,
    background: 'rgba(0, 0, 0, 0.2)',
    borderRadius: 8,
  },
  detailRow: {
    display: 'flex',
    gap: 8,
    marginBottom: 4,
    fontSize: 12,
  },
  detailKey: {
    color: '#64748b',
    fontWeight: 500,
  },
  detailValue: {
    color: '#e2e8f0',
    fontFamily: 'monospace',
    wordBreak: 'break-all',
  },
  warningBox: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '12px 14px',
    background: 'rgba(245, 158, 11, 0.1)',
    border: '1px solid rgba(245, 158, 11, 0.3)',
    borderRadius: 8,
    color: '#f59e0b',
    fontSize: 12,
    marginBottom: 16,
  },
  rememberLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    color: '#94a3b8',
    fontSize: 13,
    cursor: 'pointer',
  },
  checkbox: {
    width: 18,
    height: 18,
    accentColor: '#8b5cf6',
  },
  footer: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: 12,
    padding: '16px 24px',
    borderTop: '1px solid rgba(255, 255, 255, 0.1)',
  },
};

export default WidgetConsentDialog;
