/**
 * User Feedback Service (Phase 5b: RLHF-lite)
 *
 * Manages user feedback for AI widgets to enable learning from:
 * - Star ratings on AI outputs
 * - User corrections to AI-generated content
 * - Written feedback and suggestions
 *
 * This service implements a lightweight RLHF (Reinforcement Learning from
 * Human Feedback) pattern to help AI widgets improve over time.
 */

import { supabaseClient, isLocalDevMode } from '../supabaseClient';
import { eventBus } from '../../runtime/EventBus';
import type { FeedbackEntry, LearnedPattern } from '../../types/ai-memory';
import type {
  DateRange,
  FeedbackTrends,
  WeakArea,
  ImprovementInsight,
  PreferencePattern,
  CorrectionPattern,
  ConfidenceAdjustment,
  FeedbackHistoryEntry,
  AIFeedbackHistoryRow,
  AILearningRecordRow,
  FeedbackSubmittedEvent,
  FeedbackAnalyzedEvent,
  PatternLearnedEvent,
  PromptEnhancement,
} from '../../types/ai-learning';

// ============================================
// Constants
// ============================================

const DEFAULT_MIN_FEEDBACK_COUNT = 5;
const DEFAULT_MIN_SAMPLES = 3;
const WEAK_AREA_THRESHOLD = 3.0; // Ratings below this are considered weak
const HIGH_RATING_THRESHOLD = 4; // Ratings at or above this indicate preference
const TREND_COMPARISON_RATIO = 0.5; // Compare first half vs second half

// ============================================
// User Feedback Service Class
// ============================================

export class UserFeedbackService {
  private userId: string;
  private widgetId: string;

  constructor(userId: string, widgetId: string) {
    this.userId = userId;
    this.widgetId = widgetId;
  }

  // ============================================
  // Feedback Collection
  // ============================================

  /**
   * Store user feedback for an AI output
   */
  async submitFeedback(entry: FeedbackEntry): Promise<string> {
    if (isLocalDevMode || !supabaseClient) {
      const localId = `local_feedback_${Date.now()}`;
      this.emitFeedbackSubmitted(localId, entry);
      return localId;
    }

    const { data, error } = await supabaseClient
      .from('ai_feedback_history')
      .insert({
        user_id: this.userId,
        widget_id: this.widgetId,
        task_description: entry.taskDescription,
        ai_output: entry.aiOutput,
        rating: entry.rating,
        feedback_text: entry.feedbackText ?? null,
        corrections: entry.corrections ?? null,
      })
      .select('id')
      .single();

    if (error) {
      throw new Error(`Failed to submit feedback: ${error.message}`);
    }

    this.emitFeedbackSubmitted(data.id, entry);
    return data.id;
  }

  /**
   * Quick rating submission for a task
   */
  async submitRating(taskId: string, rating: 1 | 2 | 3 | 4 | 5): Promise<string> {
    // taskId here refers to a logical task, not a feedback entry
    // We create a minimal feedback entry with just the rating
    return this.submitFeedback({
      taskDescription: `Task: ${taskId}`,
      aiOutput: '', // Will be filled by widget if needed
      rating,
    });
  }

  /**
   * Submit a user correction to AI output
   */
  async submitCorrection(
    taskId: string,
    original: string,
    corrected: string
  ): Promise<string> {
    return this.submitFeedback({
      taskDescription: `Task: ${taskId}`,
      aiOutput: original,
      rating: 3, // Neutral - correction implies not perfect but usable
      corrections: [{ original, corrected }],
    });
  }

  // ============================================
  // Feedback Analysis
  // ============================================

