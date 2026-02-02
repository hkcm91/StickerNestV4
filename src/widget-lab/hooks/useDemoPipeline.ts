/**
 * Widget Lab V2 - Demo Pipeline Hook
 *
 * Manages the demo pipeline state including:
 * - Loading and cleanup of demo widgets
 * - Pipeline runtime integration
 * - Triggering demo events
 * - Demo enable/disable toggle
 */

import { useState, useCallback, useEffect, useRef } from 'react';
import type { RuntimeContext } from '../../runtime/RuntimeContext';
import type { Pipeline, PipelineNode, PipelineConnection, WidgetInstance } from '../../types/domain';
import type { WidgetManifest } from '../../types/manifest';
import { PipelineRuntime } from '../../runtime/PipelineRuntime';
import { listAllPipelines, savePipeline } from '../../services/pipelinesClient';
import {
  DEMO_PIPELINE_NAME,
  type DemoStatus,
} from '../utils/widgetLabConstants';
import {
  isDefinitionId,
  fetchWidgetManifest,
  buildPipelinePorts,
  getPipelineNodePosition,
  resolveDefinitionId,
  createFallbackDemoPipeline,
} from '../utils/widgetLabUtils';

// =============================================================================
// TYPES
// =============================================================================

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

export interface UseDemoPipelineOptions {
  runtime: RuntimeContext;
  addWidget: (widget: WidgetInstance) => void;
  removeWidget: (id: string) => void;
  loadedPipelinesCount: number;
  pipelineRuntimeRef: React.MutableRefObject<PipelineRuntime | null>;
  onActivityUpdate: (connectionId: string, timestamp: number) => void;
}

export interface UseDemoPipelineReturn {
  /** Whether demo mode is enabled */
  demoEnabled: boolean;
  /** Current demo status */
  demoStatus: DemoStatus;
  /** Error message if demo failed to load */
  demoError: string | null;
  /** The demo pipeline object */
  demoPipeline: Pipeline | null;
  /** Trigger info for demo events */
  demoTrigger: { widgetInstanceId: string; portName: string } | null;
  /** Toggle demo mode on/off */
  handleToggleDemo: () => void;
  /** Trigger a demo event */
  triggerDemoEvent: () => void;
  /** Cleanup demo widgets */
  cleanupDemoWidgets: () => void;
  /** Ensure pipeline runtime exists */
  ensurePipelineRuntime: () => PipelineRuntime;
  /** Build pipeline from source with widgets */
  buildPipelineFromSource: (pipeline: Pipeline, options: PipelineBuildOptions) => Promise<PipelineBuildResult>;
  /** IDs of demo widgets */
  demoWidgetIds: Set<string>;
}

/**
 * Hook to manage demo pipeline state and operations
 */
