/**
 * StickerNest Widget Lab - Planned Node Editor
 *
 * Editor panel for configuring planned/slot nodes:
 * - Name and description
 * - Category selection
 * - Planned inputs/outputs
 * - Connections to parent
 * - Generation controls
 */

import React, { useState, useCallback } from 'react';
import { SNIcon } from '../../../shared-ui/SNIcon';
import { theme } from '../../theme';
import type {
  PlannedNode,
  PlannedNodeCategory,
  PlannedPort,
  PlannedConnection,
  GenerationContext,
} from '../../../types/widgetLabExtended';
import {
  createPlannedPort,
  createPlannedConnection,
} from '../../../types/widgetLabExtended';

// =============================================================================
// TYPES
// =============================================================================

export interface PlannedNodeEditorProps {
  plannedNode: PlannedNode;
  parentContext?: GenerationContext['parentInfo'];
  onUpdate: (updates: Partial<PlannedNode>) => void;
  onGenerate: () => void;
  onConfirm?: () => void;
  onRemove: () => void;
  isGenerating: boolean;
}

// =============================================================================
// CONSTANTS
// =============================================================================

const CATEGORIES: { value: PlannedNodeCategory; label: string; icon: string; description: string }[] = [
  { value: 'display', label: 'Display', icon: 'monitor', description: 'Shows data (text, image, chart)' },
  { value: 'input', label: 'Input', icon: 'edit3', description: 'Accepts user input (form, button)' },
  { value: 'data', label: 'Data', icon: 'database', description: 'Manages data (inventory, stats)' },
  { value: 'behavior', label: 'Behavior', icon: 'zap', description: 'Adds behavior (animation, timer)' },
  { value: 'ai', label: 'AI', icon: 'cpu', description: 'AI-powered (personality, chat)' },
  { value: 'connector', label: 'Connector', icon: 'link', description: 'Connects to external (API)' },
  { value: 'container', label: 'Container', icon: 'layout', description: 'Contains other widgets' },
  { value: 'utility', label: 'Utility', icon: 'tool', description: 'Helper functionality' },
  { value: 'custom', label: 'Custom', icon: 'star', description: 'User-defined type' },
];

// =============================================================================
// COMPONENT
// =============================================================================

