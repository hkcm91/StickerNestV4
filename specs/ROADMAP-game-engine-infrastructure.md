# StickerNest Game Engine Infrastructure Roadmap

## Overview

This document provides the implementation roadmap for StickerNest's game-engine-like infrastructure, transforming the platform from a widget host into a full spatial computing environment with data/view separation, hierarchical transforms, external bridges, and AI capabilities.

---

## Phase Status

| Phase | Name | Status | Dependencies | Est. Files |
|-------|------|--------|--------------|------------|
| 1 | Schema Registry | ✅ Complete | None | 12 |
| 2 | DataAPI | 🔲 Pending | Phase 1 | 10 |
| 3a | ViewWidget Base | 🔲 Pending | Phase 2 | 8 |
| 3b | Transform System | 🔲 Pending | Phase 2 | 8 |
| 3c | Notion Bridge | 🔲 Pending | Phase 2 | 10 |
| 4 | AI Memory | 🔲 Pending | None (independent) | 9 |
| 5 | AI Learning Loops | 🔲 Pending | Phase 4 | 12 |

---

## Dependency Graph

```
                     ┌──────────────┐
                     │   Phase 1    │
                     │   Schema     │ ✅ COMPLETE
                     │   Registry   │
                     └──────┬───────┘
                            │
                            ▼
                     ┌──────────────┐
                     │   Phase 2    │
                     │   DataAPI    │
                     └──────┬───────┘
                            │
           ┌────────────────┼────────────────┐
           │                │                │
           ▼                ▼                ▼
    ┌──────────────┐ ┌──────────────┐ ┌──────────────┐
    │  Phase 3a    │ │  Phase 3b    │ │  Phase 3c    │
    │  ViewWidget  │ │  Transform   │ │   Notion     │
    │    Base      │ │   System     │ │   Bridge     │
    └──────────────┘ └──────────────┘ └──────────────┘

    ┌──────────────┐         ┌──────────────┐
    │   Phase 4    │────────▶│   Phase 5    │
    │  AI Memory   │         │  AI Learning │
    │  (parallel)  │         │    Loops     │
    └──────────────┘         └──────────────┘
```

---

## Parallelization Strategy

### Recommended Parallel Execution

**After Phase 2 is complete**, use git worktrees to run multiple Claude Code sessions:

```bash
# Main worktree continues Phase 3a (ViewWidget Base)
cd C:\Users\Kimber\StickerNestV3-4

# Create parallel worktrees for 3b and 3c
git worktree add ../StickerNest-3b-transforms feature/transform-system
git worktree add ../StickerNest-3c-notion feature/notion-bridge
```

**Phase 4 (AI Memory) can start immediately** - it has no dependencies on other phases:

```bash
git worktree add ../StickerNest-4-ai-memory feature/ai-memory
```

### Claude Code Sessions

Launch separate Claude Code sessions in each worktree:
```bash
# Terminal 1: Main (Phase 3a)
cd C:\Users\Kimber\StickerNestV3-4
claude

# Terminal 2: Phase 3b
cd C:\Users\Kimber\StickerNest-3b-transforms
claude

# Terminal 3: Phase 3c
cd C:\Users\Kimber\StickerNest-3c-notion
claude

# Terminal 4: Phase 4 (can start now)
cd C:\Users\Kimber\StickerNest-4-ai-memory
claude
```

---

## Phase 2: DataAPI

### Spec Reference
See: `specs/SPEC-data-api.md`

### Implementation Steps

1. **Database Migration**
   ```bash
   # Create migration file
   supabase/migrations/013_data_api.sql
   ```
   - Create `widget_data_instances` table
   - Add functions for CRUD operations
   - Set up RLS policies

2. **Type Definitions**
   ```typescript
   // src/types/data-api.ts
   - DataQuery interface
   - Subscription types
   - DataAPI interface
   ```

3. **Core Service**
   ```typescript
   // src/services/DataAPIService.ts
   - query(schemaId, filters): DataRecord[]
   - get(schemaId, recordId): DataRecord
   - create(schemaId, data): DataRecord
   - update(schemaId, recordId, changes): DataRecord
   - delete(schemaId, recordId): void
   - subscribe(schemaId, callback): Unsubscribe
   ```

