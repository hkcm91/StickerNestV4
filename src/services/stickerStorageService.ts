/**
 * StickerNest v2 - Sticker Storage Service
 *
 * Handles persistent storage of user-uploaded stickers via Supabase.
 * Features:
 * - Upload stickers (images, SVGs, Lottie files)
 * - Delete stickers
 * - List user's uploaded stickers
 * - Generate public URLs for stickers
 *
 * ARCHITECTURE NOTES:
 * - Uses Supabase Storage bucket for file storage
 * - Stores metadata in stickers table (if available)
 * - Falls back to localStorage for local dev mode
 */

import { supabaseClient, isLocalDevMode } from './supabaseClient';
import type { StickerLibraryItem } from '../types/domain';

// ============================================
// Types
// ============================================

export interface StickerUploadMetadata {
  name: string;
  tags?: string[];
  category?: string;
  /** For Lottie files */
  isAnimated?: boolean;
  /** Original file type */
  mimeType: string;
  /** Width in pixels (if image) */
  width?: number;
  /** Height in pixels (if image) */
  height?: number;
}

export interface UploadedSticker {
  id: string;
  userId: string;
  name: string;
  fileName: string;
  publicUrl: string;
  thumbnailUrl?: string;
  mimeType: string;
  size: number;
  width?: number;
  height?: number;
  tags: string[];
  category: string;
  isAnimated: boolean;
  createdAt: number;
}

export interface StickerUploadResult {
  success: boolean;
  sticker?: UploadedSticker;
  error?: string;
}

// ============================================
// Constants
// ============================================

const BUCKET_NAME = 'UserStickers';
const LOCAL_STORAGE_KEY = 'stickernest-uploaded-stickers';
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = [
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/svg+xml',
  'application/json', // Lottie files
];

// ============================================
// Local Storage Fallback (Dev Mode)
// ============================================

interface LocalStorageStickers {
  stickers: UploadedSticker[];
  blobs: Record<string, string>; // id -> base64 data URL
}

function getLocalStickers(): LocalStorageStickers {
  try {
    const data = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (data) {
      return JSON.parse(data);
    }
  } catch (e) {
    console.error('[StickerStorage] Failed to read local storage:', e);
  }
  return { stickers: [], blobs: {} };
}

function saveLocalStickers(data: LocalStorageStickers): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.error('[StickerStorage] Failed to save to local storage:', e);
  }
}

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// ============================================
// Image Utilities
// ============================================

