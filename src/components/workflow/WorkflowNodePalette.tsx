/**
 * StickerNest v2 - Workflow Node Palette
 *
 * Sidebar with categorized node library for adding to workflows.
 * Features:
 * - Category filters
 * - Search
 * - Drag to add or click to add
 * - Node previews
 */

import React, { useState, useMemo } from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNIconButton } from '../../shared-ui/SNIconButton';
import type {
  WorkflowNode,
  WorkflowNodeCategory,
  WorkflowPort,
  WorkflowNodeConfig,
} from '../../types/workflow';
import { v4 as uuidv4 } from 'uuid';

// ============================================================================
// Built-in Node Definitions
// ============================================================================

interface NodeTemplate {
  type: string;
  category: WorkflowNodeCategory;
  label: string;
  description: string;
  icon: string;
  color?: string;
  inputs: Omit<WorkflowPort, 'id'>[];
  outputs: Omit<WorkflowPort, 'id'>[];
  defaultConfig: WorkflowNodeConfig;
}

const BUILTIN_NODES: NodeTemplate[] = [
  // === TRIGGERS ===
  {
    type: 'trigger.manual',
    category: 'trigger',
    label: 'Manual Trigger',
    description: 'Start workflow manually',
    icon: 'play',
    inputs: [],
    outputs: [{ name: 'trigger', direction: 'output', type: 'trigger' }],
    defaultConfig: {},
  },
  {
    type: 'trigger.schedule',
    category: 'trigger',
    label: 'Schedule',
    description: 'Run on a schedule',
    icon: 'clock',
    inputs: [],
    outputs: [{ name: 'trigger', direction: 'output', type: 'trigger' }],
    defaultConfig: { cron: '0 * * * *', timezone: 'UTC' },
  },
  {
    type: 'trigger.webhook',
    category: 'trigger',
    label: 'Webhook',
    description: 'HTTP webhook endpoint',
    icon: 'globe',
    inputs: [],
    outputs: [
      { name: 'trigger', direction: 'output', type: 'trigger' },
      { name: 'body', direction: 'output', type: 'object' },
      { name: 'headers', direction: 'output', type: 'object' },
    ],
    defaultConfig: { method: 'POST', path: '/webhook' },
  },
  {
    type: 'trigger.event',
    category: 'trigger',
    label: 'Event Listener',
    description: 'Listen for EventBus events',
    icon: 'radio',
    inputs: [],
    outputs: [
      { name: 'trigger', direction: 'output', type: 'trigger' },
      { name: 'payload', direction: 'output', type: 'any' },
    ],
    defaultConfig: { eventType: '' },
  },
  {
    type: 'trigger.widget-output',
    category: 'trigger',
    label: 'Widget Output',
    description: 'Triggered when widget emits data',
    icon: 'widget',
    inputs: [],
    outputs: [
      { name: 'trigger', direction: 'output', type: 'trigger' },
      { name: 'data', direction: 'output', type: 'any' },
    ],
    defaultConfig: { widgetId: '', outputName: '' },
  },
  {
    type: 'trigger.hotkey',
    category: 'trigger',
    label: 'Hotkey',
    description: 'Triggered by keyboard shortcut',
    icon: 'keyboard',
    inputs: [],
    outputs: [{ name: 'trigger', direction: 'output', type: 'trigger' }],
    defaultConfig: { key: '', modifiers: [] },
  },

  // === ACTIONS ===
  {
    type: 'action.widget-input',
    category: 'action',
    label: 'Widget Input',
    description: 'Send data to a widget',
    icon: 'widget',
    inputs: [
      { name: 'trigger', direction: 'input', type: 'trigger' },
      { name: 'data', direction: 'input', type: 'any' },
    ],
    outputs: [{ name: 'done', direction: 'output', type: 'trigger' }],
    defaultConfig: { widgetId: '', inputName: '' },
  },
  {
    type: 'action.api-call',
    category: 'action',
    label: 'HTTP Request',
    description: 'Make an API call',
    icon: 'globe',
    inputs: [
      { name: 'trigger', direction: 'input', type: 'trigger' },
      { name: 'body', direction: 'input', type: 'object' },
    ],
    outputs: [
      { name: 'response', direction: 'output', type: 'object' },
      { name: 'error', direction: 'output', type: 'object' },
    ],
    defaultConfig: { url: '', method: 'GET', headers: {} },
  },
  {
    type: 'action.emit-event',
    category: 'action',
    label: 'Emit Event',
    description: 'Emit an EventBus event',
    icon: 'send',
    inputs: [
      { name: 'trigger', direction: 'input', type: 'trigger' },
      { name: 'payload', direction: 'input', type: 'any' },
    ],
    outputs: [{ name: 'done', direction: 'output', type: 'trigger' }],
    defaultConfig: { eventType: '' },
  },
  {
    type: 'action.notification',
    category: 'action',
    label: 'Show Notification',
    description: 'Display a notification',
    icon: 'bell',
    inputs: [
      { name: 'trigger', direction: 'input', type: 'trigger' },
      { name: 'message', direction: 'input', type: 'string' },
    ],
    outputs: [{ name: 'done', direction: 'output', type: 'trigger' }],
    defaultConfig: { title: '', type: 'info' },
  },
  {
    type: 'action.set-variable',
    category: 'action',
    label: 'Set Variable',
    description: 'Store value in workflow variable',
    icon: 'variable',
    inputs: [
      { name: 'trigger', direction: 'input', type: 'trigger' },
      { name: 'value', direction: 'input', type: 'any' },
    ],
    outputs: [{ name: 'done', direction: 'output', type: 'trigger' }],
    defaultConfig: { variableName: '' },
  },

  // === CONDITIONS ===
  {
    type: 'condition.if',
    category: 'condition',
    label: 'If/Else',
    description: 'Branch based on condition',
    icon: 'git-branch',
    inputs: [
      { name: 'trigger', direction: 'input', type: 'trigger' },
      { name: 'value', direction: 'input', type: 'any' },
    ],
    outputs: [
      { name: 'true', direction: 'output', type: 'trigger' },
      { name: 'false', direction: 'output', type: 'trigger' },
    ],
    defaultConfig: { condition: '', operator: 'equals', compareValue: '' },
  },
  {
    type: 'condition.switch',
    category: 'condition',
    label: 'Switch',
    description: 'Multi-branch switch',
    icon: 'git-branch',
    inputs: [
      { name: 'trigger', direction: 'input', type: 'trigger' },
      { name: 'value', direction: 'input', type: 'any' },
    ],
    outputs: [
      { name: 'case1', direction: 'output', type: 'trigger' },
      { name: 'case2', direction: 'output', type: 'trigger' },
      { name: 'default', direction: 'output', type: 'trigger' },
    ],
    defaultConfig: { cases: [] },
  },
  {
    type: 'condition.filter',
    category: 'condition',
    label: 'Filter',
    description: 'Filter array items',
    icon: 'filter',
    inputs: [
      { name: 'trigger', direction: 'input', type: 'trigger' },
      { name: 'array', direction: 'input', type: 'array' },
    ],
    outputs: [
      { name: 'filtered', direction: 'output', type: 'array' },
      { name: 'rejected', direction: 'output', type: 'array' },
    ],
    defaultConfig: { condition: '' },
  },

  // === TRANSFORMS ===
  {
    type: 'transform.map',
    category: 'transform',
    label: 'Map',
    description: 'Transform each item',
    icon: 'shuffle',
    inputs: [
      { name: 'trigger', direction: 'input', type: 'trigger' },
      { name: 'array', direction: 'input', type: 'array' },
    ],
    outputs: [{ name: 'result', direction: 'output', type: 'array' }],
    defaultConfig: { expression: 'item' },
  },
  {
    type: 'transform.merge',
    category: 'transform',
    label: 'Merge',
    description: 'Merge multiple inputs',
    icon: 'git-merge',
    inputs: [
      { name: 'input1', direction: 'input', type: 'any' },
      { name: 'input2', direction: 'input', type: 'any' },
    ],
    outputs: [{ name: 'merged', direction: 'output', type: 'object' }],
    defaultConfig: {},
  },
  {
    type: 'transform.extract',
    category: 'transform',
    label: 'Extract Field',
    description: 'Extract value from object',
    icon: 'external-link',
    inputs: [
      { name: 'trigger', direction: 'input', type: 'trigger' },
      { name: 'object', direction: 'input', type: 'object' },
    ],
    outputs: [{ name: 'value', direction: 'output', type: 'any' }],
    defaultConfig: { path: '' },
  },
  {
    type: 'transform.json-parse',
    category: 'transform',
    label: 'Parse JSON',
    description: 'Parse JSON string',
    icon: 'code',
    inputs: [
      { name: 'trigger', direction: 'input', type: 'trigger' },
      { name: 'json', direction: 'input', type: 'string' },
    ],
    outputs: [
      { name: 'data', direction: 'output', type: 'object' },
      { name: 'error', direction: 'output', type: 'string' },
    ],
    defaultConfig: {},
  },

  // === LOOPS ===
  {
    type: 'loop.foreach',
    category: 'loop',
    label: 'For Each',
    description: 'Iterate over array',
    icon: 'repeat',
    inputs: [
      { name: 'trigger', direction: 'input', type: 'trigger' },
      { name: 'array', direction: 'input', type: 'array' },
    ],
    outputs: [
      { name: 'item', direction: 'output', type: 'any' },
      { name: 'index', direction: 'output', type: 'number' },
      { name: 'done', direction: 'output', type: 'trigger' },
    ],
    defaultConfig: {},
  },
  {
    type: 'loop.while',
    category: 'loop',
    label: 'While',
    description: 'Loop while condition is true',
    icon: 'refresh-cw',
    inputs: [
      { name: 'trigger', direction: 'input', type: 'trigger' },
      { name: 'continue', direction: 'input', type: 'trigger' },
    ],
    outputs: [
      { name: 'loop', direction: 'output', type: 'trigger' },
      { name: 'done', direction: 'output', type: 'trigger' },
    ],
    defaultConfig: { maxIterations: 100 },
  },

  // === UTILITY ===
  {
    type: 'utility.delay',
    category: 'utility',
    label: 'Delay',
    description: 'Wait for specified time',
    icon: 'clock',
    inputs: [{ name: 'trigger', direction: 'input', type: 'trigger' }],
    outputs: [{ name: 'done', direction: 'output', type: 'trigger' }],
    defaultConfig: { delay: 1000 },
  },
  {
    type: 'utility.log',
    category: 'utility',
    label: 'Log',
    description: 'Log value to console',
    icon: 'terminal',
    inputs: [
      { name: 'trigger', direction: 'input', type: 'trigger' },
      { name: 'value', direction: 'input', type: 'any' },
    ],
    outputs: [{ name: 'done', direction: 'output', type: 'trigger' }],
    defaultConfig: { label: '' },
  },
  {
    type: 'utility.get-variable',
    category: 'utility',
    label: 'Get Variable',
    description: 'Get workflow variable value',
    icon: 'variable',
    inputs: [{ name: 'trigger', direction: 'input', type: 'trigger' }],
    outputs: [{ name: 'value', direction: 'output', type: 'any' }],
    defaultConfig: { variableName: '' },
  },

  // === AI ===
  {
    type: 'ai.generate',
    category: 'ai',
    label: 'AI Generate',
    description: 'Generate text with AI',
    icon: 'sparkles',
    inputs: [
      { name: 'trigger', direction: 'input', type: 'trigger' },
      { name: 'prompt', direction: 'input', type: 'string' },
    ],
    outputs: [
      { name: 'text', direction: 'output', type: 'string' },
      { name: 'error', direction: 'output', type: 'string' },
    ],
    defaultConfig: { model: 'gpt-4', temperature: 0.7 },
  },
  {
    type: 'ai.classify',
    category: 'ai',
    label: 'AI Classify',
    description: 'Classify text into categories',
    icon: 'tags',
    inputs: [
      { name: 'trigger', direction: 'input', type: 'trigger' },
      { name: 'text', direction: 'input', type: 'string' },
    ],
    outputs: [
      { name: 'category', direction: 'output', type: 'string' },
      { name: 'confidence', direction: 'output', type: 'number' },
    ],
    defaultConfig: { categories: [] },
  },
];

