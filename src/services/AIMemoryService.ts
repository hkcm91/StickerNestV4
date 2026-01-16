/**
 * AI Memory Service
 *
 * Manages persistent memory for AI widgets including conversation history,
 * learned facts, and preferences. Content is encrypted at rest.
 */

import { supabaseClient, isLocalDevMode } from './supabaseClient';
import { getEncryptionService, EncryptionService } from './EncryptionService';
import type {
  MemoryType,
  MemoryEntry,
  ConversationMemory,
  FactMemory,
  PreferenceMemory,
  RecallOptions,
  SearchOptions,
  MemoryStats,
  CreateMemoryInput,
  UpdateMemoryInput,
  AIMemoryRow,
  MEMORY_TYPE_METADATA,
} from '../types/ai-memory';

// ============================================
// AI Memory Service Class
// ============================================

export class AIMemoryService {
  private userId: string;
  private widgetId: string;
  private encryption: EncryptionService;
  private widgetInstanceId?: string;

  constructor(userId: string, widgetId: string, widgetInstanceId?: string) {
    this.userId = userId;
    this.widgetId = widgetId;
    this.widgetInstanceId = widgetInstanceId;
    this.encryption = getEncryptionService(userId);
  }

  // ============================================
  // Core Memory Operations
  // ============================================

  /**
   * Store a new memory
   */
  async remember(input: CreateMemoryInput): Promise<string> {
    if (isLocalDevMode || !supabaseClient) {
      // In local dev mode, return a fake ID
      return `local_${Date.now()}`;
    }

    // Encrypt content and metadata
    const encrypted = await this.encryption.encryptMemory(
      input.content,
      input.metadata
    );

    // Generate embedding for semantic search
    const embedding = await this.generateEmbedding(input.content);

    const { data, error } = await supabaseClient
      .from('ai_memory')
      .insert({
        user_id: this.userId,
        widget_id: this.widgetId,
        widget_instance_id: this.widgetInstanceId,
        type: input.type,
        content_encrypted: encrypted.content,
        metadata_encrypted: encrypted.metadata,
        importance: input.importance ?? 0.5,
        embedding,
        expires_at: input.expiresAt?.toISOString(),
      })
      .select('id')
      .single();

    if (error) {
      throw new Error(`Failed to store memory: ${error.message}`);
    }

    return data.id;
  }

  /**
   * Store multiple memories efficiently using batch embedding generation
   */
  async rememberBatch(inputs: CreateMemoryInput[]): Promise<string[]> {
    if (inputs.length === 0) {
      return [];
    }

    if (isLocalDevMode || !supabaseClient) {
      // In local dev mode, return fake IDs
      return inputs.map((_, i) => `local_${Date.now()}_${i}`);
    }

    // Generate all embeddings in a single batch request
    const contents = inputs.map((input) => input.content);
    const embeddings = await this.generateEmbeddings(contents);

    // Encrypt and prepare all rows
    const rows = await Promise.all(
      inputs.map(async (input, index) => {
        const encrypted = await this.encryption.encryptMemory(
          input.content,
          input.metadata
        );

        return {
          user_id: this.userId,
          widget_id: this.widgetId,
          widget_instance_id: this.widgetInstanceId,
          type: input.type,
          content_encrypted: encrypted.content,
          metadata_encrypted: encrypted.metadata,
          importance: input.importance ?? 0.5,
          embedding: embeddings[index],
          expires_at: input.expiresAt?.toISOString(),
        };
      })
    );

    const { data, error } = await supabaseClient
      .from('ai_memory')
      .insert(rows)
      .select('id');

    if (error) {
      throw new Error(`Failed to store memories: ${error.message}`);
    }

    return data.map((row: { id: string }) => row.id);
  }