4. **Zustand Store**
   ```typescript
   // src/state/useDataAPIStore.ts
   - Cached queries
   - Subscription management
   - Optimistic updates
   ```

5. **React Hooks**
   ```typescript
   // src/hooks/useDataAPI.ts
   - useDataQuery(schemaId, filters)
   - useDataRecord(schemaId, recordId)
   - useDataMutation(schemaId)
   ```

6. **Tests**
   ```typescript
   // src/services/__tests__/DataAPIService.test.ts
   - CRUD operations
   - Realtime subscriptions
   - Permission checks
   ```

### Files to Create
- `supabase/migrations/013_data_api.sql`
- `src/types/data-api.ts`
- `src/services/DataAPIService.ts`
- `src/services/__tests__/DataAPIService.test.ts`
- `src/state/useDataAPIStore.ts`
- `src/hooks/useDataAPI.ts`

### Acceptance Criteria
- [ ] Can create records against a schema
- [ ] Can query with filters and sorting
- [ ] Realtime subscriptions update UI automatically
- [ ] RLS properly restricts access
- [ ] Schema validation rejects invalid data

---

## Phase 3a: ViewWidget Base

### Spec Reference
See: `specs/SPEC-view-widget-base.md`

### Implementation Steps

1. **Base Component**
   ```typescript
   // src/widgets/base/ViewWidget.tsx
   - Schema-aware base widget
   - Data binding props
   - Field mapping UI
   ```

2. **Data Binding UI**
   ```typescript
   // src/components/DataBinding/FieldMapper.tsx
   - Connect widget fields to schema fields
   - Type compatibility warnings
   - Preview mode
   ```

3. **Widget Migration**
   - Update existing widgets to extend ViewWidget
   - Add `dataBinding` to widget manifests

### Files to Create
- `src/widgets/base/ViewWidget.tsx`
- `src/widgets/base/useWidgetData.ts`
- `src/components/DataBinding/FieldMapper.tsx`
- `src/components/DataBinding/BindingPreview.tsx`
- `src/types/widget-binding.ts`

### Acceptance Criteria
- [ ] Widgets can declare data requirements
- [ ] Field mapper shows compatible schemas
- [ ] Data flows from DataAPI to widget props
- [ ] Widgets re-render on data changes

---

## Phase 3b: Transform System

### Spec Reference
See: `specs/SPEC-transform-system.md`

### Implementation Steps

1. **Transform Types**
   ```typescript
   // src/types/transform.ts
   - TransformNode
   - TransformMatrix
   - Inheritance modes
   ```

2. **Transform Service**
   ```typescript
   // src/services/TransformService.ts
   - Parent-child hierarchy
   - World/local space conversion
   - Dirty flag propagation
   ```

3. **Canvas Integration**
   - Update useCanvasStore for hierarchy
   - Modify widget rendering pipeline

### Files to Create
- `src/types/transform.ts`
- `src/services/TransformService.ts`
- `src/services/__tests__/TransformService.test.ts`
- `src/state/useTransformStore.ts`
- `src/hooks/useTransform.ts`
- `src/components/Canvas/TransformGizmo.tsx`

### Acceptance Criteria
- [ ] Widgets can have child widgets
- [ ] Moving parent moves children
- [ ] World position calculation is correct
- [ ] Transform gizmo supports hierarchy

---

## Phase 3c: Notion Bridge

### Spec Reference
See: `specs/SPEC-notion-bridge.md`

### Implementation Steps

1. **OAuth Setup**
   - Notion app configuration
   - Token storage in Supabase
   - Refresh flow

2. **Bridge Service**
   ```typescript
   // src/services/bridges/NotionBridge.ts
   - Database listing
   - Schema import
   - Data sync (read-only first)
   ```

3. **UI Components**
   ```typescript
   // src/components/Bridges/NotionConnect.tsx
   - OAuth flow button
   - Database picker
   - Schema mapping UI
   ```

### Files to Create
- `src/services/bridges/NotionBridge.ts`
- `src/services/bridges/BridgeBase.ts`
- `src/components/Bridges/NotionConnect.tsx`
- `src/components/Bridges/DatabasePicker.tsx`
- `src/components/Bridges/SchemaMapper.tsx`
- `supabase/migrations/014_bridge_connections.sql`
- `supabase/functions/notion-oauth/index.ts`

