/**
 * AICompanionBubble - Proactive AI Suggestions
 *
 * A friendly, non-intrusive AI companion that provides contextual suggestions
 * to help users discover features and make progress.
 *
 * Design principles:
 * - Never interrupt active work
 * - Suggestions should feel helpful, not pushy
 * - Easy to dismiss without guilt
 * - Progressive disclosure - simpler suggestions first
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { theme } from '../../theme';
import type {
  ProactiveSuggestion,
  SuggestionTrigger,
  AICompanionState,
} from './types';

// =============================================================================
// SUGGESTION DEFINITIONS
// =============================================================================

const createSuggestion = (
  id: string,
  trigger: SuggestionTrigger,
  message: string,
  icon: string,
  primaryAction?: { label: string; actionId: string },
  secondaryAction?: { label: string; actionId: string },
  options?: Partial<ProactiveSuggestion>
): Omit<ProactiveSuggestion, 'primaryAction' | 'secondaryAction'> & {
  primaryActionDef?: { label: string; actionId: string };
  secondaryActionDef?: { label: string; actionId: string };
} => ({
  id,
  trigger,
  message,
  icon,
  primaryActionDef: primaryAction,
  secondaryActionDef: secondaryAction,
  ...options,
});

const SUGGESTION_TEMPLATES = {
  // Empty canvas suggestions
  emptyCanvas: createSuggestion(
    'empty-canvas-1',
    'empty-canvas',
    "Your canvas is empty! Want to try something fun?",
    '👋',
    { label: 'Add a test widget', actionId: 'add-test-widget' },
    { label: 'Show me what\'s possible', actionId: 'show-examples' }
  ),

  emptyCanvasAlt: createSuggestion(
    'empty-canvas-2',
    'empty-canvas',
    "Ready to create something? I can help you get started!",
    '✨',
    { label: 'Describe what you want', actionId: 'open-generator' },
    { label: 'Browse templates', actionId: 'open-templates' }
  ),

  // Single widget suggestions
  singleWidget: createSuggestion(
    'single-widget-1',
    'single-widget',
    "Nice! You've got a widget. Want to add another one to connect them?",
    '🧩',
    { label: 'Add another widget', actionId: 'add-widget' },
    { label: 'Tell me more about this one', actionId: 'explain-selected' }
  ),

  // Unconnected widgets suggestions
  unconnectedWidgets: createSuggestion(
    'unconnected-1',
    'unconnected',
    "I see you have multiple widgets! Want me to connect them?",
    '🔗',
    { label: 'Connect them for me', actionId: 'auto-connect' },
    { label: 'Show me how', actionId: 'explain-connections' }
  ),

  unconnectedWidgetsAlt: createSuggestion(
    'unconnected-2',
    'unconnected',
    "These widgets could work together! Should I suggest some connections?",
    '💡',
    { label: 'Suggest connections', actionId: 'suggest-connections' },
    { label: 'I\'ll do it myself', actionId: 'dismiss' }
  ),

  // First success celebration
  firstSuccess: createSuggestion(
    'first-success',
    'first-success',
    "It works! Your widgets are now talking to each other!",
    '🎉',
    { label: 'Add more widgets', actionId: 'add-widget' },
    { label: 'Try something harder', actionId: 'show-challenges' },
    { autoDissmissMs: 8000 }
  ),

  // Error recovery suggestions
  connectionError: createSuggestion(
    'error-connection',
    'error',
    "That connection didn't work. Want me to suggest a compatible one?",
    '🔧',
    { label: 'Fix it for me', actionId: 'auto-fix' },
    { label: 'Explain what went wrong', actionId: 'explain-error' }
  ),

  // Idle suggestions
  idleNudge: createSuggestion(
    'idle-1',
    'idle',
    "Need some inspiration? I can suggest what to try next!",
    '🤔',
    { label: 'Give me ideas', actionId: 'show-suggestions' },
    { label: 'I\'m just thinking', actionId: 'dismiss' }
  ),

  // Selection-based suggestions
  widgetSelected: createSuggestion(
    'selection-widget',
    'selection',
    "Want to know more about this widget?",
    '🔍',
    { label: 'Explain it', actionId: 'explain-selected' },
    { label: 'Connect it to something', actionId: 'connect-selected' }
  ),
};

// =============================================================================
// COMPANION BUBBLE COMPONENT
// =============================================================================

export interface AICompanionBubbleProps {
  /** Current widget count on canvas */
  widgetCount: number;
  /** Current connection count */
  connectionCount: number;
  /** Is a widget currently selected? */
  hasSelection: boolean;
  /** Selected widget name for context */
  selectedWidgetName?: string;
  /** Has a pipeline ever run successfully? */
  hasSuccessfulPipeline: boolean;
  /** Recent error to potentially help with */
  recentError?: string;
  /** Is the user actively typing/interacting? */
  isUserActive: boolean;
  /** Callback when user takes an action */
  onAction: (actionId: string) => void;
  /** User's engagement level */
  engagementLevel?: 'new' | 'learning' | 'comfortable' | 'expert';
  /** Override to force hide the companion */
  forceHide?: boolean;
}

