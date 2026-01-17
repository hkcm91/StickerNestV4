/**
 * AI Learning System Types
 *
 * Type definitions for the AI learning and self-improvement system.
 */

// ============================================================================
// Learning Status
// ============================================================================

export interface LearningStatus {
  /** Self-refinement score (0-100) */
  selfRefineScore: number;
  /** Self-refinement enabled */
  selfRefineEnabled: boolean;
  /** Trend for self-refine (percentage change) */
  selfRefineTrend?: number;

  /** Total feedback entries collected */
  totalFeedback: number;
  /** Feedback collection enabled */
  feedbackEnabled: boolean;
  /** Trend for feedback (percentage change) */
  feedbackTrend?: number;

  /** Total practice sessions */
  practiceCount: number;
  /** Practice mode enabled */
  practiceEnabled: boolean;
  /** Trend for practice (percentage change) */
  practiceTrend?: number;

  /** Overall accuracy rate (0-100) */
  accuracyRate: number;
  /** Average response time */
  avgResponseTime: string;
  /** Number of skills learned */
  skillsLearned: number;

  /** Last updated timestamp */
  lastUpdated: string;
}

// ============================================================================
// Feedback
// ============================================================================

export interface FeedbackEntry {
  /** Unique ID */
  id: string;
  /** User ID who submitted */
  userId: string;
  /** Type of feedback (e.g., "widget-generation", "code-completion") */
  type: string;
  /** Rating (1-5) */
  rating: number;
  /** Optional comment */
  comment?: string;
  /** Item being rated */
  itemId?: string;
  /** Timestamp */
  timestamp: string | number;
  /** Context data */
  context?: Record<string, any>;
}

export interface FeedbackTrends {
  /** Distribution of ratings (1-5) */
  distribution: Record<number, number>;
  /** Average rating */
  averageRating: number;
  /** Trend direction */
  trendDirection: 'up' | 'down' | 'stable';
  /** Percentage change */
  changePercent: number;
  /** Time period for trends */
  period: 'week' | 'month' | 'all';
}

// ============================================================================
// Skills
// ============================================================================

export interface SkillProficiency {
  /** Skill name */
  name: string;
  /** Category (e.g., "Code Generation", "Widget Design") */
  category?: string;
  /** Proficiency level (0-100) */
  proficiency: number;
  /** Number of practice sessions */
  practiceCount?: number;
  /** Last practiced timestamp */
  lastPracticed?: string;
  /** Improvement trajectory */
  trend?: 'improving' | 'stable' | 'declining';
}

// ============================================================================
// Insights
// ============================================================================

export interface LearningInsight {
  /** Insight ID */
  id: string;
  /** Insight type */
  type: 'improvement' | 'recommendation' | 'warning' | 'achievement';
  /** Insight text */
  message: string;
  /** Related metric */
  metric?: string;
  /** Timestamp */
  timestamp: string;
  /** Priority (1-10) */
  priority: number;
}

// ============================================================================
// Settings
// ============================================================================

export interface LearningSettings {
  /** Enable self-refinement */
  selfRefineEnabled: boolean;
  /** Enable feedback collection */
  feedbackEnabled: boolean;
  /** Enable practice mode */
  practiceEnabled: boolean;
  /** Auto-apply improvements */
  autoImprove: boolean;
  /** Collect anonymous analytics */
  collectAnonymousData: boolean;
}

// ============================================================================
// Orchestrator API
// ============================================================================

export interface AILearningOrchestratorAPI {
  /** Get current learning status */
  getLearningStatus(): Promise<LearningStatus>;
  /** Generate AI insights based on current data */
  generateInsights(): Promise<string[]>;
  /** Get feedback trends */
  getFeedbackTrends(period?: 'week' | 'month' | 'all'): Promise<FeedbackTrends>;
  /** Get feedback history */
  getFeedbackHistory(limit?: number): Promise<FeedbackEntry[]>;
  /** Submit new feedback */
  submitFeedback(entry: Omit<FeedbackEntry, 'id' | 'timestamp'>): Promise<void>;
  /** Get skill proficiencies */
  getSkillProficiencies(): Promise<SkillProficiency[]>;
  /** Get practice recommendations */
  getPracticeRecommendations(): Promise<string[]>;
  /** Get current settings */
  getSettings(): Promise<LearningSettings>;
  /** Update settings */
  updateSettings(settings: Partial<LearningSettings>): Promise<void>;
}
