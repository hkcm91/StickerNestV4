/**
 * SchemaMapper Component
 *
 * Maps Notion database fields to Widget schema fields.
 * Provides visual field mapping with type compatibility indicators.
 */

import React, { useState, useMemo, useCallback, useEffect } from 'react';
import type { NotionDatabase, NotionProperty, NotionPropertyType } from '../../services/bridges/types';
import type { SchemaDefinition, FieldDefinition, FieldType } from '../../types/schema';
import { NOTION_TYPE_MAP } from '../../services/bridges/types';
import { NotionFieldIcon, NOTION_TYPE_LABELS } from './NotionFieldIcon';
import { FIELD_TYPE_METADATA } from '../../types/schema';

// ============================================
// Types
// ============================================

export interface FieldMapping {
  /** Notion property name */
  notionField: string;
  /** Widget field name (or null if unmapped) */
  widgetField: string | null;
  /** Compatibility status */
  compatibility: 'exact' | 'compatible' | 'incompatible';
  /** Is this mapping required? */
  required: boolean;
}

export interface SchemaMappingResult {
  /** All field mappings */
  mappings: FieldMapping[];
  /** Suggested auto-generated mappings */
  autoMappings: Record<string, string>;
  /** Whether all required fields are mapped */
  isComplete: boolean;
}

// ============================================
// Styles
// ============================================

const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 'var(--spacing-3, 12px)',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 'var(--spacing-2, 8px)',
  },
  title: {
    fontSize: 'var(--font-size-sm, 14px)',
    fontWeight: 600,
    color: 'var(--text-primary, #fff)',
  },
  subtitle: {
    fontSize: 'var(--font-size-xs, 12px)',
    color: 'var(--text-secondary, rgba(255, 255, 255, 0.7))',
  },
  autoMapButton: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    padding: '6px 12px',
    borderRadius: 'var(--radius-sm, 6px)',
    border: '1px solid var(--accent-primary, #6366f1)',
    backgroundColor: 'transparent',
    color: 'var(--accent-primary, #6366f1)',
    fontSize: 'var(--font-size-xs, 12px)',
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  mappingList: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 'var(--spacing-2, 8px)',
    maxHeight: '350px',
    overflowY: 'auto' as const,
    padding: '4px',
  },
  mappingRow: {
    display: 'grid',
    gridTemplateColumns: '1fr auto 1fr',
    alignItems: 'center',
    gap: 'var(--spacing-3, 12px)',
    padding: 'var(--spacing-3, 12px)',
    borderRadius: 'var(--radius-md, 8px)',
    backgroundColor: 'var(--surface-secondary, rgba(255, 255, 255, 0.05))',
    transition: 'background-color 0.2s',
  },
  mappingRowMapped: {
    backgroundColor: 'var(--success-bg, rgba(34, 197, 94, 0.1))',
    border: '1px solid var(--success-border, rgba(34, 197, 94, 0.3))',
  },
  mappingRowIncompatible: {
    backgroundColor: 'var(--warning-bg, rgba(251, 146, 60, 0.1))',
    border: '1px solid var(--warning-border, rgba(251, 146, 60, 0.3))',
  },
  fieldBox: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2, 8px)',
    padding: '8px 12px',
    borderRadius: 'var(--radius-sm, 6px)',
    backgroundColor: 'var(--surface-primary, rgba(255, 255, 255, 0.03))',
    minHeight: '40px',
  },
  fieldName: {
    fontSize: 'var(--font-size-sm, 14px)',
    fontWeight: 500,
    color: 'var(--text-primary, #fff)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap' as const,
  },
  fieldType: {
    fontSize: '10px',
    color: 'var(--text-tertiary, rgba(255, 255, 255, 0.5))',
    textTransform: 'uppercase' as const,
    marginLeft: 'auto',
    flexShrink: 0,
  },
  arrowContainer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '40px',
  },
  arrow: {
    color: 'var(--text-tertiary, rgba(255, 255, 255, 0.5))',
  },
  arrowMapped: {
    color: 'var(--success-text, #22c55e)',
  },
  select: {
    width: '100%',
    padding: '8px 12px',
    borderRadius: 'var(--radius-sm, 6px)',
    border: '1px solid var(--border-color, rgba(255, 255, 255, 0.2))',
    backgroundColor: 'var(--surface-primary, rgba(255, 255, 255, 0.03))',
    color: 'var(--text-primary, #fff)',
    fontSize: 'var(--font-size-sm, 14px)',
    outline: 'none',
    cursor: 'pointer',
    appearance: 'none' as const,
  },
  selectWrapper: {
    position: 'relative' as const,
    display: 'flex',
    alignItems: 'center',
  },
  selectArrow: {
    position: 'absolute' as const,
    right: '12px',
    pointerEvents: 'none' as const,
    color: 'var(--text-tertiary, rgba(255, 255, 255, 0.5))',
  },
  compatibilityBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    padding: '2px 8px',
    borderRadius: '10px',
    fontSize: '10px',
    fontWeight: 500,
  },
  compatibilityExact: {
    backgroundColor: 'rgba(34, 197, 94, 0.2)',
    color: '#22c55e',
  },
  compatibilityCompatible: {
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    color: '#3b82f6',
  },
  compatibilityIncompatible: {
    backgroundColor: 'rgba(251, 146, 60, 0.2)',
    color: '#fb923c',
  },
  footer: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 'var(--spacing-3, 12px)',
    borderTop: '1px solid var(--border-color, rgba(255, 255, 255, 0.1))',
  },
  statusText: {
    fontSize: 'var(--font-size-xs, 12px)',
    color: 'var(--text-secondary, rgba(255, 255, 255, 0.7))',
  },
  statusComplete: {
    color: 'var(--success-text, #22c55e)',
  },
};

