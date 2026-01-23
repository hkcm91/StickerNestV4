/**
 * useNotionBridge Hook
 *
 * React hook for interacting with the Notion Bridge Service.
 * Provides connection status, database listing, and schema preview functionality.
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  NotionBridgeService,
  createNotionBridge,
  initiateNotionOAuth,
} from '../services/bridges/NotionBridgeService';
import type {
  ConnectionStatus,
  NotionDatabase,
  QueryOptions,
  QueryResult,
} from '../services/bridges/types';
import type { SchemaDefinition } from '../types/schema';

// ============================================
// Hook Return Types
// ============================================

export interface UseNotionBridgeReturn {
  // Connection state
  isConnected: boolean;
  isLoading: boolean;
  connectionStatus: ConnectionStatus | null;
  error: string | null;

  // Actions
  connect: () => void;
  disconnect: () => Promise<void>;
  refreshStatus: () => Promise<void>;

  // Database operations
  databases: NotionDatabase[];
  isLoadingDatabases: boolean;
  databasesError: string | null;
  listDatabases: () => Promise<void>;

  // Schema preview
  previewSchema: (databaseId: string) => Promise<SchemaDefinition | null>;
  isPreviewingSchema: boolean;

  // Data querying
  queryDatabase: (databaseId: string, options?: QueryOptions) => Promise<QueryResult | null>;
  isQuerying: boolean;

  // Service instance (for advanced usage)
  service: NotionBridgeService | null;
}

// ============================================
// Hook Implementation
// ============================================

export function useNotionBridge(): UseNotionBridgeReturn {
  const { user } = useAuth();

  // Connection state
  const [isLoading, setIsLoading] = useState(true);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Database state
  const [databases, setDatabases] = useState<NotionDatabase[]>([]);
  const [isLoadingDatabases, setIsLoadingDatabases] = useState(false);
  const [databasesError, setDatabasesError] = useState<string | null>(null);

  // Operation states
  const [isPreviewingSchema, setIsPreviewingSchema] = useState(false);
  const [isQuerying, setIsQuerying] = useState(false);

  // Create service instance when user is available
  const service = useMemo(() => {
    if (!user?.id) return null;
    return createNotionBridge(user.id);
  }, [user?.id]);

  // Derived state
  const isConnected = connectionStatus?.connected ?? false;

  // ============================================
  // Connection Management
  // ============================================

  /**
   * Refresh the connection status from the database.
   */
  const refreshStatus = useCallback(async () => {
    if (!service) {
      setConnectionStatus({ connected: false });
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const status = await service.getConnectionStatus();
      setConnectionStatus(status);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to check connection status';
      setError(message);
      setConnectionStatus({ connected: false });
    } finally {
      setIsLoading(false);
    }
  }, [service]);

  /**
   * Initiate OAuth connection to Notion.
   */
  const connect = useCallback(() => {
    setError(null);
    try {
      if (service) {
        service.connect();
      } else if (user?.id) {
        initiateNotionOAuth(user.id);
      } else {
        setError('Please sign in to connect to Notion');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to initiate Notion connection';
      setError(message);
    }
  }, [service, user?.id]);

  /**
   * Disconnect from Notion.
   */
  const disconnect = useCallback(async () => {
    if (!service) return;

    setIsLoading(true);
    setError(null);

    try {
      await service.disconnect();
      setConnectionStatus({ connected: false });
      setDatabases([]);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to disconnect';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [service]);

  // ============================================
  // Database Operations
  // ============================================

  /**
   * List all available Notion databases.
   */
  const listDatabases = useCallback(async () => {
    if (!service || !isConnected) {
      setDatabases([]);
      return;
    }

    setIsLoadingDatabases(true);
    setDatabasesError(null);

    try {
      const dbs = await service.listDatabases();
      setDatabases(dbs);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to list databases';
      setDatabasesError(message);
      setDatabases([]);
    } finally {
      setIsLoadingDatabases(false);
    }
  }, [service, isConnected]);

  /**
   * Preview the inferred schema for a database.
   */
  const previewSchema = useCallback(
    async (databaseId: string): Promise<SchemaDefinition | null> => {
      if (!service || !isConnected) return null;

      setIsPreviewingSchema(true);

      try {
        return await service.inferSchema(databaseId);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to infer schema';
        setError(message);
        return null;
      } finally {
        setIsPreviewingSchema(false);
      }
    },
    [service, isConnected]
  );

  /**
   * Query data from a Notion database.
   */
  const queryDatabase = useCallback(
    async (databaseId: string, options?: QueryOptions): Promise<QueryResult | null> => {
      if (!service || !isConnected) return null;

      setIsQuerying(true);

      try {
        return await service.queryDatabase(databaseId, options);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to query database';
        setError(message);
        return null;
      } finally {
        setIsQuerying(false);
      }
    },
    [service, isConnected]
  );

  // ============================================
  // Effects
  // ============================================

  // Check connection status on mount and when service changes
  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  // Auto-load databases when connected
  useEffect(() => {
    if (isConnected && databases.length === 0) {
      listDatabases();
    }
  }, [isConnected, databases.length, listDatabases]);

  // Check for OAuth callback success/error
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);

    // Handle successful connection (callback sets notion_connected=true)
    if (params.get('notion_connected') === 'true') {
      // Clear the URL parameters
      const newUrl = window.location.pathname;
      window.history.replaceState({}, '', newUrl);
      // Refresh status to pick up new connection
      refreshStatus();
    }

    // Handle OAuth errors from callback
    const notionError = params.get('notion_error');
    if (notionError) {
      const errorDescription = params.get('notion_error_description') || 'Connection failed';
      setError(`Notion OAuth error: ${errorDescription}`);
      // Clear the URL parameters
      const newUrl = window.location.pathname;
      window.history.replaceState({}, '', newUrl);
    }
  }, [refreshStatus]);

  return {
    // Connection state
    isConnected,
    isLoading,
    connectionStatus,
    error,

    // Actions
    connect,
    disconnect,
    refreshStatus,

    // Database operations
    databases,
    isLoadingDatabases,
    databasesError,
    listDatabases,

    // Schema preview
    previewSchema,
    isPreviewingSchema,

    // Data querying
    queryDatabase,
    isQuerying,

    // Service instance
    service,
  };
}

