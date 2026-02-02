/**
 * Widget Lab V2 - Connection Management Hook
 *
 * Manages pipeline connection selection state and context menu.
 * Provides utilities for connection-related UI operations.
 */

import { useState, useCallback, useRef } from 'react';
import type { Pipeline, PipelineConnection } from '../../types/domain';

export interface ConnectionContextMenuState {
  connectionId: string;
  position: { x: number; y: number };
}

export interface UseConnectionManagementOptions {
  activePipeline: Pipeline | null;
}

export interface UseConnectionManagementReturn {
  /** Currently selected connection ID */
  selectedConnectionId: string | null;
  /** Set selected connection ID */
  setSelectedConnectionId: (id: string | null) => void;
  /** Currently selected connection object */
  selectedConnection: PipelineConnection | null;
  /** Context menu state (position and connection ID) */
  connectionContextMenu: ConnectionContextMenuState | null;
  /** Open context menu for a connection at specified position */
  handleConnectionContextMenu: (connectionId: string, position: { x: number; y: number }) => void;
  /** Close the context menu */
  closeConnectionContextMenu: () => void;
  /** Store last deleted connection for undo support */
  storeDeletedConnection: (connection: PipelineConnection, pipelineId: string) => void;
  /** Get last deleted connection (for undo) */
  getLastDeletedConnection: () => { connection: PipelineConnection; pipelineId: string } | null;
  /** Clear last deleted connection reference */
  clearLastDeletedConnection: () => void;
}

/**
 * Hook to manage connection selection and context menu state
 */
export function useConnectionManagement({
  activePipeline,
}: UseConnectionManagementOptions): UseConnectionManagementReturn {
  // Connection selection state
  const [selectedConnectionId, setSelectedConnectionId] = useState<string | null>(null);
  const [connectionContextMenu, setConnectionContextMenu] = useState<ConnectionContextMenuState | null>(null);

  // Store last deleted connection for undo support
  const lastDeletedConnectionRef = useRef<{ connection: PipelineConnection; pipelineId: string } | null>(null);

  // Get selected connection object from active pipeline
  const selectedConnection = selectedConnectionId && activePipeline
    ? activePipeline.connections.find(c => c.id === selectedConnectionId) || null
    : null;

  // Open context menu for a connection
  const handleConnectionContextMenu = useCallback((connectionId: string, position: { x: number; y: number }) => {
    setConnectionContextMenu({ connectionId, position });
    setSelectedConnectionId(connectionId);
  }, []);

  // Close context menu
  const closeConnectionContextMenu = useCallback(() => {
    setConnectionContextMenu(null);
  }, []);

  // Store deleted connection for undo
  const storeDeletedConnection = useCallback((connection: PipelineConnection, pipelineId: string) => {
    lastDeletedConnectionRef.current = { connection, pipelineId };
  }, []);

  // Get last deleted connection
  const getLastDeletedConnection = useCallback(() => {
    return lastDeletedConnectionRef.current;
  }, []);

  // Clear last deleted connection
  const clearLastDeletedConnection = useCallback(() => {
    lastDeletedConnectionRef.current = null;
  }, []);

  return {
    selectedConnectionId,
    setSelectedConnectionId,
    selectedConnection,
    connectionContextMenu,
    handleConnectionContextMenu,
    closeConnectionContextMenu,
    storeDeletedConnection,
    getLastDeletedConnection,
    clearLastDeletedConnection,
  };
}

export default useConnectionManagement;
