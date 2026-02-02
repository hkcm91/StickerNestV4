/**
 * Widget Lab V2 - Pipeline Library Hook
 *
 * Manages pipeline library state including:
 * - Loading/saving pipelines to the library
 * - Active pipeline management
 * - Adding/removing pipelines from the lab
 * - Adding widgets to pipelines
 * - Pipeline presets
 */

import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import type { RuntimeContext } from '../../runtime/RuntimeContext';
import type { Pipeline, PipelineNode, PipelineConnection, WidgetInstance } from '../../types/domain';
import type { WidgetManifest } from '../../types/manifest';
import type { SelectableWidget } from '../../types/widgetLabExtended';
import type { PipelinePreset } from '../../presets/PipelinePresets';
import { PipelineRuntime } from '../../runtime/PipelineRuntime';
import { listAllPipelines, savePipeline, createConnection } from '../../services/pipelinesClient';
import { detectCompatiblePorts, extractPorts } from '../../runtime/PortCompatibility';
import {
  REGISTRY_WIDGET_IDS,
  type DemoStatus,
} from '../utils/widgetLabConstants';
import {
  generateId,
  fetchWidgetManifest,
  buildSelectablePorts,
  getPipelineOffset,
  getPipelineInsertionPosition,
} from '../utils/widgetLabUtils';
import type { PipelineBuildOptions, PipelineBuildResult } from './useDemoPipeline';

// =============================================================================
// TYPES
// =============================================================================

export interface UsePipelineLibraryOptions {
  runtime: RuntimeContext;
  widgetsMap: Map<string, WidgetInstance> | null;
  addWidget: (widget: WidgetInstance) => void;
  removeWidget: (id: string) => void;
  demoEnabled: boolean;
  demoPipeline: Pipeline | null;
  demoStatus: DemoStatus;
  ensurePipelineRuntime: () => PipelineRuntime;
  buildPipelineFromSource: (pipeline: Pipeline, options: PipelineBuildOptions) => Promise<PipelineBuildResult>;
  pipelineRuntimeRef: React.MutableRefObject<PipelineRuntime | null>;
  onLog: (message: string, severity?: 'info' | 'error' | 'warning') => void;
}

export interface UsePipelineLibraryReturn {
  /** Pipeline library panel visibility */
  showPipelineLibrary: boolean;
  setShowPipelineLibrary: (show: boolean) => void;
  /** All available pipelines */
  availablePipelines: Pipeline[];
  /** Pipelines loaded into the lab */
  loadedPipelines: Pipeline[];
  /** Currently active pipeline ID */
  activePipelineId: string | null;
  /** Active pipeline object */
  activePipeline: Pipeline | null;
  /** All active pipelines (loaded + demo) */
  activePipelines: Pipeline[];
  /** Set of loaded pipeline IDs */
  loadedPipelineIds: Set<string>;
  /** Pipeline load error message */
  pipelineLoadError: string | null;
  /** Pipeline activity timestamps */
  pipelineActivity: Map<string, number>;
  /** Registry widgets available for adding */
  registryWidgets: SelectableWidget[];
  /** Registry manifest map */
  registryManifestsRef: React.MutableRefObject<Map<string, WidgetManifest>>;
  /** Map of pipeline ID to widget IDs */
  pipelineWidgetIdsRef: React.MutableRefObject<Map<string, Set<string>>>;
  /** Node to widget definition ID mapping */
  nodeToWidgetDefId: Map<string, string>;
  /** Widget ID to pipeline node ID mapping */
  widgetIdToPipelineNodeId: Map<string, string>;
  /** Add a pipeline to the lab */
  handleAddPipelineToLab: (pipeline: Pipeline) => Promise<void>;
  /** Remove a pipeline from the lab */
  handleRemovePipelineFromLab: (pipelineId: string) => void;
  /** Set the active pipeline */
  handleSetActivePipeline: (pipelineId: string) => void;
  /** Add a preset to the lab */
  handleAddPresetToLab: (preset: PipelinePreset) => Promise<void>;
  /** Add a widget to the active pipeline */
  handleAddWidgetToPipeline: (widget: SelectableWidget) => void;
  /** Refresh the pipeline library */
  refreshPipelineLibrary: () => Promise<void>;
  /** Update pipeline activity */
  updatePipelineActivity: (connectionId: string, timestamp: number) => void;
  /** Widget selector visibility for pipeline widgets */
  showPipelineWidgetSelector: boolean;
  setShowPipelineWidgetSelector: (show: boolean) => void;
  /** Set available pipelines */
  setAvailablePipelines: React.Dispatch<React.SetStateAction<Pipeline[]>>;
  /** Set loaded pipelines */
  setLoadedPipelines: React.Dispatch<React.SetStateAction<Pipeline[]>>;
  /** Set pipeline load error */
  setPipelineLoadError: React.Dispatch<React.SetStateAction<string | null>>;
}

