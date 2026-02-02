/**
 * StickerNest v2 - Pipeline Auto-Fix Service
 *
 * AI-powered service for automatically fixing pipeline issues detected during diagnosis.
 * Can add missing ports to manifests, regenerate missing manifests, and fix connection issues.
 *
 * Features:
 * - Add missing input/output ports to widget manifests
 * - Regenerate missing manifests for widgets
 * - Infer port types from connection context
 * - Update both drafts (DraftManager) and canvas widgets (metadata)
 */

import type { Pipeline, PipelineNode, WidgetInstance } from '../types/domain';
import type { WidgetManifest, WidgetInputSchema, WidgetOutputSchema } from '../types/manifest';
import type { PipelineIssue, PipelineIssueExplanation } from './PipelineExplainerService';
import { getDraftManager, type DraftWidget } from './DraftManager';

// =============================================================================
// TYPES
// =============================================================================

/** Result of an auto-fix operation */
export interface AutoFixResult {
  success: boolean;
  message: string;
  /** Updated manifest if applicable */
  updatedManifest?: WidgetManifest;
  /** Widget ID that was fixed */
  widgetId?: string;
  /** Type of fix applied */
  fixType?: 'add-port' | 'regenerate-manifest' | 'delete-connection';
  /** Any warnings or notes */
  warnings?: string[];
}

/** Request to fix a specific issue */
export interface FixIssueRequest {
  issue: PipelineIssue;
  pipeline: Pipeline;
  manifests: Map<string, WidgetManifest>;
  /** Canvas widgets for metadata updates */
  canvasWidgets?: Map<string, WidgetInstance>;
}

/** Port definition for creation */
interface PortDefinition {
  name: string;
  type: string;
  description?: string;
}

// =============================================================================
// SERVICE
// =============================================================================

export class PipelineAutoFixService {
  /**
   * Attempt to auto-fix a pipeline issue
   */
  async fixIssue(request: FixIssueRequest): Promise<AutoFixResult> {
    const { issue, pipeline, manifests, canvasWidgets } = request;

    switch (issue.category) {
      case 'manifest':
        return this.fixMissingManifest(issue, pipeline, manifests, canvasWidgets);

      case 'port':
        return this.fixMissingPort(issue, pipeline, manifests, canvasWidgets);

      case 'connection':
        // For connection issues, we typically need to delete the connection
        // rather than auto-fix it
        return {
          success: false,
          message: 'Connection issues require manual intervention. Consider deleting the invalid connection.',
          warnings: ['Auto-fix for connection issues is not yet implemented. Please delete the connection and recreate it.'],
        };

      case 'structure':
        return {
          success: false,
          message: 'Structural issues require manual intervention.',
          warnings: ['Auto-fix for structural issues is not yet implemented.'],
        };

      default:
        return {
          success: false,
          message: `Unknown issue category: ${issue.category}`,
        };
    }
  }