  /**
   * Retrieve memories with optional filtering
   */
  async recall(options: RecallOptions = {}): Promise<MemoryEntry[]> {
    if (isLocalDevMode || !supabaseClient) {
      return [];
    }

    let query = supabaseClient
      .from('ai_memory')
      .select('*')
      .eq('user_id', this.userId)
      .eq('widget_id', this.widgetId)
      .or('expires_at.is.null,expires_at.gt.now()');

    if (options.type) {
      query = query.eq('type', options.type);
    }

    if (options.minImportance) {
      query = query.gte('importance', options.minImportance);
    }

    query = query
      .order('importance', { ascending: false })
      .order('last_accessed_at', { ascending: false })
      .limit(options.limit ?? 50);

    if (options.offset) {
      query = query.range(options.offset, options.offset + (options.limit ?? 50) - 1);
    }

    const { data, error } = await query;

    if (error) {
      throw new Error(`Failed to recall memories: ${error.message}`);
    }

    // Decrypt and update access counts
    const memories = await Promise.all(
      (data as AIMemoryRow[]).map(async (row) => {
        await this.updateAccessStats(row.id);
        return this.decryptRow(row);
      })
    );

    return memories;
  }

  /**
   * Semantic search for relevant memories
   */
  async search(query: string, options: SearchOptions = {}): Promise<MemoryEntry[]> {
    if (isLocalDevMode || !supabaseClient) {
      return [];
    }

    const queryEmbedding = await this.generateEmbedding(query);
    if (!queryEmbedding) {
      // Fall back to keyword search if embedding fails
      return this.keywordSearch(query, options);
    }

    const { data, error } = await supabaseClient.rpc('search_ai_memory', {
      p_user_id: this.userId,
      p_widget_id: this.widgetId,
      p_embedding: queryEmbedding,
      p_match_threshold: options.threshold ?? 0.7,
      p_match_count: options.limit ?? 10,
    });

    if (error) {
      throw new Error(`Search failed: ${error.message}`);
    }

    return Promise.all(
      (data as any[]).map((row) => this.decryptRow(row))
    );
  }

  /**
   * Keyword-based fallback search
   */
  private async keywordSearch(
    query: string,
    options: SearchOptions
  ): Promise<MemoryEntry[]> {
    // Simple recall with type filter if provided
    return this.recall({
      type: options.types?.[0],
      limit: options.limit,
    });
  }

  /**
   * Get a specific memory by ID
   */
  async get(memoryId: string): Promise<MemoryEntry | null> {
    if (isLocalDevMode || !supabaseClient) {
      return null;
    }

    const { data, error } = await supabaseClient
      .from('ai_memory')
      .select('*')
      .eq('id', memoryId)
      .eq('user_id', this.userId)
      .single();

    if (error) {
      if (error.code === 'PGRST116') {
        return null;
      }
      throw new Error(`Failed to get memory: ${error.message}`);
    }

    await this.updateAccessStats(memoryId);
    return this.decryptRow(data as AIMemoryRow);
  }

  /**
   * Update a memory
   */
  async update(memoryId: string, updates: UpdateMemoryInput): Promise<void> {
    if (isLocalDevMode || !supabaseClient) {
      return;
    }

    const updateData: Record<string, unknown> = {};

    if (updates.content !== undefined || updates.metadata !== undefined) {
      // Need to re-encrypt if content or metadata changed
      const existing = await this.get(memoryId);
      if (!existing) {
        throw new Error('Memory not found');
      }

      const newContent = updates.content ?? existing.content;
      const newMetadata = updates.metadata ?? existing.metadata;

      const encrypted = await this.encryption.encryptMemory(
        newContent,
        newMetadata
      );

      updateData.content_encrypted = encrypted.content;
      updateData.metadata_encrypted = encrypted.metadata;

      // Update embedding if content changed
      if (updates.content !== undefined) {
        updateData.embedding = await this.generateEmbedding(newContent);
      }
    }

    if (updates.importance !== undefined) {
      updateData.importance = updates.importance;
    }

    if (updates.expiresAt !== undefined) {
      updateData.expires_at = updates.expiresAt?.toISOString() ?? null;
    }

    const { error } = await supabaseClient
      .from('ai_memory')
      .update(updateData)
      .eq('id', memoryId)
      .eq('user_id', this.userId);

    if (error) {
      throw new Error(`Failed to update memory: ${error.message}`);
    }
  }

  /**
   * Delete a specific memory
   */
  async forget(memoryId: string): Promise<void> {
    if (isLocalDevMode || !supabaseClient) {
      return;
    }

    const { error } = await supabaseClient
      .from('ai_memory')
      .delete()
      .eq('id', memoryId)
      .eq('user_id', this.userId);

    if (error) {
      throw new Error(`Failed to forget memory: ${error.message}`);
    }
  }

