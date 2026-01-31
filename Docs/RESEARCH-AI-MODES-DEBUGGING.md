# Research: AI Mode Systems & Debugging for StickerNest V5

> **Research Date**: 2026-01-31
> **Source**: Aura (Unreal Engine), Cursor, Claude Code, GitHub Copilot, ChatDBG, industry patterns
> **Purpose**: Identify implementable features from Unreal's Aura and industry best practices

---

## Executive Summary

StickerNest already has a sophisticated AI system (`WidgetPipelineAI`, 6,000+ lines across 8 core files) but lacks **mode separation** (Agent vs Ask vs Plan vs Debug) that modern AI coding tools now treat as essential. The research reveals four key opportunities:

1. **Mode System** - Separate generation from analysis (industry standard)
2. **Plan Mode** - Think-then-execute for multi-widget pipelines
3. **Debug Mode** - AI-powered widget/pipeline troubleshooting
4. **Widget Modification** - Edit existing widgets, not just create new

---

## Part 1: Industry Mode Patterns

### 1.1 The Four-Mode Standard (Cursor 2025)

| Mode | Purpose | Tools Available | StickerNest Equivalent |
|------|---------|----------------|----------------------|
| **Agent** | Execute complex tasks | All (edit, run, search) | Current behavior (always agent) |
| **Ask** | Read-only exploration | Search only | Not implemented |
| **Plan** | Structured planning before execution | Read-only until approved | Not implemented |
| **Debug** | Troubleshooting with hypothesis testing | All + debug server | Partial (WidgetDebugService exists) |