// ============================================
// Icons
// ============================================

const ArrowRightIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M5 12h14M12 5l7 7-7 7" />
  </svg>
);

const ChevronDownIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M6 9l6 6 6-6" />
  </svg>
);

const WandIcon: React.FC<{ size?: number }> = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M7.5 5.6L10 7 8.6 4.5 10 2 7.5 3.4 5 2l1.4 2.5L5 7zm12 9.8L17 14l1.4 2.5L17 19l2.5-1.4L22 19l-1.4-2.5L22 14zM22 2l-2.5 1.4L17 2l1.4 2.5L17 7l2.5-1.4L22 7l-1.4-2.5zm-7.6 5.9L1.6 20.7c-.6.6-.6 1.6 0 2.2s1.6.6 2.2 0L16.6 10.1l-2.2-2.2z" />
  </svg>
);

// ============================================
// Helper Functions
// ============================================

/**
 * Calculate compatibility between Notion and Widget field types
 */
function getTypeCompatibility(
  notionType: NotionPropertyType,
  widgetType: FieldType
): 'exact' | 'compatible' | 'incompatible' {
  const mappedType = NOTION_TYPE_MAP[notionType];

  if (mappedType === widgetType) {
    return 'exact';
  }

  // Compatible conversions
  const compatiblePairs: [FieldType, FieldType[]][] = [
    ['text', ['richtext', 'url', 'email']],
    ['richtext', ['text']],
    ['number', ['text']],
    ['datetime', ['date', 'text']],
    ['date', ['datetime', 'text']],
    ['enum', ['text', 'enum_multi']],
    ['enum_multi', ['enum', 'text']],
    ['boolean', ['text']],
    ['url', ['text']],
    ['email', ['text']],
    ['asset_ref', ['url', 'text']],
    ['relation', ['text']],
  ];

  for (const [source, targets] of compatiblePairs) {
    if (mappedType === source && targets.includes(widgetType)) {
      return 'compatible';
    }
  }

  return 'incompatible';
}

