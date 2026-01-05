/**
 * Canvas Manager React Hook
 *
 * Provides React-friendly interface for canvas operations with state management.
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import { CanvasManager, getCanvasManager } from './CanvasManager';
import type { CanvasListItem } from './types';

export function useCanvasManager(userId: string) {
  const manager = useMemo(() => getCanvasManager(userId), [userId]);
  const [canvases, setCanvases] = useState<CanvasListItem[]>([]);
  const [currentCanvasId, setCurrentCanvasId] = useState<string | null>(manager.getCurrentCanvasId());
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshCanvases = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const list = await manager.listCanvases();
      setCanvases(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load canvases');
    } finally {
      setIsLoading(false);
    }
  }, [manager]);

  useEffect(() => {
    refreshCanvases();
  }, [refreshCanvases]);

  const createCanvas = useCallback(async (options: Parameters<CanvasManager['createCanvas']>[0]) => {
    setError(null);
    const result = await manager.createCanvas(options);
    if (result.success) {
      await refreshCanvases();
    } else {
      setError(result.error || 'Failed to create canvas');
    }
    return result;
  }, [manager, refreshCanvases]);

  const loadCanvas = useCallback(async (canvasId: string, password?: string) => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await manager.loadCanvas(canvasId, password);
      if (result.success) {
        setCurrentCanvasId(canvasId);
      } else {
        setError(result.error || 'Failed to load canvas');
      }
      return result;
    } finally {
      setIsLoading(false);
    }
  }, [manager]);

  const saveCanvas = useCallback(async () => {
    setError(null);
    const result = await manager.saveCurrentCanvas();
    if (!result.success) {
      setError(result.error || 'Failed to save canvas');
    }
    return result;
  }, [manager]);

  const deleteCanvas = useCallback(async (canvasId: string) => {
    setError(null);
    const result = await manager.deleteCanvas(canvasId);
    if (result.success) {
      await refreshCanvases();
      if (currentCanvasId === canvasId) {
        setCurrentCanvasId(null);
      }
    } else {
      setError(result.error || 'Failed to delete canvas');
    }
    return result;
  }, [manager, refreshCanvases, currentCanvasId]);

  return {
    canvases,
    currentCanvasId,
    isLoading,
    error,
    createCanvas,
    loadCanvas,
    saveCanvas,
    deleteCanvas,
    duplicateCanvas: manager.duplicateCanvas.bind(manager),
    updateCanvasMetadata: manager.updateCanvasMetadata.bind(manager),
    updateShareSettings: manager.updateShareSettings.bind(manager),
    resizeCanvas: manager.resizeCanvas.bind(manager),
    exportCanvas: manager.exportCanvas.bind(manager),
    importCanvas: manager.importCanvas.bind(manager),
    refreshCanvases,
  };
}
