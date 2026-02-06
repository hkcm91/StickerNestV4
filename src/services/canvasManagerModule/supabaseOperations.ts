/**
 * Canvas Manager - Remote Operations
 * Uses JWT API when authenticated, falls back to local storage
 */

import { supabaseClient, isLocalDevMode } from '../supabaseClient';
import { loadCanvasFromLocal, loadCanvasBySlugFromLocal } from './localStorage';
import { verifyPassword } from './utils';
import type { CanvasData, CanvasListItem } from './types';
import { canvasApi } from '../api/canvas';
import { getAccessToken } from '../api/client';

// Check if user has JWT authentication (our API)
function hasJwtAuth(): boolean {
  const token = getAccessToken();
  return !!token && token !== 'stickernest-dev-token-bypass';
}

// ==================
// Save Operations
// ==================

/** Save canvas to Supabase */
export async function saveCanvasToSupabase(data: CanvasData, passwordHash?: string): Promise<boolean> {
  if (!supabaseClient || isLocalDevMode || data.canvas.userId.startsWith('dev-admin') || data.canvas.userId.startsWith('demo-user')) {
    return false;
  }

  try {
    // Upsert canvas
    const { error: canvasError } = await supabaseClient
      .from('canvases')
      .upsert({
        id: data.canvas.id,
        user_id: data.canvas.userId,
        name: data.canvas.name,
        visibility: data.canvas.visibility,
        slug: data.canvas.slug,
        width: data.canvas.width || 1920,
        height: data.canvas.height || 1080,
        password_hash: passwordHash || null,
        description: data.canvas.description,
        thumbnail_url: data.canvas.thumbnailUrl,
        background_config: data.canvas.backgroundConfig || { type: 'color', color: '#0f0f19' },
        updated_at: new Date().toISOString(),
      });

    if (canvasError) throw canvasError;

    // Delete existing widgets and re-insert
    await supabaseClient
      .from('widget_instances')
      .delete()
      .eq('canvas_id', data.canvas.id);

    if (data.widgets.length > 0) {
      const { error: widgetsError } = await supabaseClient
        .from('widget_instances')
        .insert(
          data.widgets.map(w => ({
            id: w.id,
            canvas_id: data.canvas.id,
            widget_def_id: w.widgetDefId,
            position_x: w.position.x,
            position_y: w.position.y,
            width: w.width,
            height: w.height,
            rotation: w.rotation,
            z_index: w.zIndex,
            state: w.state,
            metadata: w.metadata,
          }))
        );

      if (widgetsError) throw widgetsError;
    }

    // Delete existing pipelines and re-insert
    await supabaseClient
      .from('pipelines')
      .delete()
      .eq('canvas_id', data.canvas.id);

    if (data.pipelines.length > 0) {
      const { error: pipelinesError } = await supabaseClient
        .from('pipelines')
        .insert(
          data.pipelines.map(p => ({
            id: p.id,
            canvas_id: data.canvas.id,
            name: p.name,
            description: p.description,
            nodes: p.nodes,
            connections: p.connections,
            enabled: p.enabled,
            widget_edits: p.widgetEdits,
            version: p.version,
          }))
        );

      if (pipelinesError) throw pipelinesError;
    }

    return true;
  } catch (error: any) {
    console.error('[CanvasManager] Supabase save failed:', {
      message: error?.message,
      code: error?.code,
      details: error?.details,
      hint: error?.hint,
      canvasId: data.canvas.id,
      userId: data.canvas.userId,
    });
    return false;
  }
}

// ==================
// Load Operations
// ==================

