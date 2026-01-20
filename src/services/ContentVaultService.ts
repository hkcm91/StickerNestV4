/**
 * Content Vault Service
 *
 * Handles CRUD operations for the unified content storage system.
 * Supports multiple encryption modes, versioning, and sharing.
 */

import { supabaseClient, isLocalDevMode } from './supabaseClient';
import { getEncryptionService } from './EncryptionService';
import type {
  ContentItem,
  ContentItemRow,
  ContentType,
  ContentVersion,
  ContentVersionRow,
  ContentShare,
  ContentShareRow,
  CreateContentInput,
  UpdateContentInput,
  CreateShareInput,
  ContentSearchParams,
  ContentSearchResult,
  ContentItemWithRelations,
  EncryptionMode,
  contentItemFromRow,
  contentTagFromRow,
} from '../types/content-vault';

// ============================================
// Service Class
// ============================================

export class ContentVaultService {
  private userId: string;

  constructor(userId: string) {
    this.userId = userId;
  }

  // ============================================
  // Content Types
  // ============================================

  async listContentTypes(): Promise<ContentType[]> {
    if (isLocalDevMode || !supabaseClient) {
      return this.getDefaultContentTypes();
    }

    const { data, error } = await supabaseClient
      .from('content_types')
      .select('*')
      .or(`is_system.eq.true,created_by.eq.${this.userId}`)
      .order('display_name');

    if (error) {
      console.error('Failed to fetch content types:', error);
      throw new Error('Failed to fetch content types');
    }

    return (data || []).map(this.mapContentTypeRow);
  }

  async createContentType(input: {
    slug: string;
    displayName: string;
    description?: string;
    icon?: string;
    schema?: Record<string, unknown>;
  }): Promise<ContentType> {
    if (isLocalDevMode || !supabaseClient) {
      throw new Error('Content type creation not available in local mode');
    }

    const { data, error } = await supabaseClient
      .from('content_types')
      .insert({
        slug: input.slug,
        display_name: input.displayName,
        description: input.description,
        icon: input.icon,
        schema: input.schema || {},
        is_system: false,
        created_by: this.userId,
      })
      .select()
      .single();

    if (error) {
      console.error('Failed to create content type:', error);
      throw new Error('Failed to create content type');
    }

    return this.mapContentTypeRow(data);
  }

  // ============================================
  // Content Items CRUD
  // ============================================

  async createContent(input: CreateContentInput): Promise<ContentItem> {
    if (isLocalDevMode || !supabaseClient) {
      return this.createLocalContent(input);
    }

    const encryptionMode = input.encryptionMode || 'server';
    let contentData = input.contentData;
    let contentEncrypted: string | null = null;
    let encryptionMetadata = null;

    // Handle encryption
    if (encryptionMode === 'server' && contentData) {
      // Server-side encryption using EncryptionService
      const encService = getEncryptionService(this.userId);
      const encrypted = await encService.encryptObject(contentData);
      contentData = null;
      contentEncrypted = encrypted;
    } else if (encryptionMode === 'e2e') {
      // E2E encryption is handled client-side before calling this
      // The caller should have already encrypted the content
      throw new Error('E2E encryption must be performed client-side before calling createContent');
    }

    // Generate preview from content
    const contentPreview = this.generatePreview(input.contentData);

    const { data, error } = await supabaseClient
      .from('content_items')
      .insert({
        user_id: this.userId,
        title: input.title,
        content_type_slug: input.contentTypeSlug,
        content_data: contentData,
        content_encrypted: contentEncrypted,
        content_preview: contentPreview,
        encryption_mode: encryptionMode,
        encryption_metadata: encryptionMetadata,
        parent_id: input.parentId,
        visibility: input.visibility || 'private',
        metadata: input.metadata || {},
      })
      .select()
      .single();

    if (error) {
      console.error('Failed to create content:', error);
      throw new Error('Failed to create content');
    }

    const item = this.mapContentItemRow(data);

    // Add tags if provided
    if (input.tags && input.tags.length > 0) {
      await this.addTagsToContent(item.id, input.tags);
    }

    return item;
  }

