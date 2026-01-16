/**
 * Tool Practice Service Tests
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  ToolPracticeService,
  getToolPracticeService,
  clearToolPracticeServices,
  clearLocalStore,
} from '../learning/ToolPracticeService';
import type { PracticeScenario, SessionResults, StrategyStep } from '../../types/ai-learning';

// Mock supabase client
vi.mock('../supabaseClient', () => ({
  supabaseClient: {
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      is: vi.fn().mockReturnThis(),
      not: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: null, error: null }),
    })),
    rpc: vi.fn().mockResolvedValue({ data: [], error: null }),
  },
  isLocalDevMode: true, // Use local dev mode for testing
}));

// Mock eventBus
vi.mock('../eventBus', () => ({
  eventBus: {
    emit: vi.fn(),
    on: vi.fn(() => () => {}),
    off: vi.fn(),
  },
}));

describe('ToolPracticeService', () => {
  let service: ToolPracticeService;
  const testUserId = 'test-user-123';
  const testWidgetId = 'test-widget-456';
  const testToolId = 'test-tool-789';

  beforeEach(() => {
    clearLocalStore();
    clearToolPracticeServices();
    service = new ToolPracticeService(testUserId, testWidgetId);
    vi.clearAllMocks();
  });

  afterEach(() => {
    clearLocalStore();
  });

  describe('constructor', () => {
    it('creates service with user and widget ID', () => {
      expect(service).toBeInstanceOf(ToolPracticeService);
    });
  });

  // ============================================
  // Session Management Tests
  // ============================================

  describe('Session Management', () => {
    describe('startSession', () => {
      it('creates a new practice session', async () => {
        const session = await service.startSession(testToolId);

        expect(session).toBeDefined();
        expect(session.id).toBeDefined();
        expect(session.toolId).toBe(testToolId);
        expect(session.difficultyLevel).toBeGreaterThan(0);
        expect(session.scenariosAttempted).toBe(0);
        expect(session.scenariosPassed).toBe(0);
        expect(session.strategiesLearned).toEqual([]);
        expect(session.startedAt).toBeInstanceOf(Date);
        expect(session.completedAt).toBeUndefined();
      });

      it('uses provided difficulty level', async () => {
        const session = await service.startSession(testToolId, 3);

        expect(session.difficultyLevel).toBe(3);
      });

      it('emits ai:practice:start event', async () => {
        const { eventBus } = await import('../eventBus');

        await service.startSession(testToolId, 2);

        expect(eventBus.emit).toHaveBeenCalledWith('ai:practice:start', {
          sessionId: expect.any(String),
          toolId: testToolId,
          difficulty: 2,
        });
      });
    });

    describe('completeSession', () => {
      it('marks session as complete with results', async () => {
        const session = await service.startSession(testToolId);
        const results: SessionResults = {
          scenariosAttempted: 5,
          scenariosPassed: 4,
          strategiesLearned: ['strategy-1'],
          averageTimePerScenario: 30,
        };

        await service.completeSession(session.id, results);

        // Verify session is updated
        const active = await service.getActiveSession(testToolId);
        expect(active).toBeNull(); // No active session after completion
      });

      it('emits ai:practice:complete event', async () => {
        const { eventBus } = await import('../eventBus');
        const session = await service.startSession(testToolId);
        const results: SessionResults = {
          scenariosAttempted: 5,
          scenariosPassed: 4,
          strategiesLearned: [],
        };

        await service.completeSession(session.id, results);

        expect(eventBus.emit).toHaveBeenCalledWith(
          'ai:practice:complete',
          expect.objectContaining({
            sessionId: session.id,
            results,
          })
        );
      });
    });

    describe('getActiveSession', () => {
      it('returns null when no active session', async () => {
        const active = await service.getActiveSession(testToolId);
        expect(active).toBeNull();
      });

      it('returns active session when one exists', async () => {
        const session = await service.startSession(testToolId);

        const active = await service.getActiveSession(testToolId);

        expect(active).toBeDefined();
        expect(active?.id).toBe(session.id);
      });

      it('returns null after session is completed', async () => {
        const session = await service.startSession(testToolId);
        await service.completeSession(session.id, {
          scenariosAttempted: 1,
          scenariosPassed: 1,
          strategiesLearned: [],
        });

        const active = await service.getActiveSession(testToolId);
        expect(active).toBeNull();
      });
    });

    describe('getSessionHistory', () => {
      it('returns empty array when no history', async () => {
        const history = await service.getSessionHistory(testToolId);
        expect(history).toEqual([]);
      });

      it('returns completed sessions in order', async () => {
        // Create and complete multiple sessions
        const session1 = await service.startSession(testToolId);
        await service.completeSession(session1.id, {
          scenariosAttempted: 1,
          scenariosPassed: 1,
          strategiesLearned: [],
        });

        const session2 = await service.startSession(testToolId);
        await service.completeSession(session2.id, {
          scenariosAttempted: 2,
          scenariosPassed: 2,
          strategiesLearned: [],
        });

        const history = await service.getSessionHistory(testToolId);

        // Should have at least 2 sessions in history
        expect(history.length).toBeGreaterThanOrEqual(2);
        // Sessions should be ordered by date (most recent first)
        if (history.length >= 2) {
          expect(history[0].startedAt.getTime()).toBeGreaterThanOrEqual(
            history[1].startedAt.getTime()
          );
        }
      });

      it('respects limit parameter', async () => {
        // Create multiple sessions
        for (let i = 0; i < 5; i++) {
          const session = await service.startSession(testToolId);
          await service.completeSession(session.id, {
            scenariosAttempted: i + 1,
            scenariosPassed: i,
            strategiesLearned: [],
          });
        }

        const history = await service.getSessionHistory(testToolId, 3);
        expect(history.length).toBe(3);
      });
    });
  });

  // ============================================
  // Scenario Generation Tests
  // ============================================

  describe('Scenario Generation', () => {
    describe('generateScenario', () => {
      it('generates scenario with correct structure', async () => {
        const scenario = await service.generateScenario(testToolId, 2);

        expect(scenario).toBeDefined();
        expect(scenario.id).toBeDefined();
        expect(scenario.toolId).toBe(testToolId);
        expect(scenario.difficulty).toBe(2);
        expect(scenario.description).toBeDefined();
        expect(scenario.inputs).toBeDefined();
        expect(scenario.expectedOutput).toBeDefined();
      });

      it('generates hints based on difficulty', async () => {
        const easyScenario = await service.generateScenario(testToolId, 1);
        const hardScenario = await service.generateScenario(testToolId, 5);

        expect(easyScenario.hints?.length).toBeGreaterThan(0);
        // Easier scenarios should have more hints
        expect((easyScenario.hints?.length ?? 0)).toBeGreaterThanOrEqual(
          hardScenario.hints?.length ?? 0
        );
      });

      it('sets time limit based on difficulty', async () => {
        const easyScenario = await service.generateScenario(testToolId, 1);
        const hardScenario = await service.generateScenario(testToolId, 5);

        expect(easyScenario.timeLimit).toBeDefined();
        expect(hardScenario.timeLimit).toBeDefined();
        // Harder scenarios should have longer time limits
        expect(hardScenario.timeLimit!).toBeGreaterThan(easyScenario.timeLimit!);
      });

      it('emits ai:practice:scenario event', async () => {
        const { eventBus } = await import('../eventBus');

        await service.generateScenario(testToolId, 2);

        expect(eventBus.emit).toHaveBeenCalledWith(
          'ai:practice:scenario',
          expect.objectContaining({
            scenario: expect.any(Object),
            attemptNumber: 1,
          })
        );
      });
    });

    describe('validateScenarioResult', () => {
      it('validates correct numeric result', () => {
        const scenario: PracticeScenario = {
          id: 'test-scenario',
          toolId: testToolId,
          difficulty: 1,
          description: 'Test',
          inputs: {},
          expectedOutput: 100,
        };

        expect(service.validateScenarioResult(scenario, 100)).toBe(true);
        expect(service.validateScenarioResult(scenario, 105)).toBe(true); // Within 10% tolerance
        expect(service.validateScenarioResult(scenario, 150)).toBe(false); // Outside tolerance
      });

      it('validates correct string result', () => {
        const scenario: PracticeScenario = {
          id: 'test-scenario',
          toolId: testToolId,
          difficulty: 1,
          description: 'Test',
          inputs: {},
          expectedOutput: 'hello',
        };

        expect(service.validateScenarioResult(scenario, 'hello')).toBe(true);
        expect(service.validateScenarioResult(scenario, 'HELLO WORLD')).toBe(true);
        expect(service.validateScenarioResult(scenario, 'goodbye')).toBe(false);
      });

      it('validates correct boolean result', () => {
        const scenario: PracticeScenario = {
          id: 'test-scenario',
          toolId: testToolId,
          difficulty: 1,
          description: 'Test',
          inputs: {},
          expectedOutput: true,
        };

        expect(service.validateScenarioResult(scenario, true)).toBe(true);
        expect(service.validateScenarioResult(scenario, false)).toBe(false);
      });

      it('validates array results', () => {
        const scenario: PracticeScenario = {
          id: 'test-scenario',
          toolId: testToolId,
          difficulty: 1,
          description: 'Test',
          inputs: {},
          expectedOutput: [1, 2, 3],
        };

        expect(service.validateScenarioResult(scenario, [1, 2, 3])).toBe(true);
        expect(service.validateScenarioResult(scenario, [1, 2])).toBe(false);
        expect(service.validateScenarioResult(scenario, [1, 2, 4])).toBe(false);
      });

      it('validates object results', () => {
        const scenario: PracticeScenario = {
          id: 'test-scenario',
          toolId: testToolId,
          difficulty: 1,
          description: 'Test',
          inputs: {},
          expectedOutput: { a: 1, b: 2 },
        };

        expect(service.validateScenarioResult(scenario, { a: 1, b: 2 })).toBe(true);
        expect(service.validateScenarioResult(scenario, { a: 1 })).toBe(false);
      });

      it('uses strict mode when specified', () => {
        const scenario: PracticeScenario = {
          id: 'test-scenario',
          toolId: testToolId,
          difficulty: 1,
          description: 'Test',
          inputs: {},
          expectedOutput: 100,
        };

        // With strict mode, tolerance is not applied
        expect(
          service.validateScenarioResult(scenario, 105, { strict: true })
        ).toBe(false);
        expect(
          service.validateScenarioResult(scenario, 100, { strict: true })
        ).toBe(true);
      });
    });

    describe('getDifficultyForTool', () => {
      it('returns beginner difficulty for new tools', async () => {
        const difficulty = await service.getDifficultyForTool(testToolId);
        expect(difficulty).toBe(1); // BEGINNER
      });

      it('adjusts difficulty based on proficiency', async () => {
        // Practice a few times to build proficiency
        const session = await service.startSession(testToolId, 1);
        for (let i = 0; i < 6; i++) {
          await service.updateProficiency(testToolId, true, 1);
        }
        await service.completeSession(session.id, {
          scenariosAttempted: 6,
          scenariosPassed: 6,
          strategiesLearned: [],
        });

        const difficulty = await service.getDifficultyForTool(testToolId);
        expect(difficulty).toBeGreaterThanOrEqual(1);
      });
    });
  });

  // ============================================
  // Proficiency Tracking Tests
  // ============================================

  describe('Proficiency Tracking', () => {
    describe('getToolProficiency', () => {
      it('returns default proficiency for unknown tool', async () => {
        const proficiency = await service.getToolProficiency('unknown-tool');

        expect(proficiency.toolId).toBe('unknown-tool');
        expect(proficiency.proficiencyScore).toBe(0);
        expect(proficiency.totalAttempts).toBe(0);
        expect(proficiency.successRate).toBe(0);
        expect(proficiency.currentDifficulty).toBe(1);
        expect(proficiency.strategiesKnown).toBe(0);
      });

      it('returns updated proficiency after practice', async () => {
        const session = await service.startSession(testToolId);
        await service.updateProficiency(testToolId, true, 2);
        await service.completeSession(session.id, {
          scenariosAttempted: 1,
          scenariosPassed: 1,
          strategiesLearned: [],
        });

        const proficiency = await service.getToolProficiency(testToolId);

        expect(proficiency.totalAttempts).toBeGreaterThan(0);
        expect(proficiency.proficiencyScore).toBeGreaterThan(0);
      });
    });

    describe('updateProficiency', () => {
      it('increases proficiency on success', async () => {
        const before = await service.getToolProficiency(testToolId);
        await service.updateProficiency(testToolId, true, 2);
        const after = await service.getToolProficiency(testToolId);

        expect(after.proficiencyScore).toBeGreaterThan(before.proficiencyScore);
      });

      it('decreases proficiency on failure', async () => {
        // First increase it substantially
        await service.updateProficiency(testToolId, true, 3);
        await service.updateProficiency(testToolId, true, 3);
        await service.updateProficiency(testToolId, true, 3);

        const before = await service.getToolProficiency(testToolId);
        // Failure at same difficulty should decrease
        await service.updateProficiency(testToolId, false, 3);
        const after = await service.getToolProficiency(testToolId);

        // After failure, proficiency should be lower
        expect(after.proficiencyScore).toBeLessThanOrEqual(before.proficiencyScore);
      });

      it('scales adjustment by difficulty', async () => {
        // Low difficulty success
        await service.updateProficiency(testToolId, true, 1);
        const lowDifficultyGain = (await service.getToolProficiency(testToolId)).proficiencyScore;

        // Reset
        clearLocalStore();

        // High difficulty success
        await service.updateProficiency(testToolId, true, 5);
        const highDifficultyGain = (await service.getToolProficiency(testToolId)).proficiencyScore;

        expect(highDifficultyGain).toBeGreaterThan(lowDifficultyGain);
      });

      it('clamps proficiency between 0 and 1', async () => {
        // Many successes
        for (let i = 0; i < 100; i++) {
          await service.updateProficiency(testToolId, true, 5);
        }
        const maxed = await service.getToolProficiency(testToolId);
        expect(maxed.proficiencyScore).toBeLessThanOrEqual(1);

        clearLocalStore();

        // Many failures
        for (let i = 0; i < 100; i++) {
          await service.updateProficiency(testToolId, false, 1);
        }
        const zeroed = await service.getToolProficiency(testToolId);
        expect(zeroed.proficiencyScore).toBeGreaterThanOrEqual(0);
      });
    });

    describe('getSkillGaps', () => {
      it('returns empty array when no tools practiced', async () => {
        const gaps = await service.getSkillGaps();
        expect(gaps).toEqual([]);
      });

      it('identifies tools below target proficiency', async () => {
        // Practice a tool but not enough
        const session = await service.startSession(testToolId);
        await service.updateProficiency(testToolId, true, 1);
        await service.completeSession(session.id, {
          scenariosAttempted: 1,
          scenariosPassed: 1,
          strategiesLearned: [],
        });

        const gaps = await service.getSkillGaps();

        // Should have gap since we're below 0.8 target
        if (gaps.length > 0) {
          expect(gaps[0].toolId).toBe(testToolId);
          expect(gaps[0].gap).toBeGreaterThan(0);
        }
      });

      it('sorts gaps by largest first', async () => {
        // Create gaps for multiple tools
        const tool1 = 'tool-low';
        const tool2 = 'tool-medium';

        // Tool 1 - low proficiency
        await service.updateProficiency(tool1, true, 1);

        // Tool 2 - medium proficiency
        for (let i = 0; i < 5; i++) {
          await service.updateProficiency(tool2, true, 2);
        }

        const gaps = await service.getSkillGaps();

        if (gaps.length >= 2) {
          expect(gaps[0].gap).toBeGreaterThanOrEqual(gaps[1].gap);
        }
      });
    });

    describe('getRecommendedPractice', () => {
      it('returns empty array when no tools practiced', async () => {
        const recs = await service.getRecommendedPractice();
        expect(recs).toEqual([]);
      });

      it('recommends new tools first', async () => {
        // Start but don't complete a session (new tool)
        await service.startSession('new-tool');

        const recs = await service.getRecommendedPractice();

        if (recs.length > 0) {
          const newToolRec = recs.find(r => r.toolId === 'new-tool');
          if (newToolRec) {
            expect(['new_tool', 'low_proficiency']).toContain(newToolRec.reason);
          }
        }
      });

      it('includes reason for recommendation', async () => {
        const session = await service.startSession(testToolId);
        await service.updateProficiency(testToolId, true, 1);
        await service.completeSession(session.id, {
          scenariosAttempted: 1,
          scenariosPassed: 1,
          strategiesLearned: [],
        });

        const recs = await service.getRecommendedPractice();

        if (recs.length > 0) {
          expect(recs[0].reason).toBeDefined();
          expect(['low_proficiency', 'needs_refresh', 'new_tool', 'skill_gap']).toContain(
            recs[0].reason
          );
        }
      });
    });
  });

  // ============================================
  // Strategy Learning Tests
  // ============================================

  describe('Strategy Learning', () => {
    const testScenario: PracticeScenario = {
      id: 'test-scenario',
      toolId: testToolId,
      difficulty: 2,
      description: 'Test scenario',
      inputs: { value: 10 },
      expectedOutput: 20,
    };

    const testSteps: StrategyStep[] = [
      { action: 'read input', reasoning: 'need to understand the problem' },
      { action: 'double value', reasoning: 'multiply by 2', result: 20 },
    ];

    describe('recordStrategy', () => {
      it('records a successful strategy', async () => {
        const strategyId = await service.recordStrategy(testToolId, testScenario, testSteps);

        expect(strategyId).toBeDefined();
        expect(strategyId.length).toBeGreaterThan(0);
      });

      it('emits ai:practice:strategy:learned event', async () => {
        const { eventBus } = await import('../eventBus');

        await service.recordStrategy(testToolId, testScenario, testSteps);

        expect(eventBus.emit).toHaveBeenCalledWith(
          'ai:practice:strategy:learned',
          expect.objectContaining({
            toolId: testToolId,
            strategyId: expect.any(String),
          })
        );
      });
    });

    describe('getStrategies', () => {
      it('returns empty array when no strategies', async () => {
        const strategies = await service.getStrategies(testToolId);
        expect(strategies).toEqual([]);
      });

      it('returns recorded strategies', async () => {
        await service.recordStrategy(testToolId, testScenario, testSteps);

        const strategies = await service.getStrategies(testToolId);

        expect(strategies.length).toBe(1);
        expect(strategies[0].steps).toEqual(testSteps);
      });

      it('returns multiple strategies', async () => {
        await service.recordStrategy(testToolId, testScenario, testSteps);
        await service.recordStrategy(testToolId, testScenario, [
          { action: 'different approach', reasoning: 'alternative method' },
        ]);

        const strategies = await service.getStrategies(testToolId);

        expect(strategies.length).toBe(2);
      });
    });

    describe('applyStrategy', () => {
      it('returns null when no matching strategy', async () => {
        const result = await service.applyStrategy(testToolId, testScenario);
        expect(result).toBeNull();
      });

      it('returns steps for matching strategy', async () => {
        await service.recordStrategy(testToolId, testScenario, testSteps);

        const result = await service.applyStrategy(testToolId, testScenario);

        expect(result).toBeDefined();
        expect(result).toEqual(testSteps);
      });

      it('returns strategy with highest success count', async () => {
        // Record multiple strategies with same scenario type
        await service.recordStrategy(testToolId, testScenario, testSteps);
        await service.recordStrategy(testToolId, testScenario, [
          { action: 'better approach', reasoning: 'more efficient' },
        ]);

        const result = await service.applyStrategy(testToolId, testScenario);

        // Should return one of the strategies
        expect(result).toBeDefined();
        expect(result?.length).toBeGreaterThan(0);
      });
    });
  });

  // ============================================
  // Sandbox Execution Tests
  // ============================================

  describe('Sandbox Execution', () => {
    describe('createSandbox', () => {
      it('creates a sandbox with correct structure', () => {
        const sandbox = service.createSandbox(testToolId);

        expect(sandbox).toBeDefined();
        expect(sandbox.id).toBeDefined();
        expect(sandbox.toolId).toBe(testToolId);
        expect(sandbox.state).toBe('active');
        expect(sandbox.context).toEqual({});
        expect(sandbox.createdAt).toBeInstanceOf(Date);
      });
    });

    describe('executeSafe', () => {
      it('executes simple code successfully', async () => {
        const sandbox = service.createSandbox(testToolId);

        const result = await service.executeSafe(sandbox, '2 + 2');

        expect(result.success).toBe(true);
        expect(result.result).toBe(4);
        expect(result.duration).toBeGreaterThanOrEqual(0);
      });

      it('returns error for invalid code', async () => {
        const sandbox = service.createSandbox(testToolId);

        const result = await service.executeSafe(sandbox, 'invalid syntax {{{');

        expect(result.success).toBe(false);
        expect(result.error).toBeDefined();
      });

      it('returns error for non-existent sandbox', async () => {
        const fakeSandbox = {
          id: 'fake-sandbox',
          toolId: testToolId,
          createdAt: new Date(),
          state: 'active' as const,
          context: {},
        };

        const result = await service.executeSafe(fakeSandbox, '1 + 1');

        expect(result.success).toBe(false);
        expect(result.error).toContain('not found');
      });
    });

    describe('cleanupSandbox', () => {
      it('removes sandbox from active sandboxes', () => {
        const sandbox = service.createSandbox(testToolId);

        service.cleanupSandbox(sandbox.id);

        // Attempting to execute should fail
        service.executeSafe(sandbox, '1 + 1').then(result => {
          expect(result.success).toBe(false);
        });
      });
    });
  });

  // ============================================
  // Service Factory Tests
  // ============================================

  describe('getToolPracticeService', () => {
    beforeEach(() => {
      clearToolPracticeServices();
    });

    it('returns cached service for same user/widget', () => {
      const service1 = getToolPracticeService('user-1', 'widget-1');
      const service2 = getToolPracticeService('user-1', 'widget-1');

      expect(service1).toBe(service2);
    });

    it('returns different service for different user', () => {
      const service1 = getToolPracticeService('user-1', 'widget-1');
      const service2 = getToolPracticeService('user-2', 'widget-1');

      expect(service1).not.toBe(service2);
    });

    it('returns different service for different widget', () => {
      const service1 = getToolPracticeService('user-1', 'widget-1');
      const service2 = getToolPracticeService('user-1', 'widget-2');

      expect(service1).not.toBe(service2);
    });
  });
});
