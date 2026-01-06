/**
 * ModelBrowser3D - Placed Models Store
 *
 * Manages 3D models that have been placed in the scene.
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { PlacedModel } from '../types';

interface PlacedModelsState {
  // State
  models: Map<string, PlacedModel>;
  selectedModelId: string | null;
  isPlacing: boolean;
  placingModelUrl: string | null;
  placingModelName: string | null;

  // Actions
  addModel: (model: PlacedModel) => void;
  removeModel: (id: string) => void;
  updateModel: (id: string, updates: Partial<PlacedModel>) => void;
  selectModel: (id: string | null) => void;
  toggleLock: (id: string) => void;
  toggleVisibility: (id: string) => void;
  startPlacing: (url: string, name: string) => void;
  confirmPlacing: (position: { x: number; y: number; z: number }) => void;
  cancelPlacing: () => void;
  clearAll: () => void;

  // Selectors
  getModels: () => PlacedModel[];
  getSelectedModel: () => PlacedModel | null;
}

function generateId(): string {
  return `model-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

export const usePlacedModelsStore = create<PlacedModelsState>()(
  persist(
    (set, get) => ({
      models: new Map(),
      selectedModelId: null,
      isPlacing: false,
      placingModelUrl: null,
      placingModelName: null,

      addModel: (model) => {
        set((state) => {
          const newModels = new Map(state.models);
          newModels.set(model.id, model);
          return { models: newModels };
        });
      },

      removeModel: (id) => {
        set((state) => {
          const newModels = new Map(state.models);
          newModels.delete(id);
          return {
            models: newModels,
            selectedModelId: state.selectedModelId === id ? null : state.selectedModelId,
          };
        });
      },

      updateModel: (id, updates) => {
        set((state) => {
          const model = state.models.get(id);
          if (!model) return state;

          const newModels = new Map(state.models);
          newModels.set(id, { ...model, ...updates });
          return { models: newModels };
        });
      },

      selectModel: (id) => {
        set({ selectedModelId: id });
      },

      toggleLock: (id) => {
        const model = get().models.get(id);
        if (model) {
          get().updateModel(id, { locked: !model.locked });
        }
      },

      toggleVisibility: (id) => {
        const model = get().models.get(id);
        if (model) {
          get().updateModel(id, { visible: !model.visible });
        }
      },

      startPlacing: (url, name) => {
        set({
          isPlacing: true,
          placingModelUrl: url,
          placingModelName: name,
          selectedModelId: null,
        });
      },

      confirmPlacing: (position) => {
        const { placingModelUrl, placingModelName } = get();
        if (!placingModelUrl || !placingModelName) return;

        const newModel: PlacedModel = {
          id: generateId(),
          modelId: placingModelUrl,
          name: placingModelName,
          url: placingModelUrl,
          position,
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
          locked: false,
          visible: true,
        };

        get().addModel(newModel);
        set({
          isPlacing: false,
          placingModelUrl: null,
          placingModelName: null,
          selectedModelId: newModel.id,
        });
      },

      cancelPlacing: () => {
        set({
          isPlacing: false,
          placingModelUrl: null,
          placingModelName: null,
        });
      },

      clearAll: () => {
        set({
          models: new Map(),
          selectedModelId: null,
          isPlacing: false,
          placingModelUrl: null,
          placingModelName: null,
        });
      },

      getModels: () => Array.from(get().models.values()),

      getSelectedModel: () => {
        const { models, selectedModelId } = get();
        return selectedModelId ? models.get(selectedModelId) || null : null;
      },
    }),
    {
      name: 'stickernest-placed-models',
      partialize: (state) => ({
        models: Array.from(state.models.entries()),
      }),
      merge: (persisted: any, current) => ({
        ...current,
        models: new Map(persisted?.models || []),
      }),
    }
  )
);

// Selector hooks
export const usePlacedModels = () => usePlacedModelsStore((s) => s.getModels());
export const useSelectedModel = () => usePlacedModelsStore((s) => s.getSelectedModel());
export const useIsPlacing = () => usePlacedModelsStore((s) => s.isPlacing);
