/**
 * StickerNest Widget Lab - Inspector Panel
 *
 * Tabbed property editor for selected items with:
 * - UI Layer properties
 * - State fields with validation
 * - Bindings configuration
 * - Events and Outputs
 */

import React, { useState, useMemo } from 'react';
import { SNIcon } from '../../../shared-ui/SNIcon';
import { theme } from '../../theme';
import type { WidgetLabSession, InspectorTab } from '../../../types/widgetLabExtended';
import type { WidgetInstance } from '../../../types/domain';
import type { WidgetManifest } from '../../../types/manifest';
import { getDefaultState, type WidgetStateSchema } from '../../../types/widgetState';
import { getBuiltinWidget } from '../../../widgets/builtin';
import { usePortHighlightStore } from '../../stores/usePortHighlightStore';

// =============================================================================
// TYPES
// =============================================================================

export interface LabInspectorProps {
  session: WidgetLabSession;
  widgetsMap: Map<string, WidgetInstance> | null;
  selectedIds: Set<string>;
  /** Manifests map keyed by widget definition ID */
  manifests?: Map<string, WidgetManifest>;
}

// =============================================================================
// COMPONENT
// =============================================================================

export const LabInspector: React.FC<LabInspectorProps> = ({
  session,
  widgetsMap,
  selectedIds,
  manifests,
}) => {
  const [activeTab, setActiveTab] = useState('state');

  // Debug logging - use JSON.stringify to ensure visibility
  const selectedIdsList = selectedIds ? Array.from(selectedIds) : [];
  console.log(`[LabInspector] Props: widgets=${widgetsMap?.size ?? 0}, selected=${selectedIdsList.join(',') || 'none'}, manifests=${manifests?.size ?? 0}`);

  // Get selected widget
  const selectedWidget = useMemo(() => {
    if (!widgetsMap || selectedIds.size === 0) return null;
    const id = Array.from(selectedIds)[0];
    const widget = widgetsMap.get(id) || null;
    console.log(`[LabInspector] Widget lookup: id="${id}", found=${!!widget}, widgetDefId="${widget?.widgetDefId || 'none'}"`);
    return widget;
  }, [widgetsMap, selectedIds]);

  // Get manifest for selected widget - check inline manifest first, then registry, then built-in
  const selectedManifest = useMemo(() => {
    if (!selectedWidget) return null;

    // Priority 1: Check for inline manifest in generated widget metadata
    const inlineManifest = selectedWidget.metadata?.generatedContent?.manifest;
    if (inlineManifest && typeof inlineManifest === 'object') {
      console.log(`[LabInspector] INLINE manifest found! inputs=${Object.keys(inlineManifest.inputs || {}).join(',')}, stateSchema=${!!(inlineManifest as any).stateSchema}`);
      return inlineManifest as WidgetManifest;
    }

    // Priority 2: Look up in registry manifests
    if (manifests) {
      const manifest = manifests.get(selectedWidget.widgetDefId);
      if (manifest) {
        console.log(`[LabInspector] Registry lookup: defId="${selectedWidget.widgetDefId}", found=true, inputs=${Object.keys(manifest.inputs || {}).join(',')}, config=${!!(manifest as any)?.config}`);
        return manifest;
      }
    }

    // Priority 3: Check built-in widgets (stickernest.* widgets)
    const builtinWidget = getBuiltinWidget(selectedWidget.widgetDefId);
    if (builtinWidget?.manifest) {
      console.log(`[LabInspector] BUILTIN manifest found! defId="${selectedWidget.widgetDefId}", inputs=${Object.keys(builtinWidget.manifest.inputs || {}).join(',')}, stateSchema=${!!builtinWidget.manifest.stateSchema}`);
      return builtinWidget.manifest;
    }

    console.log(`[LabInspector] No manifest found for defId="${selectedWidget.widgetDefId}"`);
    return null;
  }, [selectedWidget, manifests]);

  const widgetName = selectedWidget?.name ||
    selectedWidget?.widgetDefId?.split('/').pop() ||
    'Widget';

  const tabs: InspectorTab[] = [
    { id: 'ui', label: 'UI Layer', icon: 'layout' },
    { id: 'state', label: 'State', icon: 'database' },
    { id: 'bindings', label: 'Bindings', icon: 'link' },
    { id: 'outputs', label: 'Outputs', icon: 'share2' },
  ];

  if (!selectedWidget) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        padding: 32,
        color: theme.text.tertiary,
        textAlign: 'center',
      }}>
        <SNIcon name="mousePointer" size="lg" style={{ marginBottom: 12 }} />
        <p style={{ margin: 0, fontSize: 13 }}>
          Select a widget to inspect
        </p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Header */}
      <div style={{
        padding: '12px 16px',
        borderBottom: `1px solid ${theme.border}`,
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          marginBottom: 12,
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 28,
            height: 28,
            borderRadius: 6,
            background: theme.accentPurpleMuted,
          }}>
            <SNIcon name="widget" size="sm" />
          </div>
          <div>
            <div style={{
              fontSize: 14,
              fontWeight: 600,
              color: theme.text.primary,
            }}>
              Sticker: {widgetName}
            </div>
          </div>
        </div>

        {/* Mode Toggle */}
        <button
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '100%',
            padding: '8px 16px',
            background: theme.accentPurple,
            border: 'none',
            borderRadius: 6,
            color: 'white',
            fontSize: 12,
            fontWeight: 500,
            cursor: 'pointer',
          }}
        >
          Inspect Mode
        </button>
      </div>

      {/* Tabs */}
      <div style={{
        display: 'flex',
        padding: '0 8px',
        borderBottom: `1px solid ${theme.border}`,
        overflowX: 'auto',
      }}>
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              padding: '10px 12px',
              background: 'transparent',
              border: 'none',
              borderBottom: activeTab === tab.id
                ? `2px solid ${theme.accentPurple}`
                : '2px solid transparent',
              color: activeTab === tab.id ? theme.text.primary : theme.text.tertiary,
              fontSize: 11,
              fontWeight: 500,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'all 0.15s',
            }}
          >
            <SNIcon name={tab.icon as any} size="xs" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div style={{ flex: 1, overflow: 'auto', padding: 12 }}>
        {activeTab === 'state' && (
          <StateTabContent session={session} widget={selectedWidget} manifest={selectedManifest} />
        )}
        {activeTab === 'bindings' && (
          <BindingsTabContent widget={selectedWidget} manifest={selectedManifest} />
        )}
        {activeTab === 'ui' && (
          <UILayerTabContent widget={selectedWidget} />
        )}
        {activeTab === 'outputs' && (
          <OutputsTabContent widget={selectedWidget} manifest={selectedManifest} />
        )}
      </div>

      {/* Debug Mode Toggle */}
      <div style={{
        padding: 12,
        borderTop: `1px solid ${theme.border}`,
      }}>
        <label style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          cursor: 'pointer',
        }}>
          <input
            type="checkbox"
            checked={session.debugMode}
            readOnly
            style={{
              width: 16,
              height: 16,
              accentColor: theme.accentPurple,
            }}
          />
          <span style={{ fontSize: 12, color: theme.text.secondary }}>
            Debug Mode
          </span>
        </label>
      </div>
    </div>
  );
};

