/**
 * StickerNest Widget Lab - Connection Properties Panel
 *
 * Shows detailed information about a selected connection including:
 * - Source and target node/port information
 * - Data type compatibility
 * - Enable/disable toggle
 * - Delete button
 */

import React from 'react';
import { SNIcon } from '../../../shared-ui/SNIcon';
import { theme } from '../../theme';
import type { Pipeline, PipelineConnection } from '../../../types/domain';
import type { WidgetManifest } from '../../../types/manifest';

export interface ConnectionPropertiesPanelProps {
  /** The selected connection */
  connection: PipelineConnection;
  /** The active pipeline */
  pipeline: Pipeline;
  /** Map of widget definition IDs to manifests */
  manifests: Map<string, WidgetManifest>;
  /** Map of node IDs to widget definition IDs */
  nodeToWidgetDefId: Map<string, string>;
  /** Validation state for this connection */
  validation?: { valid: boolean; message?: string };
  /** Callback to toggle connection enabled state */
  onToggleEnabled: (connectionId: string, enabled: boolean) => void;
  /** Callback to delete the connection */
  onDelete: (connectionId: string) => void;
  /** Callback to close the panel */
  onClose: () => void;
}

export const ConnectionPropertiesPanel: React.FC<ConnectionPropertiesPanelProps> = ({
  connection,
  pipeline,
  manifests,
  nodeToWidgetDefId,
  validation,
  onToggleEnabled,
  onDelete,
  onClose,
}) => {
  const isEnabled = connection.enabled !== false;

  // Get source and target nodes
  const sourceNode = pipeline.nodes.find(n => n.id === connection.from.nodeId);
  const targetNode = pipeline.nodes.find(n => n.id === connection.to.nodeId);

  // Get manifests for source and target
  const sourceDefId = nodeToWidgetDefId.get(connection.from.nodeId);
  const targetDefId = nodeToWidgetDefId.get(connection.to.nodeId);
  const sourceManifest = sourceDefId ? manifests.get(sourceDefId) : null;
  const targetManifest = targetDefId ? manifests.get(targetDefId) : null;

  // Get port definitions (inputs/outputs are Records keyed by port name)
  const sourcePortSchema = sourceManifest?.outputs?.[connection.from.portName];
  const targetPortSchema = targetManifest?.inputs?.[connection.to.portName];
  const sourcePortType = sourcePortSchema?.type || 'unknown';
  const targetPortType = targetPortSchema?.type || 'unknown';

  // Determine validation status color
  const getStatusColor = () => {
    if (validation?.valid === false) return theme.error;
    if (validation?.message) return theme.warning;
    return '#10B981'; // Green
  };

  const getStatusText = () => {
    if (validation?.valid === false) return 'Invalid';
    if (validation?.message) return 'Warning';
    return 'Valid';
  };

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      background: theme.bg.secondary,
    }}>
      {/* Header */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '12px 16px',
        borderBottom: `1px solid ${theme.border}`,
      }}>
        <SNIcon name="link" size="sm" style={{ color: theme.accentPurple }} />
        <span style={{
          flex: 1,
          fontSize: 13,
          fontWeight: 600,
          color: theme.text.primary,
        }}>
          Connection Properties
        </span>
        <button
          onClick={onClose}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 24,
            height: 24,
            padding: 0,
            background: 'transparent',
            border: 'none',
            color: theme.text.tertiary,
            cursor: 'pointer',
            borderRadius: 4,
          }}
        >
          <SNIcon name="x" size="xs" />
        </button>
      </div>

      {/* Content */}
      <div style={{
        flex: 1,
        overflow: 'auto',
        padding: 16,
      }}>
        {/* Status Badge */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          marginBottom: 16,
          padding: '8px 12px',
          background: `${getStatusColor()}15`,
          border: `1px solid ${getStatusColor()}40`,
          borderRadius: 6,
        }}>
          <div style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: getStatusColor(),
          }} />
          <span style={{
            fontSize: 12,
            fontWeight: 500,
            color: getStatusColor(),
          }}>
            {getStatusText()}
          </span>
          {validation?.message && (
            <span style={{
              fontSize: 11,
              color: theme.text.secondary,
              marginLeft: 4,
            }}>
              - {validation.message}
            </span>
          )}
        </div>

        {/* Source Section */}
        <div style={{ marginBottom: 20 }}>
          <div style={{
            fontSize: 10,
            fontWeight: 600,
            color: theme.text.tertiary,
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
            marginBottom: 8,
          }}>
            Source
          </div>
          <div style={{
            padding: 12,
            background: theme.bg.tertiary,
            borderRadius: 8,
          }}>
            {/* Node info */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              marginBottom: 8,
            }}>
              <SNIcon name="box" size="xs" style={{ color: theme.accentPurple }} />
              <span style={{
                fontSize: 12,
                fontWeight: 500,
                color: theme.text.primary,
              }}>
                {sourceNode?.label || sourceManifest?.name || 'Unknown Node'}
              </span>
            </div>
            {/* Port info */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              paddingLeft: 20,
            }}>
              <div style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: theme.accentPurple,
              }} />
              <span style={{
                fontSize: 11,
                color: theme.text.secondary,
              }}>
                {connection.from.portName}
              </span>
              {sourcePortType !== 'unknown' && (
                <span style={{
                  fontSize: 10,
                  padding: '2px 6px',
                  background: theme.bg.secondary,
                  borderRadius: 4,
                  color: theme.text.tertiary,
                }}>
                  {sourcePortType}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Arrow */}
        <div style={{
          display: 'flex',
          justifyContent: 'center',
          marginBottom: 20,
        }}>
          <SNIcon name="chevronDown" size="sm" style={{ color: theme.text.tertiary }} />
        </div>

        {/* Target Section */}
        <div style={{ marginBottom: 20 }}>
          <div style={{
            fontSize: 10,
            fontWeight: 600,
            color: theme.text.tertiary,
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
            marginBottom: 8,
          }}>
            Target
          </div>
          <div style={{
            padding: 12,
            background: theme.bg.tertiary,
            borderRadius: 8,
          }}>
            {/* Node info */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              marginBottom: 8,
            }}>
              <SNIcon name="box" size="xs" style={{ color: theme.accent }} />
              <span style={{
                fontSize: 12,
                fontWeight: 500,
                color: theme.text.primary,
              }}>
                {targetNode?.label || targetManifest?.name || 'Unknown Node'}
              </span>
            </div>
            {/* Port info */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              paddingLeft: 20,
            }}>
              <div style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: theme.accent,
              }} />
              <span style={{
                fontSize: 11,
                color: theme.text.secondary,
              }}>
                {connection.to.portName}
              </span>
              {targetPortType !== 'unknown' && (
                <span style={{
                  fontSize: 10,
                  padding: '2px 6px',
                  background: theme.bg.secondary,
                  borderRadius: 4,
                  color: theme.text.tertiary,
                }}>
                  {targetPortType}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Type Compatibility */}
        {sourcePortType !== 'unknown' && targetPortType !== 'unknown' && (
          <div style={{ marginBottom: 20 }}>
            <div style={{
              fontSize: 10,
              fontWeight: 600,
              color: theme.text.tertiary,
              textTransform: 'uppercase',
              letterSpacing: '0.5px',
              marginBottom: 8,
            }}>
              Type Compatibility
            </div>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: 12,
              background: theme.bg.tertiary,
              borderRadius: 8,
              fontSize: 11,
            }}>
              <span style={{
                padding: '2px 8px',
                background: theme.accentPurpleMuted,
                color: theme.accentPurple,
                borderRadius: 4,
              }}>
                {sourcePortType}
              </span>
              <SNIcon name="arrowRight" size="xs" style={{ color: theme.text.tertiary }} />
              <span style={{
                padding: '2px 8px',
                background: 'rgba(59, 130, 246, 0.1)',
                color: theme.accent,
                borderRadius: 4,
              }}>
                {targetPortType}
              </span>
              {sourcePortType === targetPortType ? (
                <SNIcon name="check" size="xs" style={{ color: '#10B981', marginLeft: 'auto' }} />
              ) : (
                <SNIcon name="alertTriangle" size="xs" style={{ color: theme.warning, marginLeft: 'auto' }} />
              )}
            </div>
          </div>
        )}

        {/* Enable/Disable Toggle */}
        <div style={{ marginBottom: 20 }}>
          <div style={{
            fontSize: 10,
            fontWeight: 600,
            color: theme.text.tertiary,
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
            marginBottom: 8,
          }}>
            Status
          </div>
          <button
            onClick={() => onToggleEnabled(connection.id, !isEnabled)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              width: '100%',
              padding: 12,
              background: theme.bg.tertiary,
              border: 'none',
              borderRadius: 8,
              cursor: 'pointer',
              textAlign: 'left',
            }}
          >
            {/* Toggle switch */}
            <div style={{
              width: 36,
              height: 20,
              borderRadius: 10,
              background: isEnabled ? theme.accentPurple : theme.border,
              position: 'relative',
              transition: 'background 0.2s',
            }}>
              <div style={{
                position: 'absolute',
                top: 2,
                left: isEnabled ? 18 : 2,
                width: 16,
                height: 16,
                borderRadius: '50%',
                background: 'white',
                transition: 'left 0.2s',
                boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
              }} />
            </div>
            <div>
              <div style={{
                fontSize: 12,
                fontWeight: 500,
                color: theme.text.primary,
              }}>
                {isEnabled ? 'Enabled' : 'Disabled'}
              </div>
              <div style={{
                fontSize: 10,
                color: theme.text.tertiary,
              }}>
                {isEnabled ? 'Data flows through this connection' : 'Connection is bypassed'}
              </div>
            </div>
          </button>
        </div>

        {/* Connection ID (collapsible detail) */}
        <div style={{ marginBottom: 20 }}>
          <div style={{
            fontSize: 10,
            fontWeight: 600,
            color: theme.text.tertiary,
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
            marginBottom: 8,
          }}>
            Connection ID
          </div>
          <div style={{
            padding: '8px 12px',
            background: theme.bg.tertiary,
            borderRadius: 8,
            fontSize: 10,
            fontFamily: 'monospace',
            color: theme.text.secondary,
            wordBreak: 'break-all',
          }}>
            {connection.id}
          </div>
        </div>
      </div>

      {/* Footer with Delete button */}
      <div style={{
        padding: 16,
        borderTop: `1px solid ${theme.border}`,
      }}>
        <button
          onClick={() => onDelete(connection.id)}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            width: '100%',
            padding: '10px 16px',
            background: 'rgba(239, 68, 68, 0.1)',
            border: `1px solid ${theme.error}40`,
            borderRadius: 6,
            color: theme.error,
            fontSize: 12,
            fontWeight: 500,
            cursor: 'pointer',
          }}
        >
          <SNIcon name="trash2" size="xs" />
          Delete Connection
        </button>
      </div>
    </div>
  );
};

export default ConnectionPropertiesPanel;
