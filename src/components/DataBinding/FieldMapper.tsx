/**
 * Field Mapper Component
 *
 * UI for mapping widget roles to schema fields.
 * Shows required indicators and filters by compatible types.
 */

import React, { useMemo, useCallback } from 'react';
import { AlertCircle, Check, ChevronDown, Info } from 'lucide-react';
import { getCompatibleFields } from '../../services/FieldAutoMapper';
import { FIELD_TYPE_METADATA } from '../../types/schema';
import type { FieldDefinition, FieldType } from '../../types/schema';
import type { DataBindingDeclaration, FieldRequirement } from '../../types/view-widget';

// ============================================
// Types
// ============================================

interface FieldMapperProps {
  /** Widget's data binding declaration */
  dataBinding: DataBindingDeclaration;
  /** Available schema fields */
  schemaFields: FieldDefinition[];
  /** Current field mappings */
  mappings: Record<string, string>;
  /** Callback when mappings change */
  onMappingsChange: (mappings: Record<string, string>) => void;
  /** Accent color */
  accentColor?: string;
}

// ============================================
// Component
// ============================================

export const FieldMapper: React.FC<FieldMapperProps> = ({
  dataBinding,
  schemaFields,
  mappings,
  onMappingsChange,
  accentColor = '#8b5cf6',
}) => {
  // Combine required and optional fields
  const allFields = useMemo(() => {
    return [
      ...dataBinding.requiredFields.map((f) => ({ ...f, isRequired: true })),
      ...dataBinding.optionalFields.map((f) => ({ ...f, isRequired: false })),
    ];
  }, [dataBinding]);

  // Handle mapping change
  const handleMappingChange = useCallback(
    (role: string, fieldName: string) => {
      const newMappings = { ...mappings };
      if (fieldName === '') {
        delete newMappings[role];
      } else {
        newMappings[role] = fieldName;
      }
      onMappingsChange(newMappings);
    },
    [mappings, onMappingsChange]
  );

  return (
    <div
      style={{
        border: '1px solid rgba(255, 255, 255, 0.1)',
        borderRadius: 8,
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 8,
          padding: '10px 16px',
          background: 'rgba(255, 255, 255, 0.03)',
          borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
        }}
      >
        <div style={{ fontSize: 11, fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase' }}>
          Widget Field
        </div>
        <div style={{ fontSize: 11, fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase' }}>
          Schema Field
        </div>
      </div>

      {/* Rows */}
      <div>
        {allFields.map((field, index) => (
          <FieldMappingRow
            key={field.role}
            field={field}
            schemaFields={schemaFields}
            mappedTo={mappings[field.role] ?? ''}
            onChange={(value) => handleMappingChange(field.role, value)}
            accentColor={accentColor}
            isLast={index === allFields.length - 1}
          />
        ))}
      </div>
    </div>
  );
};

// ============================================
// Field Mapping Row
// ============================================

interface FieldMappingRowProps {
  field: FieldRequirement & { isRequired: boolean };
  schemaFields: FieldDefinition[];
  mappedTo: string;
  onChange: (value: string) => void;
  accentColor: string;
  isLast: boolean;
}

const FieldMappingRow: React.FC<FieldMappingRowProps> = ({
  field,
  schemaFields,
  mappedTo,
  onChange,
  accentColor,
  isLast,
}) => {
  // Get compatible fields for this role
  const compatibleFields = useMemo(() => {
    return getCompatibleFields(field, schemaFields);
  }, [field, schemaFields]);

  // Check if currently mapped field is valid
  const mappedField = schemaFields.find((f) => f.name === mappedTo);
  const isValidMapping = mappedTo === '' || compatibleFields.some((f) => f.name === mappedTo);
  const isMapped = mappedTo !== '';

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: 8,
        padding: '12px 16px',
        borderBottom: isLast ? 'none' : '1px solid rgba(255, 255, 255, 0.05)',
        alignItems: 'center',
      }}
    >
      {/* Widget Field */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 13, color: '#e2e8f0', fontWeight: 500 }}>{field.role}</span>
            {field.isRequired && (
              <span
                style={{
                  fontSize: 10,
                  fontWeight: 600,
                  color: '#f87171',
                  padding: '2px 4px',
                  background: 'rgba(248, 113, 113, 0.1)',
                  borderRadius: 4,
                }}
              >
                Required
              </span>
            )}
          </div>
          <div
            style={{
              fontSize: 11,
              color: '#64748b',
              marginTop: 2,
              display: 'flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <span>{field.description}</span>
          </div>
          <div style={{ fontSize: 10, color: '#475569', marginTop: 4 }}>
            Types: {field.types.map((t) => FIELD_TYPE_METADATA[t]?.label ?? t).join(', ')}
          </div>
        </div>
      </div>

      {/* Schema Field Selector */}
      <div style={{ position: 'relative' }}>
        <select
          value={mappedTo}
          onChange={(e) => onChange(e.target.value)}
          style={{
            width: '100%',
            padding: '10px 36px 10px 12px',
            background: isMapped
              ? `${accentColor}11`
              : 'rgba(255, 255, 255, 0.05)',
            border: `1px solid ${
              !isValidMapping
                ? 'rgba(248, 113, 113, 0.5)'
                : isMapped
                ? `${accentColor}44`
                : 'rgba(255, 255, 255, 0.1)'
            }`,
            borderRadius: 6,
            color: '#e2e8f0',
            fontSize: 13,
            cursor: 'pointer',
            outline: 'none',
            appearance: 'none',
            WebkitAppearance: 'none',
            MozAppearance: 'none',
          }}
        >
          <option value="">{field.isRequired ? 'Select a field...' : '(none)'}</option>

          {/* Compatible fields (highlighted) */}
          {compatibleFields.length > 0 && (
            <optgroup label="Compatible fields">
              {compatibleFields.map((f) => (
                <option key={f.name} value={f.name}>
                  {f.displayName ?? f.name} ({FIELD_TYPE_METADATA[f.type]?.label ?? f.type})
                </option>
              ))}
            </optgroup>
          )}

          {/* Other fields (for manual override) */}
          {schemaFields.length > compatibleFields.length && (
            <optgroup label="Other fields">
              {schemaFields
                .filter((f) => !compatibleFields.some((cf) => cf.name === f.name))
                .map((f) => (
                  <option key={f.name} value={f.name}>
                    {f.displayName ?? f.name} ({FIELD_TYPE_METADATA[f.type]?.label ?? f.type})
                  </option>
                ))}
            </optgroup>
          )}
        </select>

        {/* Dropdown indicator */}
        <ChevronDown
          size={14}
          style={{
            position: 'absolute',
            right: 12,
            top: '50%',
            transform: 'translateY(-50%)',
            color: '#64748b',
            pointerEvents: 'none',
          }}
        />

        {/* Status indicator */}
        {isMapped && (
          <div
            style={{
              position: 'absolute',
              left: -24,
              top: '50%',
              transform: 'translateY(-50%)',
            }}
          >
            {isValidMapping ? (
              <Check size={14} style={{ color: '#22c55e' }} />
            ) : (
              <AlertCircle size={14} style={{ color: '#f87171' }} />
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default FieldMapper;
