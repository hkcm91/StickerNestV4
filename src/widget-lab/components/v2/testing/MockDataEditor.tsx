/**
 * StickerNest Widget Lab - Mock Data Editor
 *
 * Interactive editor for creating and managing mock data:
 * - Schema-aware field editing
 * - JSON editor mode
 * - Preset management (save/load)
 * - Auto-generation based on field types
 */

import React, { useState, useCallback, useMemo } from 'react';
import { SNIcon } from '../../../../shared-ui/SNIcon';
import { theme } from '../../../theme';
import type { WidgetManifest } from '../../../../types/manifest';
import type { MockDataConfig } from '../../../types/testing.types';

// =============================================================================
// TYPES
// =============================================================================

export interface MockDataEditorProps {
  manifest: WidgetManifest | null;
  initialData?: Record<string, unknown>;
  onChange: (data: Record<string, unknown>) => void;
  onSavePreset?: (name: string, data: Record<string, unknown>) => void;
  presets?: MockDataPreset[];
  onLoadPreset?: (preset: MockDataPreset) => void;
}

export interface MockDataPreset {
  id: string;
  name: string;
  description?: string;
  data: Record<string, unknown>;
  createdAt: string;
}

type EditorMode = 'form' | 'json';

// =============================================================================
// COMPONENT
// =============================================================================

