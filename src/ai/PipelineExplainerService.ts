/**
 * StickerNest v2 - Pipeline Explainer Service
 *
 * AI-powered service for explaining what pipelines do, diagnosing issues,
 * and suggesting improvements. Integrates with Widget Lab's AI Assistant.
 *
 * Features:
 * - Explain what a pipeline does in natural language
 * - Explain each widget's role and connections
 * - Diagnose broken connections or manifest issues
 * - Suggest pipeline additions as blueprints
 * - Recommend fixes for common problems
 */

import type { Pipeline, PipelineNode, PipelineConnection, PipelineWidgetEdit } from '../types/domain';
import type { WidgetManifest } from '../types/manifest';
import type { AIProvider, TaskType } from './providers';
import { getProviderForTask } from './providers';
import { validateConnection } from './ConnectionAnalyzer';
import type { ConnectionValidationResult } from '../runtime/PipelineRuntime';

// =============================================================================
// TYPES
// =============================================================================

/** Serialized pipeline context for AI analysis */
export interface PipelineContext {
  pipeline: {
    id: string;
    name: string;
    description?: string;
    nodeCount: number;
    connectionCount: number;
  };
  nodes: PipelineNodeContext[];
  connections: PipelineConnectionContext[];
  issues: PipelineIssue[];
  /** Detected strengths and positive aspects (Phase 4) */
  strengths?: PipelineStrength[];
  /** Enhanced context data (Phase 5) */
  enhanced?: {
    /** Widget source code snippets */
    widgetCodeSnippets?: Array<{
      nodeId: string;
      code: string;
      language?: string;
    }>;
    /** Canvas positions and sizes */
    nodePositions?: Array<{
      nodeId: string;
      x: number;
      y: number;
      width?: number;
      height?: number;
    }>;
    /** Current widget state values */
    widgetStates?: Array<{
      nodeId: string;
      state: Record<string, unknown>;
    }>;
    /** Version history summary */
    versionHistory?: PipelineVersionEntry[];
  };
}

/** Context for a single node in the pipeline */
export interface PipelineNodeContext {
  id: string;
  label: string;
  type: string;
  widgetDefId?: string;
  widgetName?: string;
  description?: string;
  inputs: PortContext[];
  outputs: PortContext[];
  hasManifest: boolean;
}

/** Context for a port */
export interface PortContext {
  name: string;
  type: string;
  description?: string;
  connected: boolean;
  connectedTo?: string[];
}

/** Context for a connection */
export interface PipelineConnectionContext {
  id: string;
  from: {
    nodeId: string;
    nodeLabel: string;
    portName: string;
    portType?: string;
  };
  to: {
    nodeId: string;
    nodeLabel: string;
    portName: string;
    portType?: string;
  };
  isValid: boolean;
  validationMessage?: string;
}

/** Issue detected in the pipeline */
export interface PipelineIssue {
  type: 'error' | 'warning' | 'suggestion';
  category: 'connection' | 'manifest' | 'port' | 'structure';
  nodeId?: string;
  connectionId?: string;
  message: string;
  suggestion?: string;
}

// =============================================================================
// STRENGTHS ANALYSIS (Phase 4)
// =============================================================================

/** Categories of pipeline strengths */
export type PipelineStrengthCategory = 'architecture' | 'connection' | 'widget' | 'performance';

/** A detected strength or positive aspect of the pipeline */
export interface PipelineStrength {
  /** Category of the strength */
  category: PipelineStrengthCategory;
  /** Short title describing the strength */
  title: string;
  /** Detailed description of why this is a strength */
  description: string;
  /** Node IDs that contribute to this strength */
  affectedNodeIds?: string[];
  /** Confidence score (0-100) */
  score?: number;
}

// =============================================================================
// WIDGET SOURCE CODE (Phase 5)
// =============================================================================

/** Source code information for a widget */
export interface WidgetSourceCode {
  /** Widget instance ID */
  widgetId: string;
  /** Main component/entry file code */
  code: string;
  /** Optional CSS/styles */
  styles?: string;
  /** Language (tsx, jsx, ts, js) */
  language?: string;
}

/** Version history entry for tracking changes */
export interface PipelineVersionEntry {
  /** Version timestamp or number */
  version: number | string;
  /** Description of changes */
  changes: string;
  /** When the change was made */
  timestamp?: number;
}

/** Enhanced context options for serialization */
export interface EnhancedContextOptions {
  /** Include widget source code snippets */
  widgetCodes?: Map<string, WidgetSourceCode>;
  /** Include widget state values */
  widgetStates?: Map<string, Record<string, unknown>>;
  /** Include version history */
  versionHistory?: PipelineVersionEntry[];
  /** Include strengths analysis */
  includeStrengths?: boolean;
}

/** Result of explaining a pipeline */
export interface PipelineExplanation {
  /** Natural language summary of what the pipeline does */
  summary: string;
  /** Step-by-step breakdown of data flow */
  dataFlow: string[];
  /** Individual widget explanations */
  widgetExplanations: WidgetExplanation[];
  /** Detected issues and how to fix them */
  issues: PipelineIssueExplanation[];
  /** Suggested improvements */
  suggestions: PipelineSuggestion[];
}

/** Explanation of a single widget in the pipeline */
export interface WidgetExplanation {
  nodeId: string;
  widgetName: string;
  role: string;
  inputs: string;
  outputs: string;
  connectionSummary: string;
}

/** Explanation of a pipeline issue with fix recommendation */
export interface PipelineIssueExplanation {
  issue: PipelineIssue;
  explanation: string;
  fix: {
    description: string;
    type: 'code' | 'connection' | 'manifest' | 'structure';
    details?: string;
  };
}

/** Suggested pipeline improvement */
export interface PipelineSuggestion {
  id: string;
  title: string;
  description: string;
  type: 'add-widget' | 'add-connection' | 'modify-widget' | 'restructure';
  priority: 'high' | 'medium' | 'low';
  /** Blueprint for generating the suggested widget/connection */
  blueprint?: SuggestionBlueprint;
}

/** Blueprint for implementing a suggestion */
export interface SuggestionBlueprint {
  /** Widget description for AI generation */
  widgetPrompt?: string;
  /** Suggested inputs/outputs */
  suggestedPorts?: {
    inputs?: Array<{ name: string; type: string; description: string }>;
    outputs?: Array<{ name: string; type: string; description: string }>;
  };
  /** Connections to create */
  connections?: Array<{
    fromNodeId: string;
    fromPort: string;
    toPort: string;
  }>;
  /** Code changes if modifying existing widget */
  codeChanges?: string;
}

/** Request to explain a pipeline */
export interface ExplainPipelineRequest {
  pipeline: Pipeline;
  manifests: Map<string, WidgetManifest>;
  /** Optional specific node to focus on */
  focusNodeId?: string;
  /** Whether to include fix suggestions */
  includeFixes?: boolean;
  /** Whether to include improvement suggestions */
  includeSuggestions?: boolean;
}

/** Request to diagnose pipeline issues */
export interface DiagnosePipelineRequest {
  pipeline: Pipeline;
  manifests: Map<string, WidgetManifest>;
  /** Specific error message if any */
  errorMessage?: string;
  /** Specific connection that's not working */
  problemConnectionId?: string;
}

// =============================================================================
// SERVICE
// =============================================================================

export class PipelineExplainerService {
  private provider: AIProvider;

  constructor() {
    this.provider = getProviderForTask('pipeline');
  }

