/**
 * Content Blob Service
 *
 * Handles large file storage for Content Vault items.
 * Supports encrypted blob storage with progress tracking.
 */

import { supabaseClient, isLocalDevMode } from './supabaseClient';
import { getUserKeyManager } from './UserKeyManager';
import type {
  BlobUploadParams,
  BlobUploadResult,
  BlobDownloadParams,
  EncryptionMode,
} from '../types/content-vault';

// ============================================
// Constants
// ============================================

const BUCKET_NAME = 'content-vault-blobs';
const CHUNK_SIZE = 5 * 1024 * 1024; // 5MB chunks for large files
const MAX_FILE_SIZE = 500 * 1024 * 1024; // 500MB max

// ============================================
// Service Class
// ============================================

export class ContentBlobService {
  private userId: string;

  constructor(userId: string) {
    this.userId = userId;
  }

  // ============================================
  // Upload Operations
  // ============================================

  /**
   * Upload a blob for a content item
   */
  async uploadBlob(params: BlobUploadParams): Promise<BlobUploadResult> {
    const { contentId, file, onProgress } = params;

    if (file.size > MAX_FILE_SIZE) {
      throw new Error(`File too large. Maximum size is ${MAX_FILE_SIZE / 1024 / 1024}MB`);
    }

    if (isLocalDevMode || !supabaseClient) {
      return this.uploadLocalBlob(params);
    }

    // Generate storage path: userId/contentId/filename
    const fileName = file instanceof File ? file.name : 'blob';
    const storagePath = `${this.userId}/${contentId}/${fileName}`;

    // Calculate checksum
    const checksum = await this.calculateChecksum(file);

    // Upload to Supabase Storage
    const { data, error } = await supabaseClient.storage
      .from(BUCKET_NAME)
      .upload(storagePath, file, {
        cacheControl: '3600',
        upsert: true,
        // Note: Supabase JS client doesn't support progress yet
        // For large files, consider chunked upload
      });

    if (error) {
      console.error('Failed to upload blob:', error);
      throw new Error('Failed to upload file');
    }

    // Report completion
    onProgress?.(100);

    // Update content item with blob info
    await supabaseClient
      .from('content_items')
      .update({
        blob_storage_path: data.path,
        blob_size_bytes: file.size,
        blob_mime_type: file.type || 'application/octet-stream',
        blob_checksum: checksum,
      })
      .eq('id', contentId);

    return {
      storagePath: data.path,
      sizeBytes: file.size,
      mimeType: file.type || 'application/octet-stream',
      checksum,
    };
  }

  /**
   * Upload an encrypted blob (for E2E content)
   */
  async uploadEncryptedBlob(
    params: BlobUploadParams,
    encryptionMode: EncryptionMode
  ): Promise<BlobUploadResult> {
    const { contentId, file, onProgress } = params;

    if (encryptionMode !== 'e2e') {
      // For server-side or no encryption, use regular upload
      return this.uploadBlob(params);
    }

    // Get user's key manager
    const keyManager = getUserKeyManager(this.userId);
    if (!keyManager.isUnlocked()) {
      throw new Error('E2E keys not unlocked. Please enter your passphrase.');
    }

    // Read file as array buffer
    const arrayBuffer = await file.arrayBuffer();
    const content = new TextDecoder().decode(arrayBuffer);

    // Encrypt content
    onProgress?.(10);
    const { encrypted, metadata } = await keyManager.encryptContent(content);
    onProgress?.(30);

    // Create encrypted blob
    const encryptedBlob = new Blob([encrypted], { type: 'application/octet-stream' });

    // Upload encrypted blob
    const result = await this.uploadBlob({
      contentId,
      file: encryptedBlob,
      onProgress: (p) => onProgress?.(30 + (p * 0.7)),
    });

    // Update content item with encryption metadata
    if (!isLocalDevMode && supabaseClient) {
      await supabaseClient
        .from('content_items')
        .update({
          encryption_metadata: metadata,
        })
        .eq('id', contentId);
    }

    return result;
  }

  // ============================================
  // Download Operations
  // ============================================

  /**
   * Download a blob for a content item
   */
  async downloadBlob(params: BlobDownloadParams): Promise<Blob> {
    const { contentId, decrypt } = params;

    if (isLocalDevMode || !supabaseClient) {
      return this.downloadLocalBlob(contentId);
    }

    // Get content item to find blob path
    const { data: content, error: contentError } = await supabaseClient
      .from('content_items')
      .select('blob_storage_path, encryption_mode, encryption_metadata')
      .eq('id', contentId)
      .single();

    if (contentError || !content?.blob_storage_path) {
      throw new Error('Blob not found');
    }

    // Download from storage
    const { data, error } = await supabaseClient.storage
      .from(BUCKET_NAME)
      .download(content.blob_storage_path);

    if (error) {
      console.error('Failed to download blob:', error);
      throw new Error('Failed to download file');
    }

    // Decrypt if needed
    if (decrypt && content.encryption_mode === 'e2e' && content.encryption_metadata) {
      const keyManager = getUserKeyManager(this.userId);
      if (!keyManager.isUnlocked()) {
        throw new Error('E2E keys not unlocked. Please enter your passphrase.');
      }

      const arrayBuffer = await data.arrayBuffer();
      const decrypted = await keyManager.decryptContent(arrayBuffer, content.encryption_metadata);
      return new Blob([decrypted], { type: 'text/plain' });
    }

    return data;
  }

