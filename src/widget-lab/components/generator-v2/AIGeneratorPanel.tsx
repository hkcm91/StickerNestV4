/**
 * StickerNest v2 - AI Generator Panel V2
 * Main container component for the AI Widget Generator V2.0
 * Integrated with self-improving AI for feedback collection
 */

import React, { useCallback } from 'react';
import { PromptComposer } from './PromptComposer';
import { StyleGallery } from './StyleGallery';
import { GenerationProgress } from './GenerationProgress';
import { IterativeRefiner } from './IterativeRefiner';
import { useWidgetGeneration } from './useWidgetGeneration';
import {
  GeneratorHeader,
  GenerationSuccessCard,
  GenerationErrorCard,
  FeatureToggles,
  GenerateButton,
  AdvancedToggle,
} from './GeneratorSubComponents';
import type { DraftWidget } from '../../../ai/DraftManager';
import type { FeatureRequirements } from '../../../services/widget-generator-v2';

// ============================================
// Props
// ============================================

interface AIGeneratorPanelProps {
  onWidgetGenerated?: (widget: DraftWidget) => void;
  onPreviewWidget?: (widget: DraftWidget) => void;
}

// ============================================
// Component
// ============================================

export const AIGeneratorPanel: React.FC<AIGeneratorPanelProps> = ({
  onWidgetGenerated,
  onPreviewWidget,
}) => {
  const { state, dispatch, generate, refine, cancel } = useWidgetGeneration({
    onWidgetGenerated,
  });

  // Event handlers
  const handlePreview = useCallback(() => {
    if (state.generatedWidget) {
      onPreviewWidget?.(state.generatedWidget);
    }
  }, [state.generatedWidget, onPreviewWidget]);

  const handleToggleFeature = useCallback(
    (key: keyof FeatureRequirements) => {
      dispatch({ type: 'TOGGLE_FEATURE', payload: key });
    },
    [dispatch]
  );

  const handleToggleRefiner = useCallback(() => {
    dispatch({ type: 'TOGGLE_REFINER' });
  }, [dispatch]);

  const handleToggleAdvanced = useCallback(() => {
    dispatch({ type: 'TOGGLE_ADVANCED' });
  }, [dispatch]);

  const {
    prompt,
    stylePreset,
    complexity,
    features,
    showAdvanced,
    isGenerating,
    currentStep,
    progress,
    progressMessage,
    startTime,
    sessionId,
    result,
    generatedWidget,
    metricsId,
    showRefiner,
    isRefining,
    conversation,
  } = state;

  const isDisabled = !prompt.trim() || isGenerating;

  return (
    <div style={{ padding: '20px', maxWidth: '800px', margin: '0 auto' }}>
      <GeneratorHeader />

      {/* Generation Progress */}
      {isGenerating && (
        <GenerationProgress
          currentStep={currentStep as any}
          progress={progress}
          message={progressMessage}
          startTime={startTime}
          onCancel={cancel}
        />
      )}

      {/* Result Success */}
      {result?.success && generatedWidget && !isGenerating && (
        <GenerationSuccessCard
          result={result}
          widget={generatedWidget}
          metricsId={metricsId}
          showRefiner={showRefiner}
          onPreview={handlePreview}
          onToggleRefiner={handleToggleRefiner}
        />
      )}

      {/* Result Error */}
      {result && !result.success && !isGenerating && (
        <GenerationErrorCard errors={result.errors} />
      )}

      {/* Iterative Refiner */}
      {showRefiner && generatedWidget && sessionId && (
        <div style={{ marginBottom: '20px' }}>
          <IterativeRefiner
            conversation={conversation}
            qualityScore={result?.quality}
            onRefine={refine}
            isRefining={isRefining}
            disabled={isGenerating}
          />
        </div>
      )}

      {/* Form Controls */}
      {!isGenerating && (
        <>
          <PromptComposer
            value={prompt}
            onChange={(value) => dispatch({ type: 'SET_PROMPT', payload: value })}
            onSubmit={generate}
            disabled={isGenerating}
          />

          <StyleGallery
            selectedStyle={stylePreset}
            selectedComplexity={complexity}
            onStyleChange={(style) => dispatch({ type: 'SET_STYLE', payload: style })}
            onComplexityChange={(level) => dispatch({ type: 'SET_COMPLEXITY', payload: level })}
          />

          <AdvancedToggle isOpen={showAdvanced} onClick={handleToggleAdvanced} />

          {showAdvanced && (
            <FeatureToggles features={features} onToggle={handleToggleFeature} />
          )}

          <GenerateButton
            disabled={isDisabled}
            isGenerating={isGenerating}
            onClick={generate}
          />
        </>
      )}
    </div>
  );
};
