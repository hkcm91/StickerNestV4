/**
 * StickerNest v5 - Platform Content Service
 *
 * Unified content management service that abstracts over Supabase Storage
 * and local storage for content uploads, management, and retrieval.
 *
 * Features:
 * - File upload with progress tracking
 * - Content type detection and validation
 * - Thumbnail generation
 * - Public/signed URL generation
 * - Local storage fallback for dev mode
 *
 * @module platform/content
 * @version 5.0.0
 */

import { supabaseClient, isLocalDevMode } from '../../services/supabaseClient';
import type {
  IContentService,
  ContentItem,
  ContentType,
  ContentMetadata,
  UploadOptions,
  UploadProgress,
  ListOptions,
  PlatformResult,
  PlatformError,
} from '../types';

// ============================================================================
// Constants
// ============================================================================

const DEFAULT_BUCKET = 'content-vault-blobs';
const LOCAL_STORAGE_KEY = 'stickernest-content-items';
const MAX_FILE_SIZE = 500 * 1024 * 1024; // 500MB

const MIME_TYPE_MAP: Record<string, ContentType> = {
  'image/png': 'image',
  'image/jpeg': 'image',
  'image/gif': 'image',
  'image/webp': 'image',
  'image/svg+xml': 'sticker',
  'application/json': 'lottie', // Lottie files
  'application/zip': 'widget',
};

// ============================================================================
// Helpers
// ============================================================================

