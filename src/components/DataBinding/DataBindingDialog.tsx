/**
 * Data Binding Dialog
 *
 * Main dialog for configuring widget data bindings.
 * Includes schema selection, field mapping, query options, and permissions.
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { X, Database, Save, AlertTriangle, RefreshCw, Wand2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { getSchemaRegistryService } from '../../services/SchemaRegistryService';
import { getDataAPIService } from '../../services/DataAPIService';
import { autoMapFields } from '../../services/FieldAutoMapper';
import { useDataAPIStore } from '../../state/useDataAPIStore';
import {
  registerDataBindingDialog,
  unregisterDataBindingDialog,
} from '../../hooks/useWidgetDataBinding';
import { FieldMapper } from './FieldMapper';
import type { DataBindingConfig, QueryOptions } from '../../types/data-api';
import type { SchemaDefinition } from '../../types/schema';
import type { ViewWidgetManifest, DataBindingDeclaration } from '../../types/view-widget';

// ============================================
// Types
// ============================================

interface DataBindingDialogProps {
  /** Accent color for styling */
  accentColor?: string;
}

interface DialogState {
  isOpen: boolean;
  widgetInstanceId: string | null;
  existingBinding: DataBindingConfig | null;
  manifest: ViewWidgetManifest | null;
}

// ============================================
// Component
// ============================================

