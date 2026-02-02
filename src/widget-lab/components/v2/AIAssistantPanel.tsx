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
} from '../../../ai/PipelineExplainerService';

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
  /** Callback to apply a blueprint suggestion */
  onApplyBlueprint?: (suggestion: PipelineSuggestion) => void;
  /** Callback when AI suggests adding a widget */
  onSuggestWidget?: (prompt: string, ports?: { inputs?: any[]; outputs?: any[] }) => void;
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
  /** Message type for special rendering */
  messageType?: 'text' | 'pipeline-explanation' | 'pipeline-diagnosis' | 'pipeline-suggestions';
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
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Pipeline explainer service
  const explainerService = getPipelineExplainerService();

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

    // If widget selected, suggest adding child
    if (ctx.selectedWidget) {
      actions.push({
        id: 'add-planned-child',
        label: `Add planned widget to ${ctx.selectedWidget.name}`,
        icon: 'plus',
        action: () => onAddPlannedChild(ctx.selectedWidget!.id),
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
  }, [context, onAddPlannedChild, onGeneratePlannedNode, onGenerateAll, handleExplainPipeline, handleDiagnosePipeline, handleSuggestImprovements]);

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
      </div>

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
}

const MessageBubble: React.FC<MessageBubbleProps> = ({ message, onActionClick, onApplyBlueprint }) => {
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
        <PipelineIssuesCard issues={message.pipelineIssues} />
      )}

      {/* Pipeline Suggestions Rendering */}
      {message.pipelineSuggestions && message.pipelineSuggestions.length > 0 && (
        <PipelineSuggestionsCard
          suggestions={message.pipelineSuggestions}
          onApplyBlueprint={onApplyBlueprint}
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
}

const PipelineIssuesCard: React.FC<PipelineIssuesCardProps> = ({ issues }) => {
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
        {issues.map((issueExplanation, idx) => (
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
            <div style={{ marginBottom: 6 }}>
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
        ))}
      </div>
    </div>
  );
};

interface PipelineSuggestionsCardProps {
  suggestions: PipelineSuggestion[];
  onApplyBlueprint?: (suggestion: PipelineSuggestion) => void;
}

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
          <div
            key={suggestion.id || idx}
            style={{
              padding: 10,
              background: theme.bg.secondary,
              borderRadius: 6,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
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
              </div>
              {onApplyBlueprint && suggestion.blueprint && (
                <button
                  onClick={() => onApplyBlueprint(suggestion)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                    padding: '4px 8px',
                    background: 'linear-gradient(135deg, #8B5CF6 0%, #6366F1 100%)',
                    border: 'none',
                    borderRadius: 4,
                    fontSize: 10,
                    color: '#fff',
                    cursor: 'pointer',
                    fontWeight: 500,
                  }}
                >
                  <SNIcon name="plus" size="xs" />
                  Apply
                </button>
              )}
            </div>
            <p style={{ margin: '0 0 6px 0', color: theme.text.primary, fontWeight: 500 }}>
              {suggestion.title}
            </p>
            <p style={{ margin: 0, color: theme.text.secondary, fontSize: 11 }}>
              {suggestion.description}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};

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