// ============================================
// Specialized Hooks
// ============================================

/**
 * Hook for working with a specific Notion database.
 */
export function useNotionDatabase(databaseId: string | null) {
  const { service, isConnected, queryDatabase } = useNotionBridge();

  const [database, setDatabase] = useState<NotionDatabase | null>(null);
  const [schema, setSchema] = useState<SchemaDefinition | null>(null);
  const [data, setData] = useState<Record<string, unknown>[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch database details
  useEffect(() => {
    if (!service || !isConnected || !databaseId) {
      setDatabase(null);
      setSchema(null);
      setData([]);
      return;
    }

    const fetchDatabase = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const [db, inferredSchema] = await Promise.all([
          service.getDatabase(databaseId),
          service.inferSchema(databaseId),
        ]);
        setDatabase(db);
        setSchema(inferredSchema);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to fetch database';
        setError(message);
      } finally {
        setIsLoading(false);
      }
    };

    fetchDatabase();
  }, [service, isConnected, databaseId]);

  // Fetch initial data
  const fetchData = useCallback(
    async (options?: QueryOptions) => {
      if (!databaseId) return;

      setIsLoading(true);
      setError(null);

      try {
        const result = await queryDatabase(databaseId, options);
        if (result) {
          setData(result.data);
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to fetch data';
        setError(message);
      } finally {
        setIsLoading(false);
      }
    },
    [databaseId, queryDatabase]
  );

  return {
    database,
    schema,
    data,
    isLoading,
    error,
    fetchData,
    refresh: () => fetchData(),
  };
}

/**
 * Hook for connection status only (lightweight).
 */
export function useNotionConnectionStatus() {
  const { isConnected, isLoading, connectionStatus, connect, disconnect, refreshStatus } =
    useNotionBridge();

  return {
    isConnected,
    isLoading,
    workspaceName: connectionStatus?.workspaceName,
    lastSyncAt: connectionStatus?.lastSyncAt,
    connect,
    disconnect,
    refresh: refreshStatus,
  };
}

export default useNotionBridge;