/** Load canvas from Supabase */
export async function loadCanvasFromSupabase(canvasId: string): Promise<CanvasData | null> {
  if (!supabaseClient || isLocalDevMode || (canvasId.startsWith('dev') && !canvasId.includes('-'))) {
    // Note: canvasId usually UUID, but if we use predictable IDs for dev, they might trigger this. 
    // Actually, checking user ID is harder here as we don't have it yet.
    // But loadCanvasFromSupabase takes an ID. If the ID is not a UUID, Supabase might complain or return 400/404.
    // Let's rely on the fetch returning null if not found, but we effectively can't assume user from ID.
    // However, the caller usually shouldn't call this if the user is in dev mode for a 'local' canvas.
    // We'll leave this one alone, as 401 comes from RLS, which happens after query matches.
    // If the canvasId is from a local-only canvas, it won't exist in Supabase anyway.
    return null;
  }

  try {
    const { data: canvas, error: canvasError } = await supabaseClient
      .from('canvases')
      .select('*')
      .eq('id', canvasId)
      .maybeSingle();

    if (canvasError || !canvas) {
      return null;
    }

    const { data: widgets } = await supabaseClient
      .from('widget_instances')
      .select('*')
      .eq('canvas_id', canvasId);

    const { data: pipelines } = await supabaseClient
      .from('pipelines')
      .select('*')
      .eq('canvas_id', canvasId);

    return {
      canvas: {
        id: canvas.id,
        userId: canvas.user_id,
        name: canvas.name,
        visibility: canvas.visibility,
        slug: canvas.slug,
        createdAt: canvas.created_at,
        width: canvas.width,
        height: canvas.height,
        hasPassword: !!canvas.password_hash,
        description: canvas.description,
        thumbnailUrl: canvas.thumbnail_url,
        viewCount: canvas.view_count,
        backgroundConfig: canvas.background_config,
      },
      widgets: (widgets || []).map((w: any) => ({
        id: w.id,
        canvasId: w.canvas_id,
        widgetDefId: w.widget_def_id,
        position: { x: w.position_x, y: w.position_y },
        sizePreset: 'md' as const,
        width: w.width,
        height: w.height,
        rotation: w.rotation,
        zIndex: w.z_index,
        state: w.state || {},
        metadata: w.metadata,
      })),
      pipelines: (pipelines || []).map((p: any) => ({
        id: p.id,
        canvasId: p.canvas_id,
        name: p.name,
        description: p.description,
        nodes: p.nodes,
        connections: p.connections,
        enabled: p.enabled,
        widgetEdits: p.widget_edits,
        version: p.version,
      })),
      entities: [],
    };
  } catch (error) {
    console.error('[CanvasManager] Supabase load failed:', error);
    return null;
  }
}

/** Load canvas by slug */
export async function loadCanvasBySlug(slugOrId: string): Promise<CanvasData | null> {
  // Try localStorage first
  const localData = loadCanvasBySlugFromLocal(slugOrId);
  if (localData) return localData;

  const localDataById = loadCanvasFromLocal(slugOrId);
  if (localDataById) return localDataById;

  if (!supabaseClient) return null;

  try {
    // First, fetch canvas metadata to check visibility and password status
    const { data: canvas } = await supabaseClient
      .from('canvases')
      .select('id, visibility, slug, password_hash, user_id, name')
      .eq('slug', slugOrId)
      .maybeSingle();

    if (!canvas) {
      // Try loading by ID
      return loadCanvasFromSupabase(slugOrId);
    }

    // SECURITY: For password-protected canvases, return minimal metadata only
    // The full canvas data should only be returned after password verification
    if (canvas.password_hash) {
      return {
        canvas: {
          id: canvas.id,
          userId: canvas.user_id,
          name: canvas.name,
          visibility: canvas.visibility,
          slug: canvas.slug,
          createdAt: '',
          width: 0,
          height: 0,
          hasPassword: true,
        },
        widgets: [],
        pipelines: [],
        entities: [],
      };
    }

    // SECURITY: For private canvases, don't return data via slug access
    // (Owner access should go through loadCanvasFromSupabase with proper RLS)
    if (canvas.visibility === 'private') {
      console.warn('[CanvasManager] SECURITY: Blocked slug access to private canvas', {
        canvasId: canvas.id,
        slug: slugOrId,
      });
      return null;
    }

    return loadCanvasFromSupabase(canvas.id);
  } catch (err) {
    console.error('[CanvasManager] Exception in loadCanvasBySlug:', err);
    return null;
  }
}

// ==================
// List Operations
// ==================