/**
 * Hook to manage pipeline library state and operations
 */
export function usePipelineLibrary({
  runtime,
  widgetsMap,
  addWidget,
  removeWidget,
  demoEnabled,
  demoPipeline,
  demoStatus,
  ensurePipelineRuntime,
  buildPipelineFromSource,
  pipelineRuntimeRef,
  onLog,
}: UsePipelineLibraryOptions): UsePipelineLibraryReturn {
  // Pipeline library state
  const [showPipelineLibrary, setShowPipelineLibrary] = useState(false);
  const [availablePipelines, setAvailablePipelines] = useState<Pipeline[]>([]);
  const [loadedPipelines, setLoadedPipelines] = useState<Pipeline[]>([]);
  const [activePipelineId, setActivePipelineId] = useState<string | null>(null);
  const [pipelineLoadError, setPipelineLoadError] = useState<string | null>(null);
  const [pipelineActivity, setPipelineActivity] = useState<Map<string, number>>(new Map());
  const [registryWidgets, setRegistryWidgets] = useState<SelectableWidget[]>([]);
  const [showPipelineWidgetSelector, setShowPipelineWidgetSelector] = useState(false);

  // Refs
  const pipelineWidgetIdsRef = useRef<Map<string, Set<string>>>(new Map());
  const registryManifestsRef = useRef<Map<string, WidgetManifest>>(new Map());

  // Computed values
  const activePipelines = useMemo(() => {
    const pipelines: Pipeline[] = [...loadedPipelines];
    if (demoEnabled && demoStatus === 'ready' && demoPipeline) {
      pipelines.unshift(demoPipeline);
    }
    return pipelines;
  }, [demoEnabled, demoStatus, demoPipeline, loadedPipelines]);

  const loadedPipelineIds = useMemo(() => {
    const ids = new Set(loadedPipelines.map(p => p.id));
    if (demoEnabled && demoPipeline) {
      ids.add(demoPipeline.id);
    }
    return ids;
  }, [demoEnabled, demoPipeline, loadedPipelines]);

  const activePipeline = useMemo(() => {
    if (!activePipelineId) return null;
    return loadedPipelines.find(p => p.id === activePipelineId) || null;
  }, [activePipelineId, loadedPipelines]);

  // Build node to widget def ID mapping
  const nodeToWidgetDefId = useMemo(() => {
    const map = new Map<string, string>();
    activePipelines.forEach(pipeline => {
      pipeline.nodes.forEach(node => {
        if (node.widgetInstanceId) {
          map.set(node.id, node.widgetInstanceId);
        }
      });
    });
    return map;
  }, [activePipelines]);

  // Build widget ID to pipeline node ID mapping
  const widgetIdToPipelineNodeId = useMemo(() => {
    const map = new Map<string, string>();
    activePipelines.forEach(pipeline => {
      pipeline.nodes.forEach(node => {
        if (node.widgetInstanceId) {
          map.set(node.widgetInstanceId, node.id);
        }
      });
    });
    return map;
  }, [activePipelines]);

  // Update pipeline activity
  const updatePipelineActivity = useCallback((connectionId: string, timestamp: number) => {
    setPipelineActivity(prev => {
      const next = new Map(prev);
      next.set(connectionId, timestamp);
      return next;
    });
  }, []);

  // Auto-select first loaded pipeline when list changes
  useEffect(() => {
    if (loadedPipelines.length === 0) {
      if (activePipelineId) {
        setActivePipelineId(null);
      }
      return;
    }

    if (!activePipelineId || !loadedPipelines.some(p => p.id === activePipelineId)) {
      setActivePipelineId(loadedPipelines[0].id);
    }
  }, [activePipelineId, loadedPipelines]);

  // Refresh pipeline library
  const refreshPipelineLibrary = useCallback(async () => {
    setPipelineLoadError(null);
    try {
      const pipelines = await listAllPipelines();
      setAvailablePipelines(pipelines);
    } catch (error) {
      setPipelineLoadError(error instanceof Error ? error.message : 'Failed to load pipelines');
    }
  }, []);

  // Load pipeline library when panel is shown
  useEffect(() => {
    if (showPipelineLibrary) {
      refreshPipelineLibrary().catch(() => {
        setPipelineLoadError('Failed to load pipelines');
      });
    }
  }, [showPipelineLibrary, refreshPipelineLibrary]);

  // Load registry widgets on mount
  useEffect(() => {
    let cancelled = false;

    const loadRegistryWidgets = async () => {
      const widgets: SelectableWidget[] = [];
      const manifests = new Map<string, WidgetManifest>();

      for (const widgetId of REGISTRY_WIDGET_IDS) {
        const manifest = await fetchWidgetManifest(widgetId);
        if (!manifest) continue;

        const definitionId = manifest.id || widgetId;
        manifests.set(definitionId, manifest);

        widgets.push({
          id: `registry-${definitionId}`,
          name: manifest.name || definitionId,
          source: 'registry',
          category: manifest.category || 'utility',
          description: manifest.description,
          inputs: buildSelectablePorts(manifest, 'input'),
          outputs: buildSelectablePorts(manifest, 'output'),
          definitionId,
          kind: (manifest as any).kind,
          thumbnail: (manifest as any).thumbnail,
        });
      }

      widgets.sort((a, b) => a.name.localeCompare(b.name));

      if (!cancelled) {
        registryManifestsRef.current = manifests;
        setRegistryWidgets(widgets);
      }
    };

    loadRegistryWidgets().catch(() => {
      if (!cancelled) {
        setRegistryWidgets([]);
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Add pipeline to lab
  const handleAddPipelineToLab = useCallback(async (pipeline: Pipeline) => {
    if (loadedPipelines.some(p => p.id === pipeline.id)) {
      setActivePipelineId(pipeline.id);
      return;
    }

    if (demoEnabled && demoPipeline?.id === pipeline.id) {
      setPipelineLoadError('Demo pipeline is already active. Disable demo to edit it.');
      return;
    }

    setPipelineLoadError(null);

    try {
      const existingWidgets = widgetsMap ? Array.from(widgetsMap.values()) : [];
      const offset = getPipelineOffset(pipeline, existingWidgets);
      const { enrichedPipeline, widgetInstances, manifestMap } = await buildPipelineFromSource(pipeline, {
        source: 'library',
        instancePrefix: `lab-${pipeline.id}`,
        positionOffset: offset,
      });

      const newWidgetIds = new Set<string>();
      widgetInstances.forEach(widget => {
        if (!widgetsMap?.has(widget.id)) {
          addWidget(widget);
          newWidgetIds.add(widget.id);
        }
      });
      pipelineWidgetIdsRef.current.set(enrichedPipeline.id, newWidgetIds);

      setLoadedPipelines(prev => [...prev, enrichedPipeline]);
      setActivePipelineId(enrichedPipeline.id);

      const runtimeInstance = ensurePipelineRuntime();
      widgetInstances.forEach(widget => runtimeInstance.registerWidget(widget.id, widget.widgetDefId));
      manifestMap.forEach((manifest, defId) => runtimeInstance.registerManifest(defId, manifest));

      onLog(`Loaded pipeline: ${pipeline.name}`);
    } catch (error) {
      setPipelineLoadError(error instanceof Error ? error.message : 'Failed to load pipeline');
    }
  }, [addWidget, buildPipelineFromSource, demoEnabled, demoPipeline, ensurePipelineRuntime, loadedPipelines, onLog, widgetsMap]);

  // Remove pipeline from lab
  const handleRemovePipelineFromLab = useCallback((pipelineId: string) => {
    const widgetIds = pipelineWidgetIdsRef.current.get(pipelineId);
    if (widgetIds) {
      widgetIds.forEach(id => removeWidget(id));
    }
    pipelineWidgetIdsRef.current.delete(pipelineId);

    setLoadedPipelines(prev => prev.filter(p => p.id !== pipelineId));
    if (activePipelineId === pipelineId) {
      const remaining = loadedPipelines.filter(p => p.id !== pipelineId);
      setActivePipelineId(remaining[0]?.id ?? null);
    }

    onLog(`Removed pipeline: ${pipelineId}`);
  }, [activePipelineId, loadedPipelines, onLog, removeWidget]);

  // Set active pipeline
  const handleSetActivePipeline = useCallback((pipelineId: string) => {
    setActivePipelineId(pipelineId);
  }, []);

  // Create pipeline from preset
  const createPipelineFromPreset = useCallback(async (preset: PipelinePreset): Promise<Pipeline> => {
    const now = new Date().toISOString();

    // Create nodes first
    const nodes: PipelineNode[] = preset.widgetIds.map((widgetDefId, index) => ({
      id: generateId('node'),
      widgetInstanceId: widgetDefId,
      type: 'widget',
      position: { x: 120 + index * 280, y: 140 + (index % 2) * 200 },
      label: widgetDefId.split('.').pop() || widgetDefId,
    }));

    // Fetch manifests for all widgets to generate auto-connections
    const manifestMap = new Map<string, WidgetManifest>();
    for (const widgetDefId of preset.widgetIds) {
      const manifest = await fetchWidgetManifest(widgetDefId);
      if (manifest) {
        manifestMap.set(widgetDefId, manifest);
      }
    }

    // Auto-generate connections between adjacent widgets based on port compatibility
    const connections: PipelineConnection[] = [];
    for (let i = 0; i < nodes.length - 1; i++) {
      const sourceNode = nodes[i];
      const targetNode = nodes[i + 1];
      const sourceManifest = manifestMap.get(sourceNode.widgetInstanceId || '');
      const targetManifest = manifestMap.get(targetNode.widgetInstanceId || '');

      if (sourceManifest && targetManifest) {
        const compatibilities = detectCompatiblePorts(sourceManifest, targetManifest);
        const bestConnection = compatibilities.find(c => c.score >= 0.3 && c.level !== 'incompatible');

        if (bestConnection) {
          connections.push({
            id: generateId('conn'),
            from: { nodeId: sourceNode.id, portName: bestConnection.output.name },
            to: { nodeId: targetNode.id, portName: bestConnection.input.name },
            enabled: true,
          });

          // Enrich nodes with port info
          const sourcePorts = extractPorts(sourceManifest);
          const targetPorts = extractPorts(targetManifest);
          sourceNode.outputs = sourcePorts.outputs.map(p => ({
            name: p.name,
            direction: 'output' as const,
            type: p.type,
            description: p.description,
          }));
          sourceNode.inputs = sourcePorts.inputs.map(p => ({
            name: p.name,
            direction: 'input' as const,
            type: p.type,
            description: p.description,
          }));
          targetNode.outputs = targetPorts.outputs.map(p => ({
            name: p.name,
            direction: 'output' as const,
            type: p.type,
            description: p.description,
          }));
          targetNode.inputs = targetPorts.inputs.map(p => ({
            name: p.name,
            direction: 'input' as const,
            type: p.type,
            description: p.description,
          }));
        }
      }
    }

    return {
      id: `preset-${preset.id}-${Date.now().toString(36)}`,
      canvasId: runtime.canvasId,
      name: preset.name,
      description: preset.description,
      enabled: true,
      createdAt: now,
      updatedAt: now,
      nodes,
      connections,
    };
  }, [runtime.canvasId]);

  // Add preset to lab
  const handleAddPresetToLab = useCallback(async (preset: PipelinePreset) => {
    try {
      const pipeline = await createPipelineFromPreset(preset);
      const result = await savePipeline(pipeline);
      if (!result.success) {
        setPipelineLoadError('Failed to save pipeline preset.');
        return;
      }

      setAvailablePipelines(prev => [pipeline, ...prev]);
      await handleAddPipelineToLab(pipeline);
    } catch (error) {
      setPipelineLoadError(error instanceof Error ? error.message : 'Failed to add pipeline preset');
    }
  }, [createPipelineFromPreset, handleAddPipelineToLab]);

  // Add widget to pipeline
  const handleAddWidgetToPipeline = useCallback((widget: SelectableWidget) => {
    if (!activePipeline) {
      setPipelineLoadError('Select an active pipeline first.');
      return;
    }

    let widgetInstance: WidgetInstance | null = null;
    let createdInstance = false;
    let manifest: WidgetManifest | null = null;

    if (widget.source === 'canvas') {
      if (!widget.instanceId) {
        setPipelineLoadError('Selected widget is missing an instance ID.');
        return;
      }

      widgetInstance = widgetsMap?.get(widget.instanceId) || null;
      if (!widgetInstance) {
        setPipelineLoadError('Selected widget is no longer on the canvas.');
        return;
      }

      const alreadyInPipeline = activePipeline.nodes.some(node => node.widgetInstanceId === widget.instanceId);
      if (alreadyInPipeline) {
        setPipelineLoadError('That widget is already part of the active pipeline.');
        return;
      }
    } else if (widget.source === 'registry' || widget.source === 'template') {
      if (!widget.definitionId) {
        setPipelineLoadError('Widget definition is missing for this item.');
        return;
      }

      manifest = registryManifestsRef.current.get(widget.definitionId) || null;
      if (!manifest) {
        setPipelineLoadError('Widget definition not found for this template.');
        return;
      }

      const insertionIndex = activePipeline.nodes.length;
      const position = getPipelineInsertionPosition(activePipeline, insertionIndex);
      const size = manifest.size || {};
      const newId = `pipeline-${widget.definitionId}-${Date.now().toString(36)}`;

      widgetInstance = {
        id: newId,
        canvasId: runtime.canvasId,
        widgetDefId: widget.definitionId,
        version: manifest.version,
        position,
        sizePreset: 'md' as const,
        width: size.width || 260,
        height: size.height || 180,
        rotation: 0,
        zIndex: (widgetsMap?.size || 0) + 1,
        state: {},
        name: manifest.name || widget.name,
        metadata: {
          source: 'local' as const,
          pipelineSource: 'pipeline-add',
          pipelineId: activePipeline.id,
          pipelineName: activePipeline.name,
        },
      };

      addWidget(widgetInstance as WidgetInstance);
      createdInstance = true;
    } else {
      setPipelineLoadError('Only canvas or library widgets can be added right now.');
      return;
    }

    const inputs = widget.inputs.map(input => ({
      name: input.name,
      direction: 'input' as const,
      type: input.type || 'any',
      description: input.description,
    }));
    const outputs = widget.outputs.map(output => ({
      name: output.name,
      direction: 'output' as const,
      type: output.type || 'any',
      description: output.description,
    }));

    if (!widgetInstance) {
      setPipelineLoadError('Unable to add widget instance to pipeline.');
      return;
    }

    const newNode: PipelineNode = {
      id: generateId('node'),
      widgetInstanceId: widgetInstance.id,
      type: 'widget',
      position: { x: widgetInstance.position.x, y: widgetInstance.position.y },
      label: widgetInstance.name || widget.name,
      inputs,
      outputs,
    };

    const updatedPipeline: Pipeline = {
      ...activePipeline,
      nodes: [...activePipeline.nodes, newNode],
      updatedAt: new Date().toISOString(),
    };

    setLoadedPipelines(prev => prev.map(p => (p.id === updatedPipeline.id ? updatedPipeline : p)));
    setAvailablePipelines(prev => prev.map(p => (p.id === updatedPipeline.id ? updatedPipeline : p)));
    savePipeline(updatedPipeline).catch(() => {
      setPipelineLoadError('Failed to save pipeline node.');
    });

    onLog(`Added widget to ${updatedPipeline.name}: ${widget.name}`);

    if (createdInstance) {
      const pipelineWidgets = pipelineWidgetIdsRef.current.get(activePipeline.id) ?? new Set<string>();
      pipelineWidgets.add(widgetInstance.id);
      pipelineWidgetIdsRef.current.set(activePipeline.id, pipelineWidgets);

      const runtimeInstance = ensurePipelineRuntime();
      runtimeInstance.registerWidget(widgetInstance.id, widgetInstance.widgetDefId);
      if (manifest && widgetInstance.widgetDefId) {
        runtimeInstance.registerManifest(widgetInstance.widgetDefId, manifest);
      }
    }

    setShowPipelineWidgetSelector(false);
  }, [activePipeline, addWidget, ensurePipelineRuntime, onLog, runtime.canvasId, widgetsMap]);

  // Sync pipeline runtime with active pipelines
  useEffect(() => {
    if (activePipelines.length === 0) {
      if (demoEnabled && demoStatus === 'loading') {
        return;
      }
      if (pipelineRuntimeRef.current) {
        pipelineRuntimeRef.current.destroy();
        pipelineRuntimeRef.current = null;
      }
      return;
    }

    const runtimeInstance = ensurePipelineRuntime();
    const runtimePipelines = activePipelines.map(pipeline => {
      if (pipeline.canvasId === runtime.canvasId || pipeline.canvasId === 'default') {
        return pipeline;
      }
      return { ...pipeline, canvasId: runtime.canvasId };
    });
    runtimeInstance.loadPipelines(runtimePipelines);
  }, [activePipelines, demoEnabled, demoStatus, ensurePipelineRuntime, pipelineRuntimeRef, runtime.canvasId]);

  // Update live widgets in runtime
  useEffect(() => {
    if (activePipelines.length === 0 || !widgetsMap) return;
    const runtimeInstance = ensurePipelineRuntime();
    runtimeInstance.updateLiveWidgets(
      Array.from(widgetsMap.values()).map(widget => ({
        id: widget.id,
        widgetDefId: widget.widgetDefId,
      }))
    );
  }, [activePipelines.length, ensurePipelineRuntime, widgetsMap]);

  // Clean up pipeline activity when pipelines change
  useEffect(() => {
    if (activePipelines.length === 0) {
      setPipelineActivity(new Map());
      return;
    }

    const activeConnectionIds = new Set(
      activePipelines.flatMap(pipeline => pipeline.connections.map(conn => conn.id))
    );
    setPipelineActivity(prev => {
      if (prev.size === 0) return prev;
      const next = new Map<string, number>();
      prev.forEach((timestamp, connectionId) => {
        if (activeConnectionIds.has(connectionId)) {
          next.set(connectionId, timestamp);
        }
      });
      return next;
    });
  }, [activePipelines]);

  return {
    showPipelineLibrary,
    setShowPipelineLibrary,
    availablePipelines,
    loadedPipelines,
    activePipelineId,
    activePipeline,
    activePipelines,
    loadedPipelineIds,
    pipelineLoadError,
    pipelineActivity,
    registryWidgets,
    registryManifestsRef,
    pipelineWidgetIdsRef,
    nodeToWidgetDefId,
    widgetIdToPipelineNodeId,
    handleAddPipelineToLab,
    handleRemovePipelineFromLab,
    handleSetActivePipeline,
    handleAddPresetToLab,
    handleAddWidgetToPipeline,
    refreshPipelineLibrary,
    updatePipelineActivity,
    showPipelineWidgetSelector,
    setShowPipelineWidgetSelector,
    setAvailablePipelines,
    setLoadedPipelines,
    setPipelineLoadError,
  };
}

export default usePipelineLibrary;
