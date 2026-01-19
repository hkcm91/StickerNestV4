/**
 * StickerNest v2 - Properties Docker Store (Zustand)
 * State management for widget docker in the Properties Panel
 *
 * Manages which tool widgets are docked in the Properties Panel
 * for editing selected entities. Supports per-entity-type and global widgets.
 */

import { create } from 'zustand';
import { persist, devtools } from 'zustand/middleware';
import { mapStorage } from './utils/serialization';
import { useShallow } from 'zustand/react/shallow';
import type { EntityType } from '../types/entities';
import type {
  DockerWidgetSlot,
  PropertiesDockerState,
  PropertiesDockerActions,
  PropertiesDockerConfig,
  DEFAULT_DOCKER_CONFIG,
} from '../types/propertiesDocker';

// Re-import default config since we can't use it from types as a value
const defaultConfig: PropertiesDockerConfig = {
  isExpanded: true,
  maxSuggestions: 6,
  showSuggestions: true,
};

// ==================
// Initial State
// ==================

const initialState: PropertiesDockerState = {
  dockersByEntityType: new Map(),
  globalDockedWidgets: [],
  dismissedSuggestions: new Set(),
  config: defaultConfig,
};

// ==================
// Store Creation
// ==================

export const usePropertiesDockerStore = create<PropertiesDockerState & PropertiesDockerActions>()(
  devtools(
    persist(
      (set, get) => ({
        ...initialState,

        // ==================
        // Dock/Undock Actions
        // ==================

        dockWidget: (entityType: EntityType | 'global', widgetDefId: string): void => {
          const now = Date.now();

          if (entityType === 'global') {
            set((state) => {
              // Check if already docked
              if (state.globalDockedWidgets.some(w => w.widgetDefId === widgetDefId)) {
                return state;
              }

              const newSlot: DockerWidgetSlot = {
                widgetDefId,
                order: state.globalDockedWidgets.length,
                collapsed: false,
                dockedAt: now,
              };

              return {
                globalDockedWidgets: [...state.globalDockedWidgets, newSlot],
              };
            });
          } else {
            set((state) => {
              const dockersByEntityType = new Map(state.dockersByEntityType);
              const existingSlots = dockersByEntityType.get(entityType) || [];

              // Check if already docked
              if (existingSlots.some(w => w.widgetDefId === widgetDefId)) {
                return state;
              }

              const newSlot: DockerWidgetSlot = {
                widgetDefId,
                order: existingSlots.length,
                collapsed: false,
                dockedAt: now,
              };

              dockersByEntityType.set(entityType, [...existingSlots, newSlot]);

              return { dockersByEntityType };
            });
          }
        },

        undockWidget: (entityType: EntityType | 'global', widgetDefId: string): void => {
          if (entityType === 'global') {
            set((state) => ({
              globalDockedWidgets: state.globalDockedWidgets
                .filter(w => w.widgetDefId !== widgetDefId)
                .map((w, idx) => ({ ...w, order: idx })),
            }));
          } else {
            set((state) => {
              const dockersByEntityType = new Map(state.dockersByEntityType);
              const existingSlots = dockersByEntityType.get(entityType) || [];
              const updatedSlots = existingSlots
                .filter(w => w.widgetDefId !== widgetDefId)
                .map((w, idx) => ({ ...w, order: idx }));

              if (updatedSlots.length > 0) {
                dockersByEntityType.set(entityType, updatedSlots);
              } else {
                dockersByEntityType.delete(entityType);
              }

              return { dockersByEntityType };
            });
          }
        },

        reorderDockedWidgets: (entityType: EntityType | 'global', widgetDefIds: string[]): void => {
          if (entityType === 'global') {
            set((state) => {
              const slotMap = new Map(
                state.globalDockedWidgets.map(s => [s.widgetDefId, s])
              );

              const reordered = widgetDefIds
                .map((id, idx) => {
                  const slot = slotMap.get(id);
                  return slot ? { ...slot, order: idx } : null;
                })
                .filter((s): s is DockerWidgetSlot => s !== null);

              return { globalDockedWidgets: reordered };
            });
          } else {
            set((state) => {
              const dockersByEntityType = new Map(state.dockersByEntityType);
              const existingSlots = dockersByEntityType.get(entityType) || [];
              const slotMap = new Map(existingSlots.map(s => [s.widgetDefId, s]));

              const reordered = widgetDefIds
                .map((id, idx) => {
                  const slot = slotMap.get(id);
                  return slot ? { ...slot, order: idx } : null;
                })
                .filter((s): s is DockerWidgetSlot => s !== null);

              dockersByEntityType.set(entityType, reordered);
              return { dockersByEntityType };
            });
          }
        },

        // ==================
        // Widget State Actions
        // ==================

        toggleCollapsed: (entityType: EntityType | 'global', widgetDefId: string): void => {
          if (entityType === 'global') {
            set((state) => ({
              globalDockedWidgets: state.globalDockedWidgets.map(w =>
                w.widgetDefId === widgetDefId
                  ? { ...w, collapsed: !w.collapsed }
                  : w
              ),
            }));
          } else {
            set((state) => {
              const dockersByEntityType = new Map(state.dockersByEntityType);
              const existingSlots = dockersByEntityType.get(entityType) || [];

              dockersByEntityType.set(
                entityType,
                existingSlots.map(w =>
                  w.widgetDefId === widgetDefId
                    ? { ...w, collapsed: !w.collapsed }
                    : w
                )
              );

              return { dockersByEntityType };
            });
          }
        },

        setWidgetHeight: (
          entityType: EntityType | 'global',
          widgetDefId: string,
          height: number | undefined
        ): void => {
          if (entityType === 'global') {
            set((state) => ({
              globalDockedWidgets: state.globalDockedWidgets.map(w =>
                w.widgetDefId === widgetDefId
                  ? { ...w, height }
                  : w
              ),
            }));
          } else {
            set((state) => {
              const dockersByEntityType = new Map(state.dockersByEntityType);
              const existingSlots = dockersByEntityType.get(entityType) || [];

              dockersByEntityType.set(
                entityType,
                existingSlots.map(w =>
                  w.widgetDefId === widgetDefId
                    ? { ...w, height }
                    : w
                )
              );

              return { dockersByEntityType };
            });
          }
        },

        // ==================
        // Suggestion Management
        // ==================

        dismissSuggestion: (widgetDefId: string): void => {
          set((state) => {
            const dismissedSuggestions = new Set(state.dismissedSuggestions);
            dismissedSuggestions.add(widgetDefId);
            return { dismissedSuggestions };
          });
        },

        clearDismissedSuggestions: (): void => {
          set({ dismissedSuggestions: new Set() });
        },

        // ==================
        // Configuration
        // ==================

        toggleDockerExpanded: (): void => {
          set((state) => ({
            config: { ...state.config, isExpanded: !state.config.isExpanded },
          }));
        },

        updateConfig: (updates: Partial<PropertiesDockerConfig>): void => {
          set((state) => ({
            config: { ...state.config, ...updates },
          }));
        },

        // ==================
        // Queries
        // ==================

        getDockedWidgets: (entityType: EntityType): DockerWidgetSlot[] => {
          const state = get();
          const entitySlots = state.dockersByEntityType.get(entityType) || [];
          // Combine entity-specific widgets with global widgets
          const combined = [...entitySlots, ...state.globalDockedWidgets];
          // Sort by order
          return combined.sort((a, b) => a.order - b.order);
        },

        isWidgetDocked: (entityType: EntityType | 'global', widgetDefId: string): boolean => {
          const state = get();
          if (entityType === 'global') {
            return state.globalDockedWidgets.some(w => w.widgetDefId === widgetDefId);
          }
          const entitySlots = state.dockersByEntityType.get(entityType) || [];
          return (
            entitySlots.some(w => w.widgetDefId === widgetDefId) ||
            state.globalDockedWidgets.some(w => w.widgetDefId === widgetDefId)
          );
        },
      }),
      {
        name: 'stickernest-properties-docker',
        storage: mapStorage,
        partialize: (state) => ({
          dockersByEntityType: state.dockersByEntityType,
          globalDockedWidgets: state.globalDockedWidgets,
          dismissedSuggestions: state.dismissedSuggestions,
          config: state.config,
        }),
      }
    ),
    { name: 'PropertiesDockerStore', enabled: import.meta.env.DEV }
  )
);