export const AICompanionBubble: React.FC<AICompanionBubbleProps> = ({
  widgetCount,
  connectionCount,
  hasSelection,
  selectedWidgetName,
  hasSuccessfulPipeline,
  recentError,
  isUserActive,
  onAction,
  engagementLevel = 'new',
  forceHide = false,
}) => {
  const [state, setState] = useState<AICompanionState>({
    isVisible: false,
    currentSuggestion: null,
    suggestionQueue: [],
    isDismissedForSession: false,
    engagementLevel,
  });

  const [isAnimatingOut, setIsAnimatingOut] = useState(false);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastActivityRef = useRef<number>(Date.now());

  // Determine what suggestion to show based on context
  const determineSuggestion = useCallback((): ProactiveSuggestion | null => {
    // Don't show anything if dismissed for session
    if (state.isDismissedForSession) return null;

    // Don't suggest during active interaction
    if (isUserActive) return null;

    // Expert users get fewer suggestions
    if (engagementLevel === 'expert') return null;

    // Priority order of suggestions
    if (recentError) {
      const template = SUGGESTION_TEMPLATES.connectionError;
      return createProactiveSuggestion(template, onAction);
    }

    if (widgetCount === 0) {
      const template =
        Math.random() > 0.5
          ? SUGGESTION_TEMPLATES.emptyCanvas
          : SUGGESTION_TEMPLATES.emptyCanvasAlt;
      return createProactiveSuggestion(template, onAction);
    }

    if (widgetCount === 1) {
      const template = SUGGESTION_TEMPLATES.singleWidget;
      return createProactiveSuggestion(template, onAction);
    }

    if (widgetCount > 1 && connectionCount === 0) {
      const template =
        Math.random() > 0.5
          ? SUGGESTION_TEMPLATES.unconnectedWidgets
          : SUGGESTION_TEMPLATES.unconnectedWidgetsAlt;
      return createProactiveSuggestion(template, onAction);
    }

    if (hasSelection && !hasSuccessfulPipeline) {
      const template = SUGGESTION_TEMPLATES.widgetSelected;
      return createProactiveSuggestion(template, onAction);
    }

    return null;
  }, [
    state.isDismissedForSession,
    isUserActive,
    engagementLevel,
    recentError,
    widgetCount,
    connectionCount,
    hasSelection,
    hasSuccessfulPipeline,
    onAction,
  ]);

  // Handle idle detection
  useEffect(() => {
    const checkIdle = () => {
      const idleTime = Date.now() - lastActivityRef.current;
      const idleThreshold = engagementLevel === 'new' ? 5000 : 10000;

      if (idleTime > idleThreshold && !state.currentSuggestion && !isUserActive) {
        const suggestion = determineSuggestion();
        if (suggestion) {
          setState((prev) => ({
            ...prev,
            isVisible: true,
            currentSuggestion: suggestion,
          }));
        }
      }
    };

    idleTimerRef.current = setInterval(checkIdle, 2000);

    return () => {
      if (idleTimerRef.current) {
        clearInterval(idleTimerRef.current);
      }
    };
  }, [determineSuggestion, engagementLevel, isUserActive, state.currentSuggestion]);

  // Track activity
  useEffect(() => {
    if (isUserActive) {
      lastActivityRef.current = Date.now();
      // Hide suggestion during active interaction
      if (state.isVisible && !state.currentSuggestion?.interrupt) {
        setIsAnimatingOut(true);
        setTimeout(() => {
          setState((prev) => ({
            ...prev,
            isVisible: false,
            currentSuggestion: null,
          }));
          setIsAnimatingOut(false);
        }, 200);
      }
    }
  }, [isUserActive, state.isVisible, state.currentSuggestion?.interrupt]);

  // Handle auto-dismiss
  useEffect(() => {
    if (state.currentSuggestion?.autoDissmissMs) {
      const timer = setTimeout(() => {
        handleDismiss();
      }, state.currentSuggestion.autoDissmissMs);

      return () => clearTimeout(timer);
    }
  }, [state.currentSuggestion]);

  const handleDismiss = useCallback(() => {
    setIsAnimatingOut(true);
    setTimeout(() => {
      setState((prev) => ({
        ...prev,
        isVisible: false,
        currentSuggestion: null,
      }));
      setIsAnimatingOut(false);
    }, 200);
  }, []);

  const handleDismissForSession = useCallback(() => {
    setIsAnimatingOut(true);
    setTimeout(() => {
      setState((prev) => ({
        ...prev,
        isVisible: false,
        currentSuggestion: null,
        isDismissedForSession: true,
      }));
      setIsAnimatingOut(false);
    }, 200);
  }, []);

  const handleAction = useCallback(
    (actionId: string) => {
      if (actionId === 'dismiss') {
        handleDismiss();
        return;
      }
      onAction(actionId);
      handleDismiss();
    },
    [onAction, handleDismiss]
  );

  // Don't render if hidden
  if (forceHide || !state.isVisible || !state.currentSuggestion) {
    return null;
  }

  const suggestion = state.currentSuggestion;

  return (
    <div
      style={{
        position: 'fixed',
        bottom: 24,
        right: 24,
        zIndex: 1000,
        animation: isAnimatingOut
          ? 'companionSlideOut 0.2s ease forwards'
          : 'companionSlideIn 0.3s ease',
      }}
    >
      <div
        style={{
          background: theme.colors.surface.elevated,
          borderRadius: theme.borderRadius.xl,
          boxShadow: theme.shadows.lg,
          border: `1px solid ${theme.colors.border.subtle}`,
          padding: 16,
          maxWidth: 320,
          position: 'relative',
        }}
      >
        {/* Close button */}
        <button
          onClick={handleDismiss}
          onDoubleClick={handleDismissForSession}
          title="Click to dismiss, double-click to hide for this session"
          style={{
            position: 'absolute',
            top: 8,
            right: 8,
            background: 'none',
            border: 'none',
            color: theme.colors.text.muted,
            cursor: 'pointer',
            padding: 4,
            borderRadius: 4,
            fontSize: 14,
            opacity: 0.6,
            transition: 'opacity 0.15s ease',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.opacity = '1')}
          onMouseLeave={(e) => (e.currentTarget.style.opacity = '0.6')}
        >
          ×
        </button>

        {/* Icon and message */}
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
          <span
            style={{
              fontSize: 28,
              lineHeight: 1,
              animation: 'companionBounce 0.5s ease',
            }}
          >
            {suggestion.icon}
          </span>
          <div style={{ flex: 1, paddingRight: 16 }}>
            <p
              style={{
                margin: 0,
                fontSize: 14,
                lineHeight: 1.5,
                color: theme.colors.text.primary,
              }}
            >
              {suggestion.message}
            </p>
          </div>
        </div>

        {/* Action buttons */}
        {(suggestion.primaryAction || suggestion.secondaryAction) && (
          <div
            style={{
              display: 'flex',
              gap: 8,
              marginTop: 12,
              flexWrap: 'wrap',
            }}
          >
            {suggestion.primaryAction && (
              <button
                onClick={() =>
                  handleAction(
                    (suggestion.primaryAction as { action: () => void }).toString()
                  )
                }
                style={{
                  flex: 1,
                  minWidth: 120,
                  padding: '8px 12px',
                  background: theme.colors.accent.primary,
                  color: '#fff',
                  border: 'none',
                  borderRadius: theme.borderRadius.md,
                  cursor: 'pointer',
                  fontSize: 13,
                  fontWeight: 500,
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = theme.colors.accent.hover;
                  e.currentTarget.style.transform = 'translateY(-1px)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = theme.colors.accent.primary;
                  e.currentTarget.style.transform = 'translateY(0)';
                }}
              >
                {suggestion.primaryAction.label}
              </button>
            )}
            {suggestion.secondaryAction && (
              <button
                onClick={() =>
                  handleAction(
                    (suggestion.secondaryAction as { action: () => void }).toString()
                  )
                }
                style={{
                  flex: 1,
                  minWidth: 120,
                  padding: '8px 12px',
                  background: 'transparent',
                  color: theme.colors.text.secondary,
                  border: `1px solid ${theme.colors.border.default}`,
                  borderRadius: theme.borderRadius.md,
                  cursor: 'pointer',
                  fontSize: 13,
                  fontWeight: 500,
                  transition: 'all 0.15s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.borderColor = theme.colors.accent.primary;
                  e.currentTarget.style.color = theme.colors.accent.primary;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.borderColor = theme.colors.border.default;
                  e.currentTarget.style.color = theme.colors.text.secondary;
                }}
              >
                {suggestion.secondaryAction.label}
              </button>
            )}
          </div>
        )}

        {/* Tail for speech bubble effect */}
        <div
          style={{
            position: 'absolute',
            bottom: -8,
            right: 24,
            width: 16,
            height: 16,
            background: theme.colors.surface.elevated,
            transform: 'rotate(45deg)',
            borderRight: `1px solid ${theme.colors.border.subtle}`,
            borderBottom: `1px solid ${theme.colors.border.subtle}`,
          }}
        />
      </div>

      {/* Animation styles */}
      <style>{`
        @keyframes companionSlideIn {
          from {
            opacity: 0;
            transform: translateY(16px) scale(0.95);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        @keyframes companionSlideOut {
          from {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
          to {
            opacity: 0;
            transform: translateY(8px) scale(0.95);
          }
        }

        @keyframes companionBounce {
          0%, 100% {
            transform: translateY(0);
          }
          50% {
            transform: translateY(-4px);
          }
        }
      `}</style>
    </div>
  );
};

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

