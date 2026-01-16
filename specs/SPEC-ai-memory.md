# SPEC: AI Memory System

## Overview
A persistent memory system for AI widgets that stores conversation history, learned facts, and context across sessions. Stored in Supabase with encryption at rest.

## Requirements Summary
- **Storage**: Supabase with encryption at rest
- **Scope**: Per-user, per-AI-widget
- **User Control**: Users can view and delete their AI's memory

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    AI MEMORY FLOW                            │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  AI Widget              Memory Service           Supabase    │
│  ┌─────────────┐       ┌─────────────┐       ┌───────────┐  │
│  │  AI Widget  │──────▶│   Memory    │──────▶│ ai_memory │  │
│  │  (runtime)  │◀──────│   Service   │◀──────│  (table)  │  │
│  └─────────────┘       └──────┬──────┘       └───────────┘  │
│                               │                              │
│                               ▼                              │
│                        ┌─────────────┐                       │
│                        │  Encryption │                       │
│                        │   Service   │                       │
│                        └─────────────┘                       │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

---

## Memory Types

```typescript
// src/types/ai-memory.ts

export type MemoryType =
  | 'conversation'     // Chat history
  | 'fact'             // Learned facts about user/world
  | 'preference'       // User preferences the AI learned
  | 'context'          // Contextual information
  | 'task'             // Ongoing tasks/reminders
  | 'relationship';    // Relationships between entities

export interface MemoryEntry {
  id: string;
  type: MemoryType;
  content: string;                    // The actual memory content
  metadata: Record<string, unknown>;  // Type-specific metadata
  embedding?: number[];               // Vector embedding for semantic search
  importance: number;                 // 0-1, for memory pruning
  accessCount: number;                // How often retrieved
  lastAccessedAt: Date;
  createdAt: Date;
  expiresAt?: Date;                   // Optional TTL
}

export interface ConversationMemory extends MemoryEntry {
  type: 'conversation';
  metadata: {
    role: 'user' | 'assistant';
    turnIndex: number;
    sessionId: string;
  };
}

export interface FactMemory extends MemoryEntry {
  type: 'fact';
  metadata: {
    subject: string;        // What/who the fact is about
    confidence: number;     // How confident the AI is (0-1)
    source: 'stated' | 'inferred';
  };
}

export interface PreferenceMemory extends MemoryEntry {
  type: 'preference';
  metadata: {
    category: string;       // e.g., 'communication', 'topics', 'style'
    strength: number;       // How strongly held (0-1)
  };
}
```

---

## Database Schema

```sql
-- AI Memory storage
CREATE TABLE ai_memory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  widget_id TEXT NOT NULL,            -- Which AI widget owns this memory
  widget_instance_id UUID,            -- Optional: specific instance

  -- Memory content (encrypted)
  type TEXT NOT NULL,
  content_encrypted TEXT NOT NULL,    -- Encrypted content
  metadata_encrypted TEXT NOT NULL,   -- Encrypted metadata

  -- Unencrypted fields for querying
  importance REAL NOT NULL DEFAULT 0.5,
  access_count INTEGER NOT NULL DEFAULT 0,
  last_accessed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ,

  -- Vector embedding for semantic search (optional)
  embedding vector(1536),             -- OpenAI ada-002 dimensions

  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX idx_ai_memory_user_widget ON ai_memory(user_id, widget_id);
CREATE INDEX idx_ai_memory_importance ON ai_memory(user_id, widget_id, importance DESC);
CREATE INDEX idx_ai_memory_expires ON ai_memory(expires_at) WHERE expires_at IS NOT NULL;

-- Vector similarity search (requires pgvector extension)
CREATE INDEX idx_ai_memory_embedding ON ai_memory
  USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);

-- RLS
ALTER TABLE ai_memory ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own AI memory"
  ON ai_memory FOR ALL
  USING (auth.uid() = user_id);

-- Function to clean up expired memories
CREATE OR REPLACE FUNCTION cleanup_expired_ai_memory()
RETURNS void AS $$
BEGIN
  DELETE FROM ai_memory WHERE expires_at < now();
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

---

## Memory Service

```typescript
// src/services/AIMemoryService.ts

export class AIMemoryService {
  private userId: string;
  private widgetId: string;
  private encryptionKey: CryptoKey;

  constructor(userId: string, widgetId: string) {
    this.userId = userId;
    this.widgetId = widgetId;
  }

  // === INITIALIZATION ===

  async initialize(): Promise<void> {
    // Get or create user's encryption key
    this.encryptionKey = await this.getEncryptionKey();
  }

