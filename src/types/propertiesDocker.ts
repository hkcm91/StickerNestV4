/**
 * StickerNest v2 - Properties Docker Types
 * Types for the widget docker system in the Properties Panel
 * Allows docking tool widgets that can edit the selected entity type
 */

import type { EntityType } from './entities';

/**
 * A widget slot docked in the Properties Panel
 */
export interface DockerWidgetSlot {
  /** Widget definition ID (not instance ID) */
  widgetDefId: string;
  /** Position order in the docker */
  order: number;
  /** Whether the widget is collapsed */
  collapsed: boolean;
  /** Custom height override (undefined = auto) */
  height?: number;
  /** When this slot was added */
  dockedAt: number;
}

/**
 * Configuration for the Properties Docker section
 */
export interface PropertiesDockerConfig {
  /** Whether the docker section is expanded */
  isExpanded: boolean;
  /** Maximum number of suggestions to show (default: 6) */
  maxSuggestions: number;
  /** Whether to show suggestions at all */
  showSuggestions: boolean;
}

/**
 * State shape for the Properties Docker store
 */
export interface PropertiesDockerState {
  /** Per-entity-type docked widgets */
  dockersByEntityType: Map<EntityType, DockerWidgetSlot[]>;
  /** Universal/global tools (shown for all entity types) */
  globalDockedWidgets: DockerWidgetSlot[];
  /** Widget definition IDs that have been dismissed from suggestions */
  dismissedSuggestions: Set<string>;
  /** Configuration for the docker section */
  config: PropertiesDockerConfig;
}

/**
 * Actions for the Properties Docker store
 */
export interface PropertiesDockerActions {
  /** Dock a widget for a specific entity type */
  dockWidget: (entityType: EntityType | 'global', widgetDefId: string) => void;
  /** Undock a widget */
  undockWidget: (entityType: EntityType | 'global', widgetDefId: string) => void;
  /** Reorder docked widgets */
  reorderDockedWidgets: (entityType: EntityType | 'global', widgetDefIds: string[]) => void;
  /** Toggle collapsed state of a docked widget */
  toggleCollapsed: (entityType: EntityType | 'global', widgetDefId: string) => void;
  /** Set custom height for a docked widget */
  setWidgetHeight: (entityType: EntityType | 'global', widgetDefId: string, height: number | undefined) => void;
  /** Dismiss a suggestion (won't be shown again until cleared) */
  dismissSuggestion: (widgetDefId: string) => void;
  /** Clear all dismissed suggestions */
  clearDismissedSuggestions: () => void;
  /** Toggle the docker section expansion */
  toggleDockerExpanded: () => void;
  /** Update configuration */
  updateConfig: (updates: Partial<PropertiesDockerConfig>) => void;
  /** Get docked widgets for an entity type (includes global) */
  getDockedWidgets: (entityType: EntityType) => DockerWidgetSlot[];
  /** Check if a widget is docked for an entity type */
  isWidgetDocked: (entityType: EntityType | 'global', widgetDefId: string) => boolean;
}

/**
 * Default configuration for the Properties Docker
 */
export const DEFAULT_DOCKER_CONFIG: PropertiesDockerConfig = {
  isExpanded: true,
  maxSuggestions: 6,
  showSuggestions: true,
};
