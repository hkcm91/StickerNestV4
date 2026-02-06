/**
 * usePlannedNodes
 *
 * Manages planned node operations including add, remove, update,
 * generate, confirm, and clipboard operations.
 */

import { useCallback } from 'react';
import type {
  WidgetLabSession,
  PlannedNode,
  LogEntry,
} from '../../types/widgetLabExtended';
import {
  generateTimelineEventId,
  createPlannedNode,
} from '../../types/widgetLabExtended';
import type { WidgetInstance } from '../../types/domain';
import type { WidgetManifest } from '../../types/manifest';
import { getWidgetLabService } from '../../services/WidgetLabService';
import { useToast } from '../../shared-ui';
import type { UseClipboardReturn } from './useClipboard';

export interface UsePlannedNodesOptions {
  session: WidgetLabSession;
  setSession: (
    updater: WidgetLabSession | ((prev: WidgetLabSession) => WidgetLabSession),
    description?: string
  ) => void;
  widgetsMap: Map<string, WidgetInstance> | null;
  addWidget: (widget: WidgetInstance) => void;
  addLog: (entry: LogEntry) => void;
  clipboardHook: UseClipboardReturn;
  runtime: {
    canvasId: string;
  };
  registryManifestsRef: React.MutableRefObject<Map<string, WidgetManifest>>;
}

export interface UsePlannedNodesReturn {
  // Node actions
  addPlannedChild: (parentId: string | null) => void;
  removePlannedNode: (nodeId: string) => void;
  updatePlannedNode: (nodeId: string, updates: Partial<PlannedNode>) => void;
  selectPlannedNode: (nodeId: string) => void;
  generatePlannedNode: (nodeId: string) => Promise<void>;
  generateAllPlanned: () => Promise<void>;
  confirmPlannedNode: (nodeId: string) => Promise<void>;

  // Node selection actions
  setSelectedNodes: (nodeIds: string[]) => void;
  toggleNodeExpanded: (nodeId: string) => void;

  // Clipboard actions
  handlePasteNodes: (newNodes: PlannedNode[]) => void;
  handleCopyPlannedNodes: () => void;
  handleCutPlannedNodes: () => void;
  handlePasteFromClipboard: () => void;
}