  /**
   * Analyze feedback trends over a time period
   */
  async analyzeFeedbackTrends(
    domain?: string,
    timeRange?: DateRange
  ): Promise<FeedbackTrends> {
    const feedback = await this.getFeedbackHistory(domain, timeRange);

    if (feedback.length === 0) {
      return this.createEmptyTrends(timeRange);
    }

    // Calculate rating distribution
    const ratingDistribution: Record<1 | 2 | 3 | 4 | 5, number> = {
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
    };

    let totalRating = 0;
    for (const entry of feedback) {
      ratingDistribution[entry.rating as 1 | 2 | 3 | 4 | 5]++;
      totalRating += entry.rating;
    }

    const averageRating = totalRating / feedback.length;

    // Calculate trend by comparing first half to second half
    const sortedFeedback = [...feedback].sort(
      (a, b) => a.createdAt.getTime() - b.createdAt.getTime()
    );
    const midpoint = Math.floor(sortedFeedback.length * TREND_COMPARISON_RATIO);
    const firstHalf = sortedFeedback.slice(0, midpoint);
    const secondHalf = sortedFeedback.slice(midpoint);

    const firstHalfAvg = this.calculateAverageRating(firstHalf);
    const secondHalfAvg = this.calculateAverageRating(secondHalf);

    let trendDirection: 'improving' | 'declining' | 'stable';
    const changePercent =
      firstHalfAvg > 0
        ? ((secondHalfAvg - firstHalfAvg) / firstHalfAvg) * 100
        : 0;

    if (changePercent > 5) {
      trendDirection = 'improving';
    } else if (changePercent < -5) {
      trendDirection = 'declining';
    } else {
      trendDirection = 'stable';
    }

    const trends: FeedbackTrends = {
      averageRating,
      ratingDistribution,
      trendDirection,
      changePercent,
      periodStart:
        timeRange?.start ?? sortedFeedback[0]?.createdAt ?? new Date(),
      periodEnd:
        timeRange?.end ??
        sortedFeedback[sortedFeedback.length - 1]?.createdAt ??
        new Date(),
    };

    this.emitFeedbackAnalyzed('trends', 1);
    return trends;
  }

  /**
   * Identify task types with consistently low ratings
   */
  async identifyWeakAreas(): Promise<WeakArea[]> {
    const feedback = await this.getFeedbackHistory();

    if (feedback.length === 0) {
      return [];
    }

    // Group feedback by domain (extracted from task description)
    const domainGroups = new Map<string, FeedbackHistoryEntry[]>();

    for (const entry of feedback) {
      const domain = this.extractDomain(entry.taskDescription);
      const existing = domainGroups.get(domain) || [];
      existing.push(entry);
      domainGroups.set(domain, existing);
    }

    // Find weak areas
    const weakAreas: WeakArea[] = [];

    for (const [domain, entries] of domainGroups) {
      if (entries.length < DEFAULT_MIN_FEEDBACK_COUNT) {
        continue; // Not enough data
      }

      const avgRating = this.calculateAverageRating(entries);

      if (avgRating < WEAK_AREA_THRESHOLD) {
        const complaints = this.extractComplaints(entries);
        const improvements = this.generateImprovementSuggestions(
          domain,
          complaints
        );

        weakAreas.push({
          domain,
          averageRating: avgRating,
          feedbackCount: entries.length,
          commonComplaints: complaints,
          suggestedImprovements: improvements,
        });
      }
    }

    // Sort by average rating (worst first)
    weakAreas.sort((a, b) => a.averageRating - b.averageRating);

    this.emitFeedbackAnalyzed('weakAreas', weakAreas.length);
    return weakAreas;
  }

  /**
   * Extract actionable insights from user corrections
   */
  async extractImprovementInsights(
    minFeedbackCount: number = DEFAULT_MIN_FEEDBACK_COUNT
  ): Promise<ImprovementInsight[]> {
    const feedback = await this.getFeedbackHistory();
    const corrections = feedback.filter(
      (f) => f.corrections && f.corrections.length > 0
    );

    if (corrections.length < minFeedbackCount) {
      return [];
    }

    // Analyze correction patterns
    const patternMap = new Map<
      string,
      { examples: Array<{ original: string; corrected: string }>; count: number }
    >();

    for (const entry of corrections) {
      for (const correction of entry.corrections || []) {
        const pattern = this.categorizeCorrection(
          correction.original,
          correction.corrected
        );
        const existing = patternMap.get(pattern) || { examples: [], count: 0 };
        existing.count++;
        if (existing.examples.length < 3) {
          existing.examples.push(correction);
        }
        patternMap.set(pattern, existing);
      }
    }

    // Convert to insights
    const insights: ImprovementInsight[] = [];

    for (const [pattern, data] of patternMap) {
      if (data.count >= 2) {
        // At least 2 occurrences
        insights.push({
          pattern,
          frequency: data.count,
          confidence: Math.min(data.count / 10, 1), // Cap at 1.0
          examples: data.examples,
        });
      }
    }

    // Sort by frequency
    insights.sort((a, b) => b.frequency - a.frequency);

    this.emitFeedbackAnalyzed('insights', insights.length);
    return insights;
  }