export function useDemoPipeline({
  runtime,
  addWidget,
  removeWidget,
  loadedPipelinesCount,
  pipelineRuntimeRef,
  onActivityUpdate,
}: UseDemoPipelineOptions): UseDemoPipelineReturn {
  // Demo pipeline state
  const [demoEnabled, setDemoEnabled] = useState(true);
  const [demoStatus, setDemoStatus] = useState<DemoStatus>('idle');
  const [demoError, setDemoError] = useState<string | null>(null);
  const [demoPipeline, setDemoPipeline] = useState<Pipeline | null>(null);
  const [demoTrigger, setDemoTrigger] = useState<{ widgetInstanceId: string; portName: string } | null>(null);
  const demoWidgetIdsRef = useRef<Set<string>>(new Set());
  const demoCounterRef = useRef(0);

  // Cleanup demo widgets
  const cleanupDemoWidgets = useCallback(() => {
    demoWidgetIdsRef.current.forEach(id => removeWidget(id));
    demoWidgetIdsRef.current.clear();
  }, [removeWidget]);

  // Ensure pipeline runtime exists
  const ensurePipelineRuntime = useCallback(() => {
    if (!pipelineRuntimeRef.current) {
      pipelineRuntimeRef.current = new PipelineRuntime(runtime.canvasId, runtime.eventBus, true);
    }
    return pipelineRuntimeRef.current;
  }, [runtime, pipelineRuntimeRef]);

  // Build pipeline from source with widgets
  const buildPipelineFromSource = useCallback(async (
    pipeline: Pipeline,
    options: PipelineBuildOptions
  ): Promise<PipelineBuildResult> => {
    const manifestMap = new Map<string, WidgetManifest>();
    const positionOffset = options.positionOffset ?? { x: 0, y: 0 };

    // Fetch manifests for all nodes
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

    // Enrich nodes with port info from manifests
    const enrichedNodes = pipeline.nodes.map((node, index) => {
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

    // Create widget instances for each node
    const widgetInstances: WidgetInstance[] = enrichedNodes.map((node, index) => {
      const rawId = node.widgetInstanceId || '';
      const treatAsDefinition = !rawId || isDefinitionId(rawId);
      const definitionId = resolveDefinitionId(node);
      const instanceId = treatAsDefinition ? `${options.instancePrefix}-${node.id}` : rawId;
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
        sizePreset: 'md' as const,
        width: size.width || 260,
        height: size.height || 180,
        rotation: 0,
        zIndex: index + 1,
        state: {},
        name: manifest?.name || node.label || definitionId,
        metadata: {
          source: 'local' as const,
          pipelineSource: options.source,
          pipelineId: pipeline.id,
          pipelineName: pipeline.name,
          demoPipelineId: options.source === 'demo' ? pipeline.id : undefined,
        },
      };
    });

    // Find trigger for demo events
    let trigger: { widgetInstanceId: string; portName: string } | null = null;
    if (options.includeTrigger) {
      const connection = enrichedPipeline.connections[0];
      if (connection) {
        const sourceNode = enrichedNodes.find(n => n.id === connection.from.nodeId);
        if (sourceNode) {
          const sourceWidget = widgetInstances.find(w =>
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
  }, [runtime.canvasId]);

  // Load demo pipeline
  const loadDemoPipeline = useCallback(async () => {
    setDemoStatus('loading');
    setDemoError(null);

    try {
      const pipelines = await listAllPipelines();
      let pipeline = pipelines.find(p => p.nodes.length > 0 && p.connections.length > 0) || null;

      if (!pipeline) {
        pipeline = createFallbackDemoPipeline();
        await savePipeline(pipeline);
      }

      const { enrichedPipeline, widgetInstances, manifestMap, trigger } = await buildPipelineFromSource(pipeline, {
        source: 'demo',
        instancePrefix: 'demo',
        includeTrigger: true,
      });

      cleanupDemoWidgets();
      widgetInstances.forEach(addWidget);
      demoWidgetIdsRef.current = new Set(widgetInstances.map(w => w.id));

      setDemoPipeline(enrichedPipeline);
      setDemoTrigger(trigger);
      setDemoStatus('ready');

      const runtimeInstance = ensurePipelineRuntime();
      widgetInstances.forEach(widget => runtimeInstance.registerWidget(widget.id, widget.widgetDefId));
      manifestMap.forEach((manifest, defId) => runtimeInstance.registerManifest(defId, manifest));
    } catch (error) {
      setDemoStatus('error');
      setDemoError(error instanceof Error ? error.message : 'Failed to load demo pipeline');
    }
  }, [addWidget, buildPipelineFromSource, cleanupDemoWidgets, ensurePipelineRuntime]);

  // Toggle demo on/off
  const handleToggleDemo = useCallback(() => {
    setDemoEnabled(prev => !prev);
  }, []);

  // Trigger demo event
  const triggerDemoEvent = useCallback(() => {
    if (!demoTrigger) return;

    demoCounterRef.current += 1;
    const tick = demoCounterRef.current;
    const port = demoTrigger.portName.toLowerCase();

    let value: any = { value: tick, timestamp: Date.now() };
    if (port.includes('click')) {
      value = { count: tick, timestamp: Date.now() };
    } else if (port.includes('tick') || port.includes('value') || port.includes('progress')) {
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

  // Load/unload demo pipeline based on enabled state
  useEffect(() => {
    if (!demoEnabled) {
      cleanupDemoWidgets();
      setDemoPipeline(null);
      setDemoTrigger(null);
      setDemoStatus('idle');
      setDemoError(null);
      if (loadedPipelinesCount === 0) {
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
  }, [demoEnabled, loadedPipelinesCount, cleanupDemoWidgets, loadDemoPipeline, pipelineRuntimeRef]);

  // Subscribe to pipeline activity events
  useEffect(() => {
    if (!demoEnabled && loadedPipelinesCount === 0) return;
    const unsub = runtime.eventBus.on('pipeline:activity', (event: any) => {
      const connectionId = event?.payload?.connectionId;
      if (!connectionId) return;
      onActivityUpdate(connectionId, Date.now());
    });
    return () => unsub();
  }, [demoEnabled, loadedPipelinesCount, runtime.eventBus, onActivityUpdate]);

  // Cleanup pipeline runtime on unmount
  useEffect(() => {
    return () => {
      if (pipelineRuntimeRef.current) {
        pipelineRuntimeRef.current.destroy();
        pipelineRuntimeRef.current = null;
      }
    };
  }, [pipelineRuntimeRef]);

  return {
    demoEnabled,
    demoStatus,
    demoError,
    demoPipeline,
    demoTrigger,
    handleToggleDemo,
    triggerDemoEvent,
    cleanupDemoWidgets,
    ensurePipelineRuntime,
    buildPipelineFromSource,
    demoWidgetIds: demoWidgetIdsRef.current,
  };
}

export default useDemoPipeline;
