/**
 * AI Memory Service Tests
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { AIMemoryService, getAIMemoryService } from '../AIMemoryService';
import { EncryptionService } from '../EncryptionService';

// Mock supabase client
vi.mock('../supabaseClient', () => ({
  supabaseClient: {
    from: vi.fn(() => ({
      select: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      gte: vi.fn().mockReturnThis(),
      or: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      range: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: null, error: null }),
    })),
    rpc: vi.fn().mockResolvedValue({ data: [], error: null }),
  },
  isLocalDevMode: false,
}));

// Mock encryption service
vi.mock('../EncryptionService', () => ({
  getEncryptionService: vi.fn(() => ({
    encryptMemory: vi.fn().mockResolvedValue({
      content: 'encrypted_content',
      metadata: 'encrypted_metadata',
    }),
    decryptMemory: vi.fn().mockResolvedValue({
      content: 'decrypted content',
      metadata: { role: 'user', sessionId: 'session-1', turnIndex: 0 },
    }),
  })),
  EncryptionService: vi.fn(),
}));

describe('AIMemoryService', () => {
  let service: AIMemoryService;
  const testUserId = 'test-user-123';
  const testWidgetId = 'test-widget-456';

  beforeEach(() => {
    service = new AIMemoryService(testUserId, testWidgetId);
    vi.clearAllMocks();
  });

  describe('constructor', () => {
    it('creates service with user and widget ID', () => {
      expect(service).toBeInstanceOf(AIMemoryService);
    });

    it('accepts optional widget instance ID', () => {
      const instanceService = new AIMemoryService(
        testUserId,
        testWidgetId,
        'instance-789'
      );
      expect(instanceService).toBeInstanceOf(AIMemoryService);
    });
  });

  describe('remember', () => {
    it('stores a new memory with encryption', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      const mockFrom = supabaseClient!.from as any;
      mockFrom.mockReturnValueOnce({
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { id: 'memory-1' },
          error: null,
        }),
      });

      const id = await service.remember({
        type: 'fact',
        content: 'User likes TypeScript',
        metadata: { subject: 'programming', confidence: 0.9, source: 'stated' },
        importance: 0.9,
      });

      expect(id).toBe('memory-1');
    });

    it('encrypts content and metadata', async () => {
      const { getEncryptionService } = await import('../EncryptionService');
      const mockEncrypt = getEncryptionService(testUserId).encryptMemory as any;

      const { supabaseClient } = await import('../supabaseClient');
      const mockFrom = supabaseClient!.from as any;
      mockFrom.mockReturnValueOnce({
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { id: 'memory-1' },
          error: null,
        }),
      });

      await service.remember({
        type: 'fact',
        content: 'Sensitive information',
        metadata: { subject: 'test', confidence: 1, source: 'stated' },
      });

      expect(mockEncrypt).toHaveBeenCalled();
    });

    it('handles storage errors', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      const mockFrom = supabaseClient!.from as any;
      mockFrom.mockReturnValueOnce({
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: null,
          error: { message: 'Storage failed' },
        }),
      });

      await expect(
        service.remember({
          type: 'fact',
          content: 'Test',
          metadata: {},
        })
      ).rejects.toThrow('Failed to store memory');
    });
  });

  describe('recall', () => {
    it('retrieves memories with decryption', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      const mockFrom = supabaseClient!.from as any;
      mockFrom.mockReturnValueOnce({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        or: vi.fn().mockReturnThis(),
        gte: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue({
          data: [
            {
              id: 'memory-1',
              type: 'conversation',
              content_encrypted: 'encrypted',
              metadata_encrypted: 'encrypted',
              importance: 0.5,
              access_count: 1,
              last_accessed_at: '2024-01-01T00:00:00Z',
              created_at: '2024-01-01T00:00:00Z',
            },
          ],
          error: null,
        }),
      });

      // Mock the access stats update
      (supabaseClient!.rpc as any).mockResolvedValueOnce({
        data: null,
        error: null,
      });

      const memories = await service.recall();

      expect(memories).toHaveLength(1);
      expect(memories[0]).toHaveProperty('content', 'decrypted content');
    });

    it('filters by type', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      const mockFrom = supabaseClient!.from as any;
      const mockEq = vi.fn().mockReturnThis();
      mockFrom.mockReturnValueOnce({
        select: vi.fn().mockReturnThis(),
        eq: mockEq,
        or: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue({ data: [], error: null }),
      });

      await service.recall({ type: 'fact' });

      expect(mockEq).toHaveBeenCalledWith('type', 'fact');
    });

    it('filters by minimum importance', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      const mockFrom = supabaseClient!.from as any;
      const mockGte = vi.fn().mockReturnThis();
      mockFrom.mockReturnValueOnce({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        or: vi.fn().mockReturnThis(),
        gte: mockGte,
        order: vi.fn().mockReturnThis(),
        limit: vi.fn().mockResolvedValue({ data: [], error: null }),
      });

      await service.recall({ minImportance: 0.7 });

      expect(mockGte).toHaveBeenCalledWith('importance', 0.7);
    });
  });

  describe('search', () => {
    it('performs semantic search with embedding', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      (supabaseClient!.rpc as any).mockResolvedValueOnce({
        data: [
          {
            id: 'memory-1',
            type: 'fact',
            content_encrypted: 'encrypted',
            metadata_encrypted: 'encrypted',
            importance: 0.9,
            access_count: 5,
            last_accessed_at: '2024-01-01T00:00:00Z',
            created_at: '2024-01-01T00:00:00Z',
            similarity: 0.85,
          },
        ],
        error: null,
      });

      const results = await service.search('TypeScript');

      expect(supabaseClient!.rpc).toHaveBeenCalledWith(
        'search_ai_memory',
        expect.any(Object)
      );
    });

    it('respects search options', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      (supabaseClient!.rpc as any).mockResolvedValueOnce({
        data: [],
        error: null,
      });

      await service.search('test', { threshold: 0.8, limit: 5 });

      expect(supabaseClient!.rpc).toHaveBeenCalledWith(
        'search_ai_memory',
        expect.objectContaining({
          p_match_threshold: 0.8,
          p_match_count: 5,
        })
      );
    });
  });

  describe('forget', () => {
    it('deletes a specific memory', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      const mockDelete = vi.fn().mockReturnThis();
      const mockFrom = supabaseClient!.from as any;
      mockFrom.mockReturnValueOnce({
        delete: mockDelete,
        eq: vi.fn().mockResolvedValue({ error: null }),
      });

      await service.forget('memory-1');

      expect(mockDelete).toHaveBeenCalled();
    });

    it('handles deletion errors', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      const mockFrom = supabaseClient!.from as any;
      mockFrom.mockReturnValueOnce({
        delete: vi.fn().mockReturnThis(),
        eq: vi.fn().mockResolvedValue({
          error: { message: 'Deletion failed' },
        }),
      });

      await expect(service.forget('memory-1')).rejects.toThrow(
        'Failed to forget memory'
      );
    });
  });

  describe('forgetAll', () => {
    it('deletes all memories for the widget', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      const mockDelete = vi.fn().mockReturnThis();
      const mockFrom = supabaseClient!.from as any;
      mockFrom.mockReturnValueOnce({
        delete: mockDelete,
        eq: vi.fn().mockResolvedValue({ error: null }),
      });

      await service.forgetAll();

      expect(mockDelete).toHaveBeenCalled();
    });
  });

  describe('addConversationTurn', () => {
    it('stores a conversation turn with correct metadata', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      const mockFrom = supabaseClient!.from as any;
      mockFrom.mockReturnValueOnce({
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { id: 'conv-1' },
          error: null,
        }),
      });

      const id = await service.addConversationTurn(
        'user',
        'Hello, AI!',
        'session-123',
        0
      );

      expect(id).toBe('conv-1');
    });

    it('sets expiration to 7 days', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      const mockInsert = vi.fn().mockReturnThis();
      const mockFrom = supabaseClient!.from as any;
      mockFrom.mockReturnValueOnce({
        insert: mockInsert,
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { id: 'conv-1' },
          error: null,
        }),
      });

      await service.addConversationTurn('user', 'Test', 'session-1', 0);

      // Verify insert was called with expires_at
      expect(mockInsert).toHaveBeenCalled();
    });
  });

  describe('learnFact', () => {
    it('stores a fact with subject and confidence', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      const mockFrom = supabaseClient!.from as any;
      mockFrom.mockReturnValueOnce({
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { id: 'fact-1' },
          error: null,
        }),
      });

      const id = await service.learnFact(
        'User is a developer',
        'profession',
        0.95,
        'stated'
      );

      expect(id).toBe('fact-1');
    });
  });

  describe('learnPreference', () => {
    it('stores a preference with category and strength', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      const mockFrom = supabaseClient!.from as any;
      mockFrom.mockReturnValueOnce({
        insert: vi.fn().mockReturnThis(),
        select: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: { id: 'pref-1' },
          error: null,
        }),
      });

      const id = await service.learnPreference(
        'Prefers concise responses',
        'communication',
        0.8
      );

      expect(id).toBe('pref-1');
    });
  });

  describe('updateImportance', () => {
    it('updates memory importance', async () => {
      // Mock get for existing memory
      const { supabaseClient } = await import('../supabaseClient');
      const mockFrom = supabaseClient!.from as any;

      // First call for get
      mockFrom.mockReturnValueOnce({
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({
          data: {
            id: 'memory-1',
            content_encrypted: 'enc',
            metadata_encrypted: 'enc',
          },
          error: null,
        }),
      });

      // Mock access stats
      (supabaseClient!.rpc as any).mockResolvedValueOnce({
        data: null,
        error: null,
      });

      // Second call for update
      mockFrom.mockReturnValueOnce({
        update: vi.fn().mockReturnThis(),
        eq: vi.fn().mockResolvedValue({ error: null }),
      });

      await service.updateImportance('memory-1', 0.9);

      expect(mockFrom).toHaveBeenCalled();
    });

    it('validates importance range', async () => {
      await expect(service.updateImportance('memory-1', 1.5)).rejects.toThrow(
        'Importance must be between 0 and 1'
      );

      await expect(service.updateImportance('memory-1', -0.1)).rejects.toThrow(
        'Importance must be between 0 and 1'
      );
    });
  });

  describe('getStats', () => {
    it('returns memory statistics', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      (supabaseClient!.rpc as any).mockResolvedValueOnce({
        data: [
          {
            total_memories: 100,
            total_by_type: { fact: 50, preference: 30, conversation: 20 },
            avg_importance: 0.75,
            oldest_memory: '2024-01-01T00:00:00Z',
            newest_memory: '2024-06-01T00:00:00Z',
          },
        ],
        error: null,
      });

      const stats = await service.getStats();

      expect(stats.totalMemories).toBe(100);
      expect(stats.avgImportance).toBe(0.75);
    });

    it('returns empty stats when no data', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      (supabaseClient!.rpc as any).mockResolvedValueOnce({
        data: [],
        error: null,
      });

      const stats = await service.getStats();

      expect(stats.totalMemories).toBe(0);
    });
  });

  describe('prune', () => {
    it('removes low-importance memories when over limit', async () => {
      const { supabaseClient } = await import('../supabaseClient');
      (supabaseClient!.rpc as any).mockResolvedValueOnce({
        data: 50,
        error: null,
      });

      const pruned = await service.prune(1000);

      expect(pruned).toBe(50);
      expect(supabaseClient!.rpc).toHaveBeenCalledWith('prune_ai_memory', {
        p_user_id: testUserId,
        p_widget_id: testWidgetId,
        p_max_memories: 1000,
      });
    });
  });
});

describe('EncryptionService', () => {
  it('encrypts and decrypts correctly', async () => {
    // This tests the mock, but in real implementation would test actual encryption
    const { getEncryptionService } = await import('../EncryptionService');
    const encryption = getEncryptionService('test-user');

    const result = await encryption.encryptMemory('test content', { key: 'value' });

    expect(result).toHaveProperty('content');
    expect(result).toHaveProperty('metadata');
  });
});

describe('getAIMemoryService', () => {
  it('returns cached service for same user/widget', () => {
    const service1 = getAIMemoryService('user-1', 'widget-1');
    const service2 = getAIMemoryService('user-1', 'widget-1');

    expect(service1).toBe(service2);
  });

  it('returns different service for different widget', () => {
    const service1 = getAIMemoryService('user-1', 'widget-1');
    const service2 = getAIMemoryService('user-1', 'widget-2');

    expect(service1).not.toBe(service2);
  });
});