### Acceptance Criteria
- [ ] OAuth flow completes successfully
- [ ] Can list user's Notion databases
- [ ] Notion schema converts to StickerNest schema
- [ ] Data syncs from Notion on demand

---

## Phase 4: AI Memory

### Spec Reference
See: `specs/SPEC-ai-memory.md`

### Implementation Steps

1. **Database Setup**
   - Enable pgvector extension
   - Create ai_memory table
   - Vector search functions

2. **Encryption Service**
   ```typescript
   // src/services/EncryptionService.ts
   - AES-GCM encryption
   - Per-user key management
   ```

3. **Memory Service**
   ```typescript
   // src/services/AIMemoryService.ts
   - remember/recall/forget
   - Semantic search
   - Conversation history
   ```

4. **User UI**
   - Memory viewer component
   - Delete controls
   - Memory type filters

### Files to Create
- `supabase/migrations/015_ai_memory.sql`
- `src/types/ai-memory.ts`
- `src/services/EncryptionService.ts`
- `src/services/AIMemoryService.ts`
- `src/services/__tests__/AIMemoryService.test.ts`
- `src/components/AIMemory/MemoryViewer.tsx`
- `src/components/AIMemory/MemoryCard.tsx`
- `src/hooks/useAIMemory.ts`
- `src/state/useAIMemoryStore.ts`

### Acceptance Criteria
- [ ] AI can store and retrieve memories
- [ ] Content is encrypted at rest
- [ ] Semantic search returns relevant results
- [ ] Users can view and delete AI memories

---

## Phase 5: AI Learning - Recursive Loops

### Overview

Enable AI widgets to improve their performance at specific tasks through structured learning loops. This allows users to train AI to become experts at tools, workflows, or domains through iterative feedback and self-improvement.

### Use Cases

1. **Tool Mastery**: Train an AI to be excellent at using a specific tool (e.g., image editing, data analysis)
2. **Workflow Expert**: AI learns optimal sequences for complex multi-step processes
3. **Domain Specialist**: AI accumulates expertise in a specific knowledge area
4. **Style Learning**: AI learns user's preferred communication/output style

### Architecture

```
┌────────────────────────────────────────────────────────────────────┐
│                    AI LEARNING LOOP ARCHITECTURE                    │
├────────────────────────────────────────────────────────────────────┤
│                                                                     │
│   User Task                                                         │
│       │                                                             │
│       ▼                                                             │
│   ┌─────────────┐    ┌─────────────┐    ┌─────────────┐           │
│   │   Initial   │───▶│   Execute   │───▶│   Output    │           │
│   │   Prompt    │    │    Task     │    │   Result    │           │
│   └─────────────┘    └─────────────┘    └──────┬──────┘           │
│                                                 │                   │
│                                                 ▼                   │
│                                          ┌─────────────┐           │
│                                          │   Collect   │           │
│                                          │  Feedback   │◀── User   │
│                                          └──────┬──────┘           │
│                                                 │                   │
│       ┌─────────────────────────────────────────┤                   │
│       │                                         │                   │
│       ▼                                         ▼                   │
│   ┌─────────────┐                        ┌─────────────┐           │
│   │   Self-     │                        │   Store     │           │
│   │   Reflect   │───────────────────────▶│  Learning   │           │
│   │  (Critique) │                        │  (Memory)   │           │
│   └─────────────┘                        └──────┬──────┘           │
│                                                 │                   │
│                                                 ▼                   │
│                                          ┌─────────────┐           │
│                                          │   Update    │           │
│                                          │   Prompts   │           │
│                                          │  & Weights  │           │
│                                          └─────────────┘           │
│                                                                     │
└────────────────────────────────────────────────────────────────────┘
```

### Learning Modes

#### 1. Self-Refine Loop
AI critiques its own output and iteratively improves:

```typescript
interface SelfRefineConfig {
  maxIterations: number;        // Prevent infinite loops (default: 3)
  qualityThreshold: number;     // 0-1, stop when quality is sufficient
  critiqueFocus: string[];      // What aspects to evaluate
}
```