/**
 * Suggest auto-mappings based on field names and types
 */
function suggestAutoMappings(
  notionProperties: NotionProperty[],
  widgetFields: FieldDefinition[]
): Record<string, string> {
  const mappings: Record<string, string> = {};
  const usedWidgetFields = new Set<string>();

  // First pass: exact name matches
  for (const notionProp of notionProperties) {
    const normalizedName = notionProp.name.toLowerCase().replace(/[^a-z0-9]/g, '');

    for (const widgetField of widgetFields) {
      if (usedWidgetFields.has(widgetField.name)) continue;

      const normalizedWidgetName = widgetField.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      const normalizedDisplayName = (widgetField.displayName || '').toLowerCase().replace(/[^a-z0-9]/g, '');

      if (normalizedName === normalizedWidgetName || normalizedName === normalizedDisplayName) {
        const compatibility = getTypeCompatibility(notionProp.type, widgetField.type);
        if (compatibility !== 'incompatible') {
          mappings[notionProp.name] = widgetField.name;
          usedWidgetFields.add(widgetField.name);
          break;
        }
      }
    }
  }

  // Second pass: type-based matches for unmapped required fields
  for (const widgetField of widgetFields) {
    if (usedWidgetFields.has(widgetField.name)) continue;
    if (!widgetField.required) continue;

    for (const notionProp of notionProperties) {
      if (mappings[notionProp.name]) continue;

      const compatibility = getTypeCompatibility(notionProp.type, widgetField.type);
      if (compatibility === 'exact') {
        mappings[notionProp.name] = widgetField.name;
        usedWidgetFields.add(widgetField.name);
        break;
      }
    }
  }

  return mappings;
}

// ============================================
// Component Props
// ============================================

export interface SchemaMapperProps {
  /** Source Notion database */
  database: NotionDatabase;
  /** Target widget schema (optional - if not provided, maps to inferred schema) */
  targetSchema?: SchemaDefinition;
  /** Current field mappings */
  mappings?: Record<string, string>;
  /** Callback when mappings change */
  onMappingsChange: (mappings: Record<string, string>) => void;
  /** Show auto-map button */
  showAutoMap?: boolean;
  /** Additional CSS class */
  className?: string;
}

// ============================================
// Component
// ============================================

