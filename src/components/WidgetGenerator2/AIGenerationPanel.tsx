/**
 * Widget Generator 2.0 - AI Generation Panel
 *
 * Unified panel for AI-assisted widget generation with:
 * - Natural language description
 * - Image reference uploads
 * - Style gallery integration
 * - Skeleton-first workflow
 * - Multi-turn refinement with clarifying questions
 */

import { useState, useCallback, useMemo } from 'react';
import type { SpecJSON } from '../../types/specjson';
import type {
  ImageReference,
  StyleSnippet,
  StyleGallery,
  WidgetSkeleton,
  ClarifyingQuestion,
  RefinementSession,
  CapabilityRecommendation
} from '../../services/enhancedAIGenerator';
import {
  generateEnhanced,
  skeletonToSpec,
  createStyleGallery,
  analyzeCapabilityNeeds
} from '../../services/enhancedAIGenerator';
import { ImageReferencePanel } from './ImageReferencePanel';
import { StyleGalleryPanel } from './StyleGalleryPanel';
import styles from './AIGenerationPanel.module.css';

// ============================================================================
// TYPES
// ============================================================================

interface AIGenerationPanelProps {
  onSpecGenerated: (spec: SpecJSON) => void;
  initialDescription?: string;
}

type WorkflowStep = 'input' | 'skeleton' | 'questions' | 'refinement' | 'complete';

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export function AIGenerationPanel({
  onSpecGenerated,
  initialDescription = ''
}: AIGenerationPanelProps) {
  // State
  const [description, setDescription] = useState(initialDescription);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Workflow state
  const [workflowStep, setWorkflowStep] = useState<WorkflowStep>('input');
  const [session, setSession] = useState<RefinementSession | null>(null);
  const [skeleton, setSkeleton] = useState<WidgetSkeleton | null>(null);
  const [pendingQuestions, setPendingQuestions] = useState<ClarifyingQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string | string[] | boolean>>({});

  // Reference state
  const [imageReferences, setImageReferences] = useState<ImageReference[]>([]);
  const [styleGallery, setStyleGallery] = useState<StyleGallery>(() => createStyleGallery('My Styles'));
  const [selectedStyles, setSelectedStyles] = useState<StyleSnippet[]>([]);

  // UI state
  const [expandedPanel, setExpandedPanel] = useState<'images' | 'styles' | null>(null);
  const [useSkeletonWorkflow, setUseSkeletonWorkflow] = useState(true);

  // Capability recommendations
  const capabilityRecommendations = useMemo(() => {
    if (!description.trim()) return { inputs: [], outputs: [] };
    return analyzeCapabilityNeeds(description);
  }, [description]);

  // ============================================================================
  // HANDLERS
  // ============================================================================

  // Start generation
  const handleGenerate = useCallback(async () => {
    if (!description.trim()) return;

    setIsGenerating(true);
    setError(null);

    try {
      const result = await generateEnhanced({
        description: description.trim(),
        imageReferences,
        styleReferences: selectedStyles,
        useSkeletonWorkflow
      });

      if (!result.success) {
        setError(result.error || 'Generation failed');
        return;
      }

      setSession(result.session);

      if (result.phase === 'skeleton' || result.phase === 'review') {
        setSkeleton(result.skeleton || null);
        if (result.pendingQuestions && result.pendingQuestions.length > 0) {
          setPendingQuestions(result.pendingQuestions);
          setWorkflowStep('questions');
        } else {
          setWorkflowStep('skeleton');
        }
      } else if (result.finalSpec) {
        onSpecGenerated(result.finalSpec);
        setWorkflowStep('complete');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsGenerating(false);
    }
  }, [description, imageReferences, selectedStyles, useSkeletonWorkflow, onSpecGenerated]);

  // Answer clarifying question
  const handleAnswer = useCallback((questionId: string, answer: string | string[] | boolean) => {
    setAnswers(prev => ({ ...prev, [questionId]: answer }));
  }, []);

  // Submit answers and continue
  const handleSubmitAnswers = useCallback(async () => {
    if (!session) return;

    setIsGenerating(true);

    try {
      // Submit each answer
      for (const [questionId, answer] of Object.entries(answers)) {
        await generateEnhanced({
          description,
          sessionId: session.id,
          clarificationAnswer: { questionId, answer }
        });
      }

      // Continue to refinement
      const result = await generateEnhanced({
        description,
        sessionId: session.id
      });

      if (result.finalSpec) {
        onSpecGenerated(result.finalSpec);
        setWorkflowStep('complete');
      } else if (result.currentSpec) {
        onSpecGenerated(result.currentSpec);
        setWorkflowStep('refinement');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsGenerating(false);
    }
  }, [session, answers, description, onSpecGenerated]);

  // Approve skeleton and generate full spec
  const handleApproveSkeleton = useCallback(async () => {
    if (!skeleton) return;

    setIsGenerating(true);

    try {
      const spec = skeletonToSpec(skeleton, answers, selectedStyles);
      onSpecGenerated(spec);
      setWorkflowStep('complete');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setIsGenerating(false);
    }
  }, [skeleton, answers, selectedStyles, onSpecGenerated]);

  // Reset workflow
  const handleReset = useCallback(() => {
    setWorkflowStep('input');
    setSession(null);
    setSkeleton(null);
    setPendingQuestions([]);
    setAnswers({});
    setError(null);
  }, []);

  // ============================================================================
  // RENDER
  // ============================================================================

  return (
    <div className={styles.aiGenerationPanel}>
      {/* Header */}
      <div className={styles.panelHeader}>
        <div className={styles.headerLeft}>
          <span className={styles.headerIcon}>🤖</span>
          <h3>AI Widget Generation</h3>
        </div>
        <div className={styles.headerRight}>
          <WorkflowProgress step={workflowStep} />
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className={styles.errorBanner}>
          <span>⚠️</span>
          <span>{error}</span>
          <button onClick={() => setError(null)}>×</button>
        </div>
      )}

      {/* Step: Input */}
      {workflowStep === 'input' && (
        <div className={styles.stepContent}>
          {/* Description Input */}
          <div className={styles.descriptionSection}>
            <label>Describe Your Widget</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Example: A pomodoro timer with 25-minute work sessions and 5-minute breaks. It should have start/pause/reset buttons and show the remaining time prominently. Use a minimal dark theme with accent colors."
              rows={4}
            />
            <div className={styles.descriptionHints}>
              <span className={styles.hint}>💡 Be specific about functionality, visual style, and interactions</span>
            </div>
          </div>

          {/* Capability Preview */}
          {description.trim() && (
            <CapabilityPreview recommendations={capabilityRecommendations} />
          )}

          {/* Reference Panels */}
          <div className={styles.referencePanels}>
            {/* Image References */}
            <div className={`${styles.collapsiblePanel} ${expandedPanel === 'images' ? styles.expanded : ''}`}>
              <button
                className={styles.panelToggle}
                onClick={() => setExpandedPanel(expandedPanel === 'images' ? null : 'images')}
              >
                <span>🖼️ Image References ({imageReferences.length})</span>
                <span className={styles.toggleIcon}>{expandedPanel === 'images' ? '▼' : '▶'}</span>
              </button>
              {expandedPanel === 'images' && (
                <ImageReferencePanel
                  images={imageReferences}
                  onImagesChange={setImageReferences}
                  maxImages={5}
                />
              )}
            </div>

            {/* Style Gallery */}
            <div className={`${styles.collapsiblePanel} ${expandedPanel === 'styles' ? styles.expanded : ''}`}>
              <button
                className={styles.panelToggle}
                onClick={() => setExpandedPanel(expandedPanel === 'styles' ? null : 'styles')}
              >
                <span>🎨 Style Gallery ({selectedStyles.length} selected)</span>
                <span className={styles.toggleIcon}>{expandedPanel === 'styles' ? '▼' : '▶'}</span>
              </button>
              {expandedPanel === 'styles' && (
                <StyleGalleryPanel
                  gallery={styleGallery}
                  onGalleryChange={setStyleGallery}
                  selectedSnippets={selectedStyles}
                  onSelectionChange={setSelectedStyles}
                />
              )}
            </div>
          </div>

          {/* Workflow Options */}
          <div className={styles.workflowOptions}>
            <label className={styles.checkboxLabel}>
              <input
                type="checkbox"
                checked={useSkeletonWorkflow}
                onChange={(e) => setUseSkeletonWorkflow(e.target.checked)}
              />
              <span className={styles.checkboxText}>
                <strong>Skeleton-First Workflow</strong>
                <span className={styles.checkboxHint}>Generate a skeleton to review before full code generation</span>
              </span>
            </label>
          </div>

          {/* Generate Button */}
          <button
            className={styles.generateButton}
            onClick={handleGenerate}
            disabled={!description.trim() || isGenerating}
          >
            {isGenerating ? (
              <>
                <span className={styles.spinner}>🔄</span>
                <span>Generating...</span>
              </>
            ) : (
              <>
                <span>⚡</span>
                <span>Generate Widget</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* Step: Skeleton Preview */}
      {workflowStep === 'skeleton' && skeleton && (
        <SkeletonPreview
          skeleton={skeleton}
          onApprove={handleApproveSkeleton}
          onBack={handleReset}
          isGenerating={isGenerating}
        />
      )}

      {/* Step: Clarifying Questions */}
      {workflowStep === 'questions' && (
        <ClarifyingQuestionsPanel
          questions={pendingQuestions}
          answers={answers}
          onAnswer={handleAnswer}
          onSubmit={handleSubmitAnswers}
          onSkip={handleApproveSkeleton}
          isGenerating={isGenerating}
        />
      )}

      {/* Step: Complete */}
      {workflowStep === 'complete' && (
        <div className={`${styles.stepContent} ${styles.completionStep}`}>
          <div className={styles.completionIcon}>✅</div>
          <h4>Widget Generated!</h4>
          <p>Your SpecJSON has been created. Review it in the editor and make any adjustments.</p>
          <button className={styles.secondaryButton} onClick={handleReset}>
            Generate Another Widget
          </button>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// SUB-COMPONENTS
// ============================================================================

function WorkflowProgress({ step }: { step: WorkflowStep }) {
  const steps: { id: WorkflowStep; label: string }[] = [
    { id: 'input', label: 'Describe' },
    { id: 'skeleton', label: 'Skeleton' },
    { id: 'questions', label: 'Refine' },
    { id: 'complete', label: 'Complete' }
  ];

  const currentIndex = steps.findIndex(s => s.id === step || (step === 'refinement' && s.id === 'questions'));

  return (
    <div className={styles.workflowProgress}>
      {steps.map((s, i) => (
        <div
          key={s.id}
          className={`${styles.progressStep} ${i <= currentIndex ? styles.active : ''} ${s.id === step ? styles.current : ''}`}
        >
          <span className={styles.stepDot} />
          <span className={styles.stepLabel}>{s.label}</span>
        </div>
      ))}
    </div>
  );
}

function CapabilityPreview({
  recommendations
}: {
  recommendations: { inputs: CapabilityRecommendation[]; outputs: CapabilityRecommendation[] };
}) {
  const hasRecommendations = recommendations.inputs.length > 0 || recommendations.outputs.length > 0;

  if (!hasRecommendations) return null;

  return (
    <div className={styles.capabilityPreview}>
      <h4>
        <span>🔌</span> Detected Capabilities
      </h4>
      <div className={styles.capabilityGrid}>
        {recommendations.inputs.length > 0 && (
          <div className={styles.capabilityColumn}>
            <span className={styles.columnLabel}>Inputs</span>
            {recommendations.inputs.slice(0, 4).map((rec, i) => (
              <div key={i} className={`${styles.capabilityChip} ${styles[rec.priority]}`}>
                {rec.capability.name}
              </div>
            ))}
          </div>
        )}
        {recommendations.outputs.length > 0 && (
          <div className={styles.capabilityColumn}>
            <span className={styles.columnLabel}>Outputs</span>
            {recommendations.outputs.slice(0, 4).map((rec, i) => (
              <div key={i} className={`${styles.capabilityChip} ${styles[rec.priority]}`}>
                {rec.capability.name}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function SkeletonPreview({
  skeleton,
  onApprove,
  onBack,
  isGenerating
}: {
  skeleton: WidgetSkeleton;
  onApprove: () => void;
  onBack: () => void;
  isGenerating: boolean;
}) {
  const confidenceClass = skeleton.confidence > 0.7 ? 'high' : skeleton.confidence > 0.4 ? 'medium' : 'low';

  return (
    <div className={styles.skeletonPreview}>
      <div className={styles.skeletonHeader}>
        <h4>{skeleton.displayName}</h4>
        <span className={`${styles.confidenceBadge} ${styles[confidenceClass]}`}>
          {Math.round(skeleton.confidence * 100)}% confidence
        </span>
      </div>

      <p className={styles.skeletonDescription}>{skeleton.description}</p>

      <div className={styles.skeletonSection}>
        <h5>Layout</h5>
        <span className={styles.layoutBadge}>{skeleton.structure.layout}</span>
      </div>

      <div className={styles.skeletonSection}>
        <h5>Elements ({skeleton.structure.mainElements.length})</h5>
        <div className={styles.elementList}>
          {skeleton.structure.mainElements.map((el, i) => (
            <div key={i} className={styles.elementItem}>
              <span className={styles.elementType}>{el.type}</span>
              <span className={styles.elementName}>{el.name}</span>
              <span className={styles.elementPosition}>{el.position}</span>
            </div>
          ))}
        </div>
      </div>

      <div className={styles.skeletonSection}>
        <h5>Interactions ({skeleton.structure.interactions.length})</h5>
        <div className={styles.interactionList}>
          {skeleton.structure.interactions.map((int, i) => (
            <div key={i} className={styles.interactionItem}>
              <span className={styles.trigger}>{int.trigger}</span>
              <span className={styles.arrow}>→</span>
              <span className={styles.action}>{int.action}</span>
            </div>
          ))}
        </div>
      </div>

      <div className={styles.skeletonSection}>
        <h5>Suggested State</h5>
        <div className={styles.stateList}>
          {skeleton.suggestedState.map((s, i) => (
            <div key={i} className={styles.stateItem}>
              <code>{s.name}</code>
              <span className={styles.stateType}>{s.type}</span>
            </div>
          ))}
        </div>
      </div>

      <div className={styles.skeletonReasoning}>
        <h5>AI Reasoning</h5>
        <p>{skeleton.reasoning}</p>
      </div>

      <div className={styles.skeletonActions}>
        <button className={styles.backButton} onClick={onBack} disabled={isGenerating}>
          ← Back
        </button>
        <button className={styles.approveButton} onClick={onApprove} disabled={isGenerating}>
          {isGenerating ? (
            <>
              <span className={styles.spinner}>🔄</span>
              Generating...
            </>
          ) : (
            <>
              Approve & Generate Code →
            </>
          )}
        </button>
      </div>
    </div>
  );
}

function ClarifyingQuestionsPanel({
  questions,
  answers,
  onAnswer,
  onSubmit,
  onSkip,
  isGenerating
}: {
  questions: ClarifyingQuestion[];
  answers: Record<string, string | string[] | boolean>;
  onAnswer: (questionId: string, answer: string | string[] | boolean) => void;
  onSubmit: () => void;
  onSkip: () => void;
  isGenerating: boolean;
}) {
  const answeredCount = Object.keys(answers).length;
  const requiredQuestions = questions.filter(q => q.priority === 'required');
  const requiredAnswered = requiredQuestions.every(q => answers[q.id] !== undefined);

  return (
    <div className={styles.questionsPanel}>
      <div className={styles.questionsHeader}>
        <h4>Clarifying Questions</h4>
        <span className={styles.progress}>{answeredCount}/{questions.length} answered</span>
      </div>

      <p className={styles.questionsIntro}>
        Help the AI generate a better widget by answering these questions.
      </p>

      <div className={styles.questionsList}>
        {questions.map(q => (
          <div key={q.id} className={`${styles.questionCard} ${q.priority === 'required' ? styles.required : ''}`}>
            <div className={styles.questionHeader}>
              <span className={styles.questionText}>{q.question}</span>
              {q.priority === 'required' && <span className={styles.requiredBadge}>Required</span>}
            </div>

            <p className={styles.questionContext}>{q.context}</p>

            <div className={styles.questionInput}>
              {q.type === 'choice' && q.options && (
                <div className={styles.choiceOptions}>
                  {q.options.map(option => (
                    <button
                      key={option}
                      className={`${styles.choiceOption} ${answers[q.id] === option ? styles.selected : ''}`}
                      onClick={() => onAnswer(q.id, option)}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              )}

              {q.type === 'text' && (
                <input
                  type="text"
                  placeholder="Your answer..."
                  value={(answers[q.id] as string) || ''}
                  onChange={(e) => onAnswer(q.id, e.target.value)}
                />
              )}

              {q.type === 'boolean' && (
                <div className={styles.booleanOptions}>
                  <button
                    className={`${styles.boolOption} ${answers[q.id] === true ? styles.selected : ''}`}
                    onClick={() => onAnswer(q.id, true)}
                  >
                    Yes
                  </button>
                  <button
                    className={`${styles.boolOption} ${answers[q.id] === false ? styles.selected : ''}`}
                    onClick={() => onAnswer(q.id, false)}
                  >
                    No
                  </button>
                </div>
              )}
            </div>

            <p className={styles.questionImpact}>
              <strong>Impact:</strong> {q.impact}
            </p>
          </div>
        ))}
      </div>

      <div className={styles.questionsActions}>
        <button className={styles.skipButton} onClick={onSkip} disabled={isGenerating}>
          Skip Questions
        </button>
        <button
          className={styles.submitButton}
          onClick={onSubmit}
          disabled={!requiredAnswered || isGenerating}
        >
          {isGenerating ? (
            <>
              <span className={styles.spinner}>🔄</span>
              Generating...
            </>
          ) : (
            'Continue with Answers →'
          )}
        </button>
      </div>
    </div>
  );
}

export default AIGenerationPanel;
