/**
 * StickerNest v2 - Workflow Store (Zustand)
 *
 * State management for the visual workflow/automation editor.
 * Handles nodes, connections, viewport, selection, and execution state.
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { v4 as uuidv4 } from 'uuid';
import type {
  Workflow,
  WorkflowNode,
  WorkflowConnection,
  WorkflowVariable,
  WorkflowSettings,
  WorkflowViewport,
  WorkflowSelection,
  WorkflowConnectionDrag,
  WorkflowPosition,
  WorkflowNodeConfig,
  WorkflowExecution,
  WorkflowNodeResult,
  DEFAULT_WORKFLOW_SETTINGS,
  DEFAULT_WORKFLOW_VIEWPORT,
} from '../types/workflow';

// ============================================================================
// Types
// ============================================================================

interface WorkflowState {
  /** Current workflow being edited */
  workflow: Workflow | null;
  /** Viewport state (pan, zoom) */
  viewport: WorkflowViewport;
  /** Selection state */
  selection: WorkflowSelection;
  /** Connection drag state */
  connectionDrag: WorkflowConnectionDrag | null;
  /** Whether we're in execution mode */
  isExecuting: boolean;
  /** Current execution record */
  currentExecution: WorkflowExecution | null;
  /** Undo/redo history */
  history: Workflow[];
  historyIndex: number;
  /** Grid settings */
  grid: {
    size: number;
    snapToGrid: boolean;
    showGrid: boolean;
  };
  /** Sidebar panel state */
  sidebarPanel: 'nodes' | 'config' | 'variables' | 'history' | null;
  /** Saved workflows list */
  savedWorkflows: Array<{ id: string; name: string; updatedAt: string }>;
}

interface WorkflowActions {
  // === Workflow CRUD ===
  createWorkflow: (name: string, canvasId?: string) => Workflow;
  loadWorkflow: (workflow: Workflow) => void;
  saveWorkflow: () => void;
  closeWorkflow: () => void;
  updateWorkflowMeta: (updates: Partial<Pick<Workflow, 'name' | 'description' | 'tags' | 'enabled'>>) => void;

  // === Node Operations ===
  addNode: (node: Omit<WorkflowNode, 'id'>) => WorkflowNode;
  updateNode: (nodeId: string, updates: Partial<WorkflowNode>) => void;
  removeNode: (nodeId: string) => void;
  duplicateNode: (nodeId: string) => WorkflowNode | null;
  moveNode: (nodeId: string, position: WorkflowPosition) => void;
  updateNodeConfig: (nodeId: string, config: WorkflowNodeConfig) => void;

  // === Connection Operations ===
  addConnection: (connection: Omit<WorkflowConnection, 'id'>) => WorkflowConnection | null;
  removeConnection: (connectionId: string) => void;
  toggleConnection: (connectionId: string) => void;

  // === Selection ===
  selectNode: (nodeId: string, additive?: boolean) => void;
  selectNodes: (nodeIds: string[]) => void;
  selectConnection: (connectionId: string, additive?: boolean) => void;
  selectAll: () => void;
  deselectAll: () => void;
  deleteSelected: () => void;

  // === Connection Drag ===
  startConnectionDrag: (nodeId: string, portId: string, direction: 'input' | 'output') => void;
  updateConnectionDrag: (position: WorkflowPosition) => void;
  endConnectionDrag: (targetNodeId?: string, targetPortId?: string) => void;
  cancelConnectionDrag: () => void;

  // === Viewport ===
  setViewport: (viewport: Partial<WorkflowViewport>) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  zoomTo: (zoom: number) => void;
  fitToView: () => void;
  resetViewport: () => void;

  // === Variables ===
  addVariable: (variable: Omit<WorkflowVariable, 'id'>) => void;
  updateVariable: (variableId: string, updates: Partial<WorkflowVariable>) => void;
  removeVariable: (variableId: string) => void;

  // === Settings ===
  updateSettings: (settings: Partial<WorkflowSettings>) => void;

  // === Grid ===
  setGrid: (grid: Partial<WorkflowState['grid']>) => void;
  toggleSnapToGrid: () => void;