export const PlannedNodeEditor: React.FC<PlannedNodeEditorProps> = ({
  plannedNode,
  parentContext,
  onUpdate,
  onGenerate,
  onConfirm,
  onRemove,
  isGenerating,
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Check if ready to generate
  const canGenerate = plannedNode.description.trim().length > 10 &&
    plannedNode.status !== 'generating' &&
    plannedNode.status !== 'generated';

  // Check if can confirm (widget has been generated)
  const canConfirm = plannedNode.status === 'generated' && !!plannedNode.generatedDraftId;

  // Handle input changes
  const handleNameChange = useCallback((name: string) => {
    onUpdate({ name, updatedAt: Date.now() });
  }, [onUpdate]);

  const handleDescriptionChange = useCallback((description: string) => {
    const status = description.trim().length > 10 ? 'described' : 'empty';
    onUpdate({ description, status, updatedAt: Date.now() });
  }, [onUpdate]);

  const handleCategoryChange = useCallback((category: PlannedNodeCategory) => {
    onUpdate({ suggestedCategory: category, updatedAt: Date.now() });
  }, [onUpdate]);

  // Planned ports management
  const addInput = useCallback(() => {
    const newPort = createPlannedPort('New Input', '', false);
    onUpdate({
      plannedInputs: [...plannedNode.plannedInputs, newPort],
      updatedAt: Date.now(),
    });
  }, [plannedNode.plannedInputs, onUpdate]);

  const addOutput = useCallback(() => {
    const newPort = createPlannedPort('New Output', '', false);
    onUpdate({
      plannedOutputs: [...plannedNode.plannedOutputs, newPort],
      updatedAt: Date.now(),
    });
  }, [plannedNode.plannedOutputs, onUpdate]);

  const updatePort = useCallback((
    direction: 'input' | 'output',
    portId: string,
    updates: Partial<PlannedPort>
  ) => {
    const ports = direction === 'input'
      ? plannedNode.plannedInputs
      : plannedNode.plannedOutputs;
    const updatedPorts = ports.map(p =>
      p.id === portId ? { ...p, ...updates } : p
    );
    onUpdate({
      [direction === 'input' ? 'plannedInputs' : 'plannedOutputs']: updatedPorts,
      updatedAt: Date.now(),
    });
  }, [plannedNode, onUpdate]);

  const removePort = useCallback((direction: 'input' | 'output', portId: string) => {
    const ports = direction === 'input'
      ? plannedNode.plannedInputs
      : plannedNode.plannedOutputs;
    onUpdate({
      [direction === 'input' ? 'plannedInputs' : 'plannedOutputs']:
        ports.filter(p => p.id !== portId),
      updatedAt: Date.now(),
    });
  }, [plannedNode, onUpdate]);

  // Add connection from parent
  const addParentConnection = useCallback((sourcePort: string, targetPort: string) => {
    if (!parentContext) return;
    const conn = createPlannedConnection('parent', parentContext.id, sourcePort, targetPort);
    onUpdate({
      plannedConnections: [...plannedNode.plannedConnections, conn],
      updatedAt: Date.now(),
    });
  }, [parentContext, plannedNode.plannedConnections, onUpdate]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Header */}
      <div style={{
        padding: '12px 16px',
        borderBottom: `1px solid ${theme.border}`,
        background: 'rgba(59, 130, 246, 0.05)',
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          marginBottom: 8,
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 28,
            height: 28,
            borderRadius: 6,
            background: 'rgba(59, 130, 246, 0.15)',
            border: '1px dashed rgba(59, 130, 246, 0.5)',
          }}>
            <SNIcon name="plus-square" size="sm" style={{ color: theme.accent }} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{
              fontSize: 12,
              color: theme.text.tertiary,
              marginBottom: 2,
            }}>
              Planned Widget
            </div>
            <input
              type="text"
              value={plannedNode.name}
              onChange={(e) => handleNameChange(e.target.value)}
              placeholder="Widget Name"
              style={{
                width: '100%',
                padding: 0,
                background: 'transparent',
                border: 'none',
                outline: 'none',
                fontSize: 14,
                fontWeight: 600,
                color: theme.text.primary,
              }}
            />
          </div>
        </div>

        {/* Status Badge */}
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          padding: '3px 8px',
          borderRadius: 4,
          fontSize: 10,
          fontWeight: 500,
          textTransform: 'uppercase',
          background: getStatusColor(plannedNode.status) + '20',
          color: getStatusColor(plannedNode.status),
        }}>
          <span style={{
            width: 6,
            height: 6,
            borderRadius: '50%',
            background: getStatusColor(plannedNode.status),
          }} />
          {plannedNode.status}
        </div>
      </div>

      {/* Content */}
      <div style={{ flex: 1, overflow: 'auto', padding: 12 }}>
        {/* Description */}
        <Section title="Description" icon="file-text">
          <textarea
            value={plannedNode.description}
            onChange={(e) => handleDescriptionChange(e.target.value)}
            placeholder="Describe what this widget should do... (e.g., 'An inventory widget that displays items in a grid, allows drag-and-drop sorting, and connects to the character's stats for weight limits')"
            style={{
              width: '100%',
              minHeight: 100,
              padding: 10,
              background: theme.bg.tertiary,
              border: `1px solid ${theme.border}`,
              borderRadius: 6,
              color: theme.text.primary,
              fontSize: 12,
              lineHeight: 1.5,
              resize: 'vertical',
              outline: 'none',
            }}
          />
          <p style={{
            margin: '6px 0 0',
            fontSize: 10,
            color: theme.text.tertiary,
          }}>
            {plannedNode.description.length < 10
              ? `Add ${10 - plannedNode.description.length} more characters to enable generation`
              : 'Description is ready for generation'}
          </p>
        </Section>

        {/* Category */}
        <Section title="Category" icon="tag">
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 6,
          }}>
            {CATEGORIES.map(cat => (
              <button
                key={cat.value}
                onClick={() => handleCategoryChange(cat.value)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 4,
                  padding: 8,
                  background: plannedNode.suggestedCategory === cat.value
                    ? theme.accentPurpleMuted
                    : theme.bg.tertiary,
                  border: plannedNode.suggestedCategory === cat.value
                    ? `1px solid ${theme.accentPurple}`
                    : `1px solid ${theme.border}`,
                  borderRadius: 6,
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                }}
                title={cat.description}
              >
                <SNIcon
                  name={cat.icon as any}
                  size="sm"
                  style={{
                    color: plannedNode.suggestedCategory === cat.value
                      ? theme.accentPurple
                      : theme.text.tertiary,
                  }}
                />
                <span style={{
                  fontSize: 10,
                  color: plannedNode.suggestedCategory === cat.value
                    ? theme.text.primary
                    : theme.text.tertiary,
                }}>
                  {cat.label}
                </span>
              </button>
            ))}
          </div>
        </Section>

        {/* Parent Context */}
        {parentContext && (
          <Section title="Parent Connection" icon="git-merge">
            <div style={{
              padding: 10,
              background: theme.bg.tertiary,
              borderRadius: 6,
              marginBottom: 8,
            }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                marginBottom: 6,
              }}>
                <SNIcon name="box" size="sm" style={{ color: theme.accentPurple }} />
                <span style={{ fontSize: 12, fontWeight: 500, color: theme.text.primary }}>
                  {parentContext.name}
                </span>
                <span style={{ fontSize: 10, color: theme.text.tertiary }}>
                  ({parentContext.type})
                </span>
              </div>
              {parentContext.outputs && parentContext.outputs.length > 0 && (
                <div style={{ marginLeft: 22 }}>
                  <p style={{ fontSize: 10, color: theme.text.tertiary, margin: '0 0 4px' }}>
                    Available outputs:
                  </p>
                  {parentContext.outputs.map(output => (
                    <div
                      key={output}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 4,
                        padding: '2px 6px',
                        fontSize: 10,
                        color: theme.text.secondary,
                      }}
                    >
                      <SNIcon name="arrow-right" size="xs" />
                      {output}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Section>
        )}

        {/* Advanced Options */}
        <button
          onClick={() => setShowAdvanced(!showAdvanced)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            width: '100%',
            padding: '8px 0',
            background: 'transparent',
            border: 'none',
            color: theme.text.tertiary,
            fontSize: 11,
            cursor: 'pointer',
          }}
        >
          <SNIcon
            name="chevronRight"
            size="xs"
            style={{
              transform: showAdvanced ? 'rotate(90deg)' : 'none',
              transition: 'transform 0.15s',
            }}
          />
          Advanced Options
        </button>

        {showAdvanced && (
          <>
            {/* Planned Inputs */}
            <Section title="Planned Inputs" icon="arrow-down-circle">
              {plannedNode.plannedInputs.map(port => (
                <PortEditor
                  key={port.id}
                  port={port}
                  direction="input"
                  onUpdate={(updates) => updatePort('input', port.id, updates)}
                  onRemove={() => removePort('input', port.id)}
                />
              ))}
              <button
                onClick={addInput}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '6px 10px',
                  background: 'transparent',
                  border: `1px dashed ${theme.border}`,
                  borderRadius: 4,
                  color: theme.text.tertiary,
                  fontSize: 11,
                  cursor: 'pointer',
                  width: '100%',
                  justifyContent: 'center',
                }}
              >
                <SNIcon name="plus" size="xs" />
                Add Input
              </button>
            </Section>

            {/* Planned Outputs */}
            <Section title="Planned Outputs" icon="arrow-up-circle">
              {plannedNode.plannedOutputs.map(port => (
                <PortEditor
                  key={port.id}
                  port={port}
                  direction="output"
                  onUpdate={(updates) => updatePort('output', port.id, updates)}
                  onRemove={() => removePort('output', port.id)}
                />
              ))}
              <button
                onClick={addOutput}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '6px 10px',
                  background: 'transparent',
                  border: `1px dashed ${theme.border}`,
                  borderRadius: 4,
                  color: theme.text.tertiary,
                  fontSize: 11,
                  cursor: 'pointer',
                  width: '100%',
                  justifyContent: 'center',
                }}
              >
                <SNIcon name="plus" size="xs" />
                Add Output
              </button>
            </Section>
          </>
        )}

        {/* Error Message */}
        {plannedNode.status === 'error' && plannedNode.errorMessage && (
          <div style={{
            padding: 10,
            background: 'rgba(239, 68, 68, 0.1)',
            border: `1px solid rgba(239, 68, 68, 0.3)`,
            borderRadius: 6,
            marginTop: 12,
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              color: theme.error,
              fontSize: 12,
              fontWeight: 500,
              marginBottom: 4,
            }}>
              <SNIcon name="alertCircle" size="sm" />
              Generation Failed
            </div>
            <p style={{
              margin: 0,
              fontSize: 11,
              color: theme.text.secondary,
            }}>
              {plannedNode.errorMessage}
            </p>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div style={{
        padding: 12,
        borderTop: `1px solid ${theme.border}`,
        display: 'flex',
        gap: 8,
      }}>
        <button
          onClick={onRemove}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 36,
            height: 36,
            padding: 0,
            background: 'transparent',
            border: `1px solid ${theme.border}`,
            borderRadius: 6,
            color: theme.text.tertiary,
            cursor: 'pointer',
          }}
          title="Remove planned widget"
        >
          <SNIcon name="trash2" size="sm" />
        </button>

        {/* Show Confirm button when generated, otherwise show Generate button */}
        {canConfirm && onConfirm ? (
          <button
            onClick={onConfirm}
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              padding: '10px 16px',
              background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
              border: 'none',
              borderRadius: 6,
              color: 'white',
              fontSize: 13,
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            <SNIcon name="check" size="sm" />
            Add to Canvas
          </button>
        ) : (
          <button
            onClick={onGenerate}
            disabled={!canGenerate || isGenerating}
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              padding: '10px 16px',
              background: canGenerate ? theme.accentPurple : theme.bg.tertiary,
              border: 'none',
              borderRadius: 6,
              color: canGenerate ? 'white' : theme.text.tertiary,
              fontSize: 13,
              fontWeight: 500,
              cursor: canGenerate ? 'pointer' : 'not-allowed',
              opacity: isGenerating ? 0.7 : 1,
            }}
          >
            {isGenerating ? (
              <>
                <span style={{
                  width: 14,
                  height: 14,
                  border: '2px solid rgba(255,255,255,0.3)',
                  borderTopColor: 'white',
                  borderRadius: '50%',
                  animation: 'spin 0.8s linear infinite',
                }} />
                Generating...
              </>
            ) : (
              <>
                <SNIcon name="play" size="sm" />
                Generate Widget
              </>
            )}
          </button>
        )}
      </div>

      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