// ============================================================================
// Category Config
// ============================================================================

const CATEGORY_INFO: Record<WorkflowNodeCategory, { label: string; icon: string; color: string }> = {
  trigger: { label: 'Triggers', icon: 'zap', color: '#22c55e' },
  action: { label: 'Actions', icon: 'play', color: '#3b82f6' },
  condition: { label: 'Conditions', icon: 'git-branch', color: '#eab308' },
  transform: { label: 'Transforms', icon: 'shuffle', color: '#a855f7' },
  loop: { label: 'Loops', icon: 'repeat', color: '#ef4444' },
  utility: { label: 'Utility', icon: 'tool', color: '#06b6d4' },
  integration: { label: 'Integrations', icon: 'plug', color: '#6b7280' },
  widget: { label: 'Widgets', icon: 'widget', color: '#8b5cf6' },
  ai: { label: 'AI', icon: 'sparkles', color: '#ec4899' },
  custom: { label: 'Custom', icon: 'code', color: '#71717a' },
};

// ============================================================================
// Types
// ============================================================================

interface WorkflowNodePaletteProps {
  onAddNode: (node: Omit<WorkflowNode, 'id' | 'position'>) => void;
}

// ============================================================================
// Component
// ============================================================================

export const WorkflowNodePalette: React.FC<WorkflowNodePaletteProps> = ({ onAddNode }) => {
  const [search, setSearch] = useState('');
  const [expandedCategories, setExpandedCategories] = useState<Set<WorkflowNodeCategory>>(
    new Set(['trigger', 'action'])
  );

  // Filter nodes by search
  const filteredNodes = useMemo(() => {
    if (!search.trim()) return BUILTIN_NODES;
    const query = search.toLowerCase();
    return BUILTIN_NODES.filter(
      (node) =>
        node.label.toLowerCase().includes(query) ||
        node.description.toLowerCase().includes(query) ||
        node.type.toLowerCase().includes(query)
    );
  }, [search]);

  // Group nodes by category
  const nodesByCategory = useMemo(() => {
    const groups = new Map<WorkflowNodeCategory, NodeTemplate[]>();
    filteredNodes.forEach((node) => {
      if (!groups.has(node.category)) {
        groups.set(node.category, []);
      }
      groups.get(node.category)!.push(node);
    });
    return groups;
  }, [filteredNodes]);

  // Toggle category expansion
  const toggleCategory = (category: WorkflowNodeCategory) => {
    const newExpanded = new Set(expandedCategories);
    if (newExpanded.has(category)) {
      newExpanded.delete(category);
    } else {
      newExpanded.add(category);
    }
    setExpandedCategories(newExpanded);
  };

  // Create node from template
  const createNodeFromTemplate = (template: NodeTemplate) => {
    onAddNode({
      type: template.type,
      category: template.category,
      label: template.label,
      description: template.description,
      icon: template.icon,
      color: template.color,
      inputs: template.inputs.map((p) => ({ ...p, id: uuidv4() })),
      outputs: template.outputs.map((p) => ({ ...p, id: uuidv4() })),
      config: { ...template.defaultConfig },
    });
  };

  return (
    <div
      className="workflow-node-palette"
      style={{
        width: 260,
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
          padding: '12px 16px',
          borderBottom: '1px solid var(--sn-border-primary)',
        }}
      >
        <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--sn-text-primary)', marginBottom: 8 }}>
          Add Node
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '6px 10px',
            background: 'var(--sn-bg-secondary)',
            borderRadius: 'var(--sn-radius-md)',
            border: '1px solid var(--sn-border-secondary)',
          }}
        >
          <SNIcon name="search" size="sm" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search nodes..."
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              fontSize: 12,
              color: 'var(--sn-text-primary)',
            }}
          />
          {search && (
            <SNIconButton
              icon="close"
              variant="ghost"
              size="sm"
              onClick={() => setSearch('')}
            />
          )}
        </div>
      </div>

      {/* Node list */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '8px 0' }}>
        {Array.from(nodesByCategory.entries()).map(([category, nodes]) => {
          const info = CATEGORY_INFO[category];
          const isExpanded = expandedCategories.has(category);

          return (
            <div key={category}>
              {/* Category header */}
              <button
                onClick={() => toggleCategory(category)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  width: '100%',
                  padding: '8px 16px',
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                <span
                  style={{
                    color: info.color,
                    transition: 'transform 0.15s',
                    transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)',
                  }}
                >
                  <SNIcon name="chevronRight" size="xs" />
                </span>
                <span style={{ color: info.color }}>
                  <SNIcon name={info.icon} size="sm" />
                </span>
                <span style={{ flex: 1, fontSize: 12, fontWeight: 500, color: 'var(--sn-text-primary)' }}>
                  {info.label}
                </span>
                <span style={{ fontSize: 10, color: 'var(--sn-text-tertiary)' }}>
                  {nodes.length}
                </span>
              </button>

              {/* Category nodes */}
              {isExpanded && (
                <div style={{ padding: '0 8px 8px' }}>
                  {nodes.map((node) => (
                    <button
                      key={node.type}
                      onClick={() => createNodeFromTemplate(node)}
                      style={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 10,
                        width: '100%',
                        padding: '8px 12px',
                        background: 'var(--sn-bg-secondary)',
                        border: '1px solid var(--sn-border-secondary)',
                        borderRadius: 'var(--sn-radius-md)',
                        cursor: 'pointer',
                        textAlign: 'left',
                        marginBottom: 4,
                        transition: 'background 0.15s, border-color 0.15s',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'var(--sn-bg-tertiary)';
                        e.currentTarget.style.borderColor = info.color;
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'var(--sn-bg-secondary)';
                        e.currentTarget.style.borderColor = 'var(--sn-border-secondary)';
                      }}
                    >
                      <div
                        style={{
                          width: 28,
                          height: 28,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          background: `${info.color}20`,
                          borderRadius: 'var(--sn-radius-sm)',
                          color: info.color,
                          flexShrink: 0,
                        }}
                      >
                        <SNIcon name={node.icon} size="sm" />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 11, fontWeight: 500, color: 'var(--sn-text-primary)' }}>
                          {node.label}
                        </div>
                        <div
                          style={{
                            fontSize: 10,
                            color: 'var(--sn-text-tertiary)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {node.description}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {filteredNodes.length === 0 && (
          <div
            style={{
              padding: 32,
              textAlign: 'center',
              color: 'var(--sn-text-tertiary)',
              fontSize: 12,
            }}
          >
            No nodes found for "{search}"
          </div>
        )}
      </div>
    </div>
  );
};

export default WorkflowNodePalette;
