/**
 * Canvas Manager Class
 *
 * Core class for managing canvas lifecycle: create, save, load, delete, duplicate.
 */

import { useCanvasStore } from '../../state/useCanvasStore';
import { useStickerStore } from '../../state/useStickerStore';
import { useCanvasExtendedStore } from '../../state/useCanvasExtendedStore';
import type {
  Canvas,
  CanvasVisibility,
  CanvasShareSettings,
} from '../../types/domain';
import type { CanvasData, CanvasListItem, CanvasResult, ShareUrlResult, STORAGE_KEYS } from './types';
import { generateSlug, generateCanvasId, hashPassword } from './utils';
import { saveCanvasToLocal, loadCanvasFromLocal, listCanvasesFromLocal, deleteCanvasFromLocal } from './localStorage';
import {
  saveCanvasToSupabase,
  loadCanvasFromSupabase,
  loadCanvasBySlug,
  listCanvasesFromSupabase,
  deleteCanvasFromSupabase,
  verifyCanvasPassword,
} from './supabaseOperations';

// Storage key for active canvas
const ACTIVE_CANVAS_KEY = 'stickernest-active-canvas';

export class CanvasManager {
  private userId: string;
  private currentCanvasId: string | null = null;

  constructor(userId: string) {
    this.userId = userId;
    this.currentCanvasId = localStorage.getItem(ACTIVE_CANVAS_KEY);
  }

  /** Get current canvas ID */
  getCurrentCanvasId(): string | null {
    return this.currentCanvasId;
  }

  /** Set current canvas ID */
  setCurrentCanvasId(canvasId: string): void {
    this.currentCanvasId = canvasId;
    localStorage.setItem(ACTIVE_CANVAS_KEY, canvasId);
  }

  /**
   * Create a new canvas
   */
  async createCanvas(options: {
    name: string;
    width?: number;
    height?: number;
    visibility?: CanvasVisibility;
    password?: string;
    slug?: string;
  }): Promise<CanvasResult<Canvas>> {
    const canvasId = generateCanvasId();
    const slug = options.slug || (options.visibility !== 'private' ? generateSlug() : undefined);

    const canvas: Canvas = {
      id: canvasId,
      userId: this.userId,
      name: options.name,
      visibility: options.visibility || 'private',
      slug,
      createdAt: new Date().toISOString(),
      width: options.width || 1920,
      height: options.height || 1080,
      hasPassword: !!options.password,
      sizingMode: 'responsive',
      previewScrollMode: 'fixed',
    };

    const data: CanvasData = {
      canvas,
      widgets: [],
      pipelines: [],
      entities: [],
    };

    // Save to localStorage
    saveCanvasToLocal(data);

    // Save to Supabase
    const passwordHash = options.password ? await hashPassword(options.password) : undefined;
    await saveCanvasToSupabase(data, passwordHash);

    return { success: true, data: canvas };
  }

