/**
 * NotionConnect Component
 *
 * UI for connecting to Notion, viewing workspace info, and selecting databases.
 * Used in bridge configuration panels and settings.
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useNotionBridge, useNotionDatabase } from '../../hooks/useNotionBridge';
import type { NotionDatabase } from '../../services/bridges/types';
import type { SchemaDefinition, FieldDefinition } from '../../types/schema';
import { DatabasePicker } from './DatabasePicker';
import { SchemaMapper } from './SchemaMapper';

// ============================================
// Styles
// ============================================

const styles = {
  container: {
    padding: 'var(--spacing-4, 16px)',
    borderRadius: 'var(--radius-lg, 12px)',
    backgroundColor: 'var(--glass-bg, rgba(255, 255, 255, 0.1))',
    backdropFilter: 'blur(var(--glass-blur, 12px))',
    border: '1px solid var(--glass-border, rgba(255, 255, 255, 0.2))',
  } as React.CSSProperties,
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3, 12px)',
    marginBottom: 'var(--spacing-4, 16px)',
  } as React.CSSProperties,
  logo: {
    width: '32px',
    height: '32px',
  } as React.CSSProperties,
  title: {
    fontSize: 'var(--font-size-lg, 18px)',
    fontWeight: 600,
    color: 'var(--text-primary, #fff)',
    margin: 0,
  } as React.CSSProperties,
  description: {
    fontSize: 'var(--font-size-sm, 14px)',
    color: 'var(--text-secondary, rgba(255, 255, 255, 0.7))',
    marginBottom: 'var(--spacing-4, 16px)',
  } as React.CSSProperties,
  button: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 'var(--spacing-2, 8px)',
    padding: 'var(--spacing-2, 8px) var(--spacing-4, 16px)',
    borderRadius: 'var(--radius-md, 8px)',
    border: 'none',
    cursor: 'pointer',
    fontSize: 'var(--font-size-sm, 14px)',
    fontWeight: 500,
    transition: 'all 0.2s ease',
  } as React.CSSProperties,
  primaryButton: {
    backgroundColor: 'var(--accent-primary, #6366f1)',
    color: '#fff',
  } as React.CSSProperties,
  ghostButton: {
    backgroundColor: 'transparent',
    color: 'var(--text-secondary, rgba(255, 255, 255, 0.7))',
    border: '1px solid var(--border-color, rgba(255, 255, 255, 0.2))',
  } as React.CSSProperties,
  connectedHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 'var(--spacing-3, 12px)',
    backgroundColor: 'var(--success-bg, rgba(34, 197, 94, 0.1))',
    borderRadius: 'var(--radius-md, 8px)',
    marginBottom: 'var(--spacing-4, 16px)',
  } as React.CSSProperties,
  workspaceInfo: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-2, 8px)',
  } as React.CSSProperties,
  workspaceName: {
    fontSize: 'var(--font-size-sm, 14px)',
    fontWeight: 500,
    color: 'var(--text-primary, #fff)',
  } as React.CSSProperties,
  connectedBadge: {
    fontSize: 'var(--font-size-xs, 12px)',
    color: 'var(--success-text, #22c55e)',
    marginLeft: 'var(--spacing-2, 8px)',
  } as React.CSSProperties,
  section: {
    marginTop: 'var(--spacing-4, 16px)',
  } as React.CSSProperties,
  sectionTitle: {
    fontSize: 'var(--font-size-sm, 14px)',
    fontWeight: 600,
    color: 'var(--text-primary, #fff)',
    marginBottom: 'var(--spacing-3, 12px)',
  } as React.CSSProperties,
  databaseList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-2, 8px)',
    maxHeight: '300px',
    overflowY: 'auto',
  } as React.CSSProperties,
  databaseItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--spacing-3, 12px)',
    padding: 'var(--spacing-3, 12px)',
    borderRadius: 'var(--radius-md, 8px)',
    backgroundColor: 'var(--surface-secondary, rgba(255, 255, 255, 0.05))',
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    border: '2px solid transparent',
  } as React.CSSProperties,
  databaseItemSelected: {
    borderColor: 'var(--accent-primary, #6366f1)',
    backgroundColor: 'var(--accent-bg, rgba(99, 102, 241, 0.1))',
  } as React.CSSProperties,
  databaseIcon: {
    fontSize: '20px',
  } as React.CSSProperties,
  databaseTitle: {
    fontSize: 'var(--font-size-sm, 14px)',
    fontWeight: 500,
    color: 'var(--text-primary, #fff)',
  } as React.CSSProperties,
  schemaPreview: {
    marginTop: 'var(--spacing-4, 16px)',
    padding: 'var(--spacing-3, 12px)',
    backgroundColor: 'var(--surface-secondary, rgba(255, 255, 255, 0.05))',
    borderRadius: 'var(--radius-md, 8px)',
  } as React.CSSProperties,
  fieldList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--spacing-1, 4px)',
  } as React.CSSProperties,
  fieldItem: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 'var(--spacing-2, 8px)',
    fontSize: 'var(--font-size-xs, 12px)',
  } as React.CSSProperties,
  fieldName: {
    color: 'var(--text-primary, #fff)',
    fontFamily: 'var(--font-mono, monospace)',
  } as React.CSSProperties,
  fieldType: {
    color: 'var(--text-tertiary, rgba(255, 255, 255, 0.5))',
    textTransform: 'uppercase' as const,
    fontSize: '10px',
  } as React.CSSProperties,
  loading: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 'var(--spacing-6, 24px)',
    color: 'var(--text-secondary, rgba(255, 255, 255, 0.7))',
  } as React.CSSProperties,
  error: {
    padding: 'var(--spacing-3, 12px)',
    backgroundColor: 'var(--error-bg, rgba(239, 68, 68, 0.1))',
    borderRadius: 'var(--radius-md, 8px)',
    color: 'var(--error-text, #ef4444)',
    fontSize: 'var(--font-size-sm, 14px)',
  } as React.CSSProperties,
};

// ============================================
// Notion Logo Component
// ============================================

const NotionLogo: React.FC<{ size?: number }> = ({ size = 32 }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" fill="none">
    <path
      d="M6.017 4.313l55.333 -4.087c6.797 -0.583 8.543 -0.19 12.817 2.917l17.663 12.443c2.913 2.14 3.883 2.723 3.883 5.053v68.243c0 4.277 -1.553 6.807 -6.99 7.193L24.467 99.967c-4.08 0.193 -6.023 -0.39 -8.16 -3.113L3.3 79.94c-2.333 -3.113 -3.3 -5.443 -3.3 -8.167V11.113c0 -3.497 1.553 -6.413 6.017 -6.8z"
      fill="#fff"
    />
    <path
      d="M61.35 0.227l-55.333 4.087C1.553 4.7 0 7.617 0 11.113v60.66c0 2.723 0.967 5.053 3.3 8.167l13.007 16.913c2.137 2.723 4.08 3.307 8.16 3.113l64.257 -3.89c5.433 -0.387 6.99 -2.917 6.99 -7.193V20.64c0 -2.21 -0.873 -2.847 -3.443 -4.733L74.167 3.143c-4.273 -3.107 -6.02 -3.5 -12.817 -2.917zM25.92 19.523c-5.247 0.353 -6.437 0.433 -9.417 -1.99L8.927 11.507c-0.77 -0.78 -0.383 -1.753 1.557 -1.947l53.193 -3.887c4.467 -0.39 6.793 1.167 8.54 2.527l9.123 6.61c0.39 0.197 1.36 1.36 0.193 1.36l-54.933 3.307 -0.68 0.047zM19.803 88.3V30.367c0 -2.53 0.777 -3.697 3.103 -3.893L86 22.78c2.14 -0.193 3.107 1.167 3.107 3.693v57.547c0 2.53 -0.39 4.67 -3.883 4.863l-60.377 3.5c-3.493 0.193 -5.043 -0.97 -5.043 -4.083zm59.6 -54.827c0.387 1.75 0 3.5 -1.75 3.7l-2.91 0.577v42.773c-2.527 1.36 -4.853 2.137 -6.797 2.137 -3.107 0 -3.883 -0.973 -6.21 -3.887l-19.03 -29.94v28.967l6.02 1.363s0 3.5 -4.857 3.5l-13.39 0.777c-0.39 -0.78 0 -2.723 1.357 -3.11l3.497 -0.97v-38.3L30.48 40.667c-0.39 -1.75 0.58 -4.277 3.3 -4.473l14.367 -0.967 19.8 30.327v-26.83l-5.047 -0.58c-0.39 -2.143 1.163 -3.7 3.103 -3.89l13.4 -0.78z"
      fill="#000"
    />
  </svg>
);

// ============================================
// Database Icon Helper
// ============================================

const getDatabaseIcon = (database: NotionDatabase): string => {
  if (database.icon?.type === 'emoji') {
    return database.icon.emoji ?? '';
  }
  return '';
};

// ============================================
// Schema Preview Component
// ============================================

interface SchemaPreviewProps {
  schema: SchemaDefinition | null;
  isLoading: boolean;
}

const SchemaPreview: React.FC<SchemaPreviewProps> = ({ schema, isLoading }) => {
  if (isLoading) {
    return (
      <div style={styles.schemaPreview}>
        <div style={styles.loading}>Loading schema...</div>
      </div>
    );
  }

  if (!schema) {
    return null;
  }

  return (
    <div style={styles.schemaPreview}>
      <h5 style={styles.sectionTitle}>Schema Preview</h5>
      <div style={styles.fieldList}>
        {schema.fields.map((field: FieldDefinition) => (
          <div key={field.name} style={styles.fieldItem}>
            <span style={styles.fieldName}>{field.displayName ?? field.name}</span>
            <span style={styles.fieldType}>{field.type}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================
// Database List Component
// ============================================

interface DatabaseListProps {
  databases: NotionDatabase[];
  selectedId: string | null;
  onSelect: (database: NotionDatabase) => void;
  isLoading: boolean;
}

const DatabaseList: React.FC<DatabaseListProps> = ({
  databases,
  selectedId,
  onSelect,
  isLoading,
}) => {
  if (isLoading) {
    return <div style={styles.loading}>Loading databases...</div>;
  }

  if (databases.length === 0) {
    return (
      <div style={styles.description}>
        No databases found. Make sure you have shared databases with the integration.
      </div>
    );
  }

  return (
    <div style={styles.databaseList}>
      {databases.map((database) => (
        <div
          key={database.id}
          style={{
            ...styles.databaseItem,
            ...(selectedId === database.id ? styles.databaseItemSelected : {}),
          }}
          onClick={() => onSelect(database)}
        >
          <span style={styles.databaseIcon}>{getDatabaseIcon(database) || ''}</span>
          <span style={styles.databaseTitle}>{database.title}</span>
        </div>
      ))}
    </div>
  );
};

// ============================================
// Main NotionConnect Component
// ============================================

export interface NotionConnectProps {
  /** Callback when a database is selected */
  onDatabaseSelect?: (database: NotionDatabase, schema: SchemaDefinition) => void;
  /** Callback when field mappings change */
  onMappingsChange?: (mappings: Record<string, string>) => void;
  /** Callback when connection status changes */
  onConnectionChange?: (connected: boolean) => void;
  /** Target widget schema for field mapping */
  targetSchema?: SchemaDefinition;
  /** Show schema mapper */
  showSchemaMapper?: boolean;
  /** Show compact view */
  compact?: boolean;
  /** Custom class name */
  className?: string;
}