export const SchemaMapper: React.FC<SchemaMapperProps> = ({
  database,
  targetSchema,
  mappings: externalMappings,
  onMappingsChange,
  showAutoMap = true,
  className,
}) => {
  const [localMappings, setLocalMappings] = useState<Record<string, string>>(externalMappings || {});

  // Sync with external mappings
  useEffect(() => {
    if (externalMappings) {
      setLocalMappings(externalMappings);
    }
  }, [externalMappings]);

  // Get Notion properties as array
  const notionProperties = useMemo(() => {
    return Object.values(database.properties).sort((a, b) => {
      // Title property first
      if (a.type === 'title') return -1;
      if (b.type === 'title') return 1;
      return a.name.localeCompare(b.name);
    });
  }, [database.properties]);

  // Get widget fields
  const widgetFields = useMemo(() => {
    return targetSchema?.fields || [];
  }, [targetSchema?.fields]);

  // Calculate mapped count
  const mappedCount = useMemo(() => {
    return Object.values(localMappings).filter(Boolean).length;
  }, [localMappings]);

  const totalFields = notionProperties.length;

  // Handle mapping change
  const handleMappingChange = useCallback(
    (notionFieldName: string, widgetFieldName: string | null) => {
      const newMappings = { ...localMappings };

      if (widgetFieldName) {
        newMappings[notionFieldName] = widgetFieldName;
      } else {
        delete newMappings[notionFieldName];
      }

      setLocalMappings(newMappings);
      onMappingsChange(newMappings);
    },
    [localMappings, onMappingsChange]
  );

  // Handle auto-map
  const handleAutoMap = useCallback(() => {
    const suggested = suggestAutoMappings(notionProperties, widgetFields);
    const newMappings = { ...localMappings, ...suggested };
    setLocalMappings(newMappings);
    onMappingsChange(newMappings);
  }, [notionProperties, widgetFields, localMappings, onMappingsChange]);

  return (
    <div style={styles.container} className={className}>
      {/* Header */}
      <div style={styles.header}>
        <div>
          <div style={styles.title}>Field Mapping</div>
          <div style={styles.subtitle}>
            Map Notion fields to widget data slots
          </div>
        </div>

        {showAutoMap && widgetFields.length > 0 && (
          <button
            onClick={handleAutoMap}
            style={styles.autoMapButton}
            title="Auto-map fields based on name and type similarity"
          >
            <WandIcon size={14} />
            Auto-map
          </button>
        )}
      </div>

      {/* Mapping rows */}
      <div style={styles.mappingList}>
        {notionProperties.map((notionProp) => {
          const mappedWidgetField = localMappings[notionProp.name];
          const isMapped = Boolean(mappedWidgetField);
          const widgetField = widgetFields.find((f) => f.name === mappedWidgetField);
          const compatibility = widgetField
            ? getTypeCompatibility(notionProp.type, widgetField.type)
            : null;

          return (
            <div
              key={notionProp.name}
              style={{
                ...styles.mappingRow,
                ...(isMapped ? styles.mappingRowMapped : {}),
                ...(compatibility === 'incompatible' ? styles.mappingRowIncompatible : {}),
              }}
            >
              {/* Notion field */}
              <div style={styles.fieldBox}>
                <NotionFieldIcon type={notionProp.type} size={16} />
                <span style={styles.fieldName}>{notionProp.name}</span>
                <span style={styles.fieldType}>
                  {NOTION_TYPE_LABELS[notionProp.type] || notionProp.type}
                </span>
              </div>

              {/* Arrow */}
              <div style={styles.arrowContainer}>
                <span style={isMapped ? styles.arrowMapped : styles.arrow}>
                  <ArrowRightIcon size={20} />
                </span>
              </div>

              {/* Widget field selector */}
              <div style={styles.selectWrapper}>
                <select
                  value={mappedWidgetField || ''}
                  onChange={(e) =>
                    handleMappingChange(notionProp.name, e.target.value || null)
                  }
                  style={styles.select}
                >
                  <option value="">-- Not mapped --</option>
                  {widgetFields.map((field) => {
                    const fieldCompat = getTypeCompatibility(notionProp.type, field.type);
                    const metadata = FIELD_TYPE_METADATA[field.type];
                    return (
                      <option key={field.name} value={field.name}>
                        {field.displayName || field.name} ({metadata?.label || field.type})
                        {fieldCompat === 'exact' && ' *'}
                        {field.required && ' (required)'}
                      </option>
                    );
                  })}
                </select>
                <span style={styles.selectArrow}>
                  <ChevronDownIcon size={16} />
                </span>
              </div>

              {/* Compatibility badge */}
              {compatibility && (
                <span
                  style={{
                    ...styles.compatibilityBadge,
                    ...(compatibility === 'exact'
                      ? styles.compatibilityExact
                      : compatibility === 'compatible'
                        ? styles.compatibilityCompatible
                        : styles.compatibilityIncompatible),
                    position: 'absolute',
                    right: '-80px',
                    display: 'none', // Hidden by default, shown on hover
                  }}
                >
                  {compatibility}
                </span>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer status */}
      <div style={styles.footer}>
        <span
          style={{
            ...styles.statusText,
            ...(mappedCount === totalFields ? styles.statusComplete : {}),
          }}
        >
          {mappedCount} of {totalFields} fields mapped
        </span>

        {mappedCount === totalFields && (
          <span style={{ ...styles.statusText, ...styles.statusComplete }}>
            All fields mapped
          </span>
        )}
      </div>
    </div>
  );
};

export default SchemaMapper;
