/**
 * ModelBrowser3D - Placed Models Store
 *
 * Manages 3D models that have been placed in the scene.
 * Note: Does NOT persist automatically - starts fresh on page refresh.
 * Canvas save/load handles persistence when user explicitly saves.
 */

import { create } from 'zustand';
import type { PlacedModel } from '../types';

// ============================================================================
// Performance Limits
// ============================================================================

/** Maximum recommended models for stable VR performance */
export const MAX_MODELS_WARNING = 10;

/** Hard limit - beyond this, performance is severely impacted */
export const MAX_MODELS_LIMIT = 20;

/** Get current model count status */
export type ModelCountStatus = 'ok' | 'warning' | 'critical';

export function getModelCountStatus(count: number): ModelCountStatus {
  if (count >= MAX_MODELS_LIMIT) return 'critical';
  if (count >= MAX_MODELS_WARNING) return 'warning';
  return 'ok';
}

interface PlacedModelsState {
  // State
  models: Map<string, PlacedModel>;
  modelsArray: PlacedModel[]; // Cached array for React selectors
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
}

function generateId(): string {
  return `model-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

// Helper to update both Map and cached array
function updateModelsState(models: Map<string, PlacedModel>) {
  return {
    models,
    modelsArray: Array.from(models.values()),
  };
}

export const usePlacedModelsStore = create<PlacedModelsState>()((set, get) => ({
  models: new Map(),
  modelsArray: [],
  selectedModelId: null,
  isPlacing: false,
  placingModelUrl: null,
  placingModelName: null,

  addModel: (model) => {
    set((state) => {
      // Enforce model count limit
      if (state.models.size >= MAX_MODELS_LIMIT) {
        console.warn(
          `[ModelBrowser3D] Cannot add model: limit of ${MAX_MODELS_LIMIT} models reached. ` +
          `Remove some models to improve performance.`
        );
        return state;
      }

      // Warn if approaching limit
      if (state.models.size >= MAX_MODELS_WARNING) {
        console.warn(
          `[ModelBrowser3D] Performance warning: ${state.models.size + 1} models in scene. ` +
          `Consider removing unused models for better VR performance.`
        );
      }

      const newModels = new Map(state.models);
      newModels.set(model.id, model);
      return updateModelsState(newModels);
    });
  },

  removeModel: (id) => {
    set((state) => {
      const newModels = new Map(state.models);
      newModels.delete(id);
      return {
        ...updateModelsState(newModels),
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
      return updateModelsState(newModels);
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
      modelsArray: [],
      selectedModelId: null,
      isPlacing: false,
      placingModelUrl: null,
      placingModelName: null,
    });
  },
}));

// Selector hooks - use cached array to avoid infinite loops
export const usePlacedModels = () => usePlacedModelsStore((s) => s.modelsArray);
export const useIsPlacing = () => usePlacedModelsStore((s) => s.isPlacing);
export const useSelectedModelId = () => usePlacedModelsStore((s) => s.selectedModelId);
export const useModelCount = () => usePlacedModelsStore((s) => s.models.size);

/** Get model count status for UI warnings */
export function useModelCountStatus(): { count: number; status: ModelCountStatus; canAdd: boolean } {
  const count = usePlacedModelsStore((s) => s.models.size);
  return {
    count,
    status: getModelCountStatus(count),
    canAdd: count < MAX_MODELS_LIMIT,
  };
}

// Get selected model - use modelsArray to find it (stable reference)
export function useSelectedModel(): PlacedModel | null {
  const selectedId = usePlacedModelsStore((s) => s.selectedModelId);
  const modelsArray = usePlacedModelsStore((s) => s.modelsArray);
  if (!selectedId) return null;
  return modelsArray.find((m) => m.id === selectedId) || null;
}
