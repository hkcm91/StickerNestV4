/**
 * StickerNest - Connection Suggestions Hook
 *
 * Provides connection suggestions for selected nodes in the Widget Lab.
 * Uses PortCompatibility infrastructure to detect compatible ports.
 */

import { useMemo, useCallback } from 'react';
import type { Pipeline, PipelineNode } from '../../types/domain';
import type { WidgetManifest } from '../../types/manifest';
import { detectCompatiblePorts, extractPorts, type PortDefinition } from '../../runtime/PortCompatibility';

export interface ConnectionSuggestion {
  id: string;
  direction: 'outgoing' | 'incoming';
  sourceNodeId: string;
  sourceNodeName: string;
  sourcePort: PortDefinition;
  targetNodeId: string;
  targetNodeName: string;
  targetPort: PortDefinition;
  compatibility: number;
  reason: string;
}

export interface UseConnectionSuggestionsOptions {
  /** Minimum compatibility score (0-1) to show a suggestion */
  minCompatibility?: number;
  /** Maximum number of suggestions to return */
  maxSuggestions?: number;
}

export interface UseConnectionSuggestionsResult {
  /** Connection suggestions for the selected nodes */
  suggestions: ConnectionSuggestion[];
  /** Check if there are any suggestions */
  hasSuggestions: boolean;
  /** Apply a suggestion to create a connection */
  applySuggestion: (suggestion: ConnectionSuggestion) => {
    from: { nodeId: string; portId: string };
    to: { nodeId: string; portId: string };
  };
}

export function useConnectionSuggestions(
  pipeline: Pipeline | null,
  selectedWidgetIds: Set<string>,
  manifests: Map<string, WidgetManifest>,
  nodeToWidgetDefId: Map<string, string>,
  widgetIdToPipelineNodeId?: Map<string, string>,
  options?: UseConnectionSuggestionsOptions
): UseConnectionSuggestionsResult {
  const { minCompatibility = 0.3, maxSuggestions = 20 } = options || {};

  // Create reverse mapping: pipeline node ID -> widget ID
  const pipelineNodeIdToWidgetId = useMemo(() => {
    const reverseMap = new Map<string, string>();
    if (widgetIdToPipelineNodeId) {
      for (const [widgetId, nodeId] of widgetIdToPipelineNodeId.entries()) {
        reverseMap.set(nodeId, widgetId);
      }
    }
    return reverseMap;
  }, [widgetIdToPipelineNodeId]);

  const suggestions = useMemo(() => {
    if (!pipeline || selectedWidgetIds.size === 0) return [];

    const allSuggestions: ConnectionSuggestion[] = [];
    const existingConnections = new Set(
      pipeline.connections.map(c => `${c.from.nodeId}:${c.from.portName}:${c.to.nodeId}:${c.to.portName}`)
    );

    // For each selected widget, find compatible connections
    for (const selectedWidgetId of selectedWidgetIds) {
      // Convert widget ID to pipeline node ID if mapping is provided
      const selectedPipelineNodeId = widgetIdToPipelineNodeId?.get(selectedWidgetId) || selectedWidgetId;
      const selectedNode = pipeline.nodes.find(n => n.id === selectedPipelineNodeId);
      if (!selectedNode) continue;

      const selectedDefId = nodeToWidgetDefId.get(selectedPipelineNodeId);
      const selectedManifest = selectedDefId ? manifests.get(selectedDefId) : null;
      if (!selectedManifest) continue;

      // Check compatibility with all other nodes
      for (const otherNode of pipeline.nodes) {
        if (otherNode.id === selectedPipelineNodeId) continue;

        const otherDefId = nodeToWidgetDefId.get(otherNode.id);
        const otherManifest = otherDefId ? manifests.get(otherDefId) : null;
        if (!otherManifest) continue;

        // Get widget ID for the other node (for UI rendering)
        const otherWidgetId = pipelineNodeIdToWidgetId.get(otherNode.id) || otherNode.id;

        // Get compatible ports (selected -> other)
        const outgoing = detectCompatiblePorts(selectedManifest, otherManifest);
        for (const compat of outgoing) {
          if (compat.score < minCompatibility) continue;
          if (compat.level === 'incompatible') continue;

          // Check against existing connections using pipeline node IDs
          const connectionKey = `${selectedPipelineNodeId}:${compat.output.name}:${otherNode.id}:${compat.input.name}`;
          if (existingConnections.has(connectionKey)) continue;

          // Use widget IDs in suggestions for UI compatibility
          allSuggestions.push({
            id: `${selectedWidgetId}-${compat.output.name}-${otherWidgetId}-${compat.input.name}`,
            direction: 'outgoing',
            sourceNodeId: selectedWidgetId,
            sourceNodeName: selectedNode.label || selectedManifest.name,
            sourcePort: compat.output,
            targetNodeId: otherWidgetId,
            targetNodeName: otherNode.label || otherManifest.name,
            targetPort: compat.input,
            compatibility: compat.score,
            reason: compat.reason,
          });
        }

        // Get compatible ports (other -> selected)
        const incoming = detectCompatiblePorts(otherManifest, selectedManifest);
        for (const compat of incoming) {
          if (compat.score < minCompatibility) continue;
          if (compat.level === 'incompatible') continue;

          // Check against existing connections using pipeline node IDs
          const connectionKey = `${otherNode.id}:${compat.output.name}:${selectedPipelineNodeId}:${compat.input.name}`;
          if (existingConnections.has(connectionKey)) continue;

          // Use widget IDs in suggestions for UI compatibility
          allSuggestions.push({
            id: `${otherWidgetId}-${compat.output.name}-${selectedWidgetId}-${compat.input.name}`,
            direction: 'incoming',
            sourceNodeId: otherWidgetId,
            sourceNodeName: otherNode.label || otherManifest.name,
            sourcePort: compat.output,
            targetNodeId: selectedWidgetId,
            targetNodeName: selectedNode.label || selectedManifest.name,
            targetPort: compat.input,
            compatibility: compat.score,
            reason: compat.reason,
          });
        }
      }
    }

    // Sort by compatibility score and limit
    return allSuggestions
      .sort((a, b) => b.compatibility - a.compatibility)
      .slice(0, maxSuggestions);
  }, [pipeline, selectedWidgetIds, manifests, nodeToWidgetDefId, widgetIdToPipelineNodeId, pipelineNodeIdToWidgetId, minCompatibility, maxSuggestions]);

  const applySuggestion = useCallback((suggestion: ConnectionSuggestion) => {
    return {
      from: {
        nodeId: suggestion.sourceNodeId,
        portId: suggestion.sourcePort.name,
      },
      to: {
        nodeId: suggestion.targetNodeId,
        portId: suggestion.targetPort.name,
      },
    };
  }, []);

  return {
    suggestions,
    hasSuggestions: suggestions.length > 0,
    applySuggestion,
  };
}

export default useConnectionSuggestions;
