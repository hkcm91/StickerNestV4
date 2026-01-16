/**
 * User Feedback Service Tests (Phase 5b: RLHF-lite)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  UserFeedbackService,
  getUserFeedbackService,
  clearUserFeedbackServices,
} from '../learning/UserFeedbackService';

// Mock supabase client
const mockFrom = vi.fn();
const mockRpc = vi.fn();

vi.mock('../supabaseClient', () => ({
  supabaseClient: {
    from: (...args: unknown[]) => mockFrom(...args),
    rpc: (...args: unknown[]) => mockRpc(...args),
  },
  isLocalDevMode: false,
}));

// Mock event bus
const mockEmit = vi.fn();
vi.mock('../eventBus', () => ({
  eventBus: {
    emit: (...args: unknown[]) => mockEmit(...args),
    on: vi.fn(),
  },
}));

describe('UserFeedbackService', () => {
  let service: UserFeedbackService;
  const testUserId = 'test-user-123';
  const testWidgetId = 'test-widget-456';

  beforeEach(() => {
    service = new UserFeedbackService(testUserId, testWidgetId);
    vi.clearAllMocks();
    clearUserFeedbackServices();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  // ============================================
  // Feedback Collection Tests
  // ============================================

  describe('submitFeedback', () => {
    it('stores feedback with all fields', async () => {
      const mockInsert = vi.fn().mockReturnThis();
      const mockSelect = vi.fn().mockReturnThis();
      const mockSingle = vi.fn().mockResolvedValue({
        data: { id: 'feedback-1' },
        error: null,
      });

      mockFrom.mockReturnValueOnce({
        insert: mockInsert,
        select: mockSelect,
        single: mockSingle,
      });

      const id = await service.submitFeedback({
        taskDescription: 'Write a poem',
        aiOutput: 'Roses are red...',
        rating: 4,
        feedbackText: 'Good but could be more creative',
        corrections: [{ original: 'red', corrected: 'crimson' }],
      });

      expect(id).toBe('feedback-1');
      expect(mockFrom).toHaveBeenCalledWith('ai_feedback_history');
      expect(mockInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: testUserId,
          widget_id: testWidgetId,
          task_description: 'Write a poem',
          ai_output: 'Roses are red...',
          rating: 4,
          feedback_text: 'Good but could be more creative',
          corrections: [{ original: 'red', corrected: 'crimson' }],
        })
      );
    });

    it('emits feedback submitted event', async () => {
      mockFrom.mockReturnValueOnce({
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { id: 'feedback-1' },
          error: null,
        }),
      });

      await service.submitFeedback({
        taskDescription: 'Test task',
        aiOutput: 'Test output',
        rating: 5,
      });

      expect(mockEmit).toHaveBeenCalledWith(
        'ai:feedback:submitted',
        expect.objectContaining({
          widgetId: testWidgetId,
          feedbackId: 'feedback-1',
          rating: 5,
          hasCorrections: false,
        })
      );
    });

    it('handles submission errors', async () => {
      mockFrom.mockReturnValueOnce({
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: null,
          error: { message: 'Database error' },
        }),
      });

      await expect(
        service.submitFeedback({
          taskDescription: 'Test',
          aiOutput: 'Output',
          rating: 3,
        })
      ).rejects.toThrow('Failed to submit feedback');
    });
  });

  describe('submitRating', () => {
    it('creates feedback with just rating', async () => {
      const mockInsert = vi.fn().mockReturnThis();

      mockFrom.mockReturnValueOnce({
        insert: mockInsert,
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { id: 'rating-1' },
          error: null,
        }),
      });

      const id = await service.submitRating('task-123', 5);

      expect(id).toBe('rating-1');
      expect(mockInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          rating: 5,
          task_description: expect.stringContaining('task-123'),
        })
      );
    });
  });

  describe('submitCorrection', () => {
    it('creates feedback with correction', async () => {
      const mockInsert = vi.fn().mockReturnThis();

      mockFrom.mockReturnValueOnce({
        insert: mockInsert,
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { id: 'correction-1' },
          error: null,
        }),
      });

      const id = await service.submitCorrection(
        'task-456',
        'Original text',
        'Corrected text'
      );

      expect(id).toBe('correction-1');
      expect(mockInsert).toHaveBeenCalledWith(
        expect.objectContaining({
          ai_output: 'Original text',
          corrections: [{ original: 'Original text', corrected: 'Corrected text' }],
          rating: 3, // Neutral rating for corrections
        })
      );
    });
  });

  // ============================================
  // Feedback Analysis Tests
  // ============================================

  describe('analyzeFeedbackTrends', () => {
    it('calculates correct rating distribution', async () => {
      const mockFeedback = [
        createMockFeedbackRow('1', 5, new Date('2024-01-01')),
        createMockFeedbackRow('2', 4, new Date('2024-01-02')),
        createMockFeedbackRow('3', 5, new Date('2024-01-03')),
        createMockFeedbackRow('4', 3, new Date('2024-01-04')),
        createMockFeedbackRow('5', 4, new Date('2024-01-05')),
      ];

      setupMockFeedbackQuery(mockFeedback);

      const trends = await service.analyzeFeedbackTrends();

      expect(trends.ratingDistribution).toEqual({
        1: 0,
        2: 0,
        3: 1,
        4: 2,
        5: 2,
      });
      expect(trends.averageRating).toBeCloseTo(4.2, 1);
    });

    it('identifies improving trend', async () => {
      const mockFeedback = [
        createMockFeedbackRow('1', 2, new Date('2024-01-01')),
        createMockFeedbackRow('2', 3, new Date('2024-01-02')),
        createMockFeedbackRow('3', 4, new Date('2024-01-03')),
        createMockFeedbackRow('4', 4, new Date('2024-01-04')),
        createMockFeedbackRow('5', 5, new Date('2024-01-05')),
        createMockFeedbackRow('6', 5, new Date('2024-01-06')),
      ];

      setupMockFeedbackQuery(mockFeedback);

      const trends = await service.analyzeFeedbackTrends();

      expect(trends.trendDirection).toBe('improving');
      expect(trends.changePercent).toBeGreaterThan(0);
    });

    it('identifies declining trend', async () => {
      const mockFeedback = [
        createMockFeedbackRow('1', 5, new Date('2024-01-01')),
        createMockFeedbackRow('2', 5, new Date('2024-01-02')),
        createMockFeedbackRow('3', 4, new Date('2024-01-03')),
        createMockFeedbackRow('4', 3, new Date('2024-01-04')),
        createMockFeedbackRow('5', 2, new Date('2024-01-05')),
        createMockFeedbackRow('6', 2, new Date('2024-01-06')),
      ];

      setupMockFeedbackQuery(mockFeedback);

      const trends = await service.analyzeFeedbackTrends();

      expect(trends.trendDirection).toBe('declining');
      expect(trends.changePercent).toBeLessThan(0);
    });

    it('handles empty feedback', async () => {
      setupMockFeedbackQuery([]);

      const trends = await service.analyzeFeedbackTrends();

      expect(trends.averageRating).toBe(0);
      expect(trends.trendDirection).toBe('stable');
      expect(trends.ratingDistribution).toEqual({ 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 });
    });

    it('emits feedback analyzed event', async () => {
      setupMockFeedbackQuery([
        createMockFeedbackRow('1', 4, new Date()),
      ]);

      await service.analyzeFeedbackTrends();

      expect(mockEmit).toHaveBeenCalledWith(
        'ai:feedback:analyzed',
        expect.objectContaining({
          widgetId: testWidgetId,
          analysisType: 'trends',
        })
      );
    });
  });

  describe('identifyWeakAreas', () => {
    it('identifies areas with low ratings', async () => {
      const mockFeedback = [
        createMockFeedbackRow('1', 2, new Date(), 'Writing: poem'),
        createMockFeedbackRow('2', 2, new Date(), 'Writing: story'),
        createMockFeedbackRow('3', 1, new Date(), 'Writing: essay'),
        createMockFeedbackRow('4', 2, new Date(), 'Writing: haiku'),
        createMockFeedbackRow('5', 2, new Date(), 'Writing: lyrics'),
        createMockFeedbackRow('6', 5, new Date(), 'Math: calculation'),
        createMockFeedbackRow('7', 5, new Date(), 'Math: equation'),
        createMockFeedbackRow('8', 5, new Date(), 'Math: algebra'),
        createMockFeedbackRow('9', 5, new Date(), 'Math: geometry'),
        createMockFeedbackRow('10', 5, new Date(), 'Math: stats'),
      ];

      setupMockFeedbackQuery(mockFeedback);

      const weakAreas = await service.identifyWeakAreas();

      expect(weakAreas.length).toBeGreaterThan(0);
      expect(weakAreas[0].domain).toBe('writing');
      expect(weakAreas[0].averageRating).toBeLessThan(3);
    });

    it('requires minimum feedback count', async () => {
      // Only 2 entries for 'writing' - not enough
      const mockFeedback = [
        createMockFeedbackRow('1', 1, new Date(), 'Writing: poem'),
        createMockFeedbackRow('2', 1, new Date(), 'Writing: story'),
      ];

      setupMockFeedbackQuery(mockFeedback);

      const weakAreas = await service.identifyWeakAreas();

      expect(weakAreas.length).toBe(0);
    });

    it('extracts complaints from feedback text', async () => {
      const mockFeedback = [
        createMockFeedbackRow('1', 1, new Date(), 'Writing: test', 'Too verbose'),
        createMockFeedbackRow('2', 2, new Date(), 'Writing: test', 'Too long'),
        createMockFeedbackRow('3', 1, new Date(), 'Writing: test', 'Unclear'),
        createMockFeedbackRow('4', 2, new Date(), 'Writing: test', 'Too verbose'),
        createMockFeedbackRow('5', 1, new Date(), 'Writing: test', 'Wrong info'),
      ];

      setupMockFeedbackQuery(mockFeedback);

      const weakAreas = await service.identifyWeakAreas();

      expect(weakAreas[0].commonComplaints).toContain('Too verbose');
      expect(weakAreas[0].commonComplaints).toContain('Too long');
    });
  });

  describe('extractImprovementInsights', () => {
    it('extracts patterns from corrections', async () => {
      const mockFeedback = [
        createMockFeedbackRowWithCorrections('1', 3, [
          { original: 'brief response', corrected: 'detailed explanation with examples' },
        ]),
        createMockFeedbackRowWithCorrections('2', 3, [
          { original: 'short answer', corrected: 'comprehensive answer with context' },
        ]),
        createMockFeedbackRowWithCorrections('3', 3, [
          { original: 'quick reply', corrected: 'thorough response with reasoning' },
        ]),
        createMockFeedbackRowWithCorrections('4', 3, [
          { original: 'minimal text', corrected: 'expanded explanation' },
        ]),
        createMockFeedbackRowWithCorrections('5', 3, [
          { original: 'terse', corrected: 'verbose and detailed' },
        ]),
      ];

      setupMockFeedbackQuery(mockFeedback);

      const insights = await service.extractImprovementInsights();

      expect(insights.length).toBeGreaterThan(0);
      expect(insights[0]).toHaveProperty('pattern');
      expect(insights[0]).toHaveProperty('frequency');
      expect(insights[0]).toHaveProperty('confidence');
      expect(insights[0]).toHaveProperty('examples');
    });

    it('requires minimum feedback count', async () => {
      const mockFeedback = [
        createMockFeedbackRowWithCorrections('1', 3, [
          { original: 'a', corrected: 'b' },
        ]),
      ];

      setupMockFeedbackQuery(mockFeedback);

      const insights = await service.extractImprovementInsights(5);

      expect(insights.length).toBe(0);
    });
  });

  // ============================================
  // Pattern Learning Tests
  // ============================================

  describe('learnFromCorrections', () => {
    it('creates correction patterns from feedback', async () => {
      const mockFeedback = [
        createMockFeedbackRowWithCorrections('1', 3, [
          { original: 'too short', corrected: 'much longer response' },
        ]),
        createMockFeedbackRowWithCorrections('2', 3, [
          { original: 'brief', corrected: 'detailed' },
        ]),
        createMockFeedbackRowWithCorrections('3', 3, [
          { original: 'minimal', corrected: 'comprehensive' },
        ]),
      ];

      setupMockFeedbackQuery(mockFeedback);
      setupMockUpsert();

      const patterns = await service.learnFromCorrections();

      expect(patterns.length).toBeGreaterThan(0);
      expect(patterns[0]).toHaveProperty('category');
      expect(patterns[0]).toHaveProperty('originalPattern');
      expect(patterns[0]).toHaveProperty('preferredPattern');
      expect(patterns[0]).toHaveProperty('confidence');
    });

    it('emits pattern learned event', async () => {
      const mockFeedback = [
        createMockFeedbackRowWithCorrections('1', 3, [
          { original: 'a', corrected: 'aaa' },
        ]),
        createMockFeedbackRowWithCorrections('2', 3, [
          { original: 'b', corrected: 'bbb' },
        ]),
        createMockFeedbackRowWithCorrections('3', 3, [
          { original: 'c', corrected: 'ccc' },
        ]),
      ];

      setupMockFeedbackQuery(mockFeedback);
      setupMockUpsert();

      await service.learnFromCorrections();

      expect(mockEmit).toHaveBeenCalledWith(
        'ai:pattern:learned',
        expect.objectContaining({
          patternType: 'correction',
        })
      );
    });
  });

  describe('learnFromRatings', () => {
    it('extracts preferences from high-rated outputs', async () => {
      const mockFeedback = [
        createMockFeedbackRow('1', 5, new Date(), 'Writing: poem', 'Very helpful!'),
        createMockFeedbackRow('2', 5, new Date(), 'Writing: story', 'Clear and accurate'),
        createMockFeedbackRow('3', 4, new Date(), 'Writing: essay', 'Good detail'),
      ];

      setupMockFeedbackQuery(mockFeedback);
      setupMockUpsert();

      const patterns = await service.learnFromRatings();

      expect(patterns.length).toBeGreaterThan(0);
      expect(patterns[0]).toHaveProperty('domain');
      expect(patterns[0]).toHaveProperty('preferenceDescription');
      expect(patterns[0]).toHaveProperty('confidence');
    });
  });

  describe('getPreferencePatterns', () => {
    it('retrieves patterns for a domain', async () => {
      const mockPatterns = [
        {
          id: 'pattern-1',
          learning_type: 'user_feedback',
          task_domain: 'writing',
          pattern_type: 'preference',
          pattern_content: { preferenceDescription: 'Users prefer concise responses' },
          confidence: 0.8,
          success_count: 10,
          created_at: '2024-01-01T00:00:00Z',
          last_used_at: null,
        },
      ];

      mockFrom.mockReturnValueOnce({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({
          data: mockPatterns,
          error: null,
        }),
      });

      const patterns = await service.getPreferencePatterns('writing');

      expect(patterns.length).toBe(1);
      expect(patterns[0].domain).toBe('writing');
      expect(patterns[0].preferenceDescription).toBe('Users prefer concise responses');
    });
  });

  // ============================================
  // Feedback Integration Tests
  // ============================================

  describe('enhancePromptWithFeedback', () => {
    it('adds preferences to prompt', async () => {
      // Mock getPreferencePatterns
      mockFrom.mockReturnValueOnce({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({
          data: [
            {
              id: 'pref-1',
              task_domain: 'writing',
              pattern_content: { preferenceDescription: 'Be concise' },
              confidence: 0.8,
              success_count: 10,
              created_at: '2024-01-01T00:00:00Z',
              last_used_at: null,
            },
          ],
          error: null,
        }),
      });

      // Mock identifyWeakAreas (via getFeedbackHistory)
      setupMockFeedbackQuery([]);

      const result = await service.enhancePromptWithFeedback(
        'Write a poem about nature',
        'writing'
      );

      expect(result.enhancedPrompt).toContain('Write a poem about nature');
      expect(result.enhancedPrompt).toContain('Be concise');
      expect(result.appliedPreferences).toContain('Be concise');
    });

    it('returns original prompt when no preferences', async () => {
      mockFrom.mockReturnValueOnce({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        order: vi.fn().mockResolvedValue({ data: [], error: null }),
      });

      setupMockFeedbackQuery([]);

      const result = await service.enhancePromptWithFeedback(
        'Write something',
        'unknown-domain'
      );

      expect(result.enhancedPrompt).toBe('Write something');
      expect(result.appliedPreferences).toHaveLength(0);
    });
  });

  describe('getRelevantFeedback', () => {
    it('returns feedback for similar domain', async () => {
      const mockFeedback = [
        createMockFeedbackRow('1', 5, new Date(), 'Writing: poem'),
        createMockFeedbackRow('2', 4, new Date(), 'Writing: story'),
        createMockFeedbackRow('3', 3, new Date(), 'Math: calc'),
      ];

      setupMockFeedbackQuery(mockFeedback);

      const relevant = await service.getRelevantFeedback('Writing: essay');

      expect(relevant.length).toBe(2);
      expect(relevant.every((f) => f.domain === 'writing')).toBe(true);
    });

    it('respects limit parameter', async () => {
      const mockFeedback = Array.from({ length: 20 }, (_, i) =>
        createMockFeedbackRow(`${i}`, 4, new Date(), `Writing: item ${i}`)
      );

      setupMockFeedbackQuery(mockFeedback);

      const relevant = await service.getRelevantFeedback('Writing: test', 5);

      expect(relevant.length).toBe(5);
    });
  });

  describe('calculateConfidenceAdjustment', () => {
    it('increases confidence for high ratings', async () => {
      const mockFeedback = [
        createMockFeedbackRow('1', 5, new Date(), 'Writing: a'),
        createMockFeedbackRow('2', 5, new Date(), 'Writing: b'),
        createMockFeedbackRow('3', 5, new Date(), 'Writing: c'),
        createMockFeedbackRow('4', 4, new Date(), 'Writing: d'),
        createMockFeedbackRow('5', 5, new Date(), 'Writing: e'),
      ];

      setupMockFeedbackQuery(mockFeedback);

      const adjustment = await service.calculateConfidenceAdjustment('writing');

      expect(adjustment.adjustmentFactor).toBeGreaterThan(0);
      expect(adjustment.adjustedConfidence).toBeGreaterThan(0.5);
      expect(adjustment.reason).toContain('High user satisfaction');
    });

    it('decreases confidence for low ratings', async () => {
      const mockFeedback = [
        createMockFeedbackRow('1', 1, new Date(), 'Writing: a'),
        createMockFeedbackRow('2', 2, new Date(), 'Writing: b'),
        createMockFeedbackRow('3', 1, new Date(), 'Writing: c'),
        createMockFeedbackRow('4', 2, new Date(), 'Writing: d'),
        createMockFeedbackRow('5', 1, new Date(), 'Writing: e'),
      ];

      setupMockFeedbackQuery(mockFeedback);

      const adjustment = await service.calculateConfidenceAdjustment('writing');

      expect(adjustment.adjustmentFactor).toBeLessThan(0);
      expect(adjustment.adjustedConfidence).toBeLessThan(0.5);
      expect(adjustment.reason).toContain('Low user satisfaction');
    });

    it('returns default for insufficient feedback', async () => {
      setupMockFeedbackQuery([
        createMockFeedbackRow('1', 5, new Date(), 'Writing: a'),
      ]);

      const adjustment = await service.calculateConfidenceAdjustment('writing');

      expect(adjustment.adjustedConfidence).toBe(0.5);
      expect(adjustment.reason).toContain('Insufficient feedback');
    });
  });

  // ============================================
  // Service Factory Tests
  // ============================================

  describe('getUserFeedbackService', () => {
    it('returns cached service for same user/widget', () => {
      const service1 = getUserFeedbackService('user-1', 'widget-1');
      const service2 = getUserFeedbackService('user-1', 'widget-1');

      expect(service1).toBe(service2);
    });

    it('returns different service for different user', () => {
      const service1 = getUserFeedbackService('user-1', 'widget-1');
      const service2 = getUserFeedbackService('user-2', 'widget-1');

      expect(service1).not.toBe(service2);
    });

    it('returns different service for different widget', () => {
      const service1 = getUserFeedbackService('user-1', 'widget-1');
      const service2 = getUserFeedbackService('user-1', 'widget-2');

      expect(service1).not.toBe(service2);
    });
  });

  describe('clearUserFeedbackServices', () => {
    it('clears the service cache', () => {
      const service1 = getUserFeedbackService('user-1', 'widget-1');
      clearUserFeedbackServices();
      const service2 = getUserFeedbackService('user-1', 'widget-1');

      expect(service1).not.toBe(service2);
    });
  });
});

// ============================================
// Test Helpers
// ============================================

function createMockFeedbackRow(
  id: string,
  rating: number,
  createdAt: Date,
  taskDescription = 'Task: test',
  feedbackText: string | null = null
) {
  return {
    id,
    user_id: 'test-user-123',
    widget_id: 'test-widget-456',
    task_description: taskDescription,
    ai_output: 'Test output',
    rating,
    feedback_text: feedbackText,
    corrections: null,
    created_at: createdAt.toISOString(),
  };
}

function createMockFeedbackRowWithCorrections(
  id: string,
  rating: number,
  corrections: Array<{ original: string; corrected: string }>
) {
  return {
    id,
    user_id: 'test-user-123',
    widget_id: 'test-widget-456',
    task_description: 'Task: correction test',
    ai_output: corrections[0]?.original || '',
    rating,
    feedback_text: null,
    corrections,
    created_at: new Date().toISOString(),
  };
}

function setupMockFeedbackQuery(feedbackData: unknown[]) {
  mockFrom.mockReturnValueOnce({
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    gte: vi.fn().mockReturnThis(),
    lte: vi.fn().mockReturnThis(),
    order: vi.fn().mockResolvedValue({
      data: feedbackData,
      error: null,
    }),
  });
}

function setupMockUpsert() {
  mockFrom.mockReturnValueOnce({
    upsert: vi.fn().mockResolvedValue({ error: null }),
  });
}
