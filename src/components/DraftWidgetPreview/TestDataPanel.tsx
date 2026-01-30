/**
 * StickerNest - TestDataPanel Component
 * Panel for managing test data inputs for widget preview
 */

import React, { useState, useCallback } from 'react';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNButton } from '../../shared-ui/SNButton';
import type { TestData } from './useDraftPreview';

export interface TestDataPanelProps {
  /** Current test data items */
  testData: TestData[];
  /** Add new test data */
  onAdd: (data: Omit<TestData, 'id'>) => void;
  /** Update test data value */
  onUpdate: (id: string, value: any) => void;
  /** Remove test data */
  onRemove: (id: string) => void;
  /** Clear all test data */
  onClear: () => void;
}

type DataType = 'string' | 'number' | 'boolean' | 'object' | 'array';

const DATA_TYPE_COLORS: Record<DataType, string> = {
  string: '#22c55e',
  number: '#3b82f6',
  boolean: '#f59e0b',
  object: '#8b5cf6',
  array: '#ec4899',
};

const TestDataItem: React.FC<{
  data: TestData;
  onUpdate: (value: any) => void;
  onRemove: () => void;
}> = ({ data, onUpdate, onRemove }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(
    typeof data.value === 'object' ? JSON.stringify(data.value, null, 2) : String(data.value)
  );

  const handleSave = () => {
    let parsedValue: any = editValue;

    switch (data.type) {
      case 'number':
        parsedValue = parseFloat(editValue) || 0;
        break;
      case 'boolean':
        parsedValue = editValue.toLowerCase() === 'true';
        break;
      case 'object':
      case 'array':
        try {
          parsedValue = JSON.parse(editValue);
        } catch {
          // Keep as string if invalid JSON
        }
        break;
    }

    onUpdate(parsedValue);
    setIsEditing(false);
  };

  const typeColor = DATA_TYPE_COLORS[data.type];

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        padding: 10,
        background: 'rgba(255, 255, 255, 0.03)',
        borderRadius: 6,
        borderLeft: `3px solid ${typeColor}`,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span
          style={{
            fontSize: 9,
            fontWeight: 600,
            color: typeColor,
            textTransform: 'uppercase',
            padding: '2px 6px',
            background: `${typeColor}20`,
            borderRadius: 4,
          }}
        >
          {data.type}
        </span>
        <span style={{ fontSize: 12, fontWeight: 500, color: 'rgba(255, 255, 255, 0.9)', flex: 1 }}>
          {data.name}
        </span>
        <button
          onClick={() => setIsEditing(!isEditing)}
          style={{
            background: 'transparent',
            border: 'none',
            color: 'rgba(255, 255, 255, 0.5)',
            cursor: 'pointer',
            padding: 4,
          }}
        >
          <SNIcon name={isEditing ? 'x' : 'edit2'} size={12} />
        </button>
        <button
          onClick={onRemove}
          style={{
            background: 'transparent',
            border: 'none',
            color: 'rgba(255, 255, 255, 0.5)',
            cursor: 'pointer',
            padding: 4,
          }}
        >
          <SNIcon name="trash" size={12} />
        </button>
      </div>

      {isEditing ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {data.type === 'object' || data.type === 'array' ? (
            <textarea
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              style={{
                width: '100%',
                minHeight: 80,
                padding: 8,
                background: 'rgba(0, 0, 0, 0.3)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: 4,
                color: 'rgba(255, 255, 255, 0.9)',
                fontFamily: 'monospace',
                fontSize: 11,
                resize: 'vertical',
              }}
            />
          ) : data.type === 'boolean' ? (
            <select
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              style={{
                padding: 8,
                background: 'rgba(0, 0, 0, 0.3)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: 4,
                color: 'rgba(255, 255, 255, 0.9)',
                fontSize: 12,
              }}
            >
              <option value="true">true</option>
              <option value="false">false</option>
            </select>
          ) : (
            <input
              type={data.type === 'number' ? 'number' : 'text'}
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              style={{
                padding: 8,
                background: 'rgba(0, 0, 0, 0.3)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: 4,
                color: 'rgba(255, 255, 255, 0.9)',
                fontSize: 12,
              }}
            />
          )}
          <SNButton size="sm" variant="primary" onClick={handleSave}>
            Save
          </SNButton>
        </div>
      ) : (
        <div
          style={{
            fontSize: 11,
            fontFamily: 'monospace',
            color: 'rgba(255, 255, 255, 0.7)',
            background: 'rgba(0, 0, 0, 0.2)',
            padding: 6,
            borderRadius: 4,
            maxHeight: 60,
            overflow: 'auto',
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-all',
          }}
        >
          {typeof data.value === 'object' ? JSON.stringify(data.value) : String(data.value)}
        </div>
      )}
    </div>
  );
};