  /**
   * Serialize a pipeline into context for AI analysis
   * @param pipeline - The pipeline to serialize
   * @param manifests - Widget manifests indexed by widget instance ID
   * @param options - Enhanced context options (Phase 5)
   */
  serializePipelineContext(
    pipeline: Pipeline,
    manifests: Map<string, WidgetManifest>,
    options?: EnhancedContextOptions
  ): PipelineContext {
    const issues: PipelineIssue[] = [];

    // Build node contexts
    const nodeContexts: PipelineNodeContext[] = pipeline.nodes.map(node => {
      const manifest = node.widgetInstanceId
        ? manifests.get(node.widgetInstanceId)
        : undefined;

      // Track which ports are connected
      const connectedInputs = new Set<string>();
      const connectedOutputs = new Set<string>();
      const inputConnections = new Map<string, string[]>();
      const outputConnections = new Map<string, string[]>();

      for (const conn of pipeline.connections) {
        if (conn.to.nodeId === node.id) {
          connectedInputs.add(conn.to.portName);
          const existing = inputConnections.get(conn.to.portName) || [];
          existing.push(`${conn.from.nodeId}:${conn.from.portName}`);
          inputConnections.set(conn.to.portName, existing);
        }
        if (conn.from.nodeId === node.id) {
          connectedOutputs.add(conn.from.portName);
          const existing = outputConnections.get(conn.from.portName) || [];
          existing.push(`${conn.to.nodeId}:${conn.to.portName}`);
          outputConnections.set(conn.from.portName, existing);
        }
      }

      // Build input ports
      const inputs: PortContext[] = (node.inputs || []).map(port => ({
        name: port.name,
        type: port.type || 'any',
        description: port.description,
        connected: connectedInputs.has(port.name),
        connectedTo: inputConnections.get(port.name),
      }));

      // Add manifest inputs if not already present
      if (manifest?.inputs) {
        for (const [name, schema] of Object.entries(manifest.inputs)) {
          if (!inputs.find(i => i.name === name)) {
            inputs.push({
              name,
              type: schema.type || 'any',
              description: schema.description,
              connected: connectedInputs.has(name),
              connectedTo: inputConnections.get(name),
            });
          }
        }
      }

      // Build output ports
      const outputs: PortContext[] = (node.outputs || []).map(port => ({
        name: port.name,
        type: port.type || 'any',
        description: port.description,
        connected: connectedOutputs.has(port.name),
        connectedTo: outputConnections.get(port.name),
      }));

      // Add manifest outputs if not already present
      if (manifest?.outputs) {
        for (const [name, schema] of Object.entries(manifest.outputs)) {
          if (!outputs.find(o => o.name === name)) {
            outputs.push({
              name,
              type: schema.type || 'any',
              description: schema.description,
              connected: connectedOutputs.has(name),
              connectedTo: outputConnections.get(name),
            });
          }
        }
      }

      // Check for issues
      if (!manifest && node.widgetInstanceId) {
        issues.push({
          type: 'warning',
          category: 'manifest',
          nodeId: node.id,
          message: `Widget "${node.label || node.id}" is missing its manifest`,
          suggestion: 'Ensure the widget is properly loaded or regenerate it',
        });
      }

      return {
        id: node.id,
        label: node.label || node.widgetInstanceId || node.id,
        type: node.type,
        widgetDefId: node.widgetInstanceId || undefined,
        widgetName: manifest?.name,
        description: manifest?.description,
        inputs,
        outputs,
        hasManifest: !!manifest,
      };
    });

    // Build connection contexts and validate
    const connectionContexts: PipelineConnectionContext[] = pipeline.connections.map(conn => {
      const fromNode = nodeContexts.find(n => n.id === conn.from.nodeId);
      const toNode = nodeContexts.find(n => n.id === conn.to.nodeId);

      const fromPort = fromNode?.outputs.find(p => p.name === conn.from.portName);
      const toPort = toNode?.inputs.find(p => p.name === conn.to.portName);

      // Validate connection
      let isValid = true;
      let validationMessage: string | undefined;

      if (!fromNode) {
        isValid = false;
        validationMessage = `Source node "${conn.from.nodeId}" not found`;
        issues.push({
          type: 'error',
          category: 'connection',
          connectionId: conn.id,
          message: validationMessage,
          suggestion: 'The source widget may have been removed. Delete this connection.',
        });
      } else if (!toNode) {
        isValid = false;
        validationMessage = `Target node "${conn.to.nodeId}" not found`;
        issues.push({
          type: 'error',
          category: 'connection',
          connectionId: conn.id,
          message: validationMessage,
          suggestion: 'The target widget may have been removed. Delete this connection.',
        });
      } else if (!fromPort) {
        isValid = false;
        validationMessage = `Output port "${conn.from.portName}" not found on "${fromNode.label}"`;
        issues.push({
          type: 'error',
          category: 'port',
          connectionId: conn.id,
          nodeId: fromNode.id,
          message: validationMessage,
          suggestion: `Add an output port named "${conn.from.portName}" to the widget manifest`,
        });
      } else if (!toPort) {
        isValid = false;
        validationMessage = `Input port "${conn.to.portName}" not found on "${toNode.label}"`;
        issues.push({
          type: 'error',
          category: 'port',
          connectionId: conn.id,
          nodeId: toNode.id,
          message: validationMessage,
          suggestion: `Add an input port named "${conn.to.portName}" to the widget manifest`,
        });
      } else {
        // Type compatibility check
        const fromManifest = manifests.get(fromNode.widgetDefId || '');
        const toManifest = manifests.get(toNode.widgetDefId || '');

        if (fromManifest && toManifest) {
          const validation = validateConnection(
            fromManifest,
            conn.from.portName,
            toManifest,
            conn.to.portName
          );

          if (!validation.valid) {
            isValid = false;
            validationMessage = validation.errors.join('; ');
            issues.push({
              type: 'error',
              category: 'connection',
              connectionId: conn.id,
              message: `Type mismatch: ${validationMessage}`,
              suggestion: `Convert the output type or modify the input to accept ${fromPort.type}`,
            });
          } else if (validation.warnings.length > 0) {
            validationMessage = validation.warnings.join('; ');
            issues.push({
              type: 'warning',
              category: 'connection',
              connectionId: conn.id,
              message: validationMessage,
            });
          }
        }
      }

      return {
        id: conn.id,
        from: {
          nodeId: conn.from.nodeId,
          nodeLabel: fromNode?.label || conn.from.nodeId,
          portName: conn.from.portName,
          portType: fromPort?.type,
        },
        to: {
          nodeId: conn.to.nodeId,
          nodeLabel: toNode?.label || conn.to.nodeId,
          portName: conn.to.portName,
          portType: toPort?.type,
        },
        isValid,
        validationMessage,
      };
    });

    // Check for structural issues
    const orphanedNodes = nodeContexts.filter(node => {
      const hasInputConnection = connectionContexts.some(c => c.to.nodeId === node.id);
      const hasOutputConnection = connectionContexts.some(c => c.from.nodeId === node.id);
      return !hasInputConnection && !hasOutputConnection;
    });

    for (const node of orphanedNodes) {
      if (pipeline.nodes.length > 1) {
        issues.push({
          type: 'warning',
          category: 'structure',
          nodeId: node.id,
          message: `Widget "${node.label}" has no connections`,
          suggestion: 'Connect this widget to the pipeline or remove it if unused',
        });
      }
    }

    // Build base context
    const context: PipelineContext = {
      pipeline: {
        id: pipeline.id,
        name: pipeline.name,
        description: pipeline.description,
        nodeCount: pipeline.nodes.length,
        connectionCount: pipeline.connections.length,
      },
      nodes: nodeContexts,
      connections: connectionContexts,
      issues,
    };

    // Phase 4: Add strengths analysis if requested
    if (options?.includeStrengths) {
      context.strengths = this.analyzeStrengths(pipeline, manifests, options?.widgetCodes);
    }

    // Phase 5: Add enhanced context
    if (options) {
      context.enhanced = this.buildEnhancedContext(pipeline, nodeContexts, options);
    }

    return context;
  }