  /**
   * Get a signed URL for direct download
   */
  async getSignedUrl(contentId: string, expiresIn = 3600): Promise<string> {
    if (isLocalDevMode || !supabaseClient) {
      throw new Error('Signed URLs not available in local mode');
    }

    // Get blob path
    const { data: content, error: contentError } = await supabaseClient
      .from('content_items')
      .select('blob_storage_path')
      .eq('id', contentId)
      .single();

    if (contentError || !content?.blob_storage_path) {
      throw new Error('Blob not found');
    }

    const { data, error } = await supabaseClient.storage
      .from(BUCKET_NAME)
      .createSignedUrl(content.blob_storage_path, expiresIn);

    if (error) {
      console.error('Failed to create signed URL:', error);
      throw new Error('Failed to generate download link');
    }

    return data.signedUrl;
  }

  // ============================================
  // Delete Operations
  // ============================================

  /**
   * Delete a blob
   */
  async deleteBlob(contentId: string): Promise<void> {
    if (isLocalDevMode || !supabaseClient) {
      this.localBlobs.delete(contentId);
      return;
    }

    // Get blob path
    const { data: content, error: contentError } = await supabaseClient
      .from('content_items')
      .select('blob_storage_path')
      .eq('id', contentId)
      .single();

    if (contentError || !content?.blob_storage_path) {
      return; // No blob to delete
    }

    // Delete from storage
    const { error } = await supabaseClient.storage
      .from(BUCKET_NAME)
      .remove([content.blob_storage_path]);

    if (error) {
      console.error('Failed to delete blob:', error);
    }

    // Clear blob fields on content item
    await supabaseClient
      .from('content_items')
      .update({
        blob_storage_path: null,
        blob_size_bytes: null,
        blob_mime_type: null,
        blob_checksum: null,
      })
      .eq('id', contentId);
  }

  // ============================================
  // Utility Methods
  // ============================================

  /**
   * Get blob metadata
   */
  async getBlobMetadata(contentId: string): Promise<{
    storagePath: string;
    sizeBytes: number;
    mimeType: string;
    checksum: string;
  } | null> {
    if (isLocalDevMode || !supabaseClient) {
      const blob = this.localBlobs.get(contentId);
      if (!blob) return null;
      return {
        storagePath: `local/${contentId}`,
        sizeBytes: blob.size,
        mimeType: blob.type,
        checksum: 'local',
      };
    }

    const { data, error } = await supabaseClient
      .from('content_items')
      .select('blob_storage_path, blob_size_bytes, blob_mime_type, blob_checksum')
      .eq('id', contentId)
      .single();

    if (error || !data?.blob_storage_path) {
      return null;
    }

    return {
      storagePath: data.blob_storage_path,
      sizeBytes: data.blob_size_bytes || 0,
      mimeType: data.blob_mime_type || 'application/octet-stream',
      checksum: data.blob_checksum || '',
    };
  }

  /**
   * Verify blob integrity
   */
  async verifyBlob(contentId: string): Promise<boolean> {
    const metadata = await this.getBlobMetadata(contentId);
    if (!metadata) return false;

    try {
      const blob = await this.downloadBlob({ contentId, decrypt: false });
      const currentChecksum = await this.calculateChecksum(blob);
      return currentChecksum === metadata.checksum;
    } catch {
      return false;
    }
  }

  /**
   * Calculate SHA-256 checksum of a blob
   */
  private async calculateChecksum(blob: Blob | File): Promise<string> {
    const buffer = await blob.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  // ============================================
  // Local Storage (Dev Mode)
  // ============================================

  private localBlobs: Map<string, Blob> = new Map();

  private async uploadLocalBlob(params: BlobUploadParams): Promise<BlobUploadResult> {
    const { contentId, file, onProgress } = params;

    // Simulate upload progress
    for (let i = 0; i <= 100; i += 20) {
      onProgress?.(i);
      await new Promise(resolve => setTimeout(resolve, 50));
    }

    this.localBlobs.set(contentId, file);

    return {
      storagePath: `local/${contentId}`,
      sizeBytes: file.size,
      mimeType: file.type || 'application/octet-stream',
      checksum: await this.calculateChecksum(file),
    };
  }

  private async downloadLocalBlob(contentId: string): Promise<Blob> {
    const blob = this.localBlobs.get(contentId);
    if (!blob) {
      throw new Error('Blob not found');
    }
    return blob;
  }

  // ============================================
  // Chunked Upload (for large files)
  // ============================================

  /**
   * Upload large file in chunks (for files > 50MB)
   */
  async uploadLargeBlob(
    params: BlobUploadParams,
    chunkSize = CHUNK_SIZE
  ): Promise<BlobUploadResult> {
    const { contentId, file, onProgress } = params;

    if (file.size <= chunkSize) {
      return this.uploadBlob(params);
    }

    // For very large files, we could implement multipart upload
    // Supabase Storage supports this via the S3 API
    // For now, fall back to regular upload with a warning

    console.warn(`Uploading large file (${Math.round(file.size / 1024 / 1024)}MB). This may take a while.`);

    return this.uploadBlob(params);
  }
}

// ============================================
// Service Factory
// ============================================

const serviceCache = new Map<string, ContentBlobService>();

export function getContentBlobService(userId: string): ContentBlobService {
  let service = serviceCache.get(userId);

  if (!service) {
    service = new ContentBlobService(userId);
    serviceCache.set(userId, service);
  }

  return service;
}

export function clearContentBlobServices(): void {
  serviceCache.clear();
}