Process:
1. Generate initial output
2. Self-critique: "What could be improved?"
3. Refine based on critique
4. Repeat until threshold or max iterations

#### 2. User Feedback Loop (RLHF-Lite)
Users provide feedback that shapes future behavior:

```typescript
interface FeedbackEntry {
  taskId: string;
  outputId: string;
  rating: 1 | 2 | 3 | 4 | 5;
  feedback: string;            // Optional text feedback
  corrections?: {
    original: string;
    corrected: string;
  }[];
}
```

Process:
1. AI performs task
2. User rates output (1-5 stars)
3. Optional: User provides corrections
4. System stores successful patterns
5. Future prompts incorporate learned preferences

#### 3. Tool Practice Loop
AI practices using a tool with synthetic scenarios:

```typescript
interface ToolPracticeConfig {
  toolId: string;
  scenarios: PracticeScenario[];
  successCriteria: (output: any) => boolean;
  maxAttempts: number;
}

interface PracticeScenario {
  description: string;
  inputs: Record<string, any>;
  expectedOutcome: string;
}
```

Process:
1. Generate practice scenario
2. AI attempts to use tool
3. Evaluate outcome against criteria
4. Store successful strategies
5. Repeat with increasing difficulty

### Database Schema

```sql
-- AI Learning records
CREATE TABLE ai_learning_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  widget_id TEXT NOT NULL,

  -- Learning context
  learning_type TEXT NOT NULL,  -- 'self_refine' | 'user_feedback' | 'tool_practice'
  task_domain TEXT NOT NULL,    -- What skill/tool this relates to

  -- The learned pattern
  pattern_type TEXT NOT NULL,   -- 'prompt_improvement' | 'strategy' | 'preference'
  pattern_content JSONB NOT NULL,

  -- Quality metrics
  success_count INTEGER DEFAULT 0,
  failure_count INTEGER DEFAULT 0,
  confidence REAL DEFAULT 0.5,

  -- Metadata
  created_at TIMESTAMPTZ DEFAULT now(),
  last_used_at TIMESTAMPTZ,

  -- Vector for semantic matching
  embedding vector(1536)
);

-- Feedback history for RLHF-lite
CREATE TABLE ai_feedback_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  widget_id TEXT NOT NULL,

  -- The interaction
  task_description TEXT NOT NULL,
  ai_output TEXT NOT NULL,

  -- User feedback
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  feedback_text TEXT,
  corrections JSONB,  -- Array of {original, corrected}

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Practice session logs
CREATE TABLE ai_practice_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  widget_id TEXT NOT NULL,

  -- Session config
  tool_id TEXT NOT NULL,
  difficulty_level INTEGER DEFAULT 1,

  -- Results
  scenarios_attempted INTEGER DEFAULT 0,
  scenarios_passed INTEGER DEFAULT 0,
  strategies_learned JSONB DEFAULT '[]',

  -- Timestamps
  started_at TIMESTAMPTZ DEFAULT now(),
  completed_at TIMESTAMPTZ
);

-- RLS policies
ALTER TABLE ai_learning_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_feedback_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_practice_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users own their learning data"
  ON ai_learning_records FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users own their feedback"
  ON ai_feedback_history FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users own their practice sessions"
  ON ai_practice_sessions FOR ALL USING (auth.uid() = user_id);
```

### AI Learning Service