  /**
   * Save current canvas state from the Zustand stores (canvas + stickers + extended state)
   * Includes background, dimensions, scale, layers, and groups from useCanvasExtendedStore
   *
   * SECURITY: Validates that the user owns the canvas before saving.
   */
  async saveCurrentCanvas(): Promise<CanvasResult> {
    const store = useCanvasStore.getState();
    const stickerStore = useStickerStore.getState();
    const extendedStore = useCanvasExtendedStore.getState();

    if (!store.canvasId) {
      return { success: false, error: 'No canvas loaded' };
    }

    // SECURITY: Validate the store's userId matches the manager's userId
    // This prevents client-side state manipulation from allowing saves as other users
    if (store.userId && store.userId !== this.userId) {
      console.warn('[CanvasManager] SECURITY: Save blocked - userId mismatch', {
        storeUserId: store.userId,
        managerUserId: this.userId,
      });
      return { success: false, error: 'Access denied: Cannot save canvas for another user' };
    }

    // Get existing canvas data to preserve metadata
    const existing = loadCanvasFromLocal(store.canvasId) ||
      await loadCanvasFromSupabase(store.canvasId);

    // SECURITY: If existing canvas has a different owner, deny save
    if (existing?.canvas.userId && existing.canvas.userId !== this.userId) {
      console.warn('[CanvasManager] SECURITY: Save blocked - not the canvas owner', {
        canvasUserId: existing.canvas.userId,
        requestingUserId: this.userId,
      });
      return { success: false, error: 'Access denied: You do not own this canvas' };
    }

    // Get current background from extended store
    const extendedCanvas = extendedStore.canvases.get(store.canvasId);
    const currentBackground = extendedCanvas?.background;

    // Get current dimensions from extended store (or fall back to existing/defaults)
    const currentDimensions = extendedStore.canvasDimensions;
    const currentSizingMode = extendedStore.canvasSizingMode;
    const currentPreviewScrollMode = extendedStore.previewScrollMode;

    // Get stickers for this canvas
    const canvasStickers = stickerStore.getStickersByCanvas(store.canvasId);
    const canvasDockZones = stickerStore.getDockZonesByCanvas(store.canvasId);

    // Build the canvas data with current state from all stores
    const data: CanvasData = {
      canvas: {
        // Start with existing data for fields we don't track in stores
        ...(existing?.canvas || {
          id: store.canvasId,
          userId: store.userId,
          name: 'Untitled Canvas',
          visibility: 'private',
          createdAt: new Date().toISOString(),
        }),
        // Always use current dimensions from extended store
        width: currentDimensions.width,
        height: currentDimensions.height,
        // Always use current background from extended store (if set)
        backgroundConfig: currentBackground || existing?.canvas.backgroundConfig || { type: 'color', color: '#0f0f19' },
        sizingMode: currentSizingMode,
        previewScrollMode: currentPreviewScrollMode,
      },
      // Defensive checks for store hydration
      widgets: Array.from((store.widgets ?? new Map()).values()),
      pipelines: Array.from((store.pipelines ?? new Map()).values()),
      entities: Array.from((store.entities ?? new Map()).values()),
      stickers: canvasStickers,
      dockZones: canvasDockZones,
    };

    console.log('[CanvasManager] saveCurrentCanvas:', {
      canvasId: store.canvasId,
      widgetCount: data.widgets.length,
      stickerCount: data.stickers?.length || 0,
      dockZoneCount: data.dockZones?.length || 0,
      dimensions: { width: data.canvas.width, height: data.canvas.height },
      hasBackground: !!data.canvas.backgroundConfig,
      backgroundType: data.canvas.backgroundConfig?.type,
    });

    // Save to localStorage
    saveCanvasToLocal(data);

    // Save to Supabase
    const supabaseSuccess = await saveCanvasToSupabase(data);

    return {
      success: true,
      error: supabaseSuccess ? undefined : 'Saved locally, cloud sync failed'
    };
  }

  /**
   * Load a canvas into the Zustand store
   * Also restores background and dimensions to useCanvasExtendedStore
   *
   * SECURITY: Validates that the user has access to the canvas before loading.
   */
  async loadCanvas(canvasId: string, password?: string): Promise<CanvasResult<CanvasData>> {
    // Try Supabase first
    let data = await loadCanvasFromSupabase(canvasId);

    // Check password if required
    if (data?.canvas.hasPassword && password) {
      const isValid = await verifyCanvasPassword(canvasId, password);
      if (!isValid) {
        return { success: false, error: 'Invalid password' };
      }
    } else if (data?.canvas.hasPassword && !password) {
      return { success: false, error: 'Password required' };
    }

    // Fall back to localStorage
    if (!data) {
      data = loadCanvasFromLocal(canvasId);
    }

    if (!data) {
      return { success: false, error: 'Canvas not found' };
    }

    // SECURITY: Validate that the user has access to this canvas
    // This is defense-in-depth - Supabase RLS should also enforce this
    const isOwner = data.canvas.userId === this.userId;
    const isPublicOrUnlisted = data.canvas.visibility === 'public' || data.canvas.visibility === 'unlisted';

    if (!isOwner && !isPublicOrUnlisted) {
      // For private canvases that don't belong to this user,
      // deny access (collaboration access is handled by RLS on the Supabase side)
      console.warn('[CanvasManager] SECURITY: Access denied to canvas', {
        canvasId,
        canvasUserId: data.canvas.userId,
        requestingUserId: this.userId,
        visibility: data.canvas.visibility,
      });
      return { success: false, error: 'Access denied: You do not have permission to view this canvas' };
    }

    console.log('[CanvasManager] Access granted to canvas:', {
      canvasId,
      isOwner,
      visibility: data.canvas.visibility,
    });

    // Update Zustand store
    const store = useCanvasStore.getState();
    const extendedStore = useCanvasExtendedStore.getState();

    // Initialize with canvas ID and user ID
    store.initialize(data.canvas.id, data.canvas.userId);

    // Clear existing widgets - with defensive check for hydration
    const existingWidgets = Array.from((store.widgets ?? new Map()).keys());
    existingWidgets.forEach(id => store.removeWidget(id));

    // Clear existing pipelines - with defensive check for hydration
    const existingPipelines = Array.from((store.pipelines ?? new Map()).keys());
    existingPipelines.forEach(id => store.removePipeline(id));

    // Add loaded widgets
    data.widgets.forEach(widget => store.addWidget(widget));

    // Add loaded pipelines
    data.pipelines.forEach(pipeline => store.addPipeline(pipeline));

    // Restore canvas dimensions to extended store
    const width = data.canvas.width || 1920;
    const height = data.canvas.height || 1080;
    const inferredSizingMode = data.canvas.sizingMode
      || ((data.canvas.width && data.canvas.height && (data.canvas.width !== 1920 || data.canvas.height !== 1080))
        ? 'fixed'
        : 'responsive');
    extendedStore.setCanvasDimensions(width, height, false);
    extendedStore.setCanvasSizingMode(inferredSizingMode);
    extendedStore.setPreviewScrollMode(data.canvas.previewScrollMode || 'fixed');

    // Restore background to extended store
    if (data.canvas.backgroundConfig) {
      // Ensure the canvas exists in the extended store
      if (!extendedStore.canvases.has(canvasId)) {
        extendedStore.createCanvas(data.canvas.name || 'Untitled', width, height);
        // After creation, the new canvas has a different ID, so we need to update it
        const newCanvases = new Map(extendedStore.canvases);
        const lastCanvas = Array.from(newCanvases.values()).pop();
        if (lastCanvas) {
          newCanvases.delete(lastCanvas.id);
          lastCanvas.id = canvasId;
          newCanvases.set(canvasId, lastCanvas);
        }
      }
      extendedStore.setCanvasBackground(canvasId, data.canvas.backgroundConfig);
      extendedStore.switchCanvas(canvasId);
    }

    console.log('[CanvasManager] loadCanvas restored:', {
      canvasId,
      dimensions: { width, height },
      backgroundType: data.canvas.backgroundConfig?.type,
    });

    // Set current canvas
    this.setCurrentCanvasId(canvasId);

    return { success: true, data };
  }

