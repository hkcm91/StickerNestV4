/**
 * useWidgetLabEffects
 *
 * Manages side effects for Widget Lab including:
 * - EventBus subscription
 * - System status polling
 * - Keyboard event listeners
 * - Session import/export
 */

import { useCallback, useEffect, useState } from 'react';
import type {
  WidgetLabSession,
  LogEntry,
  SystemStatus,
} from '../../types/widgetLabExtended';
import { generateTimelineEventId } from '../../types/widgetLabExtended';
import type { WidgetInstance } from '../../types/domain';
import { downloadSession, readSessionFile } from '../utils/sessionIO';
import { useHistoryKeyboardShortcuts } from './useLabHistory';
import { useConnectionKeyboardShortcuts } from './useConnectionKeyboardShortcuts';

export interface SystemStatusState {
  eventBus: { status: SystemStatus; stats: Record<string, any> };
  dataStore: { status: SystemStatus; stats: Record<string, any> };
  runtime: { status: SystemStatus; stats: Record<string, any> };
}

export interface UseWidgetLabEffectsOptions {
  runtime: {
    canvasId: string;
    eventBus: any;
    globalState?: Map<string, any>;
  };
  session: WidgetLabSession;
  setSession: (
    updater: WidgetLabSession | ((prev: WidgetLabSession) => WidgetLabSession),
    description?: string
  ) => void;
  widgetsMap: Map<string, WidgetInstance> | null;
  logsRef: React.MutableRefObject<LogEntry[]>;
  setLogs: React.Dispatch<React.SetStateAction<LogEntry[]>>;
  addLog: (entry: LogEntry) => void;

  // History actions
  handleUndo: () => void;
  handleRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  clearHistory: () => void;
  pushSessionState: (state: WidgetLabSession, description?: string) => void;

  // Connection actions
  selectedConnectionId: string | null;
  handleDeletePipelineConnection: (connectionId: string) => void;
  handleToggleConnectionEnabled: (connectionId: string, enabled?: boolean) => void;
  setSelectedConnectionId: React.Dispatch<React.SetStateAction<string | null>>;

  // Clipboard actions
  hasClipboard: boolean;
  handleCopyPlannedNodes: () => void;
  handleCutPlannedNodes: () => void;
  handlePasteFromClipboard: () => void;

  // File input ref
  fileInputRef: React.RefObject<HTMLInputElement>;
}

export interface UseWidgetLabEffectsReturn {
  // System status
  systemStatus: SystemStatusState;

  // Panel handlers
  toggleConsole: () => void;
  handleResizeOutliner: (delta: number) => void;
  handleResizeInspector: (delta: number) => void;
  handleResizeConsole: (delta: number) => void;
  handleResizeAssistant: (delta: number) => void;
  toggleOutlinerCollapsed: () => void;
  toggleInspectorCollapsed: () => void;
  toggleConsoleCollapsed: () => void;
  toggleAssistantCollapsed: () => void;

  // History UI handlers
  handleUndoWithLog: () => void;
  handleRedoWithLog: () => void;

