/**
 * StickerNest Widget Lab - AI Assistant Panel
 *
 * A conversational AI assistant that understands the widget hierarchy context.
 * Features:
 * - Chat interface for natural language interaction
 * - Hierarchy context awareness (selected nodes, planned widgets)
 * - Suggestions based on current context
 * - Direct generation triggers
 * - Pipeline planning assistance
 * - Pipeline explanation and diagnosis (AI-powered)
 * - Blueprint suggestions for pipeline improvements
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { SNIcon } from '../../../shared-ui/SNIcon';
import { theme } from '../../theme';
import type { WidgetLabSession, PlannedNode, PlannedNodeCategory } from '../../../types/widgetLabExtended';
import type { WidgetInstance, Pipeline } from '../../../types/domain';
import type { WidgetManifest } from '../../../types/manifest';
import { getWidgetLabService } from '../../../services/WidgetLabService';
import {
  getPipelineExplainerService,
  type PipelineExplanation,
  type PipelineIssueExplanation,
  type PipelineSuggestion,
  type SuggestionBlueprint,
  type PipelineContext,
  type PipelineIssue,
} from '../../../ai/PipelineExplainerService';
import {
  getPipelineAutoFixService,
  type AutoFixResult,
} from '../../../ai/PipelineAutoFixService';
import { ApiSettingsPanel } from '../ApiSettingsPanel';
import { useSecureApiKeyStore } from '../../../state/useSecureApiKeyStore';

// =============================================================================
// TYPES
// =============================================================================

export interface AIAssistantPanelProps {
  session: WidgetLabSession;
  widgetsMap: Map<string, WidgetInstance> | null;
  selectedWidgetId: string | null;
  selectedPlannedNode: PlannedNode | null;
  onAddPlannedChild: (parentId: string | null) => void;
  onGeneratePlannedNode: (nodeId: string) => void;
  onUpdatePlannedNode: (nodeId: string, updates: Partial<PlannedNode>) => void;
  onGenerateAll: () => void;
  /** Current pipeline for explanation features */
  pipeline?: Pipeline | null;
  /** Widget manifests for pipeline analysis */
  manifests?: Map<string, WidgetManifest>;
  /** Callback to apply a blueprint suggestion (handles add-widget, add-connection, modify-widget) */
  onApplyBlueprint?: (suggestion: PipelineSuggestion) => void;
  /** Callback when AI suggests adding a widget with prompt and optional ports */
  onSuggestWidget?: (prompt: string, ports?: { inputs?: any[]; outputs?: any[] }) => void;
  /** Callback to open code editor for a widget */
  onEditWidgetCode?: (widgetId: string) => void;
  /** Callback to view version history for a widget */
  onViewVersionHistory?: (widgetId: string) => void;
  /** Callback when a node ID is clicked (for navigation) */
  onNodeClick?: (nodeId: string) => void;
  /** Callback when an issue is auto-fixed (to refresh state) */
  onIssueFixed?: (result: AutoFixResult) => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  context?: HierarchyContext;
  actions?: SuggestedAction[];
  /** Pipeline explanation data */
  pipelineExplanation?: PipelineExplanation;
  /** Pipeline issues with fixes */
  pipelineIssues?: PipelineIssueExplanation[];
  /** Pipeline improvement suggestions */
  pipelineSuggestions?: PipelineSuggestion[];
  /** Pipeline strengths analysis */
  pipelineStrengths?: PipelineStrengthAnalysis;
  /** Message type for special rendering */
  messageType?: 'text' | 'pipeline-explanation' | 'pipeline-diagnosis' | 'pipeline-suggestions' | 'pipeline-strengths';
}

interface HierarchyContext {
  selectedWidget?: { id: string; name: string; type: string };
  selectedPlanned?: { id: string; name: string; status: string };
  plannedCount: number;
  readyToGenerate: number;
  canvasWidgetCount: number;
  /** Pipeline context for explanation features */
  pipeline?: {
    id: string;
    name: string;
    nodeCount: number;
    connectionCount: number;
    hasIssues: boolean;
  };
}

interface SuggestedAction {
  id: string;
  label: string;
  icon: string;
  action: () => void;
  disabled?: boolean;
}

/** Pipeline strength detected during analysis */
interface PipelineStrength {
  id: string;
  category: 'architecture' | 'connections' | 'widgets' | 'performance';
  title: string;
  description: string;
  affectedNodeIds?: string[];
}

/** Result of analyzing pipeline strengths */
interface PipelineStrengthAnalysis {
  strengths: PipelineStrength[];
  overallScore: number;
}

// =============================================================================
// COMPONENT
// =============================================================================