export function usePlannedNodes(options: UsePlannedNodesOptions): UsePlannedNodesReturn {
  const {
    session,
    setSession,
    widgetsMap,
    addWidget,
    addLog,
    clipboardHook,
    runtime,
    registryManifestsRef,
  } = options;

  const toast = useToast();

  // Add a new planned child node
  const addPlannedChild = useCallback(
    (parentId: string | null) => {
      const existingPlanned = Array.from(session.plannedNodes.nodes.values()).filter(
        (p) => p.parentId === parentId
      );
      const order = existingPlanned.length;

      const newNode = createPlannedNode(parentId, 'New Widget', order);

      setSession(
        (prev) => {
          const nodes = new Map(prev.plannedNodes.nodes);
          nodes.set(newNode.id, newNode);
          return {
            ...prev,
            plannedNodes: {
              ...prev.plannedNodes,
              nodes,
              selectedPlannedId: newNode.id,
            },
            selectedNodeIds: new Set(),
            expandedNodeIds: parentId
              ? new Set([...prev.expandedNodeIds, parentId])
              : prev.expandedNodeIds,
          };
        },
        `Add planned widget`
      );
    },
    [session.plannedNodes.nodes, setSession]
  );

  // Remove a planned node
  const removePlannedNode = useCallback(
    (nodeId: string) => {
      const nodeName = session.plannedNodes.nodes.get(nodeId)?.name || 'planned node';
      setSession(
        (prev) => {
          const nodes = new Map(prev.plannedNodes.nodes);
          nodes.delete(nodeId);

          // Also remove any children
          for (const [id, node] of nodes) {
            if (node.parentId === nodeId) {
              nodes.delete(id);
            }
          }

          return {
            ...prev,
            plannedNodes: {
              ...prev.plannedNodes,
              nodes,
              selectedPlannedId:
                prev.plannedNodes.selectedPlannedId === nodeId
                  ? null
                  : prev.plannedNodes.selectedPlannedId,
            },
          };
        },
        `Remove ${nodeName}`
      );
    },
    [session.plannedNodes.nodes, setSession]
  );

  // Update a planned node
  const updatePlannedNode = useCallback(
    (nodeId: string, updates: Partial<PlannedNode>) => {
      const nodeName = session.plannedNodes.nodes.get(nodeId)?.name || 'planned node';
      setSession(
        (prev) => {
          const nodes = new Map(prev.plannedNodes.nodes);
          const existing = nodes.get(nodeId);
          if (existing) {
            nodes.set(nodeId, { ...existing, ...updates });
          }
          return {
            ...prev,
            plannedNodes: {
              ...prev.plannedNodes,
              nodes,
            },
          };
        },
        `Update ${nodeName}`
      );
    },
    [session.plannedNodes.nodes, setSession]
  );

  // Select a planned node
  const selectPlannedNode = useCallback(
    (nodeId: string) => {
      setSession(
        (prev) => ({
          ...prev,
          plannedNodes: {
            ...prev.plannedNodes,
            selectedPlannedId: nodeId,
          },
          selectedNodeIds: new Set(),
        }),
        `Select planned node`
      );
    },
    [setSession]
  );

  // Set selected nodes (widget nodes, not planned)
  const setSelectedNodes = useCallback(
    (nodeIds: string[]) => {
      setSession(
        (prev) => ({
          ...prev,
          selectedNodeIds: new Set(nodeIds),
          plannedNodes: {
            ...prev.plannedNodes,
            selectedPlannedId: null,
          },
        }),
        `Select node${nodeIds.length > 1 ? 's' : ''}`
      );
    },
    [setSession]
  );

  // Toggle node expanded state
  const toggleNodeExpanded = useCallback(
    (nodeId: string) => {
      setSession(
        (prev) => {
          const expanded = new Set(prev.expandedNodeIds);
          if (expanded.has(nodeId)) {
            expanded.delete(nodeId);
          } else {
            expanded.add(nodeId);
          }
          return { ...prev, expandedNodeIds: expanded };
        },
        `Toggle node expand`
      );
    },
    [setSession]
  );

  // Generate a planned node (call AI service)
  const generatePlannedNode = useCallback(
    async (nodeId: string) => {
      const plannedNode = session.plannedNodes.nodes.get(nodeId);
      if (!plannedNode) return;

      // Update status to generating
      updatePlannedNode(nodeId, { status: 'generating' });

      try {
        const service = getWidgetLabService();

        // Build prompt with parent context
        let prompt = plannedNode.description;
        if (plannedNode.parentId) {
          const parentWidget = widgetsMap?.get(plannedNode.parentId);
          const parentPlanned = session.plannedNodes.nodes.get(plannedNode.parentId);
          const parentName = parentWidget?.name || parentPlanned?.name || 'parent';
          prompt = `Create a child widget for "${parentName}": ${plannedNode.description}`;
        }

        const draft = await service.generateWidget({
          prompt,
          categoryHint: plannedNode.suggestedCategory as any,
          outputType: 'inline',
        });

        if (draft.status === 'error') {
          throw new Error(draft.error || 'Generation failed');
        }

        // Update with generated draft
        updatePlannedNode(nodeId, {
          status: 'generated',
          generatedDraftId: draft.draftId,
        });

        toast.success(`Widget generated: ${plannedNode.name}`, {
          duration: 3000,
        });

        addLog({
          id: generateTimelineEventId(),
          timestamp: Date.now(),
          severity: 'info',
          category: 'system',
          message: `Generated widget: ${plannedNode.name}`,
          sourceId: nodeId,
          sourceName: plannedNode.name,
          details: { draftId: draft.draftId, interpretation: draft.interpretation },
        });
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Generation failed';

        toast.error(`Widget generation failed: ${errorMessage}`, {
          duration: 6000,
        });

        updatePlannedNode(nodeId, {
          status: 'error',
          errorMessage,
        });

        addLog({
          id: generateTimelineEventId(),
          timestamp: Date.now(),
          severity: 'error',
          category: 'system',
          message: `Failed to generate: ${plannedNode.name}`,
          sourceId: nodeId,
          sourceName: plannedNode.name,
          details: { error: errorMessage },
        });
      }
    },
    [session.plannedNodes.nodes, updatePlannedNode, widgetsMap, toast, addLog]
  );

  // Batch generate all ready planned nodes
  const generateAllPlanned = useCallback(async () => {
    const readyNodes = Array.from(session.plannedNodes.nodes.values())
      .filter((node) => node.status === 'described')
      .sort((a, b) => a.order - b.order);

    if (readyNodes.length === 0) return;

    addLog({
      id: generateTimelineEventId(),
      timestamp: Date.now(),
      severity: 'info',
      category: 'system',
      message: `Starting batch generation of ${readyNodes.length} widgets`,
    });

    // Generate each node sequentially to respect dependencies
    for (const node of readyNodes) {
      // Skip if parent hasn't been generated yet
      if (node.parentId) {
        const parentNode = session.plannedNodes.nodes.get(node.parentId);
        if (
          parentNode &&
          parentNode.status !== 'generated' &&
          parentNode.status !== 'confirmed'
        ) {
          continue;
        }
      }
      await generatePlannedNode(node.id);
    }
  }, [session.plannedNodes.nodes, generatePlannedNode, addLog]);

  // Confirm a generated planned node - converts it to a real widget
  const confirmPlannedNode = useCallback(
    async (nodeId: string) => {
      const plannedNode = session.plannedNodes.nodes.get(nodeId);
      if (!plannedNode || !plannedNode.generatedDraftId) {
        toast.error('No generated draft found for this widget');
        return;
      }

      try {
        const service = getWidgetLabService();
        const draft = service.getDraft(plannedNode.generatedDraftId);

        if (!draft || !draft.manifest) {
          toast.error('Draft not found. Please regenerate the widget.');
          return;
        }

        const manifest = draft.manifest;
        const manifestId = manifest.id || `generated-${crypto.randomUUID()}`;
        const manifestName = manifest.name || plannedNode.name || 'Generated Widget';
        const newInstanceId = crypto.randomUUID();

        // Calculate position based on existing widgets
        const existingWidgets = widgetsMap ? Array.from(widgetsMap.values()) : [];
        const xOffset = existingWidgets.length * 50;
        const yOffset = existingWidgets.length * 30;

        // Ensure manifest has required fields
        const fullManifest: WidgetManifest = {
          ...manifest,
          id: manifestId,
          name: manifestName,
          version: manifest.version || '1.0.0',
          category: manifest.category || 'custom',
        } as WidgetManifest;

        // Create a proper WidgetInstance
        const widgetInstance: WidgetInstance = {
          id: newInstanceId,
          canvasId: runtime.canvasId,
          widgetDefId: manifestId,
          name: plannedNode.name || manifestName,
          position: { x: 100 + xOffset, y: 100 + yOffset },
          width: (manifest as any).defaultWidth || 280,
          height: (manifest as any).defaultHeight || 200,
          sizePreset: 'md',
          rotation: 0,
          zIndex: existingWidgets.length + 1,
          state: {},
          metadata: {
            source: 'generated',
            createdAt: Date.now(),
            generatedContent: {
              html: draft.html || '',
              manifest: fullManifest,
            },
          },
        };

        // Add the manifest to the registry so LabWidgetRenderer can find it
        registryManifestsRef.current.set(manifestId, fullManifest);

        // Add the widget to the canvas store
        addWidget(widgetInstance);

        // Remove the planned node from the graph
        removePlannedNode(nodeId);

        // Also add to library for persistence
        try {
          await service.confirmDraft(draft);
        } catch (libError) {
          console.warn('[usePlannedNodes] Could not save to library:', libError);
        }

        toast.success(`Widget "${plannedNode.name}" added to canvas!`, {
          duration: 3000,
        });

        addLog({
          id: generateTimelineEventId(),
          timestamp: Date.now(),
          severity: 'info',
          category: 'system',
          message: `Converted to widget: ${plannedNode.name}`,
          sourceId: newInstanceId,
          sourceName: plannedNode.name,
          details: { instanceId: newInstanceId, manifestId: manifest.id },
        });
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Failed to add widget';
        toast.error(errorMessage, { duration: 6000 });
      }
    },
    [
      session.plannedNodes.nodes,
      runtime.canvasId,
      widgetsMap,
      addWidget,
      removePlannedNode,
      toast,
      addLog,
      registryManifestsRef,
    ]
  );

  // Handle pasting nodes from clipboard
  const handlePasteNodes = useCallback(
    (newNodes: PlannedNode[]) => {
      if (newNodes.length === 0) return;

      setSession(
        (prev) => {
          const nodes = new Map(prev.plannedNodes.nodes);
          newNodes.forEach((node) => {
            nodes.set(node.id, node);
          });

          const firstNodeId = newNodes[0].id;

          return {
            ...prev,
            plannedNodes: {
              ...prev.plannedNodes,
              nodes,
              selectedPlannedId: firstNodeId,
            },
            selectedNodeIds: new Set(),
          };
        },
        `Paste ${newNodes.length} planned node${newNodes.length > 1 ? 's' : ''}`
      );

      addLog({
        id: generateTimelineEventId(),
        timestamp: Date.now(),
        severity: 'info',
        category: 'system',
        message: `Pasted ${newNodes.length} planned node${newNodes.length > 1 ? 's' : ''}`,
      });
    },
    [setSession, addLog]
  );

  // Handle copy operation for selected planned nodes
  const handleCopyPlannedNodes = useCallback(() => {
    const selectedId = session.plannedNodes.selectedPlannedId;
    if (!selectedId) return;

    const nodesToCopy: PlannedNode[] = [];
    const selectedNode = session.plannedNodes.nodes.get(selectedId);
    if (selectedNode) {
      nodesToCopy.push(selectedNode);
      // Also include children
      for (const [id, node] of session.plannedNodes.nodes) {
        if (node.parentId === selectedId) {
          nodesToCopy.push(node);
        }
      }
    }

    if (nodesToCopy.length > 0) {
      clipboardHook.copy(nodesToCopy);

      addLog({
        id: generateTimelineEventId(),
        timestamp: Date.now(),
        severity: 'info',
        category: 'system',
        message: `Copied ${nodesToCopy.length} planned node${nodesToCopy.length > 1 ? 's' : ''} to clipboard`,
      });
    }
  }, [
    session.plannedNodes.selectedPlannedId,
    session.plannedNodes.nodes,
    clipboardHook,
    addLog,
  ]);

  // Handle cut operation for selected planned nodes
  const handleCutPlannedNodes = useCallback(() => {
    const selectedId = session.plannedNodes.selectedPlannedId;
    if (!selectedId) return;

    const nodesToCut: PlannedNode[] = [];
    const selectedNode = session.plannedNodes.nodes.get(selectedId);
    if (selectedNode) {
      nodesToCut.push(selectedNode);
      // Also include children
      for (const [id, node] of session.plannedNodes.nodes) {
        if (node.parentId === selectedId) {
          nodesToCut.push(node);
        }
      }
    }

    if (nodesToCut.length > 0) {
      clipboardHook.cut(nodesToCut);

      addLog({
        id: generateTimelineEventId(),
        timestamp: Date.now(),
        severity: 'info',
        category: 'system',
        message: `Cut ${nodesToCut.length} planned node${nodesToCut.length > 1 ? 's' : ''} to clipboard`,
      });
    }
  }, [
    session.plannedNodes.selectedPlannedId,
    session.plannedNodes.nodes,
    clipboardHook,
    addLog,
  ]);

  // Handle paste from clipboard
  const handlePasteFromClipboard = useCallback(() => {
    if (!clipboardHook.hasClipboard) return;

    // Determine target parent: use selected planned node's parent, or null for root
    const selectedId = session.plannedNodes.selectedPlannedId;
    let targetParentId: string | null = null;
    if (selectedId) {
      const selectedNode = session.plannedNodes.nodes.get(selectedId);
      targetParentId = selectedNode?.parentId ?? null;
    }

    const newNodes = clipboardHook.paste(targetParentId, session.plannedNodes.nodes);
    if (newNodes.length > 0) {
      handlePasteNodes(newNodes);
    }
  }, [
    clipboardHook,
    session.plannedNodes.selectedPlannedId,
    session.plannedNodes.nodes,
    handlePasteNodes,
  ]);

  return {
    // Node actions
    addPlannedChild,
    removePlannedNode,
    updatePlannedNode,
    selectPlannedNode,
    generatePlannedNode,
    generateAllPlanned,
    confirmPlannedNode,

    // Node selection actions
    setSelectedNodes,
    toggleNodeExpanded,

    // Clipboard actions
    handlePasteNodes,
    handleCopyPlannedNodes,
    handleCutPlannedNodes,
    handlePasteFromClipboard,
  };
}