// =============================================================================
// TAB CONTENT COMPONENTS
// =============================================================================

interface StateTabContentProps {
  session: WidgetLabSession;
  widget: WidgetInstance;
  manifest: WidgetManifest | null;
}

/**
 * Extract state variables from widget HTML/code.
 * Looks for common patterns like WidgetAPI.getState(), useState, and state object initializations.
 */
function extractStateFromWidgetCode(widget: WidgetInstance): Record<string, unknown> {
  const extractedState: Record<string, unknown> = {};

  // Try to extract from generated content (AI-generated widgets)
  const generatedHtml = widget.metadata?.generatedContent?.html;
  if (generatedHtml && typeof generatedHtml === 'string') {
    // Look for WidgetAPI.getState('key', defaultValue) patterns
    const getStatePattern = /WidgetAPI\.getState\s*\(\s*['"`](\w+)['"`]\s*,\s*([^)]+)\)/g;
    let match;
    while ((match = getStatePattern.exec(generatedHtml)) !== null) {
      const [, key, defaultValue] = match;
      try {
        // Try to parse the default value
        extractedState[key] = JSON.parse(defaultValue.trim());
      } catch {
        // If it's a string literal without quotes or other non-JSON
        extractedState[key] = defaultValue.trim().replace(/^['"`]|['"`]$/g, '');
      }
    }

    // Look for let state = { ... } or const state = { ... } patterns
    const stateObjectPattern = /(?:let|const|var)\s+state\s*=\s*(\{[^}]+\})/g;
    while ((match = stateObjectPattern.exec(generatedHtml)) !== null) {
      try {
        const stateObj = JSON.parse(match[1]);
        Object.assign(extractedState, stateObj);
      } catch {
        // Invalid JSON, skip
      }
    }

    // Look for data-state attributes in HTML
    const dataStatePattern = /data-state-(\w+)=["']([^"']+)["']/g;
    while ((match = dataStatePattern.exec(generatedHtml)) !== null) {
      const [, key, value] = match;
      try {
        extractedState[key] = JSON.parse(value);
      } catch {
        extractedState[key] = value;
      }
    }

    // Look for initial values in React useState patterns: useState(defaultValue)
    const useStatePattern = /useState\s*(?:<[^>]+>)?\s*\(\s*([^)]+)\s*\)/g;
    let stateIndex = 0;
    while ((match = useStatePattern.exec(generatedHtml)) !== null) {
      const defaultValue = match[1].trim();
      // Skip function calls or complex expressions
      if (!defaultValue.includes('(') || defaultValue.startsWith('{') || defaultValue.startsWith('[')) {
        try {
          extractedState[`state_${stateIndex}`] = JSON.parse(defaultValue);
        } catch {
          extractedState[`state_${stateIndex}`] = defaultValue.replace(/^['"`]|['"`]$/g, '');
        }
      }
      stateIndex++;
    }
  }

  return extractedState;
}

const StateTabContent: React.FC<StateTabContentProps> = ({ session, widget, manifest }) => {
  const { setHighlight, clearHighlight, isHighlighted, requestFocusNode } = usePortHighlightStore();
  const stateKeys = Object.keys(widget.state || {});
  const inputKeys = manifest?.inputs ? Object.keys(manifest.inputs) : [];
  const configKeys = (manifest as any)?.config ? Object.keys((manifest as any).config) : [];
  console.log(`[StateTabContent] widget.state keys: [${stateKeys.join(',')}], manifest.inputs: [${inputKeys.join(',')}], manifest.config: [${configKeys.join(',')}], stateSchema: ${!!manifest?.stateSchema}`);

  // Build effective state by combining multiple sources:
  // 1. Existing widget.state (highest priority)
  // 2. Schema defaults from manifest
  // 3. Manifest inputs as configurable properties
  // 4. Extracted state from widget code (fallback)
  const { stateEntries, stateSource } = useMemo(() => {
    let effectiveState: Record<string, unknown> = {};
    let source: 'widget' | 'schema' | 'inputs' | 'extracted' | 'none' = 'none';

    // First, check if widget already has state
    if (widget.state && typeof widget.state === 'object' && Object.keys(widget.state).length > 0) {
      effectiveState = { ...widget.state };
      source = 'widget';
    }

    // If no state but manifest has stateSchema, use schema defaults
    if (Object.keys(effectiveState).length === 0 && manifest?.stateSchema) {
      const schemaDefaults = getDefaultState(manifest.stateSchema);
      if (Object.keys(schemaDefaults).length > 0) {
        effectiveState = schemaDefaults;
        source = 'schema';
      }
    }

    // If still no state, check for config field in manifest (common pattern for defaults)
    if (Object.keys(effectiveState).length === 0 && (manifest as any)?.config) {
      const config = (manifest as any).config;
      if (typeof config === 'object' && Object.keys(config).length > 0) {
        effectiveState = { ...config };
        source = 'inputs'; // Using 'inputs' source label for config too
      }
    }

    // If still no state, derive from manifest inputs (only data-typed inputs, not events)
    if (Object.keys(effectiveState).length === 0 && manifest?.inputs) {
      const inputState: Record<string, unknown> = {};
      for (const [key, schema] of Object.entries(manifest.inputs)) {
        // Skip event-type inputs - they're not configurable data
        const inputType = schema.type?.toLowerCase();
        if (inputType === 'event' || inputType === 'trigger') {
          continue;
        }

        // Use default value from input schema, or generate a placeholder based on type
        if (schema.default !== undefined) {
          inputState[key] = schema.default;
        } else {
          // Generate sensible defaults based on type
          switch (inputType) {
            case 'string':
            case 'text':
              inputState[key] = '';
              break;
            case 'number':
            case 'integer':
            case 'float':
              inputState[key] = 0;
              break;
            case 'boolean':
            case 'bool':
              inputState[key] = false;
              break;
            case 'date':
            case 'datetime':
              inputState[key] = new Date().toISOString().split('T')[0];
              break;
            case 'color':
              inputState[key] = '#8b5cf6';
              break;
            case 'array':
            case 'list':
              inputState[key] = [];
              break;
            case 'object':
            case 'json':
              inputState[key] = {};
              break;
            // Skip unknown types - don't add null
            default:
              continue;
          }
        }
      }
      if (Object.keys(inputState).length > 0) {
        effectiveState = inputState;
        source = 'inputs';
      }
    }

    // Fallback: extract state from widget code
    if (Object.keys(effectiveState).length === 0) {
      const extractedState = extractStateFromWidgetCode(widget);
      if (Object.keys(extractedState).length > 0) {
        effectiveState = extractedState;
        source = 'extracted';
      }
    }

    console.log(`[StateTabContent] Derived state: source="${source}", keys=[${Object.keys(effectiveState).join(',')}]`);
    return {
      stateEntries: Object.entries(effectiveState),
      stateSource: source,
    };
  }, [widget.state, widget.metadata, manifest]);

  // Infer the field type from the value
  const getFieldType = (value: unknown): string => {
    if (value === null) return 'null';
    if (typeof value === 'boolean') return 'boolean';
    if (typeof value === 'number') return 'number';
    if (typeof value === 'string') {
      // Check for special string types
      if (/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/.test(value)) return 'color';
      if (/^\d{4}-\d{2}-\d{2}/.test(value)) return 'date';
      if (/^https?:\/\//.test(value)) return 'url';
      return 'string';
    }
    if (Array.isArray(value)) return 'array';
    if (typeof value === 'object') return 'object';
    return 'unknown';
  };

  // Get icon for field type
  const getTypeIcon = (type: string): string => {
    switch (type) {
      case 'string': return 'type';
      case 'number': return 'hash';
      case 'boolean': return 'toggleLeft';
      case 'color': return 'palette';
      case 'date': return 'calendar';
      case 'url': return 'link';
      case 'array': return 'list';
      case 'object': return 'braces';
      default: return 'code';
    }
  };

  // Render the appropriate editor for a value
  const renderValueEditor = (key: string, value: unknown, type: string) => {
    const inputStyle: React.CSSProperties = {
      flex: 1,
      padding: '6px 10px',
      background: theme.bg.tertiary,
      border: `1px solid ${theme.border}`,
      borderRadius: 6,
      color: theme.text.primary,
      fontSize: 12,
    };

    switch (type) {
      case 'boolean':
        return (
          <input
            type="checkbox"
            checked={Boolean(value)}
            readOnly
            style={{ accentColor: theme.accentPurple }}
          />
        );
      case 'number':
        return (
          <input
            type="number"
            value={value as number}
            readOnly
            style={{ ...inputStyle, width: 100 }}
          />
        );
      case 'color':
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1 }}>
            <div
              style={{
                width: 24,
                height: 24,
                borderRadius: 4,
                background: value as string,
                border: `1px solid ${theme.border}`,
              }}
            />
            <input
              type="text"
              value={value as string}
              readOnly
              style={{ ...inputStyle, flex: 1 }}
            />
          </div>
        );
      case 'array':
      case 'object':
        return (
          <div
            style={{
              flex: 1,
              padding: '6px 10px',
              background: theme.bg.tertiary,
              border: `1px solid ${theme.border}`,
              borderRadius: 6,
              color: theme.text.secondary,
              fontSize: 11,
              fontFamily: 'monospace',
              maxHeight: 60,
              overflow: 'auto',
            }}
          >
            {JSON.stringify(value, null, 2)}
          </div>
        );
      default:
        return (
          <input
            type="text"
            value={String(value ?? '')}
            readOnly
            style={inputStyle}
          />
        );
    }
  };

  // Get schema field info if available
  const getSchemaFieldInfo = (fieldName: string) => {
    if (!manifest?.stateSchema?.fields) return null;
    return manifest.stateSchema.fields.find(f => f.name === fieldName);
  };

  // Source badge colors
  const sourceColors: Record<string, { bg: string; text: string; label: string }> = {
    widget: { bg: 'rgba(34, 197, 94, 0.15)', text: '#22c55e', label: 'Live' },
    schema: { bg: 'rgba(59, 130, 246, 0.15)', text: '#3b82f6', label: 'Schema Defaults' },
    inputs: { bg: 'rgba(139, 92, 246, 0.15)', text: '#8b5cf6', label: 'From Inputs' },
    extracted: { bg: 'rgba(245, 158, 11, 0.15)', text: '#f59e0b', label: 'Auto-detected' },
    none: { bg: 'rgba(107, 114, 128, 0.15)', text: '#6b7280', label: 'No State' },
  };

  if (stateEntries.length === 0) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 32,
        color: theme.text.tertiary,
        textAlign: 'center',
      }}>
        <SNIcon name="database" size="lg" style={{ marginBottom: 12, opacity: 0.5 }} />
        <p style={{ margin: 0, fontSize: 12 }}>
          No state properties
        </p>
        <p style={{ margin: '8px 0 0', fontSize: 11 }}>
          {manifest?.stateSchema
            ? 'Widget has a state schema but no default values.'
            : 'Define a stateSchema in the manifest or use WidgetAPI.getState() in your code.'}
        </p>
      </div>
    );
  }

  const sourceInfo = sourceColors[stateSource];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {/* Source indicator */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '6px 10px',
        background: sourceInfo.bg,
        border: `1px solid ${sourceInfo.text}30`,
        borderRadius: 6,
        fontSize: 11,
      }}>
        <span style={{ color: sourceInfo.text, fontWeight: 500 }}>
          <SNIcon
            name={
              stateSource === 'extracted' ? 'search' :
              stateSource === 'schema' ? 'file-text' :
              stateSource === 'inputs' ? 'download' :
              'activity'
            }
            size="xs"
            style={{ marginRight: 6 }}
          />
          {sourceInfo.label}
        </span>
        <span style={{ color: theme.text.tertiary }}>
          {stateEntries.length} field{stateEntries.length !== 1 ? 's' : ''}
        </span>
      </div>

      <CollapsibleSection title="State Properties" icon="database" defaultExpanded>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {stateEntries.map(([key, value]) => {
            const type = getFieldType(value);
            const highlighted = isHighlighted(widget.id, key);
            return (
              <div
                key={key}
                style={{
                  marginBottom: 4,
                  padding: '4px 6px',
                  marginLeft: -6,
                  marginRight: -6,
                  borderRadius: 6,
                  borderLeft: highlighted ? `3px solid ${theme.accentPurple}` : '3px solid transparent',
                  background: highlighted ? 'rgba(139, 92, 246, 0.1)' : 'transparent',
                  transition: 'background 0.15s, border-color 0.15s',
                  cursor: 'pointer',
                }}
                onMouseEnter={() => setHighlight({
                  widgetId: widget.id,
                  propertyName: key,
                  direction: 'input',
                  source: 'inspector',
                })}
                onMouseLeave={() => clearHighlight()}
                onClick={() => requestFocusNode(widget.id)}
              >
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  marginBottom: 6,
                  fontSize: 10,
                  color: theme.text.tertiary,
                }}>
                  <SNIcon name={getTypeIcon(type) as any} size="xs" />
                  <span style={{ textTransform: 'uppercase' }}>{type}</span>
                </div>
                <FieldRow label={key}>
                  {renderValueEditor(key, value, type)}
                </FieldRow>
              </div>
            );
          })}
        </div>
      </CollapsibleSection>

      {/* Widget Info Section */}
      <CollapsibleSection title="Widget Info" icon="info" defaultExpanded={false}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <FieldRow label="ID">
            <span style={{
              fontSize: 11,
              color: theme.text.secondary,
              fontFamily: 'monospace',
            }}>
              {widget.id.slice(0, 8)}...
            </span>
          </FieldRow>
          <FieldRow label="Definition">
            <span style={{
              fontSize: 11,
              color: theme.text.secondary,
            }}>
              {widget.widgetDefId}
            </span>
          </FieldRow>
          {widget.version && (
            <FieldRow label="Version">
              <span style={{
                fontSize: 11,
                color: theme.text.secondary,
              }}>
                {widget.version}
              </span>
            </FieldRow>
          )}
        </div>
      </CollapsibleSection>
    </div>
  );
};