  /**
   * Build enhanced context data (Phase 5)
   */
  private buildEnhancedContext(
    pipeline: Pipeline,
    nodeContexts: PipelineNodeContext[],
    options: EnhancedContextOptions
  ): PipelineContext['enhanced'] {
    const enhanced: PipelineContext['enhanced'] = {};

    // Include widget source code snippets
    if (options.widgetCodes && options.widgetCodes.size > 0) {
      enhanced.widgetCodeSnippets = [];
      for (const node of pipeline.nodes) {
        if (node.widgetInstanceId) {
          const sourceCode = options.widgetCodes.get(node.widgetInstanceId);
          if (sourceCode) {
            // Truncate code to reasonable snippet size for AI context
            const maxCodeLength = 2000;
            const truncatedCode = sourceCode.code.length > maxCodeLength
              ? sourceCode.code.substring(0, maxCodeLength) + '\n// ... (truncated)'
              : sourceCode.code;

            enhanced.widgetCodeSnippets.push({
              nodeId: node.id,
              code: truncatedCode,
              language: sourceCode.language,
            });
          }
        }
      }
    }

    // Include canvas positions from node metadata
    // Note: PipelineNode.position only has x/y; width/height would come from widget instances
    enhanced.nodePositions = pipeline.nodes.map(node => ({
      nodeId: node.id,
      x: node.position?.x ?? 0,
      y: node.position?.y ?? 0,
      // width and height are optional - could be populated from widget instance data
      width: undefined,
      height: undefined,
    }));

    // Include widget state values if available
    if (options.widgetStates && options.widgetStates.size > 0) {
      enhanced.widgetStates = [];
      for (const node of pipeline.nodes) {
        if (node.widgetInstanceId) {
          const state = options.widgetStates.get(node.widgetInstanceId);
          if (state && Object.keys(state).length > 0) {
            enhanced.widgetStates.push({
              nodeId: node.id,
              state,
            });
          }
        }
      }
    }

    // Include version history if available
    if (options.versionHistory && options.versionHistory.length > 0) {
      // Only include recent history (last 10 entries)
      enhanced.versionHistory = options.versionHistory.slice(-10);
    }

    return enhanced;
  }

  /**
   * Analyze pipeline strengths and positive aspects (Phase 4)
   * @param pipeline - The pipeline to analyze
   * @param manifests - Widget manifests indexed by widget instance ID
   * @param widgetCodes - Optional widget source code for deeper analysis
   */
  analyzeStrengths(
    pipeline: Pipeline,
    manifests: Map<string, WidgetManifest>,
    widgetCodes?: Map<string, WidgetSourceCode>
  ): PipelineStrength[] {
    const strengths: PipelineStrength[] = [];

    // Get context for analysis
    const nodeContexts = this.buildNodeContextsForStrengths(pipeline, manifests);
    const connectionContexts = this.buildConnectionContextsForStrengths(pipeline, nodeContexts, manifests);

    // 1. Check for clean data flow (no orphans, clear source→sink path)
    const cleanDataFlowStrength = this.checkCleanDataFlow(pipeline, nodeContexts, connectionContexts);
    if (cleanDataFlowStrength) {
      strengths.push(cleanDataFlowStrength);
    }

    // 2. Check for type-safe connections
    const typeSafeStrength = this.checkTypeSafeConnections(connectionContexts, manifests);
    if (typeSafeStrength) {
      strengths.push(typeSafeStrength);
    }

    // 3. Check for well-documented widgets
    const documentationStrength = this.checkWidgetDocumentation(nodeContexts, manifests);
    if (documentationStrength) {
      strengths.push(documentationStrength);
    }

    // 4. Check for extensible design (unused output ports ready for expansion)
    const extensibleStrength = this.checkExtensibleDesign(nodeContexts, connectionContexts);
    if (extensibleStrength) {
      strengths.push(extensibleStrength);
    }

    // 5. Check for proper error handling in widget code
    if (widgetCodes && widgetCodes.size > 0) {
      const errorHandlingStrength = this.checkErrorHandling(pipeline, widgetCodes);
      if (errorHandlingStrength) {
        strengths.push(errorHandlingStrength);
      }
    }

    // 6. Check for good widget naming conventions
    const namingStrength = this.checkNamingConventions(nodeContexts, manifests);
    if (namingStrength) {
      strengths.push(namingStrength);
    }

    // 7. Check for efficient connection patterns
    const efficiencyStrength = this.checkConnectionEfficiency(pipeline, connectionContexts);
    if (efficiencyStrength) {
      strengths.push(efficiencyStrength);
    }

    return strengths;
  }

  /**
   * Build node contexts for strengths analysis (simplified version)
   */
  private buildNodeContextsForStrengths(
    pipeline: Pipeline,
    manifests: Map<string, WidgetManifest>
  ): PipelineNodeContext[] {
    return pipeline.nodes.map(node => {
      const manifest = node.widgetInstanceId
        ? manifests.get(node.widgetInstanceId)
        : undefined;

      const inputs: PortContext[] = (node.inputs || []).map(port => ({
        name: port.name,
        type: port.type || 'any',
        description: port.description,
        connected: false,
      }));

      const outputs: PortContext[] = (node.outputs || []).map(port => ({
        name: port.name,
        type: port.type || 'any',
        description: port.description,
        connected: false,
      }));

      // Mark connected ports
      for (const conn of pipeline.connections) {
        if (conn.to.nodeId === node.id) {
          const input = inputs.find(i => i.name === conn.to.portName);
          if (input) input.connected = true;
        }
        if (conn.from.nodeId === node.id) {
          const output = outputs.find(o => o.name === conn.from.portName);
          if (output) output.connected = true;
        }
      }

      return {
        id: node.id,
        label: node.label || manifest?.name || node.id,
        type: node.type,
        widgetDefId: node.widgetInstanceId || undefined,
        widgetName: manifest?.name,
        description: manifest?.description,
        inputs,
        outputs,
        hasManifest: !!manifest,
      };
    });
  }

  /**
   * Build connection contexts for strengths analysis
   */
  private buildConnectionContextsForStrengths(
    pipeline: Pipeline,
    nodeContexts: PipelineNodeContext[],
    manifests: Map<string, WidgetManifest>
  ): PipelineConnectionContext[] {
    return pipeline.connections.map(conn => {
      const fromNode = nodeContexts.find(n => n.id === conn.from.nodeId);
      const toNode = nodeContexts.find(n => n.id === conn.to.nodeId);
      const fromPort = fromNode?.outputs.find(p => p.name === conn.from.portName);
      const toPort = toNode?.inputs.find(p => p.name === conn.to.portName);

      // Check validity
      let isValid = true;
      if (fromNode?.widgetDefId && toNode?.widgetDefId) {
        const fromManifest = manifests.get(fromNode.widgetDefId);
        const toManifest = manifests.get(toNode.widgetDefId);
        if (fromManifest && toManifest) {
          const validation = validateConnection(
            fromManifest,
            conn.from.portName,
            toManifest,
            conn.to.portName
          );
          isValid = validation.valid;
        }
      }

      return {
        id: conn.id,
        from: {
          nodeId: conn.from.nodeId,
          nodeLabel: fromNode?.label || conn.from.nodeId,
          portName: conn.from.portName,
          portType: fromPort?.type,
        },
        to: {
          nodeId: conn.to.nodeId,
          nodeLabel: toNode?.label || conn.to.nodeId,
          portName: conn.to.portName,
          portType: toPort?.type,
        },
        isValid,
      };
    });
  }