**Source**: [Cursor Docs - Modes](https://cursor.com/docs/agent/modes)

### 1.2 Why Mode Separation Matters

From [Developer Toolkit](https://developertoolkit.ai/en/shared-workflows/best-practices/agent-vs-ask-mode/):
> "By starting in Ask mode, you ensure that both you and the AI have a shared, accurate understanding of the task before any code is modified. This prevents the AI from making incorrect assumptions."

**Timing benefits** (from [Mervin Praison's research](https://mer.vin/2025/12/planning-mode-in-ai-coding-assistants/)):
- Without Plan Mode: Code → Debug → Refactor → Debug → Ship (7 hours)
- With Plan Mode: Plan → Review → Execute → Ship (27 minutes)

### 1.3 Aura's Two-Mode System (Simpler)

Aura (Unreal Engine) uses a simpler two-mode approach:
- **Agent Mode**: Takes direct action (creates files, edits blueprints, generates assets)
- **Ask Mode**: Analysis without changes (explains behavior, suggests improvements)

This maps well to StickerNest's widget-centric model.

---

## Part 2: StickerNest's Current AI Architecture

### 2.1 Existing Components (6,000+ lines)

| Component | Lines | Purpose |
|-----------|-------|---------|
| `WidgetPipelineAI.ts` | 1,190 | Main orchestrator for widget generation |
| `ModelRegistry.ts` | 1,244 | 40+ AI models, task-based selection |
| `AIReflectionService.ts` | 714 | Self-improvement loop (judge + improver) |
| `AIMemoryService.ts` | 688 | Encrypted persistent memory, semantic search |
| `WidgetDebugService.ts` | 634 | Real-time debug events, connection tracking |
| `ProtocolEnforcer.ts` | 587 | Manifest + code validation, security checks |
| `WidgetLabService.ts` | 494 | Single/pipeline widget generation flow |
| `DraftManager.ts` | 423 | Draft lifecycle, versioning, persistence |

### 2.2 Current Generation Flow

```
User Prompt
    ↓
[WidgetPipelineAI.generateWidget]
    ├→ Intent Detection
    ├→ Provider Selection (getProviderForTask)
    ├→ Prompt Enhancement
    ├→ AI Generation (OpenAI/Claude/Replicate)
    ├→ Response Parsing
    ├→ [ProtocolEnforcer.validateWidget]
    ├→ [DraftManager.createDraft]
    ├→ recordGeneration() → GenerationMetricsStore
    └→ Return DraftWidget
```

### 2.3 Gap Analysis

| Capability | Industry Standard | StickerNest Status |
|------------|------------------|-------------------|
| Mode switching | 4 modes (Cursor) | Single mode only |
| Read-only exploration | Ask Mode | Not available |
| Planning before execution | Plan Mode | Not available |
| AI debugging | Debug Mode | Partial (WidgetDebugService is non-AI) |
| Widget modification | Agent can edit existing | Generation only (new widgets) |
| Multi-window AI | 4 concurrent (Aura) | Single session |

---

## Part 3: AI Debugging Approaches

### 3.1 ChatDBG Pattern (Academic Research)

[ChatDBG](https://github.com/plasma-umass/ChatDBG) from UMass (FSE'25 paper) shows the key pattern:

```
User triggers "why" command when issue detected
    ↓
System captures context:
    - Stack traces
    - Variable states
    - Recent operations
    ↓
AI analyzes with access to:
    - Source code
    - Execution context
    - Error patterns
    ↓
Returns:
    - Root cause diagnosis
    - Suggested fixes
    - Confidence level
```

### 3.2 Mapping to StickerNest Widgets

StickerNest's `WidgetDebugService` already tracks:
- Connection states (connected/partial/disconnected)
- Debug events (100 per widget, 500 global)
- Issues with severity codes
- Lifecycle events (mount/unmount/state_change)

**Missing**: AI analysis of this data. The debug service collects but doesn't interpret.

### 3.3 Proposed Debug Mode Flow

```typescript
interface WidgetDebugRequest {
  widgetId: string;
  issue?: 'not_rendering' | 'port_mismatch' | 'event_not_firing' | 'performance' | 'auto';
  includeCode?: boolean;  // Send widget HTML/JS to AI
  includePipeline?: boolean;  // Send connected widgets
}

// AI receives:
// 1. Widget manifest
// 2. Widget code (if permitted)
// 3. WidgetDebugService.getConnectionState(widgetId)
// 4. WidgetDebugService.getWidgetEvents(widgetId, 50)
// 5. Pipeline connections from/to this widget

// AI returns:
interface DebugAnalysis {
  diagnosis: string;  // Plain English explanation
  rootCause: 'manifest' | 'code' | 'pipeline' | 'runtime' | 'unknown';
  suggestions: DebugSuggestion[];
  confidence: number;  // 0-1
  canAutoFix: boolean;
}
```

---

## Part 4: Plan Mode for Multi-Widget Pipelines

### 4.1 Why StickerNest Needs Plan Mode

StickerNest's `WidgetLabService.ts` already has pipeline planning (lines 144-234):

```typescript
interface PipelinePlan {
  planId: string;
  prompt: string;
  status: 'planning' | 'review' | 'approved' | 'generating' | 'testing' | 'error';
  widgets: PlannedWidget[];
  connections: PlannedConnection[];
  complexity: 'simple' | 'moderate' | 'complex';
  explanation: string;
}
```

But the current flow goes directly to generation. Plan Mode would:
1. Create plan → Show to user → Wait for approval → Then generate
2. Allow user to edit the plan before execution
3. Persist plans for later reference

### 4.2 Industry Pattern: Read-Only Tool Restriction

From Claude Code and Cursor implementations:

```typescript
const MODE_TOOLS = {
  agent: ['read', 'write', 'edit', 'run', 'search', 'web'],
  ask: ['read', 'search', 'web'],  // Read-only
  plan: ['read', 'search', 'web'],  // Read-only until approved
  debug: ['read', 'search', 'web', 'debugServer'],
};
```

For StickerNest:
```typescript
const WIDGET_LAB_MODE_TOOLS = {
  agent: ['generateWidget', 'modifyWidget', 'createPipeline', 'readWidget', 'analyzeWidget'],
  ask: ['readWidget', 'analyzeWidget', 'explainWidget', 'searchWidgets'],
  plan: ['readWidget', 'searchWidgets', 'draftPlan'],  // No generation until approved
  debug: ['readWidget', 'getDebugEvents', 'analyzeErrors', 'suggestFixes'],
};
```

---

## Part 5: Implementation Recommendations

### 5.1 Phase 6.5: Mode System (High Priority)

**Files to modify**:
- `src/ai/WidgetPipelineAI.ts` - Add mode parameter to all methods
- `src/services/WidgetLabService.ts` - Mode-aware generation flow
- `src/widget-lab/` UI - Mode toggle component

**New types**:
```typescript
type WidgetLabMode = 'agent' | 'ask' | 'plan' | 'debug';

interface ModeConfig {
  mode: WidgetLabMode;
  allowedOperations: OperationType[];
  requiresApproval: boolean;
  readOnly: boolean;
}

interface WidgetGenerationRequest {
  // Existing fields...
  mode?: WidgetLabMode;  // NEW: defaults to 'agent'
}
```

**Prompts by mode** (add to WidgetPipelineAI):
```typescript
const MODE_SYSTEM_PROMPTS = {
  agent: 'You are a widget builder. Generate complete, working widgets.',
  ask: 'You are a widget analyst. Explain behavior and answer questions. Do NOT generate code.',
  plan: 'You are a widget architect. Create detailed plans but do NOT generate code until approved.',
  debug: 'You are a widget debugger. Analyze issues and suggest fixes. Focus on diagnosis first.',
};
```

### 5.2 Phase 6.6: AI-Powered Debugging (High Priority)

**New file**: `src/ai/WidgetDebugAI.ts`

```typescript
class WidgetDebugAI {
  constructor(
    private debugService: WidgetDebugService,
    private provider: AIProvider,
    private pipelineAI: WidgetPipelineAI
  ) {}

  async diagnose(request: WidgetDebugRequest): Promise<DebugAnalysis> {
    // 1. Gather context from WidgetDebugService
    const state = this.debugService.getConnectionState(request.widgetId);
    const events = this.debugService.getWidgetEvents(request.widgetId, 50);
    const issues = this.debugService.getIssues(request.widgetId);

    // 2. Get widget code if permitted
    const widget = await this.getWidgetDetails(request.widgetId);

    // 3. Build diagnostic prompt
    const prompt = this.buildDiagnosticPrompt(state, events, issues, widget);

    // 4. Call AI with debug system prompt
    const result = await this.provider.generate(prompt, {
      systemPrompt: DEBUG_SYSTEM_PROMPT,
      temperature: 0.3,  // Lower for more deterministic analysis
    });

    // 5. Parse and return analysis
    return this.parseAnalysis(result);
  }

  async suggestFix(analysis: DebugAnalysis): Promise<FixSuggestion[]>;
  async autoFix(analysis: DebugAnalysis): Promise<FixResult>;
}
```

**Integration with existing WidgetDebugService**:
```typescript
// Add to WidgetDebugService.ts
async requestAIDiagnosis(widgetId: string): Promise<DebugAnalysis> {
  return this.debugAI.diagnose({ widgetId, issue: 'auto' });
}
```

### 5.3 Phase 6.7: Widget Modification (Medium Priority)

Extend existing `modifyWidget` in WidgetPipelineAI:

```typescript
interface WidgetModificationRequest {
  widgetId: string;  // Existing widget
  modification: string;  // Natural language change
  preserveConnections?: boolean;  // Keep pipeline connections
  mode: 'replace' | 'patch';  // Full regeneration or diff
}

// Current implementation creates NEW draft
// Enhancement: Support in-place modification with diff view
```

### 5.4 Phase 6.8: Multi-Session AI (Low Priority)

```typescript
interface AISession {
  sessionId: string;
  mode: WidgetLabMode;
  conversationId: string;
  drafts: DraftWidget[];
  createdAt: number;
}

// Allow 2-4 concurrent sessions
const MAX_CONCURRENT_SESSIONS = 4;
```

---

## Part 6: Quick Wins (Minimal Code Changes)

### 6.1 Ask Mode Toggle (1-2 hours)

Add to `WidgetPipelineAI.generateWidget`:
```typescript
if (request.mode === 'ask') {
  // Skip generation, only analyze
  return this.chat(request.conversationId, request.description);
}
```

### 6.2 Plan Approval Gate (2-3 hours)

Add to `WidgetLabService.planPipeline`:
```typescript
// Current: automatically starts generation
// Change: stop at 'review' status, wait for user approval

const plan = await this.createPipelinePlan(request);
plan.status = 'review';  // Was 'approved'
await this.savePlan(plan);
return plan;  // User must call approvePlan(planId) to continue
```

### 6.3 Debug Event to AI (3-4 hours)

Add "Diagnose with AI" button to debug UI:
```typescript
// On button click:
const issues = widgetDebugService.getIssues(widgetId);
const events = widgetDebugService.getWidgetEvents(widgetId, 20);
const prompt = `Widget ${widgetId} has these issues:\n${JSON.stringify(issues)}\n\nRecent events:\n${JSON.stringify(events)}\n\nWhat's wrong and how do I fix it?`;
const analysis = await widgetPipelineAI.chat(sessionId, prompt);
```

---

## Part 7: Comparison with Aura

| Aura Feature | StickerNest Recommendation | Priority | Effort |
|--------------|---------------------------|----------|--------|
| Agent Mode | Already default behavior | - | - |
| Ask Mode | Add mode toggle | High | Low |
| Multi-model support | Already have 40+ models | - | - |
| 4 concurrent windows | Add multi-session support | Low | Medium |
| Blueprint editing | Add widget modification | Medium | Medium |
| 3D asset generation | Out of scope (2D focus) | - | - |
| Level lighting | Canvas theme generation | Low | Low |
| Auto-fix suggestions | Add to Debug Mode | High | Medium |

---

## Part 8: Recommended TODO Additions

Add to `TODO_V5.md` under Phase 6:

```markdown
### Task 6.5: AI Mode System
- [ ] Define WidgetLabMode type: agent | ask | plan | debug
- [ ] Add mode parameter to WidgetPipelineAI methods
- [ ] Create mode-specific system prompts
- [ ] Add mode toggle UI to Widget Lab
- [ ] Implement Ask Mode (read-only, no generation)
- [ ] Implement Plan Mode (draft plan, wait for approval)
- [ ] Wire mode state through Zustand store

### Task 6.6: AI-Powered Debugging
- [ ] Create WidgetDebugAI class
- [ ] Integrate with WidgetDebugService data collection
- [ ] Build diagnostic prompt template
- [ ] Parse AI response into structured DebugAnalysis
- [ ] Add "Diagnose with AI" button to debug UI
- [ ] Implement suggestFix() for actionable recommendations
- [ ] Optional: Implement autoFix() for one-click repairs

### Task 6.7: Widget Modification Mode
- [ ] Extend modifyWidget to accept existing widget ID
- [ ] Generate diff view (before/after)
- [ ] Support preserveConnections flag
- [ ] Add "Edit Widget" flow to Widget Lab UI

### Task 6.8: Canvas Theme Generation
- [ ] Create theme generation prompt template
- [ ] Generate: backgroundColor, accentColor, gridConfig
- [ ] Optional: Suggest stickers based on theme
- [ ] Wire to existing theme presets system
```

---

## Sources

### AI Mode Patterns
- [Cursor Docs - Modes](https://cursor.com/docs/agent/modes)
- [Developer Toolkit - Agent vs Ask Mode](https://developertoolkit.ai/en/shared-workflows/best-practices/agent-vs-ask-mode/)
- [GitHub Blog - Copilot Agent Mode](https://github.blog/developer-skills/github/less-todo-more-done-the-difference-between-coding-agent-and-agent-mode-in-github-copilot/)
- [Mervin Praison - Planning Mode](https://mer.vin/2025/12/planning-mode-in-ai-coding-assistants/)

### AI Debugging
- [ChatDBG - GitHub](https://github.com/plasma-umass/ChatDBG)
- [Microsoft Copilot - Debug Code](https://www.microsoft.com/en-us/microsoft-copilot/for-individuals/do-more-with-ai/general-ai/debug-code/)
- [Graphite - AI Debugging Tools](https://graphite.com/guides/ai-powered-debugging-tools)

### No-Code/Visual Tools
- [Bubble - AI No-Code](https://bubble.io/)
- [Base44 - AI App Builder](https://base44.com)
- [FlutterFlow - Widget Builder](https://flutterflow.io)

### Aura (Unreal Engine)
- [Unreal University - Aura AI Review](https://www.unreal-university.blog/this-ai-can-now-generate-blueprints-in-unreal-engine/)

---

*Research compiled by Claude for StickerNest V5 planning*