interface BindingsTabContentProps {
  widget: WidgetInstance;
  manifest: WidgetManifest | null;
}

const BindingsTabContent: React.FC<BindingsTabContentProps> = ({ widget, manifest }) => {
  const { setHighlight, clearHighlight, isHighlighted, requestFocusNode } = usePortHighlightStore();

  // Get inputs from manifest that can be bound (non-event inputs)
  const bindableInputs = useMemo(() => {
    if (!manifest?.inputs) return [];
    return Object.entries(manifest.inputs)
      .filter(([, schema]) => {
        const inputType = schema.type?.toLowerCase();
        return inputType !== 'event' && inputType !== 'trigger';
      })
      .map(([name, schema]) => ({
        name,
        type: schema.type,
        portType: schema.portType,
        description: schema.description,
        required: schema.required,
        default: schema.default,
      }));
  }, [manifest]);

  // Get event inputs (triggers/events that can be wired)
  const eventInputs = useMemo(() => {
    if (!manifest?.inputs) return [];
    return Object.entries(manifest.inputs)
      .filter(([, schema]) => {
        const inputType = schema.type?.toLowerCase();
        return inputType === 'event' || inputType === 'trigger';
      })
      .map(([name, schema]) => ({
        name,
        type: schema.type,
        description: schema.description,
      }));
  }, [manifest]);

  // Get events from manifest.events
  const emittedEvents = manifest?.events?.emits || [];
  const listenedEvents = manifest?.events?.listens || [];

  // Helper to get icon for port type
  const getPortTypeIcon = (type: string): string => {
    const lowerType = type?.toLowerCase() || '';
    if (lowerType.includes('string') || lowerType.includes('text')) return 'type';
    if (lowerType.includes('number') || lowerType.includes('int') || lowerType.includes('float')) return 'hash';
    if (lowerType.includes('bool')) return 'toggleLeft';
    if (lowerType.includes('color')) return 'palette';
    if (lowerType.includes('date') || lowerType.includes('time')) return 'calendar';
    if (lowerType.includes('image') || lowerType.includes('media')) return 'image';
    if (lowerType.includes('url') || lowerType.includes('link')) return 'link';
    if (lowerType.includes('array') || lowerType.includes('list')) return 'list';
    if (lowerType.includes('object') || lowerType.includes('json')) return 'braces';
    if (lowerType.includes('event') || lowerType.includes('trigger')) return 'zap';
    return 'circle';
  };

  const hasBindings = bindableInputs.length > 0;
  const hasEvents = eventInputs.length > 0 || emittedEvents.length > 0 || listenedEvents.length > 0;

  if (!hasBindings && !hasEvents) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 32,
        color: theme.text.tertiary,
        textAlign: 'center',
      }}>
        <SNIcon name="link" size="lg" style={{ marginBottom: 12, opacity: 0.5 }} />
        <p style={{ margin: 0, fontSize: 12 }}>
          No bindings available
        </p>
        <p style={{ margin: '8px 0 0', fontSize: 11 }}>
          {manifest
            ? 'This widget has no bindable inputs or events defined.'
            : 'No manifest found for this widget.'}
        </p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {hasBindings && (
        <CollapsibleSection title="Input Bindings" icon="link" defaultExpanded>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {bindableInputs.map((input) => {
              const highlighted = isHighlighted(widget.id, input.name);
              return (
                <div
                  key={input.name}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: 10,
                    background: highlighted ? 'rgba(139, 92, 246, 0.15)' : theme.bg.tertiary,
                    borderRadius: 8,
                    borderLeft: highlighted ? `3px solid ${theme.accentPurple}` : '3px solid transparent',
                    boxShadow: highlighted ? `0 0 8px rgba(139, 92, 246, 0.3)` : 'none',
                    transition: 'background 0.15s, border-color 0.15s, box-shadow 0.15s',
                    cursor: 'pointer',
                  }}
                  onMouseEnter={() => setHighlight({
                    widgetId: widget.id,
                    propertyName: input.name,
                    direction: 'input',
                    source: 'inspector',
                  })}
                  onMouseLeave={() => clearHighlight()}
                  onClick={() => requestFocusNode(widget.id)}
                >
                  <SNIcon name={getPortTypeIcon(input.type) as any} size="xs" />
                  <div style={{ flex: 1 }}>
                    <div style={{
                      fontSize: 12,
                      color: theme.text.primary,
                      fontWeight: 500,
                    }}>
                      {input.name}
                      {input.required && (
                        <span style={{ color: theme.error, marginLeft: 2 }}>*</span>
                      )}
                    </div>
                    {input.description && (
                      <div style={{
                        fontSize: 10,
                        color: theme.text.tertiary,
                        marginTop: 2,
                      }}>
                        {input.description}
                      </div>
                    )}
                  </div>
                  <div style={{
                    padding: '2px 8px',
                    background: theme.bg.secondary,
                    borderRadius: 4,
                    fontSize: 10,
                    color: theme.text.tertiary,
                    fontFamily: 'monospace',
                  }}>
                    {input.portType || input.type}
                  </div>
                </div>
              );
            })}
          </div>
        </CollapsibleSection>
      )}

      {hasEvents && (
        <CollapsibleSection title="Events" icon="zap" defaultExpanded>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {/* Event Inputs (triggers) */}
            {eventInputs.map((event) => (
              <div
                key={event.name}
                style={{
                  padding: 10,
                  background: theme.bg.tertiary,
                  borderRadius: 8,
                }}
              >
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}>
                  <SNIcon name="zap" size="xs" style={{ color: theme.warning }} />
                  <span style={{
                    fontSize: 12,
                    fontWeight: 500,
                    color: theme.text.primary,
                  }}>
                    {event.name}
                  </span>
                  <span style={{
                    marginLeft: 'auto',
                    padding: '2px 6px',
                    background: 'rgba(245, 158, 11, 0.15)',
                    borderRadius: 4,
                    fontSize: 10,
                    color: theme.warning,
                  }}>
                    Input
                  </span>
                </div>
                {event.description && (
                  <div style={{
                    fontSize: 10,
                    color: theme.text.tertiary,
                    marginTop: 4,
                    paddingLeft: 22,
                  }}>
                    {event.description}
                  </div>
                )}
              </div>
            ))}

            {/* Emitted Events */}
            {emittedEvents.map((event) => (
              <div
                key={event}
                style={{
                  padding: 10,
                  background: theme.bg.tertiary,
                  borderRadius: 8,
                }}
              >
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}>
                  <SNIcon name="send" size="xs" style={{ color: theme.success }} />
                  <span style={{
                    fontSize: 12,
                    fontWeight: 500,
                    color: theme.text.primary,
                  }}>
                    {event}
                  </span>
                  <span style={{
                    marginLeft: 'auto',
                    padding: '2px 6px',
                    background: 'rgba(34, 197, 94, 0.15)',
                    borderRadius: 4,
                    fontSize: 10,
                    color: theme.success,
                  }}>
                    Emits
                  </span>
                </div>
              </div>
            ))}

            {/* Listened Events */}
            {listenedEvents.map((event) => (
              <div
                key={event}
                style={{
                  padding: 10,
                  background: theme.bg.tertiary,
                  borderRadius: 8,
                }}
              >
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                }}>
                  <SNIcon name="radio" size="xs" style={{ color: theme.accentPurple }} />
                  <span style={{
                    fontSize: 12,
                    fontWeight: 500,
                    color: theme.text.primary,
                  }}>
                    {event}
                  </span>
                  <span style={{
                    marginLeft: 'auto',
                    padding: '2px 6px',
                    background: 'rgba(139, 92, 246, 0.15)',
                    borderRadius: 4,
                    fontSize: 10,
                    color: theme.accentPurple,
                  }}>
                    Listens
                  </span>
                </div>
              </div>
            ))}
          </div>
        </CollapsibleSection>
      )}
    </div>
  );
};