  async getContent(id: string): Promise<ContentItem | null> {
    if (isLocalDevMode || !supabaseClient) {
      return this.getLocalContent(id);
    }

    const { data, error } = await supabaseClient
      .from('content_items')
      .select('*')
      .eq('id', id)
      .is('deleted_at', null)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null; // Not found
      }
      console.error('Failed to get content:', error);
      throw new Error('Failed to get content');
    }

    const item = this.mapContentItemRow(data);

    // Decrypt if server-encrypted
    if (item.encryptionMode === 'server' && data.content_encrypted) {
      const encService = getEncryptionService(this.userId);
      item.contentData = await encService.decryptObject(data.content_encrypted);
    }

    return item;
  }

  async getContentWithRelations(id: string): Promise<ContentItemWithRelations | null> {
    if (isLocalDevMode || !supabaseClient) {
      const item = await this.getLocalContent(id);
      return item ? { ...item, tags: [], shares: [] } : null;
    }

    const { data, error } = await supabaseClient
      .from('content_items')
      .select(`
        *,
        content_types!content_type_slug(*),
        content_item_tags(
          content_tags(*)
        ),
        content_shares(*),
        content_versions(count)
      `)
      .eq('id', id)
      .is('deleted_at', null)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      console.error('Failed to get content with relations:', error);
      throw new Error('Failed to get content with relations');
    }

    const item = this.mapContentItemRow(data);

    // Decrypt if server-encrypted
    if (item.encryptionMode === 'server' && data.content_encrypted) {
      const encService = getEncryptionService(this.userId);
      item.contentData = await encService.decryptObject(data.content_encrypted);
    }

    return {
      ...item,
      contentType: data.content_types ? this.mapContentTypeRow(data.content_types) : undefined,
      tags: (data.content_item_tags || []).map((t: any) => contentTagFromRow(t.content_tags)),
      shares: (data.content_shares || []).map(this.mapShareRow),
      versionCount: data.content_versions?.[0]?.count || 0,
    };
  }

  async updateContent(id: string, input: UpdateContentInput): Promise<ContentItem> {
    if (isLocalDevMode || !supabaseClient) {
      return this.updateLocalContent(id, input);
    }

    // Get current item to determine encryption mode
    const current = await this.getContent(id);
    if (!current) {
      throw new Error('Content not found');
    }

    const updates: Partial<ContentItemRow> = {};

    if (input.title !== undefined) updates.title = input.title;
    if (input.visibility !== undefined) updates.visibility = input.visibility;
    if (input.parentId !== undefined) updates.parent_id = input.parentId;
    if (input.sortOrder !== undefined) updates.sort_order = input.sortOrder;
    if (input.metadata !== undefined) updates.metadata = input.metadata;

    // Handle content update with encryption
    if (input.contentData !== undefined) {
      if (current.encryptionMode === 'server') {
        const encService = getEncryptionService(this.userId);
        updates.content_encrypted = await encService.encryptObject(input.contentData);
        updates.content_data = null;
      } else if (current.encryptionMode === 'none') {
        updates.content_data = input.contentData;
      }
      // E2E content updates should be encrypted client-side

      // Update preview
      updates.content_preview = input.contentPreview || this.generatePreview(input.contentData);
    }

    const { data, error } = await supabaseClient
      .from('content_items')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Failed to update content:', error);
      throw new Error('Failed to update content');
    }

    const item = this.mapContentItemRow(data);

    // Decrypt for return
    if (item.encryptionMode === 'server' && data.content_encrypted) {
      const encService = getEncryptionService(this.userId);
      item.contentData = await encService.decryptObject(data.content_encrypted);
    }

    return item;
  }

  async deleteContent(id: string, permanent = false): Promise<void> {
    if (isLocalDevMode || !supabaseClient) {
      this.deleteLocalContent(id);
      return;
    }

    if (permanent) {
      const { error } = await supabaseClient
        .from('content_items')
        .delete()
        .eq('id', id);

      if (error) {
        console.error('Failed to delete content:', error);
        throw new Error('Failed to delete content');
      }
    } else {
      // Soft delete
      const { error } = await supabaseClient
        .from('content_items')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', id);

      if (error) {
        console.error('Failed to soft delete content:', error);
        throw new Error('Failed to delete content');
      }
    }
  }

  async restoreContent(id: string): Promise<ContentItem> {
    if (isLocalDevMode || !supabaseClient) {
      throw new Error('Restore not available in local mode');
    }

    const { data, error } = await supabaseClient
      .from('content_items')
      .update({ deleted_at: null })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Failed to restore content:', error);
      throw new Error('Failed to restore content');
    }

    return this.mapContentItemRow(data);
  }

  // ============================================
  // Search & List
  // ============================================

  async listContent(params: ContentSearchParams = {}): Promise<ContentItem[]> {
    if (isLocalDevMode || !supabaseClient) {
      return this.listLocalContent(params);
    }

    let query = supabaseClient
      .from('content_items')
      .select('*')
      .is('deleted_at', params.includeDeleted ? undefined : null);

    // Apply filters
    if (params.contentType) {
      query = query.eq('content_type_slug', params.contentType);
    }
    if (params.visibility) {
      query = query.eq('visibility', params.visibility);
    }
    if (params.parentId !== undefined) {
      query = params.parentId === null
        ? query.is('parent_id', null)
        : query.eq('parent_id', params.parentId);
    }

    // Sorting
    const sortColumn = params.sortBy === 'title' ? 'title' :
                       params.sortBy === 'createdAt' ? 'created_at' :
                       'updated_at';
    query = query.order(sortColumn, { ascending: params.sortOrder === 'asc' });

    // Pagination
    if (params.limit) {
      query = query.limit(params.limit);
    }
    if (params.offset) {
      query = query.range(params.offset, params.offset + (params.limit || 50) - 1);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Failed to list content:', error);
      throw new Error('Failed to list content');
    }

    return (data || []).map(row => this.mapContentItemRow(row));
  }

  async searchContent(params: ContentSearchParams): Promise<ContentSearchResult[]> {
    if (isLocalDevMode || !supabaseClient) {
      // Simple local search
      const items = await this.listLocalContent(params);
      return items.map(item => ({
        id: item.id,
        title: item.title,
        contentTypeSlug: item.contentTypeSlug,
        contentPreview: item.contentPreview,
        visibility: item.visibility,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      }));
    }

    const { data, error } = await supabaseClient
      .rpc('search_content', {
        p_user_id: this.userId,
        p_query: params.query || '',
        p_content_type: params.contentType || null,
        p_tag_slugs: params.tagSlugs || null,
        p_limit: params.limit || 50,
        p_offset: params.offset || 0,
      });

    if (error) {
      console.error('Failed to search content:', error);
      throw new Error('Failed to search content');
    }

    return (data || []).map((row: any) => ({
      id: row.id,
      title: row.title,
      contentTypeSlug: row.content_type_slug,
      contentPreview: row.content_preview,
      visibility: row.visibility,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      rank: row.rank,
    }));
  }

  // ============================================
  // Tags
  // ============================================

  async addTagsToContent(contentId: string, tagSlugs: string[]): Promise<void> {
    if (isLocalDevMode || !supabaseClient) return;

    // Get tag IDs from slugs
    const { data: tags, error: tagError } = await supabaseClient
      .from('content_tags')
      .select('id, slug')
      .eq('user_id', this.userId)
      .in('slug', tagSlugs);

    if (tagError) {
      console.error('Failed to fetch tags:', tagError);
      return;
    }

    if (!tags || tags.length === 0) return;

    // Insert tag associations
    const { error } = await supabaseClient
      .from('content_item_tags')
      .upsert(
        tags.map(tag => ({
          content_id: contentId,
          tag_id: tag.id,
        })),
        { onConflict: 'content_id,tag_id' }
      );

    if (error) {
      console.error('Failed to add tags:', error);
    }
  }

  async removeTagFromContent(contentId: string, tagId: string): Promise<void> {
    if (isLocalDevMode || !supabaseClient) return;

    const { error } = await supabaseClient
      .from('content_item_tags')
      .delete()
      .eq('content_id', contentId)
      .eq('tag_id', tagId);

    if (error) {
      console.error('Failed to remove tag:', error);
    }
  }

  // ============================================
  // Versions
  // ============================================

  async listVersions(contentId: string, limit = 10): Promise<ContentVersion[]> {
    if (isLocalDevMode || !supabaseClient) {
      return [];
    }

    const { data, error } = await supabaseClient
      .from('content_versions')
      .select('*')
      .eq('content_id', contentId)
      .order('version_number', { ascending: false })
      .limit(limit);

    if (error) {
      console.error('Failed to list versions:', error);
      throw new Error('Failed to list versions');
    }

    return (data || []).map(this.mapVersionRow);
  }

  async restoreVersion(contentId: string, versionNumber: number): Promise<ContentItem> {
    if (isLocalDevMode || !supabaseClient) {
      throw new Error('Version restore not available in local mode');
    }

    const { data, error } = await supabaseClient
      .rpc('restore_content_version', {
        p_content_id: contentId,
        p_version_number: versionNumber,
      });

    if (error) {
      console.error('Failed to restore version:', error);
      throw new Error('Failed to restore version');
    }

    return this.mapContentItemRow(data);
  }

  // ============================================
  // Sharing
  // ============================================

  async shareContent(input: CreateShareInput): Promise<ContentShare> {
    if (isLocalDevMode || !supabaseClient) {
      throw new Error('Sharing not available in local mode');
    }

    const { data, error } = await supabaseClient
      .from('content_shares')
      .insert({
        content_id: input.contentId,
        shared_with_user_id: input.sharedWithUserId,
        shared_with_email: input.sharedWithEmail,
        shared_with_canvas_id: input.sharedWithCanvasId,
        permission: input.permission || 'view',
        shared_by: this.userId,
        message: input.message,
        expires_at: input.expiresAt,
      })
      .select()
      .single();

    if (error) {
      console.error('Failed to share content:', error);
      throw new Error('Failed to share content');
    }

    // Update content visibility to 'shared'
    await supabaseClient
      .from('content_items')
      .update({ visibility: 'shared' })
      .eq('id', input.contentId)
      .eq('visibility', 'private');

    return this.mapShareRow(data);
  }

  async removeShare(shareId: string): Promise<void> {
    if (isLocalDevMode || !supabaseClient) return;

    const { error } = await supabaseClient
      .from('content_shares')
      .delete()
      .eq('id', shareId);

    if (error) {
      console.error('Failed to remove share:', error);
      throw new Error('Failed to remove share');
    }
  }

  async listSharedWithMe(): Promise<ContentItem[]> {
    if (isLocalDevMode || !supabaseClient) {
      return [];
    }

    const { data, error } = await supabaseClient
      .from('content_shares')
      .select(`
        content_items(*)
      `)
      .eq('shared_with_user_id', this.userId)
      .is('content_items.deleted_at', null);

    if (error) {
      console.error('Failed to list shared content:', error);
      throw new Error('Failed to list shared content');
    }

    return (data || [])
      .filter(row => row.content_items)
      .map(row => this.mapContentItemRow(row.content_items));
  }

  // ============================================
  // Local Storage (Dev Mode)
  // ============================================

  private localContent: Map<string, ContentItem> = new Map();

  private createLocalContent(input: CreateContentInput): ContentItem {
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    const item: ContentItem = {
      id,
      userId: this.userId,
      title: input.title,
      contentTypeSlug: input.contentTypeSlug,
      contentData: input.contentData,
      encryptionMode: input.encryptionMode || 'none',
      parentId: input.parentId,
      sortOrder: 0,
      visibility: input.visibility || 'private',
      metadata: input.metadata || {},
      contentPreview: this.generatePreview(input.contentData),
      createdAt: now,
      updatedAt: now,
    };
    this.localContent.set(id, item);
    return item;
  }

  private getLocalContent(id: string): ContentItem | null {
    return this.localContent.get(id) || null;
  }

  private updateLocalContent(id: string, input: UpdateContentInput): ContentItem {
    const item = this.localContent.get(id);
    if (!item) {
      throw new Error('Content not found');
    }
    const updated: ContentItem = {
      ...item,
      ...input,
      updatedAt: new Date().toISOString(),
    };
    this.localContent.set(id, updated);
    return updated;
  }

  private deleteLocalContent(id: string): void {
    this.localContent.delete(id);
  }

  private listLocalContent(params: ContentSearchParams): ContentItem[] {
    let items = Array.from(this.localContent.values());

    if (params.contentType) {
      items = items.filter(i => i.contentTypeSlug === params.contentType);
    }
    if (params.query) {
      const q = params.query.toLowerCase();
      items = items.filter(i =>
        i.title.toLowerCase().includes(q) ||
        i.contentPreview?.toLowerCase().includes(q)
      );
    }

    return items.slice(params.offset || 0, (params.offset || 0) + (params.limit || 50));
  }

  // ============================================
  // Helpers
  // ============================================

  private generatePreview(content?: Record<string, unknown>): string {
    if (!content) return '';

    // Try common content fields
    const textFields = ['body', 'text', 'content', 'description', 'bio'];
    for (const field of textFields) {
      if (typeof content[field] === 'string') {
        return (content[field] as string).substring(0, 500);
      }
    }

    // Stringify and truncate
    const str = JSON.stringify(content);
    return str.substring(0, 500);
  }

  private mapContentItemRow(row: any): ContentItem {
    return {
      id: row.id,
      userId: row.user_id,
      title: row.title,
      contentTypeSlug: row.content_type_slug,
      contentData: row.content_data ?? undefined,
      contentEncrypted: row.content_encrypted ? undefined : undefined, // Don't expose raw encrypted data
      contentPreview: row.content_preview ?? undefined,
      encryptionMode: row.encryption_mode,
      encryptionMetadata: row.encryption_metadata ?? undefined,
      blobStoragePath: row.blob_storage_path ?? undefined,
      blobSizeBytes: row.blob_size_bytes ?? undefined,
      blobMimeType: row.blob_mime_type ?? undefined,
      blobChecksum: row.blob_checksum ?? undefined,
      parentId: row.parent_id ?? undefined,
      sortOrder: row.sort_order,
      visibility: row.visibility,
      metadata: row.metadata,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
      deletedAt: row.deleted_at ?? undefined,
    };
  }

  private mapContentTypeRow(row: any): ContentType {
    return {
      id: row.id,
      slug: row.slug,
      displayName: row.display_name,
      description: row.description ?? undefined,
      icon: row.icon ?? undefined,
      schema: row.schema,
      isSystem: row.is_system,
      createdBy: row.created_by ?? undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private mapVersionRow(row: ContentVersionRow): ContentVersion {
    return {
      id: row.id,
      contentId: row.content_id,
      versionNumber: row.version_number,
      contentDataSnapshot: row.content_data_snapshot ?? undefined,
      changeSummary: row.change_summary ?? undefined,
      createdBy: row.created_by ?? undefined,
      createdAt: row.created_at,
    };
  }

  private mapShareRow(row: ContentShareRow): ContentShare {
    return {
      id: row.id,
      contentId: row.content_id,
      sharedWithUserId: row.shared_with_user_id ?? undefined,
      sharedWithEmail: row.shared_with_email ?? undefined,
      sharedWithCanvasId: row.shared_with_canvas_id ?? undefined,
      permission: row.permission,
      sharedBy: row.shared_by,
      message: row.message ?? undefined,
      createdAt: row.created_at,
      expiresAt: row.expires_at ?? undefined,
      acceptedAt: row.accepted_at ?? undefined,
    };
  }

  private getDefaultContentTypes(): ContentType[] {
    return [
      { id: '1', slug: 'doc', displayName: 'Document', icon: 'file-text', schema: {}, isSystem: true, createdAt: '', updatedAt: '' },
      { id: '2', slug: 'note', displayName: 'Note', icon: 'sticky-note', schema: {}, isSystem: true, createdAt: '', updatedAt: '' },
      { id: '3', slug: 'recipe', displayName: 'Recipe', icon: 'chef-hat', schema: {}, isSystem: true, createdAt: '', updatedAt: '' },
      { id: '4', slug: 'character', displayName: 'Character', icon: 'user', schema: {}, isSystem: true, createdAt: '', updatedAt: '' },
      { id: '5', slug: 'todo', displayName: 'To-Do List', icon: 'check-square', schema: {}, isSystem: true, createdAt: '', updatedAt: '' },
    ];
  }
}

// ============================================
// Service Factory
// ============================================

const serviceCache = new Map<string, ContentVaultService>();

export function getContentVaultService(userId: string): ContentVaultService {
  let service = serviceCache.get(userId);

  if (!service) {
    service = new ContentVaultService(userId);
    serviceCache.set(userId, service);
  }

  return service;
}

export function clearContentVaultServices(): void {
  serviceCache.clear();
}