  /**
   * Fix a missing manifest by generating a default one
   */
  private async fixMissingManifest(
    issue: PipelineIssue,
    pipeline: Pipeline,
    manifests: Map<string, WidgetManifest>,
    canvasWidgets?: Map<string, WidgetInstance>
  ): Promise<AutoFixResult> {
    if (!issue.nodeId) {
      return {
        success: false,
        message: 'Cannot fix: no node ID provided in issue',
      };
    }

    const node = pipeline.nodes.find(n => n.id === issue.nodeId);
    if (!node) {
      return {
        success: false,
        message: `Cannot fix: node "${issue.nodeId}" not found in pipeline`,
      };
    }

    const widgetId = node.widgetInstanceId;
    if (!widgetId) {
      return {
        success: false,
        message: 'Cannot fix: node has no widget instance ID',
      };
    }

    // Analyze connections to infer required ports
    const { inputs, outputs } = this.inferPortsFromConnections(node, pipeline, manifests);

    // Create a default manifest
    const defaultManifest: WidgetManifest = {
      id: widgetId,
      name: node.label || widgetId,
      version: '1.0.0',
      entry: 'index.html',
      kind: '2d',
      capabilities: {
        draggable: true,
        resizable: true,
        rotatable: false,
      },
      inputs: this.portsToSchema(inputs),
      outputs: this.portsToSchema(outputs),
    };

    // Try to update the draft first
    const draftManager = getDraftManager();
    const allDrafts = draftManager.getAllDrafts();
    const draft = allDrafts.find(d => d.manifest.id === widgetId);

    if (draft) {
      const updatedDraft = draftManager.updateDraft(draft.id, {
        manifest: defaultManifest,
      });

      if (updatedDraft) {
        // Also update the in-memory manifests map
        manifests.set(widgetId, defaultManifest);

        return {
          success: true,
          message: `Generated default manifest for "${node.label || widgetId}" with ${inputs.length} inputs and ${outputs.length} outputs`,
          updatedManifest: defaultManifest,
          widgetId,
          fixType: 'regenerate-manifest',
        };
      }
    }

    // Try to update canvas widget metadata
    if (canvasWidgets) {
      const widget = canvasWidgets.get(widgetId);
      if (widget && widget.metadata?.generatedContent) {
        widget.metadata.generatedContent.manifest = defaultManifest;
        manifests.set(widgetId, defaultManifest);

        return {
          success: true,
          message: `Generated default manifest for "${node.label || widgetId}" with ${inputs.length} inputs and ${outputs.length} outputs`,
          updatedManifest: defaultManifest,
          widgetId,
          fixType: 'regenerate-manifest',
          warnings: ['Widget metadata updated in memory. Changes may not persist until saved.'],
        };
      }
    }

    // If no draft or canvas widget found, just update the manifests map
    manifests.set(widgetId, defaultManifest);

    return {
      success: true,
      message: `Generated default manifest for "${node.label || widgetId}" with ${inputs.length} inputs and ${outputs.length} outputs`,
      updatedManifest: defaultManifest,
      widgetId,
      fixType: 'regenerate-manifest',
      warnings: ['Manifest created in memory only. The widget may need to be regenerated for persistence.'],
    };
  }