interface UILayerTabContentProps {
  widget: WidgetInstance;
}

const UILayerTabContent: React.FC<UILayerTabContentProps> = ({ widget }) => {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <CollapsibleSection title="Visual" icon="eye" defaultExpanded>
        <FieldRow label="Opacity">
          <input
            type="range"
            min="0"
            max="100"
            defaultValue="100"
            style={{ flex: 1 }}
          />
          <span style={{ fontSize: 11, color: theme.text.tertiary, width: 32 }}>
            100%
          </span>
        </FieldRow>
        <FieldRow label="Visible">
          <input type="checkbox" defaultChecked />
        </FieldRow>
        <FieldRow label="Locked">
          <input type="checkbox" />
        </FieldRow>
      </CollapsibleSection>

      <CollapsibleSection title="Transform" icon="move" defaultExpanded>
        <FieldRow label="Position">
          <input
            type="number"
            defaultValue={widget.position?.x || 0}
            style={{
              width: 60,
              padding: '4px 8px',
              background: theme.bg.tertiary,
              border: `1px solid ${theme.border}`,
              borderRadius: 4,
              color: theme.text.primary,
              fontSize: 11,
            }}
          />
          <input
            type="number"
            defaultValue={widget.position?.y || 0}
            style={{
              width: 60,
              padding: '4px 8px',
              background: theme.bg.tertiary,
              border: `1px solid ${theme.border}`,
              borderRadius: 4,
              color: theme.text.primary,
              fontSize: 11,
            }}
          />
        </FieldRow>
        <FieldRow label="Size">
          <input
            type="number"
            defaultValue={widget.width || 200}
            style={{
              width: 60,
              padding: '4px 8px',
              background: theme.bg.tertiary,
              border: `1px solid ${theme.border}`,
              borderRadius: 4,
              color: theme.text.primary,
              fontSize: 11,
            }}
          />
          <input
            type="number"
            defaultValue={widget.height || 200}
            style={{
              width: 60,
              padding: '4px 8px',
              background: theme.bg.tertiary,
              border: `1px solid ${theme.border}`,
              borderRadius: 4,
              color: theme.text.primary,
              fontSize: 11,
            }}
          />
        </FieldRow>
      </CollapsibleSection>
    </div>
  );
};

