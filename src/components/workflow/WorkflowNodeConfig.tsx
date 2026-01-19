/**
 * StickerNest v2 - Workflow Node Config Panel
 *
 * Configuration panel for editing selected node properties.
 */

import React, { useState, useEffect } from 'react';
import { useWorkflowStore } from '../../state/useWorkflowStore';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNIconButton } from '../../shared-ui/SNIconButton';
import type { WorkflowNode, WorkflowNodeConfig as ConfigType } from '../../types/workflow';

// ============================================================================
// Types
// ============================================================================

interface WorkflowNodeConfigProps {
  node: WorkflowNode;
  onClose: () => void;
}

// ============================================================================
// Component
// ============================================================================

export const WorkflowNodeConfig: React.FC<WorkflowNodeConfigProps> = ({ node, onClose }) => {
  const [localConfig, setLocalConfig] = useState<ConfigType>(node.config);
  const [localLabel, setLocalLabel] = useState(node.label);
  const [localDescription, setLocalDescription] = useState(node.description || '');
  const [localNotes, setLocalNotes] = useState(node.notes || '');

  const updateNode = useWorkflowStore((s) => s.updateNode);
  const updateNodeConfig = useWorkflowStore((s) => s.updateNodeConfig);
  const removeNode = useWorkflowStore((s) => s.removeNode);
  const duplicateNode = useWorkflowStore((s) => s.duplicateNode);

  // Sync when node changes
  useEffect(() => {
    setLocalConfig(node.config);
    setLocalLabel(node.label);
    setLocalDescription(node.description || '');
    setLocalNotes(node.notes || '');
  }, [node.id, node.config, node.label, node.description, node.notes]);

  // Save config changes
  const handleConfigChange = (key: string, value: unknown) => {
    const newConfig = { ...localConfig, [key]: value };
    setLocalConfig(newConfig);
    updateNodeConfig(node.id, { [key]: value });
  };

  // Save metadata changes
  const handleMetaSave = () => {
    updateNode(node.id, {
      label: localLabel,
      description: localDescription || undefined,
      notes: localNotes || undefined,
    });
  };

  // Render config field based on type
  const renderConfigField = (key: string, value: unknown) => {
    const type = typeof value;

    if (type === 'boolean') {
      return (
        <label
          key={key}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            cursor: 'pointer',
          }}
        >
          <input
            type="checkbox"
            checked={value as boolean}
            onChange={(e) => handleConfigChange(key, e.target.checked)}
          />
          <span style={{ fontSize: 12, color: 'var(--sn-text-secondary)' }}>{formatKey(key)}</span>
        </label>
      );
    }

    if (type === 'number') {
      return (
        <div key={key}>
          <label style={{ fontSize: 11, color: 'var(--sn-text-tertiary)', marginBottom: 4, display: 'block' }}>
            {formatKey(key)}
          </label>
          <input
            type="number"
            value={value as number}
            onChange={(e) => handleConfigChange(key, parseFloat(e.target.value) || 0)}
            style={{
              width: '100%',
              padding: '6px 10px',
              background: 'var(--sn-bg-secondary)',
              border: '1px solid var(--sn-border-secondary)',
              borderRadius: 'var(--sn-radius-sm)',
              color: 'var(--sn-text-primary)',
              fontSize: 12,
              outline: 'none',
            }}
          />
        </div>
      );
    }

    if (type === 'object' && value !== null) {
      return (
        <div key={key}>
          <label style={{ fontSize: 11, color: 'var(--sn-text-tertiary)', marginBottom: 4, display: 'block' }}>
            {formatKey(key)} (JSON)
          </label>
          <textarea
            value={JSON.stringify(value, null, 2)}
            onChange={(e) => {
              try {
                const parsed = JSON.parse(e.target.value);
                handleConfigChange(key, parsed);
              } catch {
                // Invalid JSON, ignore
              }
            }}
            rows={4}
            style={{
              width: '100%',
              padding: '6px 10px',
              background: 'var(--sn-bg-secondary)',
              border: '1px solid var(--sn-border-secondary)',
              borderRadius: 'var(--sn-radius-sm)',
              color: 'var(--sn-text-primary)',
              fontSize: 11,
              fontFamily: 'monospace',
              outline: 'none',
              resize: 'vertical',
            }}
          />
        </div>
      );
    }

    // Default: string input
    return (
      <div key={key}>
        <label style={{ fontSize: 11, color: 'var(--sn-text-tertiary)', marginBottom: 4, display: 'block' }}>
          {formatKey(key)}
        </label>
        <input
          type="text"
          value={String(value || '')}
          onChange={(e) => handleConfigChange(key, e.target.value)}
          style={{
            width: '100%',
            padding: '6px 10px',
            background: 'var(--sn-bg-secondary)',
            border: '1px solid var(--sn-border-secondary)',
            borderRadius: 'var(--sn-radius-sm)',
            color: 'var(--sn-text-primary)',
            fontSize: 12,
            outline: 'none',
          }}
        />
      </div>
    );
  };

  return (
    <div
      className="workflow-node-config"
      style={{
        width: 320,
        height: '100%',
        background: 'var(--sn-bg-primary)',
        borderRight: '1px solid var(--sn-border-primary)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '12px 16px',
          borderBottom: '1px solid var(--sn-border-primary)',
        }}
      >
        <SNIcon name="settings" size="sm" />
        <span style={{ flex: 1, fontSize: 13, fontWeight: 600, color: 'var(--sn-text-primary)' }}>
          Node Configuration
        </span>
        <SNIconButton icon="close" variant="ghost" size="sm" onClick={onClose} />
      </div>

      {/* Content */}
      <div style={{ flex: 1, overflowY: 'auto', padding: 16 }}>
        {/* Node type badge */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '4px 10px',
            background: 'var(--sn-accent-primary-10)',
            borderRadius: 'var(--sn-radius-full)',
            marginBottom: 16,
          }}
        >
          <SNIcon name={node.icon || 'zap'} size="xs" />
          <span style={{ fontSize: 11, color: 'var(--sn-accent-primary)', textTransform: 'capitalize' }}>
            {node.category}
          </span>
        </div>

        {/* Basic info section */}
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--sn-text-primary)', marginBottom: 12 }}>
            Basic Info
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {/* Label */}
            <div>
              <label style={{ fontSize: 11, color: 'var(--sn-text-tertiary)', marginBottom: 4, display: 'block' }}>
                Label
              </label>
              <input
                type="text"
                value={localLabel}
                onChange={(e) => setLocalLabel(e.target.value)}
                onBlur={handleMetaSave}
                style={{
                  width: '100%',
                  padding: '6px 10px',
                  background: 'var(--sn-bg-secondary)',
                  border: '1px solid var(--sn-border-secondary)',
                  borderRadius: 'var(--sn-radius-sm)',
                  color: 'var(--sn-text-primary)',
                  fontSize: 12,
                  outline: 'none',
                }}
              />
            </div>

            {/* Description */}
            <div>
              <label style={{ fontSize: 11, color: 'var(--sn-text-tertiary)', marginBottom: 4, display: 'block' }}>
                Description
              </label>
              <input
                type="text"
                value={localDescription}
                onChange={(e) => setLocalDescription(e.target.value)}
                onBlur={handleMetaSave}
                placeholder="Optional description..."
                style={{
                  width: '100%',
                  padding: '6px 10px',
                  background: 'var(--sn-bg-secondary)',
                  border: '1px solid var(--sn-border-secondary)',
                  borderRadius: 'var(--sn-radius-sm)',
                  color: 'var(--sn-text-primary)',
                  fontSize: 12,
                  outline: 'none',
                }}
              />
            </div>

            {/* Disabled toggle */}
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={node.disabled || false}
                onChange={(e) => updateNode(node.id, { disabled: e.target.checked })}
              />
              <span style={{ fontSize: 12, color: 'var(--sn-text-secondary)' }}>Disable node</span>
            </label>
          </div>
        </div>

        {/* Configuration section */}
        {Object.keys(localConfig).length > 0 && (
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--sn-text-primary)', marginBottom: 12 }}>
              Configuration
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {Object.entries(localConfig).map(([key, value]) => renderConfigField(key, value))}
            </div>
          </div>
        )}

        {/* Notes section */}
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--sn-text-primary)', marginBottom: 12 }}>
            Notes
          </div>
          <textarea
            value={localNotes}
            onChange={(e) => setLocalNotes(e.target.value)}
            onBlur={handleMetaSave}
            placeholder="Add notes about this node..."
            rows={3}
            style={{
              width: '100%',
              padding: '6px 10px',
              background: 'var(--sn-bg-secondary)',
              border: '1px solid var(--sn-border-secondary)',
              borderRadius: 'var(--sn-radius-sm)',
              color: 'var(--sn-text-primary)',
              fontSize: 12,
              outline: 'none',
              resize: 'vertical',
            }}
          />
        </div>

        {/* Ports info */}
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--sn-text-primary)', marginBottom: 12 }}>
            Ports
          </div>
          <div style={{ display: 'flex', gap: 12 }}>
            {/* Inputs */}
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 10, color: 'var(--sn-text-tertiary)', marginBottom: 6 }}>Inputs</div>
              {node.inputs.length === 0 ? (
                <div style={{ fontSize: 11, color: 'var(--sn-text-tertiary)', fontStyle: 'italic' }}>None</div>
              ) : (
                node.inputs.map((port) => (
                  <div
                    key={port.id}
                    style={{
                      padding: '4px 8px',
                      background: 'var(--sn-bg-secondary)',
                      borderRadius: 'var(--sn-radius-sm)',
                      marginBottom: 4,
                      fontSize: 11,
                      color: 'var(--sn-text-secondary)',
                    }}
                  >
                    {port.name}
                    <span style={{ color: 'var(--sn-text-tertiary)', marginLeft: 4 }}>({port.type})</span>
                  </div>
                ))
              )}
            </div>

            {/* Outputs */}
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 10, color: 'var(--sn-text-tertiary)', marginBottom: 6 }}>Outputs</div>
              {node.outputs.length === 0 ? (
                <div style={{ fontSize: 11, color: 'var(--sn-text-tertiary)', fontStyle: 'italic' }}>None</div>
              ) : (
                node.outputs.map((port) => (
                  <div
                    key={port.id}
                    style={{
                      padding: '4px 8px',
                      background: 'var(--sn-bg-secondary)',
                      borderRadius: 'var(--sn-radius-sm)',
                      marginBottom: 4,
                      fontSize: 11,
                      color: 'var(--sn-text-secondary)',
                    }}
                  >
                    {port.name}
                    <span style={{ color: 'var(--sn-text-tertiary)', marginLeft: 4 }}>({port.type})</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Footer actions */}
      <div
        style={{
          padding: '12px 16px',
          borderTop: '1px solid var(--sn-border-primary)',
          display: 'flex',
          gap: 8,
        }}
      >
        <button
          onClick={() => duplicateNode(node.id)}
          style={{
            flex: 1,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            padding: '8px 12px',
            background: 'var(--sn-bg-secondary)',
            border: '1px solid var(--sn-border-secondary)',
            borderRadius: 'var(--sn-radius-md)',
            color: 'var(--sn-text-secondary)',
            fontSize: 12,
            cursor: 'pointer',
            transition: 'background 0.15s',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'var(--sn-bg-tertiary)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'var(--sn-bg-secondary)';
          }}
        >
          <SNIcon name="copy" size="sm" />
          Duplicate
        </button>
        <button
          onClick={() => {
            removeNode(node.id);
            onClose();
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            padding: '8px 12px',
            background: 'var(--sn-error-10)',
            border: '1px solid var(--sn-error)',
            borderRadius: 'var(--sn-radius-md)',
            color: 'var(--sn-error)',
            fontSize: 12,
            cursor: 'pointer',
            transition: 'background 0.15s',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'var(--sn-error-20)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'var(--sn-error-10)';
          }}
        >
          <SNIcon name="trash-2" size="sm" />
          Delete
        </button>
      </div>
    </div>
  );
};

// Helper to format config keys
function formatKey(key: string): string {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (str) => str.toUpperCase())
    .trim();
}

export default WorkflowNodeConfig;