  /**
   * Fix a missing port by adding it to the manifest
   */
  private async fixMissingPort(
    issue: PipelineIssue,
    pipeline: Pipeline,
    manifests: Map<string, WidgetManifest>,
    canvasWidgets?: Map<string, WidgetInstance>
  ): Promise<AutoFixResult> {
    if (!issue.nodeId) {
      return {
        success: false,
        message: 'Cannot fix: no node ID provided in issue',
      };
    }

    // Parse the issue message to extract port info
    const portInfo = this.parsePortFromIssueMessage(issue.message);
    if (!portInfo) {
      return {
        success: false,
        message: 'Cannot fix: unable to parse port information from issue message',
      };
    }

    const { portName, portDirection } = portInfo;

    const node = pipeline.nodes.find(n => n.id === issue.nodeId);
    if (!node) {
      return {
        success: false,
        message: `Cannot fix: node "${issue.nodeId}" not found in pipeline`,
      };
    }

    const widgetId = node.widgetInstanceId;
    if (!widgetId) {
      return {
        success: false,
        message: 'Cannot fix: node has no widget instance ID',
      };
    }

    let manifest = manifests.get(widgetId);
    if (!manifest) {
      // First, try to fix the missing manifest
      const manifestResult = await this.fixMissingManifest(issue, pipeline, manifests, canvasWidgets);
      if (!manifestResult.success) {
        return manifestResult;
      }
      manifest = manifests.get(widgetId);
      if (!manifest) {
        return {
          success: false,
          message: 'Cannot fix: failed to create manifest for widget',
        };
      }
    }

    // Infer the port type from connections
    const portType = this.inferPortType(portName, portDirection, node, pipeline, manifests);

    // Create the new port schema
    const newPortSchema: WidgetInputSchema | WidgetOutputSchema = {
      type: portType,
      description: `Auto-generated ${portDirection} port`,
    };

    // Update the manifest
    const updatedManifest: WidgetManifest = {
      ...manifest,
      inputs: { ...manifest.inputs },
      outputs: { ...manifest.outputs },
    };

    if (portDirection === 'input') {
      updatedManifest.inputs = {
        ...updatedManifest.inputs,
        [portName]: newPortSchema,
      };
    } else {
      updatedManifest.outputs = {
        ...updatedManifest.outputs,
        [portName]: newPortSchema,
      };
    }

    // Update the draft if exists
    const draftManager = getDraftManager();
    const allDrafts = draftManager.getAllDrafts();
    const draft = allDrafts.find(d => d.manifest.id === widgetId);

    if (draft) {
      const updatedDraft = draftManager.updateDraft(draft.id, {
        manifest: updatedManifest,
      });

      if (updatedDraft) {
        manifests.set(widgetId, updatedManifest);

        return {
          success: true,
          message: `Added ${portDirection} port "${portName}" (type: ${portType}) to "${node.label || widgetId}"`,
          updatedManifest,
          widgetId,
          fixType: 'add-port',
        };
      }
    }

    // Try to update canvas widget metadata
    if (canvasWidgets) {
      const widget = canvasWidgets.get(widgetId);
      if (widget && widget.metadata?.generatedContent) {
        widget.metadata.generatedContent.manifest = updatedManifest;
        manifests.set(widgetId, updatedManifest);

        return {
          success: true,
          message: `Added ${portDirection} port "${portName}" (type: ${portType}) to "${node.label || widgetId}"`,
          updatedManifest,
          widgetId,
          fixType: 'add-port',
          warnings: ['Widget metadata updated in memory. Changes may not persist until saved.'],
        };
      }
    }

    // Just update the manifests map
    manifests.set(widgetId, updatedManifest);

    return {
      success: true,
      message: `Added ${portDirection} port "${portName}" (type: ${portType}) to "${node.label || widgetId}"`,
      updatedManifest,
      widgetId,
      fixType: 'add-port',
      warnings: ['Manifest updated in memory only. The widget may need to be regenerated for persistence.'],
    };
  }

  /**
   * Parse port information from an issue message
   */
  private parsePortFromIssueMessage(message: string): { portName: string; portDirection: 'input' | 'output' } | null {
    // Match patterns like:
    // 'Output port "data.changed" not found on "notification"'
    // 'Input port "value" not found on "counter"'
    const outputMatch = message.match(/Output port "([^"]+)" not found/);
    if (outputMatch) {
      return { portName: outputMatch[1], portDirection: 'output' };
    }