function createProactiveSuggestion(
  template: ReturnType<typeof createSuggestion>,
  onAction: (actionId: string) => void
): ProactiveSuggestion {
  return {
    id: template.id,
    trigger: template.trigger,
    message: template.message,
    icon: template.icon,
    primaryAction: template.primaryActionDef
      ? {
          label: template.primaryActionDef.label,
          action: () => onAction(template.primaryActionDef!.actionId),
        }
      : undefined,
    secondaryAction: template.secondaryActionDef
      ? {
          label: template.secondaryActionDef.label,
          action: () => onAction(template.secondaryActionDef!.actionId),
        }
      : undefined,
    autoDissmissMs: template.autoDissmissMs,
    priority: template.priority,
    interrupt: template.interrupt,
  };
}

// =============================================================================
// COMPANION TRIGGER HOOKS
// =============================================================================

/**
 * Hook to trigger celebration for first pipeline success
 */
export function useFirstSuccessCelebration(
  hasSuccessfulPipeline: boolean,
  onAction: (actionId: string) => void
): ProactiveSuggestion | null {
  const [hasTriggered, setHasTriggered] = useState(false);

  useEffect(() => {
    if (hasSuccessfulPipeline && !hasTriggered) {
      setHasTriggered(true);
    }
  }, [hasSuccessfulPipeline, hasTriggered]);

  if (hasSuccessfulPipeline && !hasTriggered) {
    return createProactiveSuggestion(SUGGESTION_TEMPLATES.firstSuccess, onAction);
  }

  return null;
}

/**
 * Hook to show idle suggestion after delay
 */
export function useIdleSuggestion(
  idleMs: number,
  isActive: boolean,
  onAction: (actionId: string) => void
): ProactiveSuggestion | null {
  const [showIdle, setShowIdle] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (isActive) {
      setShowIdle(false);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    } else {
      timerRef.current = setTimeout(() => {
        setShowIdle(true);
      }, idleMs);
    }

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, [isActive, idleMs]);

  if (showIdle) {
    return createProactiveSuggestion(SUGGESTION_TEMPLATES.idleNudge, onAction);
  }

  return null;
}

// =============================================================================
// EXPORTS
// =============================================================================

export { SUGGESTION_TEMPLATES };
