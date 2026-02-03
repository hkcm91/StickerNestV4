/**
 * AIEngagementLayer - Main Integration Component
 *
 * Wraps Widget Lab with all AI engagement features:
 * - Curiosity prompts
 * - Proactive AI companion
 * - Try This panel
 * - Celebrations & achievements
 * - Pipeline wizard
 *
 * This is the single component to add for the full "toy-like" experience.
 */

import React, { useState, useCallback, useEffect } from 'react';
import { CuriosityProvider } from './CuriosityPrompts';
import { AICompanionBubble } from './AICompanionBubble';
import { TryThisPanel, FloatingTryThisButton, EXPERIMENTS } from './TryThisPanel';
import { CelebrationProvider, useCelebration, AchievementPanel } from './CelebrationSystem';
import { PipelineWizard, QuickWizardButton } from './PipelineWizard';
import { theme } from '../../theme';
import type { TryThisExperiment, WizardResult } from './types';

// =============================================================================
// ENGAGEMENT LAYER PROPS
// =============================================================================

export interface AIEngagementLayerProps {
  children: React.ReactNode;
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
  /** Callback to add a test widget */
  onAddTestWidget?: (type: string) => void;
  /** Callback to open the AI generator */
  onOpenGenerator?: () => void;
  /** Callback to open templates */
  onOpenTemplates?: () => void;
  /** Callback to auto-connect selected widgets */
  onAutoConnect?: () => void;
  /** Callback to explain selected widget */
  onExplainSelected?: () => void;
  /** Callback to show connection suggestions */
  onSuggestConnections?: () => void;
  /** Callback to auto-fix an issue */
  onAutoFix?: () => void;
  /** Callback to show examples */
  onShowExamples?: () => void;
  /** Callback to run a wizard-built pipeline */
  onBuildFromWizard?: (result: WizardResult) => void;
  /** Callback when experiment is selected */
  onRunExperiment?: (experiment: TryThisExperiment) => void;
  /** User's engagement level */
  engagementLevel?: 'new' | 'learning' | 'comfortable' | 'expert';
  /** Disable companion suggestions */
  disableCompanion?: boolean;
  /** Show the Try This panel */
  showTryThis?: boolean;
  /** Position for floating elements */
  floatingPosition?: 'bottom-right' | 'bottom-left';
}

// =============================================================================
// ENGAGEMENT LAYER COMPONENT
// =============================================================================