// =============================================================================
// HELPER COMPONENTS
// =============================================================================

interface SectionProps {
  title: string;
  icon: string;
  children: React.ReactNode;
}

const Section: React.FC<SectionProps> = ({ title, icon, children }) => (
  <div style={{ marginBottom: 16 }}>
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      marginBottom: 8,
    }}>
      <SNIcon name={icon as any} size="sm" style={{ color: theme.text.tertiary }} />
      <span style={{
        fontSize: 11,
        fontWeight: 600,
        color: theme.text.secondary,
        textTransform: 'uppercase',
        letterSpacing: '0.5px',
      }}>
        {title}
      </span>
    </div>
    {children}
  </div>
);

interface PortEditorProps {
  port: PlannedPort;
  direction: 'input' | 'output';
  onUpdate: (updates: Partial<PlannedPort>) => void;
  onRemove: () => void;
}

const PortEditor: React.FC<PortEditorProps> = ({ port, direction, onUpdate, onRemove }) => (
  <div style={{
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '6px 8px',
    background: theme.bg.tertiary,
    borderRadius: 4,
    marginBottom: 6,
  }}>
    <SNIcon
      name={direction === 'input' ? 'arrow-down-circle' : 'arrow-up-circle'}
      size="xs"
      style={{ color: theme.text.tertiary }}
    />
    <input
      type="text"
      value={port.name}
      onChange={(e) => onUpdate({ name: e.target.value })}
      placeholder="Port name"
      style={{
        flex: 1,
        padding: '2px 4px',
        background: 'transparent',
        border: 'none',
        outline: 'none',
        fontSize: 11,
        color: theme.text.primary,
      }}
    />
    <label style={{
      display: 'flex',
      alignItems: 'center',
      gap: 4,
      fontSize: 10,
      color: theme.text.tertiary,
      cursor: 'pointer',
    }}>
      <input
        type="checkbox"
        checked={port.required}
        onChange={(e) => onUpdate({ required: e.target.checked })}
        style={{ width: 12, height: 12 }}
      />
      Required
    </label>
    <button
      onClick={onRemove}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 18,
        height: 18,
        padding: 0,
        background: 'transparent',
        border: 'none',
        color: theme.text.tertiary,
        cursor: 'pointer',
      }}
    >
      <SNIcon name="x" size="xs" />
    </button>
  </div>
);

// =============================================================================
// HELPERS
// =============================================================================

function getStatusColor(status: PlannedNode['status']): string {
  switch (status) {
    case 'empty': return theme.text.tertiary;
    case 'described': return theme.accent;
    case 'generating': return theme.warning;
    case 'generated': return theme.success;
    case 'confirmed': return theme.accentPurple;
    case 'error': return theme.error;
    default: return theme.text.tertiary;
  }
}

export default PlannedNodeEditor;