  private async getEncryptionKey(): Promise<CryptoKey> {
    // Key is derived from user's auth token + widget ID
    // Stored in user's secure profile, not in memory table
    const { data } = await supabase
      .from('user_encryption_keys')
      .select('key_material')
      .eq('user_id', this.userId)
      .single();

    if (data) {
      return await crypto.subtle.importKey(
        'raw',
        base64ToArrayBuffer(data.key_material),
        { name: 'AES-GCM' },
        false,
        ['encrypt', 'decrypt']
      );
    }

    // Generate new key for user
    const newKey = await crypto.subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );

    const exported = await crypto.subtle.exportKey('raw', newKey);
    await supabase.from('user_encryption_keys').insert({
      user_id: this.userId,
      key_material: arrayBufferToBase64(exported),
    });

    return newKey;
  }

  // === MEMORY OPERATIONS ===

  /**
   * Store a new memory
   */
  async remember(memory: Omit<MemoryEntry, 'id' | 'accessCount' | 'lastAccessedAt' | 'createdAt'>): Promise<string> {
    const encrypted = await this.encrypt({
      content: memory.content,
      metadata: memory.metadata,
    });

    // Generate embedding for semantic search
    const embedding = await this.generateEmbedding(memory.content);

    const { data, error } = await supabase
      .from('ai_memory')
      .insert({
        user_id: this.userId,
        widget_id: this.widgetId,
        type: memory.type,
        content_encrypted: encrypted.content,
        metadata_encrypted: encrypted.metadata,
        importance: memory.importance,
        embedding,
        expires_at: memory.expiresAt?.toISOString(),
      })
      .select('id')
      .single();

    if (error) throw error;
    return data.id;
  }

  /**
   * Retrieve memories by type
   */
  async recall(
    options: RecallOptions = {}
  ): Promise<MemoryEntry[]> {
    let query = supabase
      .from('ai_memory')
      .select('*')
      .eq('user_id', this.userId)
      .eq('widget_id', this.widgetId);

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

    const { data, error } = await query;
    if (error) throw error;

    // Decrypt and update access counts
    const memories = await Promise.all(
      data.map(async (row) => {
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
    const queryEmbedding = await this.generateEmbedding(query);

    // Use pgvector for similarity search
    const { data, error } = await supabase.rpc('search_ai_memory', {
      p_user_id: this.userId,
      p_widget_id: this.widgetId,
      p_embedding: queryEmbedding,
      p_match_threshold: options.threshold ?? 0.7,
      p_match_count: options.limit ?? 10,
    });

    if (error) throw error;

    return Promise.all(data.map((row: any) => this.decryptRow(row)));
  }

  /**
   * Forget a specific memory
   */
  async forget(memoryId: string): Promise<void> {
    await supabase
      .from('ai_memory')
      .delete()
      .eq('id', memoryId)
      .eq('user_id', this.userId);
  }

  /**
   * Forget all memories (user requested)
   */
  async forgetAll(): Promise<void> {
    await supabase
      .from('ai_memory')
      .delete()
      .eq('user_id', this.userId)
      .eq('widget_id', this.widgetId);
  }

  /**
   * Update memory importance (for pruning)
   */
  async updateImportance(memoryId: string, importance: number): Promise<void> {
    await supabase
      .from('ai_memory')
      .update({ importance, updated_at: new Date().toISOString() })
      .eq('id', memoryId);
  }

  // === CONVERSATION HISTORY ===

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
    const memories = await this.recall({
      type: 'conversation',
      limit,
    });

    let filtered = memories as ConversationMemory[];
    if (sessionId) {
      filtered = filtered.filter(m => m.metadata.sessionId === sessionId);
    }

    return filtered.sort((a, b) => a.metadata.turnIndex - b.metadata.turnIndex);
  }

  // === FACTS & PREFERENCES ===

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
   * Store a preference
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

  // === ENCRYPTION ===

  private async encrypt(data: { content: string; metadata: Record<string, unknown> }): Promise<{
    content: string;
    metadata: string;
  }> {
    const iv = crypto.getRandomValues(new Uint8Array(12));

    const encryptField = async (text: string): Promise<string> => {
      const encoded = new TextEncoder().encode(text);
      const encrypted = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        this.encryptionKey,
        encoded
      );
      return arrayBufferToBase64(iv) + '.' + arrayBufferToBase64(encrypted);
    };

    return {
      content: await encryptField(data.content),
      metadata: await encryptField(JSON.stringify(data.metadata)),
    };
  }

  private async decrypt(encrypted: string): Promise<string> {
    const [ivBase64, dataBase64] = encrypted.split('.');
    const iv = base64ToArrayBuffer(ivBase64);
    const data = base64ToArrayBuffer(dataBase64);

    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      this.encryptionKey,
      data
    );

    return new TextDecoder().decode(decrypted);
  }

  private async decryptRow(row: any): Promise<MemoryEntry> {
    return {
      id: row.id,
      type: row.type,
      content: await this.decrypt(row.content_encrypted),
      metadata: JSON.parse(await this.decrypt(row.metadata_encrypted)),
      importance: row.importance,
      accessCount: row.access_count,
      lastAccessedAt: new Date(row.last_accessed_at),
      createdAt: new Date(row.created_at),
      expiresAt: row.expires_at ? new Date(row.expires_at) : undefined,
    };
  }

  // === HELPERS ===

  private async updateAccessStats(memoryId: string): Promise<void> {
    await supabase.rpc('increment_memory_access', { p_memory_id: memoryId });
  }

  private async generateEmbedding(text: string): Promise<number[]> {
    // Call embedding API (OpenAI, local model, etc.)
    const response = await fetch('/api/embeddings', {
      method: 'POST',
      body: JSON.stringify({ text }),
    });
    const { embedding } = await response.json();
    return embedding;
  }
}

