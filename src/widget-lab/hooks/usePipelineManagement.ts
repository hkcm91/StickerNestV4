/**
 * usePipelineManagement
 *
 * Manages pipeline library state, loading/unloading pipelines,
 * connection CRUD operations, and pipeline runtime lifecycle.
 */

import { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import type { Pipeline, PipelineNode, PipelineConnection, WidgetInstance } from '../../types/domain';
import type { WidgetManifest } from '../../types/manifest';
import type { LogEntry, SelectableWidget } from '../../types/widgetLabExtended';
import { generateTimelineEventId } from '../../types/widgetLabExtended';
import { listAllPipelines, savePipeline, createConnection } from '../../services/pipelinesClient';
import { PipelineRuntime } from '../../runtime/PipelineRuntime';
import { detectCompatiblePorts, extractPorts } from '../../runtime/PortCompatibility';
import { useToast } from '../../shared-ui';
import {
  generateId,
  isDefinitionId,
  resolveDefinitionId,
  fetchWidgetManifest,
  buildPipelinePorts,
  buildSelectablePorts,
  getPipelineNodePosition,
  getPipelineOffset,
  getPipelineInsertionPosition,
  createFallbackDemoPipeline,
} from '../utils/widgetLabUtils';
import { REGISTRY_WIDGET_IDS, type DemoStatus } from '../utils/widgetLabConstants';
import { PIPELINE_PRESETS, type PipelinePreset } from '../../presets/PipelinePresets';

export interface PipelineBuildOptions {
  source: 'demo' | 'library';
  instancePrefix: string;
  positionOffset?: { x: number; y: number };
  includeTrigger?: boolean;
}

export interface PipelineBuildResult {
  enrichedPipeline: Pipeline;
  widgetInstances: WidgetInstance[];
  manifestMap: Map<string, WidgetManifest>;
  trigger: { widgetInstanceId: string; portName: string } | null;
}

export interface UsePipelineManagementOptions {
  runtime: {
    canvasId: string;
    eventBus: any;
  };
  widgetsMap: Map<string, WidgetInstance> | null;
  addWidget: (widget: WidgetInstance) => void;
  removeWidget: (id: string) => void;
  addLog: (entry: LogEntry) => void;
}

export interface UsePipelineManagementReturn {
  // Demo pipeline
  demoEnabled: boolean;
  setDemoEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  demoStatus: DemoStatus;
  demoError: string | null;
  demoPipeline: Pipeline | null;
  demoTrigger: { widgetInstanceId: string; portName: string } | null;
  handleToggleDemo: () => void;
  triggerDemoEvent: () => void;
  loadDemoPipeline: () => Promise<void>;

  // Pipeline library
  availablePipelines: Pipeline[];
  loadedPipelines: Pipeline[];
  activePipelineId: string | null;
  activePipeline: Pipeline | null;
  activePipelines: Pipeline[];
  loadedPipelineIds: Set<string>;
  pipelineLoadError: string | null;
  setPipelineLoadError: React.Dispatch<React.SetStateAction<string | null>>;

  // Pipeline activity
  pipelineActivity: Map<string, number>;

  // Registry widgets
  registryWidgets: SelectableWidget[];
  registryManifestsRef: React.MutableRefObject<Map<string, WidgetManifest>>;

  // Connection state
  selectedConnectionId: string | null;
  setSelectedConnectionId: React.Dispatch<React.SetStateAction<string | null>>;
  selectedConnection: PipelineConnection | null;
  connectionContextMenu: { connectionId: string; position: { x: number; y: number } } | null;
  setConnectionContextMenu: React.Dispatch<
    React.SetStateAction<{ connectionId: string; position: { x: number; y: number } } | null>
  >;

  // Pipeline actions
  handleAddPipelineToLab: (pipeline: Pipeline) => Promise<void>;
  handleRemovePipelineFromLab: (pipelineId: string) => void;
  handleSetActivePipeline: (pipelineId: string) => void;
  handleAddPresetToLab: (preset: PipelinePreset) => Promise<void>;
  handleAddWidgetToPipeline: (widget: SelectableWidget) => void;
  refreshPipelineLibrary: () => Promise<void>;

  // Connection actions
  handleCreatePipelineConnection: (
    from: { nodeId: string; portId: string },
    to: { nodeId: string; portId: string }
  ) => void;
  handleDeletePipelineConnection: (connectionId: string) => void;
  handleToggleConnectionEnabled: (connectionId: string, enabled?: boolean) => void;
  handleUndoDeleteConnection: () => void;
  handleConnectionContextMenu: (
    connectionId: string,
    position: { x: number; y: number }
  ) => void;
  closeConnectionContextMenu: () => void;
  handlePipelineNodePositionChange: (
    widgetId: string,
    position: { x: number; y: number }
  ) => void;

  // Utilities
  findPipelineNodeForWidget: (pipeline: Pipeline, widgetId: string) => PipelineNode | null;
  ensurePipelineRuntime: () => PipelineRuntime;
  buildPipelineFromSource: (
    pipeline: Pipeline,
    options: PipelineBuildOptions
  ) => Promise<PipelineBuildResult>;
}

export function usePipelineManagement(
  options: UsePipelineManagementOptions
): UsePipelineManagementReturn {
  const { runtime, widgetsMap, addWidget, removeWidget, addLog } = options;
  const toast = useToast();

  // Demo pipeline state
  const [demoEnabled, setDemoEnabled] = useState(true);
  const [demoStatus, setDemoStatus] = useState<DemoStatus>('idle');
  const [demoError, setDemoError] = useState<string | null>(null);
  const [demoPipeline, setDemoPipeline] = useState<Pipeline | null>(null);
  const [demoTrigger, setDemoTrigger] = useState<{
    widgetInstanceId: string;
    portName: string;
  } | null>(null);
  const [pipelineActivity, setPipelineActivity] = useState<Map<string, number>>(new Map());
  const pipelineRuntimeRef = useRef<PipelineRuntime | null>(null);
  const demoWidgetIdsRef = useRef<Set<string>>(new Set());
  const demoCounterRef = useRef(0);

  // Pipeline library state
  const [showPipelineLibrary, setShowPipelineLibrary] = useState(false);
  const [availablePipelines, setAvailablePipelines] = useState<Pipeline[]>([]);
  const [loadedPipelines, setLoadedPipelines] = useState<Pipeline[]>([]);
  const [activePipelineId, setActivePipelineId] = useState<string | null>(null);
  const [pipelineLoadError, setPipelineLoadError] = useState<string | null>(null);
  const pipelineWidgetIdsRef = useRef<Map<string, Set<string>>>(new Map());
  const [registryWidgets, setRegistryWidgets] = useState<SelectableWidget[]>([]);
  const registryManifestsRef = useRef<Map<string, WidgetManifest>>(new Map());

  // Connection selection state
  const [selectedConnectionId, setSelectedConnectionId] = useState<string | null>(null);
  const [connectionContextMenu, setConnectionContextMenu] = useState<{
    connectionId: string;
    position: { x: number; y: number };
  } | null>(null);

  // Store last deleted connection for undo support
  const lastDeletedConnectionRef = useRef<{
    connection: PipelineConnection;
    pipelineId: string;
  } | null>(null);

  // Computed pipelines
  const activePipelines = useMemo(() => {
    const pipelines: Pipeline[] = [...loadedPipelines];
    if (demoEnabled && demoStatus === 'ready' && demoPipeline) {
      pipelines.unshift(demoPipeline);
    }
    return pipelines;
  }, [demoEnabled, demoStatus, demoPipeline, loadedPipelines]);

  const loadedPipelineIds = useMemo(() => {
    const ids = new Set(loadedPipelines.map((p) => p.id));
    if (demoEnabled && demoPipeline) {
      ids.add(demoPipeline.id);
    }
    return ids;
  }, [demoEnabled, demoPipeline, loadedPipelines]);

  const activePipeline = useMemo(() => {
    if (!activePipelineId) return null;
    return loadedPipelines.find((p) => p.id === activePipelineId) || null;
  }, [activePipelineId, loadedPipelines]);

  const selectedConnection = useMemo(() => {
    if (!selectedConnectionId || !activePipeline) return null;
    return activePipeline.connections.find((c) => c.id === selectedConnectionId) || null;
  }, [selectedConnectionId, activePipeline]);

  // Cleanup demo widgets
  const cleanupDemoWidgets = useCallback(() => {
    demoWidgetIdsRef.current.forEach((id) => removeWidget(id));
    demoWidgetIdsRef.current.clear();
  }, [removeWidget]);

  // Ensure pipeline runtime exists
  const ensurePipelineRuntime = useCallback(() => {
    if (!pipelineRuntimeRef.current) {
      pipelineRuntimeRef.current = new PipelineRuntime(
        runtime.canvasId,
        runtime.eventBus,
        true
      );
    }
    return pipelineRuntimeRef.current;
  }, [runtime]);

  // Build pipeline from source
  const buildPipelineFromSource = useCallback(
    async (pipeline: Pipeline, buildOptions: PipelineBuildOptions): Promise<PipelineBuildResult> => {
      const manifestMap = new Map<string, WidgetManifest>();
      const positionOffset = buildOptions.positionOffset ?? { x: 0, y: 0 };

      for (const node of pipeline.nodes) {
        if (!node.widgetInstanceId && !node.label) continue;
        let defId = node.widgetInstanceId || '';
        if (defId && !isDefinitionId(defId) && node.label && isDefinitionId(node.label)) {
          defId = node.label;
        }
        if (!defId || manifestMap.has(defId)) continue;
        const manifest = await fetchWidgetManifest(defId);
        if (manifest) {
          manifestMap.set(defId, manifest);
        }
      }

      const enrichedNodes = pipeline.nodes.map((node) => {
        const definitionId = resolveDefinitionId(node);
        const manifest = manifestMap.get(definitionId) || null;
        const inputs = buildPipelinePorts(manifest, 'input');
        const outputs = buildPipelinePorts(manifest, 'output');
        return {
          ...node,
          label: node.label || manifest?.name || definitionId,
          inputs: inputs.length > 0 ? inputs : node.inputs,
          outputs: outputs.length > 0 ? outputs : node.outputs,
        };
      });

      const enrichedPipeline: Pipeline = {
        ...pipeline,
        nodes: enrichedNodes,
      };

      const widgetInstances: WidgetInstance[] = enrichedNodes.map((node, index) => {
        const rawId = node.widgetInstanceId || '';
        const treatAsDefinition = !rawId || isDefinitionId(rawId);
        const definitionId = resolveDefinitionId(node);
        const instanceId = treatAsDefinition
          ? `${buildOptions.instancePrefix}-${node.id}`
          : rawId;
        const manifest = manifestMap.get(definitionId) || null;
        const size = manifest?.size || {};
        const basePosition = getPipelineNodePosition(node, index);
        const position = {
          x: basePosition.x + positionOffset.x,
          y: basePosition.y + positionOffset.y,
        };

        return {
          id: instanceId,
          canvasId: runtime.canvasId,
          widgetDefId: definitionId,
          version: manifest?.version,
          position,
          sizePreset: 'md',
          width: size.width || 260,
          height: size.height || 180,
          rotation: 0,
          zIndex: index + 1,
          state: {},
          name: manifest?.name || node.label || definitionId,
          metadata: {
            source: buildOptions.source,
            pipelineId: pipeline.id,
            pipelineName: pipeline.name,
            demoPipelineId: buildOptions.source === 'demo' ? pipeline.id : undefined,
          },
        };
      });

      let trigger: { widgetInstanceId: string; portName: string } | null = null;
      if (buildOptions.includeTrigger) {
        const connection = enrichedPipeline.connections[0];
        if (connection) {
          const sourceNode = enrichedNodes.find((n) => n.id === connection.from.nodeId);
          if (sourceNode) {
            const sourceWidget =
              widgetInstances.find(
                (w) =>
                  sourceNode.widgetInstanceId === w.id ||
                  sourceNode.widgetInstanceId === w.widgetDefId ||
                  sourceNode.label === w.widgetDefId
              ) || widgetInstances[0];
            if (sourceWidget) {
              trigger = {
                widgetInstanceId: sourceWidget.id,
                portName: connection.from.portName,
              };
            }
          }
        }
      }

      return { enrichedPipeline, widgetInstances, manifestMap, trigger };
    },
    [runtime.canvasId]
  );

  // Load demo pipeline
  const loadDemoPipeline = useCallback(async () => {
    setDemoStatus('loading');
    setDemoError(null);

    try {
      const pipelines = await listAllPipelines();
      let pipeline =
        pipelines.find((p) => p.nodes.length > 0 && p.connections.length > 0) || null;

      if (!pipeline) {
        pipeline = createFallbackDemoPipeline();
        await savePipeline(pipeline);
      }

      const { enrichedPipeline, widgetInstances, manifestMap, trigger } =
        await buildPipelineFromSource(pipeline, {
          source: 'demo',
          instancePrefix: 'demo',
          includeTrigger: true,
        });

      cleanupDemoWidgets();
      widgetInstances.forEach(addWidget);
      demoWidgetIdsRef.current = new Set(widgetInstances.map((w) => w.id));

      setDemoPipeline(enrichedPipeline);
      setDemoTrigger(trigger);
      setDemoStatus('ready');

      const runtimeInstance = ensurePipelineRuntime();
      widgetInstances.forEach((widget) =>
        runtimeInstance.registerWidget(widget.id, widget.widgetDefId)
      );
      manifestMap.forEach((manifest, defId) =>
        runtimeInstance.registerManifest(defId, manifest)
      );
    } catch (error) {
      setDemoStatus('error');
      setDemoError(error instanceof Error ? error.message : 'Failed to load demo pipeline');
    }
  }, [addWidget, buildPipelineFromSource, cleanupDemoWidgets, ensurePipelineRuntime]);

  const handleToggleDemo = useCallback(() => {
    setDemoEnabled((prev) => !prev);
  }, []);

  const triggerDemoEvent = useCallback(() => {
    if (!demoTrigger) return;

    demoCounterRef.current += 1;
    const tick = demoCounterRef.current;
    const port = demoTrigger.portName.toLowerCase();

    let value: any = { value: tick, timestamp: Date.now() };
    if (port.includes('click')) {
      value = { count: tick, timestamp: Date.now() };
    } else if (
      port.includes('tick') ||
      port.includes('value') ||
      port.includes('progress')
    ) {
      value = tick % 100;
    }

    runtime.eventBus.emit({
      type: 'widget:output',
      scope: 'widget',
      payload: {
        widgetInstanceId: demoTrigger.widgetInstanceId,
        portName: demoTrigger.portName,
        value,
      },
    });
  }, [demoTrigger, runtime.eventBus]);

  // Find pipeline node for widget
  const findPipelineNodeForWidget = useCallback(
    (pipeline: Pipeline, widgetId: string) => {
      const widget = widgetsMap?.get(widgetId);
      if (!widget) return null;
      return (
        pipeline.nodes.find(
          (node) =>
            node.widgetInstanceId === widget.id ||
            node.widgetInstanceId === widget.widgetDefId ||
            node.label === widget.widgetDefId
        ) || null
      );
    },
    [widgetsMap]
  );

  // Parse port reference
  const parsePortRef = useCallback((portId: string) => {
    if (portId.includes('-input-')) {
      return { direction: 'input' as const, name: portId.split('-input-')[1] || '' };
    }
    if (portId.includes('-output-')) {
      return { direction: 'output' as const, name: portId.split('-output-')[1] || '' };
    }
    if (portId === 'in') {
      return { direction: 'input' as const, name: '' };
    }
    if (portId === 'out') {
      return { direction: 'output' as const, name: '' };
    }
    return { direction: 'output' as const, name: portId };
  }, []);

  // Resolve port name
  const resolvePortName = useCallback(
    (node: PipelineNode, direction: 'input' | 'output', preferredName?: string) => {
      if (preferredName) return preferredName;
      const ports = direction === 'input' ? node.inputs : node.outputs;
      if (ports && ports.length > 0) {
        return ports[0].name;
      }
      return direction === 'input' ? 'input' : 'output';
    },
    []
  );

  // Refresh pipeline library
  const refreshPipelineLibrary = useCallback(async () => {
    setPipelineLoadError(null);
    try {
      const pipelines = await listAllPipelines();
      setAvailablePipelines(pipelines);
    } catch (error) {
      setPipelineLoadError(
        error instanceof Error ? error.message : 'Failed to load pipelines'
      );
    }
  }, []);

  // Add pipeline to lab
  const handleAddPipelineToLab = useCallback(
    async (pipeline: Pipeline) => {
      if (loadedPipelines.some((p) => p.id === pipeline.id)) {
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
        const { enrichedPipeline, widgetInstances, manifestMap } =
          await buildPipelineFromSource(pipeline, {
            source: 'library',
            instancePrefix: `lab-${pipeline.id}`,
            positionOffset: offset,
          });

        const newWidgetIds = new Set<string>();
        widgetInstances.forEach((widget) => {
          if (!widgetsMap?.has(widget.id)) {
            addWidget(widget);
            newWidgetIds.add(widget.id);
          }
        });
        pipelineWidgetIdsRef.current.set(enrichedPipeline.id, newWidgetIds);

        setLoadedPipelines((prev) => [...prev, enrichedPipeline]);
        setActivePipelineId(enrichedPipeline.id);

        const runtimeInstance = ensurePipelineRuntime();
        widgetInstances.forEach((widget) =>
          runtimeInstance.registerWidget(widget.id, widget.widgetDefId)
        );
        manifestMap.forEach((manifest, defId) =>
          runtimeInstance.registerManifest(defId, manifest)
        );

        addLog({
          id: generateTimelineEventId(),
          timestamp: Date.now(),
          severity: 'info',
          category: 'system',
          message: `Loaded pipeline: ${pipeline.name}`,
        });
      } catch (error) {
        setPipelineLoadError(
          error instanceof Error ? error.message : 'Failed to load pipeline'
        );
      }
    },
    [
      addWidget,
      buildPipelineFromSource,
      demoEnabled,
      demoPipeline,
      ensurePipelineRuntime,
      loadedPipelines,
      widgetsMap,
      addLog,
    ]
  );

  // Remove pipeline from lab
  const handleRemovePipelineFromLab = useCallback(
    (pipelineId: string) => {
      const widgetIds = pipelineWidgetIdsRef.current.get(pipelineId);
      if (widgetIds) {
        widgetIds.forEach((id) => removeWidget(id));
      }
      pipelineWidgetIdsRef.current.delete(pipelineId);

      setLoadedPipelines((prev) => prev.filter((p) => p.id !== pipelineId));
      if (activePipelineId === pipelineId) {
        const remaining = loadedPipelines.filter((p) => p.id !== pipelineId);
        setActivePipelineId(remaining[0]?.id ?? null);
      }

      addLog({
        id: generateTimelineEventId(),
        timestamp: Date.now(),
        severity: 'info',
        category: 'system',
        message: `Removed pipeline: ${pipelineId}`,
      });
    },
    [activePipelineId, loadedPipelines, removeWidget, addLog]
  );

  const handleSetActivePipeline = useCallback((pipelineId: string) => {
    setActivePipelineId(pipelineId);
  }, []);

  // Create pipeline from preset
  const createPipelineFromPreset = useCallback(
    async (preset: PipelinePreset): Promise<Pipeline> => {
      const now = new Date().toISOString();

      const nodes: PipelineNode[] = preset.widgetIds.map((widgetDefId, index) => ({
        id: generateId('node'),
        widgetInstanceId: widgetDefId,
        type: 'widget',
        position: { x: 120 + index * 280, y: 140 + (index % 2) * 200 },
        label: widgetDefId.split('.').pop() || widgetDefId,
      }));

      const manifestMap = new Map<string, WidgetManifest>();
      for (const widgetDefId of preset.widgetIds) {
        const manifest = await fetchWidgetManifest(widgetDefId);
        if (manifest) {
          manifestMap.set(widgetDefId, manifest);
        }
      }

      const connections: PipelineConnection[] = [];
      for (let i = 0; i < nodes.length - 1; i++) {
        const sourceNode = nodes[i];
        const targetNode = nodes[i + 1];
        const sourceManifest = manifestMap.get(sourceNode.widgetInstanceId || '');
        const targetManifest = manifestMap.get(targetNode.widgetInstanceId || '');

        if (sourceManifest && targetManifest) {
          const compatibilities = detectCompatiblePorts(sourceManifest, targetManifest);
          const bestConnection = compatibilities.find(
            (c) => c.score >= 0.3 && c.level !== 'incompatible'
          );

          if (bestConnection) {
            connections.push({
              id: generateId('conn'),
              from: { nodeId: sourceNode.id, portName: bestConnection.output.name },
              to: { nodeId: targetNode.id, portName: bestConnection.input.name },
              enabled: true,
            });

            const sourcePorts = extractPorts(sourceManifest);
            const targetPorts = extractPorts(targetManifest);
            sourceNode.outputs = sourcePorts.outputs.map((p) => ({
              name: p.name,
              direction: 'output' as const,
              type: p.type,
              description: p.description,
            }));
            sourceNode.inputs = sourcePorts.inputs.map((p) => ({
              name: p.name,
              direction: 'input' as const,
              type: p.type,
              description: p.description,
            }));
            targetNode.outputs = targetPorts.outputs.map((p) => ({
              name: p.name,
              direction: 'output' as const,
              type: p.type,
              description: p.description,
            }));
            targetNode.inputs = targetPorts.inputs.map((p) => ({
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
    },
    [runtime.canvasId]
  );

  const handleAddPresetToLab = useCallback(
    async (preset: PipelinePreset) => {
      try {
        const pipeline = await createPipelineFromPreset(preset);
        const result = await savePipeline(pipeline);
        if (!result.success) {
          setPipelineLoadError('Failed to save pipeline preset.');
          return;
        }

        setAvailablePipelines((prev) => [pipeline, ...prev]);
        await handleAddPipelineToLab(pipeline);
      } catch (error) {
        setPipelineLoadError(
          error instanceof Error ? error.message : 'Failed to add pipeline preset'
        );
      }
    },
    [createPipelineFromPreset, handleAddPipelineToLab]
  );

  // Add widget to pipeline
  const handleAddWidgetToPipeline = useCallback(
    (widget: SelectableWidget) => {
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

        const alreadyInPipeline = activePipeline.nodes.some(
          (node) => node.widgetInstanceId === widget.instanceId
        );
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
          sizePreset: 'md',
          width: size.width || 260,
          height: size.height || 180,
          rotation: 0,
          zIndex: (widgetsMap?.size || 0) + 1,
          state: {},
          name: manifest.name || widget.name,
          metadata: {
            source: 'pipeline-add',
            pipelineId: activePipeline.id,
            pipelineName: activePipeline.name,
          },
        };

        addWidget(widgetInstance);
        createdInstance = true;
      } else {
        setPipelineLoadError('Only canvas or library widgets can be added right now.');
        return;
      }

      const inputs = widget.inputs.map((input) => ({
        name: input.name,
        direction: 'input' as const,
        type: input.type || 'any',
        description: input.description,
      }));
      const outputs = widget.outputs.map((output) => ({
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

      setLoadedPipelines((prev) =>
        prev.map((p) => (p.id === updatedPipeline.id ? updatedPipeline : p))
      );
      setAvailablePipelines((prev) =>
        prev.map((p) => (p.id === updatedPipeline.id ? updatedPipeline : p))
      );
      savePipeline(updatedPipeline).catch(() => {
        setPipelineLoadError('Failed to save pipeline node.');
      });

      addLog({
        id: generateTimelineEventId(),
        timestamp: Date.now(),
        severity: 'info',
        category: 'system',
        message: `Added widget to ${updatedPipeline.name}: ${widget.name}`,
      });

      if (createdInstance) {
        const pipelineWidgets =
          pipelineWidgetIdsRef.current.get(activePipeline.id) ?? new Set<string>();
        pipelineWidgets.add(widgetInstance.id);
        pipelineWidgetIdsRef.current.set(activePipeline.id, pipelineWidgets);

        const runtimeInstance = ensurePipelineRuntime();
        runtimeInstance.registerWidget(widgetInstance.id, widgetInstance.widgetDefId);
        if (manifest && widgetInstance.widgetDefId) {
          runtimeInstance.registerManifest(widgetInstance.widgetDefId, manifest);
        }
      }
    },
    [activePipeline, addWidget, ensurePipelineRuntime, runtime.canvasId, widgetsMap, addLog]
  );

  // Handle undo delete connection
  const handleUndoDeleteConnection = useCallback(() => {
    const lastDeleted = lastDeletedConnectionRef.current;
    if (!lastDeleted) return;

    const pipeline = loadedPipelines.find((p) => p.id === lastDeleted.pipelineId);
    if (!pipeline) return;

    const updatedPipeline: Pipeline = {
      ...pipeline,
      connections: [...pipeline.connections, lastDeleted.connection],
      updatedAt: new Date().toISOString(),
    };

    setLoadedPipelines((prev) =>
      prev.map((p) => (p.id === updatedPipeline.id ? updatedPipeline : p))
    );
    setAvailablePipelines((prev) =>
      prev.map((p) => (p.id === updatedPipeline.id ? updatedPipeline : p))
    );
    savePipeline(updatedPipeline).catch(() => {
      setPipelineLoadError('Failed to save pipeline after restoring connection.');
    });

    lastDeletedConnectionRef.current = null;
    toast.success('Connection restored');
  }, [loadedPipelines, toast]);

  // Create pipeline connection
  const handleCreatePipelineConnection = useCallback(
    (from: { nodeId: string; portId: string }, to: { nodeId: string; portId: string }) => {
      if (!activePipeline) {
        setPipelineLoadError('Select an active pipeline before creating connections.');
        return;
      }

      const fromPort = parsePortRef(from.portId);
      const toPort = parsePortRef(to.portId);

      let source = { widgetId: from.nodeId, port: fromPort };
      let target = { widgetId: to.nodeId, port: toPort };

      if (source.port.direction === 'input' && target.port.direction === 'output') {
        [source, target] = [target, source];
      }

      if (source.port.direction === target.port.direction) {
        setPipelineLoadError('Connect an output port to an input port.');
        return;
      }

      const fromNode = findPipelineNodeForWidget(activePipeline, source.widgetId);
      const toNode = findPipelineNodeForWidget(activePipeline, target.widgetId);

      if (!fromNode || !toNode) {
        setPipelineLoadError('Selected widgets are not part of the active pipeline.');
        return;
      }

      const fromPortName = resolvePortName(fromNode, 'output', source.port.name);
      const toPortName = resolvePortName(toNode, 'input', target.port.name);

      const exists = activePipeline.connections.some(
        (conn) =>
          conn.from.nodeId === fromNode.id &&
          conn.from.portName === fromPortName &&
          conn.to.nodeId === toNode.id &&
          conn.to.portName === toPortName
      );
      if (exists) return;

      const newConnection = createConnection(fromNode.id, fromPortName, toNode.id, toPortName);
      const updatedPipeline: Pipeline = {
        ...activePipeline,
        connections: [...activePipeline.connections, newConnection],
        updatedAt: new Date().toISOString(),
      };

      setLoadedPipelines((prev) =>
        prev.map((p) => (p.id === updatedPipeline.id ? updatedPipeline : p))
      );
      setAvailablePipelines((prev) =>
        prev.map((p) => (p.id === updatedPipeline.id ? updatedPipeline : p))
      );
      savePipeline(updatedPipeline).catch(() => {
        setPipelineLoadError('Failed to save pipeline connection.');
      });

      toast.success(`Connection created: ${fromPortName} → ${toPortName}`, {
        duration: 3000,
      });

      addLog({
        id: generateTimelineEventId(),
        timestamp: Date.now(),
        severity: 'info',
        category: 'system',
        message: `Added connection in ${updatedPipeline.name}: ${fromPortName} → ${toPortName}`,
      });
    },
    [activePipeline, findPipelineNodeForWidget, parsePortRef, resolvePortName, toast, addLog]
  );

  // Delete pipeline connection
  const handleDeletePipelineConnection = useCallback(
    (connectionId: string) => {
      if (!activePipeline) return;

      const connection = activePipeline.connections.find((c) => c.id === connectionId);
      if (!connection) return;

      lastDeletedConnectionRef.current = {
        connection,
        pipelineId: activePipeline.id,
      };

      const updatedPipeline: Pipeline = {
        ...activePipeline,
        connections: activePipeline.connections.filter((c) => c.id !== connectionId),
        updatedAt: new Date().toISOString(),
      };

      setLoadedPipelines((prev) =>
        prev.map((p) => (p.id === updatedPipeline.id ? updatedPipeline : p))
      );
      setAvailablePipelines((prev) =>
        prev.map((p) => (p.id === updatedPipeline.id ? updatedPipeline : p))
      );
      savePipeline(updatedPipeline).catch(() => {
        setPipelineLoadError('Failed to save pipeline after deleting connection.');
      });

      setSelectedConnectionId(null);

      toast.info(
        `Connection deleted: ${connection.from.portName} → ${connection.to.portName}`,
        {
          action: {
            label: 'Undo',
            onClick: handleUndoDeleteConnection,
          },
          duration: 6000,
        }
      );

      addLog({
        id: generateTimelineEventId(),
        timestamp: Date.now(),
        severity: 'info',
        category: 'system',
        message: `Deleted connection in ${updatedPipeline.name}: ${connection.from.portName} → ${connection.to.portName}`,
      });
    },
    [activePipeline, toast, handleUndoDeleteConnection, addLog]
  );

  // Toggle connection enabled
  const handleToggleConnectionEnabled = useCallback(
    (connectionId: string, enabled?: boolean) => {
      if (!activePipeline) return;

      const connection = activePipeline.connections.find((c) => c.id === connectionId);
      if (!connection) return;

      const newEnabled = enabled ?? !connection.enabled;

      const updatedPipeline: Pipeline = {
        ...activePipeline,
        connections: activePipeline.connections.map((c) =>
          c.id === connectionId ? { ...c, enabled: newEnabled } : c
        ),
        updatedAt: new Date().toISOString(),
      };

      setLoadedPipelines((prev) =>
        prev.map((p) => (p.id === updatedPipeline.id ? updatedPipeline : p))
      );
      setAvailablePipelines((prev) =>
        prev.map((p) => (p.id === updatedPipeline.id ? updatedPipeline : p))
      );
      savePipeline(updatedPipeline).catch(() => {
        setPipelineLoadError('Failed to save pipeline after toggling connection.');
      });

      addLog({
        id: generateTimelineEventId(),
        timestamp: Date.now(),
        severity: 'info',
        category: 'system',
        message: `${newEnabled ? 'Enabled' : 'Disabled'} connection: ${connection.from.portName} → ${connection.to.portName}`,
      });
    },
    [activePipeline, addLog]
  );

  // Connection context menu handlers
  const handleConnectionContextMenu = useCallback(
    (connectionId: string, position: { x: number; y: number }) => {
      setConnectionContextMenu({ connectionId, position });
    },
    []
  );

  const closeConnectionContextMenu = useCallback(() => {
    setConnectionContextMenu(null);
  }, []);

  // Handle pipeline node position change
  const handlePipelineNodePositionChange = useCallback(
    (widgetId: string, position: { x: number; y: number }) => {
      if (!activePipeline) return;
      const node = findPipelineNodeForWidget(activePipeline, widgetId);
      if (!node) return;

      const updatedPipeline: Pipeline = {
        ...activePipeline,
        nodes: activePipeline.nodes.map((n) =>
          n.id === node.id ? { ...n, position } : n
        ),
        updatedAt: new Date().toISOString(),
      };

      setLoadedPipelines((prev) =>
        prev.map((p) => (p.id === updatedPipeline.id ? updatedPipeline : p))
      );
      setAvailablePipelines((prev) =>
        prev.map((p) => (p.id === updatedPipeline.id ? updatedPipeline : p))
      );
      savePipeline(updatedPipeline).catch(() => {
        setPipelineLoadError('Failed to save pipeline layout.');
      });
    },
    [activePipeline, findPipelineNodeForWidget]
  );

  // Effects for demo pipeline lifecycle
  useEffect(() => {
    if (!demoEnabled) {
      cleanupDemoWidgets();
      setDemoPipeline(null);
      setDemoTrigger(null);
      setDemoStatus('idle');
      setDemoError(null);
      if (loadedPipelines.length === 0) {
        setPipelineActivity(new Map());
        if (pipelineRuntimeRef.current) {
          pipelineRuntimeRef.current.destroy();
          pipelineRuntimeRef.current = null;
        }
      }
      return;
    }

    let cancelled = false;
    loadDemoPipeline().catch(() => {
      if (!cancelled) {
        setDemoStatus('error');
      }
    });

    return () => {
      cancelled = true;
    };
  }, [demoEnabled, loadedPipelines.length, cleanupDemoWidgets, loadDemoPipeline]);

  // Pipeline activity tracking
  useEffect(() => {
    if (!demoEnabled && loadedPipelines.length === 0) return;
    const unsub = runtime.eventBus.on('pipeline:activity', (event: any) => {
      const connectionId = event?.payload?.connectionId;
      if (!connectionId) return;
      setPipelineActivity((prev) => {
        const next = new Map(prev);
        next.set(connectionId, Date.now());
        return next;
      });
    });
    return () => unsub();
  }, [demoEnabled, loadedPipelines.length, runtime.eventBus]);

  // Cleanup runtime on unmount
  useEffect(() => {
    return () => {
      if (pipelineRuntimeRef.current) {
        pipelineRuntimeRef.current.destroy();
        pipelineRuntimeRef.current = null;
      }
    };
  }, []);

  // Auto-select first pipeline when list changes
  useEffect(() => {
    if (loadedPipelines.length === 0) {
      if (activePipelineId) {
        setActivePipelineId(null);
      }
      return;
    }

    if (!activePipelineId || !loadedPipelines.some((p) => p.id === activePipelineId)) {
      setActivePipelineId(loadedPipelines[0].id);
    }
  }, [activePipelineId, loadedPipelines]);

  // Load registry widgets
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

  // Pipeline runtime lifecycle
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
    const runtimePipelines = activePipelines.map((pipeline) => {
      if (pipeline.canvasId === runtime.canvasId || pipeline.canvasId === 'default') {
        return pipeline;
      }
      return { ...pipeline, canvasId: runtime.canvasId };
    });
    runtimeInstance.loadPipelines(runtimePipelines);
  }, [activePipelines, demoEnabled, demoStatus, ensurePipelineRuntime, runtime.canvasId]);

  // Update live widgets in runtime
  useEffect(() => {
    if (activePipelines.length === 0 || !widgetsMap) return;
    const runtimeInstance = ensurePipelineRuntime();
    runtimeInstance.updateLiveWidgets(
      Array.from(widgetsMap.values()).map((widget) => ({
        id: widget.id,
        widgetDefId: widget.widgetDefId,
      }))
    );
  }, [activePipelines.length, ensurePipelineRuntime, widgetsMap]);

  // Cleanup stale pipeline activity
  useEffect(() => {
    if (activePipelines.length === 0) {
      setPipelineActivity(new Map());
      return;
    }

    const activeConnectionIds = new Set(
      activePipelines.flatMap((pipeline) => pipeline.connections.map((conn) => conn.id))
    );
    setPipelineActivity((prev) => {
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
    // Demo pipeline
    demoEnabled,
    setDemoEnabled,
    demoStatus,
    demoError,
    demoPipeline,
    demoTrigger,
    handleToggleDemo,
    triggerDemoEvent,
    loadDemoPipeline,

    // Pipeline library
    availablePipelines,
    loadedPipelines,
    activePipelineId,
    activePipeline,
    activePipelines,
    loadedPipelineIds,
    pipelineLoadError,
    setPipelineLoadError,

    // Pipeline activity
    pipelineActivity,

    // Registry widgets
    registryWidgets,
    registryManifestsRef,

    // Connection state
    selectedConnectionId,
    setSelectedConnectionId,
    selectedConnection,
    connectionContextMenu,
    setConnectionContextMenu,

    // Pipeline actions
    handleAddPipelineToLab,
    handleRemovePipelineFromLab,
    handleSetActivePipeline,
    handleAddPresetToLab,
    handleAddWidgetToPipeline,
    refreshPipelineLibrary,

    // Connection actions
    handleCreatePipelineConnection,
    handleDeletePipelineConnection,
    handleToggleConnectionEnabled,
    handleUndoDeleteConnection,
    handleConnectionContextMenu,
    closeConnectionContextMenu,
    handlePipelineNodePositionChange,

    // Utilities
    findPipelineNodeForWidget,
    ensurePipelineRuntime,
    buildPipelineFromSource,
  };
}
