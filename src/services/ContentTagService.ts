/**
 * Content Tag Service
 *
 * Manages hierarchical tags for the Content Vault system.
 * Supports nested tag paths like "recipes/desserts/cakes".
 */

import { supabaseClient, isLocalDevMode } from './supabaseClient';
import type {
  ContentTag,
  ContentTagRow,
  CreateTagInput,
  UpdateTagInput,
  contentTagFromRow,
  generateSlug,
} from '../types/content-vault';

// ============================================
// Service Class
// ============================================

export class ContentTagService {
  private userId: string;

  constructor(userId: string) {
    this.userId = userId;
  }

  // ============================================
  // CRUD Operations
  // ============================================

  async listTags(): Promise<ContentTag[]> {
    if (isLocalDevMode || !supabaseClient) {
      return Array.from(this.localTags.values());
    }

    const { data, error } = await supabaseClient
      .from('content_tags')
      .select('*')
      .eq('user_id', this.userId)
      .order('name');

    if (error) {
      console.error('Failed to fetch tags:', error);
      throw new Error('Failed to fetch tags');
    }

    const tags = (data || []).map(this.mapTagRow);

    // Compute paths for hierarchical tags
    return this.computeTagPaths(tags);
  }

  async getTag(id: string): Promise<ContentTag | null> {
    if (isLocalDevMode || !supabaseClient) {
      return this.localTags.get(id) || null;
    }

    const { data, error } = await supabaseClient
      .from('content_tags')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null;
      console.error('Failed to get tag:', error);
      throw new Error('Failed to get tag');
    }