  /**
   * Delete all memories for this widget
   */
  async forgetAll(): Promise<void> {
    if (isLocalDevMode || !supabaseClient) {
      return;
    }

    const { error } = await supabaseClient
      .from('ai_memory')
      .delete()
      .eq('user_id', this.userId)
      .eq('widget_id', this.widgetId);

    if (error) {
      throw new Error(`Failed to forget all memories: ${error.message}`);
    }
  }

  /**
   * Update memory importance
   */
  async updateImportance(memoryId: string, importance: number): Promise<void> {
    if (importance < 0 || importance > 1) {
      throw new Error('Importance must be between 0 and 1');
    }

    await this.update(memoryId, { importance });
  }

  // ============================================
  // Conversation Memory Helpers
  // ============================================

  /**
   * Store a conversation turn
   */
  async addConversationTurn(
    role: 'user' | 'assistant',
    content: string,
    sessionId: string,
    turnIndex: number
  ): Promise<string> {
    return this.remember({
      type: 'conversation',
      content,
      metadata: { role, sessionId, turnIndex },
      importance: 0.5,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days
    });
  }

  /**
   * Get recent conversation history
   */
  async getConversationHistory(
    sessionId?: string,
    limit: number = 20
  ): Promise<ConversationMemory[]> {
    const memories = (await this.recall({
      type: 'conversation',
      limit: limit * 2, // Fetch more to filter
    })) as ConversationMemory[];

    let filtered = memories;
    if (sessionId) {
      filtered = memories.filter((m) => m.metadata.sessionId === sessionId);
    }

    return filtered
      .sort((a, b) => a.metadata.turnIndex - b.metadata.turnIndex)
      .slice(0, limit);
  }

  // ============================================
  // Fact Memory Helpers
  // ============================================

  /**
   * Store a learned fact
   */
  async learnFact(
    content: string,
    subject: string,
    confidence: number = 0.8,
    source: 'stated' | 'inferred' = 'stated'
  ): Promise<string> {
    return this.remember({
      type: 'fact',
      content,
      metadata: { subject, confidence, source },
      importance: confidence,
    });
  }

  /**
   * Get facts about a subject
   */
  async getFactsAbout(subject: string): Promise<FactMemory[]> {
    const allFacts = (await this.recall({
      type: 'fact',
      limit: 100,
    })) as FactMemory[];

    return allFacts.filter(
      (f) =>
        f.metadata.subject.toLowerCase().includes(subject.toLowerCase()) ||
        f.content.toLowerCase().includes(subject.toLowerCase())
    );
  }

  // ============================================
  // Preference Memory Helpers
  // ============================================

  /**
   * Store a user preference
   */
  async learnPreference(
    content: string,
    category: string,
    strength: number = 0.7
  ): Promise<string> {
    return this.remember({
      type: 'preference',
      content,
      metadata: { category, strength },
      importance: strength,
    });
  }

  /**
   * Get preferences by category
   */
  async getPreferences(category?: string): Promise<PreferenceMemory[]> {
    const allPrefs = (await this.recall({
      type: 'preference',
      limit: 100,
    })) as PreferenceMemory[];

    if (category) {
      return allPrefs.filter((p) => p.metadata.category === category);
    }

    return allPrefs;
  }

  // ============================================
  // Statistics
  // ============================================

  /**
   * Get memory statistics
   */
  async getStats(): Promise<MemoryStats> {
    if (isLocalDevMode || !supabaseClient) {
      return {
        totalMemories: 0,
        byType: {
          conversation: 0,
          fact: 0,
          preference: 0,
          context: 0,
          task: 0,
          relationship: 0,
        },
        avgImportance: 0,
      };
    }

    const { data, error } = await supabaseClient.rpc('get_ai_memory_stats', {
      p_user_id: this.userId,
      p_widget_id: this.widgetId,
    });

    if (error || !data || data.length === 0) {
      return {
        totalMemories: 0,
        byType: {
          conversation: 0,
          fact: 0,
          preference: 0,
          context: 0,
          task: 0,
          relationship: 0,
        },
        avgImportance: 0,
      };
    }

    const row = data[0];
    return {
      totalMemories: Number(row.total_memories),
      byType: row.total_by_type ?? {
        conversation: 0,
        fact: 0,
        preference: 0,
        context: 0,
        task: 0,
        relationship: 0,
      },
      avgImportance: row.avg_importance ?? 0,
      oldestMemory: row.oldest_memory ? new Date(row.oldest_memory) : undefined,
      newestMemory: row.newest_memory ? new Date(row.newest_memory) : undefined,
    };
  }