interface OutputsTabContentProps {
  widget: WidgetInstance;
  manifest: WidgetManifest | null;
}

const OutputsTabContent: React.FC<OutputsTabContentProps> = ({ widget, manifest }) => {
  const { setHighlight, clearHighlight, isHighlighted, requestFocusNode } = usePortHighlightStore();

  // Get outputs from manifest
  const outputs = useMemo(() => {
    if (!manifest?.outputs) return [];
    return Object.entries(manifest.outputs).map(([name, schema]) => ({
      name,
      type: schema.type,
      portType: schema.portType,
      description: schema.description,
    }));
  }, [manifest]);

  // Helper to get icon for port type
  const getPortTypeIcon = (type: string): string => {
    const lowerType = type?.toLowerCase() || '';
    if (lowerType.includes('string') || lowerType.includes('text')) return 'type';
    if (lowerType.includes('number') || lowerType.includes('int') || lowerType.includes('float')) return 'hash';
    if (lowerType.includes('bool')) return 'toggleLeft';
    if (lowerType.includes('color')) return 'palette';
    if (lowerType.includes('date') || lowerType.includes('time')) return 'calendar';
    if (lowerType.includes('image') || lowerType.includes('media')) return 'image';
    if (lowerType.includes('url') || lowerType.includes('link')) return 'link';
    if (lowerType.includes('array') || lowerType.includes('list')) return 'list';
    if (lowerType.includes('object') || lowerType.includes('json')) return 'braces';
    if (lowerType.includes('event') || lowerType.includes('trigger')) return 'zap';
    return 'circle';
  };

  if (outputs.length === 0) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 32,
        color: theme.text.tertiary,
        textAlign: 'center',
      }}>
        <SNIcon name="share2" size="lg" style={{ marginBottom: 12, opacity: 0.5 }} />
        <p style={{ margin: 0, fontSize: 12 }}>
          No outputs available
        </p>
        <p style={{ margin: '8px 0 0', fontSize: 11 }}>
          {manifest
            ? 'This widget does not emit any outputs.'
            : 'No manifest found for this widget.'}
        </p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <CollapsibleSection title="Output Ports" icon="share2" defaultExpanded>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {outputs.map((output) => {
            const highlighted = isHighlighted(widget.id, output.name);
            return (
              <div
                key={output.name}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: 10,
                  background: highlighted ? 'rgba(139, 92, 246, 0.15)' : theme.bg.tertiary,
                  borderRadius: 8,
                  borderLeft: highlighted ? `3px solid ${theme.accentPurple}` : '3px solid transparent',
                  boxShadow: highlighted ? `0 0 8px rgba(139, 92, 246, 0.3)` : 'none',
                  transition: 'background 0.15s, border-color 0.15s, box-shadow 0.15s',
                  cursor: 'pointer',
                }}
                onMouseEnter={() => setHighlight({
                  widgetId: widget.id,
                  propertyName: output.name,
                  direction: 'output',
                  source: 'inspector',
                })}
                onMouseLeave={() => clearHighlight()}
                onClick={() => requestFocusNode(widget.id)}
              >
                <SNIcon name={getPortTypeIcon(output.type) as any} size="xs" />
                <div style={{ flex: 1 }}>
                  <div style={{
                    fontSize: 12,
                    color: theme.text.primary,
                    fontWeight: 500,
                  }}>
                    {output.name}
                  </div>
                  {output.description && (
                    <div style={{
                      fontSize: 10,
                      color: theme.text.tertiary,
                      marginTop: 2,
                    }}>
                      {output.description}
                    </div>
                  )}
                </div>
                <div style={{
                  padding: '2px 8px',
                  background: 'rgba(34, 197, 94, 0.15)',
                  borderRadius: 4,
                  fontSize: 10,
                  color: theme.success,
                  fontFamily: 'monospace',
                }}>
                  {output.portType || output.type}
                </div>
              </div>
            );
          })}
        </div>
      </CollapsibleSection>
    </div>
  );
};

