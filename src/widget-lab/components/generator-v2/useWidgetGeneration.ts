/**
 * StickerNest v2 - Widget Generation Hook
 * Custom hook for managing widget generation state and logic
 */

import { useReducer, useCallback, useEffect } from 'react';
import {
  getWidgetGeneratorV2,
  type GenerationRequest,
  type GenerationResult,
  type StylePreset,
  type ComplexityLevel,
  type ProgressUpdate,
  type FeatureRequirements,
  type ConversationMessage,
} from '../../../services/widget-generator-v2';
import type { DraftWidget } from '../../../ai/DraftManager';
import { FEATURE_OPTIONS } from './constants';

// ============================================
// Types
// ============================================

/** Image reference state */
export interface ImageReferenceState {
  base64Data: string;
  mediaType: 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp';
  fileName: string;
  fileSize: number;
  purpose: 'style' | 'troubleshoot';
}

export interface GeneratorState {
  // Form state
  prompt: string;
  stylePreset: StylePreset;
  complexity: ComplexityLevel;
  features: FeatureRequirements;
  showAdvanced: boolean;
  imageReference: ImageReferenceState | null;

  // Generation state
  isGenerating: boolean;
  currentStep: string;
  progress: number;
  progressMessage: string;
  startTime: number | undefined;
  sessionId: string | null;

  // Result state
  result: GenerationResult | null;
  generatedWidget: DraftWidget | null;
  metricsId: string | null;

  // Refiner state
  showRefiner: boolean;
  isRefining: boolean;
  conversation: ConversationMessage[];
}

export type GeneratorAction =
  | { type: 'SET_PROMPT'; payload: string }
  | { type: 'SET_STYLE'; payload: StylePreset }
  | { type: 'SET_COMPLEXITY'; payload: ComplexityLevel }
  | { type: 'TOGGLE_FEATURE'; payload: keyof FeatureRequirements }
  | { type: 'TOGGLE_ADVANCED' }
  | { type: 'TOGGLE_REFINER' }
  | { type: 'SET_IMAGE_REFERENCE'; payload: ImageReferenceState }
  | { type: 'CLEAR_IMAGE_REFERENCE' }
  | { type: 'START_GENERATION' }
  | { type: 'UPDATE_PROGRESS'; payload: ProgressUpdate }
  | { type: 'GENERATION_SUCCESS'; payload: { result: GenerationResult; widget: DraftWidget } }
  | { type: 'GENERATION_ERROR'; payload: GenerationResult }
  | { type: 'ADD_USER_MESSAGE'; payload: string }
  | { type: 'ADD_ASSISTANT_MESSAGE'; payload: { content: string; widgetId?: string } }
  | { type: 'START_REFINING' }
  | { type: 'STOP_REFINING' }
  | { type: 'UPDATE_RESULT'; payload: { result: GenerationResult; widget: DraftWidget } }
  | { type: 'STOP_GENERATION' }
  | { type: 'SET_SESSION_ID'; payload: string };

// ============================================
// Initial State
// ============================================

function getInitialFeatures(): FeatureRequirements {
  const defaults: FeatureRequirements = {};
  FEATURE_OPTIONS.forEach((opt) => {
    defaults[opt.key] = opt.default;
  });
  return defaults;
}

export const initialState: GeneratorState = {
  prompt: '',
  stylePreset: 'polished',
  complexity: 'standard',
  features: getInitialFeatures(),
  showAdvanced: false,
  imageReference: null,
  isGenerating: false,
  currentStep: 'preparing',
  progress: 0,
  progressMessage: '',
  startTime: undefined,
  sessionId: null,
  result: null,
  generatedWidget: null,
  metricsId: null,
  showRefiner: false,
  isRefining: false,
  conversation: [],
};

// ============================================
// Reducer
// ============================================