export const AIAssistantPanel: React.FC<AIAssistantPanelProps> = ({
  session,
  widgetsMap,
  selectedWidgetId,
  selectedPlannedNode,
  onAddPlannedChild,
  onGeneratePlannedNode,
  onUpdatePlannedNode,
  onGenerateAll,
  pipeline,
  manifests,
  onApplyBlueprint,
  onSuggestWidget,
  onEditWidgetCode,
  onViewVersionHistory,
  onNodeClick,
  onIssueFixed,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: "Hi! I'm your Widget Lab assistant. I can help you plan widgets, explain pipelines, and diagnose connection issues. What would you like to do?",
      timestamp: Date.now(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeTab, setActiveTab] = useState<'chat' | 'pipeline'>('chat');
  const [showApiSettings, setShowApiSettings] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // API key store for settings
  const { keyStatus, hasKey } = useSecureApiKeyStore();
  const hasAnyKey = hasKey('anthropic') || hasKey('openai') || hasKey('replicate');
  const allKeysInvalid =
    keyStatus.anthropic === 'invalid' &&
    keyStatus.openai === 'invalid' &&
    keyStatus.replicate === 'invalid';

  // Pipeline explainer service
  const explainerService = getPipelineExplainerService();

  // Pipeline auto-fix service
  const autoFixService = getPipelineAutoFixService();

  // Handler for auto-fixing issues
  const handleFixIssue = useCallback(async (issue: PipelineIssue) => {
    if (!pipeline || !manifests) {
      setMessages(prev => [...prev, {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: 'Cannot fix issue: pipeline or manifests not available.',
        timestamp: Date.now(),
      }]);
      return;
    }

    setIsProcessing(true);
    setMessages(prev => [...prev, {
      id: `user-${Date.now()}`,
      role: 'user',
      content: `Fix: ${issue.message}`,
      timestamp: Date.now(),
    }]);

    try {
      const result = await autoFixService.fixIssue({
        issue,
        pipeline,
        manifests,
        canvasWidgets: widgetsMap || undefined,
      });

      if (result.success) {
        setMessages(prev => [...prev, {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: `✓ ${result.message}${result.warnings?.length ? `\n\nNote: ${result.warnings.join(', ')}` : ''}`,
          timestamp: Date.now(),
        }]);

        // Notify parent component to refresh state
        if (onIssueFixed) {
          onIssueFixed(result);
        }
      } else {
        setMessages(prev => [...prev, {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: `Could not auto-fix: ${result.message}${result.warnings?.length ? `\n\nDetails: ${result.warnings.join(', ')}` : ''}`,
          timestamp: Date.now(),
        }]);
      }
    } catch (error) {
      console.error('[AIAssistantPanel] Auto-fix failed:', error);
      setMessages(prev => [...prev, {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: 'An error occurred while attempting to fix the issue. Please try manually.',
        timestamp: Date.now(),
      }]);
    } finally {
      setIsProcessing(false);
    }
  }, [pipeline, manifests, widgetsMap, autoFixService, onIssueFixed]);

  // Build current context
  const context = useCallback((): HierarchyContext => {
    const plannedNodes = Array.from(session.plannedNodes.nodes.values());
    const readyNodes = plannedNodes.filter(p => p.status === 'described');

    let selectedWidget: HierarchyContext['selectedWidget'];
    if (selectedWidgetId && widgetsMap) {
      const widget = widgetsMap.get(selectedWidgetId);
      if (widget) {
        selectedWidget = {
          id: widget.id,
          name: widget.name || 'Unnamed Widget',
          type: widget.widgetDefId || 'unknown',
        };
      }
    }

    let selectedPlanned: HierarchyContext['selectedPlanned'];
    if (selectedPlannedNode) {
      selectedPlanned = {
        id: selectedPlannedNode.id,
        name: selectedPlannedNode.name,
        status: selectedPlannedNode.status,
      };
    }

    // Build pipeline context if available
    let pipelineContext: HierarchyContext['pipeline'];
    if (pipeline) {
      const ctx = manifests
        ? explainerService.serializePipelineContext(pipeline, manifests)
        : null;
      pipelineContext = {
        id: pipeline.id,
        name: pipeline.name,
        nodeCount: pipeline.nodes.length,
        connectionCount: pipeline.connections.length,
        hasIssues: ctx ? ctx.issues.length > 0 : false,
      };
    }

    return {
      selectedWidget,
      selectedPlanned,
      plannedCount: plannedNodes.length,
      readyToGenerate: readyNodes.length,
      canvasWidgetCount: widgetsMap?.size || 0,
      pipeline: pipelineContext,
    };
  }, [session.plannedNodes.nodes, selectedWidgetId, selectedPlannedNode, widgetsMap, pipeline, manifests, explainerService]);

  // =============================================================================
  // PIPELINE EXPLANATION HANDLERS
  // =============================================================================

  const handleExplainPipeline = useCallback(async () => {
    if (!pipeline || !manifests) {
      setMessages(prev => [...prev, {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: 'No pipeline is currently loaded. Create some widgets and connections first, then I can explain how they work together.',
        timestamp: Date.now(),
      }]);
      return;
    }

    setIsProcessing(true);
    setMessages(prev => [...prev, {
      id: `user-${Date.now()}`,
      role: 'user',
      content: 'Explain what this pipeline does',
      timestamp: Date.now(),
    }]);

    try {
      const explanation = await explainerService.explainPipeline({
        pipeline,
        manifests,
        includeFixes: true,
        includeSuggestions: true,
      });

      const assistantMsg: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: explanation.summary,
        timestamp: Date.now(),
        messageType: 'pipeline-explanation',
        pipelineExplanation: explanation,
        pipelineSuggestions: explanation.suggestions,
      };

      setMessages(prev => [...prev, assistantMsg]);
    } catch (error) {
      console.error('[AIAssistantPanel] Pipeline explanation failed:', error);
      setMessages(prev => [...prev, {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: 'I encountered an error while analyzing the pipeline. Please try again.',
        timestamp: Date.now(),
      }]);
    } finally {
      setIsProcessing(false);
    }
  }, [pipeline, manifests, explainerService]);

  const handleDiagnosePipeline = useCallback(async (errorMessage?: string) => {
    if (!pipeline || !manifests) {
      setMessages(prev => [...prev, {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: 'No pipeline to diagnose. Load or create a pipeline first.',
        timestamp: Date.now(),
      }]);
      return;
    }

    setIsProcessing(true);
    setMessages(prev => [...prev, {
      id: `user-${Date.now()}`,
      role: 'user',
      content: errorMessage ? `Why isn't this working? Error: ${errorMessage}` : 'What\'s wrong with this pipeline?',
      timestamp: Date.now(),
    }]);

    try {
      const issues = await explainerService.diagnosePipeline({
        pipeline,
        manifests,
        errorMessage,
      });

      if (issues.length === 0) {
        setMessages(prev => [...prev, {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: 'I didn\'t find any issues with your pipeline. All connections look valid and the widgets are properly configured. If something still isn\'t working, try describing the specific behavior you\'re seeing.',
          timestamp: Date.now(),
        }]);
      } else {
        const assistantMsg: ChatMessage = {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: `I found ${issues.length} issue${issues.length > 1 ? 's' : ''} that might be causing problems:`,
          timestamp: Date.now(),
          messageType: 'pipeline-diagnosis',
          pipelineIssues: issues,
        };
        setMessages(prev => [...prev, assistantMsg]);
      }
    } catch (error) {
      console.error('[AIAssistantPanel] Pipeline diagnosis failed:', error);
      setMessages(prev => [...prev, {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: 'I encountered an error while diagnosing the pipeline. Please try again.',
        timestamp: Date.now(),
      }]);
    } finally {
      setIsProcessing(false);
    }
  }, [pipeline, manifests, explainerService]);

  const handleSuggestImprovements = useCallback(async (userGoal?: string) => {
    if (!pipeline || !manifests) {
      setMessages(prev => [...prev, {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: 'No pipeline to improve. Create some widgets first.',
        timestamp: Date.now(),
      }]);
      return;
    }

    setIsProcessing(true);
    setMessages(prev => [...prev, {
      id: `user-${Date.now()}`,
      role: 'user',
      content: userGoal || 'How can I improve this pipeline?',
      timestamp: Date.now(),
    }]);

    try {
      const suggestions = await explainerService.suggestImprovements(pipeline, manifests, userGoal);

      if (suggestions.length === 0) {
        setMessages(prev => [...prev, {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: 'Your pipeline looks good! I don\'t have any specific improvements to suggest right now. If you have a specific goal in mind, let me know and I can provide more targeted suggestions.',
          timestamp: Date.now(),
        }]);
      } else {
        const assistantMsg: ChatMessage = {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: `Here are ${suggestions.length} suggestion${suggestions.length > 1 ? 's' : ''} to enhance your pipeline:`,
          timestamp: Date.now(),
          messageType: 'pipeline-suggestions',
          pipelineSuggestions: suggestions,
        };
        setMessages(prev => [...prev, assistantMsg]);
      }
    } catch (error) {
      console.error('[AIAssistantPanel] Suggestion generation failed:', error);
      setMessages(prev => [...prev, {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: 'I encountered an error while generating suggestions. Please try again.',
        timestamp: Date.now(),
      }]);
    } finally {
      setIsProcessing(false);
    }
  }, [pipeline, manifests, explainerService]);

  /**
   * Analyze what's working well in the pipeline
   */
  const handleAnalyzeStrengths = useCallback(async () => {
    if (!pipeline || !manifests) {
      setMessages(prev => [...prev, {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: 'No pipeline to analyze. Create some widgets and connections first.',
        timestamp: Date.now(),
      }]);
      return;
    }

    setIsProcessing(true);
    setMessages(prev => [...prev, {
      id: `user-${Date.now()}`,
      role: 'user',
      content: 'What works well in this pipeline?',
      timestamp: Date.now(),
    }]);

    try {
      // Analyze the pipeline for strengths
      const context = explainerService.serializePipelineContext(pipeline, manifests);
      const strengths = analyzePipelineStrengths(context);

      if (strengths.strengths.length === 0) {
        setMessages(prev => [...prev, {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: 'Your pipeline is just getting started. Add more widgets and connections to see what patterns emerge.',
          timestamp: Date.now(),
        }]);
      } else {
        const assistantMsg: ChatMessage = {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: `I found ${strengths.strengths.length} strength${strengths.strengths.length > 1 ? 's' : ''} in your pipeline (score: ${strengths.overallScore}/100):`,
          timestamp: Date.now(),
          messageType: 'pipeline-strengths',
          pipelineStrengths: strengths,
        };
        setMessages(prev => [...prev, assistantMsg]);
      }
    } catch (error) {
      console.error('[AIAssistantPanel] Strength analysis failed:', error);
      setMessages(prev => [...prev, {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: 'I encountered an error while analyzing the pipeline. Please try again.',
        timestamp: Date.now(),
      }]);
    } finally {
      setIsProcessing(false);
    }
  }, [pipeline, manifests, explainerService]);

  /**
   * Show selected widget code in editor (placeholder for now)
   */
  const handleEditWidgetCode = useCallback(() => {
    if (!selectedWidgetId) {
      setMessages(prev => [...prev, {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: 'No widget selected. Select a widget first to view or edit its code.',
        timestamp: Date.now(),
      }]);
      return;
    }

    const widget = widgetsMap?.get(selectedWidgetId);
    const widgetName = widget?.name || 'Selected Widget';

    if (onEditWidgetCode) {
      onEditWidgetCode(selectedWidgetId);
      setMessages(prev => [...prev, {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: `Opening code editor for "${widgetName}". You can modify the widget code and see changes in real-time.`,
        timestamp: Date.now(),
      }]);
    } else {
      // Placeholder message when callback not provided
      const manifest = manifests?.get(selectedWidgetId);
      setMessages(prev => [...prev, {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: `Widget "${widgetName}" (${manifest?.version || 'v1.0.0'})

**Entry Point:** ${manifest?.entry || 'index.tsx'}
**Kind:** ${manifest?.kind || 'interactive'}

To edit this widget's code, open it in the Widget Lab code editor. The code editor allows you to:
- Modify the widget's React component
- Update the manifest (inputs/outputs)
- Test changes in real-time

${manifest?.description ? `**Description:** ${manifest.description}` : ''}`,
        timestamp: Date.now(),
      }]);
    }
  }, [selectedWidgetId, widgetsMap, manifests, onEditWidgetCode]);

  /**
   * Show version history for selected widget
   */
  const handleViewVersionHistory = useCallback(() => {
    if (!selectedWidgetId) {
      setMessages(prev => [...prev, {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: 'No widget selected. Select a widget to view its version history.',
        timestamp: Date.now(),
      }]);
      return;
    }

    const widget = widgetsMap?.get(selectedWidgetId);
    const manifest = manifests?.get(selectedWidgetId);
    const widgetName = widget?.name || manifest?.name || 'Selected Widget';
    const version = manifest?.version || widget?.version || '1.0.0';

    if (onViewVersionHistory) {
      onViewVersionHistory(selectedWidgetId);
    }

    // Display version info message
    setMessages(prev => [...prev, {
      id: `assistant-${Date.now()}`,
      role: 'assistant',
      content: `**Version History for "${widgetName}"**

**Current Version:** ${version}

Version history allows you to:
- See all previous versions of this widget
- Compare changes between versions
- Rollback to a previous version if needed
- Track who made changes and when

${manifest?.migrations ? `This widget has ${Object.keys(manifest.migrations).length} migration rule(s) defined for upgrading between versions.` : 'No migration rules defined yet.'}`,
      timestamp: Date.now(),
    }]);
  }, [selectedWidgetId, widgetsMap, manifests, onViewVersionHistory]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Generate suggested actions based on context
  const getSuggestedActions = useCallback((): SuggestedAction[] => {
    const ctx = context();
    const actions: SuggestedAction[] = [];

    // Pipeline actions (prioritized when pipeline exists)
    if (ctx.pipeline && ctx.pipeline.nodeCount > 0) {
      actions.push({
        id: 'explain-pipeline',
        label: 'Explain Pipeline',
        icon: 'messageCircle',
        action: handleExplainPipeline,
      });

      // Add "What works well?" action
      actions.push({
        id: 'analyze-strengths',
        label: 'What works well?',
        icon: 'checkCircle',
        action: handleAnalyzeStrengths,
      });

      if (ctx.pipeline.hasIssues) {
        actions.push({
          id: 'diagnose-pipeline',
          label: 'Diagnose Issues',
          icon: 'alertTriangle',
          action: () => handleDiagnosePipeline(),
        });
      }

      actions.push({
        id: 'suggest-improvements',
        label: 'Suggest Improvements',
        icon: 'lightbulb',
        action: () => handleSuggestImprovements(),
      });
    }

    // If widget selected, show widget-specific actions
    if (ctx.selectedWidget) {
      actions.push({
        id: 'add-planned-child',
        label: `Add planned widget to ${ctx.selectedWidget.name}`,
        icon: 'plus',
        action: () => onAddPlannedChild(ctx.selectedWidget!.id),
      });

      // Edit widget code action
      actions.push({
        id: 'edit-widget-code',
        label: 'Edit widget code',
        icon: 'code',
        action: handleEditWidgetCode,
      });

      // View version history action
      actions.push({
        id: 'view-version-history',
        label: 'View version history',
        icon: 'gitBranch',
        action: handleViewVersionHistory,
      });
    }

    // If planned node selected and ready, suggest generate
    if (ctx.selectedPlanned && ctx.selectedPlanned.status === 'described') {
      actions.push({
        id: 'generate-selected',
        label: `Generate ${ctx.selectedPlanned.name}`,
        icon: 'sparkles',
        action: () => onGeneratePlannedNode(ctx.selectedPlanned!.id),
      });
    }

    // If multiple nodes ready, suggest batch generate
    if (ctx.readyToGenerate > 1) {
      actions.push({
        id: 'generate-all',
        label: `Generate all ${ctx.readyToGenerate} ready widgets`,
        icon: 'zap',
        action: onGenerateAll,
      });
    }

    // Always allow adding root planned node
    actions.push({
      id: 'add-root-planned',
      label: 'Plan a new root widget',
      icon: 'plusCircle',
      action: () => onAddPlannedChild(null),
    });

    return actions;
  }, [context, onAddPlannedChild, onGeneratePlannedNode, onGenerateAll, handleExplainPipeline, handleDiagnosePipeline, handleSuggestImprovements, handleAnalyzeStrengths, handleEditWidgetCode, handleViewVersionHistory]);

  // Process user message
  const processMessage = useCallback(async (userMessage: string) => {
    const ctx = context();
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: userMessage,
      timestamp: Date.now(),
      context: ctx,
    };

    setMessages(prev => [...prev, userMsg]);
    setIsProcessing(true);

    // Simulate AI processing
    await new Promise(resolve => setTimeout(resolve, 300));

    // Generate response based on context and message
    const response = generateResponse(userMessage, ctx, {
      onAddPlannedChild,
      onGeneratePlannedNode,
      onUpdatePlannedNode,
      onGenerateAll,
      selectedPlannedNode,
    });

    // Handle pipeline-specific intents
    if (response.pipelineIntent) {
      // Don't add intermediate message, just trigger the appropriate handler
      setIsProcessing(false);
      switch (response.pipelineIntent) {
        case 'explain':
          await handleExplainPipeline();
          break;
        case 'diagnose':
          await handleDiagnosePipeline(userMessage);
          break;
        case 'suggest':
          await handleSuggestImprovements(userMessage);
          break;
      }
      return;
    }

    const assistantMsg: ChatMessage = {
      id: `assistant-${Date.now()}`,
      role: 'assistant',
      content: response.content,
      timestamp: Date.now(),
      actions: response.actions,
    };

    setMessages(prev => [...prev, assistantMsg]);
    setIsProcessing(false);
  }, [context, onAddPlannedChild, onGeneratePlannedNode, onUpdatePlannedNode, onGenerateAll, selectedPlannedNode, handleExplainPipeline, handleDiagnosePipeline, handleSuggestImprovements]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isProcessing) return;

    processMessage(input.trim());
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const suggestedActions = getSuggestedActions();

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        background: theme.bg.primary,
        borderLeft: `1px solid ${theme.border}`,
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '12px 16px',
          borderBottom: `1px solid ${theme.border}`,
          background: theme.bg.secondary,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 32,
            height: 32,
            borderRadius: 8,
            background: 'linear-gradient(135deg, #8B5CF6 0%, #6366F1 100%)',
          }}
        >
          <SNIcon name="sparkles" size="sm" style={{ color: '#fff' }} />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 14, fontWeight: 600, color: theme.text.primary }}>
            AI Assistant
          </div>
          <div style={{ fontSize: 11, color: theme.text.tertiary }}>
            Hierarchy-aware widget generation
          </div>
        </div>
        {/* Settings Button */}
        <button
          onClick={() => setShowApiSettings(!showApiSettings)}
          style={{
            background: showApiSettings ? 'rgba(139, 92, 246, 0.15)' : 'transparent',
            border: showApiSettings ? '1px solid rgba(139, 92, 246, 0.5)' : `1px solid ${theme.border}`,
            borderRadius: '8px',
            padding: '6px 10px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            color: showApiSettings ? '#a78bfa' : theme.text.tertiary,
            fontSize: '11px',
            transition: 'all 0.15s',
          }}
          title="API Settings"
        >
          <SNIcon name="settings" size="xs" />
          {hasAnyKey && (
            <span
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                background: allKeysInvalid ? '#ef4444' : '#22c55e',
              }}
            />
          )}
        </button>
      </div>

      {/* API Settings Panel */}
      {showApiSettings && (
        <div style={{ padding: '12px 16px', borderBottom: `1px solid ${theme.border}` }}>
          <ApiSettingsPanel onClose={() => setShowApiSettings(false)} />
        </div>
      )}

      {/* API Key Warning */}
      {!hasAnyKey && !showApiSettings && (
        <div
          style={{
            margin: '0 16px',
            marginTop: '12px',
            padding: '10px 12px',
            background: 'rgba(245, 158, 11, 0.12)',
            borderRadius: '8px',
            border: '1px solid rgba(245, 158, 11, 0.25)',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
          }}
        >
          <SNIcon name="alertTriangle" size="xs" style={{ color: '#fcd34d' }} />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: '11px', color: '#fcd34d', fontWeight: 600 }}>
              No API Key
            </div>
            <div style={{ fontSize: '10px', color: 'rgba(252, 211, 77, 0.75)' }}>
              Add a key to generate widgets
            </div>
          </div>
          <button
            onClick={() => setShowApiSettings(true)}
            style={{
              padding: '6px 10px',
              background: 'linear-gradient(135deg, #f59e0b, #d97706)',
              border: 'none',
              borderRadius: '6px',
              color: 'white',
              fontSize: '10px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Add Key
          </button>
        </div>
      )}

      {/* Context Banner */}
      <ContextBanner context={context()} />

      {/* Messages */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        {messages.map(msg => (
          <MessageBubble
            key={msg.id}
            message={msg}
            onActionClick={(action) => action.action()}
            onApplyBlueprint={onApplyBlueprint}
            onNodeClick={onNodeClick}
            onFixIssue={handleFixIssue}
          />
        ))}
        {isProcessing && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div
              style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: theme.accentPurple,
                animation: 'pulse 1s ease-in-out infinite',
              }}
            />
            <span style={{ fontSize: 12, color: theme.text.tertiary }}>
              Thinking...
            </span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Actions */}
      {suggestedActions.length > 0 && (
        <div
          style={{
            padding: '8px 16px',
            borderTop: `1px solid ${theme.border}`,
            display: 'flex',
            flexWrap: 'wrap',
            gap: 6,
          }}
        >
          {suggestedActions.slice(0, 3).map(action => (
            <button
              key={action.id}
              onClick={action.action}
              disabled={action.disabled}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                padding: '4px 10px',
                background: theme.bg.tertiary,
                border: `1px solid ${theme.border}`,
                borderRadius: 12,
                fontSize: 11,
                color: theme.text.secondary,
                cursor: action.disabled ? 'not-allowed' : 'pointer',
                opacity: action.disabled ? 0.5 : 1,
                transition: 'all 0.15s',
              }}
              onMouseEnter={(e) => {
                if (!action.disabled) {
                  e.currentTarget.style.background = theme.accentPurpleMuted;
                  e.currentTarget.style.borderColor = theme.accentPurple;
                }
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = theme.bg.tertiary;
                e.currentTarget.style.borderColor = theme.border;
              }}
            >
              <SNIcon name={action.icon as any} size="xs" />
              {action.label}
            </button>
          ))}
        </div>
      )}

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        style={{
          padding: 16,
          borderTop: `1px solid ${theme.border}`,
          background: theme.bg.secondary,
        }}
      >
        <div
          style={{
            display: 'flex',
            gap: 8,
            alignItems: 'flex-end',
          }}
        >
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Describe a widget to create..."
            disabled={isProcessing}
            style={{
              flex: 1,
              minHeight: 40,
              maxHeight: 120,
              padding: '10px 12px',
              background: theme.bg.primary,
              border: `1px solid ${theme.border}`,
              borderRadius: 8,
              fontSize: 13,
              color: theme.text.primary,
              resize: 'none',
              outline: 'none',
            }}
            rows={1}
          />
          <button
            type="submit"
            disabled={!input.trim() || isProcessing}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 40,
              height: 40,
              padding: 0,
              background: input.trim()
                ? 'linear-gradient(135deg, #8B5CF6 0%, #6366F1 100%)'
                : theme.bg.tertiary,
              border: 'none',
              borderRadius: 8,
              color: input.trim() ? '#fff' : theme.text.tertiary,
              cursor: input.trim() ? 'pointer' : 'not-allowed',
              transition: 'all 0.15s',
            }}
          >
            <SNIcon name="send" size="sm" />
          </button>
        </div>
      </form>
    </div>
  );
};