  // === Sidebar ===
  setSidebarPanel: (panel: WorkflowState['sidebarPanel']) => void;

  // === History ===
  undo: () => void;
  redo: () => void;
  pushHistory: () => void;

  // === Execution ===
  startExecution: (triggeredBy: string, triggerData?: unknown) => void;
  updateNodeResult: (nodeId: string, result: Partial<WorkflowNodeResult>) => void;
  completeExecution: (error?: string) => void;
  cancelExecution: () => void;
}

// ============================================================================
// Initial State
// ============================================================================

const initialState: WorkflowState = {
  workflow: null,
  viewport: { panX: 0, panY: 0, zoom: 1 },
  selection: { nodeIds: new Set(), connectionIds: new Set() },
  connectionDrag: null,
  isExecuting: false,
  currentExecution: null,
  history: [],
  historyIndex: -1,
  grid: { size: 20, snapToGrid: true, showGrid: true },
  sidebarPanel: 'nodes',
  savedWorkflows: [],
};

// ============================================================================
// Custom Storage for Sets
// ============================================================================

const customStorage = createJSONStorage(() => localStorage, {
  reviver: (_key: string, value: unknown) => {
    if (value && typeof value === 'object') {
      const obj = value as Record<string, unknown>;
      if (obj.__type === 'Set') {
        return new Set(obj.values as unknown[]);
      }
      if (obj.__type === 'Map') {
        return new Map(obj.entries as Array<[string, unknown]>);
      }
    }
    return value;
  },
  replacer: (_key: string, value: unknown) => {
    if (value instanceof Set) {
      return { __type: 'Set', values: Array.from(value) };
    }
    if (value instanceof Map) {
      return { __type: 'Map', entries: Array.from(value.entries()) };
    }
    return value;
  },
});

// ============================================================================
// Store
// ============================================================================

