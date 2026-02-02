/**
 * StickerNest - Connection Context Menu
 *
 * Context menu shown when right-clicking on a pipeline connection.
 * Provides actions for managing the connection.
 */

import React, { useEffect, useRef, useCallback } from 'react';
import { SNIcon } from '../../../shared-ui/SNIcon';
import { theme } from '../../theme';
import type { PipelineConnection, Pipeline } from '../../../types/domain';

export interface ConnectionContextMenuProps {
  /** The connection to show menu for */
  connection: PipelineConnection;
  /** Pipeline containing the connection */
  pipeline: Pipeline;
  /** Position to show menu at */
  position: { x: number; y: number };
  /** Called when menu should close */
  onClose: () => void;
  /** Called when delete is clicked */
  onDelete: (connectionId: string) => void;
  /** Called when enable/disable is toggled */
  onToggleEnabled: (connectionId: string, enabled: boolean) => void;
  /** Called when inspect is clicked */
  onInspect?: (connectionId: string) => void;
  /** Called when copy info is clicked */
  onCopyInfo?: (connectionId: string) => void;
}

export const ConnectionContextMenu: React.FC<ConnectionContextMenuProps> = ({
  connection,
  pipeline,
  position,
  onClose,
  onDelete,
  onToggleEnabled,
  onInspect,
  onCopyInfo,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);

  // Close on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  // Adjust position to stay within viewport
  useEffect(() => {
    if (!menuRef.current) return;

    const rect = menuRef.current.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    if (rect.right > viewportWidth) {
      menuRef.current.style.left = `${viewportWidth - rect.width - 16}px`;
    }
    if (rect.bottom > viewportHeight) {
      menuRef.current.style.top = `${viewportHeight - rect.height - 16}px`;
    }
  }, [position]);

  // Find source and target node info
  const fromNode = pipeline.nodes.find(n => n.id === connection.from.nodeId);
  const toNode = pipeline.nodes.find(n => n.id === connection.to.nodeId);
  const isEnabled = connection.enabled !== false;

  const handleDelete = useCallback(() => {
    onDelete(connection.id);
    onClose();
  }, [connection.id, onDelete, onClose]);

  const handleToggleEnabled = useCallback(() => {
    onToggleEnabled(connection.id, !isEnabled);
    onClose();
  }, [connection.id, isEnabled, onToggleEnabled, onClose]);

  const handleInspect = useCallback(() => {
    onInspect?.(connection.id);
    onClose();
  }, [connection.id, onInspect, onClose]);

  const handleCopyInfo = useCallback(async () => {
    const info = {
      id: connection.id,
      from: {
        nodeId: connection.from.nodeId,
        nodeName: fromNode?.label || connection.from.nodeId,
        portName: connection.from.portName,
      },
      to: {
        nodeId: connection.to.nodeId,
        nodeName: toNode?.label || connection.to.nodeId,
        portName: connection.to.portName,
      },
      enabled: isEnabled,
    };

    try {
      await navigator.clipboard.writeText(JSON.stringify(info, null, 2));
      onCopyInfo?.(connection.id);
    } catch (err) {
      console.error('Failed to copy connection info:', err);
    }
    onClose();
  }, [connection, fromNode, toNode, isEnabled, onCopyInfo, onClose]);

  return (
    <div
      ref={menuRef}
      style={{
        position: 'fixed',
        left: position.x,
        top: position.y,
        zIndex: 10000,
        minWidth: 200,
        background: theme.bg.secondary,
        border: `1px solid ${theme.border}`,
        borderRadius: 8,
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
        overflow: 'hidden',
        animation: 'fadeIn 0.1s ease-out',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '10px 12px',
          borderBottom: `1px solid ${theme.border}`,
          background: theme.bg.tertiary,
        }}
      >
        <div
          style={{
            fontSize: 11,
            fontWeight: 600,
            color: theme.text.secondary,
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
            marginBottom: 4,
          }}
        >
          Connection
        </div>
        <div
          style={{
            fontSize: 12,
            color: theme.text.primary,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <span style={{ color: theme.accentPurple }}>
            {connection.from.portName}
          </span>
          <SNIcon name="arrowRight" size="xs" style={{ color: theme.text.tertiary }} />
          <span style={{ color: theme.accentPurple }}>
            {connection.to.portName}
          </span>
        </div>
      </div>

      {/* Menu Items */}
      <div style={{ padding: '4px 0' }}>
        {/* Toggle Enabled/Disabled */}
        <MenuItem
          icon={isEnabled ? 'eyeOff' : 'eye'}
          label={isEnabled ? 'Disable Connection' : 'Enable Connection'}
          onClick={handleToggleEnabled}
          shortcut="E"
        />

        {/* Inspect */}
        {onInspect && (
          <MenuItem
            icon="info"
            label="Inspect Connection"
            onClick={handleInspect}
          />
        )}

        {/* Copy Info */}
        <MenuItem
          icon="copy"
          label="Copy Connection Info"
          onClick={handleCopyInfo}
        />

        {/* Divider */}
        <div
          style={{
            height: 1,
            background: theme.border,
            margin: '4px 0',
          }}
        />

        {/* Delete */}
        <MenuItem
          icon="trash2"
          label="Delete Connection"
          onClick={handleDelete}
          shortcut="Del"
          destructive
        />
      </div>

      {/* Footer with connection details */}
      <div
        style={{
          padding: '8px 12px',
          borderTop: `1px solid ${theme.border}`,
          background: theme.bg.tertiary,
          fontSize: 10,
          color: theme.text.tertiary,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
          <span>From:</span>
          <span style={{ color: theme.text.secondary }}>
            {fromNode?.label || connection.from.nodeId}
          </span>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>To:</span>
          <span style={{ color: theme.text.secondary }}>
            {toNode?.label || connection.to.nodeId}
          </span>
        </div>
      </div>

      {/* CSS for fade-in animation */}
      <style>
        {`
          @keyframes fadeIn {
            from {
              opacity: 0;
              transform: scale(0.95);
            }
            to {
              opacity: 1;
              transform: scale(1);
            }
          }
        `}
      </style>
    </div>
  );
};

// Menu Item Component
interface MenuItemProps {
  icon: string;
  label: string;
  onClick: () => void;
  shortcut?: string;
  destructive?: boolean;
  disabled?: boolean;
}

const MenuItem: React.FC<MenuItemProps> = ({
  icon,
  label,
  onClick,
  shortcut,
  destructive,
  disabled,
}) => {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        width: '100%',
        padding: '8px 12px',
        background: 'transparent',
        border: 'none',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.5 : 1,
        transition: 'background 0.1s',
      }}
      onMouseEnter={(e) => {
        if (!disabled) {
          e.currentTarget.style.background = destructive
            ? 'rgba(239, 68, 68, 0.1)'
            : theme.bg.tertiary;
        }
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = 'transparent';
      }}
    >
      <SNIcon
        name={icon as any}
        size="sm"
        style={{
          color: destructive ? '#EF4444' : theme.text.secondary,
        }}
      />
      <span
        style={{
          flex: 1,
          fontSize: 12,
          color: destructive ? '#EF4444' : theme.text.primary,
          textAlign: 'left',
        }}
      >
        {label}
      </span>
      {shortcut && (
        <span
          style={{
            fontSize: 10,
            color: theme.text.tertiary,
            padding: '2px 6px',
            background: theme.bg.primary,
            borderRadius: 4,
          }}
        >
          {shortcut}
        </span>
      )}
    </button>
  );
};

export default ConnectionContextMenu;
