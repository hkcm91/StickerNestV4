/**
 * StickerNest - Widget/Sticker Lab Types
 *
 * Foundation types for the AI-powered Widget Lab that enables:
 * - AI widget generation with preview and editing
 * - Pipeline planning (multi-widget sequences)
 * - Testing before confirmation
 * - Integration with hierarchy and node editor
 *
 * Design principles:
 * - Clean and simplified but powerful
 * - Widgets are drafts until confirmed
 * - Pipelines can be visualized before creation
 * - Full undo/redo support
 *
 * @version 1.0.0
 */

import type { WidgetManifest } from './manifest';
import type { WidgetCategory } from './widgetCategory';

// =============================================================================
// WIDGET GENERATION
// =============================================================================

/**
 * Status of a widget being generated.
 */
export type GenerationStatus =
  | 'idle'           // Not started
  | 'planning'       // AI is planning the widget
  | 'generating'     // AI is generating code
  | 'validating'     // Running validation checks
  | 'preview'        // Ready for user preview
  | 'testing'        // User is testing the widget
  | 'editing'        // User is making edits
  | 'confirmed'      // User confirmed, ready to save
  | 'saved'          // Successfully saved to registry
  | 'error';         // Generation failed

/**
 * A widget in the generation/draft stage.
 */
export interface DraftWidget {
  /** Unique draft ID (not the final widget ID) */
  draftId: string;
  /** Generation status */
  status: GenerationStatus;
  /** User's original prompt/request */
  prompt: string;
  /** AI's interpretation of the request */
  interpretation?: string;
  /** Generated manifest (draft) */
  manifest?: Partial<WidgetManifest>;
  /** Generated code */
  code?: string;
  /** Generated HTML (for inline widgets) */
  html?: string;
  /** Validation results */
  validation?: ValidationResult;
  /** Test results */
  testResults?: TestResult[];
  /** Error message if failed */
  error?: string;
  /** Timestamps */
  createdAt: number;
  updatedAt: number;
  /** Revision history for undo/redo */
  revisions: DraftRevision[];
  /** Current revision index */
  currentRevision: number;
}

/**
 * A revision of a draft widget (for undo/redo).
 */
export interface DraftRevision {
  timestamp: number;
  manifest?: Partial<WidgetManifest>;
  code?: string;
  html?: string;
  description: string;
}

/**
 * Validation result for a draft widget.
 */
export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
}

export interface ValidationError {
  code: string;
  message: string;
  location?: string;
}

export interface ValidationWarning {
  code: string;
  message: string;
  suggestion?: string;
}

/**
 * Test result from running a draft widget.
 */
export interface TestResult {
  testId: string;
  name: string;
  passed: boolean;
  message?: string;
  duration: number;
}

// =============================================================================
// PIPELINE PLANNING
// =============================================================================

/**
 * A planned pipeline of widgets to be created.
 */
export interface PipelinePlan {
  /** Unique plan ID */
  planId: string;
  /** User's original request */
  prompt: string;
  /** Status of the plan */
  status: PipelineStatus;
  /** Planned widgets in order */
  widgets: PlannedWidget[];
  /** Planned connections between widgets */
  connections: PlannedConnection[];
  /** Estimated complexity */
  complexity: 'simple' | 'moderate' | 'complex';
  /** AI's explanation of the plan */
  explanation: string;
  /** Timestamps */
  createdAt: number;
  updatedAt: number;
}

/**
 * Status of a pipeline plan.
 */
export type PipelineStatus =
  | 'planning'      // AI is creating the plan
  | 'review'        // Ready for user review
  | 'approved'      // User approved, ready to generate
  | 'generating'    // Generating widgets sequentially
  | 'testing'       // Running pipeline tests
  | 'confirmed'     // All widgets confirmed
  | 'cancelled'     // User cancelled
  | 'error';

/**
 * A widget planned for creation (not yet generated).
 */
export interface PlannedWidget {
  /** Temporary ID for the plan */
  tempId: string;
  /** Planned widget name */
  name: string;
  /** Planned category */
  category: WidgetCategory;
  /** Description of what it will do */
  description: string;
  /** Why this widget is needed */
  purpose: string;
  /** Planned inputs */
  inputs: PlannedPort[];
  /** Planned outputs */
  outputs: PlannedPort[];
  /** Order in generation sequence */
  order: number;
  /** Dependencies (tempIds of widgets that must be created first) */
  dependencies: string[];
  /** Generation status (once generating starts) */
  status?: GenerationStatus;
  /** Associated draft widget once generated */
  draftId?: string;
}

/**
 * A planned port (input or output).
 */
export interface PlannedPort {
  name: string;
  type: string;
  portType?: string;
  description: string;
  required?: boolean;
}

/**
 * A planned connection between widgets.
 */
export interface PlannedConnection {
  /** Source widget tempId */
  fromWidget: string;
  /** Source output port name */
  fromPort: string;
  /** Target widget tempId */
  toWidget: string;
  /** Target input port name */
  toPort: string;
  /** Description of data flow */
  description?: string;
}

// =============================================================================
// LAB SESSION
// =============================================================================

/**
 * A Widget Lab session containing drafts and plans.
 */