async function getImageDimensions(
  file: File
): Promise<{ width: number; height: number } | null> {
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

function isLottieFile(file: File): boolean {
  return (
    file.type === 'application/json' ||
    file.name.endsWith('.json') ||
    file.name.endsWith('.lottie')
  );
}

// ============================================
// Service Functions
// ============================================

/**
 * Upload a sticker file to storage
 */
export async function uploadSticker(
  file: File,
  metadata: StickerUploadMetadata,
  userId: string
): Promise<StickerUploadResult> {
  // Validate file size
  if (file.size > MAX_FILE_SIZE) {
    return {
      success: false,
      error: `File too large. Maximum size is ${MAX_FILE_SIZE / 1024 / 1024}MB`,
    };
  }

  // Validate file type
  const isLottie = isLottieFile(file);
  if (!ALLOWED_TYPES.includes(file.type) && !isLottie) {
    return {
      success: false,
      error: `Invalid file type. Allowed: PNG, JPEG, GIF, WebP, SVG, Lottie JSON`,
    };
  }

  // Get image dimensions if applicable
  const dimensions = await getImageDimensions(file);

  // Generate unique ID
  const stickerId = `sticker-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  const fileExt = file.name.split('.').pop() || 'png';
  const fileName = `${stickerId}.${fileExt}`;

  // Local dev mode fallback
  if (isLocalDevMode || !supabaseClient) {
    try {
      const dataUrl = await fileToDataUrl(file);
      const localData = getLocalStickers();

      const uploadedSticker: UploadedSticker = {
        id: stickerId,
        userId,
        name: metadata.name,
        fileName,
        publicUrl: dataUrl,
        mimeType: file.type || 'application/octet-stream',
        size: file.size,
        width: dimensions?.width || metadata.width,
        height: dimensions?.height || metadata.height,
        tags: metadata.tags || [],
        category: metadata.category || 'uploads',
        isAnimated: isLottie || metadata.isAnimated || file.type === 'image/gif',
        createdAt: Date.now(),
      };

      localData.stickers.push(uploadedSticker);
      localData.blobs[stickerId] = dataUrl;
      saveLocalStickers(localData);

      return { success: true, sticker: uploadedSticker };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Local upload failed',
      };
    }
  }

  // Supabase upload
  try {
    const filePath = `${userId}/${fileName}`;

    // Upload to storage
    const { error: uploadError } = await supabaseClient.storage
      .from(BUCKET_NAME)
      .upload(filePath, file, {
        upsert: false,
        contentType: file.type || 'application/octet-stream',
      });

    if (uploadError) {
      throw uploadError;
    }

    // Get public URL
    const { data: urlData } = supabaseClient.storage
      .from(BUCKET_NAME)
      .getPublicUrl(filePath);

    const publicUrl = urlData.publicUrl;

    // Create sticker record
    const uploadedSticker: UploadedSticker = {
      id: stickerId,
      userId,
      name: metadata.name,
      fileName,
      publicUrl,
      mimeType: file.type || 'application/octet-stream',
      size: file.size,
      width: dimensions?.width || metadata.width,
      height: dimensions?.height || metadata.height,
      tags: metadata.tags || [],
      category: metadata.category || 'uploads',
      isAnimated: isLottie || metadata.isAnimated || file.type === 'image/gif',
      createdAt: Date.now(),
    };

    // Try to save metadata to database (optional - may not have table)
    try {
      await supabaseClient.from('user_stickers').insert({
        id: stickerId,
        user_id: userId,
        name: metadata.name,
        file_name: fileName,
        file_path: filePath,
        public_url: publicUrl,
        mime_type: file.type,
        size: file.size,
        width: dimensions?.width,
        height: dimensions?.height,
        tags: metadata.tags || [],
        category: metadata.category || 'uploads',
        is_animated: uploadedSticker.isAnimated,
      });
    } catch (dbError) {
      // Database table may not exist - that's OK, storage upload succeeded
      console.warn('[StickerStorage] Could not save to database:', dbError);
    }

    return { success: true, sticker: uploadedSticker };
  } catch (error) {
    console.error('[StickerStorage] Upload failed:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Upload failed',
    };
  }
}

/**
 * Delete a sticker from storage
 */
export async function deleteSticker(
  stickerId: string,
  userId: string
): Promise<boolean> {
  // Local dev mode
  if (isLocalDevMode || !supabaseClient) {
    const localData = getLocalStickers();
    localData.stickers = localData.stickers.filter((s) => s.id !== stickerId);
    delete localData.blobs[stickerId];
    saveLocalStickers(localData);
    return true;
  }

  try {
    // Find the sticker to get the file path
    const { data: sticker } = await supabaseClient
      .from('user_stickers')
      .select('file_path')
      .eq('id', stickerId)
      .eq('user_id', userId)
      .single();

    if (sticker?.file_path) {
      // Delete from storage
      await supabaseClient.storage.from(BUCKET_NAME).remove([sticker.file_path]);
    }

    // Delete from database
    await supabaseClient
      .from('user_stickers')
      .delete()
      .eq('id', stickerId)
      .eq('user_id', userId);

    return true;
  } catch (error) {
    console.error('[StickerStorage] Delete failed:', error);
    return false;
  }
}

/**
 * Get all uploaded stickers for a user
 */
export async function getUserStickers(userId: string): Promise<UploadedSticker[]> {
  // Local dev mode
  if (isLocalDevMode || !supabaseClient) {
    const localData = getLocalStickers();
    return localData.stickers.filter((s) => s.userId === userId);
  }

  try {
    const { data, error } = await supabaseClient
      .from('user_stickers')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return (data || []).map((row) => ({
      id: row.id,
      userId: row.user_id,
      name: row.name,
      fileName: row.file_name,
      publicUrl: row.public_url,
      thumbnailUrl: row.thumbnail_url,
      mimeType: row.mime_type,
      size: row.size,
      width: row.width,
      height: row.height,
      tags: row.tags || [],
      category: row.category || 'uploads',
      isAnimated: row.is_animated || false,
      createdAt: new Date(row.created_at).getTime(),
    }));
  } catch (error) {
    console.error('[StickerStorage] Failed to get user stickers:', error);
    return [];
  }
}

/**
 * Convert uploaded sticker to library item format
 */
export function uploadedStickerToLibraryItem(
  sticker: UploadedSticker
): StickerLibraryItem {
  return {
    id: sticker.id,
    name: sticker.name,
    type: sticker.isAnimated && sticker.mimeType === 'application/json' ? 'lottie' : 'image',
    category: sticker.category,
    tags: sticker.tags,
    source: 'upload',
    sourceUrl: sticker.publicUrl,
    thumbnailUrl: sticker.thumbnailUrl || sticker.publicUrl,
    // Image-specific
    imageConfig: sticker.mimeType.startsWith('image/') ? {
      url: sticker.publicUrl,
      width: sticker.width,
      height: sticker.height,
    } : undefined,
    // Lottie-specific
    lottieConfig: sticker.isAnimated && sticker.mimeType === 'application/json' ? {
      url: sticker.publicUrl,
      autoplay: true,
      loop: true,
    } : undefined,
  };
}

export default {
  uploadSticker,
  deleteSticker,
  getUserStickers,
  uploadedStickerToLibraryItem,
};