  /**
   * Check for clean data flow (no orphans, clear source to sink path)
   */
  private checkCleanDataFlow(
    pipeline: Pipeline,
    nodeContexts: PipelineNodeContext[],
    connectionContexts: PipelineConnectionContext[]
  ): PipelineStrength | null {
    if (pipeline.nodes.length === 0) return null;

    // Find orphaned nodes (no connections)
    const orphanedNodes = nodeContexts.filter(node => {
      const hasInput = connectionContexts.some(c => c.to.nodeId === node.id);
      const hasOutput = connectionContexts.some(c => c.from.nodeId === node.id);
      return !hasInput && !hasOutput;
    });

    // Find source nodes (only outputs) and sink nodes (only inputs)
    const sourceNodes = nodeContexts.filter(node => {
      const hasInput = connectionContexts.some(c => c.to.nodeId === node.id);
      const hasOutput = connectionContexts.some(c => c.from.nodeId === node.id);
      return !hasInput && hasOutput;
    });

    const sinkNodes = nodeContexts.filter(node => {
      const hasInput = connectionContexts.some(c => c.to.nodeId === node.id);
      const hasOutput = connectionContexts.some(c => c.from.nodeId === node.id);
      return hasInput && !hasOutput;
    });

    // Score based on how clean the flow is
    const noOrphans = orphanedNodes.length === 0 || pipeline.nodes.length === 1;
    const hasSourceSink = sourceNodes.length > 0 && sinkNodes.length > 0;
    const allConnected = pipeline.nodes.length === 1 || connectionContexts.length >= pipeline.nodes.length - 1;

    if (noOrphans && (pipeline.nodes.length <= 1 || hasSourceSink)) {
      const score = noOrphans && hasSourceSink && allConnected ? 95 : noOrphans ? 80 : 70;

      return {
        category: 'architecture',
        title: 'Clean Data Flow',
        description: noOrphans && hasSourceSink
          ? `Pipeline has a clear data flow from ${sourceNodes.length} source(s) to ${sinkNodes.length} sink(s) with no orphaned widgets.`
          : 'All widgets in the pipeline are properly connected with no orphaned components.',
        affectedNodeIds: [...sourceNodes.map(n => n.id), ...sinkNodes.map(n => n.id)],
        score,
      };
    }

    return null;
  }

  /**
   * Check for type-safe connections
   */
  private checkTypeSafeConnections(
    connectionContexts: PipelineConnectionContext[],
    manifests: Map<string, WidgetManifest>
  ): PipelineStrength | null {
    if (connectionContexts.length === 0) return null;

    const validConnections = connectionContexts.filter(c => c.isValid);
    const typedConnections = connectionContexts.filter(c =>
      c.from.portType && c.from.portType !== 'any' &&
      c.to.portType && c.to.portType !== 'any'
    );

    const allValid = validConnections.length === connectionContexts.length;
    const mostTyped = typedConnections.length >= connectionContexts.length * 0.7;

    if (allValid && connectionContexts.length > 0) {
      const score = mostTyped ? 95 : 85;

      return {
        category: 'connection',
        title: 'Type-Safe Connections',
        description: mostTyped
          ? `All ${connectionContexts.length} connection(s) are valid and ${typedConnections.length} use explicit types for compile-time safety.`
          : `All ${connectionContexts.length} connection(s) pass type validation checks.`,
        score,
      };
    }

    return null;
  }

  /**
   * Check for well-documented widgets
   */
  private checkWidgetDocumentation(
    nodeContexts: PipelineNodeContext[],
    manifests: Map<string, WidgetManifest>
  ): PipelineStrength | null {
    if (nodeContexts.length === 0) return null;

    let documentedWidgets = 0;
    let documentedPorts = 0;
    let totalPorts = 0;

    for (const node of nodeContexts) {
      // Check widget has description
      if (node.description && node.description.length > 10) {
        documentedWidgets++;
      }

      // Check ports have descriptions and types
      for (const port of [...node.inputs, ...node.outputs]) {
        totalPorts++;
        if (port.description && port.type && port.type !== 'any') {
          documentedPorts++;
        }
      }
    }

    const widgetDocRatio = documentedWidgets / nodeContexts.length;
    const portDocRatio = totalPorts > 0 ? documentedPorts / totalPorts : 0;

    if (widgetDocRatio >= 0.7 || portDocRatio >= 0.5) {
      const score = Math.round((widgetDocRatio * 50 + portDocRatio * 50));
      const wellDocumented = nodeContexts.filter(n => n.description && n.description.length > 10);

      return {
        category: 'widget',
        title: 'Well-Documented Widgets',
        description: `${documentedWidgets} of ${nodeContexts.length} widget(s) have descriptions, and ${documentedPorts} of ${totalPorts} port(s) have type definitions.`,
        affectedNodeIds: wellDocumented.map(n => n.id),
        score,
      };
    }

    return null;
  }

  /**
   * Check for extensible design (unused output ports for future expansion)
   */
  private checkExtensibleDesign(
    nodeContexts: PipelineNodeContext[],
    connectionContexts: PipelineConnectionContext[]
  ): PipelineStrength | null {
    if (nodeContexts.length === 0) return null;

    // Find nodes with unused output ports (potential expansion points)
    const extensibleNodes: string[] = [];
    let totalUnusedOutputs = 0;

    for (const node of nodeContexts) {
      const unusedOutputs = node.outputs.filter(o => !o.connected);
      if (unusedOutputs.length > 0 && node.outputs.some(o => o.connected)) {
        // Node has some connected and some unused outputs - extensible design
        extensibleNodes.push(node.id);
        totalUnusedOutputs += unusedOutputs.length;
      }
    }

    if (extensibleNodes.length > 0 && totalUnusedOutputs > 0) {
      return {
        category: 'architecture',
        title: 'Extensible Design',
        description: `${extensibleNodes.length} widget(s) have ${totalUnusedOutputs} unused output port(s) ready for future expansion and additional data consumers.`,
        affectedNodeIds: extensibleNodes,
        score: 75,
      };
    }

    return null;
  }