export const TestDataPanel: React.FC<TestDataPanelProps> = ({
  testData,
  onAdd,
  onUpdate,
  onRemove,
  onClear,
}) => {
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<DataType>('string');
  const [newValue, setNewValue] = useState('');

  const handleAddNew = useCallback(() => {
    if (!newName.trim()) return;

    let parsedValue: any = newValue;
    switch (newType) {
      case 'number':
        parsedValue = parseFloat(newValue) || 0;
        break;
      case 'boolean':
        parsedValue = newValue.toLowerCase() === 'true';
        break;
      case 'object':
      case 'array':
        try {
          parsedValue = JSON.parse(newValue || (newType === 'array' ? '[]' : '{}'));
        } catch {
          parsedValue = newType === 'array' ? [] : {};
        }
        break;
    }

    onAdd({ name: newName.trim(), type: newType, value: parsedValue });
    setNewName('');
    setNewValue('');
    setIsAddingNew(false);
  }, [newName, newType, newValue, onAdd]);

  const containerStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    padding: 16,
    background: 'rgba(20, 20, 30, 0.6)',
    borderRadius: 8,
    border: '1px solid rgba(255, 255, 255, 0.1)',
  };

  const headerStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  };

  const titleStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 13,
    fontWeight: 600,
    color: 'rgba(255, 255, 255, 0.9)',
  };

  const listStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    maxHeight: 300,
    overflowY: 'auto',
  };

  return (
    <div style={containerStyle}>
      {/* Header */}
      <div style={headerStyle}>
        <div style={titleStyle}>
          <SNIcon name="database" size={14} />
          <span>Test Data</span>
          {testData.length > 0 && (
            <span style={{ fontSize: 10, color: 'rgba(255, 255, 255, 0.5)' }}>
              ({testData.length})
            </span>
          )}
        </div>
        <div style={{ display: 'flex', gap: 4 }}>
          {testData.length > 0 && (
            <SNButton size="sm" variant="ghost" leftIcon="trash" onClick={onClear}>
              Clear
            </SNButton>
          )}
          <SNButton
            size="sm"
            variant="ghost"
            leftIcon={isAddingNew ? 'x' : 'plus'}
            onClick={() => setIsAddingNew(!isAddingNew)}
          >
            {isAddingNew ? 'Cancel' : 'Add'}
          </SNButton>
        </div>
      </div>

      {/* Add new form */}
      {isAddingNew && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            padding: 12,
            background: 'rgba(139, 92, 246, 0.1)',
            borderRadius: 6,
            border: '1px solid rgba(139, 92, 246, 0.3)',
          }}
        >
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              placeholder="Name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              style={{
                flex: 1,
                padding: 8,
                background: 'rgba(0, 0, 0, 0.3)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: 4,
                color: 'rgba(255, 255, 255, 0.9)',
                fontSize: 12,
              }}
            />
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as DataType)}
              style={{
                padding: 8,
                background: 'rgba(0, 0, 0, 0.3)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: 4,
                color: 'rgba(255, 255, 255, 0.9)',
                fontSize: 12,
              }}
            >
              <option value="string">String</option>
              <option value="number">Number</option>
              <option value="boolean">Boolean</option>
              <option value="object">Object</option>
              <option value="array">Array</option>
            </select>
          </div>
          <input
            type="text"
            placeholder={newType === 'object' ? '{}' : newType === 'array' ? '[]' : 'Value'}
            value={newValue}
            onChange={(e) => setNewValue(e.target.value)}
            style={{
              padding: 8,
              background: 'rgba(0, 0, 0, 0.3)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              borderRadius: 4,
              color: 'rgba(255, 255, 255, 0.9)',
              fontSize: 12,
            }}
          />
          <SNButton size="sm" variant="primary" onClick={handleAddNew}>
            Add Test Data
          </SNButton>
        </div>
      )}

      {/* Test data list */}
      {testData.length > 0 ? (
        <div style={listStyle}>
          {testData.map((data) => (
            <TestDataItem
              key={data.id}
              data={data}
              onUpdate={(value) => onUpdate(data.id, value)}
              onRemove={() => onRemove(data.id)}
            />
          ))}
        </div>
      ) : !isAddingNew ? (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            color: 'rgba(255, 255, 255, 0.5)',
            textAlign: 'center',
          }}
        >
          <SNIcon name="database" size={24} style={{ marginBottom: 8, opacity: 0.5 }} />
          <div style={{ fontSize: 12 }}>No test data</div>
          <div style={{ fontSize: 11, marginTop: 4 }}>
            Add data to inject into the widget preview
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default TestDataPanel;
