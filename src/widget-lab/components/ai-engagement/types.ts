/**
 * AI Engagement System Types
 *
 * Types for the playful, non-technical-user-friendly AI interaction system
 */

// =============================================================================
// CURIOSITY PROMPTS
// =============================================================================

export interface CuriosityContext {
  /** What type of element is being queried */
  elementType: 'widget' | 'connection' | 'port' | 'pipeline' | 'panel' | 'button' | 'concept';
  /** Optional element ID for specific lookups */
  elementId?: string;
  /** Human-readable name of the element */
  elementName?: string;
  /** Additional context for generating explanation */
  metadata?: Record<string, unknown>;
}

export interface CuriosityExplanation {
  /** Simple, jargon-free explanation */
  simple: string;
  /** Optional "what you can do with it" suggestions */
  suggestions?: string[];
  /** Optional example usage */
  example?: string;
  /** Related concepts the user might want to explore */
  relatedConcepts?: string[];
  /** Visual indicator for the explanation type */
  icon?: string;
}

// =============================================================================
// PROACTIVE SUGGESTIONS
// =============================================================================

export type SuggestionTrigger =
  | 'idle'           // User hasn't done anything for a while
  | 'empty-canvas'   // Canvas has no widgets
  | 'single-widget'  // Only one widget on canvas
  | 'unconnected'    // Multiple widgets but no connections
  | 'first-success'  // First pipeline runs successfully
  | 'error'          // Something went wrong
  | 'selection'      // User selected something
  | 'hover';         // User is hovering over something

export interface ProactiveSuggestion {
  id: string;
  /** The trigger that caused this suggestion */
  trigger: SuggestionTrigger;
  /** Friendly message to display */
  message: string;
  /** Optional icon/emoji for visual interest */
  icon?: string;
  /** Primary action button */
  primaryAction?: {
    label: string;
    action: () => void;
  };
  /** Secondary/alternative action */
  secondaryAction?: {
    label: string;
    action: () => void;
  };
  /** How long to show before auto-dismissing (ms, 0 = forever) */
  autoDissmissMs?: number;
  /** Priority for display ordering (higher = more important) */
  priority?: number;
  /** Should this interrupt other suggestions? */
  interrupt?: boolean;
}

// =============================================================================
// TRY THIS EXPERIMENTS
// =============================================================================

export interface TryThisExperiment {
  id: string;
  /** Short, catchy title */
  title: string;
  /** What it does in plain language */
  description: string;
  /** Icon/emoji for visual appeal */
  icon: string;
  /** Difficulty level for progressive disclosure */
  difficulty: 'easy' | 'medium' | 'challenging';
  /** Estimated time (displayed as "Quick" / "5 min" / etc.) */
  timeEstimate: string;
  /** Tags for filtering */
  tags: string[];
  /** The actual implementation */
  execute: () => void | Promise<void>;
  /** Optional preview image/animation */
  previewUrl?: string;
}

export interface TryThisCategory {
  id: string;
  name: string;
  icon: string;
  experiments: TryThisExperiment[];
}

// =============================================================================
// ACHIEVEMENTS / CELEBRATIONS
// =============================================================================

export type AchievementId =
  | 'first-widget'
  | 'first-connection'
  | 'first-pipeline'
  | 'flow-master'
  | 'experimenter'
  | 'problem-solver'
  | 'customizer'
  | 'speed-demon';

export interface Achievement {
  id: AchievementId;
  /** Display name */
  name: string;
  /** What the user did to earn it */
  description: string;
  /** Fun icon/emoji */
  icon: string;
  /** Celebration message shown when earned */
  celebrationMessage: string;
  /** Whether to show confetti animation */
  showConfetti?: boolean;
  /** Sound effect to play (if sounds enabled) */
  soundEffect?: 'success' | 'celebration' | 'levelup';
}

export interface UserProgress {
  /** Achievements earned */
  achievements: AchievementId[];
  /** Counts for tracking progress */
  stats: {
    widgetsCreated: number;
    connectionsCreated: number;
    pipelinesRun: number;
    experimentsCompleted: number;
    issuesFixed: number;
  };
  /** Timestamp of first interaction */
  firstInteraction?: number;
}

// =============================================================================
// CELEBRATION TYPES
// =============================================================================

export type CelebrationType =
  | 'confetti'      // Colorful confetti burst
  | 'sparkle'       // Subtle sparkle effect
  | 'pulse'         // Gentle pulse on element
  | 'bounce'        // Bouncy animation
  | 'glow';         // Soft glow effect

export interface CelebrationConfig {
  type: CelebrationType;
  /** Duration in ms */
  duration?: number;
  /** Target element for localized celebrations */
  targetElement?: HTMLElement | null;
  /** Message to display with celebration */
  message?: string;
  /** Achievement if this is an achievement celebration */
  achievement?: Achievement;
}

// =============================================================================
// PIPELINE WIZARD
// =============================================================================

export interface WizardStep {
  id: string;
  /** Question to ask */
  question: string;
  /** Friendly helper text */
  helperText?: string;
  /** Available options */
  options: WizardOption[];
  /** Allow custom text input */
  allowCustom?: boolean;
  /** Placeholder for custom input */
  customPlaceholder?: string;
}

export interface WizardOption {
  id: string;
  label: string;
  icon: string;
  /** What this translates to in technical terms (for AI) */
  technicalMapping: string;
}

export interface WizardResult {
  /** User's selections for each step */
  selections: Record<string, string>;
  /** Generated pipeline description for AI */
  pipelineDescription: string;
  /** Preview of what will be built */
  preview: {
    widgets: string[];
    connections: string[];
  };
}

// =============================================================================
// AI COMPANION STATE
// =============================================================================

export interface AICompanionState {
  /** Is the companion visible? */
  isVisible: boolean;
  /** Current suggestion being shown */
  currentSuggestion: ProactiveSuggestion | null;
  /** Queue of pending suggestions */
  suggestionQueue: ProactiveSuggestion[];
  /** Has the user dismissed companion for this session? */
  isDismissedForSession: boolean;
  /** User's interaction level (affects suggestion frequency) */
  engagementLevel: 'new' | 'learning' | 'comfortable' | 'expert';
}

// =============================================================================
// EXPLAIN MODE
// =============================================================================

export interface ExplainModeConfig {
  /** Is explain mode active? */
  enabled: boolean;
  /** Level of detail */
  detailLevel: 'simple' | 'standard' | 'technical';
  /** Show animated data flow? */
  showDataFlow: boolean;
  /** Highlight connections on hover? */
  highlightConnections: boolean;
}