// ==================
// Selector Hooks
// ==================

/** Get docked widgets for an entity type (includes global) */
export const useDockedWidgets = (entityType: EntityType) =>
  usePropertiesDockerStore(
    useShallow((state) => {
      const entitySlots = state.dockersByEntityType.get(entityType) || [];
      const combined = [...entitySlots, ...state.globalDockedWidgets];
      return combined.sort((a, b) => a.order - b.order);
    })
  );

/** Get global docked widgets only */
export const useGlobalDockedWidgets = () =>
  usePropertiesDockerStore(
    useShallow((state) => state.globalDockedWidgets)
  );

/** Get docker configuration */
export const useDockerConfig = () =>
  usePropertiesDockerStore((state) => state.config);

/** Check if docker is expanded */
export const useDockerExpanded = () =>
  usePropertiesDockerStore((state) => state.config.isExpanded);

/** Get dismissed suggestions set */
export const useDismissedSuggestions = () =>
  usePropertiesDockerStore((state) => state.dismissedSuggestions);

/** Check if a specific widget is docked */
export const useIsWidgetDocked = (entityType: EntityType | 'global', widgetDefId: string) =>
  usePropertiesDockerStore((state) => {
    if (entityType === 'global') {
      return state.globalDockedWidgets.some(w => w.widgetDefId === widgetDefId);
    }
    const entitySlots = state.dockersByEntityType.get(entityType) || [];
    return (
      entitySlots.some(w => w.widgetDefId === widgetDefId) ||
      state.globalDockedWidgets.some(w => w.widgetDefId === widgetDefId)
    );
  });

export default usePropertiesDockerStore;