/** List canvases from API or Supabase */
export async function listCanvasesFromSupabase(userId: string): Promise<CanvasListItem[]> {
  // Skip for dev/demo users
  if (userId.startsWith('dev-admin') || userId.startsWith('demo-user')) return [];

  // Use JWT API if authenticated
  if (hasJwtAuth()) {
    try {
      const response = await canvasApi.list();
      if (response.success && response.data) {
        // Transform API response to CanvasListItem format
        const items = 'items' in response.data ? response.data.items : [];
        return items.map((c: any) => ({
          id: c.id,
          name: c.name,
          visibility: c.visibility || 'private',
          width: c.settings?.width || 1920,
          height: c.settings?.height || 1080,
          widgetCount: c.widgets?.length || 0,
          thumbnailUrl: c.thumbnail,
          updatedAt: c.updatedAt,
          hasPassword: false,
        }));
      }
      console.warn('[CanvasManager] API list failed:', response.error);
    } catch (error) {
      console.error('[CanvasManager] API list error:', error);
    }
    return [];
  }

  // Fall back to Supabase if available
  if (!supabaseClient || isLocalDevMode) return [];

  try {
    const { data, error } = await supabaseClient
      .from('canvases')
      .select(`
        id, name, visibility, width, height, thumbnail_url, updated_at, password_hash,
        widget_instances(count)
      `)
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });

    if (error) throw error;

    return (data || []).map((c: any) => ({
      id: c.id,
      name: c.name,
      visibility: c.visibility,
      width: c.width || 1920,
      height: c.height || 1080,
      widgetCount: c.widget_instances?.[0]?.count || 0,
      thumbnailUrl: c.thumbnail_url,
      updatedAt: c.updated_at,
      hasPassword: !!c.password_hash,
    }));
  } catch (error) {
    console.error('[CanvasManager] Supabase list failed:', error);
    return [];
  }
}

/** List PUBLIC canvases for a user (for viewing other users' profiles) */
export async function listPublicCanvasesFromSupabase(userId: string): Promise<CanvasListItem[]> {
  if (!supabaseClient) return [];

  try {
    const { data, error } = await supabaseClient
      .from('canvases')
      .select(`
        id, name, visibility, width, height, thumbnail_url, updated_at, view_count, slug,
        widget_instances(count)
      `)
      .eq('user_id', userId)
      .eq('visibility', 'public')
      .order('updated_at', { ascending: false });

    if (error) throw error;

    return (data || []).map((c: any) => ({
      id: c.id,
      name: c.name,
      visibility: c.visibility,
      width: c.width || 1920,
      height: c.height || 1080,
      widgetCount: c.widget_instances?.[0]?.count || 0,
      thumbnailUrl: c.thumbnail_url,
      updatedAt: c.updated_at,
      viewCount: c.view_count || 0,
      slug: c.slug,
      hasPassword: false, // Public canvases shouldn't require password
    }));
  } catch (error) {
    console.error('[CanvasManager] Supabase public list failed:', error);
    return [];
  }
}

// ==================
// Delete Operations
// ==================

/** Delete canvas from Supabase
 * SECURITY: This function relies on Supabase RLS policies to ensure only the owner can delete.
 * The RLS policy on the canvases table should enforce: user_id = auth.uid()
 * Additionally, we add client-side userId verification as defense-in-depth.
 */
export async function deleteCanvasFromSupabase(canvasId: string, userId?: string): Promise<boolean> {
  if (!supabaseClient || isLocalDevMode || (userId && (userId.startsWith('dev-admin') || userId.startsWith('demo-user')))) return false;

  try {
    // SECURITY: Verify ownership before attempting delete
    // This is defense-in-depth; RLS should also enforce this
    if (userId) {
      const { data: canvas } = await supabaseClient
        .from('canvases')
        .select('user_id')
        .eq('id', canvasId)
        .maybeSingle();

      if (canvas && canvas.user_id !== userId) {
        console.warn('[CanvasManager] SECURITY: Delete blocked - not the owner', {
          canvasId,
          canvasUserId: canvas.user_id,
          requestingUserId: userId,
        });
        return false;
      }
    }

    const { error } = await supabaseClient
      .from('canvases')
      .delete()
      .eq('id', canvasId);

    return !error;
  } catch {
    return false;
  }
}

// ==================
// Password Verification
// ==================

/** Verify canvas password */
export async function verifyCanvasPassword(canvasId: string, password: string): Promise<boolean> {
  if (!supabaseClient) return false;

  try {
    const { data: canvas } = await supabaseClient
      .from('canvases')
      .select('password_hash')
      .eq('id', canvasId)
      .maybeSingle();

    if (!canvas?.password_hash) return true;
    return verifyPassword(password, canvas.password_hash);
  } catch {
    return false;
  }
}