  // ============================================
  // Pattern Learning from Feedback
  // ============================================

  /**
   * Learn patterns from user corrections
   */
  async learnFromCorrections(
    minSamples: number = DEFAULT_MIN_SAMPLES
  ): Promise<CorrectionPattern[]> {
    const feedback = await this.getFeedbackHistory();
    const withCorrections = feedback.filter(
      (f) => f.corrections && f.corrections.length > 0
    );

    if (withCorrections.length < minSamples) {
      return [];
    }

    // Group corrections by category
    const categoryGroups = new Map<
      string,
      Array<{
        original: string;
        corrected: string;
        taskContext: string;
      }>
    >();

    for (const entry of withCorrections) {
      for (const correction of entry.corrections || []) {
        const category = this.categorizeCorrection(
          correction.original,
          correction.corrected
        );
        const existing = categoryGroups.get(category) || [];
        existing.push({
          ...correction,
          taskContext: entry.taskDescription,
        });
        categoryGroups.set(category, existing);
      }
    }

    // Create learned patterns
    const patterns: CorrectionPattern[] = [];

    for (const [category, examples] of categoryGroups) {
      if (examples.length >= minSamples) {
        const pattern: CorrectionPattern = {
          id: `correction_${category}_${Date.now()}`,
          category,
          originalPattern: this.extractCommonPattern(
            examples.map((e) => e.original)
          ),
          preferredPattern: this.extractCommonPattern(
            examples.map((e) => e.corrected)
          ),
          occurrences: examples.length,
          confidence: Math.min(examples.length / 10, 1),
          examples: examples.slice(0, 5), // Keep top 5 examples
        };

        patterns.push(pattern);

        // Store pattern in database
        await this.storeLearnedPattern({
          id: pattern.id,
          learningType: 'user_feedback',
          taskDomain: category,
          patternType: 'preference',
          patternContent: pattern as unknown as Record<string, unknown>,
          successCount: examples.length,
          failureCount: 0,
          confidence: pattern.confidence,
          createdAt: new Date(),
        });

        this.emitPatternLearned('correction', pattern.id, category, pattern.confidence);
      }
    }

    return patterns;
  }

  /**
   * Learn what users prefer based on high-rated outputs
   */
  async learnFromRatings(
    minSamples: number = DEFAULT_MIN_SAMPLES
  ): Promise<PreferencePattern[]> {
    const feedback = await this.getFeedbackHistory();
    const highRated = feedback.filter((f) => f.rating >= HIGH_RATING_THRESHOLD);

    if (highRated.length < minSamples) {
      return [];
    }

    // Group by domain
    const domainGroups = new Map<string, FeedbackHistoryEntry[]>();

    for (const entry of highRated) {
      const domain = this.extractDomain(entry.taskDescription);
      const existing = domainGroups.get(domain) || [];
      existing.push(entry);
      domainGroups.set(domain, existing);
    }

    // Extract preferences per domain
    const patterns: PreferencePattern[] = [];

    for (const [domain, entries] of domainGroups) {
      if (entries.length >= minSamples) {
        const preferenceDescription = this.extractPreferenceFromHighRated(entries);
        const pattern: PreferencePattern = {
          id: `preference_${domain}_${Date.now()}`,
          domain,
          preferenceDescription,
          confidence: Math.min(entries.length / 20, 1),
          supportingFeedbackCount: entries.length,
          discoveredAt: new Date(),
          updatedAt: new Date(),
        };

        patterns.push(pattern);

        // Store pattern
        await this.storeLearnedPattern({
          id: pattern.id,
          learningType: 'user_feedback',
          taskDomain: domain,
          patternType: 'preference',
          patternContent: pattern as unknown as Record<string, unknown>,
          successCount: entries.length,
          failureCount: 0,
          confidence: pattern.confidence,
          createdAt: new Date(),
        });

        this.emitPatternLearned('preference', pattern.id, domain, pattern.confidence);
      }
    }

    return patterns;
  }