export const NotionConnect: React.FC<NotionConnectProps> = ({
  onDatabaseSelect,
  onMappingsChange,
  onConnectionChange,
  targetSchema,
  showSchemaMapper = false,
  compact = false,
  className,
}) => {
  const {
    isConnected,
    isLoading,
    connectionStatus,
    error,
    connect,
    disconnect,
    databases,
    isLoadingDatabases,
    databasesError,
    previewSchema,
    isPreviewingSchema,
  } = useNotionBridge();

  const [selectedDatabase, setSelectedDatabase] = useState<NotionDatabase | null>(null);
  const [schema, setSchema] = useState<SchemaDefinition | null>(null);
  const [fieldMappings, setFieldMappings] = useState<Record<string, string>>({});

  // Notify parent of connection changes
  useEffect(() => {
    onConnectionChange?.(isConnected);
  }, [isConnected, onConnectionChange]);

  // Handle database selection
  const handleDatabaseSelect = useCallback(
    async (database: NotionDatabase) => {
      setSelectedDatabase(database);
      setFieldMappings({}); // Reset mappings when database changes
      const inferredSchema = await previewSchema(database.id);
      setSchema(inferredSchema);

      if (inferredSchema) {
        onDatabaseSelect?.(database, inferredSchema);
      }
    },
    [previewSchema, onDatabaseSelect]
  );

  // Handle field mapping changes
  const handleMappingsChange = useCallback(
    (mappings: Record<string, string>) => {
      setFieldMappings(mappings);
      onMappingsChange?.(mappings);
    },
    [onMappingsChange]
  );

  // Handle disconnect
  const handleDisconnect = useCallback(async () => {
    await disconnect();
    setSelectedDatabase(null);
    setSchema(null);
    setFieldMappings({});
  }, [disconnect]);

  // Loading state
  if (isLoading) {
    return (
      <div style={styles.container} className={className}>
        <div style={styles.loading}>Checking connection...</div>
      </div>
    );
  }

  // Not connected state
  if (!isConnected) {
    return (
      <div style={styles.container} className={className}>
        <div style={styles.header}>
          <NotionLogo size={32} />
          <h3 style={styles.title}>Connect to Notion</h3>
        </div>
        <p style={styles.description}>
          Import databases from your Notion workspace to use as data sources for widgets.
        </p>
        {error && <div style={styles.error}>{error}</div>}
        <button
          style={{ ...styles.button, ...styles.primaryButton }}
          onClick={connect}
        >
          <NotionLogo size={16} />
          Connect Notion Account
        </button>
      </div>
    );
  }

  // Connected state
  return (
    <div style={styles.container} className={className}>
      <div style={styles.connectedHeader}>
        <div style={styles.workspaceInfo}>
          <NotionLogo size={24} />
          <span style={styles.workspaceName}>
            {connectionStatus?.workspaceName ?? 'Notion Workspace'}
          </span>
          <span style={styles.connectedBadge}>Connected</span>
        </div>
        <button
          style={{ ...styles.button, ...styles.ghostButton }}
          onClick={handleDisconnect}
        >
          Disconnect
        </button>
      </div>

      {(error || databasesError) && (
        <div style={styles.error}>{error || databasesError}</div>
      )}

      <div style={styles.section}>
        <h4 style={styles.sectionTitle}>Select a Database</h4>
        <DatabasePicker
          databases={databases}
          selectedId={selectedDatabase?.id ?? null}
          onSelect={handleDatabaseSelect}
          isLoading={isLoadingDatabases}
          showSearch={databases.length > 5}
          showViewToggle={databases.length > 3}
        />
      </div>

      {/* Schema Preview (legacy) */}
      {selectedDatabase && !showSchemaMapper && (
        <SchemaPreview schema={schema} isLoading={isPreviewingSchema} />
      )}

      {/* Schema Mapper (new) */}
      {selectedDatabase && showSchemaMapper && targetSchema && (
        <div style={styles.section}>
          <SchemaMapper
            database={selectedDatabase}
            targetSchema={targetSchema}
            mappings={fieldMappings}
            onMappingsChange={handleMappingsChange}
            showAutoMap={true}
          />
        </div>
      )}
    </div>
  );
};

// ============================================
// Compact Connection Button
// ============================================

export interface NotionConnectButtonProps {
  onConnectionChange?: (connected: boolean) => void;
  className?: string;
}

export const NotionConnectButton: React.FC<NotionConnectButtonProps> = ({
  onConnectionChange,
  className,
}) => {
  const { isConnected, isLoading, connectionStatus, connect, disconnect } = useNotionBridge();

  useEffect(() => {
    onConnectionChange?.(isConnected);
  }, [isConnected, onConnectionChange]);

  if (isLoading) {
    return (
      <button
        style={{ ...styles.button, ...styles.ghostButton }}
        className={className}
        disabled
      >
        Checking...
      </button>
    );
  }

  if (isConnected) {
    return (
      <button
        style={{ ...styles.button, ...styles.ghostButton }}
        className={className}
        onClick={disconnect}
      >
        <NotionLogo size={16} />
        {connectionStatus?.workspaceName ?? 'Disconnect'}
      </button>
    );
  }

  return (
    <button
      style={{ ...styles.button, ...styles.primaryButton }}
      className={className}
      onClick={connect}
    >
      <NotionLogo size={16} />
      Connect Notion
    </button>
  );
};

export default NotionConnect;
