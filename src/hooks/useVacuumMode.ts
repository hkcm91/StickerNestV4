/**
 * useVacuumMode - React hook for vacuum mode interactions
 *
 * Provides state and handlers for the vacuum mode feature,
 * allowing canvas components to respond to vacuum tool activation
 * and handle entity collection.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { VacuumService, type VacuumState, type CollectedEntity } from '../services/VacuumService';

export interface UseVacuumModeOptions {
  /**
   * Called when an entity is collected
   */
  onCollect?: (entity: CollectedEntity) => void;

  /**
   * Called when an entity is released
   */
  onRelease?: (entity: CollectedEntity) => void;

  /**
   * Called when vacuum mode changes
   */
  onModeChange?: (active: boolean) => void;
}

export interface UseVacuumModeReturn {
  /**
   * Whether vacuum mode is currently active
   */
  isActive: boolean;

  /**
   * Number of entities collected in current session
   */
  collectedCount: number;

  /**
   * The source bucket widget ID (if any)
   */
  sourceWidgetId: string | null;

  /**
   * Activate vacuum mode
   */
  activate: (sourceWidgetId?: string | null) => void;

  /**
   * Deactivate vacuum mode
   */
  deactivate: () => void;

  /**
   * Toggle vacuum mode
   */
  toggle: (sourceWidgetId?: string | null) => void;

  /**
   * Try to collect entity at the given canvas coordinates
   */
  collectAtPosition: (x: number, y: number) => CollectedEntity | null;

  /**
   * Collect a specific widget by ID
   */
  collectWidgetById: (widgetId: string) => CollectedEntity | null;

  /**
   * Release an entity back to the canvas
   */
  releaseEntity: (entity: CollectedEntity) => void;

  /**
   * Ref callback to set the canvas element for cursor management
   */
  canvasRef: (element: HTMLElement | null) => void;

  /**
   * Handler for canvas click events
   */
  handleCanvasClick: (e: React.MouseEvent, canvasX: number, canvasY: number) => boolean;
}

/**
 * Hook for using vacuum mode in canvas components
 */
export function useVacuumMode(options: UseVacuumModeOptions = {}): UseVacuumModeReturn {
  const { onCollect, onRelease, onModeChange } = options;

  const [state, setState] = useState<VacuumState>(() => VacuumService.getState());
  const canvasElementRef = useRef<HTMLElement | null>(null);

  // Subscribe to vacuum service state changes
  useEffect(() => {
    const unsubscribe = VacuumService.subscribe((newState) => {
      setState(newState);
    });

    return unsubscribe;
  }, []);

  // Notify on mode change
  useEffect(() => {
    onModeChange?.(state.active);
  }, [state.active, onModeChange]);

  // Activate vacuum mode
  const activate = useCallback((sourceWidgetId: string | null = null) => {
    VacuumService.activate(sourceWidgetId);
  }, []);

  // Deactivate vacuum mode
  const deactivate = useCallback(() => {
    VacuumService.deactivate();
  }, []);

  // Toggle vacuum mode
  const toggle = useCallback((sourceWidgetId: string | null = null) => {
    VacuumService.toggle(sourceWidgetId);
  }, []);

  // Collect at position
  const collectAtPosition = useCallback(
    (x: number, y: number): CollectedEntity | null => {
      const collected = VacuumService.collectAtPosition(x, y);
      if (collected) {
        onCollect?.(collected);
      }
      return collected;
    },
    [onCollect]
  );

  // Collect widget by ID
  const collectWidgetById = useCallback(
    (widgetId: string): CollectedEntity | null => {
      const collected = VacuumService.collectWidgetById(widgetId);
      if (collected) {
        onCollect?.(collected);
      }
      return collected;
    },
    [onCollect]
  );

  // Release entity
  const releaseEntity = useCallback(
    (entity: CollectedEntity) => {
      VacuumService.releaseEntity(entity);
      onRelease?.(entity);
    },
    [onRelease]
  );

  // Canvas ref callback
  const canvasRef = useCallback((element: HTMLElement | null) => {
    canvasElementRef.current = element;
    VacuumService.setCanvasElement(element);
  }, []);

  // Handle canvas click
  const handleCanvasClick = useCallback(
    (e: React.MouseEvent, canvasX: number, canvasY: number): boolean => {
      if (!state.active) return false;

      // Prevent default click behavior
      e.preventDefault();
      e.stopPropagation();

      // Try to collect at position
      const collected = collectAtPosition(canvasX, canvasY);

      return collected !== null;
    },
    [state.active, collectAtPosition]
  );

  return {
    isActive: state.active,
    collectedCount: state.collectedCount,
    sourceWidgetId: state.sourceWidgetId,
    activate,
    deactivate,
    toggle,
    collectAtPosition,
    collectWidgetById,
    releaseEntity,
    canvasRef,
    handleCanvasClick,
  };
}

export default useVacuumMode;