```typescript
// src/services/AILearningService.ts

export class AILearningService {
  private memoryService: AIMemoryService;
  private userId: string;
  private widgetId: string;

  constructor(userId: string, widgetId: string) {
    this.userId = userId;
    this.widgetId = widgetId;
    this.memoryService = new AIMemoryService(userId, widgetId);
  }

  // === SELF-REFINE LOOP ===

  async selfRefine(
    task: string,
    initialOutput: string,
    config: SelfRefineConfig
  ): Promise<RefinementResult> {
    let currentOutput = initialOutput;
    const iterations: RefinementIteration[] = [];

    for (let i = 0; i < config.maxIterations; i++) {
      // Self-critique
      const critique = await this.generateCritique(
        task,
        currentOutput,
        config.critiqueFocus
      );

      // Check if quality is sufficient
      if (critique.qualityScore >= config.qualityThreshold) {
        break;
      }

      // Generate improvement
      const improved = await this.applyImprovements(
        task,
        currentOutput,
        critique.suggestions
      );

      iterations.push({
        iteration: i + 1,
        critique,
        previousOutput: currentOutput,
        improvedOutput: improved,
      });

      currentOutput = improved;
    }

    // Store successful patterns
    if (iterations.length > 0) {
      await this.storeLearnedPattern({
        learning_type: 'self_refine',
        task_domain: this.extractDomain(task),
        pattern_type: 'prompt_improvement',
        pattern_content: {
          original_issues: iterations[0].critique.issues,
          successful_improvements: iterations.map(i => i.critique.suggestions),
        },
      });
    }

    return {
      finalOutput: currentOutput,
      iterations,
      totalIterations: iterations.length,
    };
  }

  private async generateCritique(
    task: string,
    output: string,
    focus: string[]
  ): Promise<Critique> {
    // AI self-evaluation prompt
    const prompt = `
      Task: ${task}
      Output: ${output}

      Evaluate this output on these criteria: ${focus.join(', ')}

      Provide:
      1. Quality score (0-1)
      2. Specific issues found
      3. Concrete suggestions for improvement
    `;

    // Call AI to critique (uses widget's AI capabilities)
    const response = await this.callAI(prompt);
    return this.parseCritique(response);
  }

  // === USER FEEDBACK LOOP ===

  async recordFeedback(feedback: FeedbackEntry): Promise<void> {
    // Store feedback
    await supabase.from('ai_feedback_history').insert({
      user_id: this.userId,
      widget_id: this.widgetId,
      task_description: feedback.taskId,
      ai_output: feedback.outputId,
      rating: feedback.rating,
      feedback_text: feedback.feedback,
      corrections: feedback.corrections,
    });

    // If high rating, extract successful patterns
    if (feedback.rating >= 4) {
      await this.extractSuccessPatterns(feedback);
    }

    // If corrections provided, learn from them
    if (feedback.corrections?.length) {
      await this.learnFromCorrections(feedback.corrections);
    }
  }

  async getLearnedPreferences(domain: string): Promise<LearnedPattern[]> {
    const { data } = await supabase
      .from('ai_learning_records')
      .select('*')
      .eq('user_id', this.userId)
      .eq('widget_id', this.widgetId)
      .eq('task_domain', domain)
      .eq('pattern_type', 'preference')
      .order('confidence', { ascending: false })
      .limit(10);

    return data || [];
  }

  // === TOOL PRACTICE LOOP ===

  async startToolPractice(config: ToolPracticeConfig): Promise<string> {
    // Create practice session
    const { data: session } = await supabase
      .from('ai_practice_sessions')
      .insert({
        user_id: this.userId,
        widget_id: this.widgetId,
        tool_id: config.toolId,
      })
      .select('id')
      .single();

    return session.id;
  }

  async runPracticeScenario(
    sessionId: string,
    scenario: PracticeScenario,
    config: ToolPracticeConfig
  ): Promise<PracticeResult> {
    let attempt = 0;
    let success = false;
    const strategies: string[] = [];

    while (attempt < config.maxAttempts && !success) {
      attempt++;

      // AI attempts to complete scenario
      const output = await this.attemptScenario(scenario, strategies);

      // Evaluate success
      success = config.successCriteria(output);

      if (!success) {
        // Analyze failure and generate new strategy
        const newStrategy = await this.analyzeFailure(scenario, output);
        strategies.push(newStrategy);
      }
    }

    // Store learned strategies
    if (success && strategies.length > 0) {
      await this.storeLearnedPattern({
        learning_type: 'tool_practice',
        task_domain: config.toolId,
        pattern_type: 'strategy',
        pattern_content: {
          scenario_type: scenario.description,
          successful_strategies: strategies,
        },
      });
    }

    // Update session
    await supabase
      .from('ai_practice_sessions')
      .update({
        scenarios_attempted: supabase.sql`scenarios_attempted + 1`,
        scenarios_passed: success
          ? supabase.sql`scenarios_passed + 1`
          : supabase.sql`scenarios_passed`,
        strategies_learned: supabase.sql`strategies_learned || ${JSON.stringify(strategies)}::jsonb`,
      })
      .eq('id', sessionId);

    return {
      success,
      attempts: attempt,
      strategiesUsed: strategies,
    };
  }

  // === PROMPT ENHANCEMENT ===

  async enhancePromptWithLearning(
    basePrompt: string,
    domain: string
  ): Promise<string> {
    // Get relevant learned patterns
    const patterns = await this.getRelevantPatterns(domain);

    if (patterns.length === 0) {
      return basePrompt;
    }

    // Build context from learned patterns
    const learningContext = patterns.map(p => {
      if (p.pattern_type === 'preference') {
        return `User preference: ${p.pattern_content.preference}`;
      }
      if (p.pattern_type === 'strategy') {
        return `Effective strategy: ${p.pattern_content.strategy}`;
      }
      return '';
    }).filter(Boolean).join('\n');

    return `