// === TYPES ===

interface RecallOptions {
  type?: MemoryType;
  minImportance?: number;
  limit?: number;
}

interface SearchOptions {
  threshold?: number;
  limit?: number;
}
```

---

## User Memory View UI

```typescript
// src/components/AIMemory/MemoryViewer.tsx

export function MemoryViewer({ widgetId }: { widgetId: string }) {
  const [memories, setMemories] = useState<MemoryEntry[]>([]);
  const [filter, setFilter] = useState<MemoryType | 'all'>('all');

  const memoryService = useMemo(
    () => new AIMemoryService(userId, widgetId),
    [widgetId]
  );

  useEffect(() => {
    loadMemories();
  }, [filter]);

  const loadMemories = async () => {
    const options = filter === 'all' ? {} : { type: filter };
    const data = await memoryService.recall(options);
    setMemories(data);
  };

  const handleDelete = async (id: string) => {
    await memoryService.forget(id);
    setMemories(m => m.filter(mem => mem.id !== id));
  };

  const handleDeleteAll = async () => {
    if (confirm('Are you sure you want to delete all memories for this AI?')) {
      await memoryService.forgetAll();
      setMemories([]);
    }
  };

  return (
    <div className="memory-viewer">
      <header>
        <h3>AI Memory</h3>
        <select value={filter} onChange={e => setFilter(e.target.value as any)}>
          <option value="all">All Types</option>
          <option value="conversation">Conversations</option>
          <option value="fact">Facts</option>
          <option value="preference">Preferences</option>
        </select>
        <Button variant="danger" onClick={handleDeleteAll}>
          Clear All Memory
        </Button>
      </header>

      <div className="memory-list">
        {memories.map(memory => (
          <MemoryCard
            key={memory.id}
            memory={memory}
            onDelete={() => handleDelete(memory.id)}
          />
        ))}
      </div>
    </div>
  );
}
```

---

## Widget Integration

```typescript
// AI widgets use memory through the WidgetAPI

// In AI widget code
const memory = await API.memory.initialize();

// Store conversation
await API.memory.addConversationTurn('user', userMessage, sessionId, turnIndex);
await API.memory.addConversationTurn('assistant', response, sessionId, turnIndex + 1);

// Learn facts
await API.memory.learnFact(
  'User prefers detailed explanations',
  'communication_style',
  0.9,
  'inferred'
);

// Retrieve relevant context
const relevantMemories = await API.memory.search(userMessage);
```

---

## Files to Create

1. `supabase/migrations/XXX_ai_memory.sql` - Database tables
2. `supabase/functions/ai-memory-search/index.ts` - Vector search function
3. `src/types/ai-memory.ts` - Type definitions
4. `src/services/AIMemoryService.ts` - Core service
5. `src/services/EncryptionService.ts` - Encryption utilities
6. `src/components/AIMemory/MemoryViewer.tsx` - User UI
7. `src/components/AIMemory/MemoryCard.tsx` - Memory display card
8. `src/hooks/useAIMemory.ts` - React hook
9. `src/tests/AIMemoryService.test.ts` - Tests

---

## Test Cases

```typescript
describe('AIMemoryService', () => {
  describe('remember/recall', () => {
    it('stores and retrieves memories', async () => {});
    it('encrypts content at rest', async () => {});
    it('filters by type', async () => {});
    it('orders by importance', async () => {});
  });

  describe('semantic search', () => {
    it('finds relevant memories by query', async () => {});
    it('respects threshold parameter', async () => {});
  });

  describe('conversation history', () => {
    it('stores conversation turns in order', async () => {});
    it('retrieves by session', async () => {});
    it('expires old conversations', async () => {});
  });

  describe('user control', () => {
    it('allows viewing all memories', async () => {});
    it('allows deleting individual memories', async () => {});
    it('allows clearing all memories', async () => {});
  });

  describe('encryption', () => {
    it('generates unique key per user', async () => {});
    it('encrypts with AES-GCM', async () => {});
    it('decrypts correctly', async () => {});
  });
});
```