    return this.mapTagRow(data);
  }

  async getTagBySlug(slug: string): Promise<ContentTag | null> {
    if (isLocalDevMode || !supabaseClient) {
      return Array.from(this.localTags.values()).find(t => t.slug === slug) || null;
    }

    const { data, error } = await supabaseClient
      .from('content_tags')
      .select('*')
      .eq('user_id', this.userId)
      .eq('slug', slug)
      .single();

    if (error) {
      if (error.code === 'PGRST116') return null;
      console.error('Failed to get tag by slug:', error);
      throw new Error('Failed to get tag');
    }

    return this.mapTagRow(data);
  }

  async createTag(input: CreateTagInput): Promise<ContentTag> {
    const slug = input.slug || this.generateSlug(input.name);

    if (isLocalDevMode || !supabaseClient) {
      return this.createLocalTag(input, slug);
    }

    const { data, error } = await supabaseClient
      .from('content_tags')
      .insert({
        user_id: this.userId,
        name: input.name,
        slug,
        color: input.color,
        icon: input.icon,
        parent_id: input.parentId,
        description: input.description,
      })
      .select()
      .single();

    if (error) {
      console.error('Failed to create tag:', error);
      throw new Error('Failed to create tag');
    }

    return this.mapTagRow(data);
  }

  async updateTag(id: string, updates: UpdateTagInput): Promise<ContentTag> {
    if (isLocalDevMode || !supabaseClient) {
      return this.updateLocalTag(id, updates);
    }

    const updateData: Partial<ContentTagRow> = {};

    if (updates.name !== undefined) updateData.name = updates.name;
    if (updates.slug !== undefined) updateData.slug = updates.slug;
    if (updates.color !== undefined) updateData.color = updates.color;
    if (updates.icon !== undefined) updateData.icon = updates.icon;
    if (updates.parentId !== undefined) updateData.parent_id = updates.parentId;
    if (updates.description !== undefined) updateData.description = updates.description;

    const { data, error } = await supabaseClient
      .from('content_tags')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      console.error('Failed to update tag:', error);
      throw new Error('Failed to update tag');
    }

    return this.mapTagRow(data);
  }

  async deleteTag(id: string): Promise<void> {
    if (isLocalDevMode || !supabaseClient) {
      this.localTags.delete(id);
      return;
    }

    const { error } = await supabaseClient
      .from('content_tags')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Failed to delete tag:', error);
      throw new Error('Failed to delete tag');
    }
  }

  // ============================================
  // Hierarchy Operations
  // ============================================

  async getTagChildren(parentId: string): Promise<ContentTag[]> {
    if (isLocalDevMode || !supabaseClient) {
      return Array.from(this.localTags.values()).filter(t => t.parentId === parentId);
    }

    const { data, error } = await supabaseClient
      .from('content_tags')
      .select('*')
      .eq('parent_id', parentId)
      .order('name');

    if (error) {
      console.error('Failed to fetch tag children:', error);
      throw new Error('Failed to fetch tag children');
    }

    return (data || []).map(this.mapTagRow);
  }

  async getRootTags(): Promise<ContentTag[]> {
    if (isLocalDevMode || !supabaseClient) {
      return Array.from(this.localTags.values()).filter(t => !t.parentId);
    }

    const { data, error } = await supabaseClient
      .from('content_tags')
      .select('*')
      .eq('user_id', this.userId)
      .is('parent_id', null)
      .order('name');

    if (error) {
      console.error('Failed to fetch root tags:', error);
      throw new Error('Failed to fetch root tags');
    }

    return (data || []).map(this.mapTagRow);
  }

  async getTagPath(tagId: string): Promise<string> {
    if (isLocalDevMode || !supabaseClient) {
      return this.computeLocalTagPath(tagId);
    }

    const { data, error } = await supabaseClient
      .rpc('get_tag_path', { p_tag_id: tagId });

    if (error) {
      console.error('Failed to get tag path:', error);
      return '';
    }

    return data || '';
  }

  async getTagsByPath(pathPrefix: string): Promise<ContentTag[]> {
    const allTags = await this.listTags();
    return allTags.filter(t => t.path?.startsWith(pathPrefix));
  }

  // ============================================
  // Bulk Operations
  // ============================================

  async createTagsFromPath(path: string): Promise<ContentTag> {
    const parts = path.split('/').filter(Boolean);
    let parentId: string | undefined;
    let lastTag: ContentTag | null = null;

    for (const part of parts) {
      const slug = this.generateSlug(part);

      // Check if tag exists at this level
      const existing = await this.findTagBySlugAndParent(slug, parentId);

      if (existing) {
        lastTag = existing;
        parentId = existing.id;
      } else {
        // Create new tag
        lastTag = await this.createTag({
          name: part,
          slug,
          parentId,
        });
        parentId = lastTag.id;
      }
    }

    if (!lastTag) {
      throw new Error('Failed to create tags from path');
    }

    return lastTag;
  }

  private async findTagBySlugAndParent(slug: string, parentId?: string): Promise<ContentTag | null> {
    if (isLocalDevMode || !supabaseClient) {
      return Array.from(this.localTags.values())
        .find(t => t.slug === slug && t.parentId === parentId) || null;
    }

    let query = supabaseClient
      .from('content_tags')
      .select('*')
      .eq('user_id', this.userId)
      .eq('slug', slug);

    if (parentId) {
      query = query.eq('parent_id', parentId);
    } else {
      query = query.is('parent_id', null);
    }

    const { data, error } = await query.single();

    if (error) {
      if (error.code === 'PGRST116') return null;
      throw error;
    }

    return this.mapTagRow(data);
  }

  // ============================================
  // Tagging Content
  // ============================================

  async getTagsForContent(contentId: string): Promise<ContentTag[]> {
    if (isLocalDevMode || !supabaseClient) {
      return [];
    }

    const { data, error } = await supabaseClient
      .from('content_item_tags')
      .select('content_tags(*)')
      .eq('content_id', contentId);

    if (error) {
      console.error('Failed to get content tags:', error);
      throw new Error('Failed to get content tags');
    }

    return (data || [])
      .filter(row => row.content_tags)
      .map(row => this.mapTagRow(row.content_tags));
  }

  async getContentByTag(tagId: string): Promise<string[]> {
    if (isLocalDevMode || !supabaseClient) {
      return [];
    }

    const { data, error } = await supabaseClient
      .from('content_item_tags')
      .select('content_id')
      .eq('tag_id', tagId);

    if (error) {
      console.error('Failed to get tagged content:', error);
      throw new Error('Failed to get tagged content');
    }

    return (data || []).map(row => row.content_id);
  }

  async getContentByTagPath(pathPrefix: string): Promise<string[]> {
    const tags = await this.getTagsByPath(pathPrefix);
    const tagIds = tags.map(t => t.id);

    if (tagIds.length === 0) return [];

    if (isLocalDevMode || !supabaseClient) {
      return [];
    }

    const { data, error } = await supabaseClient
      .from('content_item_tags')
      .select('content_id')
      .in('tag_id', tagIds);

    if (error) {
      console.error('Failed to get content by tag path:', error);
      throw new Error('Failed to get content by tag path');
    }

    // Return unique content IDs
    return [...new Set((data || []).map(row => row.content_id))];
  }

  // ============================================
  // Local Storage (Dev Mode)
  // ============================================

  private localTags: Map<string, ContentTag> = new Map();

  private createLocalTag(input: CreateTagInput, slug: string): ContentTag {
    const id = crypto.randomUUID();
    const tag: ContentTag = {
      id,
      userId: this.userId,
      name: input.name,
      slug,
      color: input.color,
      icon: input.icon,
      parentId: input.parentId,
      description: input.description,
      createdAt: new Date().toISOString(),
    };
    this.localTags.set(id, tag);
    return tag;
  }

  private updateLocalTag(id: string, updates: UpdateTagInput): ContentTag {
    const tag = this.localTags.get(id);
    if (!tag) {
      throw new Error('Tag not found');
    }
    const updated: ContentTag = { ...tag, ...updates };
    this.localTags.set(id, updated);
    return updated;
  }

  private computeLocalTagPath(tagId: string): string {
    const parts: string[] = [];
    let currentId: string | undefined = tagId;

    while (currentId) {
      const tag = this.localTags.get(currentId);
      if (!tag) break;
      parts.unshift(tag.name);
      currentId = tag.parentId;
    }

    return parts.join('/');
  }

  // ============================================
  // Helpers
  // ============================================

  private mapTagRow(row: any): ContentTag {
    return {
      id: row.id,
      userId: row.user_id,
      name: row.name,
      slug: row.slug,
      color: row.color ?? undefined,
      icon: row.icon ?? undefined,
      parentId: row.parent_id ?? undefined,
      description: row.description ?? undefined,
      createdAt: row.created_at,
    };
  }

  private computeTagPaths(tags: ContentTag[]): ContentTag[] {
    const tagMap = new Map(tags.map(t => [t.id, t]));

    const getPath = (tag: ContentTag): string => {
      const parts: string[] = [];
      let current: ContentTag | undefined = tag;

      while (current) {
        parts.unshift(current.name);
        current = current.parentId ? tagMap.get(current.parentId) : undefined;
      }

      return parts.join('/');
    };

    return tags.map(tag => ({
      ...tag,
      path: getPath(tag),
    }));
  }

  private generateSlug(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  }
}

// ============================================
// Service Factory
// ============================================

const serviceCache = new Map<string, ContentTagService>();

export function getContentTagService(userId: string): ContentTagService {
  let service = serviceCache.get(userId);

  if (!service) {
    service = new ContentTagService(userId);
    serviceCache.set(userId, service);
  }

  return service;
}

export function clearContentTagServices(): void {
  serviceCache.clear();
}