${basePrompt}

[Learned Context]
${learningContext}
`;
  }

  private async getRelevantPatterns(domain: string): Promise<LearnedPattern[]> {
    // Semantic search for relevant patterns
    const embedding = await this.generateEmbedding(domain);

    const { data } = await supabase.rpc('search_learning_patterns', {
      p_user_id: this.userId,
      p_widget_id: this.widgetId,
      p_embedding: embedding,
      p_match_threshold: 0.7,
      p_match_count: 5,
    });

    return data || [];
  }

  // === SAFETY GUARDS ===

  private validateLearningBounds(pattern: any): boolean {
    // Prevent storing harmful patterns
    // Prevent runaway learning loops
    // Check for catastrophic forgetting
    return true; // Implement actual validation
  }

  private async checkForDrift(
    domain: string,
    newPattern: any
  ): Promise<boolean> {
    // Detect if new learning contradicts established patterns
    const existing = await this.getLearnedPreferences(domain);
    // Compare and flag potential conflicts
    return false;
  }
}

// === TYPES ===

interface RefinementResult {
  finalOutput: string;
  iterations: RefinementIteration[];
  totalIterations: number;
}

interface RefinementIteration {
  iteration: number;
  critique: Critique;
  previousOutput: string;
  improvedOutput: string;
}

interface Critique {
  qualityScore: number;
  issues: string[];
  suggestions: string[];
}

interface LearnedPattern {
  id: string;
  learning_type: string;
  task_domain: string;
  pattern_type: string;
  pattern_content: Record<string, any>;
  confidence: number;
}

interface PracticeResult {
  success: boolean;
  attempts: number;
  strategiesUsed: string[];
}
```

### User Interface Components

```typescript
// src/components/AILearning/LearningDashboard.tsx

export function LearningDashboard({ widgetId }: { widgetId: string }) {
  return (
    <div className="learning-dashboard">
      <h2>AI Learning Progress</h2>

      <Tabs>
        <Tab label="Skills">
          <SkillsOverview widgetId={widgetId} />
        </Tab>
        <Tab label="Feedback History">
          <FeedbackHistory widgetId={widgetId} />
        </Tab>
        <Tab label="Practice Mode">
          <PracticeMode widgetId={widgetId} />
        </Tab>
        <Tab label="Settings">
          <LearningSettings widgetId={widgetId} />
        </Tab>
      </Tabs>
    </div>
  );
}

// src/components/AILearning/FeedbackWidget.tsx

export function FeedbackWidget({
  onFeedback
}: {
  onFeedback: (feedback: FeedbackEntry) => void
}) {
  const [rating, setRating] = useState(0);
  const [feedback, setFeedback] = useState('');

  return (
    <div className="feedback-widget">
      <p>How was this response?</p>
      <StarRating value={rating} onChange={setRating} />

      {rating > 0 && rating < 4 && (
        <textarea
          placeholder="What could be improved?"
          value={feedback}
          onChange={e => setFeedback(e.target.value)}
        />
      )}

      <Button onClick={() => onFeedback({ rating, feedback, ... })}>
        Submit Feedback
      </Button>
    </div>
  );
}
```

### Files to Create for Phase 5