// =============================================================================
// HELPER COMPONENTS
// =============================================================================

interface CollapsibleSectionProps {
  title: string;
  icon: string;
  defaultExpanded?: boolean;
  children: React.ReactNode;
}

const CollapsibleSection: React.FC<CollapsibleSectionProps> = ({
  title,
  icon,
  defaultExpanded = false,
  children,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <div style={{
      background: theme.bg.secondary,
      border: `1px solid ${theme.border}`,
      borderRadius: 8,
      overflow: 'hidden',
    }}>
      <button
        onClick={() => setExpanded(!expanded)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          width: '100%',
          padding: '10px 12px',
          background: 'transparent',
          border: 'none',
          color: theme.text.primary,
          fontSize: 12,
          fontWeight: 500,
          cursor: 'pointer',
          textAlign: 'left',
        }}
      >
        <SNIcon
          name="chevronDown"
          size="xs"
          style={{
            transform: expanded ? 'rotate(0deg)' : 'rotate(-90deg)',
            transition: 'transform 0.15s',
          }}
        />
        <SNIcon name={icon as any} size="sm" />
        {title}
      </button>
      {expanded && (
        <div style={{
          padding: '0 12px 12px',
        }}>
          {children}
        </div>
      )}
    </div>
  );
};

interface FieldRowProps {
  label: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
}

const FieldRow: React.FC<FieldRowProps> = ({ label, children, style }) => (
  <div style={{
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
    ...style,
  }}>
    <span style={{
      width: 80,
      fontSize: 11,
      color: theme.text.tertiary,
    }}>
      {label}
    </span>
    {children}
  </div>
);

export default LabInspector;
