/**
 * AI Engagement System - Exports
 *
 * A comprehensive system for making Widget Lab feel like a playful,
 * accessible toy for non-technical users.
 */

// Types
export * from './types';

// Curiosity Prompts - "What's This?" feature
export {
  CuriosityButton,
  InlineCuriosity,
  CuriosityProvider,
  useCuriosity,
  EXPLANATIONS,
} from './CuriosityPrompts';

// AI Companion Bubble - Proactive suggestions
export {
  AICompanionBubble,
  useFirstSuccessCelebration,
  useIdleSuggestion,
  SUGGESTION_TEMPLATES,
} from './AICompanionBubble';

// Try This Panel - Curated experiments
export {
  TryThisPanel,
  FloatingTryThisButton,
  EXPERIMENTS,
  CATEGORIES,
} from './TryThisPanel';

// Celebration System - Achievements & confetti
export {
  CelebrationProvider,
  useCelebration,
  AchievementPanel,
  ConfettiCanvas,
  AchievementToast,
  MicroCelebration,
  ACHIEVEMENTS,
} from './CelebrationSystem';

// Pipeline Wizard - Guided builder
export {
  PipelineWizard,
  QuickWizardButton,
  WizardPreview,
  WIZARD_STEPS,
  buildWizardResult,
} from './PipelineWizard';

// Main integration component
export { AIEngagementLayer } from './AIEngagementLayer';
