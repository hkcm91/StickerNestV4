/**
 * Room Composer React Hooks
 * =========================
 * Hooks for managing VR room themes, lighting, and decorations
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  getRoomComposer,
  LightingPresets,
  DefaultThemes,
  type RoomInstance,
  type RoomTemplate,
  type RoomTheme,
  type LightingPreset,
  type Decoration,
  type DecorationSlot,
  type LoadProgress,
  type RoomEvent,
} from './RoomComposer';

/**
 * Main hook for room composer functionality
 */
export function useRoomComposer() {
  const [currentRoom, setCurrentRoom] = useState<RoomInstance | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadProgress, setLoadProgress] = useState<LoadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  const composer = useMemo(() => getRoomComposer(), []);

  // Subscribe to room events
  useEffect(() => {
    const handleEvent = (event: RoomEvent) => {
      switch (event.type) {
        case 'roomLoaded':
          if (event.room?.id !== currentRoom?.id || event.room?.templateId !== currentRoom?.templateId) {
            setCurrentRoom(event.room || null);
          }
          setIsLoading(false);
          setLoadProgress(null);
          break;
        case 'roomUnloaded':
          setCurrentRoom(null);
          break;
        case 'themeChanged':
        case 'lightingChanged':
        case 'decorationAdded':
        case 'decorationRemoved':
          // Refresh current room state
          setCurrentRoom(composer.getCurrentRoom());
          break;
        case 'loadProgress':
          setLoadProgress(event.progress || null);
          break;
        case 'error':
          setError(event.error || 'Unknown error');
          setIsLoading(false);
          break;
      }
    };

    composer.on('roomLoaded', handleEvent);
    composer.on('roomUnloaded', handleEvent);
    composer.on('themeChanged', handleEvent);
    composer.on('lightingChanged', handleEvent);
    composer.on('decorationAdded', handleEvent);
    composer.on('decorationRemoved', handleEvent);
    composer.on('loadProgress', handleEvent);
    composer.on('error', handleEvent);

    // Get initial state
    setCurrentRoom(composer.getCurrentRoom());

    return () => {
      composer.off('roomLoaded', handleEvent);
      composer.off('roomUnloaded', handleEvent);
      composer.off('themeChanged', handleEvent);
      composer.off('lightingChanged', handleEvent);
      composer.off('decorationAdded', handleEvent);
      composer.off('decorationRemoved', handleEvent);
      composer.off('loadProgress', handleEvent);
      composer.off('error', handleEvent);
    };
  }, [composer]);

  const loadRoom = useCallback(async (template: RoomTemplate) => {
    setIsLoading(true);
    setError(null);
    try {
      const room = await composer.loadRoom(template);
      return room;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load room');
      throw err;
    }
  }, [composer]);

  const unloadRoom = useCallback(() => {
    composer.unloadRoom();
  }, [composer]);

  const setTheme = useCallback((theme: RoomTheme) => {
    composer.setTheme(theme);
  }, [composer]);

  const setLighting = useCallback((preset: LightingPreset) => {
    composer.setLighting(preset);
  }, [composer]);

  const addDecoration = useCallback((decoration: Decoration, slotId?: string) => {
    return composer.addDecoration(decoration, slotId);
  }, [composer]);

  const removeDecoration = useCallback((decorationId: string) => {
    composer.removeDecoration(decorationId);
  }, [composer]);

  return {
    // State
    currentRoom,
    isLoading,
    loadProgress,
    error,

    // Actions
    loadRoom,
    unloadRoom,
    setTheme,
    setLighting,
    addDecoration,
    removeDecoration,

    // Presets
    lightingPresets: LightingPresets,
    defaultThemes: DefaultThemes,
  };
}

/**
 * Hook for room lighting control
 */
export function useRoomLighting() {
  const { currentRoom, setLighting, lightingPresets } = useRoomComposer();

  const currentLighting = currentRoom?.currentLighting || null;

  const presetNames = Object.keys(lightingPresets) as (keyof typeof LightingPresets)[];

  const applyPreset = useCallback((presetName: keyof typeof LightingPresets) => {
    setLighting(lightingPresets[presetName]);
  }, [setLighting, lightingPresets]);

  const setCustomLighting = useCallback((preset: LightingPreset) => {
    setLighting(preset);
  }, [setLighting]);

  return {
    currentLighting,
    presetNames,
    applyPreset,
    setCustomLighting,
    presets: lightingPresets,
  };
}

/**
 * Hook for room theme control
 */
export function useRoomTheme() {
  const { currentRoom, setTheme, defaultThemes } = useRoomComposer();

  const currentTheme = currentRoom?.currentTheme || null;

  const themeNames = Object.keys(defaultThemes) as (keyof typeof DefaultThemes)[];

  const applyTheme = useCallback((themeName: keyof typeof DefaultThemes) => {
    setTheme(defaultThemes[themeName]);
  }, [setTheme, defaultThemes]);

  const setCustomTheme = useCallback((theme: RoomTheme) => {
    setTheme(theme);
  }, [setTheme]);

  return {
    currentTheme,
    themeNames,
    applyTheme,
    setCustomTheme,
    themes: defaultThemes,
  };
}

/**
 * Hook for room decorations
 */
export function useRoomDecorations() {
  const { currentRoom, addDecoration, removeDecoration } = useRoomComposer();

  const decorations = currentRoom?.decorations || [];
  const slots = currentRoom?.template.decorationSlots || [];
  const budget = currentRoom?.template.performanceBudget || { maxDecorations: 50 };

  const usedBudget = decorations.length;
  const remainingBudget = budget.maxDecorations - usedBudget;

  const availableSlots = slots.filter(
    slot => !decorations.some(d => d.slotId === slot.id)
  );

  const placeDecoration = useCallback((
    decoration: Omit<Decoration, 'id'>,
    slotId?: string
  ) => {
    const fullDecoration: Decoration = {
      ...decoration,
      id: `decoration_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    };
    return addDecoration(fullDecoration, slotId);
  }, [addDecoration]);

  const clearAllDecorations = useCallback(() => {
    decorations.forEach(d => removeDecoration(d.id));
  }, [decorations, removeDecoration]);

  return {
    decorations,
    slots,
    availableSlots,
    usedBudget,
    remainingBudget,
    maxBudget: budget.maxDecorations,
    placeDecoration,
    removeDecoration,
    clearAllDecorations,
  };
}

/**
 * Hook for room loading progress
 */
export function useRoomLoadProgress() {
  const { isLoading, loadProgress } = useRoomComposer();

  const progressPercent = loadProgress?.progress ?? 0;
  const currentPhase = loadProgress?.phase ?? 'idle';
  const currentAsset = loadProgress?.currentAsset ?? '';

  return {
    isLoading,
    progressPercent,
    currentPhase,
    currentAsset,
    loadProgress,
  };
}
