/**
 * StickerNest v2 - AI Generator Panel V2
 * Main container component for the AI Widget Generator V2.0
 * Integrated with self-improving AI for feedback collection
 */

import React, { useCallback, useState } from 'react';
import { PromptComposer } from './PromptComposer';
import { StyleGallery } from './StyleGallery';
import { GenerationProgress } from './GenerationProgress';
import { IterativeRefiner } from './IterativeRefiner';
import { ImageUploadPanel } from './ImageUploadPanel';
import { useWidgetGeneration, type ImageReferenceState } from './useWidgetGeneration';
import {
  GeneratorHeader,
  GenerationSuccessCard,
  GenerationErrorCard,
  FeatureToggles,
  GenerateButton,
  AdvancedToggle,
} from './GeneratorSubComponents';
import { ApiSettingsPanel } from '../ApiSettingsPanel';
import { useSecureApiKeyStore } from '../../../state/useSecureApiKeyStore';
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
  const [showApiSettings, setShowApiSettings] = useState(false);
  const { keyStatus, hasKey } = useSecureApiKeyStore();

  const { state, dispatch, generate, refine, cancel } = useWidgetGeneration({
    onWidgetGenerated,
  });

  // Check if any API key is configured
  const hasAnyKey = hasKey('anthropic') || hasKey('openai') || hasKey('replicate');
  const allKeysInvalid =
    keyStatus.anthropic === 'invalid' &&
    keyStatus.openai === 'invalid' &&
    keyStatus.replicate === 'invalid';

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

  const handleImageSet = useCallback(
    (image: ImageReferenceState) => {
      dispatch({ type: 'SET_IMAGE_REFERENCE', payload: image });
    },
    [dispatch]
  );

  const handleImageClear = useCallback(() => {
    dispatch({ type: 'CLEAR_IMAGE_REFERENCE' });
  }, [dispatch]);

  const {
    prompt,
    stylePreset,
    complexity,
    features,
    showAdvanced,
    imageReference,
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
      {/* Header with Settings Button */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
        <GeneratorHeader />
        <button
          onClick={() => setShowApiSettings(!showApiSettings)}
          style={{
            background: showApiSettings ? 'rgba(139, 92, 246, 0.15)' : 'transparent',
            border: showApiSettings ? '1px solid rgba(139, 92, 246, 0.5)' : '1px solid rgba(255, 255, 255, 0.1)',
            borderRadius: '8px',
            padding: '8px 12px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            color: showApiSettings ? '#a78bfa' : '#94a3b8',
            fontSize: '12px',
            transition: 'all 0.15s',
          }}
          title="API Settings"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
          Settings
          {hasAnyKey && (
            <span
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                background: allKeysInvalid ? '#ef4444' : '#22c55e',
              }}
            />
          )}
        </button>
      </div>

      {/* API Settings Panel */}
      {showApiSettings && (
        <ApiSettingsPanel onClose={() => setShowApiSettings(false)} />
      )}

      {/* API Key Warning */}
      {!hasAnyKey && !showApiSettings && (
        <div
          style={{
            marginBottom: '20px',
            padding: '14px 16px',
            background: 'rgba(245, 158, 11, 0.12)',
            borderRadius: '10px',
            border: '1px solid rgba(245, 158, 11, 0.25)',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
          }}
        >
          <span style={{ fontSize: '20px' }}>&#9888;&#65039;</span>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: '13px', color: '#fcd34d', fontWeight: 600 }}>
              No API Key Configured
            </div>
            <div style={{ fontSize: '12px', color: 'rgba(252, 211, 77, 0.75)', marginTop: '3px' }}>
              Add an Anthropic, OpenAI, or Replicate API key to generate widgets
            </div>
          </div>
          <button
            onClick={() => setShowApiSettings(true)}
            style={{
              padding: '10px 16px',
              background: 'linear-gradient(135deg, #f59e0b, #d97706)',
              border: 'none',
              borderRadius: '8px',
              color: 'white',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
              boxShadow: '0 2px 8px rgba(245, 158, 11, 0.3)',
            }}
          >
            Add API Key
          </button>
        </div>
      )}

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

          <ImageUploadPanel
            imageReference={imageReference}
            onImageSet={handleImageSet}
            onImageClear={handleImageClear}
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