  // Export/Import
  handleExportSession: () => void;
  handleImportSession: () => void;
  handleFileSelected: (event: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
}

export function useWidgetLabEffects(
  options: UseWidgetLabEffectsOptions,
  panelState: {
    panelSizes: { outliner: number; inspector: number; console: number; assistant: number };
    setPanelSizes: React.Dispatch<React.SetStateAction<{ outliner: number; inspector: number; console: number; assistant: number }>>;
    panelCollapsed: { outliner: boolean; inspector: boolean; console: boolean; assistant: boolean };
    setPanelCollapsed: React.Dispatch<React.SetStateAction<{ outliner: boolean; inspector: boolean; console: boolean; assistant: boolean }>>;
  }
): UseWidgetLabEffectsReturn {
  const {
    runtime,
    session,
    setSession,
    widgetsMap,
    logsRef,
    setLogs,
    addLog,
    handleUndo,
    handleRedo,
    canUndo,
    canRedo,
    clearHistory,
    pushSessionState,
    selectedConnectionId,
    handleDeletePipelineConnection,
    handleToggleConnectionEnabled,
    setSelectedConnectionId,
    hasClipboard,
    handleCopyPlannedNodes,
    handleCutPlannedNodes,
    handlePasteFromClipboard,
    fileInputRef,
  } = options;

  const { panelSizes, setPanelSizes, panelCollapsed, setPanelCollapsed } = panelState;

  // Panel constraints
  const PANEL_CONSTRAINTS = {
    outliner: { min: 180, max: 400 },
    inspector: { min: 240, max: 500 },
    console: { min: 100, max: 400 },
    assistant: { min: 280, max: 500 },
  };

  // System status state
  const [systemStatus, setSystemStatus] = useState<SystemStatusState>({
    eventBus: { status: 'disconnected', stats: {} },
    dataStore: { status: 'disconnected', stats: {} },
    runtime: { status: 'disconnected', stats: {} },
  });

  // Subscribe to EventBus for real-time monitoring
  useEffect(() => {
    const eventBus = runtime.eventBus;
    if (!eventBus) return;

    const handleEvent = (event: any) => {
      const logEntry: LogEntry = {
        id: generateTimelineEventId(),
        timestamp: Date.now(),
        severity: event.type.includes('error') ? 'error' : 'info',
        category: 'event',
        message: `${event.type}`,
        sourceId: event.sourceWidgetId,
        sourceName: event.sourceWidgetId
          ? widgetsMap?.get(event.sourceWidgetId)?.name
          : undefined,
        details: event.payload,
      };

      logsRef.current = [...logsRef.current.slice(-499), logEntry];
      setLogs(logsRef.current);

      // Update timeline if recording
      if (session.timeline.recording) {
        setSession((prev) => ({
          ...prev,
          timeline: {
            ...prev.timeline,
            events: [
              ...prev.timeline.events,
              {
                id: logEntry.id,
                timestamp: logEntry.timestamp - prev.createdAt,
                category: 'event',
                type: event.type,
                sourceId: event.sourceWidgetId,
                payload: event.payload,
                severity: logEntry.severity,
              },
            ],
            duration: Date.now() - prev.createdAt,
          },
        }));
      }
    };

    eventBus.on('*', handleEvent);
    return () => eventBus.off('*', handleEvent);
  }, [runtime.eventBus, session.timeline.recording, widgetsMap, logsRef, setLogs, setSession]);

  // Update systems status
  useEffect(() => {
    const updateSystemStatusLocal = () => {
      setSystemStatus({
        eventBus: {
          status: runtime.eventBus ? 'active' : 'disconnected',
          stats: {
            totalEvents: logsRef.current.length,
          },
        },
        dataStore: {
          status: 'active',
          stats: {
            totalKeys: runtime.globalState?.size ?? 0,
          },
        },
        runtime: {
          status: 'active',
          stats: {
            activeWidgets: widgetsMap?.size ?? 0,
          },
        },
      });
    };

    updateSystemStatusLocal();
    const interval = setInterval(updateSystemStatusLocal, 2000);
    return () => clearInterval(interval);
  }, [runtime, widgetsMap, logsRef]);

  // Panel resize handlers
  const handleResizeOutliner = useCallback(
    (delta: number) => {
      setPanelSizes((prev) => ({
        ...prev,
        outliner: Math.max(
          PANEL_CONSTRAINTS.outliner.min,
          Math.min(PANEL_CONSTRAINTS.outliner.max, prev.outliner + delta)
        ),
      }));
    },
    [setPanelSizes]
  );

  const handleResizeInspector = useCallback(
    (delta: number) => {
      setPanelSizes((prev) => ({
        ...prev,
        inspector: Math.max(
          PANEL_CONSTRAINTS.inspector.min,
          Math.min(PANEL_CONSTRAINTS.inspector.max, prev.inspector - delta)
        ),
      }));
    },
    [setPanelSizes]
  );

  const handleResizeConsole = useCallback(
    (delta: number) => {
      setPanelSizes((prev) => ({
        ...prev,
        console: Math.max(
          PANEL_CONSTRAINTS.console.min,
          Math.min(PANEL_CONSTRAINTS.console.max, prev.console - delta)
        ),
      }));
    },
    [setPanelSizes]
  );

  const handleResizeAssistant = useCallback(
    (delta: number) => {
      setPanelSizes((prev) => ({
        ...prev,
        assistant: Math.max(
          PANEL_CONSTRAINTS.assistant.min,
          Math.min(PANEL_CONSTRAINTS.assistant.max, prev.assistant - delta)
        ),
      }));
    },
    [setPanelSizes]
  );

  // Panel collapse handlers
  const toggleOutlinerCollapsed = useCallback(() => {
    setPanelCollapsed((prev) => ({ ...prev, outliner: !prev.outliner }));
  }, [setPanelCollapsed]);

  const toggleInspectorCollapsed = useCallback(() => {
    setPanelCollapsed((prev) => ({ ...prev, inspector: !prev.inspector }));
  }, [setPanelCollapsed]);

  const toggleConsoleCollapsed = useCallback(() => {
    setPanelCollapsed((prev) => ({ ...prev, console: !prev.console }));
  }, [setPanelCollapsed]);

  const toggleAssistantCollapsed = useCallback(() => {
    setPanelCollapsed((prev) => ({ ...prev, assistant: !prev.assistant }));
  }, [setPanelCollapsed]);

  const toggleConsole = useCallback(() => {
    setPanelSizes((prev) => ({
      ...prev,
      console: prev.console === 0 ? 200 : 0,
    }));
  }, [setPanelSizes]);

  // History handlers with logging
  const handleUndoWithLog = useCallback(() => {
    handleUndo();
    addLog({
      id: generateTimelineEventId(),
      timestamp: Date.now(),
      severity: 'info',
      category: 'system',
      message: 'Session state restored (undo)',
    });
  }, [handleUndo, addLog]);

  const handleRedoWithLog = useCallback(() => {
    handleRedo();
    addLog({
      id: generateTimelineEventId(),
      timestamp: Date.now(),
      severity: 'info',
      category: 'system',
      message: 'Session state restored (redo)',
    });
  }, [handleRedo, addLog]);

  // Keyboard shortcuts for undo/redo
  const historyKeyHandler = useHistoryKeyboardShortcuts(
    handleUndoWithLog,
    handleRedoWithLog,
    canUndo,
    canRedo
  );

  // Keyboard shortcuts for connection management
  useConnectionKeyboardShortcuts({
    selectedConnectionId,
    onDeleteConnection: handleDeletePipelineConnection,
    onToggleConnectionEnabled: (id) => handleToggleConnectionEnabled(id),
    onDeselectConnection: () => setSelectedConnectionId(null),
    enabled: session.view === 'hierarchy',
  });

  // Combined keyboard handler for history and clipboard
  const combinedKeyHandler = useCallback(
    (e: KeyboardEvent) => {
      const isMeta = e.metaKey || e.ctrlKey;

      // Handle clipboard shortcuts first (only for planned nodes)
      if (isMeta && session.plannedNodes.selectedPlannedId) {
        // Cmd/Ctrl + C: Copy
        if (e.key === 'c' && !e.shiftKey) {
          e.preventDefault();
          handleCopyPlannedNodes();
          return;
        }

        // Cmd/Ctrl + X: Cut
        if (e.key === 'x' && !e.shiftKey) {
          e.preventDefault();
          handleCutPlannedNodes();
          return;
        }
      }

      // Cmd/Ctrl + V: Paste (can paste even without selection)
      if (isMeta && e.key === 'v' && !e.shiftKey && hasClipboard) {
        e.preventDefault();
        handlePasteFromClipboard();
        return;
      }

      // Fall through to history handler for undo/redo
      historyKeyHandler(e);
    },
    [
      session.plannedNodes.selectedPlannedId,
      handleCopyPlannedNodes,
      handleCutPlannedNodes,
      handlePasteFromClipboard,
      hasClipboard,
      historyKeyHandler,
    ]
  );

  useEffect(() => {
    window.addEventListener('keydown', combinedKeyHandler);
    return () => window.removeEventListener('keydown', combinedKeyHandler);
  }, [combinedKeyHandler]);

  // Export/Import handlers
  const handleExportSession = useCallback(() => {
    downloadSession(session);

    addLog({
      id: generateTimelineEventId(),
      timestamp: Date.now(),
      severity: 'info',
      category: 'system',
      message: `Session exported: ${session.name}`,
    });
  }, [session, addLog]);

  const handleImportSession = useCallback(() => {
    fileInputRef.current?.click();
  }, [fileInputRef]);

  const handleFileSelected = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;

      const result = await readSessionFile(file);

      if (result.success && result.session) {
        // Clear history for fresh import
        clearHistory();
        pushSessionState(result.session, `Import session: ${result.session.name}`);

        addLog({
          id: generateTimelineEventId(),
          timestamp: Date.now(),
          severity: 'info',
          category: 'system',
          message: `Session imported: ${result.session.name}`,
        });
      } else {
        addLog({
          id: generateTimelineEventId(),
          timestamp: Date.now(),
          severity: 'error',
          category: 'system',
          message: `Failed to import session: ${result.error}`,
        });
      }

      // Reset file input
      if (event.target) {
        event.target.value = '';
      }
    },
    [clearHistory, pushSessionState, addLog]
  );

  return {
    // System status
    systemStatus,

    // Panel handlers
    toggleConsole,
    handleResizeOutliner,
    handleResizeInspector,
    handleResizeConsole,
    handleResizeAssistant,
    toggleOutlinerCollapsed,
    toggleInspectorCollapsed,
    toggleConsoleCollapsed,
    toggleAssistantCollapsed,

    // History UI handlers
    handleUndoWithLog,
    handleRedoWithLog,

    // Export/Import
    handleExportSession,
    handleImportSession,
    handleFileSelected,
  };
}