  /**
   * Load a canvas by slug (for shared links)
   */
  async loadCanvasBySlug(slug: string, password?: string): Promise<CanvasResult<CanvasData>> {
    console.log('[CanvasManager] Public loadCanvasBySlug called:', { slug, hasPassword: !!password });
    const data = await loadCanvasBySlug(slug);

    if (!data) {
      console.log('[CanvasManager] loadCanvasBySlug returned null - canvas not found');
      return { success: false, error: 'Canvas not found' };
    }

    console.log('[CanvasManager] Canvas data loaded:', {
      id: data.canvas.id,
      visibility: data.canvas.visibility,
      hasPassword: data.canvas.hasPassword
    });

    // Check password if required
    if (data.canvas.hasPassword && password) {
      const isValid = await verifyCanvasPassword(data.canvas.id, password);
      if (!isValid) {
        return { success: false, error: 'Invalid password' };
      }
    } else if (data.canvas.hasPassword && !password) {
      return { success: false, error: 'Password required' };
    }

    return this.loadCanvas(data.canvas.id);
  }

  /**
   * List all canvases for the current user
   */
  async listCanvases(): Promise<CanvasListItem[]> {
    const localCanvases = listCanvasesFromLocal();
    const supabaseCanvases = await listCanvasesFromSupabase(this.userId);

    // Merge, preferring Supabase data
    const merged = new Map<string, CanvasListItem>();
    localCanvases.forEach(c => merged.set(c.id, c));
    supabaseCanvases.forEach(c => merged.set(c.id, c));

    return Array.from(merged.values())
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  /**
   * Delete a canvas
   *
   * SECURITY: Validates ownership before deletion.
   */
  async deleteCanvas(canvasId: string): Promise<CanvasResult> {
    // SECURITY: Verify ownership before deleting
    let data = await loadCanvasFromSupabase(canvasId);
    if (!data) {
      data = loadCanvasFromLocal(canvasId);
    }

    if (data && data.canvas.userId !== this.userId) {
      console.warn('[CanvasManager] SECURITY: Delete blocked - not the owner', {
        canvasId,
        canvasUserId: data.canvas.userId,
        requestingUserId: this.userId,
      });
      return { success: false, error: 'Access denied: You do not own this canvas' };
    }

    deleteCanvasFromLocal(canvasId);
    await deleteCanvasFromSupabase(canvasId, this.userId);

    // Clear from store if it's the current canvas
    if (this.currentCanvasId === canvasId) {
      this.currentCanvasId = null;
      localStorage.removeItem(ACTIVE_CANVAS_KEY);
    }

    return { success: true };
  }

  /**
   * Duplicate a canvas
   */
  async duplicateCanvas(canvasId: string, newName?: string): Promise<CanvasResult<Canvas>> {
    let data = await loadCanvasFromSupabase(canvasId);
    if (!data) {
      data = loadCanvasFromLocal(canvasId);
    }

    if (!data) {
      return { success: false, error: 'Canvas not found' };
    }

    // Create new canvas with duplicated data
    const newCanvasId = generateCanvasId();

    // Map old widget IDs to new ones
    const widgetIdMap = new Map<string, string>();
    const newWidgets = data.widgets.map(w => {
      const newId = `${w.id.split('-')[0]}-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 5)}`;
      widgetIdMap.set(w.id, newId);
      return { ...w, id: newId, canvasId: newCanvasId };
    });

    // Update pipeline references
    const newPipelines = data.pipelines.map(p => ({
      ...p,
      id: `${p.id.split('-')[0]}-${Date.now().toString(36)}`,
      canvasId: newCanvasId,
      nodes: p.nodes.map(n => ({
        ...n,
        id: `${n.id.split('-')[0]}-${Date.now().toString(36)}`,
        widgetInstanceId: n.widgetInstanceId ? widgetIdMap.get(n.widgetInstanceId) || n.widgetInstanceId : null,
      })),
    }));

    const newData: CanvasData = {
      canvas: {
        ...data.canvas,
        id: newCanvasId,
        name: newName || `${data.canvas.name} (Copy)`,
        slug: generateSlug(),
        createdAt: new Date().toISOString(),
        hasPassword: false, // Don't copy password
      },
      widgets: newWidgets,
      pipelines: newPipelines,
      entities: data.entities.map(e => ({
        ...e,
        id: `${e.id.split('-')[0]}-${Date.now().toString(36)}`,
        widgetInstanceId: e.widgetInstanceId ? widgetIdMap.get(e.widgetInstanceId) : undefined,
      })),
    };

    saveCanvasToLocal(newData);
    await saveCanvasToSupabase(newData);

    return { success: true, data: newData.canvas };
  }

  /**
   * Update canvas metadata (name, visibility, etc.)
   *
   * SECURITY: Validates ownership before updating.
   */
  async updateCanvasMetadata(canvasId: string, updates: Partial<Canvas>): Promise<CanvasResult> {
    let data = await loadCanvasFromSupabase(canvasId);
    if (!data) {
      data = loadCanvasFromLocal(canvasId);
    }

    if (!data) {
      return { success: false, error: 'Canvas not found' };
    }

    // SECURITY: Verify ownership before updating
    if (data.canvas.userId !== this.userId) {
      console.warn('[CanvasManager] SECURITY: Metadata update blocked - not the owner', {
        canvasId,
        canvasUserId: data.canvas.userId,
        requestingUserId: this.userId,
      });
      return { success: false, error: 'Access denied: You do not own this canvas' };
    }

    data.canvas = { ...data.canvas, ...updates };

    saveCanvasToLocal(data);
    await saveCanvasToSupabase(data);

    return { success: true };
  }

  /**
   * Update canvas sharing settings
   *
   * SECURITY: Validates ownership before updating share settings.
   */
  async updateShareSettings(canvasId: string, settings: CanvasShareSettings): Promise<CanvasResult<ShareUrlResult>> {
    let data = await loadCanvasFromSupabase(canvasId);
    if (!data) {
      data = loadCanvasFromLocal(canvasId);
    }

    if (!data) {
      return { success: false, error: 'Canvas not found' };
    }

    // SECURITY: Verify ownership before updating share settings
    if (data.canvas.userId !== this.userId) {
      console.warn('[CanvasManager] SECURITY: Share settings update blocked - not the owner', {
        canvasId,
        canvasUserId: data.canvas.userId,
        requestingUserId: this.userId,
      });
      return { success: false, error: 'Access denied: You do not own this canvas' };
    }

    // Update canvas with new settings
    data.canvas.visibility = settings.visibility;
    data.canvas.slug = settings.slug || data.canvas.slug || generateSlug();

    // Hash password if provided
    let passwordHash: string | undefined;
    if (settings.password) {
      passwordHash = await hashPassword(settings.password);
      data.canvas.hasPassword = true;
    } else {
      data.canvas.hasPassword = false;
    }

    saveCanvasToLocal(data);
    const saveSuccess = await saveCanvasToSupabase(data, passwordHash);

    console.log('[CanvasManager] updateShareSettings saved:', {
      canvasId,
      slug: data.canvas.slug,
      visibility: data.canvas.visibility,
      saveSuccess
    });

    // Generate share URL
    const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'https://stickernest.vercel.app';
    const shareUrl = `${baseUrl}/c/${data.canvas.slug}`;

    return {
      success: true,
      data: {
        url: shareUrl,
        slug: data.canvas.slug!,
        visibility: data.canvas.visibility,
        hasPassword: data.canvas.hasPassword || false,
      }
    };
  }

  /**
   * Resize canvas
   *
   * SECURITY: Validates ownership before resizing.
   */
  async resizeCanvas(canvasId: string, width: number, height: number, scaleWidgets = false): Promise<CanvasResult> {
    let data = await loadCanvasFromSupabase(canvasId);
    if (!data) {
      data = loadCanvasFromLocal(canvasId);
    }

    if (!data) {
      return { success: false, error: 'Canvas not found' };
    }

    // SECURITY: Verify ownership before resizing
    if (data.canvas.userId !== this.userId) {
      console.warn('[CanvasManager] SECURITY: Resize blocked - not the owner', {
        canvasId,
        canvasUserId: data.canvas.userId,
        requestingUserId: this.userId,
      });
      return { success: false, error: 'Access denied: You do not own this canvas' };
    }

    const oldWidth = data.canvas.width || 1920;
    const oldHeight = data.canvas.height || 1080;

    data.canvas.width = width;
    data.canvas.height = height;

    // Scale widgets if requested
    if (scaleWidgets) {
      const scaleX = width / oldWidth;
      const scaleY = height / oldHeight;

      data.widgets = data.widgets.map(w => ({
        ...w,
        position: {
          x: w.position.x * scaleX,
          y: w.position.y * scaleY,
        },
        width: w.width * scaleX,
        height: w.height * scaleY,
      }));
    }

    saveCanvasToLocal(data);
    await saveCanvasToSupabase(data);

    // Update Zustand store if this is the current canvas
    if (this.currentCanvasId === canvasId) {
      const store = useCanvasStore.getState();
      if (scaleWidgets) {
        data.widgets.forEach(w => store.updateWidget(w.id, w));
      }
    }

    return { success: true };
  }

  /**
   * Export canvas as JSON
   */
  async exportCanvas(canvasId: string): Promise<CanvasResult<string>> {
    let data = await loadCanvasFromSupabase(canvasId);
    if (!data) {
      data = loadCanvasFromLocal(canvasId);
    }

    if (!data) {
      return { success: false, error: 'Canvas not found' };
    }

    // Remove sensitive data
    const exportData = {
      ...data,
      canvas: {
        ...data.canvas,
        hasPassword: false,
      }
    };

    return { success: true, data: JSON.stringify(exportData, null, 2) };
  }

  /**
   * Import canvas from JSON
   */
  async importCanvas(json: string): Promise<CanvasResult<Canvas>> {
    try {
      const importedData = JSON.parse(json) as CanvasData;

      // Generate new IDs
      const newCanvasId = generateCanvasId();
      const widgetIdMap = new Map<string, string>();

      const newWidgets = importedData.widgets.map(w => {
        const newId = `widget-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 5)}`;
        widgetIdMap.set(w.id, newId);
        return { ...w, id: newId, canvasId: newCanvasId };
      });

      const newData: CanvasData = {
        canvas: {
          ...importedData.canvas,
          id: newCanvasId,
          userId: this.userId,
          slug: generateSlug(),
          createdAt: new Date().toISOString(),
          hasPassword: false,
        },
        widgets: newWidgets,
        pipelines: importedData.pipelines.map(p => ({
          ...p,
          id: `pipeline-${Date.now().toString(36)}`,
          canvasId: newCanvasId,
        })),
        entities: importedData.entities.map(e => ({
          ...e,
          id: `entity-${Date.now().toString(36)}`,
        })),
      };

      saveCanvasToLocal(newData);
      await saveCanvasToSupabase(newData);

      return { success: true, data: newData.canvas };
    } catch (error) {
      return { success: false, error: 'Invalid JSON format' };
    }
  }
}

// ==================
// Singleton Export
// ==================

let instance: CanvasManager | null = null;

export function getCanvasManager(userId: string): CanvasManager {
  if (!instance || (instance as any).userId !== userId) {
    instance = new CanvasManager(userId);
  }
  return instance;
}
