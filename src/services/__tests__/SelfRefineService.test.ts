/**
 * Self-Refine Service Tests
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  SelfRefineService,
  getSelfRefineService,
  clearSelfRefineServices,
  type AIProvider,
} from '../learning/SelfRefineService';
import type { RefinementStep, RefineResult } from '../../types/ai-learning';

// Mock supabase client
vi.mock('../supabaseClient', () => ({
  supabaseClient: {
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      gte: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: { id: 'test-id' }, error: null }),
    })),
    rpc: vi.fn().mockResolvedValue({ data: [], error: null }),
  },
  isLocalDevMode: false,
}));

// Mock event bus
vi.mock('../eventBus', () => ({
  eventBus: {
    emit: vi.fn(),
    on: vi.fn(() => () => {}),
    off: vi.fn(),
  },
}));

describe('SelfRefineService', () => {
  const testUserId = 'test-user-123';
  const testWidgetId = 'test-widget-456';
  let service: SelfRefineService;
  let mockAIProvider: AIProvider;
  let evaluationCallCount: number;

  beforeEach(() => {
    evaluationCallCount = 0;

    // Create a mock AI provider with controlled responses
    mockAIProvider = {
      complete: vi.fn(async (prompt: string): Promise<string> => {
        // Determine response based on prompt content
        if (prompt.includes('Evaluate')) {
          evaluationCallCount++;
          // First evaluation returns low score, subsequent ones return higher
          const score = evaluationCallCount === 1 ? 0.5 : Math.min(0.5 + evaluationCallCount * 0.2, 0.9);
          return JSON.stringify({
            score,
            strengths: ['Clear structure', 'Good examples'],
            weaknesses: evaluationCallCount < 3 ? ['Needs more detail', 'Could be clearer'] : [],
            suggestions: ['Add more examples', 'Improve clarity'],
          });
        }

        if (prompt.includes('Critically analyze')) {
          return `- The explanation could be more detailed
- Some technical terms need clarification
- Examples would help understanding`;
        }

        if (prompt.includes('Generate an improved version')) {
          return `Improved version of the output with:
- More detailed explanation
- Clarified technical terms
- Added examples for better understanding`;
        }

        if (prompt.includes('Apply these learned improvement patterns')) {
          return 'Pattern-enhanced output with improvements applied';
        }

        return 'Mock response';
      }),
      embed: vi.fn().mockResolvedValue(null),
    };

    service = new SelfRefineService(testUserId, testWidgetId, mockAIProvider, {
      maxIterations: 3,
      scoreThreshold: 0.85,
      minImprovement: 0.05,
    });

    vi.clearAllMocks();
    evaluationCallCount = 0;
  });

  afterEach(() => {
    clearSelfRefineServices();
  });

  describe('constructor', () => {
    it('creates service with user and widget ID', () => {
      expect(service).toBeInstanceOf(SelfRefineService);
    });

    it('accepts custom AI provider', () => {
      const customProvider: AIProvider = {
        complete: vi.fn().mockResolvedValue('custom response'),
      };
      const customService = new SelfRefineService(
        testUserId,
        testWidgetId,
        customProvider
      );
      expect(customService).toBeInstanceOf(SelfRefineService);
    });

    it('accepts custom configuration', () => {
      const customService = new SelfRefineService(testUserId, testWidgetId, undefined, {
        maxIterations: 5,
        scoreThreshold: 0.9,
      });
      expect(customService).toBeInstanceOf(SelfRefineService);
    });
  });

  describe('refine', () => {
    it('performs basic refinement loop', async () => {
      const task = 'Explain how async/await works in JavaScript';
      const initialOutput = 'Async/await is a way to handle promises.';

      const result = await service.refine(task, initialOutput);

      expect(result).toBeDefined();
      expect(result.initialOutput).toBe(initialOutput);
      expect(result.finalOutput).toBeDefined();
      expect(result.iterations.length).toBeGreaterThanOrEqual(1);
      expect(result.totalIterations).toBeGreaterThanOrEqual(1);
    });

    it('stops when score threshold is reached', async () => {
      // Override mock to return high score immediately
      mockAIProvider.complete = vi.fn().mockResolvedValue(
        JSON.stringify({
          score: 0.9,
          strengths: ['Excellent explanation'],
          weaknesses: [],
          suggestions: [],
        })
      );

      const result = await service.refine('Test task', 'Good output');

      expect(result.stopReason).toBe('score_threshold');
      expect(result.iterations.length).toBe(1); // Only initial evaluation
    });

    it('stops at max iterations', async () => {
      // Mock to always return improving but not reaching threshold
      let callCount = 0;
      mockAIProvider.complete = vi.fn(async (prompt: string) => {
        if (prompt.includes('Evaluate')) {
          callCount++;
          return JSON.stringify({
            score: Math.min(0.3 + callCount * 0.1, 0.8), // Never reaches 0.85
            strengths: [],
            weaknesses: ['Still needs work'],
            suggestions: ['Keep improving'],
          });
        }
        if (prompt.includes('Critically analyze')) {
          return '- Issue 1\n- Issue 2';
        }
        return 'Refined output';
      });

      const result = await service.refine('Test task', 'Initial output');

      expect(result.stopReason).toBe('max_iterations');
      expect(result.totalIterations).toBeLessThanOrEqual(4); // Initial + 3 iterations
    });

    it('stops when no improvement is made', async () => {
      // Mock to return same score every time
      mockAIProvider.complete = vi.fn(async (prompt: string) => {
        if (prompt.includes('Evaluate')) {
          return JSON.stringify({
            score: 0.5, // Always same score
            strengths: [],
            weaknesses: ['Same issues'],
            suggestions: [],
          });
        }
        if (prompt.includes('Critically analyze')) {
          return '- Same issue';
        }
        return 'Same output';
      });

      const result = await service.refine('Test task', 'Initial output');

      expect(result.stopReason).toBe('no_improvement');
    });

    it('emits events during refinement', async () => {
      const { eventBus } = await import('../eventBus');

      await service.refine('Test task', 'Initial output');

      expect(eventBus.emit).toHaveBeenCalledWith(
        'ai:refine:start',
        expect.objectContaining({
          task: 'Test task',
        })
      );
      expect(eventBus.emit).toHaveBeenCalledWith(
        'ai:refine:complete',
        expect.anything()
      );
    });

    it('calculates improvement delta correctly', async () => {
      const result = await service.refine('Test task', 'Initial output');

      const initialScore = result.iterations[0].score;
      const finalScore = result.iterations[result.iterations.length - 1].score;
      expect(result.improvementDelta).toBeCloseTo(finalScore - initialScore, 2);
    });
  });

  describe('evaluateOutput', () => {
    it('returns evaluation result with score and feedback', async () => {
      const evaluation = await service.evaluateOutput(
        'Write a function to sort an array',
        'function sort(arr) { return arr.sort(); }'
      );

      expect(evaluation).toHaveProperty('score');
      expect(evaluation).toHaveProperty('strengths');
      expect(evaluation).toHaveProperty('weaknesses');
      expect(evaluation).toHaveProperty('suggestions');
      expect(evaluation.score).toBeGreaterThanOrEqual(0);
      expect(evaluation.score).toBeLessThanOrEqual(1);
    });

    it('handles malformed AI response gracefully', async () => {
      mockAIProvider.complete = vi.fn().mockResolvedValue('Not valid JSON');

      const evaluation = await service.evaluateOutput('Test task', 'Test output');

      expect(evaluation.score).toBe(0.5); // Default score
      expect(evaluation.weaknesses).toContain('Unable to parse evaluation');
    });
  });

  describe('generateCritique', () => {
    it('returns array of critique points', async () => {
      const critiques = await service.generateCritique(
        'Test task',
        'Test output'
      );

      expect(Array.isArray(critiques)).toBe(true);
      expect(critiques.length).toBeGreaterThan(0);
    });

    it('parses bullet points correctly', async () => {
      mockAIProvider.complete = vi.fn().mockResolvedValue(
        `- First issue
- Second issue
- Third issue`
      );

      const critiques = await service.generateCritique('Task', 'Output');

      expect(critiques).toEqual([
        'First issue',
        'Second issue',
        'Third issue',
      ]);
    });
  });

  describe('extractPatterns', () => {
    it('extracts patterns from refinement history', () => {
      const history: RefinementStep[] = [
        {
          iteration: 0,
          output: 'Initial',
          score: 0.4,
          critique: ['Lacks detail'],
          improvements: [],
        },
        {
          iteration: 1,
          output: 'Improved',
          score: 0.6,
          critique: ['Better but needs examples'],
          improvements: ['Added detail'],
        },
        {
          iteration: 2,
          output: 'Final',
          score: 0.8,
          critique: [],
          improvements: ['Added examples'],
        },
      ];

      const patterns = service.extractPatterns(history);

      expect(patterns.length).toBeGreaterThan(0);
      expect(patterns[0]).toHaveProperty('trigger');
      expect(patterns[0]).toHaveProperty('transformation');
      expect(patterns[0]).toHaveProperty('improvement');
    });

    it('only extracts patterns from significant improvements', () => {
      const history: RefinementStep[] = [
        {
          iteration: 0,
          output: 'Initial',
          score: 0.5,
          critique: ['Minor issue'],
          improvements: [],
        },
        {
          iteration: 1,
          output: 'Slightly better',
          score: 0.52, // Only 0.02 improvement
          critique: [],
          improvements: ['Minor fix'],
        },
      ];

      const patterns = service.extractPatterns(history);

      expect(patterns.length).toBe(0); // No significant improvement
    });
  });

  describe('learnFromRefinement', () => {
    it('saves patterns to database', async () => {
      const { supabaseClient } = await import('../supabaseClient');

      const steps: RefinementStep[] = [
        {
          iteration: 0,
          output: 'Initial',
          score: 0.4,
          critique: ['Too vague'],
          improvements: [],
        },
        {
          iteration: 1,
          output: 'Detailed',
          score: 0.7,
          critique: [],
          improvements: ['Added specifics'],
        },
      ];

      const patternIds = await service.learnFromRefinement(
        'Test task',
        steps,
        'testing'
      );

      expect(supabaseClient!.from).toHaveBeenCalledWith('ai_learning_records');
    });
  });

  describe('getRelevantPatterns', () => {
    it('retrieves patterns by domain', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      const mockFrom = supabaseClient!.from as any;
      mockFrom.mockReturnValueOnce({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        gte: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue({
          data: [
            {
              id: 'pattern-1',
              learning_type: 'self_refine',
              task_domain: 'testing',
              pattern_type: 'prompt_improvement',
              pattern_content: { trigger: 'issue', transformation: 'fix' },
              confidence: 0.8,
              success_count: 5,
              failure_count: 1,
              created_at: '2024-01-01T00:00:00Z',
            },
          ],
          error: null,
        }),
      });

      const patterns = await service.getRelevantPatterns('Test task', 'testing');

      expect(Array.isArray(patterns)).toBe(true);
    });

    it('uses semantic search when embedding available', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      mockAIProvider.embed = vi.fn().mockResolvedValue(new Array(1536).fill(0.1));
      (supabaseClient!.rpc as any).mockResolvedValueOnce({
        data: [
          {
            id: 'pattern-1',
            learning_type: 'self_refine',
            task_domain: 'testing',
            pattern_type: 'prompt_improvement',
            pattern_content: {},
            confidence: 0.9,
            similarity: 0.85,
            created_at: '2024-01-01T00:00:00Z',
          },
        ],
        error: null,
      });

      const patterns = await service.getRelevantPatterns('Test task', 'testing');

      expect(supabaseClient!.rpc).toHaveBeenCalledWith(
        'search_learning_patterns',
        expect.any(Object)
      );
    });
  });

  describe('applyPatterns', () => {
    it('applies patterns to output', async () => {
      const patterns = [
        {
          id: 'pattern-1',
          learningType: 'self_refine' as const,
          taskDomain: 'testing',
          patternType: 'prompt_improvement' as const,
          patternContent: {
            trigger: 'vague explanation',
            transformation: 'add specific examples',
          },
          successCount: 5,
          failureCount: 0,
          confidence: 0.8,
          createdAt: new Date(),
        },
      ];

      const result = await service.applyPatterns(
        'Test task',
        'A vague explanation of the concept.',
        patterns
      );

      expect(result).toHaveProperty('output');
      expect(result).toHaveProperty('appliedPatternIds');
    });

    it('returns original output when no patterns provided', async () => {
      const result = await service.applyPatterns(
        'Test task',
        'Original output',
        []
      );

      expect(result.output).toBe('Original output');
      expect(result.appliedPatternIds).toEqual([]);
    });
  });
});

describe('getSelfRefineService', () => {
  afterEach(() => {
    clearSelfRefineServices();
  });

  it('returns cached service for same user/widget', () => {
    const service1 = getSelfRefineService('user-1', 'widget-1');
    const service2 = getSelfRefineService('user-1', 'widget-1');

    expect(service1).toBe(service2);
  });

  it('returns different service for different widget', () => {
    const service1 = getSelfRefineService('user-1', 'widget-1');
    const service2 = getSelfRefineService('user-1', 'widget-2');

    expect(service1).not.toBe(service2);
  });

  it('accepts custom AI provider', () => {
    const customProvider: AIProvider = {
      complete: vi.fn().mockResolvedValue('custom'),
    };
    const service = getSelfRefineService('user-1', 'widget-1', customProvider);

    expect(service).toBeInstanceOf(SelfRefineService);
  });
});

describe('clearSelfRefineServices', () => {
  it('clears the service cache', () => {
    const service1 = getSelfRefineService('user-1', 'widget-1');
    clearSelfRefineServices();
    const service2 = getSelfRefineService('user-1', 'widget-1');

    expect(service1).not.toBe(service2);
  });
});

describe('Integration scenarios', () => {
  let mockProvider: AIProvider;

  beforeEach(() => {
    clearSelfRefineServices();
  });

  it('improves code explanation through refinement', async () => {
    let callIndex = 0;
    mockProvider = {
      complete: vi.fn(async (prompt: string) => {
        if (prompt.includes('Evaluate')) {
          callIndex++;
          if (callIndex === 1) {
            return JSON.stringify({
              score: 0.4,
              strengths: ['Correct basic concept'],
              weaknesses: ['Too brief', 'Missing practical example'],
              suggestions: ['Add code example', 'Explain async/await relationship'],
            });
          } else if (callIndex === 2) {
            return JSON.stringify({
              score: 0.7,
              strengths: ['Has code example', 'Explains concept'],
              weaknesses: ['Error handling not covered'],
              suggestions: ['Add try/catch example'],
            });
          } else {
            return JSON.stringify({
              score: 0.9,
              strengths: ['Complete explanation', 'Good examples', 'Covers error handling'],
              weaknesses: [],
              suggestions: [],
            });
          }
        }
        if (prompt.includes('Critically')) {
          return '- Missing code example\n- No error handling discussion';
        }
        return 'Improved explanation with examples and error handling.';
      }),
    };

    const service = new SelfRefineService('user', 'widget', mockProvider, {
      maxIterations: 5,
      scoreThreshold: 0.85,
    });

    const result = await service.refine(
      'Explain JavaScript promises',
      'Promises are objects that represent eventual completion of async operations.'
    );

    expect(result.success).toBe(true);
    expect(result.improvementDelta).toBeGreaterThan(0);
    expect(result.stopReason).toBe('score_threshold');
  });

  it('handles complete refinement cycle with pattern learning', async () => {
    const { eventBus } = await import('../eventBus');
    let evalCount = 0;

    mockProvider = {
      complete: vi.fn(async (prompt: string) => {
        if (prompt.includes('Evaluate')) {
          evalCount++;
          return JSON.stringify({
            score: evalCount === 1 ? 0.3 : 0.9,
            strengths: evalCount > 1 ? ['Improved'] : [],
            weaknesses: evalCount === 1 ? ['Needs improvement'] : [],
            suggestions: [],
          });
        }
        return 'Refined output';
      }),
      embed: vi.fn().mockResolvedValue(null),
    };

    const service = new SelfRefineService('user', 'widget', mockProvider, {
      learnPatterns: true,
      domain: 'code-review',
    });

    const result = await service.refine('Review this code', 'Initial review');

    // Verify events were emitted
    expect(eventBus.emit).toHaveBeenCalledWith(
      'ai:refine:start',
      expect.anything()
    );
    expect(eventBus.emit).toHaveBeenCalledWith(
      'ai:refine:complete',
      expect.anything()
    );
  });
});