export interface LabSession {
  /** Session ID */
  sessionId: string;
  /** Session name (user-provided or auto-generated) */
  name: string;
  /** All draft widgets in this session */
  drafts: Map<string, DraftWidget>;
  /** All pipeline plans in this session */
  plans: Map<string, PipelinePlan>;
  /** Currently active draft/plan ID */
  activeId?: string;
  /** Session timestamps */
  createdAt: number;
  updatedAt: number;
  /** Session mode */
  mode: LabMode;
}

/**
 * Lab mode - what the user is doing.
 */
export type LabMode =
  | 'idle'           // Nothing active
  | 'single'         // Creating single widget
  | 'pipeline'       // Planning/creating pipeline
  | 'testing'        // Testing widgets/pipeline
  | 'editing';       // Editing existing widget

// =============================================================================
// AI GENERATION REQUEST/RESPONSE
// =============================================================================

/**
 * Request to generate a single widget.
 */
export interface GenerateWidgetRequest {
  /** User's prompt/description */
  prompt: string;
  /** Preferred category (optional hint) */
  categoryHint?: WidgetCategory;
  /** Tags to include (optional) */
  tagHints?: string[];
  /** Whether to generate inline HTML or full component */
  outputType: 'inline' | 'component';
  /** Template to base on (optional) */
  templateId?: string;
  /** Visual style hint for generation */
  styleHint?: 'minimal' | 'polished' | 'glass' | 'neon' | 'retro' | 'elaborate';
}

/**
 * Response from widget generation.
 */
export interface GenerateWidgetResponse {
  success: boolean;
  draftId?: string;
  error?: string;
}

/**
 * Request to plan a pipeline.
 */
export interface PlanPipelineRequest {
  /** User's prompt describing the pipeline */
  prompt: string;
  /** Existing widgets to incorporate (optional) */
  existingWidgets?: string[];
  /** Constraints (e.g., max widgets, categories to use) */
  constraints?: PipelineConstraints;
}

/**
 * Constraints for pipeline planning.
 */
export interface PipelineConstraints {
  maxWidgets?: number;
  allowedCategories?: WidgetCategory[];
  mustIncludeWidgets?: string[];
  avoidCategories?: WidgetCategory[];
}

/**
 * Response from pipeline planning.
 */
export interface PlanPipelineResponse {
  success: boolean;
  planId?: string;
  error?: string;
}

// =============================================================================
// LAB ACTIONS (for state management)
// =============================================================================

/**
 * Actions that can be performed in the Widget Lab.
 */
export type LabAction =
  | { type: 'START_SESSION'; name?: string }
  | { type: 'END_SESSION' }
  | { type: 'GENERATE_WIDGET'; request: GenerateWidgetRequest }
  | { type: 'PLAN_PIPELINE'; request: PlanPipelineRequest }
  | { type: 'APPROVE_PLAN'; planId: string }
  | { type: 'CANCEL_PLAN'; planId: string }
  | { type: 'START_TESTS'; targetId: string }
  | { type: 'EDIT_DRAFT'; draftId: string; changes: Partial<DraftWidget> }
  | { type: 'UNDO'; draftId: string }
  | { type: 'REDO'; draftId: string }
  | { type: 'CONFIRM_WIDGET'; draftId: string }
  | { type: 'DISCARD_DRAFT'; draftId: string }
  | { type: 'SAVE_ALL' };

// =============================================================================
// UTILITIES
// =============================================================================

/**
 * Generate a unique draft ID.
 */
export function generateDraftId(): string {
  return `draft-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Generate a unique plan ID.
 */
export function generatePlanId(): string {
  return `plan-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Generate a unique session ID.
 */
export function generateSessionId(): string {
  return `lab-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Create an empty draft widget.
 */
export function createDraft(prompt: string): DraftWidget {
  const now = Date.now();
  return {
    draftId: generateDraftId(),
    status: 'idle',
    prompt,
    createdAt: now,
    updatedAt: now,
    revisions: [],
    currentRevision: -1,
  };
}

/**
 * Create a new lab session.
 */
export function createSession(name?: string): LabSession {
  const now = Date.now();
  return {
    sessionId: generateSessionId(),
    name: name || `Session ${new Date(now).toLocaleString()}`,
    drafts: new Map(),
    plans: new Map(),
    createdAt: now,
    updatedAt: now,
    mode: 'idle',
  };
}

/**
 * Add a revision to a draft (for undo/redo).
 */
export function addRevision(
  draft: DraftWidget,
  description: string
): DraftWidget {
  const revision: DraftRevision = {
    timestamp: Date.now(),
    manifest: draft.manifest ? { ...draft.manifest } : undefined,
    code: draft.code,
    html: draft.html,
    description,
  };

  // Truncate future revisions if we're not at the end
  const revisions = draft.revisions.slice(0, draft.currentRevision + 1);
  revisions.push(revision);

  return {
    ...draft,
    revisions,
    currentRevision: revisions.length - 1,
    updatedAt: Date.now(),
  };
}

/**
 * Check if a draft can undo.
 */
export function canUndo(draft: DraftWidget): boolean {
  return draft.currentRevision > 0;
}

/**
 * Check if a draft can redo.
 */
export function canRedo(draft: DraftWidget): boolean {
  return draft.currentRevision < draft.revisions.length - 1;
}
