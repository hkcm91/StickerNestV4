/**
 * useWidgetLabState
 *
 * Manages Widget Lab session state with history integration,
 * panel sizes, collapsed states, and UI visibility flags.
 */

import { useState, useCallback, useMemo, useRef } from 'react';
import type {
  WidgetLabSession,
  LabViewMode,
  PlannedNode,
} from '../../types/widgetLabExtended';
import { createWidgetLabSession } from '../../types/widgetLabExtended';
import { useLabHistory } from './useLabHistory';
import { useClipboard } from './useClipboard';
import {
  DEFAULT_PANEL_SIZES,
  DEFAULT_PANEL_COLLAPSED,
  type PanelSizes,
  type PanelCollapsedState,
} from '../utils/widgetLabConstants';

export interface UseWidgetLabStateOptions {
  initialSessionName?: string;
}

export interface UseWidgetLabStateReturn {
  // Session state
  session: WidgetLabSession;
  setSession: (
    updater: WidgetLabSession | ((prev: WidgetLabSession) => WidgetLabSession),
    description?: string
  ) => void;

  // History
  canUndo: boolean;
  canRedo: boolean;
  undoSession: () => WidgetLabSession | null;
  redoSession: () => WidgetLabSession | null;
  clearHistory: () => void;
  pushSessionState: (state: WidgetLabSession, description?: string) => void;

  // Panel sizes
  panelSizes: PanelSizes;
  setPanelSizes: React.Dispatch<React.SetStateAction<PanelSizes>>;

  // Panel collapsed states
  panelCollapsed: PanelCollapsedState;
  setPanelCollapsed: React.Dispatch<React.SetStateAction<PanelCollapsedState>>;

  // UI visibility flags
  showAssistant: boolean;
  setShowAssistant: React.Dispatch<React.SetStateAction<boolean>>;
  showTemplates: boolean;
  setShowTemplates: React.Dispatch<React.SetStateAction<boolean>>;
  showWidgetSelector: boolean;
  setShowWidgetSelector: React.Dispatch<React.SetStateAction<boolean>>;
  showPipelineWidgetSelector: boolean;
  setShowPipelineWidgetSelector: React.Dispatch<React.SetStateAction<boolean>>;
  showShortcuts: boolean;
  setShowShortcuts: React.Dispatch<React.SetStateAction<boolean>>;
  showTestingPanel: boolean;
  setShowTestingPanel: React.Dispatch<React.SetStateAction<boolean>>;
  showSavePipelineDialog: boolean;
  setShowSavePipelineDialog: React.Dispatch<React.SetStateAction<boolean>>;
  showPipelineTemplates: boolean;
  setShowPipelineTemplates: React.Dispatch<React.SetStateAction<boolean>>;
  showPipelineLibrary: boolean;
  setShowPipelineLibrary: React.Dispatch<React.SetStateAction<boolean>>;

  // Clipboard
  clipboardHook: ReturnType<typeof useClipboard>;

  // File input ref
  fileInputRef: React.RefObject<HTMLInputElement>;

  // View actions
  setView: (view: LabViewMode) => void;
  toggleDebugMode: () => void;
  toggleAssistant: () => void;
  toggleTemplates: () => void;
  toggleShortcuts: () => void;
}

export function useWidgetLabState(
  options: UseWidgetLabStateOptions = {}
): UseWidgetLabStateReturn {
  const { initialSessionName = 'New Lab Session' } = options;

  // Session state with history
  const initialSession = useMemo(
    () => createWidgetLabSession(initialSessionName),
    [initialSessionName]
  );

  const {
    current: session,
    pushState: pushSessionState,
    canUndo,
    canRedo,
    undo: undoSession,
    redo: redoSession,
    clearHistory,
  } = useLabHistory(initialSession);

  // File input ref
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Wrapper to update session and push to history
  const setSession = useCallback(
    (
      updater: WidgetLabSession | ((prev: WidgetLabSession) => WidgetLabSession),
      description?: string
    ) => {
      const newState = typeof updater === 'function' ? updater(session) : updater;
      pushSessionState(newState, description || 'Update session');
    },
    [session, pushSessionState]
  );

  // Clipboard hook for copy/paste of planned nodes
  const clipboardHook = useClipboard({
    onCut: (nodeIds) => {
      // Remove cut nodes after paste
      setSession((prev) => {
        const nodes = new Map(prev.plannedNodes.nodes);
        nodeIds.forEach((id) => {
          nodes.delete(id);
          // Also remove children
          for (const [childId, node] of nodes) {
            if (node.parentId === id) {
              nodes.delete(childId);
            }
          }
        });
        return {
          ...prev,
          plannedNodes: {
            ...prev.plannedNodes,
            nodes,
            selectedPlannedId: null,
          },
        };
      }, `Cut ${nodeIds.length} planned node${nodeIds.length > 1 ? 's' : ''}`);
    },
  });

  // Panel sizes (resizable)
  const [panelSizes, setPanelSizes] = useState<PanelSizes>(DEFAULT_PANEL_SIZES);

  // Panel collapsed states
  const [panelCollapsed, setPanelCollapsed] = useState<PanelCollapsedState>(
    DEFAULT_PANEL_COLLAPSED
  );

  // UI visibility flags
  const [showAssistant, setShowAssistant] = useState(true);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showWidgetSelector, setShowWidgetSelector] = useState(false);
  const [showPipelineWidgetSelector, setShowPipelineWidgetSelector] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showTestingPanel, setShowTestingPanel] = useState(false);
  const [showSavePipelineDialog, setShowSavePipelineDialog] = useState(false);
  const [showPipelineTemplates, setShowPipelineTemplates] = useState(false);
  const [showPipelineLibrary, setShowPipelineLibrary] = useState(false);

  // View actions
  const setView = useCallback(
    (view: LabViewMode) => {
      setSession((prev) => ({ ...prev, view }), `Switch view to ${view}`);
    },
    [setSession]
  );

  const toggleDebugMode = useCallback(() => {
    setSession((prev) => ({ ...prev, debugMode: !prev.debugMode }), `Toggle debug mode`);
  }, [setSession]);

  const toggleAssistant = useCallback(() => {
    setShowAssistant((prev) => !prev);
  }, []);

  const toggleTemplates = useCallback(() => {
    setShowTemplates((prev) => !prev);
  }, []);

  const toggleShortcuts = useCallback(() => {
    setShowShortcuts((prev) => !prev);
  }, []);

  return {
    // Session state
    session,
    setSession,

    // History
    canUndo,
    canRedo,
    undoSession,
    redoSession,
    clearHistory,
    pushSessionState,

    // Panel sizes
    panelSizes,
    setPanelSizes,

    // Panel collapsed states
    panelCollapsed,
    setPanelCollapsed,

    // UI visibility flags
    showAssistant,
    setShowAssistant,
    showTemplates,
    setShowTemplates,
    showWidgetSelector,
    setShowWidgetSelector,
    showPipelineWidgetSelector,
    setShowPipelineWidgetSelector,
    showShortcuts,
    setShowShortcuts,
    showTestingPanel,
    setShowTestingPanel,
    showSavePipelineDialog,
    setShowSavePipelineDialog,
    showPipelineTemplates,
    setShowPipelineTemplates,
    showPipelineLibrary,
    setShowPipelineLibrary,

    // Clipboard
    clipboardHook,

    // File input ref
    fileInputRef,

    // View actions
    setView,
    toggleDebugMode,
    toggleAssistant,
    toggleTemplates,
    toggleShortcuts,
  };
}