export const useWorkflowStore = create<WorkflowState & WorkflowActions>()(
  persist(
    (set, get) => ({
      ...initialState,

      // === Workflow CRUD ===
      createWorkflow: (name, canvasId) => {
        const workflow: Workflow = {
          id: uuidv4(),
          name,
          canvasId,
          nodes: [],
          connections: [],
          variables: [],
          settings: {
            onError: 'stop',
            maxRetries: 3,
            retryDelay: 1000,
            timeout: 30000,
            logging: true,
            concurrency: 1,
          },
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          version: 1,
          enabled: true,
        };
        set({ workflow, history: [workflow], historyIndex: 0 });
        return workflow;
      },

      loadWorkflow: (workflow) => {
        set({ workflow, history: [workflow], historyIndex: 0 });
      },

      saveWorkflow: () => {
        const { workflow, savedWorkflows } = get();
        if (!workflow) return;

        const updatedWorkflow = { ...workflow, updatedAt: new Date().toISOString() };
        const existing = savedWorkflows.findIndex((w) => w.id === workflow.id);
        const newSaved = [...savedWorkflows];

        if (existing >= 0) {
          newSaved[existing] = { id: workflow.id, name: workflow.name, updatedAt: updatedWorkflow.updatedAt };
        } else {
          newSaved.push({ id: workflow.id, name: workflow.name, updatedAt: updatedWorkflow.updatedAt });
        }

        set({ workflow: updatedWorkflow, savedWorkflows: newSaved });
      },

      closeWorkflow: () => {
        set({ workflow: null, history: [], historyIndex: -1 });
      },

      updateWorkflowMeta: (updates) => {
        const { workflow } = get();
        if (!workflow) return;
        get().pushHistory();
        set({ workflow: { ...workflow, ...updates, updatedAt: new Date().toISOString() } });
      },

      // === Node Operations ===
      addNode: (nodeData) => {
        const { workflow, grid } = get();
        if (!workflow) throw new Error('No workflow loaded');

        get().pushHistory();

        // Snap to grid if enabled
        let position = nodeData.position;
        if (grid.snapToGrid) {
          position = {
            x: Math.round(position.x / grid.size) * grid.size,
            y: Math.round(position.y / grid.size) * grid.size,
          };
        }

        const node: WorkflowNode = {
          ...nodeData,
          id: uuidv4(),
          position,
        };

        set({
          workflow: {
            ...workflow,
            nodes: [...workflow.nodes, node],
            updatedAt: new Date().toISOString(),
          },
        });

        return node;
      },

      updateNode: (nodeId, updates) => {
        const { workflow } = get();
        if (!workflow) return;

        get().pushHistory();

        set({
          workflow: {
            ...workflow,
            nodes: workflow.nodes.map((n) => (n.id === nodeId ? { ...n, ...updates } : n)),
            updatedAt: new Date().toISOString(),
          },
        });
      },

      removeNode: (nodeId) => {
        const { workflow } = get();
        if (!workflow) return;

        get().pushHistory();

        // Remove node and all connected connections
        set({
          workflow: {
            ...workflow,
            nodes: workflow.nodes.filter((n) => n.id !== nodeId),
            connections: workflow.connections.filter(
              (c) => c.fromNodeId !== nodeId && c.toNodeId !== nodeId
            ),
            updatedAt: new Date().toISOString(),
          },
          selection: {
            nodeIds: new Set([...get().selection.nodeIds].filter((id) => id !== nodeId)),
            connectionIds: get().selection.connectionIds,
          },
        });
      },

      duplicateNode: (nodeId) => {
        const { workflow } = get();
        if (!workflow) return null;

        const node = workflow.nodes.find((n) => n.id === nodeId);
        if (!node) return null;

        return get().addNode({
          ...node,
          position: { x: node.position.x + 40, y: node.position.y + 40 },
          label: `${node.label} (copy)`,
        });
      },

      moveNode: (nodeId, position) => {
        const { workflow, grid } = get();
        if (!workflow) return;

        let snappedPosition = position;
        if (grid.snapToGrid) {
          snappedPosition = {
            x: Math.round(position.x / grid.size) * grid.size,
            y: Math.round(position.y / grid.size) * grid.size,
          };
        }

        set({
          workflow: {
            ...workflow,
            nodes: workflow.nodes.map((n) =>
              n.id === nodeId ? { ...n, position: snappedPosition } : n
            ),
          },
        });
      },

      updateNodeConfig: (nodeId, config) => {
        const { workflow } = get();
        if (!workflow) return;

        get().pushHistory();

        set({
          workflow: {
            ...workflow,
            nodes: workflow.nodes.map((n) =>
              n.id === nodeId ? { ...n, config: { ...n.config, ...config } } : n
            ),
            updatedAt: new Date().toISOString(),
          },
        });
      },

      // === Connection Operations ===
      addConnection: (connectionData) => {
        const { workflow } = get();
        if (!workflow) return null;

        // Validate connection doesn't already exist
        const exists = workflow.connections.some(
          (c) =>
            c.fromNodeId === connectionData.fromNodeId &&
            c.fromPortId === connectionData.fromPortId &&
            c.toNodeId === connectionData.toNodeId &&
            c.toPortId === connectionData.toPortId
        );
        if (exists) return null;

        // Prevent self-connections
        if (connectionData.fromNodeId === connectionData.toNodeId) return null;

        get().pushHistory();

        const connection: WorkflowConnection = {
          ...connectionData,
          id: uuidv4(),
          enabled: true,
        };

        set({
          workflow: {
            ...workflow,
            connections: [...workflow.connections, connection],
            updatedAt: new Date().toISOString(),
          },
        });

        return connection;
      },

      removeConnection: (connectionId) => {
        const { workflow, selection } = get();
        if (!workflow) return;

        get().pushHistory();

        set({
          workflow: {
            ...workflow,
            connections: workflow.connections.filter((c) => c.id !== connectionId),
            updatedAt: new Date().toISOString(),
          },
          selection: {
            nodeIds: selection.nodeIds,
            connectionIds: new Set([...selection.connectionIds].filter((id) => id !== connectionId)),
          },
        });
      },

      toggleConnection: (connectionId) => {
        const { workflow } = get();
        if (!workflow) return;

        set({
          workflow: {
            ...workflow,
            connections: workflow.connections.map((c) =>
              c.id === connectionId ? { ...c, enabled: !c.enabled } : c
            ),
          },
        });
      },

      // === Selection ===
      selectNode: (nodeId, additive = false) => {
        const { selection } = get();
        const newNodeIds = additive ? new Set(selection.nodeIds) : new Set<string>();
        newNodeIds.add(nodeId);
        set({ selection: { nodeIds: newNodeIds, connectionIds: new Set() } });
      },

      selectNodes: (nodeIds) => {
        set({ selection: { nodeIds: new Set(nodeIds), connectionIds: new Set() } });
      },

      selectConnection: (connectionId, additive = false) => {
        const { selection } = get();
        const newConnectionIds = additive ? new Set(selection.connectionIds) : new Set<string>();
        newConnectionIds.add(connectionId);
        set({ selection: { nodeIds: new Set(), connectionIds: newConnectionIds } });
      },

      selectAll: () => {
        const { workflow } = get();
        if (!workflow) return;
        set({
          selection: {
            nodeIds: new Set(workflow.nodes.map((n) => n.id)),
            connectionIds: new Set(workflow.connections.map((c) => c.id)),
          },
        });
      },

      deselectAll: () => {
        set({ selection: { nodeIds: new Set(), connectionIds: new Set() } });
      },

      deleteSelected: () => {
        const { workflow, selection } = get();
        if (!workflow) return;

        get().pushHistory();

        const nodeIdsToDelete = selection.nodeIds;
        const connectionIdsToDelete = selection.connectionIds;

        set({
          workflow: {
            ...workflow,
            nodes: workflow.nodes.filter((n) => !nodeIdsToDelete.has(n.id)),
            connections: workflow.connections.filter(
              (c) =>
                !connectionIdsToDelete.has(c.id) &&
                !nodeIdsToDelete.has(c.fromNodeId) &&
                !nodeIdsToDelete.has(c.toNodeId)
            ),
            updatedAt: new Date().toISOString(),
          },
          selection: { nodeIds: new Set(), connectionIds: new Set() },
        });
      },

      // === Connection Drag ===
      startConnectionDrag: (nodeId, portId, direction) => {
        set({
          connectionDrag: {
            fromNodeId: nodeId,
            fromPortId: portId,
            fromDirection: direction,
            mousePosition: { x: 0, y: 0 },
          },
        });
      },

      updateConnectionDrag: (position) => {
        const { connectionDrag } = get();
        if (!connectionDrag) return;
        set({ connectionDrag: { ...connectionDrag, mousePosition: position } });
      },

      endConnectionDrag: (targetNodeId, targetPortId) => {
        const { connectionDrag } = get();
        if (!connectionDrag || !targetNodeId || !targetPortId) {
          set({ connectionDrag: null });
          return;
        }

        // Create connection based on direction
        if (connectionDrag.fromDirection === 'output') {
          get().addConnection({
            fromNodeId: connectionDrag.fromNodeId,
            fromPortId: connectionDrag.fromPortId,
            toNodeId: targetNodeId,
            toPortId: targetPortId,
          });
        } else {
          get().addConnection({
            fromNodeId: targetNodeId,
            fromPortId: targetPortId,
            toNodeId: connectionDrag.fromNodeId,
            toPortId: connectionDrag.fromPortId,
          });
        }

        set({ connectionDrag: null });
      },

      cancelConnectionDrag: () => {
        set({ connectionDrag: null });
      },

      // === Viewport ===
      setViewport: (viewport) => {
        set({ viewport: { ...get().viewport, ...viewport } });
      },

      zoomIn: () => {
        const { viewport } = get();
        set({ viewport: { ...viewport, zoom: Math.min(2, viewport.zoom * 1.2) } });
      },

      zoomOut: () => {
        const { viewport } = get();
        set({ viewport: { ...viewport, zoom: Math.max(0.25, viewport.zoom / 1.2) } });
      },

      zoomTo: (zoom) => {
        set({ viewport: { ...get().viewport, zoom: Math.max(0.25, Math.min(2, zoom)) } });
      },

      fitToView: () => {
        // TODO: Calculate bounding box of all nodes and fit viewport
        get().resetViewport();
      },

      resetViewport: () => {
        set({ viewport: { panX: 0, panY: 0, zoom: 1 } });
      },

      // === Variables ===
      addVariable: (variable) => {
        const { workflow } = get();
        if (!workflow) return;

        get().pushHistory();

        set({
          workflow: {
            ...workflow,
            variables: [...workflow.variables, { ...variable, id: uuidv4() }],
            updatedAt: new Date().toISOString(),
          },
        });
      },

      updateVariable: (variableId, updates) => {
        const { workflow } = get();
        if (!workflow) return;

        get().pushHistory();

        set({
          workflow: {
            ...workflow,
            variables: workflow.variables.map((v) =>
              v.id === variableId ? { ...v, ...updates } : v
            ),
            updatedAt: new Date().toISOString(),
          },
        });
      },

      removeVariable: (variableId) => {
        const { workflow } = get();
        if (!workflow) return;

        get().pushHistory();

        set({
          workflow: {
            ...workflow,
            variables: workflow.variables.filter((v) => v.id !== variableId),
            updatedAt: new Date().toISOString(),
          },
        });
      },

      // === Settings ===
      updateSettings: (settings) => {
        const { workflow } = get();
        if (!workflow) return;

        set({
          workflow: {
            ...workflow,
            settings: { ...workflow.settings, ...settings },
            updatedAt: new Date().toISOString(),
          },
        });
      },

      // === Grid ===
      setGrid: (grid) => {
        set({ grid: { ...get().grid, ...grid } });
      },

      toggleSnapToGrid: () => {
        const { grid } = get();
        set({ grid: { ...grid, snapToGrid: !grid.snapToGrid } });
      },

      // === Sidebar ===
      setSidebarPanel: (panel) => {
        set({ sidebarPanel: panel });
      },

      // === History ===
      undo: () => {
        const { history, historyIndex } = get();
        if (historyIndex <= 0) return;

        const newIndex = historyIndex - 1;
        set({
          workflow: history[newIndex],
          historyIndex: newIndex,
        });
      },

      redo: () => {
        const { history, historyIndex } = get();
        if (historyIndex >= history.length - 1) return;

        const newIndex = historyIndex + 1;
        set({
          workflow: history[newIndex],
          historyIndex: newIndex,
        });
      },

      pushHistory: () => {
        const { workflow, history, historyIndex } = get();
        if (!workflow) return;

        // Trim future history if we're not at the end
        const newHistory = history.slice(0, historyIndex + 1);
        newHistory.push(JSON.parse(JSON.stringify(workflow)));

        // Keep last 50 states
        if (newHistory.length > 50) {
          newHistory.shift();
        }

        set({
          history: newHistory,
          historyIndex: newHistory.length - 1,
        });
      },

      // === Execution ===
      startExecution: (triggeredBy, triggerData) => {
        const { workflow } = get();
        if (!workflow) return;

        const execution: WorkflowExecution = {
          id: uuidv4(),
          workflowId: workflow.id,
          status: 'running',
          startedAt: new Date().toISOString(),
          triggeredBy,
          nodeResults: new Map(),
          triggerData,
        };

        set({ isExecuting: true, currentExecution: execution });
      },

      updateNodeResult: (nodeId, result) => {
        const { currentExecution } = get();
        if (!currentExecution) return;

        const nodeResults = new Map(currentExecution.nodeResults);
        const existing = nodeResults.get(nodeId) || { nodeId, status: 'pending' };
        nodeResults.set(nodeId, { ...existing, ...result });

        set({
          currentExecution: { ...currentExecution, nodeResults },
        });
      },

      completeExecution: (error) => {
        const { currentExecution } = get();
        if (!currentExecution) return;

        set({
          isExecuting: false,
          currentExecution: {
            ...currentExecution,
            status: error ? 'failed' : 'completed',
            completedAt: new Date().toISOString(),
            error,
          },
        });
      },

      cancelExecution: () => {
        const { currentExecution } = get();
        if (!currentExecution) return;

        set({
          isExecuting: false,
          currentExecution: {
            ...currentExecution,
            status: 'cancelled',
            completedAt: new Date().toISOString(),
          },
        });
      },
    }),
    {
      name: 'stickernest-workflows',
      storage: customStorage,
      partialize: (state) => ({
        savedWorkflows: state.savedWorkflows,
        grid: state.grid,
      }),
    }
  )
);

export default useWorkflowStore;
