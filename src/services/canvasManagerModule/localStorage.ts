/**
 * Canvas Manager - Local Storage Operations
 */

import { isLocalDevMode } from '../supabaseClient';
import { STORAGE_KEYS, type CanvasData, type CanvasListItem } from './types';

// ==================
// Demo Canvas Data
// ==================

const DEMO_CANVAS_ID = 'demo-canvas-main';

const DEMO_CANVAS_DATA: CanvasData = {
  canvas: {
    id: DEMO_CANVAS_ID,
    userId: 'demo-user-123',
    name: 'Welcome to StickerNest',
    visibility: 'private',
    createdAt: new Date().toISOString(),
    width: 1920,
    height: 1080,
    hasPassword: false,
    description: 'Your first canvas - start creating!',
  },
  widgets: [],
  pipelines: [],
  entities: [],
};

/** Initialize demo canvas in localStorage if not exists */
export function initializeDemoCanvas(): void {
  if (!isLocalDevMode) return;

  const key = `${STORAGE_KEYS.CANVAS_PREFIX}${DEMO_CANVAS_ID}`;
  const existing = localStorage.getItem(key);

  if (!existing) {
    localStorage.setItem(key, JSON.stringify(DEMO_CANVAS_DATA));

    const indexStr = localStorage.getItem(STORAGE_KEYS.CANVAS_INDEX);
    const index: string[] = indexStr ? JSON.parse(indexStr) : [];
    if (!index.includes(DEMO_CANVAS_ID)) {
      index.push(DEMO_CANVAS_ID);
      localStorage.setItem(STORAGE_KEYS.CANVAS_INDEX, JSON.stringify(index));
    }

    console.log('[CanvasManager] Demo canvas initialized');
  }
}

// ==================
// Local Storage CRUD
// ==================

/** Save canvas data to localStorage */
export function saveCanvasToLocal(data: CanvasData): void {
  try {
    const key = `${STORAGE_KEYS.CANVAS_PREFIX}${data.canvas.id}`;
    console.log('[CanvasManager] saveCanvasToLocal:', {
      key,
      canvasId: data.canvas.id,
      slug: data.canvas.slug,
      widgetCount: data.widgets.length,
      stickerCount: data.stickers?.length || 0,
    });
    localStorage.setItem(key, JSON.stringify(data));

    const indexStr = localStorage.getItem(STORAGE_KEYS.CANVAS_INDEX);
    const index: string[] = indexStr ? JSON.parse(indexStr) : [];
    if (!index.includes(data.canvas.id)) {
      index.push(data.canvas.id);
      localStorage.setItem(STORAGE_KEYS.CANVAS_INDEX, JSON.stringify(index));
    }
  } catch (error) {
    console.error('[CanvasManager] Failed to save to localStorage:', error);
  }
}

/** Load canvas data from localStorage */
export function loadCanvasFromLocal(canvasId: string): CanvasData | null {
  try {
    const key = `${STORAGE_KEYS.CANVAS_PREFIX}${canvasId}`;
    const data = localStorage.getItem(key);
    return data ? JSON.parse(data) : null;
  } catch (error) {
    console.error('[CanvasManager] Failed to load from localStorage:', error);
    return null;
  }
}

/** List all canvases from localStorage */
export function listCanvasesFromLocal(): CanvasListItem[] {
  try {
    const indexStr = localStorage.getItem(STORAGE_KEYS.CANVAS_INDEX);
    const index: string[] = indexStr ? JSON.parse(indexStr) : [];

    const items: CanvasListItem[] = [];
    for (const canvasId of index) {
      const data = loadCanvasFromLocal(canvasId);
      if (data) {
        items.push({
          id: data.canvas.id,
          name: data.canvas.name,
          visibility: data.canvas.visibility,
          width: data.canvas.width || 1920,
          height: data.canvas.height || 1080,
          widgetCount: data.widgets.length,
          thumbnailUrl: data.canvas.thumbnailUrl,
          updatedAt: data.canvas.createdAt,
          hasPassword: !!data.canvas.hasPassword,
        });
      }
    }
    return items;
  } catch (error) {
    console.error('[CanvasManager] Failed to list from localStorage:', error);
    return [];
  }
}

/** Delete canvas from localStorage */
export function deleteCanvasFromLocal(canvasId: string): void {
  try {
    const key = `${STORAGE_KEYS.CANVAS_PREFIX}${canvasId}`;
    localStorage.removeItem(key);

    const indexStr = localStorage.getItem(STORAGE_KEYS.CANVAS_INDEX);
    const index: string[] = indexStr ? JSON.parse(indexStr) : [];
    const newIndex = index.filter(id => id !== canvasId);
    localStorage.setItem(STORAGE_KEYS.CANVAS_INDEX, JSON.stringify(newIndex));
  } catch (error) {
    console.error('[CanvasManager] Failed to delete from localStorage:', error);
  }
}

/** Load canvas by slug from localStorage */
export function loadCanvasBySlugFromLocal(slug: string): CanvasData | null {
  try {
    const indexStr = localStorage.getItem(STORAGE_KEYS.CANVAS_INDEX);
    const index: string[] = indexStr ? JSON.parse(indexStr) : [];

    for (const canvasId of index) {
      const data = loadCanvasFromLocal(canvasId);
      if (data?.canvas.slug === slug) {
        return data;
      }
    }

    // Check demo canvases not in index
    const demoCanvasIds = ['user-a-canvas-1', 'user-a-canvas-2', 'user-b-canvas-1'];
    for (const canvasId of demoCanvasIds) {
      const data = loadCanvasFromLocal(canvasId);
      if (data?.canvas.slug === slug) {
        return data;
      }
    }

    return null;
  } catch (error) {
    console.error('[CanvasManager] Failed to load by slug from localStorage:', error);
    return null;
  }
}

// Initialize demo canvas on module load
if (typeof window !== 'undefined') {
  initializeDemoCanvas();
}
