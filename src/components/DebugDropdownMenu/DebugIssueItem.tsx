/**
 * StickerNest - DebugIssueItem
 * Individual issue row in the debug dropdown menu
 */

import React, { useState, useCallback } from 'react';
import type { ConnectionIssue } from '../../types/connectionStatus';
import { ISSUE_CODE_DESCRIPTIONS } from '../../types/connectionStatus';
import { SNIcon, type IconName } from '../../shared-ui/SNIcon';

export interface DebugIssueItemProps {
  /** The connection issue to display */
  issue: ConnectionIssue;
  /** Called when the issue is clicked */
  onClick?: (issue: ConnectionIssue) => void;
  /** Called when highlight port is requested */
  onHighlightPort?: (portId: string) => void;
}

const SEVERITY_CONFIG: Record<string, { icon: IconName; color: string; bgColor: string }> = {
  error: {
    icon: 'alertCircle',
    color: '#ef4444',
    bgColor: 'rgba(239, 68, 68, 0.1)',
  },
  warning: {
    icon: 'alertTriangle',
    color: '#f59e0b',
    bgColor: 'rgba(245, 158, 11, 0.1)',
  },
  info: {
    icon: 'info',
    color: '#3b82f6',
    bgColor: 'rgba(59, 130, 246, 0.1)',
  },
};

export const DebugIssueItem: React.FC<DebugIssueItemProps> = ({
  issue,
  onClick,
  onHighlightPort,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const config = SEVERITY_CONFIG[issue.severity] || SEVERITY_CONFIG.info;
  const description = ISSUE_CODE_DESCRIPTIONS[issue.code] || issue.message;

  const handleClick = useCallback(() => {
    setIsExpanded(!isExpanded);
    onClick?.(issue);
  }, [isExpanded, onClick, issue]);

  const handleHighlightPort = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (issue.portId) {
      onHighlightPort?.(issue.portId);
    }
  }, [issue.portId, onHighlightPort]);

  const containerStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    padding: '8px 12px',
    background: isExpanded ? config.bgColor : 'transparent',
    borderLeft: `3px solid ${config.color}`,
    cursor: 'pointer',
    transition: 'background 0.15s ease',
  };

  const headerStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 8,
  };

  const iconStyle: React.CSSProperties = {
    flexShrink: 0,
    marginTop: 2,
  };

  const contentStyle: React.CSSProperties = {
    flex: 1,
    minWidth: 0,
  };

  const codeStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  };

  const codeBadgeStyle: React.CSSProperties = {
    fontSize: 10,
    fontWeight: 600,
    fontFamily: 'monospace',
    color: config.color,
    textTransform: 'uppercase',
  };

  const severityBadgeStyle: React.CSSProperties = {
    fontSize: 9,
    padding: '1px 4px',
    borderRadius: 4,
    background: config.bgColor,
    color: config.color,
    textTransform: 'uppercase',
    fontWeight: 500,
  };

  const messageStyle: React.CSSProperties = {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.8)',
    lineHeight: 1.4,
  };

  const detailsStyle: React.CSSProperties = {
    marginTop: 8,
    paddingTop: 8,
    borderTop: '1px solid rgba(255, 255, 255, 0.1)',
  };

  const portStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.6)',
    marginBottom: 6,
  };

  const portButtonStyle: React.CSSProperties = {
    padding: '2px 6px',
    background: 'rgba(139, 92, 246, 0.2)',
    border: 'none',
    borderRadius: 4,
    color: '#8b5cf6',
    fontSize: 10,
    cursor: 'pointer',
  };

  const suggestionStyle: React.CSSProperties = {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.5)',
    fontStyle: 'italic',
    marginTop: 6,
  };

  return (
    <div
      style={containerStyle}
      onClick={handleClick}
      onMouseEnter={(e) => {
        if (!isExpanded) e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)';
      }}
      onMouseLeave={(e) => {
        if (!isExpanded) e.currentTarget.style.background = 'transparent';
      }}
    >
      <div style={headerStyle}>
        <SNIcon
          name={config.icon}
          size={14}
          style={{ ...iconStyle, color: config.color }}
        />
        <div style={contentStyle}>
          <div style={codeStyle}>
            <span style={codeBadgeStyle}>{issue.code}</span>
            <span style={severityBadgeStyle}>{issue.severity}</span>
          </div>
          <div style={messageStyle}>{issue.message}</div>
        </div>
        <SNIcon
          name={isExpanded ? 'chevronUp' : 'chevronDown'}
          size={12}
          style={{ color: 'rgba(255, 255, 255, 0.4)' }}
        />
      </div>

      {isExpanded && (
        <div style={detailsStyle}>
          {issue.portId && (
            <div style={portStyle}>
              <span>Port:</span>
              <button style={portButtonStyle} onClick={handleHighlightPort}>
                {issue.portId}
              </button>
            </div>
          )}

          <div style={{ fontSize: 11, color: 'rgba(255, 255, 255, 0.7)', marginBottom: 6 }}>
            {description}
          </div>

          {issue.suggestion && (
            <div style={suggestionStyle}>
              <strong>Suggested:</strong> {issue.suggestion}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default DebugIssueItem;