export const DataBindingDialog: React.FC<DataBindingDialogProps> = ({
  accentColor = '#8b5cf6',
}) => {
  const { user } = useAuth();
  const store = useDataAPIStore();

  // Dialog state
  const [dialogState, setDialogState] = useState<DialogState>({
    isOpen: false,
    widgetInstanceId: null,
    existingBinding: null,
    manifest: null,
  });

  // Form state
  const [schemas, setSchemas] = useState<SchemaDefinition[]>([]);
  const [selectedSchemaId, setSelectedSchemaId] = useState<string | null>(null);
  const [mappings, setMappings] = useState<Record<string, string>>({});
  const [sortField, setSortField] = useState<string>('');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');
  const [limit, setLimit] = useState<number>(50);
  const [canCreate, setCanCreate] = useState(true);
  const [canUpdate, setCanUpdate] = useState(true);
  const [canDelete, setCanDelete] = useState(false);

  // UI state
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Register dialog callback
  useEffect(() => {
    registerDataBindingDialog((widgetInstanceId, binding, manifest) => {
      setDialogState({
        isOpen: true,
        widgetInstanceId,
        existingBinding: binding,
        manifest: manifest ?? null,
      });

      // Pre-fill form from existing binding
      if (binding) {
        setMappings(binding.mappings);
        setCanCreate(binding.canCreate);
        setCanUpdate(binding.canUpdate);
        setCanDelete(binding.canDelete);
        if (binding.defaultQuery) {
          if (binding.defaultQuery.orderBy?.[0]) {
            setSortField(binding.defaultQuery.orderBy[0].field);
            setSortDirection(binding.defaultQuery.orderBy[0].direction);
          }
          if (binding.defaultQuery.limit) {
            setLimit(binding.defaultQuery.limit);
          }
        }
      }
    });

    return () => {
      unregisterDataBindingDialog();
    };
  }, []);

  // Load schemas
  useEffect(() => {
    if (!dialogState.isOpen || !user?.id) return;

    const loadSchemas = async () => {
      setLoading(true);
      setError(null);

      try {
        const service = getSchemaRegistryService(user.id);
        const schemaList = await service.listSchemas();
        setSchemas(schemaList);

        // Pre-select schema from existing binding
        if (dialogState.existingBinding) {
          const [namespace, ...nameParts] = dialogState.existingBinding.source.schema.split('.');
          const schemaName = nameParts.join('.');
          const existingSchema = schemaList.find(
            (s) => s.namespace === namespace && s.name === schemaName
          );
          if (existingSchema) {
            setSelectedSchemaId(existingSchema.id ?? null);
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load schemas');
      } finally {
        setLoading(false);
      }
    };

    loadSchemas();
  }, [dialogState.isOpen, user?.id, dialogState.existingBinding]);

  // Selected schema
  const selectedSchema = useMemo(() => {
    return schemas.find((s) => s.id === selectedSchemaId) ?? null;
  }, [schemas, selectedSchemaId]);

  // Widget data binding requirements
  const dataBindingDeclaration = dialogState.manifest?.dataBinding ?? null;

  // Close dialog
  const handleClose = useCallback(() => {
    setDialogState({
      isOpen: false,
      widgetInstanceId: null,
      existingBinding: null,
      manifest: null,
    });
    setSelectedSchemaId(null);
    setMappings({});
    setSortField('');
    setSortDirection('asc');
    setLimit(50);
    setCanCreate(true);
    setCanUpdate(true);
    setCanDelete(false);
    setError(null);
  }, []);

  // Auto-map fields
  const handleAutoMap = useCallback(() => {
    if (!dataBindingDeclaration || !selectedSchema) return;

    const result = autoMapFields(dataBindingDeclaration, selectedSchema.fields);
    setMappings(result.mappings);
  }, [dataBindingDeclaration, selectedSchema]);

  // Save binding
  const handleSave = useCallback(async () => {
    if (!user?.id || !dialogState.widgetInstanceId || !selectedSchema) return;

    setSaving(true);
    setError(null);

    try {
      const service = getDataAPIService(user.id);

      const defaultQuery: QueryOptions = {};
      if (sortField) {
        defaultQuery.orderBy = [{ field: sortField, direction: sortDirection }];
      }
      if (limit > 0) {
        defaultQuery.limit = limit;
      }

      const config: DataBindingConfig = {
        source: {
          schema: `${selectedSchema.namespace}.${selectedSchema.name}`,
          type: 'schema',
        },
        mappings,
        defaultQuery: Object.keys(defaultQuery).length > 0 ? defaultQuery : undefined,
        canCreate,
        canUpdate,
        canDelete,
      };

      await service.setBinding(dialogState.widgetInstanceId, null, config);
      store.setBinding(dialogState.widgetInstanceId, config);

      handleClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save binding');
    } finally {
      setSaving(false);
    }
  }, [
    user?.id,
    dialogState.widgetInstanceId,
    selectedSchema,
    mappings,
    sortField,
    sortDirection,
    limit,
    canCreate,
    canUpdate,
    canDelete,
    handleClose,
  ]);

  // Check for missing required mappings
  const missingRequired = useMemo(() => {
    if (!dataBindingDeclaration) return [];
    return dataBindingDeclaration.requiredFields
      .filter((f) => !mappings[f.role])
      .map((f) => f.role);
  }, [dataBindingDeclaration, mappings]);

  if (!dialogState.isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.7)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10000,
        padding: 20,
      }}
      onClick={handleClose}
    >
      <div
        style={{
          background: 'rgba(15, 15, 25, 0.98)',
          backdropFilter: 'blur(40px) saturate(200%)',
          borderRadius: 20,
          border: '1px solid rgba(255, 255, 255, 0.15)',
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)',
          width: '100%',
          maxWidth: 600,
          maxHeight: '90vh',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            padding: '20px 24px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: 10,
                background: `${accentColor}22`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: accentColor,
              }}
            >
              <Database size={20} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600, color: '#e2e8f0' }}>
                Configure Data Binding
              </h2>
              <p style={{ margin: 0, fontSize: 12, color: '#94a3b8' }}>
                Connect widget to a data schema
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            style={{
              background: 'rgba(255, 255, 255, 0.1)',
              border: 'none',
              borderRadius: 8,
              width: 32,
              height: 32,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#94a3b8',
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div style={{ flex: 1, overflow: 'auto', padding: 24 }}>
          {/* Error */}
          {error && (
            <div
              style={{
                background: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                borderRadius: 8,
                padding: 12,
                marginBottom: 16,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                color: '#f87171',
                fontSize: 13,
              }}
            >
              <AlertTriangle size={16} />
              {error}
            </div>
          )}

          {/* Schema Selector */}
          <div style={{ marginBottom: 20 }}>
            <label
              style={{
                display: 'block',
                fontSize: 12,
                fontWeight: 500,
                color: '#94a3b8',
                marginBottom: 8,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
              }}
            >
              Data Source
            </label>
            <select
              value={selectedSchemaId ?? ''}
              onChange={(e) => {
                setSelectedSchemaId(e.target.value || null);
                setMappings({}); // Reset mappings when schema changes
              }}
              disabled={loading}
              style={{
                width: '100%',
                padding: '12px 16px',
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: 8,
                color: '#e2e8f0',
                fontSize: 14,
                cursor: 'pointer',
                outline: 'none',
              }}
            >
              <option value="">Select a schema...</option>
              {schemas.map((schema) => (
                <option key={schema.id} value={schema.id}>
                  {schema.namespace}.{schema.name}
                  {schema.displayName ? ` - ${schema.displayName}` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Field Mappings */}
          {selectedSchema && dataBindingDeclaration && (
            <>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 12,
                }}
              >
                <label
                  style={{
                    fontSize: 12,
                    fontWeight: 500,
                    color: '#94a3b8',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                  }}
                >
                  Field Mappings
                </label>
                <button
                  onClick={handleAutoMap}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '6px 12px',
                    background: `${accentColor}22`,
                    border: `1px solid ${accentColor}44`,
                    borderRadius: 6,
                    color: accentColor,
                    fontSize: 12,
                    cursor: 'pointer',
                  }}
                >
                  <Wand2 size={14} />
                  Auto-map
                </button>
              </div>

              <FieldMapper
                dataBinding={dataBindingDeclaration}
                schemaFields={selectedSchema.fields}
                mappings={mappings}
                onMappingsChange={setMappings}
                accentColor={accentColor}
              />

              {/* Missing Required Warning */}
              {missingRequired.length > 0 && (
                <div
                  style={{
                    background: 'rgba(245, 158, 11, 0.1)',
                    border: '1px solid rgba(245, 158, 11, 0.3)',
                    borderRadius: 8,
                    padding: 12,
                    marginTop: 12,
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 8,
                    color: '#fbbf24',
                    fontSize: 13,
                  }}
                >
                  <AlertTriangle size={16} style={{ marginTop: 2, flexShrink: 0 }} />
                  <div>
                    <div style={{ fontWeight: 500 }}>Missing required mappings:</div>
                    <div style={{ color: '#fcd34d', marginTop: 4 }}>
                      {missingRequired.join(', ')}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Query Options */}
          {selectedSchema && (
            <div style={{ marginTop: 24 }}>
              <label
                style={{
                  display: 'block',
                  fontSize: 12,
                  fontWeight: 500,
                  color: '#94a3b8',
                  marginBottom: 12,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                }}
              >
                Query Options
              </label>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 120px',
                  gap: 12,
                  marginBottom: 12,
                }}
              >
                <div>
                  <label
                    style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 4 }}
                  >
                    Sort by
                  </label>
                  <select
                    value={sortField}
                    onChange={(e) => setSortField(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      background: 'rgba(255, 255, 255, 0.05)',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      borderRadius: 6,
                      color: '#e2e8f0',
                      fontSize: 13,
                    }}
                  >
                    <option value="">None</option>
                    {selectedSchema.fields.map((field) => (
                      <option key={field.name} value={field.name}>
                        {field.displayName ?? field.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 4 }}
                  >
                    Direction
                  </label>
                  <select
                    value={sortDirection}
                    onChange={(e) => setSortDirection(e.target.value as 'asc' | 'desc')}
                    disabled={!sortField}
                    style={{
                      width: '100%',
                      padding: '8px 12px',
                      background: 'rgba(255, 255, 255, 0.05)',
                      border: '1px solid rgba(255, 255, 255, 0.1)',
                      borderRadius: 6,
                      color: '#e2e8f0',
                      fontSize: 13,
                    }}
                  >
                    <option value="asc">Ascending</option>
                    <option value="desc">Descending</option>
                  </select>
                </div>
              </div>

              <div>
                <label
                  style={{ display: 'block', fontSize: 12, color: '#94a3b8', marginBottom: 4 }}
                >
                  Limit
                </label>
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={limit}
                  onChange={(e) => setLimit(parseInt(e.target.value) || 50)}
                  style={{
                    width: 120,
                    padding: '8px 12px',
                    background: 'rgba(255, 255, 255, 0.05)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: 6,
                    color: '#e2e8f0',
                    fontSize: 13,
                  }}
                />
                <span style={{ marginLeft: 8, fontSize: 13, color: '#94a3b8' }}>records</span>
              </div>
            </div>
          )}

          {/* Permissions */}
          {selectedSchema && (
            <div style={{ marginTop: 24 }}>
              <label
                style={{
                  display: 'block',
                  fontSize: 12,
                  fontWeight: 500,
                  color: '#94a3b8',
                  marginBottom: 12,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                }}
              >
                Permissions
              </label>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    cursor: 'pointer',
                    padding: '8px 12px',
                    background: 'rgba(255, 255, 255, 0.03)',
                    borderRadius: 6,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={canCreate}
                    onChange={(e) => setCanCreate(e.target.checked)}
                    style={{ accentColor }}
                  />
                  <span style={{ fontSize: 13, color: '#e2e8f0' }}>Can create new records</span>
                </label>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    cursor: 'pointer',
                    padding: '8px 12px',
                    background: 'rgba(255, 255, 255, 0.03)',
                    borderRadius: 6,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={canUpdate}
                    onChange={(e) => setCanUpdate(e.target.checked)}
                    style={{ accentColor }}
                  />
                  <span style={{ fontSize: 13, color: '#e2e8f0' }}>Can edit existing records</span>
                </label>

                <label
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    cursor: 'pointer',
                    padding: '8px 12px',
                    background: 'rgba(255, 255, 255, 0.03)',
                    borderRadius: 6,
                  }}
                >
                  <input
                    type="checkbox"
                    checked={canDelete}
                    onChange={(e) => setCanDelete(e.target.checked)}
                    style={{ accentColor }}
                  />
                  <span style={{ fontSize: 13, color: '#e2e8f0' }}>Can delete records</span>
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '16px 24px',
            borderTop: '1px solid rgba(255, 255, 255, 0.1)',
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 12,
          }}
        >
          <button
            onClick={handleClose}
            style={{
              padding: '10px 20px',
              background: 'transparent',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              borderRadius: 8,
              color: '#94a3b8',
              fontSize: 14,
              cursor: 'pointer',
            }}
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!selectedSchema || saving || missingRequired.length > 0}
            style={{
              padding: '10px 20px',
              background: accentColor,
              border: 'none',
              borderRadius: 8,
              color: '#fff',
              fontSize: 14,
              fontWeight: 500,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              opacity: !selectedSchema || saving || missingRequired.length > 0 ? 0.5 : 1,
            }}
          >
            {saving ? (
              <>
                <RefreshCw size={16} style={{ animation: 'spin 1s linear infinite' }} />
                Saving...
              </>
            ) : (
              <>
                <Save size={16} />
                Save Binding
              </>
            )}
          </button>
        </div>
      </div>

      <style>
        {`
          @keyframes spin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
        `}
      </style>
    </div>
  );
};

export default DataBindingDialog;
