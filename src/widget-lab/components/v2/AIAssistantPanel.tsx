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
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { SNIcon } from '../../../shared-ui/SNIcon';
import { theme } from '../../theme';
import type { WidgetLabSession, PlannedNode, PlannedNodeCategory } from '../../../types/widgetLabExtended';
import type { WidgetInstance } from '../../../types/domain';
import { getWidgetLabService } from '../../../services/WidgetLabService';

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
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: number;
  context?: HierarchyContext;
  actions?: SuggestedAction[];
}

interface HierarchyContext {
  selectedWidget?: { id: string; name: string; type: string };
  selectedPlanned?: { id: string; name: string; status: string };
  plannedCount: number;
  readyToGenerate: number;
  canvasWidgetCount: number;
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
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: "Hi! I'm your Widget Lab assistant. I can help you plan and generate widgets based on your hierarchy. What would you like to create?",
      timestamp: Date.now(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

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

    return {
      selectedWidget,
      selectedPlanned,
      plannedCount: plannedNodes.length,
      readyToGenerate: readyNodes.length,
      canvasWidgetCount: widgetsMap?.size || 0,
    };
  }, [session.plannedNodes.nodes, selectedWidgetId, selectedPlannedNode, widgetsMap]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Generate suggested actions based on context
  const getSuggestedActions = useCallback((): SuggestedAction[] => {
    const ctx = context();
    const actions: SuggestedAction[] = [];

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
  }, [context, onAddPlannedChild, onGeneratePlannedNode, onGenerateAll]);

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
    await new Promise(resolve => setTimeout(resolve, 800));

    // Generate response based on context and message
    const response = generateResponse(userMessage, ctx, {
      onAddPlannedChild,
      onGeneratePlannedNode,
      onUpdatePlannedNode,
      onGenerateAll,
      selectedPlannedNode,
    });

    const assistantMsg: ChatMessage = {
      id: `assistant-${Date.now()}`,
      role: 'assistant',
      content: response.content,
      timestamp: Date.now(),
      actions: response.actions,
    };

    setMessages(prev => [...prev, assistantMsg]);
    setIsProcessing(false);
  }, [context, onAddPlannedChild, onGeneratePlannedNode, onUpdatePlannedNode, onGenerateAll, selectedPlannedNode]);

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
  if (!context.selectedWidget && !context.selectedPlanned && context.plannedCount === 0) {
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
}

const MessageBubble: React.FC<MessageBubbleProps> = ({ message, onActionClick }) => {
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
// RESPONSE GENERATION
// =============================================================================

interface ResponseGeneratorContext {
  onAddPlannedChild: (parentId: string | null) => void;
  onGeneratePlannedNode: (nodeId: string) => void;
  onUpdatePlannedNode: (nodeId: string, updates: Partial<PlannedNode>) => void;
  onGenerateAll: () => void;
  selectedPlannedNode: PlannedNode | null;
}

function generateResponse(
  userMessage: string,
  ctx: HierarchyContext,
  handlers: ResponseGeneratorContext
): { content: string; actions?: SuggestedAction[] } {
  const lowerMessage = userMessage.toLowerCase();
  const actions: SuggestedAction[] = [];

  // Intent detection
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
    return {
      content: `I can help you with:

• **Plan widgets** - Describe what you want and I'll create planned placeholders
• **Generate widgets** - Turn planned widgets into real ones using AI
• **Build hierarchies** - Add child widgets to existing ones
• **Batch generate** - Generate multiple planned widgets at once

Try selecting a widget and asking me to add a child, or describe a widget you'd like to create!`,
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