  /**
   * Check for proper error handling in widget code
   */
  private checkErrorHandling(
    pipeline: Pipeline,
    widgetCodes: Map<string, WidgetSourceCode>
  ): PipelineStrength | null {
    const widgetsWithErrorHandling: string[] = [];

    const errorPatterns = [
      /try\s*\{/,           // try blocks
      /catch\s*\(/,         // catch blocks
      /\.catch\s*\(/,       // Promise .catch()
      /onError/i,           // error callbacks
      /handleError/i,       // error handler functions
      /throw new Error/,    // explicit error throwing
      /Error\s*\(/,         // Error constructor
    ];

    for (const node of pipeline.nodes) {
      if (node.widgetInstanceId) {
        const sourceCode = widgetCodes.get(node.widgetInstanceId);
        if (sourceCode) {
          const hasErrorHandling = errorPatterns.some(pattern =>
            pattern.test(sourceCode.code)
          );
          if (hasErrorHandling) {
            widgetsWithErrorHandling.push(node.id);
          }
        }
      }
    }

    const totalChecked = pipeline.nodes.filter(n =>
      n.widgetInstanceId && widgetCodes.has(n.widgetInstanceId)
    ).length;

    if (widgetsWithErrorHandling.length > 0 && totalChecked > 0) {
      const ratio = widgetsWithErrorHandling.length / totalChecked;
      const score = Math.round(ratio * 100);

      return {
        category: 'performance',
        title: 'Proper Error Handling',
        description: `${widgetsWithErrorHandling.length} of ${totalChecked} widget(s) implement error handling patterns (try/catch, error callbacks).`,
        affectedNodeIds: widgetsWithErrorHandling,
        score,
      };
    }

    return null;
  }

  /**
   * Check for good widget naming conventions
   */
  private checkNamingConventions(
    nodeContexts: PipelineNodeContext[],
    manifests: Map<string, WidgetManifest>
  ): PipelineStrength | null {
    if (nodeContexts.length === 0) return null;

    let goodNames = 0;
    const wellNamedNodes: string[] = [];

    // Good naming patterns
    const goodPatterns = [
      /^[A-Z][a-z]+(?:[A-Z][a-z]+)*$/,    // PascalCase
      /^[a-z]+(?:-[a-z]+)*$/,              // kebab-case
      /^[a-z]+(?:_[a-z]+)*$/,              // snake_case
      /^[a-z]+(?:[A-Z][a-z]+)*$/,          // camelCase
    ];

    // Bad patterns (generic/unclear names)
    const badPatterns = [
      /^widget\d*$/i,
      /^node\d*$/i,
      /^component\d*$/i,
      /^test\d*$/i,
      /^temp\d*$/i,
      /^untitled/i,
      /^new\s/i,
    ];

    for (const node of nodeContexts) {
      const name = node.widgetName || node.label;

      // Check if name matches good patterns and doesn't match bad patterns
      const isGoodPattern = goodPatterns.some(p => p.test(name));
      const isBadPattern = badPatterns.some(p => p.test(name));
      const isDescriptive = name.length >= 3 && name.length <= 50;

      if (isDescriptive && !isBadPattern && (isGoodPattern || name.includes(' '))) {
        goodNames++;
        wellNamedNodes.push(node.id);
      }
    }

    const ratio = goodNames / nodeContexts.length;

    if (ratio >= 0.7) {
      return {
        category: 'widget',
        title: 'Good Naming Conventions',
        description: `${goodNames} of ${nodeContexts.length} widget(s) follow clear naming conventions, making the pipeline easier to understand.`,
        affectedNodeIds: wellNamedNodes,
        score: Math.round(ratio * 100),
      };
    }

    return null;
  }

  /**
   * Check for efficient connection patterns (no unnecessary hops)
   */
  private checkConnectionEfficiency(
    pipeline: Pipeline,
    connectionContexts: PipelineConnectionContext[]
  ): PipelineStrength | null {
    if (connectionContexts.length === 0 || pipeline.nodes.length <= 2) return null;

    // Build adjacency map
    const adjacency = new Map<string, Set<string>>();
    for (const conn of connectionContexts) {
      if (!adjacency.has(conn.from.nodeId)) {
        adjacency.set(conn.from.nodeId, new Set());
      }
      adjacency.get(conn.from.nodeId)!.add(conn.to.nodeId);
    }

    // Check for pass-through nodes (single input, single output, same type)
    let passThroughCount = 0;

    for (const node of pipeline.nodes) {
      const incoming = connectionContexts.filter(c => c.to.nodeId === node.id);
      const outgoing = connectionContexts.filter(c => c.from.nodeId === node.id);

      // A node with exactly 1 input and 1 output where types match might be unnecessary
      if (incoming.length === 1 && outgoing.length === 1) {
        if (incoming[0].from.portType === outgoing[0].to.portType) {
          passThroughCount++;
        }
      }
    }

    // Calculate efficiency score
    const potentialRedundancy = passThroughCount / pipeline.nodes.length;
    const efficiency = 1 - potentialRedundancy;

    if (efficiency >= 0.8) {
      const score = Math.round(efficiency * 100);

      return {
        category: 'performance',
        title: 'Efficient Connection Patterns',
        description: efficiency >= 0.95
          ? 'Pipeline has an optimal connection structure with no unnecessary intermediate nodes.'
          : `Pipeline connections are efficient with minimal pass-through nodes (${Math.round(efficiency * 100)}% efficiency).`,
        score,
      };
    }

    return null;
  }

  /**
   * Generate a natural language explanation of what the pipeline does
   */
  async explainPipeline(request: ExplainPipelineRequest): Promise<PipelineExplanation> {
    const context = this.serializePipelineContext(request.pipeline, request.manifests);

    // Build the prompt for the AI
    const prompt = this.buildExplanationPrompt(context, request);

    try {
      const result = await this.provider.generate(prompt, {
        maxTokens: 4000,
        temperature: 0.5,
      });

      return this.parseExplanationResponse(result.content, context);
    } catch (error) {
      console.error('[PipelineExplainerService] AI generation failed:', error);

      // Return a basic explanation based on the context
      return this.generateFallbackExplanation(context);
    }
  }

  /**
   * Diagnose issues with a pipeline and suggest fixes
   */
  async diagnosePipeline(request: DiagnosePipelineRequest): Promise<PipelineIssueExplanation[]> {
    const context = this.serializePipelineContext(request.pipeline, request.manifests);

    // If there are no detected issues, check for the specific error
    if (context.issues.length === 0 && request.errorMessage) {
      context.issues.push({
        type: 'error',
        category: 'structure',
        message: request.errorMessage,
      });
    }

    // Focus on specific connection if provided
    if (request.problemConnectionId) {
      const conn = context.connections.find(c => c.id === request.problemConnectionId);
      if (conn && !conn.isValid) {
        context.issues.unshift({
          type: 'error',
          category: 'connection',
          connectionId: conn.id,
          message: conn.validationMessage || 'Connection is not working',
        });
      }
    }

    const prompt = this.buildDiagnosisPrompt(context, request);

    try {
      const result = await this.provider.generate(prompt, {
        maxTokens: 3000,
        temperature: 0.4,
      });

      return this.parseDiagnosisResponse(result.content, context);
    } catch (error) {
      console.error('[PipelineExplainerService] AI diagnosis failed:', error);

      // Return explanations for detected issues
      return context.issues.map(issue => ({
        issue,
        explanation: issue.message,
        fix: {
          description: issue.suggestion || 'Review the pipeline configuration',
          type: this.getFixType(issue),
        },
      }));
    }
  }

  /**
   * Suggest improvements to a pipeline
   */
  async suggestImprovements(
    pipeline: Pipeline,
    manifests: Map<string, WidgetManifest>,
    userGoal?: string
  ): Promise<PipelineSuggestion[]> {
    const context = this.serializePipelineContext(pipeline, manifests);

    const prompt = this.buildSuggestionPrompt(context, userGoal);

    try {
      const result = await this.provider.generate(prompt, {
        maxTokens: 4000,
        temperature: 0.7,
      });

      return this.parseSuggestionResponse(result.content);
    } catch (error) {
      console.error('[PipelineExplainerService] AI suggestion failed:', error);
      return [];
    }
  }

  // =============================================================================
  // PROMPT BUILDERS
  // =============================================================================

  private buildExplanationPrompt(context: PipelineContext, request: ExplainPipelineRequest): string {
    const focusNode = request.focusNodeId
      ? context.nodes.find(n => n.id === request.focusNodeId)
      : null;

    return `You are an AI assistant that explains StickerNest widget pipelines. Analyze this pipeline and explain what it does.

## Pipeline: ${context.pipeline.name}
${context.pipeline.description ? `Description: ${context.pipeline.description}` : ''}
Nodes: ${context.pipeline.nodeCount}, Connections: ${context.pipeline.connectionCount}

## Widgets in Pipeline:
${context.nodes.map(node => `
### ${node.label} (${node.type})
${node.description ? `Description: ${node.description}` : ''}
- Inputs: ${node.inputs.map(i => `${i.name}(${i.type})${i.connected ? ' [connected]' : ''}`).join(', ') || 'none'}
- Outputs: ${node.outputs.map(o => `${o.name}(${o.type})${o.connected ? ' [connected]' : ''}`).join(', ') || 'none'}
`).join('\n')}

## Connections (Data Flow):
${context.connections.map(conn =>
  `- ${conn.from.nodeLabel}:${conn.from.portName} -> ${conn.to.nodeLabel}:${conn.to.portName}${!conn.isValid ? ' [INVALID: ' + conn.validationMessage + ']' : ''}`
).join('\n') || 'No connections'}

${context.issues.length > 0 ? `
## Detected Issues:
${context.issues.map(issue => `- [${issue.type.toUpperCase()}] ${issue.message}`).join('\n')}
` : ''}

${focusNode ? `
## Focus on Widget: ${focusNode.label}
Please explain this specific widget's role in detail.
` : ''}

Please provide:
1. **Summary**: A clear, non-technical explanation of what this pipeline does (1-2 sentences)
2. **Data Flow**: Step-by-step explanation of how data moves through the pipeline
3. **Widget Roles**: For each widget, explain its purpose and how it contributes
${request.includeFixes ? '4. **Issues**: Explain any problems and how to fix them' : ''}
${request.includeSuggestions ? '5. **Suggestions**: Recommend improvements to make the pipeline better' : ''}

Respond in JSON format:
{
  "summary": "...",
  "dataFlow": ["Step 1: ...", "Step 2: ..."],
  "widgetExplanations": [
    {
      "nodeId": "...",
      "widgetName": "...",
      "role": "What this widget does in the pipeline",
      "inputs": "What data it receives",
      "outputs": "What data it produces",
      "connectionSummary": "How it connects to other widgets"
    }
  ],
  "issues": [...],
  "suggestions": [...]
}`;
  }

  private buildDiagnosisPrompt(context: PipelineContext, request: DiagnosePipelineRequest): string {
    return `You are an AI assistant that diagnoses issues in StickerNest widget pipelines. Analyze this pipeline and explain what's wrong and how to fix it.

## Pipeline: ${context.pipeline.name}
Nodes: ${context.pipeline.nodeCount}, Connections: ${context.pipeline.connectionCount}

${request.errorMessage ? `
## Reported Error:
${request.errorMessage}
` : ''}

## Widgets:
${context.nodes.map(node => `
- ${node.label}: ${node.hasManifest ? 'Has manifest' : 'MISSING MANIFEST'}
  Inputs: ${node.inputs.map(i => `${i.name}(${i.type})`).join(', ') || 'none'}
  Outputs: ${node.outputs.map(o => `${o.name}(${o.type})`).join(', ') || 'none'}
`).join('\n')}

## Connections:
${context.connections.map(conn =>
  `- ${conn.from.nodeLabel}:${conn.from.portName}(${conn.from.portType || 'unknown'}) -> ${conn.to.nodeLabel}:${conn.to.portName}(${conn.to.portType || 'unknown'}) ${conn.isValid ? '(valid)' : '[INVALID: ' + conn.validationMessage + ']'}`
).join('\n')}

## Detected Issues:
${context.issues.map(issue => `- [${issue.type}/${issue.category}] ${issue.message}`).join('\n') || 'No issues detected'}

For each issue, provide:
1. A clear explanation of why it's happening
2. The specific fix needed (code change, connection change, manifest update, etc.)
3. Example code or configuration if applicable

Respond in JSON format:
{
  "issues": [
    {
      "original": { "type": "...", "category": "...", "message": "..." },
      "explanation": "Why this is happening...",
      "fix": {
        "description": "How to fix it",
        "type": "code|connection|manifest|structure",
        "details": "Specific code or configuration changes"
      }
    }
  ]
}`;
  }

  private buildSuggestionPrompt(context: PipelineContext, userGoal?: string): string {
    return `You are an AI assistant that suggests improvements to StickerNest widget pipelines. Analyze this pipeline and suggest enhancements.

## Pipeline: ${context.pipeline.name}
${context.pipeline.description ? `Current purpose: ${context.pipeline.description}` : ''}
${userGoal ? `\n## User Goal: ${userGoal}` : ''}

## Current Widgets:
${context.nodes.map(node => `
- ${node.label} (${node.type})
  Inputs: ${node.inputs.map(i => `${i.name}(${i.type})`).join(', ') || 'none'}
  Outputs: ${node.outputs.map(o => `${o.name}(${o.type})`).join(', ') || 'none'}
`).join('\n')}

## Current Connections:
${context.connections.map(conn =>
  `- ${conn.from.nodeLabel}:${conn.from.portName} -> ${conn.to.nodeLabel}:${conn.to.portName}`
).join('\n') || 'No connections yet'}

Suggest improvements that would make this pipeline more useful, powerful, or efficient. Consider:
- Missing transformations between widgets
- Additional widgets that could enhance functionality
- Better connections or data flow patterns
- Error handling or logging widgets
- User interface improvements

Respond in JSON format:
{
  "suggestions": [
    {
      "id": "suggestion-1",
      "title": "Short title",
      "description": "What this improvement does",
      "type": "add-widget|add-connection|modify-widget|restructure",
      "priority": "high|medium|low",
      "blueprint": {
        "widgetPrompt": "Description for AI to generate the widget",
        "suggestedPorts": {
          "inputs": [{"name": "...", "type": "...", "description": "..."}],
          "outputs": [{"name": "...", "type": "...", "description": "..."}]
        },
        "connections": [
          {"fromNodeId": "...", "fromPort": "...", "toPort": "..."}
        ]
      }
    }
  ]
}`;
  }

  // =============================================================================
  // RESPONSE PARSERS
  // =============================================================================

  private parseExplanationResponse(content: string, context: PipelineContext): PipelineExplanation {
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        return this.generateFallbackExplanation(context);
      }

      const parsed = JSON.parse(jsonMatch[0]);

      return {
        summary: parsed.summary || 'This pipeline connects widgets to process data.',
        dataFlow: Array.isArray(parsed.dataFlow) ? parsed.dataFlow : [],
        widgetExplanations: Array.isArray(parsed.widgetExplanations)
          ? parsed.widgetExplanations
          : context.nodes.map(n => ({
              nodeId: n.id,
              widgetName: n.label,
              role: 'Processes data in the pipeline',
              inputs: n.inputs.map(i => i.name).join(', ') || 'None',
              outputs: n.outputs.map(o => o.name).join(', ') || 'None',
              connectionSummary: 'Connected to other widgets',
            })),
        issues: Array.isArray(parsed.issues) ? parsed.issues : [],
        suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions : [],
      };
    } catch {
      return this.generateFallbackExplanation(context);
    }
  }

  private parseDiagnosisResponse(content: string, context: PipelineContext): PipelineIssueExplanation[] {
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        return this.generateFallbackDiagnosis(context);
      }

      const parsed = JSON.parse(jsonMatch[0]);

      if (Array.isArray(parsed.issues)) {
        return parsed.issues.map((item: any) => ({
          issue: item.original || context.issues.find(i => i.message === item.message) || {
            type: 'warning',
            category: 'structure',
            message: item.message || 'Unknown issue',
          },
          explanation: item.explanation || 'No explanation available',
          fix: item.fix || {
            description: 'Review the pipeline configuration',
            type: 'structure',
          },
        }));
      }

      return this.generateFallbackDiagnosis(context);
    } catch {
      return this.generateFallbackDiagnosis(context);
    }
  }

  private parseSuggestionResponse(content: string): PipelineSuggestion[] {
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (!jsonMatch) return [];

      const parsed = JSON.parse(jsonMatch[0]);

      if (Array.isArray(parsed.suggestions)) {
        return parsed.suggestions.map((item: any, index: number) => ({
          id: item.id || `suggestion-${index + 1}`,
          title: item.title || 'Unnamed suggestion',
          description: item.description || '',
          type: item.type || 'add-widget',
          priority: item.priority || 'medium',
          blueprint: item.blueprint,
        }));
      }

      return [];
    } catch {
      return [];
    }
  }

  // =============================================================================
  // FALLBACK GENERATORS
  // =============================================================================

  private generateFallbackExplanation(context: PipelineContext): PipelineExplanation {
    // Generate a semantic explanation from the context using manifest metadata
    const dataFlow = this.traceDataFlow(context);

    // Build a meaningful summary based on what widgets are in the pipeline
    const summary = this.buildSemanticSummary(context);

    return {
      summary,
      dataFlow,
      widgetExplanations: context.nodes.map(node => ({
        nodeId: node.id,
        widgetName: node.label,
        role: this.inferWidgetRole(node, context),
        inputs: this.describeInputs(node),
        outputs: this.describeOutputs(node),
        connectionSummary: this.getConnectionSummary(node, context),
      })),
      issues: context.issues.map(issue => ({
        issue,
        explanation: issue.message,
        fix: {
          description: issue.suggestion || 'Review the configuration',
          type: this.getFixType(issue),
        },
      })),
      suggestions: [],
    };
  }

  /**
   * Build a semantic summary describing what the pipeline actually does
   */
  private buildSemanticSummary(context: PipelineContext): string {
    if (context.nodes.length === 0) {
      return 'This pipeline has no widgets yet. Add widgets to start building your data flow.';
    }

    // Find entry and exit nodes
    const entryNodes = context.nodes.filter(node =>
      !context.connections.some(c => c.to.nodeId === node.id)
    );
    const exitNodes = context.nodes.filter(node =>
      !context.connections.some(c => c.from.nodeId === node.id)
    );

    // Collect key output types from exit nodes
    const outputTypes = new Set<string>();
    for (const node of exitNodes) {
      for (const output of node.outputs) {
        if (output.type && output.type !== 'any') {
          outputTypes.add(output.type);
        }
      }
    }

    // Collect key input types from entry nodes
    const inputTypes = new Set<string>();
    for (const node of entryNodes) {
      for (const input of node.inputs) {
        if (input.type && input.type !== 'any') {
          inputTypes.add(input.type);
        }
      }
    }

    // Build summary based on widget names and types
    const widgetNames = context.nodes.map(n => n.widgetName || n.label);
    const hasDescriptions = context.nodes.some(n => n.description);

    // Try to infer purpose from widget names
    const purposes: string[] = [];
    for (const name of widgetNames) {
      const lowerName = name.toLowerCase();
      if (lowerName.includes('counter') || lowerName.includes('count')) {
        purposes.push('tracks counts');
      }
      if (lowerName.includes('notification') || lowerName.includes('alert') || lowerName.includes('notify')) {
        purposes.push('sends notifications');
      }
      if (lowerName.includes('display') || lowerName.includes('view') || lowerName.includes('show')) {
        purposes.push('displays data');
      }
      if (lowerName.includes('filter')) {
        purposes.push('filters data');
      }
      if (lowerName.includes('transform') || lowerName.includes('convert')) {
        purposes.push('transforms data');
      }
      if (lowerName.includes('input') || lowerName.includes('form')) {
        purposes.push('collects user input');
      }
      if (lowerName.includes('fetch') || lowerName.includes('api') || lowerName.includes('request')) {
        purposes.push('fetches external data');
      }
      if (lowerName.includes('store') || lowerName.includes('save') || lowerName.includes('persist')) {
        purposes.push('stores data');
      }
      if (lowerName.includes('chart') || lowerName.includes('graph') || lowerName.includes('visual')) {
        purposes.push('visualizes data');
      }
      if (lowerName.includes('timer') || lowerName.includes('clock') || lowerName.includes('interval')) {
        purposes.push('manages timing');
      }
    }

    // Remove duplicates
    const uniquePurposes = [...new Set(purposes)];

    if (uniquePurposes.length > 0) {
      const purposeStr = uniquePurposes.slice(0, 3).join(', ');
      const entryStr = entryNodes.length === 1
        ? `"${entryNodes[0].widgetName || entryNodes[0].label}"`
        : `${entryNodes.length} entry points`;
      const exitStr = exitNodes.length === 1
        ? `"${exitNodes[0].widgetName || exitNodes[0].label}"`
        : `${exitNodes.length} outputs`;

      return `This pipeline ${purposeStr}. Data flows from ${entryStr} through ${context.nodes.length} widget(s) to ${exitStr}.`;
    }

    // Fallback with more context than before
    if (hasDescriptions) {
      const describedNodes = context.nodes.filter(n => n.description);
      return `This pipeline connects ${context.nodes.length} widget(s): ${describedNodes.map(n => n.description).slice(0, 2).join('; ')}${describedNodes.length > 2 ? '...' : ''}.`;
    }

    // Last resort: at least name the widgets
    const nodeList = widgetNames.slice(0, 3).join(' → ');
    return `This pipeline chains ${context.nodes.length} widget(s): ${nodeList}${widgetNames.length > 3 ? ' → ...' : ''}.`;
  }

  /**
   * Infer what a widget does based on its manifest metadata
   */
  private inferWidgetRole(node: PipelineNodeContext, context: PipelineContext): string {
    // Use explicit description if available
    if (node.description && node.description.length > 10) {
      return node.description;
    }

    // Infer role from widget name
    const name = (node.widgetName || node.label).toLowerCase();

    // Check position in pipeline
    const hasIncoming = context.connections.some(c => c.to.nodeId === node.id);
    const hasOutgoing = context.connections.some(c => c.from.nodeId === node.id);
    const isSource = !hasIncoming && hasOutgoing;
    const isSink = hasIncoming && !hasOutgoing;
    const isMiddle = hasIncoming && hasOutgoing;

    // Infer from name patterns
    if (name.includes('counter') || name.includes('count')) {
      return isSource
        ? 'Generates count values that trigger downstream widgets'
        : 'Tracks and manages a numeric count value';
    }
    if (name.includes('notification') || name.includes('alert') || name.includes('notify')) {
      return 'Displays notifications or alerts based on incoming data';
    }
    if (name.includes('display') || name.includes('data-display') || name.includes('viewer')) {
      return 'Renders and displays the final processed data to the user';
    }
    if (name.includes('filter')) {
      return 'Filters incoming data based on specified criteria';
    }
    if (name.includes('transform') || name.includes('mapper')) {
      return 'Transforms data from one format to another';
    }
    if (name.includes('input') || name.includes('form')) {
      return 'Collects user input and passes it downstream';
    }
    if (name.includes('button') || name.includes('trigger')) {
      return 'Triggers actions when clicked or activated';
    }
    if (name.includes('timer') || name.includes('interval')) {
      return 'Emits events at regular time intervals';
    }
    if (name.includes('fetch') || name.includes('api')) {
      return 'Fetches data from an external API or service';
    }
    if (name.includes('store') || name.includes('state')) {
      return 'Stores and manages application state';
    }
    if (name.includes('chart') || name.includes('graph')) {
      return 'Visualizes data as a chart or graph';
    }
    if (name.includes('list') || name.includes('table')) {
      return 'Displays data in a list or table format';
    }
    if (name.includes('text') || name.includes('label')) {
      return 'Displays text content';
    }
    if (name.includes('image') || name.includes('media')) {
      return 'Displays images or media content';
    }

    // Infer from port information
    const inputTypes = node.inputs.map(i => i.type).filter(t => t !== 'any');
    const outputTypes = node.outputs.map(o => o.type).filter(t => t !== 'any');

    if (inputTypes.length > 0 || outputTypes.length > 0) {
      const inputStr = inputTypes.length > 0 ? `${inputTypes.join(', ')}` : 'data';
      const outputStr = outputTypes.length > 0 ? `${outputTypes.join(', ')}` : 'processed data';

      if (isSource) {
        return `Produces ${outputStr} for downstream widgets`;
      }
      if (isSink) {
        return `Receives ${inputStr} and presents the final result`;
      }
      if (isMiddle) {
        return `Processes ${inputStr} and outputs ${outputStr}`;
      }
    }

    // Position-based fallback
    if (isSource) {
      return 'Entry point that initiates the data flow';
    }
    if (isSink) {
      return 'End point that receives and presents the final data';
    }
    if (isMiddle) {
      return 'Processes incoming data and passes results downstream';
    }

    return 'Participates in the data processing flow';
  }

  /**
   * Describe widget inputs in a human-readable way
   */
  private describeInputs(node: PipelineNodeContext): string {
    if (node.inputs.length === 0) {
      return 'No inputs - this is a source widget';
    }

    const descriptions = node.inputs.map(input => {
      const typeInfo = input.type && input.type !== 'any' ? ` (${input.type})` : '';
      const desc = input.description ? `: ${input.description}` : '';
      const connected = input.connected ? '' : ' [not connected]';
      return `${input.name}${typeInfo}${desc}${connected}`;
    });

    return `Receives: ${descriptions.join(', ')}`;
  }

  /**
   * Describe widget outputs in a human-readable way
   */
  private describeOutputs(node: PipelineNodeContext): string {
    if (node.outputs.length === 0) {
      return 'No outputs - this is a sink widget';
    }

    const descriptions = node.outputs.map(output => {
      const typeInfo = output.type && output.type !== 'any' ? ` (${output.type})` : '';
      const desc = output.description ? `: ${output.description}` : '';
      const connected = output.connected ? '' : ' [not connected]';
      return `${output.name}${typeInfo}${desc}${connected}`;
    });

    return `Produces: ${descriptions.join(', ')}`;
  }

  private generateFallbackDiagnosis(context: PipelineContext): PipelineIssueExplanation[] {
    return context.issues.map(issue => ({
      issue,
      explanation: this.getIssueExplanation(issue),
      fix: {
        description: issue.suggestion || 'Review the pipeline configuration',
        type: this.getFixType(issue),
        details: this.getFixDetails(issue),
      },
    }));
  }

  // =============================================================================
  // HELPERS
  // =============================================================================

  private traceDataFlow(context: PipelineContext): string[] {
    const flow: string[] = [];

    // Find entry points (nodes with no incoming connections)
    const entryNodes = context.nodes.filter(node =>
      !context.connections.some(c => c.to.nodeId === node.id)
    );

    if (entryNodes.length === 0 && context.nodes.length > 0) {
      flow.push('Data flows in a cycle or through interconnected widgets');
      return flow;
    }

    // Simple BFS to trace flow
    const visited = new Set<string>();
    const queue = [...entryNodes];
    let step = 1;

    while (queue.length > 0) {
      const node = queue.shift()!;
      if (visited.has(node.id)) continue;
      visited.add(node.id);

      const outgoing = context.connections.filter(c => c.from.nodeId === node.id);

      if (outgoing.length === 0) {
        // This is a sink node - describe what it does with the data
        const role = this.inferWidgetRole(node, context);
        flow.push(`Step ${step}: "${node.label}" ${role.toLowerCase().startsWith('receives') || role.toLowerCase().startsWith('displays') || role.toLowerCase().startsWith('renders') ? role.toLowerCase() : 'receives data and ' + role.toLowerCase()}`);
      } else {
        // Describe what data is being sent
        const dataDescriptions = outgoing.map(conn => {
          const portType = conn.from.portType && conn.from.portType !== 'any' ? conn.from.portType : null;
          const portName = conn.from.portName;
          const targetLabel = conn.to.nodeLabel;

          if (portType) {
            return `sends ${portType} (via "${portName}") to "${targetLabel}"`;
          } else {
            return `sends "${portName}" output to "${targetLabel}"`;
          }
        });

        // Group if multiple targets
        if (dataDescriptions.length === 1) {
          flow.push(`Step ${step}: "${node.label}" ${dataDescriptions[0]}`);
        } else {
          flow.push(`Step ${step}: "${node.label}" distributes data:`);
          for (const desc of dataDescriptions) {
            flow.push(`  • ${desc}`);
          }
        }

        for (const conn of outgoing) {
          const targetNode = context.nodes.find(n => n.id === conn.to.nodeId);
          if (targetNode && !visited.has(targetNode.id)) {
            queue.push(targetNode);
          }
        }
      }
      step++;
    }

    return flow;
  }

  private getConnectionSummary(node: PipelineNodeContext, context: PipelineContext): string {
    const incoming = context.connections.filter(c => c.to.nodeId === node.id);
    const outgoing = context.connections.filter(c => c.from.nodeId === node.id);

    const parts: string[] = [];

    if (incoming.length > 0) {
      parts.push(`Receives from: ${incoming.map(c => c.from.nodeLabel).join(', ')}`);
    }
    if (outgoing.length > 0) {
      parts.push(`Sends to: ${outgoing.map(c => c.to.nodeLabel).join(', ')}`);
    }
    if (parts.length === 0) {
      parts.push('Not connected to other widgets');
    }

    return parts.join('. ');
  }

  private getFixType(issue: PipelineIssue): 'code' | 'connection' | 'manifest' | 'structure' {
    switch (issue.category) {
      case 'port':
      case 'manifest':
        return 'manifest';
      case 'connection':
        return 'connection';
      default:
        return 'structure';
    }
  }

  private getIssueExplanation(issue: PipelineIssue): string {
    switch (issue.category) {
      case 'connection':
        return `The connection between widgets is not valid. ${issue.message}`;
      case 'manifest':
        return `There's a problem with the widget's configuration. ${issue.message}`;
      case 'port':
        return `A port referenced in a connection doesn't exist. ${issue.message}`;
      case 'structure':
        return `There's a structural issue with the pipeline. ${issue.message}`;
      default:
        return issue.message;
    }
  }

  private getFixDetails(issue: PipelineIssue): string | undefined {
    if (issue.category === 'port') {
      return `Add the missing port to the widget's manifest.json in the "inputs" or "outputs" section.`;
    }
    if (issue.category === 'manifest') {
      return `Ensure the widget has a valid manifest.json with all required fields.`;
    }
    return issue.suggestion;
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let instance: PipelineExplainerService | null = null;

export function getPipelineExplainerService(): PipelineExplainerService {
  if (!instance) {
    instance = new PipelineExplainerService();
  }
  return instance;
}

export default PipelineExplainerService;