  /**
   * Get learned user preferences for a domain
   */
  async getPreferencePatterns(domain: string): Promise<PreferencePattern[]> {
    if (isLocalDevMode || !supabaseClient) {
      return [];
    }

    const { data, error } = await supabaseClient
      .from('ai_learning_records')
      .select('*')
      .eq('user_id', this.userId)
      .eq('widget_id', this.widgetId)
      .eq('learning_type', 'user_feedback')
      .eq('pattern_type', 'preference')
      .eq('task_domain', domain)
      .order('confidence', { ascending: false });

    if (error) {
      console.error('Failed to get preference patterns:', error);
      return [];
    }

    return (data as AILearningRecordRow[]).map((row) => ({
      id: row.id,
      domain: row.task_domain,
      preferenceDescription:
        (row.pattern_content as Record<string, unknown>).preferenceDescription as string ||
        '',
      confidence: row.confidence,
      supportingFeedbackCount: row.success_count,
      discoveredAt: new Date(row.created_at),
      updatedAt: new Date(row.last_used_at || row.created_at),
    }));
  }

  // ============================================
  // Feedback Integration with AI
  // ============================================

  /**
   * Enhance a prompt with learned preferences
   */
  async enhancePromptWithFeedback(
    basePrompt: string,
    domain: string
  ): Promise<PromptEnhancement> {
    const preferences = await this.getPreferencePatterns(domain);
    const weakAreas = await this.identifyWeakAreas();

    if (preferences.length === 0 && weakAreas.length === 0) {
      return {
        enhancedPrompt: basePrompt,
        appliedPreferences: [],
        confidence: 0.5, // Default confidence
      };
    }

    // Build enhancement based on preferences and weak areas
    const enhancements: string[] = [];
    const appliedPreferences: string[] = [];
    let totalConfidence = 0;

    // Apply preferences
    for (const pref of preferences.slice(0, 3)) {
      // Top 3 preferences
      enhancements.push(`User preference: ${pref.preferenceDescription}`);
      appliedPreferences.push(pref.preferenceDescription);
      totalConfidence += pref.confidence;
    }

    // Avoid weak areas
    const relevantWeakAreas = weakAreas.filter((w) => w.domain === domain);
    for (const weak of relevantWeakAreas.slice(0, 2)) {
      // Top 2 weak areas to avoid
      enhancements.push(
        `Avoid: ${weak.commonComplaints.slice(0, 2).join(', ')}`
      );
    }

    // Build enhanced prompt
    let enhancedPrompt = basePrompt;
    if (enhancements.length > 0) {
      enhancedPrompt = `${basePrompt}\n\n[Based on user feedback:]\n${enhancements.join('\n')}`;
    }

    const avgConfidence =
      preferences.length > 0 ? totalConfidence / preferences.length : 0.5;

    return {
      enhancedPrompt,
      appliedPreferences,
      confidence: avgConfidence,
    };
  }

  /**
   * Get relevant past feedback for context
   */
  async getRelevantFeedback(
    task: string,
    limit: number = 5
  ): Promise<FeedbackHistoryEntry[]> {
    const allFeedback = await this.getFeedbackHistory();
    const domain = this.extractDomain(task);

    // Filter by similar domain
    const relevant = allFeedback.filter(
      (f) => this.extractDomain(f.taskDescription) === domain
    );

    // Sort by recency and rating (prefer recent high-rated feedback)
    relevant.sort((a, b) => {
      const ratingDiff = b.rating - a.rating;
      if (ratingDiff !== 0) return ratingDiff;
      return b.createdAt.getTime() - a.createdAt.getTime();
    });

    return relevant.slice(0, limit);
  }

  /**
   * Calculate confidence adjustment based on feedback history
   */
  async calculateConfidenceAdjustment(
    domain: string
  ): Promise<ConfidenceAdjustment> {
    const feedback = await this.getFeedbackHistory(domain);

    if (feedback.length < DEFAULT_MIN_FEEDBACK_COUNT) {
      return {
        domain,
        baseConfidence: 0.5,
        adjustmentFactor: 0,
        adjustedConfidence: 0.5,
        feedbackCount: feedback.length,
        reason: 'Insufficient feedback data for adjustment',
      };
    }

    const avgRating = this.calculateAverageRating(feedback);
    const baseConfidence = 0.5;

    // Calculate adjustment factor: map rating 1-5 to adjustment -0.3 to +0.3
    const adjustmentFactor = ((avgRating - 3) / 2) * 0.3;
    const adjustedConfidence = Math.max(
      0.1,
      Math.min(0.95, baseConfidence + adjustmentFactor)
    );

    let reason: string;
    if (adjustmentFactor > 0.1) {
      reason = `High user satisfaction (avg: ${avgRating.toFixed(1)}) suggests increased confidence`;
    } else if (adjustmentFactor < -0.1) {
      reason = `Low user satisfaction (avg: ${avgRating.toFixed(1)}) suggests decreased confidence`;
    } else {
      reason = `Moderate user satisfaction (avg: ${avgRating.toFixed(1)}) maintains baseline confidence`;
    }

    return {
      domain,
      baseConfidence,
      adjustmentFactor,
      adjustedConfidence,
      feedbackCount: feedback.length,
      reason,
    };
  }