/**
 * Generate a unique ID
 */
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 11)}`;
}

/**
 * Detect content type from file
 */
function detectContentType(file: File): ContentType {
  // Check if it's a Lottie file
  if (file.name.endsWith('.lottie') || file.name.endsWith('.json')) {
    return 'lottie';
  }

  return MIME_TYPE_MAP[file.type] || 'blob';
}

/**
 * Get image dimensions from file
 */
async function getImageDimensions(file: File): Promise<{ width: number; height: number } | null> {
  if (!file.type.startsWith('image/') || file.type === 'image/svg+xml') {
    return null;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };

    img.src = url;
  });
}

/**
 * Convert file to data URL for local storage
 */
async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Create platform error
 */
function createError(code: string, message: string, recoverable = true): PlatformError {
  return { code, message, recoverable };
}

// ============================================================================
// Local Storage Implementation
// ============================================================================

interface LocalStorageContent {
  items: ContentItem[];
  blobs: Record<string, string>; // id -> base64 data URL
}

function getLocalContent(): LocalStorageContent {
  try {
    const data = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (data) {
      return JSON.parse(data);
    }
  } catch {
    // Ignore errors
  }
  return { items: [], blobs: {} };
}

function saveLocalContent(data: LocalStorageContent): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.error('[ContentService] Failed to save to local storage:', e);
  }
}

// ============================================================================
// ContentService Class
// ============================================================================

/**
 * Platform content management service
 */
export class ContentService implements IContentService {
  private userId: string;
  private bucket: string;
  private progressCallbacks: Set<(progress: UploadProgress) => void> = new Set();

  constructor(userId: string, bucket: string = DEFAULT_BUCKET) {
    this.userId = userId;
    this.bucket = bucket;
  }

  // ============================================================================
  // Progress Tracking
  // ============================================================================

  onProgress(callback: (progress: UploadProgress) => void): () => void {
    this.progressCallbacks.add(callback);
    return () => {
      this.progressCallbacks.delete(callback);
    };
  }

  private emitProgress(progress: UploadProgress): void {
    this.progressCallbacks.forEach(callback => {
      try {
        callback(progress);
      } catch (e) {
        console.error('[ContentService] Progress callback error:', e);
      }
    });
  }

  // ============================================================================
  // Upload
  // ============================================================================

  async upload(file: File, options: UploadOptions = {}): Promise<PlatformResult<ContentItem>> {
    // Validate file exists and has content
    if (!file) {
      return {
        success: false,
        error: createError('INVALID_FILE', 'No file provided'),
      };
    }

    if (file.size === 0) {
      return {
        success: false,
        error: createError('EMPTY_FILE', 'File is empty'),
      };
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      return {
        success: false,
        error: createError('FILE_TOO_LARGE', `File size exceeds maximum of ${MAX_FILE_SIZE / 1024 / 1024}MB`),
      };
    }

    // Validate file name
    if (!file.name || file.name.trim() === '') {
      return {
        success: false,
        error: createError('INVALID_FILENAME', 'File must have a name'),
      };
    }

    // Validate tags if provided
    if (options.tags && !Array.isArray(options.tags)) {
      return {
        success: false,
        error: createError('INVALID_TAGS', 'Tags must be an array'),
      };
    }

    this.emitProgress({ loaded: 0, total: file.size, percentage: 0, status: 'pending' });

    if (isLocalDevMode || !supabaseClient) {
      return this.uploadLocal(file, options);
    }

    return this.uploadSupabase(file, options);
  }

  private async uploadLocal(file: File, options: UploadOptions): Promise<PlatformResult<ContentItem>> {
    try {
      this.emitProgress({ loaded: 0, total: file.size, percentage: 0, status: 'uploading' });

      const id = generateId();
      const dataUrl = await fileToDataUrl(file);
      const dimensions = await getImageDimensions(file);
      const contentType = options.type || detectContentType(file);

      this.emitProgress({ loaded: file.size / 2, total: file.size, percentage: 50, status: 'processing' });

      const item: ContentItem = {
        id,
        ownerId: this.userId,
        type: contentType,
        name: options.name || file.name,
        mimeType: file.type,
        size: file.size,
        url: dataUrl,
        tags: options.tags || [],
        metadata: {
          ...options.metadata,
          width: dimensions?.width,
          height: dimensions?.height,
        },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      const storage = getLocalContent();
      storage.items.push(item);
      storage.blobs[id] = dataUrl;
      saveLocalContent(storage);

      this.emitProgress({ loaded: file.size, total: file.size, percentage: 100, status: 'complete' });

      return { success: true, data: item };
    } catch (error) {
      this.emitProgress({ loaded: 0, total: file.size, percentage: 0, status: 'error' });
      return {
        success: false,
        error: createError('UPLOAD_FAILED', error instanceof Error ? error.message : 'Upload failed'),
      };
    }
  }

  private async uploadSupabase(file: File, options: UploadOptions): Promise<PlatformResult<ContentItem>> {
    try {
      const id = generateId();
      const filePath = `${this.userId}/${id}/${file.name}`;

      this.emitProgress({ loaded: 0, total: file.size, percentage: 0, status: 'uploading' });

      // Upload file to Supabase Storage
      const { error: uploadError } = await supabaseClient!.storage
        .from(this.bucket)
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false,
        });

      if (uploadError) {
        throw new Error(uploadError.message);
      }

      this.emitProgress({ loaded: file.size / 2, total: file.size, percentage: 50, status: 'processing' });

      // Get public URL
      const { data: urlData } = supabaseClient!.storage
        .from(this.bucket)
        .getPublicUrl(filePath);

      // Get image dimensions
      const dimensions = await getImageDimensions(file);
      const contentType = options.type || detectContentType(file);

      const item: ContentItem = {
        id,
        ownerId: this.userId,
        type: contentType,
        name: options.name || file.name,
        mimeType: file.type,
        size: file.size,
        url: urlData.publicUrl,
        tags: options.tags || [],
        metadata: {
          ...options.metadata,
          width: dimensions?.width,
          height: dimensions?.height,
          storagePath: filePath,
        },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      // Store metadata in database
      const { error: dbError } = await supabaseClient!
        .from('content_items')
        .insert({
          id,
          user_id: this.userId,
          title: item.name,
          content_type_slug: item.type,
          mime_type: item.mimeType,
          size_bytes: item.size,
          storage_path: filePath,
          public_url: urlData.publicUrl,
          metadata: item.metadata,
          tags: item.tags,
          visibility: 'private',
        });

      if (dbError) {
        console.warn('[ContentService] Failed to store metadata:', dbError);
        // Don't fail the upload - file is already stored
      }

      this.emitProgress({ loaded: file.size, total: file.size, percentage: 100, status: 'complete' });

      return { success: true, data: item };
    } catch (error) {
      this.emitProgress({ loaded: 0, total: file.size, percentage: 0, status: 'error' });
      return {
        success: false,
        error: createError('UPLOAD_FAILED', error instanceof Error ? error.message : 'Upload failed'),
      };
    }
  }

  // ============================================================================
  // Get
  // ============================================================================

  async get(id: string): Promise<PlatformResult<ContentItem>> {
    if (isLocalDevMode || !supabaseClient) {
      return this.getLocal(id);
    }

    return this.getSupabase(id);
  }

  private async getLocal(id: string): Promise<PlatformResult<ContentItem>> {
    const storage = getLocalContent();
    const item = storage.items.find(i => i.id === id);

    if (!item) {
      return {
        success: false,
        error: createError('NOT_FOUND', `Content item ${id} not found`),
      };
    }

    return { success: true, data: item };
  }

  private async getSupabase(id: string): Promise<PlatformResult<ContentItem>> {
    try {
      const { data, error } = await supabaseClient!
        .from('content_items')
        .select('*')
        .eq('id', id)
        .single();

      if (error) {
        return {
          success: false,
          error: createError('FETCH_FAILED', error.message),
        };
      }

      if (!data) {
        return {
          success: false,
          error: createError('NOT_FOUND', `Content item ${id} not found`),
        };
      }

      const item: ContentItem = {
        id: data.id,
        ownerId: data.user_id,
        type: data.content_type_slug as ContentType,
        name: data.title,
        mimeType: data.mime_type,
        size: data.size_bytes,
        url: data.public_url,
        tags: data.tags || [],
        metadata: data.metadata || {},
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      };

      return { success: true, data: item };
    } catch (error) {
      return {
        success: false,
        error: createError('FETCH_FAILED', error instanceof Error ? error.message : 'Fetch failed'),
      };
    }
  }

  // ============================================================================
  // List
  // ============================================================================

  async list(options: ListOptions = {}): Promise<PlatformResult<ContentItem[]>> {
    if (isLocalDevMode || !supabaseClient) {
      return this.listLocal(options);
    }

    return this.listSupabase(options);
  }

  private async listLocal(options: ListOptions): Promise<PlatformResult<ContentItem[]>> {
    const storage = getLocalContent();
    let items = storage.items.filter(i => i.ownerId === this.userId);

    // Filter by type
    if (options.type) {
      const types = Array.isArray(options.type) ? options.type : [options.type];
      items = items.filter(i => types.includes(i.type));
    }

    // Filter by tags
    if (options.tags?.length) {
      items = items.filter(i =>
        options.tags!.some(tag => i.tags.includes(tag))
      );
    }

    // Sort
    const sortField = options.orderBy || 'createdAt';
    const sortDir = options.orderDirection || 'desc';
    items.sort((a, b) => {
      const aVal = a[sortField as keyof ContentItem];
      const bVal = b[sortField as keyof ContentItem];
      const cmp = String(aVal).localeCompare(String(bVal));
      return sortDir === 'desc' ? -cmp : cmp;
    });

    // Pagination
    const offset = options.offset || 0;
    const limit = options.limit || 50;
    items = items.slice(offset, offset + limit);

    return { success: true, data: items };
  }

  private async listSupabase(options: ListOptions): Promise<PlatformResult<ContentItem[]>> {
    try {
      let query = supabaseClient!
        .from('content_items')
        .select('*')
        .eq('user_id', this.userId);

      // Filter by type
      if (options.type) {
        const types = Array.isArray(options.type) ? options.type : [options.type];
        query = query.in('content_type_slug', types);
      }

      // Filter by tags
      if (options.tags?.length) {
        query = query.overlaps('tags', options.tags);
      }

      // Sort
      const sortField = options.orderBy || 'createdAt';
      const dbField = sortField === 'createdAt' ? 'created_at' :
                      sortField === 'updatedAt' ? 'updated_at' :
                      sortField === 'size' ? 'size_bytes' : 'title';
      query = query.order(dbField, { ascending: options.orderDirection !== 'desc' });

      // Pagination
      const offset = options.offset || 0;
      const limit = options.limit || 50;
      query = query.range(offset, offset + limit - 1);

      const { data, error } = await query;

      if (error) {
        return {
          success: false,
          error: createError('FETCH_FAILED', error.message),
        };
      }

      const items: ContentItem[] = (data || []).map(row => ({
        id: row.id,
        ownerId: row.user_id,
        type: row.content_type_slug as ContentType,
        name: row.title,
        mimeType: row.mime_type,
        size: row.size_bytes,
        url: row.public_url,
        tags: row.tags || [],
        metadata: row.metadata || {},
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }));

      return { success: true, data: items };
    } catch (error) {
      return {
        success: false,
        error: createError('FETCH_FAILED', error instanceof Error ? error.message : 'Fetch failed'),
      };
    }
  }

  // ============================================================================
  // Update
  // ============================================================================

  async update(id: string, updates: Partial<ContentItem>): Promise<PlatformResult<ContentItem>> {
    if (isLocalDevMode || !supabaseClient) {
      return this.updateLocal(id, updates);
    }

    return this.updateSupabase(id, updates);
  }

  private async updateLocal(id: string, updates: Partial<ContentItem>): Promise<PlatformResult<ContentItem>> {
    const storage = getLocalContent();
    const index = storage.items.findIndex(i => i.id === id);

    if (index === -1) {
      return {
        success: false,
        error: createError('NOT_FOUND', `Content item ${id} not found`),
      };
    }

    storage.items[index] = {
      ...storage.items[index],
      ...updates,
      id, // Don't allow ID change
      ownerId: storage.items[index].ownerId, // Don't allow owner change
      updatedAt: new Date().toISOString(),
    };

    saveLocalContent(storage);

    return { success: true, data: storage.items[index] };
  }

  private async updateSupabase(id: string, updates: Partial<ContentItem>): Promise<PlatformResult<ContentItem>> {
    try {
      const dbUpdates: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };

      if (updates.name) dbUpdates.title = updates.name;
      if (updates.tags) dbUpdates.tags = updates.tags;
      if (updates.metadata) dbUpdates.metadata = updates.metadata;

      const { data, error } = await supabaseClient!
        .from('content_items')
        .update(dbUpdates)
        .eq('id', id)
        .eq('user_id', this.userId)
        .select()
        .single();

      if (error) {
        return {
          success: false,
          error: createError('UPDATE_FAILED', error.message),
        };
      }

      const item: ContentItem = {
        id: data.id,
        ownerId: data.user_id,
        type: data.content_type_slug as ContentType,
        name: data.title,
        mimeType: data.mime_type,
        size: data.size_bytes,
        url: data.public_url,
        tags: data.tags || [],
        metadata: data.metadata || {},
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      };

      return { success: true, data: item };
    } catch (error) {
      return {
        success: false,
        error: createError('UPDATE_FAILED', error instanceof Error ? error.message : 'Update failed'),
      };
    }
  }

  // ============================================================================
  // Delete
  // ============================================================================

  async delete(id: string): Promise<PlatformResult<void>> {
    if (isLocalDevMode || !supabaseClient) {
      return this.deleteLocal(id);
    }

    return this.deleteSupabase(id);
  }

  private async deleteLocal(id: string): Promise<PlatformResult<void>> {
    const storage = getLocalContent();
    const index = storage.items.findIndex(i => i.id === id);

    if (index === -1) {
      return {
        success: false,
        error: createError('NOT_FOUND', `Content item ${id} not found`),
      };
    }

    storage.items.splice(index, 1);
    delete storage.blobs[id];
    saveLocalContent(storage);

    return { success: true };
  }

  private async deleteSupabase(id: string): Promise<PlatformResult<void>> {
    try {
      // Get item to find storage path
      const { data: item } = await supabaseClient!
        .from('content_items')
        .select('metadata')
        .eq('id', id)
        .eq('user_id', this.userId)
        .single();

      if (item?.metadata?.storagePath) {
        // Delete from storage
        await supabaseClient!.storage
          .from(this.bucket)
          .remove([item.metadata.storagePath as string]);
      }

      // Delete from database
      const { error } = await supabaseClient!
        .from('content_items')
        .delete()
        .eq('id', id)
        .eq('user_id', this.userId);

      if (error) {
        return {
          success: false,
          error: createError('DELETE_FAILED', error.message),
        };
      }

      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: createError('DELETE_FAILED', error instanceof Error ? error.message : 'Delete failed'),
      };
    }
  }

  // ============================================================================
  // URLs
  // ============================================================================

  async getPublicUrl(id: string): Promise<PlatformResult<string>> {
    const result = await this.get(id);
    if (!result.success || !result.data) {
      return {
        success: false,
        error: result.error || createError('NOT_FOUND', 'Content not found'),
      };
    }

    return { success: true, data: result.data.url || '' };
  }

  async getSignedUrl(id: string, expiresIn: number = 3600): Promise<PlatformResult<string>> {
    if (isLocalDevMode || !supabaseClient) {
      // Local mode doesn't support signed URLs, return public URL
      return this.getPublicUrl(id);
    }

    try {
      const result = await this.get(id);
      if (!result.success || !result.data) {
        return {
          success: false,
          error: result.error || createError('NOT_FOUND', 'Content not found'),
        };
      }

      const storagePath = result.data.metadata?.storagePath as string;
      if (!storagePath) {
        return this.getPublicUrl(id);
      }

      const { data, error } = await supabaseClient!.storage
        .from(this.bucket)
        .createSignedUrl(storagePath, expiresIn);

      if (error) {
        return {
          success: false,
          error: createError('URL_GENERATION_FAILED', error.message),
        };
      }

      return { success: true, data: data.signedUrl };
    } catch (error) {
      return {
        success: false,
        error: createError('URL_GENERATION_FAILED', error instanceof Error ? error.message : 'Failed to generate URL'),
      };
    }
  }
}

// ============================================================================
// Singleton Factory
// ============================================================================

const contentServiceInstances = new Map<string, ContentService>();

/**
 * Get a ContentService instance for a user
 */
export function getContentService(userId: string, bucket?: string): ContentService {
  const key = `${userId}:${bucket || DEFAULT_BUCKET}`;
  if (!contentServiceInstances.has(key)) {
    contentServiceInstances.set(key, new ContentService(userId, bucket));
  }
  return contentServiceInstances.get(key)!;
}

/**
 * Clear all ContentService instances (for testing)
 */
export function clearContentServices(): void {
  contentServiceInstances.clear();
}
