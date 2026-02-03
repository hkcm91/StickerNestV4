/**
 * StickerNest - Widget Explanation Store
 * Persists AI-generated widget explanations for quick access
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { WidgetExplanation } from '../ai/AIWidgetExplainer';

interface ExplanationEntry extends WidgetExplanation {
  widgetId: string;
  version: string;
}

interface WidgetExplanationState {
  /** Cached explanations keyed by widgetId@version */
  explanations: Record<string, ExplanationEntry>;

  /** Widget IDs currently being explained */
  loadingIds: Set<string>;

  /** Store an explanation */
  setExplanation: (widgetId: string, version: string, explanation: WidgetExplanation) => void;

  /** Get an explanation */
  getExplanation: (widgetId: string, version: string) => ExplanationEntry | null;

  /** Check if explanation exists */
  hasExplanation: (widgetId: string, version: string) => boolean;

  /** Remove an explanation */
  removeExplanation: (widgetId: string, version: string) => void;

  /** Clear all explanations */
  clearAll: () => void;

  /** Mark widget as loading */
  setLoading: (widgetId: string, isLoading: boolean) => void;

  /** Check if widget is loading */
  isLoading: (widgetId: string) => boolean;
}

const getCacheKey = (widgetId: string, version: string) => `${widgetId}@${version}`;

export const useWidgetExplanationStore = create<WidgetExplanationState>()(
  persist(
    (set, get) => ({
      explanations: {},
      loadingIds: new Set(),

      setExplanation: (widgetId, version, explanation) => {
        const key = getCacheKey(widgetId, version);
        set((state) => ({
          explanations: {
            ...state.explanations,
            [key]: {
              ...explanation,
              widgetId,
              version,
            },
          },
        }));
      },

      getExplanation: (widgetId, version) => {
        const key = getCacheKey(widgetId, version);
        return get().explanations[key] || null;
      },

      hasExplanation: (widgetId, version) => {
        const key = getCacheKey(widgetId, version);
        return key in get().explanations;
      },

      removeExplanation: (widgetId, version) => {
        const key = getCacheKey(widgetId, version);
        set((state) => {
          const { [key]: _, ...rest } = state.explanations;
          return { explanations: rest };
        });
      },

      clearAll: () => set({ explanations: {} }),

      setLoading: (widgetId, isLoading) => {
        set((state) => {
          const newSet = new Set(state.loadingIds);
          if (isLoading) {
            newSet.add(widgetId);
          } else {
            newSet.delete(widgetId);
          }
          return { loadingIds: newSet };
        });
      },

      isLoading: (widgetId) => {
        return get().loadingIds.has(widgetId);
      },
    }),
    {
      name: 'stickernest:widget-explanations',
      partialize: (state) => ({
        explanations: state.explanations,
      }),
    }
  )
);