1. `supabase/migrations/016_ai_learning.sql` - Database tables
2. `src/types/ai-learning.ts` - Type definitions
3. `src/services/AILearningService.ts` - Core learning service
4. `src/services/__tests__/AILearningService.test.ts` - Tests
5. `src/state/useAILearningStore.ts` - Zustand store
6. `src/hooks/useAILearning.ts` - React hooks
7. `src/components/AILearning/LearningDashboard.tsx` - Main UI
8. `src/components/AILearning/SkillsOverview.tsx` - Skills display
9. `src/components/AILearning/FeedbackHistory.tsx` - Feedback list
10. `src/components/AILearning/PracticeMode.tsx` - Practice UI
11. `src/components/AILearning/FeedbackWidget.tsx` - Inline feedback
12. `src/components/AILearning/LearningSettings.tsx` - Config UI

### Acceptance Criteria for Phase 5

- [ ] Self-refine loop improves output quality measurably
- [ ] User feedback is stored and influences future outputs
- [ ] Tool practice mode generates scenarios and tracks progress
- [ ] Learned patterns are retrievable via semantic search
- [ ] Safety guards prevent harmful pattern storage
- [ ] Users can view and manage learned patterns
- [ ] Performance impact is minimal (< 100ms overhead)

### Safety Considerations

1. **Rate Limiting**: Max 10 learning loop iterations per minute
2. **Pattern Validation**: All stored patterns are validated for safety
3. **Drift Detection**: Alert if learning contradicts established patterns
4. **User Control**: Users can disable learning, view patterns, delete data
5. **Audit Log**: All learning events are logged for transparency

---

## Quick Start Commands

### Starting Phase 2 (DataAPI)
```bash
cd C:\Users\Kimber\StickerNestV3-4
claude

# In Claude session:
# "Implement Phase 2: DataAPI according to specs/SPEC-data-api.md"
```

### Starting Phase 4 in Parallel (AI Memory)
```bash
git checkout -b feature/ai-memory
git worktree add ../StickerNest-ai-memory feature/ai-memory
cd ../StickerNest-ai-memory
claude

# In Claude session:
# "Implement Phase 4: AI Memory according to specs/SPEC-ai-memory.md"
```

### After Phase 2, Starting Phases 3a/3b/3c in Parallel
```bash
# Create branches
git checkout main
git branch feature/view-widget
git branch feature/transform-system
git branch feature/notion-bridge

# Create worktrees
git worktree add ../StickerNest-3a-view feature/view-widget
git worktree add ../StickerNest-3b-transforms feature/transform-system
git worktree add ../StickerNest-3c-notion feature/notion-bridge

# Launch Claude in each
cd ../StickerNest-3a-view && claude
cd ../StickerNest-3b-transforms && claude
cd ../StickerNest-3c-notion && claude
```

---

## Testing Strategy

Each phase should follow TDD:

1. **Write tests first** based on acceptance criteria
2. **Implement** until tests pass
3. **Integration test** with previous phases
4. **Manual verification** in the actual UI

### Running Tests
```bash
# Unit tests
npm run test:unit

# E2E tests (requires running app)
npm run test:e2e

# Specific phase tests
npm run test:unit -- --grep "SchemaRegistry"
npm run test:unit -- --grep "DataAPI"
```

---

## Merging Strategy

After parallel development:

```bash
# Ensure main is up to date
git checkout main
git pull origin main

# Merge phases one at a time
git merge feature/ai-memory
git merge feature/view-widget
git merge feature/transform-system
git merge feature/notion-bridge

# Clean up worktrees
git worktree remove ../StickerNest-ai-memory
git worktree remove ../StickerNest-3a-view
git worktree remove ../StickerNest-3b-transforms
git worktree remove ../StickerNest-3c-notion

# Push
git push origin main
```

---

## Next Steps After All Phases

Once infrastructure is complete:

1. **Widget Migration**: Update existing widgets to use new data binding
2. **Additional Bridges**: Obsidian, Google Sheets, Airtable
3. **Advanced AI Features**: Multi-agent collaboration, tool chains
4. **Spatial Features**: Full 3D transforms with XR integration
5. **Performance Optimization**: Caching, lazy loading, worker threads
