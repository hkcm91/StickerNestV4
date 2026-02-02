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
   */
  serializePipelineContext(
    pipeline: Pipeline,
    manifests: Map<string, WidgetManifest>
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

    return {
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
    // Generate a basic explanation from the context
    const dataFlow = this.traceDataFlow(context);

    return {
      summary: context.nodes.length === 0
        ? 'This pipeline has no widgets yet. Add widgets to start building your data flow.'
        : `This pipeline connects ${context.nodes.length} widget(s) to process and transform data.`,
      dataFlow,
      widgetExplanations: context.nodes.map(node => ({
        nodeId: node.id,
        widgetName: node.label,
        role: node.description || 'Processes data in the pipeline',
        inputs: node.inputs.length > 0
          ? `Receives: ${node.inputs.map(i => `${i.name} (${i.type})`).join(', ')}`
          : 'No inputs defined',
        outputs: node.outputs.length > 0
          ? `Produces: ${node.outputs.map(o => `${o.name} (${o.type})`).join(', ')}`
          : 'No outputs defined',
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
        flow.push(`Step ${step}: "${node.label}" receives data and produces final output`);
      } else {
        const targets = outgoing.map(c => c.to.nodeLabel).join(', ');
        flow.push(`Step ${step}: "${node.label}" sends data to ${targets}`);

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