export function generatorReducer(
  state: GeneratorState,
  action: GeneratorAction
): GeneratorState {
  switch (action.type) {
    case 'SET_PROMPT':
      return { ...state, prompt: action.payload };

    case 'SET_STYLE':
      return { ...state, stylePreset: action.payload };

    case 'SET_COMPLEXITY':
      return { ...state, complexity: action.payload };

    case 'TOGGLE_FEATURE':
      return {
        ...state,
        features: {
          ...state.features,
          [action.payload]: !state.features[action.payload],
        },
      };

    case 'TOGGLE_ADVANCED':
      return { ...state, showAdvanced: !state.showAdvanced };

    case 'TOGGLE_REFINER':
      return { ...state, showRefiner: !state.showRefiner };

    case 'SET_IMAGE_REFERENCE':
      return { ...state, imageReference: action.payload };

    case 'CLEAR_IMAGE_REFERENCE':
      return { ...state, imageReference: null };

    case 'START_GENERATION':
      return {
        ...state,
        isGenerating: true,
        startTime: Date.now(),
        result: null,
        generatedWidget: null,
        metricsId: null,
        showRefiner: false,
        currentStep: 'preparing',
        progress: 0,
        progressMessage: '',
      };

    case 'UPDATE_PROGRESS':
      return {
        ...state,
        currentStep: action.payload.step,
        progress: action.payload.progress,
        progressMessage: action.payload.message,
      };

    case 'GENERATION_SUCCESS':
      return {
        ...state,
        isGenerating: false,
        result: action.payload.result,
        generatedWidget: action.payload.widget,
        sessionId: action.payload.result.sessionId || null,
        metricsId: action.payload.result.metricsId || null,
      };

    case 'GENERATION_ERROR':
      return {
        ...state,
        isGenerating: false,
        result: action.payload,
      };

    case 'START_REFINING':
      return { ...state, isRefining: true };

    case 'STOP_REFINING':
      return { ...state, isRefining: false };

    case 'ADD_USER_MESSAGE':
      return {
        ...state,
        conversation: [
          ...state.conversation,
          {
            id: `user-${Date.now()}`,
            role: 'user',
            content: action.payload,
            timestamp: Date.now(),
          },
        ],
      };

    case 'ADD_ASSISTANT_MESSAGE':
      return {
        ...state,
        conversation: [
          ...state.conversation,
          {
            id: `assistant-${Date.now()}`,
            role: 'assistant',
            content: action.payload.content,
            timestamp: Date.now(),
            widgetId: action.payload.widgetId,
          },
        ],
      };

    case 'UPDATE_RESULT':
      return {
        ...state,
        result: action.payload.result,
        generatedWidget: action.payload.widget,
      };

    case 'STOP_GENERATION':
      return { ...state, isGenerating: false };

    case 'SET_SESSION_ID':
      return { ...state, sessionId: action.payload };

    default:
      return state;
  }
}

// ============================================
// Custom Hook
// ============================================

export interface UseWidgetGenerationOptions {
  onWidgetGenerated?: (widget: DraftWidget) => void;
}

export function useWidgetGeneration(options: UseWidgetGenerationOptions = {}) {
  const { onWidgetGenerated } = options;
  const [state, dispatch] = useReducer(generatorReducer, initialState);

  // Subscribe to progress updates
  useEffect(() => {
    if (!state.sessionId) return;

    const generator = getWidgetGeneratorV2();
    const unsubscribe = generator.onProgress(state.sessionId, (update: ProgressUpdate) => {
      dispatch({ type: 'UPDATE_PROGRESS', payload: update });
    });

    return unsubscribe;
  }, [state.sessionId]);

  // Generate widget
  const generate = useCallback(async () => {
    if (!state.prompt.trim() || state.isGenerating) return;

    dispatch({ type: 'START_GENERATION' });
    const generator = getWidgetGeneratorV2();

    const request: GenerationRequest = {
      description: state.prompt,
      mode: 'new',
      complexity: state.complexity,
      stylePreset: state.stylePreset,
      features: state.features,
      ...(state.imageReference && {
        imageReference: {
          base64Data: state.imageReference.base64Data,
          mediaType: state.imageReference.mediaType,
          purpose: state.imageReference.purpose,
          extractColors: state.imageReference.purpose === 'style',
          extractLayout: state.imageReference.purpose === 'style',
        },
      }),
    };

    try {
      const result = await generator.generate(request);

      if (result.sessionId) {
        dispatch({ type: 'SET_SESSION_ID', payload: result.sessionId });
      }

      if (result.success && result.widget) {
        dispatch({ type: 'GENERATION_SUCCESS', payload: { result, widget: result.widget } });
        onWidgetGenerated?.(result.widget);
      } else {
        dispatch({ type: 'GENERATION_ERROR', payload: result });
      }
    } catch (error) {
      dispatch({
        type: 'GENERATION_ERROR',
        payload: {
          success: false,
          errors: [error instanceof Error ? error.message : 'Generation failed'],
        },
      });
    }
  }, [state.prompt, state.complexity, state.stylePreset, state.features, state.imageReference, state.isGenerating, onWidgetGenerated]);

  // Refine widget
  const refine = useCallback(
    async (feedback: string) => {
      if (!state.sessionId || state.isRefining) return;

      dispatch({ type: 'START_REFINING' });
      dispatch({ type: 'ADD_USER_MESSAGE', payload: feedback });

      const generator = getWidgetGeneratorV2();

      try {
        const refineResult = await generator.iterate(state.sessionId, feedback);

        dispatch({
          type: 'ADD_ASSISTANT_MESSAGE',
          payload: {
            content: refineResult.explanation || 'Widget refined successfully',
            widgetId: refineResult.widget?.id,
          },
        });

        if (refineResult.success && refineResult.widget) {
          dispatch({ type: 'UPDATE_RESULT', payload: { result: refineResult, widget: refineResult.widget } });
          onWidgetGenerated?.(refineResult.widget);
        }
      } catch (error) {
        dispatch({
          type: 'ADD_ASSISTANT_MESSAGE',
          payload: {
            content: `Refinement failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
          },
        });
      } finally {
        dispatch({ type: 'STOP_REFINING' });
      }
    },
    [state.sessionId, state.isRefining, onWidgetGenerated]
  );

  // Cancel generation
  const cancel = useCallback(() => {
    if (state.sessionId) {
      getWidgetGeneratorV2().cancelSession(state.sessionId);
    }
    dispatch({ type: 'STOP_GENERATION' });
  }, [state.sessionId]);

  return { state, dispatch, generate, refine, cancel };
}