// =============================================================================
// SUB-COMPONENTS
// =============================================================================

interface ContextBannerProps {
  context: HierarchyContext;
}

const ContextBanner: React.FC<ContextBannerProps> = ({ context }) => {
  const hasPipeline = context.pipeline && context.pipeline.nodeCount > 0;
  if (!context.selectedWidget && !context.selectedPlanned && context.plannedCount === 0 && !hasPipeline) {
    return null;
  }

  return (
    <div
      style={{
        padding: '8px 16px',
        background: 'rgba(139, 92, 246, 0.08)',
        borderBottom: `1px solid ${theme.border}`,
        fontSize: 11,
        color: theme.text.secondary,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        {/* Pipeline context */}
        {hasPipeline && (
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <SNIcon name="gitBranch" size="xs" style={{ color: theme.accent }} />
            <strong>{context.pipeline!.name}</strong>
            <span style={{
              padding: '1px 6px',
              borderRadius: 8,
              background: theme.bg.tertiary,
              fontSize: 10,
            }}>
              {context.pipeline!.nodeCount} nodes, {context.pipeline!.connectionCount} connections
            </span>
            {context.pipeline!.hasIssues && (
              <span style={{
                padding: '1px 6px',
                borderRadius: 8,
                background: 'rgba(239, 68, 68, 0.2)',
                color: theme.error,
                fontSize: 10,
              }}>
                has issues
              </span>
            )}
          </span>
        )}
        {context.selectedWidget && (
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <SNIcon name="widget" size="xs" style={{ color: theme.accentPurple }} />
            <strong>{context.selectedWidget.name}</strong>
          </span>
        )}
        {context.selectedPlanned && (
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <SNIcon name="plus" size="xs" style={{ color: theme.warning }} />
            <strong>{context.selectedPlanned.name}</strong>
            <span style={{
              padding: '1px 6px',
              borderRadius: 8,
              background: theme.bg.tertiary,
              fontSize: 10,
            }}>
              {context.selectedPlanned.status}
            </span>
          </span>
        )}
        {context.plannedCount > 0 && (
          <span>
            {context.plannedCount} planned
            {context.readyToGenerate > 0 && (
              <span style={{ color: theme.success }}> ({context.readyToGenerate} ready)</span>
            )}
          </span>
        )}
      </div>
    </div>
  );
};

interface MessageBubbleProps {
  message: ChatMessage;
  onActionClick: (action: SuggestedAction) => void;
  onApplyBlueprint?: (suggestion: PipelineSuggestion) => void;
  onNodeClick?: (nodeId: string) => void;
  onFixIssue?: (issue: PipelineIssue) => void;
}

const MessageBubble: React.FC<MessageBubbleProps> = ({ message, onActionClick, onApplyBlueprint, onNodeClick, onFixIssue }) => {
  const isUser = message.role === 'user';

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: isUser ? 'flex-end' : 'flex-start',
        gap: 4,
      }}
    >
      <div
        style={{
          maxWidth: '85%',
          padding: '10px 14px',
          borderRadius: 12,
          borderTopLeftRadius: isUser ? 12 : 4,
          borderTopRightRadius: isUser ? 4 : 12,
          background: isUser
            ? 'linear-gradient(135deg, #8B5CF6 0%, #6366F1 100%)'
            : theme.bg.secondary,
          color: isUser ? '#fff' : theme.text.primary,
          fontSize: 13,
          lineHeight: 1.5,
        }}
      >
        {message.content}
      </div>

      {/* Pipeline Explanation Rendering */}
      {message.pipelineExplanation && (
        <PipelineExplanationCard explanation={message.pipelineExplanation} />
      )}

      {/* Pipeline Issues Rendering */}
      {message.pipelineIssues && message.pipelineIssues.length > 0 && (
        <PipelineIssuesCard issues={message.pipelineIssues} onFixIssue={onFixIssue} />
      )}

      {/* Pipeline Suggestions Rendering */}
      {message.pipelineSuggestions && message.pipelineSuggestions.length > 0 && (
        <PipelineSuggestionsCard
          suggestions={message.pipelineSuggestions}
          onApplyBlueprint={onApplyBlueprint}
        />
      )}

      {/* Pipeline Strengths Rendering */}
      {message.pipelineStrengths && message.pipelineStrengths.strengths.length > 0 && (
        <PipelineStrengthsCard
          analysis={message.pipelineStrengths}
          onNodeClick={onNodeClick}
        />
      )}

      {/* Actions */}
      {message.actions && message.actions.length > 0 && (
        <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
          {message.actions.map(action => (
            <button
              key={action.id}
              onClick={() => onActionClick(action)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                padding: '6px 12px',
                background: theme.bg.tertiary,
                border: `1px solid ${theme.border}`,
                borderRadius: 8,
                fontSize: 12,
                color: theme.accentPurple,
                cursor: 'pointer',
                transition: 'all 0.15s',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = theme.accentPurpleMuted;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = theme.bg.tertiary;
              }}
            >
              <SNIcon name={action.icon as any} size="xs" />
              {action.label}
            </button>
          ))}
        </div>
      )}

      <span style={{ fontSize: 10, color: theme.text.tertiary }}>
        {new Date(message.timestamp).toLocaleTimeString()}
      </span>
    </div>
  );
};