export const MockDataEditor: React.FC<MockDataEditorProps> = ({
  manifest,
  initialData = {},
  onChange,
  onSavePreset,
  presets = [],
  onLoadPreset,
}) => {
  const [mode, setMode] = useState<EditorMode>('form');
  const [data, setData] = useState<Record<string, unknown>>(initialData);
  const [jsonText, setJsonText] = useState<string>(JSON.stringify(initialData, null, 2));
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [presetName, setPresetName] = useState('');
  const [showPresetDialog, setShowPresetDialog] = useState(false);

  // Get input definitions from manifest
  const inputFields = useMemo(() => {
    if (!manifest?.inputs) return [];
    return Object.entries(manifest.inputs).map(([name, def]) => ({
      name,
      type: def.type,
      label: def.label || name,
      description: def.description,
      required: def.required || false,
      defaultValue: def.defaultValue,
    }));
  }, [manifest]);

  // Update data and notify parent
  const updateData = useCallback((newData: Record<string, unknown>) => {
    setData(newData);
    setJsonText(JSON.stringify(newData, null, 2));
    onChange(newData);
  }, [onChange]);

  // Handle field change
  const handleFieldChange = useCallback((fieldName: string, value: unknown) => {
    const newData = { ...data, [fieldName]: value };
    updateData(newData);
  }, [data, updateData]);

  // Handle JSON text change
  const handleJsonChange = useCallback((text: string) => {
    setJsonText(text);
    try {
      const parsed = JSON.parse(text);
      setJsonError(null);
      setData(parsed);
      onChange(parsed);
    } catch (e) {
      setJsonError(e instanceof Error ? e.message : 'Invalid JSON');
    }
  }, [onChange]);

  // Generate mock value based on type
  const generateMockValue = useCallback((type: string, fieldName: string): unknown => {
    switch (type) {
      case 'string':
        return `Sample ${fieldName}`;
      case 'number':
        return Math.floor(Math.random() * 100);
      case 'boolean':
        return Math.random() > 0.5;
      case 'array':
        return ['item1', 'item2', 'item3'];
      case 'object':
        return { key: 'value' };
      default:
        return null;
    }
  }, []);

  // Auto-fill all fields with mock data
  const handleAutoFill = useCallback(() => {
    const newData: Record<string, unknown> = {};
    for (const field of inputFields) {
      newData[field.name] = field.defaultValue ?? generateMockValue(field.type, field.name);
    }
    updateData(newData);
  }, [inputFields, generateMockValue, updateData]);

  // Clear all data
  const handleClear = useCallback(() => {
    updateData({});
  }, [updateData]);

  // Save preset
  const handleSavePreset = useCallback(() => {
    if (presetName.trim() && onSavePreset) {
      onSavePreset(presetName.trim(), data);
      setPresetName('');
      setShowPresetDialog(false);
    }
  }, [presetName, data, onSavePreset]);

  // Render field editor based on type
  const renderFieldEditor = (field: {
    name: string;
    type: string;
    label: string;
    description?: string;
    required: boolean;
  }) => {
    const value = data[field.name];

    const fieldStyle: React.CSSProperties = {
      marginBottom: 16,
    };

    const labelStyle: React.CSSProperties = {
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      fontSize: 12,
      fontWeight: 500,
      color: theme.text.secondary,
      marginBottom: 6,
    };

    const inputStyle: React.CSSProperties = {
      width: '100%',
      padding: '8px 10px',
      fontSize: 13,
      border: `1px solid ${theme.border}`,
      borderRadius: 6,
      background: theme.bgDeep,
      color: theme.text.primary,
      outline: 'none',
    };

    switch (field.type) {
      case 'boolean':
        return (
          <div style={fieldStyle} key={field.name}>
            <label style={{ ...labelStyle, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={Boolean(value)}
                onChange={(e) => handleFieldChange(field.name, e.target.checked)}
                style={{ marginRight: 8 }}
              />
              {field.label}
              {field.required && <span style={{ color: theme.accentRed }}>*</span>}
            </label>
            {field.description && (
              <div style={{ fontSize: 11, color: theme.text.tertiary, marginTop: 4 }}>
                {field.description}
              </div>
            )}
          </div>
        );

      case 'number':
        return (
          <div style={fieldStyle} key={field.name}>
            <label style={labelStyle}>
              {field.label}
              {field.required && <span style={{ color: theme.accentRed }}>*</span>}
            </label>
            <input
              type="number"
              value={typeof value === 'number' ? value : ''}
              onChange={(e) => handleFieldChange(field.name, e.target.value ? Number(e.target.value) : undefined)}
              placeholder={`Enter ${field.label}`}
              style={inputStyle}
            />
            {field.description && (
              <div style={{ fontSize: 11, color: theme.text.tertiary, marginTop: 4 }}>
                {field.description}
              </div>
            )}
          </div>
        );

      case 'array':
      case 'object':
        return (
          <div style={fieldStyle} key={field.name}>
            <label style={labelStyle}>
              {field.label}
              {field.required && <span style={{ color: theme.accentRed }}>*</span>}
              <span style={{ fontSize: 10, color: theme.text.tertiary }}>({field.type})</span>
            </label>
            <textarea
              value={value ? JSON.stringify(value, null, 2) : ''}
              onChange={(e) => {
                try {
                  const parsed = JSON.parse(e.target.value);
                  handleFieldChange(field.name, parsed);
                } catch {
                  // Keep the text even if invalid JSON
                }
              }}
              placeholder={field.type === 'array' ? '["item1", "item2"]' : '{"key": "value"}'}
              style={{
                ...inputStyle,
                minHeight: 80,
                fontFamily: 'monospace',
                fontSize: 12,
                resize: 'vertical',
              }}
            />
            {field.description && (
              <div style={{ fontSize: 11, color: theme.text.tertiary, marginTop: 4 }}>
                {field.description}
              </div>
            )}
          </div>
        );

      case 'string':
      default:
        return (
          <div style={fieldStyle} key={field.name}>
            <label style={labelStyle}>
              {field.label}
              {field.required && <span style={{ color: theme.accentRed }}>*</span>}
            </label>
            <input
              type="text"
              value={typeof value === 'string' ? value : ''}
              onChange={(e) => handleFieldChange(field.name, e.target.value)}
              placeholder={`Enter ${field.label}`}
              style={inputStyle}
            />
            {field.description && (
              <div style={{ fontSize: 11, color: theme.text.tertiary, marginTop: 4 }}>
                {field.description}
              </div>
            )}
          </div>
        );
    }
  };

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100%',
      background: theme.bgPanel,
    }}>
      {/* Header */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '12px 16px',
        borderBottom: `1px solid ${theme.border}`,
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
        }}>
          <SNIcon name="database" size="sm" />
          <span style={{ fontSize: 14, fontWeight: 600, color: theme.text.primary }}>
            Mock Data
          </span>
        </div>

        {/* Mode Toggle */}
        <div style={{
          display: 'flex',
          gap: 4,
          background: theme.bgDeep,
          borderRadius: 6,
          padding: 2,
        }}>
          <button
            onClick={() => setMode('form')}
            style={{
              padding: '4px 10px',
              fontSize: 12,
              border: 'none',
              borderRadius: 4,
              cursor: 'pointer',
              background: mode === 'form' ? theme.accentPurple : 'transparent',
              color: mode === 'form' ? '#fff' : theme.text.secondary,
            }}
          >
            Form
          </button>
          <button
            onClick={() => setMode('json')}
            style={{
              padding: '4px 10px',
              fontSize: 12,
              border: 'none',
              borderRadius: 4,
              cursor: 'pointer',
              background: mode === 'json' ? theme.accentPurple : 'transparent',
              color: mode === 'json' ? '#fff' : theme.text.secondary,
            }}
          >
            JSON
          </button>
        </div>
      </div>

      {/* Toolbar */}
      <div style={{
        display: 'flex',
        gap: 8,
        padding: '8px 16px',
        borderBottom: `1px solid ${theme.border}`,
      }}>
        <button
          onClick={handleAutoFill}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '6px 10px',
            fontSize: 12,
            border: `1px solid ${theme.border}`,
            borderRadius: 6,
            background: theme.bgDeep,
            color: theme.text.secondary,
            cursor: 'pointer',
          }}
        >
          <SNIcon name="zap" size="xs" />
          Auto-fill
        </button>
        <button
          onClick={handleClear}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '6px 10px',
            fontSize: 12,
            border: `1px solid ${theme.border}`,
            borderRadius: 6,
            background: theme.bgDeep,
            color: theme.text.secondary,
            cursor: 'pointer',
          }}
        >
          <SNIcon name="trash2" size="xs" />
          Clear
        </button>
        {onSavePreset && (
          <button
            onClick={() => setShowPresetDialog(true)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              padding: '6px 10px',
              fontSize: 12,
              border: `1px solid ${theme.border}`,
              borderRadius: 6,
              background: theme.bgDeep,
              color: theme.text.secondary,
              cursor: 'pointer',
            }}
          >
            <SNIcon name="save" size="xs" />
            Save Preset
          </button>
        )}
      </div>

      {/* Presets Dropdown */}
      {presets.length > 0 && (
        <div style={{
          padding: '8px 16px',
          borderBottom: `1px solid ${theme.border}`,
        }}>
          <select
            onChange={(e) => {
              const preset = presets.find(p => p.id === e.target.value);
              if (preset && onLoadPreset) {
                onLoadPreset(preset);
                updateData(preset.data);
              }
            }}
            style={{
              width: '100%',
              padding: '6px 10px',
              fontSize: 12,
              border: `1px solid ${theme.border}`,
              borderRadius: 6,
              background: theme.bgDeep,
              color: theme.text.primary,
              outline: 'none',
            }}
            defaultValue=""
          >
            <option value="" disabled>Load preset...</option>
            {presets.map(preset => (
              <option key={preset.id} value={preset.id}>
                {preset.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Content */}
      <div style={{
        flex: 1,
        overflow: 'auto',
        padding: 16,
      }}>
        {mode === 'form' ? (
          inputFields.length > 0 ? (
            <div>
              {inputFields.map(field => renderFieldEditor(field))}
            </div>
          ) : (
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              color: theme.text.tertiary,
              textAlign: 'center',
              padding: 32,
            }}>
              <SNIcon name="alertCircle" size="lg" style={{ marginBottom: 12 }} />
              <p style={{ margin: 0, fontSize: 13 }}>
                No input fields defined in manifest.
              </p>
              <p style={{ margin: '8px 0 0', fontSize: 12 }}>
                Switch to JSON mode to enter data manually.
              </p>
            </div>
          )
        ) : (
          <div style={{ height: '100%' }}>
            <textarea
              value={jsonText}
              onChange={(e) => handleJsonChange(e.target.value)}
              style={{
                width: '100%',
                height: '100%',
                minHeight: 200,
                padding: 12,
                fontSize: 12,
                fontFamily: 'monospace',
                border: `1px solid ${jsonError ? theme.accentRed : theme.border}`,
                borderRadius: 6,
                background: theme.bgDeep,
                color: theme.text.primary,
                outline: 'none',
                resize: 'none',
              }}
              placeholder='{\n  "key": "value"\n}'
            />
            {jsonError && (
              <div style={{
                marginTop: 8,
                padding: '8px 12px',
                fontSize: 12,
                color: theme.accentRed,
                background: `${theme.accentRed}20`,
                borderRadius: 6,
              }}>
                {jsonError}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Save Preset Dialog */}
      {showPresetDialog && (
        <div style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000,
        }}>
          <div style={{
            background: theme.bgPanel,
            borderRadius: 12,
            padding: 24,
            width: 300,
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.3)',
          }}>
            <h3 style={{
              margin: '0 0 16px',
              fontSize: 16,
              fontWeight: 600,
              color: theme.text.primary,
            }}>
              Save Preset
            </h3>
            <input
              type="text"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              placeholder="Preset name"
              style={{
                width: '100%',
                padding: '10px 12px',
                fontSize: 14,
                border: `1px solid ${theme.border}`,
                borderRadius: 6,
                background: theme.bgDeep,
                color: theme.text.primary,
                outline: 'none',
                marginBottom: 16,
              }}
              autoFocus
            />
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button
                onClick={() => setShowPresetDialog(false)}
                style={{
                  padding: '8px 16px',
                  fontSize: 13,
                  border: `1px solid ${theme.border}`,
                  borderRadius: 6,
                  background: 'transparent',
                  color: theme.text.secondary,
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                onClick={handleSavePreset}
                disabled={!presetName.trim()}
                style={{
                  padding: '8px 16px',
                  fontSize: 13,
                  border: 'none',
                  borderRadius: 6,
                  background: theme.accentPurple,
                  color: '#fff',
                  cursor: presetName.trim() ? 'pointer' : 'not-allowed',
                  opacity: presetName.trim() ? 1 : 0.5,
                }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MockDataEditor;