const AIEngagementLayerInner: React.FC<AIEngagementLayerProps> = ({
  children,
  widgetCount,
  connectionCount,
  hasSelection,
  selectedWidgetName,
  hasSuccessfulPipeline,
  recentError,
  isUserActive,
  onAddTestWidget,
  onOpenGenerator,
  onOpenTemplates,
  onAutoConnect,
  onExplainSelected,
  onSuggestConnections,
  onAutoFix,
  onShowExamples,
  onBuildFromWizard,
  onRunExperiment,
  engagementLevel = 'new',
  disableCompanion = false,
  showTryThis = true,
  floatingPosition = 'bottom-right',
}) => {
  const [showWizard, setShowWizard] = useState(false);
  const [showTryThisPanel, setShowTryThisPanel] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [completedExperiments, setCompletedExperiments] = useState<string[]>([]);

  const { incrementStat, progress } = useCelebration();

  // Track widget creation for achievements
  useEffect(() => {
    // This would normally be called from the actual widget creation code
    // For now, we track when widget count increases
  }, [widgetCount]);

  // Handle companion action
  const handleCompanionAction = useCallback(
    (actionId: string) => {
      switch (actionId) {
        case 'add-test-widget':
          onAddTestWidget?.('button');
          break;
        case 'show-examples':
          onShowExamples?.();
          break;
        case 'open-generator':
          onOpenGenerator?.();
          break;
        case 'open-templates':
          onOpenTemplates?.();
          break;
        case 'add-widget':
          onOpenGenerator?.();
          break;
        case 'explain-selected':
          onExplainSelected?.();
          break;
        case 'auto-connect':
          onAutoConnect?.();
          break;
        case 'suggest-connections':
          onSuggestConnections?.();
          break;
        case 'auto-fix':
          onAutoFix?.();
          incrementStat('issuesFixed');
          break;
        case 'explain-error':
          onExplainSelected?.();
          break;
        case 'connect-selected':
          onSuggestConnections?.();
          break;
        case 'show-suggestions':
          setShowTryThisPanel(true);
          break;
        case 'show-challenges':
          setShowTryThisPanel(true);
          break;
        default:
          console.log('Unknown action:', actionId);
      }
    },
    [
      onAddTestWidget,
      onShowExamples,
      onOpenGenerator,
      onOpenTemplates,
      onExplainSelected,
      onAutoConnect,
      onSuggestConnections,
      onAutoFix,
      incrementStat,
    ]
  );

  // Handle experiment selection
  const handleSelectExperiment = useCallback(
    (experiment: TryThisExperiment) => {
      onRunExperiment?.(experiment);
      setCompletedExperiments((prev) => {
        if (!prev.includes(experiment.id)) {
          incrementStat('experimentsCompleted');
          return [...prev, experiment.id];
        }
        return prev;
      });
      setShowTryThisPanel(false);
    },
    [onRunExperiment, incrementStat]
  );

  // Handle wizard completion
  const handleWizardComplete = useCallback(
    (result: WizardResult) => {
      onBuildFromWizard?.(result);
      setShowWizard(false);
    },
    [onBuildFromWizard]
  );

  const positionStyles =
    floatingPosition === 'bottom-right'
      ? { right: 24, left: 'auto' }
      : { left: 24, right: 'auto' };

  return (
    <>
      {/* Main content */}
      {children}

      {/* AI Companion Bubble */}
      {!disableCompanion && (
        <AICompanionBubble
          widgetCount={widgetCount}
          connectionCount={connectionCount}
          hasSelection={hasSelection}
          selectedWidgetName={selectedWidgetName}
          hasSuccessfulPipeline={hasSuccessfulPipeline}
          recentError={recentError}
          isUserActive={isUserActive}
          onAction={handleCompanionAction}
          engagementLevel={engagementLevel}
        />
      )}

      {/* Floating action buttons */}
      {showTryThis && !showTryThisPanel && (
        <div
          style={{
            position: 'fixed',
            bottom: 24,
            ...positionStyles,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            zIndex: 900,
          }}
        >
          <QuickWizardButton onClick={() => setShowWizard(true)} />
          <FloatingTryThisButton onClick={() => setShowTryThisPanel(true)} />

          {/* Achievement button */}
          <button
            onClick={() => setShowAchievements(true)}
            style={{
              padding: '10px 16px',
              background: theme.bg.secondary,
              border: `1px solid ${theme.border}`,
              borderRadius: 20,
              color: theme.text.primary,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
              fontSize: 13,
              fontWeight: 500,
            }}
          >
            <span style={{ fontSize: 16 }}>🏆</span>
            <span>
              {progress.achievements.length}/{Object.keys(EXPERIMENTS).length}
            </span>
          </button>
        </div>
      )}

      {/* Try This Panel (as slide-out) */}
      {showTryThisPanel && (
        <div
          style={{
            position: 'fixed',
            bottom: 24,
            ...positionStyles,
            width: 320,
            zIndex: 950,
            animation: 'slideInPanel 0.3s ease',
          }}
        >
          <TryThisPanel
            onSelectExperiment={handleSelectExperiment}
            completedExperiments={completedExperiments}
            onToggleCollapsed={() => setShowTryThisPanel(false)}
          />
        </div>
      )}

      {/* Pipeline Wizard Modal */}
      <PipelineWizard
        isOpen={showWizard}
        onClose={() => setShowWizard(false)}
        onComplete={handleWizardComplete}
      />

      {/* Achievement Panel Modal */}
      <AchievementPanel
        isOpen={showAchievements}
        onClose={() => setShowAchievements(false)}
      />

      {/* Animation styles */}
      <style>{`
        @keyframes slideInPanel {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </>
  );
};

// =============================================================================
// WRAPPED COMPONENT WITH PROVIDERS
// =============================================================================

export const AIEngagementLayer: React.FC<AIEngagementLayerProps> = (props) => {
  return (
    <CuriosityProvider>
      <CelebrationProvider>
        <AIEngagementLayerInner {...props} />
      </CelebrationProvider>
    </CuriosityProvider>
  );
};

// =============================================================================
// HOOKS FOR EXTERNAL USE
// =============================================================================

/**
 * Hook to check if user has completed onboarding
 */
export function useOnboardingStatus(): {
  isNewUser: boolean;
  hasCompletedTutorial: boolean;
  suggestedNextStep: string | null;
} {
  const { progress } = useCelebration();

  const isNewUser = progress.stats.widgetsCreated === 0;
  const hasCompletedTutorial =
    progress.achievements.includes('first-widget') &&
    progress.achievements.includes('first-connection');

  let suggestedNextStep: string | null = null;
  if (!progress.achievements.includes('first-widget')) {
    suggestedNextStep = 'Create your first widget';
  } else if (!progress.achievements.includes('first-connection')) {
    suggestedNextStep = 'Connect two widgets together';
  } else if (!progress.achievements.includes('first-pipeline')) {
    suggestedNextStep = 'Run your first pipeline';
  } else if (!progress.achievements.includes('flow-master')) {
    suggestedNextStep = 'Build a pipeline with 3+ widgets';
  }

  return { isNewUser, hasCompletedTutorial, suggestedNextStep };
}

/**
 * Hook to track engagement metrics
 */
export function useEngagementMetrics(): {
  engagementLevel: 'new' | 'learning' | 'comfortable' | 'expert';
  sessionDuration: number;
  actionsThisSession: number;
} {
  const { progress } = useCelebration();
  const [sessionStart] = useState(Date.now());
  const [actionsThisSession, setActionsThisSession] = useState(0);

  // Determine engagement level based on achievements and stats
  let engagementLevel: 'new' | 'learning' | 'comfortable' | 'expert' = 'new';

  if (progress.achievements.length >= 6) {
    engagementLevel = 'expert';
  } else if (progress.achievements.length >= 3) {
    engagementLevel = 'comfortable';
  } else if (progress.stats.widgetsCreated > 0) {
    engagementLevel = 'learning';
  }

  const sessionDuration = Date.now() - sessionStart;

  return { engagementLevel, sessionDuration, actionsThisSession };
}