  // ============================================
  // Private Helpers
  // ============================================

  /**
   * Get feedback history from database
   */
  private async getFeedbackHistory(
    domain?: string,
    timeRange?: DateRange
  ): Promise<FeedbackHistoryEntry[]> {
    if (isLocalDevMode || !supabaseClient) {
      return [];
    }

    let query = supabaseClient
      .from('ai_feedback_history')
      .select('*')
      .eq('user_id', this.userId)
      .eq('widget_id', this.widgetId)
      .order('created_at', { ascending: false });

    if (timeRange) {
      query = query
        .gte('created_at', timeRange.start.toISOString())
        .lte('created_at', timeRange.end.toISOString());
    }

    const { data, error } = await query;

    if (error) {
      console.error('Failed to get feedback history:', error);
      return [];
    }

    const entries = (data as AIFeedbackHistoryRow[]).map((row) => ({
      id: row.id,
      taskDescription: row.task_description,
      aiOutput: row.ai_output,
      rating: row.rating as 1 | 2 | 3 | 4 | 5,
      feedbackText: row.feedback_text ?? undefined,
      corrections: row.corrections ?? undefined,
      createdAt: new Date(row.created_at),
      domain: this.extractDomain(row.task_description),
    }));

    // Filter by domain if specified
    if (domain) {
      return entries.filter((e) => e.domain === domain);
    }

    return entries;
  }

  /**
   * Store a learned pattern in the database
   */
  private async storeLearnedPattern(pattern: LearnedPattern): Promise<void> {
    if (isLocalDevMode || !supabaseClient) {
      return;
    }

    await supabaseClient.from('ai_learning_records').upsert({
      id: pattern.id,
      user_id: this.userId,
      widget_id: this.widgetId,
      learning_type: pattern.learningType,
      task_domain: pattern.taskDomain,
      pattern_type: pattern.patternType,
      pattern_content: pattern.patternContent,
      success_count: pattern.successCount,
      failure_count: pattern.failureCount,
      confidence: pattern.confidence,
      last_used_at: new Date().toISOString(),
    });
  }

  /**
   * Extract domain from task description
   */
  private extractDomain(taskDescription: string): string {
    // Simple heuristic: use first word or phrase before colon
    const colonIndex = taskDescription.indexOf(':');
    if (colonIndex > 0 && colonIndex < 30) {
      return taskDescription.substring(0, colonIndex).trim().toLowerCase();
    }

    // Use first few words
    const words = taskDescription.split(' ').slice(0, 3);
    return words.join('_').toLowerCase().replace(/[^a-z0-9_]/g, '');
  }

  /**
   * Calculate average rating from feedback entries
   */
  private calculateAverageRating(entries: FeedbackHistoryEntry[]): number {
    if (entries.length === 0) return 0;
    const sum = entries.reduce((acc, e) => acc + e.rating, 0);
    return sum / entries.length;
  }

  /**
   * Extract common complaints from low-rated feedback
   */
  private extractComplaints(entries: FeedbackHistoryEntry[]): string[] {
    const complaints: string[] = [];
    const lowRated = entries.filter((e) => e.rating <= 2);

    for (const entry of lowRated) {
      if (entry.feedbackText) {
        complaints.push(entry.feedbackText);
      }
    }

    // Return unique complaints (simple dedup)
    return [...new Set(complaints)].slice(0, 5);
  }

  /**
   * Generate improvement suggestions based on complaints
   */
  private generateImprovementSuggestions(
    domain: string,
    complaints: string[]
  ): string[] {
    const suggestions: string[] = [];

    // Simple rule-based suggestions
    if (complaints.some((c) => c.toLowerCase().includes('too long'))) {
      suggestions.push('Provide more concise responses');
    }
    if (complaints.some((c) => c.toLowerCase().includes('too short'))) {
      suggestions.push('Include more detail in responses');
    }
    if (complaints.some((c) => c.toLowerCase().includes('wrong'))) {
      suggestions.push('Verify accuracy of information');
    }
    if (complaints.some((c) => c.toLowerCase().includes('unclear'))) {
      suggestions.push('Use clearer explanations');
    }

    // Add domain-specific suggestion
    suggestions.push(`Review ${domain} best practices`);

    return suggestions;
  }