// =============================================================================
// PIPELINE DISPLAY CARDS
// =============================================================================

interface PipelineExplanationCardProps {
  explanation: PipelineExplanation;
}

const PipelineExplanationCard: React.FC<PipelineExplanationCardProps> = ({ explanation }) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <div
      style={{
        maxWidth: '90%',
        marginTop: 8,
        padding: 12,
        background: theme.bg.tertiary,
        border: `1px solid ${theme.border}`,
        borderRadius: 8,
        fontSize: 12,
      }}
    >
      {/* Flow Description */}
      <div style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
          <SNIcon name="gitBranch" size="xs" style={{ color: theme.accent }} />
          <strong style={{ color: theme.text.primary }}>Data Flow</strong>
        </div>
        <ul style={{ color: theme.text.secondary, margin: 0, paddingLeft: 16, lineHeight: 1.5 }}>
          {explanation.dataFlow.map((step, idx) => (
            <li key={idx} style={{ marginBottom: 4 }}>{step}</li>
          ))}
        </ul>
      </div>

      {/* Widget Explanations (collapsible) */}
      <button
        onClick={() => setExpanded(!expanded)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          padding: '4px 8px',
          background: 'transparent',
          border: `1px solid ${theme.border}`,
          borderRadius: 4,
          fontSize: 11,
          color: theme.text.secondary,
          cursor: 'pointer',
          marginBottom: expanded ? 8 : 0,
        }}
      >
        <SNIcon name={expanded ? 'chevronDown' : 'chevronRight'} size="xs" />
        {explanation.widgetExplanations.length} widgets in pipeline
      </button>

      {expanded && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {explanation.widgetExplanations.map((widget, idx) => (
            <div
              key={widget.nodeId}
              style={{
                padding: 8,
                background: theme.bg.secondary,
                borderRadius: 6,
                borderLeft: `3px solid ${theme.accentPurple}`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                <span style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 16,
                  height: 16,
                  borderRadius: '50%',
                  background: theme.accentPurple,
                  color: '#fff',
                  fontSize: 10,
                  fontWeight: 600,
                }}>
                  {idx + 1}
                </span>
                <strong style={{ color: theme.text.primary, fontSize: 11 }}>
                  {widget.widgetName}
                </strong>
              </div>
              <p style={{ margin: 0, color: theme.text.secondary, fontSize: 11, lineHeight: 1.4 }}>
                {widget.role}
              </p>
              {widget.connectionSummary && (
                <p style={{ margin: '4px 0 0 0', color: theme.text.tertiary, fontSize: 10 }}>
                  {widget.connectionSummary}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

interface PipelineIssuesCardProps {
  issues: PipelineIssueExplanation[];
  onFixIssue?: (issue: PipelineIssue) => void;
}

/** Check if an issue can be auto-fixed */
const isAutoFixable = (issue: PipelineIssue): boolean => {
  // Auto-fixable issue categories
  if (issue.category === 'manifest') return true; // Missing manifest
  if (issue.category === 'port') return true; // Missing port
  return false;
};

const PipelineIssuesCard: React.FC<PipelineIssuesCardProps> = ({ issues, onFixIssue }) => {
  const [fixingIssueIndex, setFixingIssueIndex] = useState<number | null>(null);

  const handleFix = async (issue: PipelineIssue, index: number) => {
    if (!onFixIssue) return;
    setFixingIssueIndex(index);
    try {
      await onFixIssue(issue);
    } finally {
      setFixingIssueIndex(null);
    }
  };

  return (
    <div
      style={{
        maxWidth: '90%',
        marginTop: 8,
        padding: 12,
        background: 'rgba(239, 68, 68, 0.08)',
        border: `1px solid rgba(239, 68, 68, 0.3)`,
        borderRadius: 8,
        fontSize: 12,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
        <SNIcon name="alertTriangle" size="xs" style={{ color: theme.error }} />
        <strong style={{ color: theme.error }}>Issues Found</strong>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {issues.map((issueExplanation, idx) => {
          const canAutoFix = isAutoFixable(issueExplanation.issue);
          const isFixing = fixingIssueIndex === idx;

          return (
            <div
              key={idx}
              style={{
                padding: 10,
                background: theme.bg.secondary,
                borderRadius: 6,
                borderLeft: `3px solid ${
                  issueExplanation.issue.type === 'error' ? theme.error :
                  issueExplanation.issue.type === 'warning' ? theme.warning : theme.text.tertiary
                }`,
              }}
            >
              <div style={{ marginBottom: 6, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{
                  padding: '2px 6px',
                  borderRadius: 4,
                  background: issueExplanation.issue.type === 'error' ? 'rgba(239, 68, 68, 0.2)' :
                             issueExplanation.issue.type === 'warning' ? 'rgba(245, 158, 11, 0.2)' : theme.bg.tertiary,
                  color: issueExplanation.issue.type === 'error' ? theme.error :
                         issueExplanation.issue.type === 'warning' ? theme.warning : theme.text.secondary,
                  fontSize: 10,
                  fontWeight: 500,
                  textTransform: 'uppercase',
                }}>
                  {issueExplanation.issue.type}
                </span>
                {canAutoFix && onFixIssue && (
                  <button
                    onClick={() => handleFix(issueExplanation.issue, idx)}
                    disabled={isFixing}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '4px 10px',
                      background: isFixing ? theme.bg.tertiary : 'linear-gradient(135deg, #8B5CF6 0%, #6366F1 100%)',
                      border: 'none',
                      borderRadius: 4,
                      fontSize: 10,
                      fontWeight: 500,
                      color: '#fff',
                      cursor: isFixing ? 'wait' : 'pointer',
                      transition: 'all 0.15s',
                      opacity: isFixing ? 0.7 : 1,
                    }}
                  >
                    <SNIcon name={isFixing ? 'loading' : 'sparkles'} size="xs" />
                    {isFixing ? 'Fixing...' : 'Auto Fix'}
                  </button>
                )}
              </div>
              <p style={{ margin: '0 0 8px 0', color: theme.text.primary, fontWeight: 500 }}>
                {issueExplanation.issue.message}
              </p>
              <p style={{ margin: '0 0 8px 0', color: theme.text.secondary, fontSize: 11 }}>
                {issueExplanation.explanation}
              </p>
              <div style={{
                padding: 8,
                background: 'rgba(34, 197, 94, 0.1)',
                borderRadius: 4,
                borderLeft: `2px solid ${theme.success}`,
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 4 }}>
                  <SNIcon name="check" size="xs" style={{ color: theme.success }} />
                  <strong style={{ fontSize: 10, color: theme.success }}>HOW TO FIX ({issueExplanation.fix.type})</strong>
                </div>
                <p style={{ margin: 0, color: theme.text.secondary, fontSize: 11 }}>
                  {issueExplanation.fix.description}
                </p>
                {issueExplanation.fix.details && (
                  <pre style={{
                    margin: '4px 0 0 0',
                    padding: 6,
                    background: theme.bg.tertiary,
                    borderRadius: 4,
                    fontSize: 10,
                    color: theme.text.tertiary,
                    whiteSpace: 'pre-wrap',
                    overflow: 'auto',
                  }}>
                    {issueExplanation.fix.details}
                  </pre>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

interface PipelineSuggestionsCardProps {
  suggestions: PipelineSuggestion[];
  onApplyBlueprint?: (suggestion: PipelineSuggestion) => void;
}

/** Individual suggestion item with expandable code preview */
const SuggestionItem: React.FC<{
  suggestion: PipelineSuggestion;
  onApplyBlueprint?: (suggestion: PipelineSuggestion) => void;
}> = ({ suggestion, onApplyBlueprint }) => {
  const [codeExpanded, setCodeExpanded] = useState(false);
  const [isApplying, setIsApplying] = useState(false);

  const hasCodeChanges = suggestion.type === 'modify-widget' && suggestion.blueprint?.codeChanges;
  const hasBlueprint = !!suggestion.blueprint;

  const handleApply = async () => {
    if (!suggestion.blueprint || !onApplyBlueprint) return;
    setIsApplying(true);
    try {
      await onApplyBlueprint(suggestion);
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <div
      style={{
        padding: 10,
        background: theme.bg.secondary,
        borderRadius: 6,
      }}
    >
      {/* Header Row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6, flexWrap: 'wrap', gap: 4 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          {/* Type Badge */}
          <span style={{
            padding: '2px 6px',
            borderRadius: 4,
            background: suggestion.type === 'add-widget' ? 'rgba(139, 92, 246, 0.2)' :
                       suggestion.type === 'add-connection' ? 'rgba(59, 130, 246, 0.2)' :
                       suggestion.type === 'modify-widget' ? 'rgba(245, 158, 11, 0.2)' : theme.bg.tertiary,
            color: suggestion.type === 'add-widget' ? theme.accentPurple :
                   suggestion.type === 'add-connection' ? theme.accent :
                   suggestion.type === 'modify-widget' ? theme.warning : theme.text.secondary,
            fontSize: 10,
            fontWeight: 500,
          }}>
            {suggestion.type.replace(/-/g, ' ').toUpperCase()}
          </span>

          {/* Priority Badge */}
          <span style={{
            padding: '2px 6px',
            borderRadius: 4,
            background: suggestion.priority === 'high' ? 'rgba(239, 68, 68, 0.2)' :
                       suggestion.priority === 'medium' ? 'rgba(245, 158, 11, 0.2)' : theme.bg.tertiary,
            color: suggestion.priority === 'high' ? theme.error :
                   suggestion.priority === 'medium' ? theme.warning : theme.text.tertiary,
            fontSize: 9,
          }}>
            {suggestion.priority}
          </span>

          {/* Version Indicator (for modify-widget suggestions) */}
          {suggestion.type === 'modify-widget' && (
            <span style={{
              padding: '2px 6px',
              borderRadius: 4,
              background: 'rgba(99, 102, 241, 0.2)',
              color: theme.accent,
              fontSize: 9,
            }}>
              v1.x upgrade
            </span>
          )}
        </div>

        {/* Apply Button */}
        {onApplyBlueprint && hasBlueprint && (
          <button
            onClick={handleApply}
            disabled={isApplying}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              padding: '4px 8px',
              background: isApplying ? theme.bg.tertiary : 'linear-gradient(135deg, #8B5CF6 0%, #6366F1 100%)',
              border: 'none',
              borderRadius: 4,
              fontSize: 10,
              color: '#fff',
              cursor: isApplying ? 'not-allowed' : 'pointer',
              fontWeight: 500,
              opacity: isApplying ? 0.7 : 1,
            }}
          >
            <SNIcon name="plus" size="xs" spin={isApplying} />
            {isApplying ? 'Applying...' : 'Apply'}
          </button>
        )}
      </div>

      {/* Title */}
      <p style={{ margin: '0 0 6px 0', color: theme.text.primary, fontWeight: 500 }}>
        {suggestion.title}
      </p>

      {/* Description */}
      <p style={{ margin: 0, color: theme.text.secondary, fontSize: 11 }}>
        {suggestion.description}
      </p>

      {/* Code Preview Toggle (for modify-widget suggestions) */}
      {hasCodeChanges && (
        <button
          onClick={() => setCodeExpanded(!codeExpanded)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            padding: '4px 8px',
            background: 'transparent',
            border: `1px solid ${theme.border}`,
            borderRadius: 4,
            fontSize: 10,
            color: theme.text.secondary,
            cursor: 'pointer',
            marginTop: 8,
          }}
        >
          <SNIcon name={codeExpanded ? 'chevronDown' : 'chevronRight'} size="xs" />
          <SNIcon name="code" size="xs" />
          {codeExpanded ? 'Hide code changes' : 'Show code changes'}
        </button>
      )}

      {/* Collapsible Code Preview */}
      {codeExpanded && hasCodeChanges && (
        <div style={{ marginTop: 8 }}>
          <div
            style={{
              padding: 8,
              background: theme.bg.tertiary,
              borderRadius: 4,
              borderLeft: `3px solid ${theme.warning}`,
            }}
          >
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              marginBottom: 6,
            }}>
              <SNIcon name="gitBranch" size="xs" style={{ color: theme.warning }} />
              <span style={{ fontSize: 10, color: theme.warning, fontWeight: 500 }}>
                CODE CHANGES
              </span>
            </div>
            <pre
              style={{
                margin: 0,
                padding: 8,
                background: theme.bg.primary,
                borderRadius: 4,
                fontSize: 10,
                color: theme.text.secondary,
                whiteSpace: 'pre-wrap',
                overflow: 'auto',
                maxHeight: 200,
                fontFamily: 'monospace',
              }}
            >
              {suggestion.blueprint!.codeChanges}
            </pre>

            {/* Diff indicator */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              marginTop: 6,
              padding: '4px 6px',
              background: 'rgba(34, 197, 94, 0.1)',
              borderRadius: 4,
            }}>
              <span style={{ color: '#22c55e', fontSize: 10 }}>+ additions</span>
              <span style={{ color: '#ef4444', fontSize: 10 }}>- removals</span>
            </div>
          </div>
        </div>
      )}

      {/* Widget Prompt Preview (for add-widget suggestions) */}
      {suggestion.type === 'add-widget' && suggestion.blueprint?.widgetPrompt && (
        <div style={{
          marginTop: 8,
          padding: 8,
          background: 'rgba(139, 92, 246, 0.1)',
          borderRadius: 4,
          borderLeft: `3px solid ${theme.accentPurple}`,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 4 }}>
            <SNIcon name="sparkles" size="xs" style={{ color: theme.accentPurple }} />
            <span style={{ fontSize: 10, color: theme.accentPurple, fontWeight: 500 }}>
              AI GENERATION PROMPT
            </span>
          </div>
          <p style={{ margin: 0, fontSize: 11, color: theme.text.secondary, fontStyle: 'italic' }}>
            "{suggestion.blueprint.widgetPrompt}"
          </p>
        </div>
      )}

      {/* Suggested Ports Preview */}
      {suggestion.blueprint?.suggestedPorts && (
        <div style={{
          marginTop: 8,
          display: 'flex',
          gap: 8,
          flexWrap: 'wrap',
        }}>
          {suggestion.blueprint.suggestedPorts.inputs && suggestion.blueprint.suggestedPorts.inputs.length > 0 && (
            <div style={{
              flex: 1,
              minWidth: 120,
              padding: 6,
              background: 'rgba(34, 197, 94, 0.1)',
              borderRadius: 4,
            }}>
              <span style={{ fontSize: 9, color: theme.success, fontWeight: 500 }}>INPUTS</span>
              <div style={{ marginTop: 4 }}>
                {suggestion.blueprint.suggestedPorts.inputs.map((port, i) => (
                  <div key={i} style={{ fontSize: 10, color: theme.text.secondary }}>
                    {port.name}: <span style={{ color: theme.text.tertiary }}>{port.type}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {suggestion.blueprint.suggestedPorts.outputs && suggestion.blueprint.suggestedPorts.outputs.length > 0 && (
            <div style={{
              flex: 1,
              minWidth: 120,
              padding: 6,
              background: 'rgba(59, 130, 246, 0.1)',
              borderRadius: 4,
            }}>
              <span style={{ fontSize: 9, color: theme.accent, fontWeight: 500 }}>OUTPUTS</span>
              <div style={{ marginTop: 4 }}>
                {suggestion.blueprint.suggestedPorts.outputs.map((port, i) => (
                  <div key={i} style={{ fontSize: 10, color: theme.text.secondary }}>
                    {port.name}: <span style={{ color: theme.text.tertiary }}>{port.type}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const PipelineSuggestionsCard: React.FC<PipelineSuggestionsCardProps> = ({ suggestions, onApplyBlueprint }) => {
  return (
    <div
      style={{
        maxWidth: '90%',
        marginTop: 8,
        padding: 12,
        background: 'rgba(34, 197, 94, 0.08)',
        border: `1px solid rgba(34, 197, 94, 0.3)`,
        borderRadius: 8,
        fontSize: 12,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
        <SNIcon name="lightbulb" size="xs" style={{ color: theme.success }} />
        <strong style={{ color: theme.success }}>Suggestions</strong>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {suggestions.map((suggestion, idx) => (
          <SuggestionItem
            key={suggestion.id || idx}
            suggestion={suggestion}
            onApplyBlueprint={onApplyBlueprint}
          />
        ))}
      </div>
    </div>
  );
};

// =============================================================================
// PIPELINE STRENGTHS CARD
// =============================================================================

interface PipelineStrengthsCardProps {
  analysis: PipelineStrengthAnalysis;
  onNodeClick?: (nodeId: string) => void;
}

const CATEGORY_ICONS: Record<PipelineStrength['category'], string> = {
  architecture: 'layers',
  connections: 'gitBranch',
  widgets: 'widget',
  performance: 'zap',
};

const CATEGORY_COLORS: Record<PipelineStrength['category'], string> = {
  architecture: '#8B5CF6',
  connections: '#3B82F6',
  widgets: '#10B981',
  performance: '#F59E0B',
};

const PipelineStrengthsCard: React.FC<PipelineStrengthsCardProps> = ({ analysis, onNodeClick }) => {
  // Group strengths by category
  const byCategory = analysis.strengths.reduce((acc, strength) => {
    if (!acc[strength.category]) {
      acc[strength.category] = [];
    }
    acc[strength.category].push(strength);
    return acc;
  }, {} as Record<PipelineStrength['category'], PipelineStrength[]>);

  return (
    <div
      style={{
        maxWidth: '90%',
        marginTop: 8,
        padding: 12,
        background: 'rgba(16, 185, 129, 0.08)',
        border: `1px solid rgba(16, 185, 129, 0.3)`,
        borderRadius: 8,
        fontSize: 12,
      }}
    >
      {/* Header with score */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <SNIcon name="checkCircle" size="xs" style={{ color: theme.success }} />
          <strong style={{ color: theme.success }}>What's Working Well</strong>
        </div>
        <div style={{
          padding: '2px 8px',
          borderRadius: 10,
          background: analysis.overallScore >= 80 ? 'rgba(16, 185, 129, 0.2)' :
                     analysis.overallScore >= 50 ? 'rgba(245, 158, 11, 0.2)' : 'rgba(239, 68, 68, 0.2)',
          color: analysis.overallScore >= 80 ? theme.success :
                 analysis.overallScore >= 50 ? theme.warning : theme.error,
          fontSize: 11,
          fontWeight: 600,
        }}>
          Score: {analysis.overallScore}/100
        </div>
      </div>

      {/* Strengths by category */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {(Object.keys(byCategory) as Array<PipelineStrength['category']>).map(category => (
          <div
            key={category}
            style={{
              padding: 10,
              background: theme.bg.secondary,
              borderRadius: 6,
              borderLeft: `3px solid ${CATEGORY_COLORS[category]}`,
            }}
          >
            {/* Category header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
              <SNIcon name={CATEGORY_ICONS[category] as any} size="xs" style={{ color: CATEGORY_COLORS[category] }} />
              <span style={{
                fontSize: 10,
                fontWeight: 600,
                color: CATEGORY_COLORS[category],
                textTransform: 'uppercase',
              }}>
                {category}
              </span>
              <span style={{
                padding: '1px 6px',
                borderRadius: 8,
                background: theme.bg.tertiary,
                fontSize: 9,
                color: theme.text.tertiary,
              }}>
                {byCategory[category].length}
              </span>
            </div>

            {/* Individual strengths */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {byCategory[category].map(strength => (
                <div key={strength.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                  <SNIcon name="check" size="xs" style={{ color: theme.success, marginTop: 2, flexShrink: 0 }} />
                  <div style={{ flex: 1 }}>
                    <span style={{ color: theme.text.primary, fontWeight: 500, fontSize: 11 }}>
                      {strength.title}
                    </span>
                    <p style={{ margin: '2px 0 0 0', color: theme.text.secondary, fontSize: 10 }}>
                      {strength.description}
                    </p>

                    {/* Affected Node Links */}
                    {strength.affectedNodeIds && strength.affectedNodeIds.length > 0 && (
                      <div style={{ display: 'flex', gap: 4, marginTop: 4, flexWrap: 'wrap' }}>
                        {strength.affectedNodeIds.map(nodeId => (
                          <button
                            key={nodeId}
                            onClick={() => onNodeClick?.(nodeId)}
                            style={{
                              padding: '2px 6px',
                              background: theme.bg.tertiary,
                              border: `1px solid ${theme.border}`,
                              borderRadius: 4,
                              fontSize: 9,
                              color: theme.accent,
                              cursor: onNodeClick ? 'pointer' : 'default',
                              textDecoration: onNodeClick ? 'underline' : 'none',
                            }}
                          >
                            {nodeId.slice(0, 8)}...
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// =============================================================================
// STRENGTH ANALYSIS FUNCTION
// =============================================================================

/**
 * Analyze a pipeline for strengths and positive patterns
 */
function analyzePipelineStrengths(context: PipelineContext): PipelineStrengthAnalysis {
  const strengths: PipelineStrength[] = [];
  let score = 0;

  // === ARCHITECTURE STRENGTHS ===

  // Check for clean linear flow (no orphaned nodes)
  const orphanedNodes = context.nodes.filter(node => {
    const hasInput = context.connections.some(c => c.to.nodeId === node.id);
    const hasOutput = context.connections.some(c => c.from.nodeId === node.id);
    return !hasInput && !hasOutput;
  });

  if (orphanedNodes.length === 0 && context.nodes.length > 1) {
    strengths.push({
      id: 'connected-architecture',
      category: 'architecture',
      title: 'All widgets are connected',
      description: 'Every widget in your pipeline is part of the data flow - no orphaned nodes.',
      affectedNodeIds: context.nodes.map(n => n.id),
    });
    score += 15;
  }

  // Check for modular design (multiple entry/exit points)
  const entryNodes = context.nodes.filter(node =>
    !context.connections.some(c => c.to.nodeId === node.id)
  );
  const exitNodes = context.nodes.filter(node =>
    !context.connections.some(c => c.from.nodeId === node.id)
  );

  if (context.nodes.length >= 3 && entryNodes.length === 1 && exitNodes.length === 1) {
    strengths.push({
      id: 'linear-flow',
      category: 'architecture',
      title: 'Clean linear data flow',
      description: 'Single entry and exit point with clear data transformation path.',
      affectedNodeIds: [...entryNodes.map(n => n.id), ...exitNodes.map(n => n.id)],
    });
    score += 10;
  }

  // === CONNECTION STRENGTHS ===

  // Check for all valid connections
  const validConnections = context.connections.filter(c => c.isValid);
  if (context.connections.length > 0 && validConnections.length === context.connections.length) {
    strengths.push({
      id: 'all-valid-connections',
      category: 'connections',
      title: 'All connections are valid',
      description: 'Type compatibility is maintained across all data connections.',
    });
    score += 20;
  }

  // Check for type-safe connections
  const typedConnections = context.connections.filter(c =>
    c.from.portType && c.from.portType !== 'any' &&
    c.to.portType && c.to.portType !== 'any'
  );
  if (typedConnections.length > 0) {
    strengths.push({
      id: 'typed-connections',
      category: 'connections',
      title: 'Type-safe data flow',
      description: `${typedConnections.length} connection(s) use explicit types for better reliability.`,
    });
    score += 10;
  }

  // === WIDGET STRENGTHS ===

  // Check for manifests on all nodes
  const nodesWithManifest = context.nodes.filter(n => n.hasManifest);
  if (context.nodes.length > 0 && nodesWithManifest.length === context.nodes.length) {
    strengths.push({
      id: 'all-manifests-present',
      category: 'widgets',
      title: 'All widgets have manifests',
      description: 'Every widget is properly configured with inputs and outputs defined.',
      affectedNodeIds: nodesWithManifest.map(n => n.id),
    });
    score += 15;
  }

  // Check for widgets with descriptions
  const describedWidgets = context.nodes.filter(n => n.description);
  if (describedWidgets.length > 0) {
    strengths.push({
      id: 'documented-widgets',
      category: 'widgets',
      title: 'Well-documented widgets',
      description: `${describedWidgets.length} widget(s) have descriptions for better understanding.`,
      affectedNodeIds: describedWidgets.map(n => n.id),
    });
    score += 5;
  }

  // === PERFORMANCE STRENGTHS ===

  // Check for reasonable pipeline size
  if (context.nodes.length >= 2 && context.nodes.length <= 10) {
    strengths.push({
      id: 'optimal-size',
      category: 'performance',
      title: 'Optimal pipeline size',
      description: 'Pipeline has a manageable number of nodes for good performance.',
    });
    score += 10;
  }

  // Check for reasonable connection density
  const connectionDensity = context.connections.length / Math.max(1, context.nodes.length);
  if (connectionDensity >= 0.5 && connectionDensity <= 3) {
    strengths.push({
      id: 'balanced-connections',
      category: 'performance',
      title: 'Balanced connection density',
      description: 'Good ratio of connections to nodes - not too sparse or complex.',
    });
    score += 10;
  }

  // No issues detected = bonus
  if (context.issues.length === 0 && context.nodes.length > 0) {
    score += 5;
  }

  // Cap score at 100
  score = Math.min(100, score);

  return {
    strengths,
    overallScore: score,
  };
}

// =============================================================================
// RESPONSE GENERATION
// =============================================================================

interface ResponseGeneratorContext {
  onAddPlannedChild: (parentId: string | null) => void;
  onGeneratePlannedNode: (nodeId: string) => void;
  onUpdatePlannedNode: (nodeId: string, updates: Partial<PlannedNode>) => void;
  onGenerateAll: () => void;
  selectedPlannedNode: PlannedNode | null;
}

interface PipelineHandlers {
  onExplainPipeline?: () => void;
  onDiagnosePipeline?: (errorMsg?: string) => void;
  onSuggestImprovements?: (goal?: string) => void;
}

function generateResponse(
  userMessage: string,
  ctx: HierarchyContext,
  handlers: ResponseGeneratorContext,
  pipelineHandlers?: PipelineHandlers
): { content: string; actions?: SuggestedAction[]; pipelineIntent?: string } {
  const lowerMessage = userMessage.toLowerCase();
  const actions: SuggestedAction[] = [];

  // Pipeline-related intents
  const isPipelineExplainIntent =
    lowerMessage.includes('explain') && (lowerMessage.includes('pipeline') || lowerMessage.includes('flow')) ||
    lowerMessage.includes('what does') && (lowerMessage.includes('pipeline') || lowerMessage.includes('do')) ||
    lowerMessage.includes('how does') && lowerMessage.includes('work') ||
    lowerMessage.includes('what is happening');

  const isPipelineDiagnoseIntent =
    lowerMessage.includes('not working') ||
    lowerMessage.includes("doesn't work") ||
    lowerMessage.includes("why isn't") ||
    lowerMessage.includes('broken') ||
    lowerMessage.includes('fix') && (lowerMessage.includes('pipeline') || lowerMessage.includes('connection')) ||
    lowerMessage.includes('wrong') && (lowerMessage.includes('pipeline') || lowerMessage.includes('connection')) ||
    lowerMessage.includes('error') ||
    lowerMessage.includes('issue') ||
    lowerMessage.includes('problem') ||
    lowerMessage.includes('diagnose');

  const isPipelineImproveIntent =
    lowerMessage.includes('improve') ||
    lowerMessage.includes('suggest') ||
    lowerMessage.includes('add') && lowerMessage.includes('widget') ||
    lowerMessage.includes('enhance') ||
    lowerMessage.includes('better') ||
    lowerMessage.includes('optimize') && lowerMessage.includes('pipeline');

  // Handle pipeline intents when pipeline exists
  if (ctx.pipeline && ctx.pipeline.nodeCount > 0) {
    if (isPipelineExplainIntent) {
      return {
        content: "I'll analyze your pipeline and explain what each widget does and how data flows between them.",
        pipelineIntent: 'explain',
      };
    }

    if (isPipelineDiagnoseIntent) {
      // Extract potential error message from user input
      const errorMatch = userMessage.match(/error[:\s]+(.+)/i) ||
                        userMessage.match(/says[:\s]+["']?(.+?)["']?$/i);
      return {
        content: "I'll diagnose your pipeline and identify any issues with connections or widget configurations.",
        pipelineIntent: 'diagnose',
      };
    }

    if (isPipelineImproveIntent) {
      return {
        content: "I'll analyze your pipeline and suggest improvements or new widgets you could add.",
        pipelineIntent: 'suggest',
      };
    }
  }

  // Intent detection for widget creation
  if (lowerMessage.includes('inventory') || lowerMessage.includes('items') || lowerMessage.includes('storage')) {
    const parentName = ctx.selectedWidget?.name || 'the selected widget';
    const content = ctx.selectedWidget
      ? `I can help you create an inventory widget as a child of "${parentName}". This widget could track items, quantities, and categories. Would you like me to create a planned inventory widget?`
      : `An inventory widget would be great for tracking items. Since no widget is selected, I'll add it as a root widget. Should I create a planned inventory widget?`;

    actions.push({
      id: 'create-inventory',
      label: 'Create Inventory Widget',
      icon: 'package',
      action: () => {
        handlers.onAddPlannedChild(ctx.selectedWidget?.id || null);
        // Note: Would update with description after creation
      },
    });

    return { content, actions };
  }

  if (lowerMessage.includes('personality') || lowerMessage.includes('ai') || lowerMessage.includes('character')) {
    const content = ctx.selectedWidget
      ? `A personality/AI widget for "${ctx.selectedWidget.name}" could give it dynamic behavior - responding to events, generating dialogue, or making decisions. Want me to create a planned AI personality widget?`
      : `An AI personality widget could bring dynamic behavior to your canvas. Would you like to create one?`;

    actions.push({
      id: 'create-personality',
      label: 'Create AI Personality Widget',
      icon: 'brain',
      action: () => handlers.onAddPlannedChild(ctx.selectedWidget?.id || null),
    });

    return { content, actions };
  }

  if (lowerMessage.includes('generate') && lowerMessage.includes('all')) {
    if (ctx.readyToGenerate > 0) {
      actions.push({
        id: 'generate-all',
        label: `Generate All (${ctx.readyToGenerate})`,
        icon: 'zap',
        action: handlers.onGenerateAll,
      });
      return {
        content: `I found ${ctx.readyToGenerate} planned widgets ready for generation. Click below to generate them all at once, or select individual ones to generate them one by one.`,
        actions,
      };
    }
    return {
      content: `No widgets are ready for generation yet. You need to add descriptions to your planned widgets before they can be generated. Select a planned widget and add a description to mark it as ready.`,
    };
  }

  if (lowerMessage.includes('help') || lowerMessage.includes('what can')) {
    const pipelineHelp = ctx.pipeline && ctx.pipeline.nodeCount > 0
      ? `

**Pipeline Features:**
• **Explain Pipeline** - Understand what your pipeline does and how data flows
• **Diagnose Issues** - Find and fix connection or configuration problems
• **Suggest Improvements** - Get AI recommendations for enhancing your pipeline`
      : '';

    return {
      content: `I can help you with:

**Widget Planning:**
• **Plan widgets** - Describe what you want and I'll create planned placeholders
• **Generate widgets** - Turn planned widgets into real ones using AI
• **Build hierarchies** - Add child widgets to existing ones
• **Batch generate** - Generate multiple planned widgets at once${pipelineHelp}

Try asking me to explain your pipeline, diagnose issues, or describe a widget to create!`,
    };
  }

  // Default: interpret as widget description
  if (ctx.selectedPlanned && ctx.selectedPlanned.status === 'empty') {
    actions.push({
      id: 'use-as-description',
      label: 'Use as description',
      icon: 'edit3',
      action: () => {
        if (handlers.selectedPlannedNode) {
          handlers.onUpdatePlannedNode(handlers.selectedPlannedNode.id, {
            description: userMessage,
            status: 'described',
          });
        }
      },
    });

    return {
      content: `That sounds like a good widget description! Would you like me to use this as the description for "${ctx.selectedPlanned.name}"? Once described, it will be ready for AI generation.`,
      actions,
    };
  }

  // Create new planned widget with this description
  actions.push({
    id: 'create-planned',
    label: 'Create planned widget',
    icon: 'plus',
    action: () => handlers.onAddPlannedChild(ctx.selectedWidget?.id || null),
  });

  return {
    content: `I understand you want to create: "${userMessage.slice(0, 60)}${userMessage.length > 60 ? '...' : ''}". I'll create a planned widget for this. ${ctx.selectedWidget ? `It will be added as a child of "${ctx.selectedWidget.name}".` : 'It will be added at the root level.'}`,
    actions,
  };
}

export default AIAssistantPanel;