  // ============================================
  // Private Helpers
  // ============================================

  /**
   * Decrypt a database row to MemoryEntry
   */
  private async decryptRow(row: AIMemoryRow): Promise<MemoryEntry> {
    const decrypted = await this.encryption.decryptMemory(
      row.content_encrypted,
      row.metadata_encrypted
    );

    return {
      id: row.id,
      type: row.type as MemoryType,
      content: decrypted.content,
      metadata: decrypted.metadata,
      importance: row.importance,
      accessCount: row.access_count,
      lastAccessedAt: new Date(row.last_accessed_at),
      createdAt: new Date(row.created_at),
      expiresAt: row.expires_at ? new Date(row.expires_at) : undefined,
    };
  }

  /**
   * Update access statistics for a memory
   */
  private async updateAccessStats(memoryId: string): Promise<void> {
    if (isLocalDevMode || !supabaseClient) {
      return;
    }

    await supabaseClient.rpc('increment_memory_access', {
      p_memory_id: memoryId,
    });
  }

  /**
   * Generate embedding for semantic search
   */
  private async generateEmbedding(text: string): Promise<number[] | null> {
    try {
      const response = await fetch('/api/embeddings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });

      if (!response.ok) {
        console.warn('Embedding generation failed:', response.statusText);
        return null;
      }

      const { embedding } = await response.json();
      return embedding;
    } catch (error) {
      // Embeddings endpoint not available
      console.warn('Embeddings endpoint unavailable:', error);
      return null;
    }
  }

  /**
   * Generate embeddings for multiple texts in a single batch request
   * More efficient than calling generateEmbedding multiple times
   */
  private async generateEmbeddings(texts: string[]): Promise<(number[] | null)[]> {
    if (texts.length === 0) {
      return [];
    }

    // For single text, use the simpler method
    if (texts.length === 1) {
      const embedding = await this.generateEmbedding(texts[0]);
      return [embedding];
    }

    try {
      const response = await fetch('/api/embeddings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ texts }),
      });

      if (!response.ok) {
        console.warn('Batch embedding generation failed:', response.statusText);
        // Fall back to individual requests
        return Promise.all(texts.map((text) => this.generateEmbedding(text)));
      }

      const { embeddings } = await response.json();
      return embeddings;
    } catch (error) {
      console.warn('Batch embeddings request failed:', error);
      // Fall back to individual requests
      return Promise.all(texts.map((text) => this.generateEmbedding(text)));
    }
  }

  /**
   * Prune old/unimportant memories
   */
  async prune(maxMemories: number = 1000): Promise<number> {
    if (isLocalDevMode || !supabaseClient) {
      return 0;
    }

    const { data, error } = await supabaseClient.rpc('prune_ai_memory', {
      p_user_id: this.userId,
      p_widget_id: this.widgetId,
      p_max_memories: maxMemories,
    });

    if (error) {
      throw new Error(`Failed to prune memories: ${error.message}`);
    }

    return data ?? 0;
  }
}

// ============================================
// Service Factory
// ============================================

const serviceCache = new Map<string, AIMemoryService>();

export function getAIMemoryService(
  userId: string,
  widgetId: string,
  widgetInstanceId?: string
): AIMemoryService {
  const cacheKey = `${userId}:${widgetId}:${widgetInstanceId ?? 'default'}`;
  let service = serviceCache.get(cacheKey);

  if (!service) {
    service = new AIMemoryService(userId, widgetId, widgetInstanceId);
    serviceCache.set(cacheKey, service);
  }

  return service;
}

/**
 * Clear all cached services
 */
export function clearAIMemoryServices(): void {
  serviceCache.clear();
}