  /**
   * Categorize a correction by type
   */
  private categorizeCorrection(original: string, corrected: string): string {
    const origLower = original.toLowerCase();
    const corrLower = corrected.toLowerCase();

    // Check for common correction patterns
    if (corrected.length > original.length * 1.5) {
      return 'too_brief';
    }
    if (corrected.length < original.length * 0.7) {
      return 'too_verbose';
    }
    if (corrLower !== origLower && corrected.length === original.length) {
      return 'word_choice';
    }
    if (original.split('.').length !== corrected.split('.').length) {
      return 'structure';
    }

    return 'general';
  }

  /**
   * Extract common pattern from multiple strings
   */
  private extractCommonPattern(strings: string[]): string {
    if (strings.length === 0) return '';
    if (strings.length === 1) return strings[0];

    // Simple approach: find the shortest string as representative
    return strings.reduce((a, b) => (a.length <= b.length ? a : b));
  }

  /**
   * Extract preference description from high-rated entries
   */
  private extractPreferenceFromHighRated(
    entries: FeedbackHistoryEntry[]
  ): string {
    // Find common characteristics in high-rated outputs
    const avgLength =
      entries.reduce((acc, e) => acc + e.aiOutput.length, 0) / entries.length;

    const descriptors: string[] = [];

    if (avgLength < 200) {
      descriptors.push('concise');
    } else if (avgLength > 500) {
      descriptors.push('detailed');
    }

    // Check for patterns in feedback text
    const positiveTerms = entries
      .filter((e) => e.feedbackText)
      .map((e) => e.feedbackText!)
      .join(' ')
      .toLowerCase();

    if (positiveTerms.includes('helpful')) descriptors.push('helpful');
    if (positiveTerms.includes('clear')) descriptors.push('clear');
    if (positiveTerms.includes('accurate')) descriptors.push('accurate');

    return descriptors.length > 0
      ? `Users prefer ${descriptors.join(', ')} responses`
      : 'Users appreciate quality responses';
  }

  /**
   * Create empty trends result
   */
  private createEmptyTrends(timeRange?: DateRange): FeedbackTrends {
    const now = new Date();
    return {
      averageRating: 0,
      ratingDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      trendDirection: 'stable',
      changePercent: 0,
      periodStart: timeRange?.start ?? now,
      periodEnd: timeRange?.end ?? now,
    };
  }

  // ============================================
  // Event Emitters
  // ============================================

  private emitFeedbackSubmitted(
    feedbackId: string,
    entry: FeedbackEntry
  ): void {
    const event: FeedbackSubmittedEvent = {
      widgetId: this.widgetId,
      feedbackId,
      rating: entry.rating,
      hasCorrections: !!(entry.corrections && entry.corrections.length > 0),
    };
    eventBus.emitSimple('ai:feedback:submitted', event);
  }

  private emitFeedbackAnalyzed(
    analysisType: 'trends' | 'weakAreas' | 'insights',
    resultCount: number
  ): void {
    const event: FeedbackAnalyzedEvent = {
      widgetId: this.widgetId,
      analysisType,
      resultCount,
    };
    eventBus.emitSimple('ai:feedback:analyzed', event);
  }

  private emitPatternLearned(
    patternType: 'correction' | 'preference' | 'rating',
    patternId: string,
    domain: string,
    confidence: number
  ): void {
    const event: PatternLearnedEvent = {
      widgetId: this.widgetId,
      patternType,
      patternId,
      domain,
      confidence,
    };
    eventBus.emitSimple('ai:pattern:learned', event);
  }
}

// ============================================
// Service Factory
// ============================================

const serviceCache = new Map<string, UserFeedbackService>();

export function getUserFeedbackService(
  userId: string,
  widgetId: string
): UserFeedbackService {
  const cacheKey = `${userId}:${widgetId}`;
  let service = serviceCache.get(cacheKey);

  if (!service) {
    service = new UserFeedbackService(userId, widgetId);
    serviceCache.set(cacheKey, service);
  }

  return service;
}

/**
 * Clear all cached services
 */
export function clearUserFeedbackServices(): void {
  serviceCache.clear();
}