    const inputMatch = message.match(/Input port "([^"]+)" not found/);
    if (inputMatch) {
      return { portName: inputMatch[1], portDirection: 'input' };
    }

    return null;
  }

  /**
   * Infer port type from connections and context
   */
  private inferPortType(
    portName: string,
    direction: 'input' | 'output',
    node: PipelineNode,
    pipeline: Pipeline,
    manifests: Map<string, WidgetManifest>
  ): string {
    // Try to find the corresponding connection to infer type
    for (const conn of pipeline.connections) {
      if (direction === 'output' && conn.from.nodeId === node.id && conn.from.portName === portName) {
        // Check what the target expects
        const targetNode = pipeline.nodes.find(n => n.id === conn.to.nodeId);
        if (targetNode?.widgetInstanceId) {
          const targetManifest = manifests.get(targetNode.widgetInstanceId);
          const targetPort = targetManifest?.inputs?.[conn.to.portName];
          if (targetPort?.type) {
            return targetPort.type;
          }
        }
      }

      if (direction === 'input' && conn.to.nodeId === node.id && conn.to.portName === portName) {
        // Check what the source provides
        const sourceNode = pipeline.nodes.find(n => n.id === conn.from.nodeId);
        if (sourceNode?.widgetInstanceId) {
          const sourceManifest = manifests.get(sourceNode.widgetInstanceId);
          const sourcePort = sourceManifest?.outputs?.[conn.from.portName];
          if (sourcePort?.type) {
            return sourcePort.type;
          }
        }
      }
    }

    // Infer type from port name patterns
    const lowerName = portName.toLowerCase();

    if (lowerName.includes('click') || lowerName.includes('change') || lowerName.includes('submit') || lowerName.includes('event')) {
      return 'event';
    }
    if (lowerName.includes('count') || lowerName.includes('value') || lowerName.includes('number') || lowerName.includes('amount')) {
      return 'number';
    }
    if (lowerName.includes('text') || lowerName.includes('label') || lowerName.includes('message') || lowerName.includes('string')) {
      return 'string';
    }
    if (lowerName.includes('enabled') || lowerName.includes('visible') || lowerName.includes('active') || lowerName.includes('bool')) {
      return 'boolean';
    }
    if (lowerName.includes('data') || lowerName.includes('items') || lowerName.includes('list') || lowerName.includes('array')) {
      return 'array';
    }
    if (lowerName.includes('config') || lowerName.includes('options') || lowerName.includes('settings') || lowerName.includes('object')) {
      return 'object';
    }

    // Default to 'any' for flexibility
    return 'any';
  }

  /**
   * Infer required ports from existing connections
   */
  private inferPortsFromConnections(
    node: PipelineNode,
    pipeline: Pipeline,
    manifests: Map<string, WidgetManifest>
  ): { inputs: PortDefinition[]; outputs: PortDefinition[] } {
    const inputs: PortDefinition[] = [];
    const outputs: PortDefinition[] = [];
    const seenInputs = new Set<string>();
    const seenOutputs = new Set<string>();

    for (const conn of pipeline.connections) {
      // This node is the source (needs output port)
      if (conn.from.nodeId === node.id && !seenOutputs.has(conn.from.portName)) {
        seenOutputs.add(conn.from.portName);
        const type = this.inferPortType(conn.from.portName, 'output', node, pipeline, manifests);
        outputs.push({
          name: conn.from.portName,
          type,
          description: 'Auto-inferred from pipeline connections',
        });
      }

      // This node is the target (needs input port)
      if (conn.to.nodeId === node.id && !seenInputs.has(conn.to.portName)) {
        seenInputs.add(conn.to.portName);
        const type = this.inferPortType(conn.to.portName, 'input', node, pipeline, manifests);
        inputs.push({
          name: conn.to.portName,
          type,
          description: 'Auto-inferred from pipeline connections',
        });
      }
    }

    return { inputs, outputs };
  }

  /**
   * Convert port definitions to manifest schema format
   */
  private portsToSchema(ports: PortDefinition[]): Record<string, WidgetInputSchema | WidgetOutputSchema> {
    const schema: Record<string, WidgetInputSchema | WidgetOutputSchema> = {};
    for (const port of ports) {
      schema[port.name] = {
        type: port.type,
        description: port.description,
      };
    }
    return schema;
  }

  /**
   * Fix all issues in a batch
   */
  async fixAllIssues(
    issues: PipelineIssue[],
    pipeline: Pipeline,
    manifests: Map<string, WidgetManifest>,
    canvasWidgets?: Map<string, WidgetInstance>
  ): Promise<{ results: AutoFixResult[]; successCount: number; failureCount: number }> {
    const results: AutoFixResult[] = [];
    let successCount = 0;
    let failureCount = 0;

    // Sort issues to fix manifests first, then ports
    const sortedIssues = [...issues].sort((a, b) => {
      if (a.category === 'manifest' && b.category !== 'manifest') return -1;
      if (a.category !== 'manifest' && b.category === 'manifest') return 1;
      return 0;
    });

    for (const issue of sortedIssues) {
      const result = await this.fixIssue({
        issue,
        pipeline,
        manifests,
        canvasWidgets,
      });

      results.push(result);

      if (result.success) {
        successCount++;
      } else {
        failureCount++;
      }
    }

    return { results, successCount, failureCount };
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let instance: PipelineAutoFixService | null = null;

export function getPipelineAutoFixService(): PipelineAutoFixService {
  if (!instance) {
    instance = new PipelineAutoFixService();
  }
  return instance;
}
