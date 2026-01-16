-- AI Memory System: Persistent memory for AI widgets
-- Migration: 014_ai_memory.sql

-- ============================================
-- Enable pgvector extension (if not exists)
-- ============================================

CREATE EXTENSION IF NOT EXISTS vector;

-- ============================================
-- User Encryption Keys Table
-- ============================================

CREATE TABLE IF NOT EXISTS user_encryption_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Encrypted key material (base64 encoded)
  key_material TEXT NOT NULL,

  -- Key derivation info
  salt TEXT NOT NULL,
  iterations INTEGER NOT NULL DEFAULT 100000,

  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  rotated_at TIMESTAMPTZ
);

-- RLS for encryption keys
ALTER TABLE user_encryption_keys ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can only access own keys"
  ON user_encryption_keys FOR ALL
  USING (auth.uid() = user_id);

-- ============================================
-- AI Memory Table
-- ============================================

CREATE TABLE ai_memory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  widget_id TEXT NOT NULL,            -- Which AI widget owns this memory
  widget_instance_id UUID,            -- Optional: specific instance

  -- Memory content (encrypted)
  type TEXT NOT NULL CHECK (type IN ('conversation', 'fact', 'preference', 'context', 'task', 'relationship')),
  content_encrypted TEXT NOT NULL,    -- Encrypted content
  metadata_encrypted TEXT NOT NULL,   -- Encrypted metadata

  -- Unencrypted fields for querying
  importance REAL NOT NULL DEFAULT 0.5 CHECK (importance >= 0 AND importance <= 1),
  access_count INTEGER NOT NULL DEFAULT 0,
  last_accessed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ,

  -- Vector embedding for semantic search (OpenAI ada-002 dimensions)
  embedding vector(1536),

  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================
-- Indexes
-- ============================================

-- User + widget lookup
CREATE INDEX idx_ai_memory_user_widget ON ai_memory(user_id, widget_id);

-- Importance ordering
CREATE INDEX idx_ai_memory_importance ON ai_memory(user_id, widget_id, importance DESC);

-- Expiration cleanup
CREATE INDEX idx_ai_memory_expires ON ai_memory(expires_at) WHERE expires_at IS NOT NULL;

-- Type filtering
CREATE INDEX idx_ai_memory_type ON ai_memory(user_id, widget_id, type);

-- Vector similarity search (using ivfflat for performance)
CREATE INDEX idx_ai_memory_embedding ON ai_memory
  USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);

-- ============================================
-- Row Level Security
-- ============================================

ALTER TABLE ai_memory ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own AI memory"
  ON ai_memory FOR ALL
  USING (auth.uid() = user_id);

-- ============================================
-- Triggers
-- ============================================

-- Update timestamp trigger
CREATE OR REPLACE FUNCTION update_ai_memory_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_ai_memory_updated_at
  BEFORE UPDATE ON ai_memory
  FOR EACH ROW
  EXECUTE FUNCTION update_ai_memory_updated_at();

-- ============================================
-- Helper Functions
-- ============================================

-- Increment access count and update last_accessed_at
CREATE OR REPLACE FUNCTION increment_memory_access(p_memory_id UUID)
RETURNS void AS $$
BEGIN
  UPDATE ai_memory
  SET
    access_count = access_count + 1,
    last_accessed_at = now()
  WHERE id = p_memory_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Semantic search for memories
CREATE OR REPLACE FUNCTION search_ai_memory(
  p_user_id UUID,
  p_widget_id TEXT,
  p_embedding vector(1536),
  p_match_threshold REAL DEFAULT 0.7,
  p_match_count INTEGER DEFAULT 10
) RETURNS TABLE (
  id UUID,
  type TEXT,
  content_encrypted TEXT,
  metadata_encrypted TEXT,
  importance REAL,
  access_count INTEGER,
  last_accessed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ,
  similarity REAL
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    m.id,
    m.type,
    m.content_encrypted,
    m.metadata_encrypted,
    m.importance,
    m.access_count,
    m.last_accessed_at,
    m.created_at,
    1 - (m.embedding <=> p_embedding) as similarity
  FROM ai_memory m
  WHERE m.user_id = p_user_id
    AND m.widget_id = p_widget_id
    AND m.embedding IS NOT NULL
    AND 1 - (m.embedding <=> p_embedding) > p_match_threshold
    AND (m.expires_at IS NULL OR m.expires_at > now())
  ORDER BY m.embedding <=> p_embedding
  LIMIT p_match_count;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Cleanup expired memories
CREATE OR REPLACE FUNCTION cleanup_expired_ai_memory()
RETURNS INTEGER AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  DELETE FROM ai_memory WHERE expires_at < now();
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get memory stats for a widget
CREATE OR REPLACE FUNCTION get_ai_memory_stats(
  p_user_id UUID,
  p_widget_id TEXT
) RETURNS TABLE (
  total_memories BIGINT,
  total_by_type JSONB,
  avg_importance REAL,
  oldest_memory TIMESTAMPTZ,
  newest_memory TIMESTAMPTZ
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    COUNT(*)::BIGINT as total_memories,
    jsonb_object_agg(
      m.type,
      type_counts.count
    ) as total_by_type,
    AVG(m.importance)::REAL as avg_importance,
    MIN(m.created_at) as oldest_memory,
    MAX(m.created_at) as newest_memory
  FROM ai_memory m
  LEFT JOIN LATERAL (
    SELECT type, COUNT(*) as count
    FROM ai_memory
    WHERE user_id = p_user_id AND widget_id = p_widget_id
    GROUP BY type
  ) type_counts ON true
  WHERE m.user_id = p_user_id AND m.widget_id = p_widget_id
  GROUP BY type_counts.type, type_counts.count
  LIMIT 1;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Prune low-importance memories when limit is reached
CREATE OR REPLACE FUNCTION prune_ai_memory(
  p_user_id UUID,
  p_widget_id TEXT,
  p_max_memories INTEGER DEFAULT 1000
) RETURNS INTEGER AS $$
DECLARE
  current_count INTEGER;
  to_delete INTEGER;
  deleted_count INTEGER := 0;
BEGIN
  -- Count current memories
  SELECT COUNT(*) INTO current_count
  FROM ai_memory
  WHERE user_id = p_user_id AND widget_id = p_widget_id;

  -- If over limit, delete lowest importance memories
  IF current_count > p_max_memories THEN
    to_delete := current_count - p_max_memories;

    DELETE FROM ai_memory
    WHERE id IN (
      SELECT id FROM ai_memory
      WHERE user_id = p_user_id AND widget_id = p_widget_id
      ORDER BY importance ASC, last_accessed_at ASC
      LIMIT to_delete
    );

    GET DIAGNOSTICS deleted_count = ROW_COUNT;
  END IF;

  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- AI Learning Tables (Phase 5 preparation)
-- ============================================

-- Learning records for AI self-improvement
CREATE TABLE ai_learning_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  widget_id TEXT NOT NULL,

  -- Learning context
  learning_type TEXT NOT NULL CHECK (learning_type IN ('self_refine', 'user_feedback', 'tool_practice')),
  task_domain TEXT NOT NULL,    -- What skill/tool this relates to

  -- The learned pattern
  pattern_type TEXT NOT NULL CHECK (pattern_type IN ('prompt_improvement', 'strategy', 'preference')),
  pattern_content JSONB NOT NULL,

  -- Quality metrics
  success_count INTEGER DEFAULT 0,
  failure_count INTEGER DEFAULT 0,
  confidence REAL DEFAULT 0.5 CHECK (confidence >= 0 AND confidence <= 1),

  -- Metadata
  created_at TIMESTAMPTZ DEFAULT now(),
  last_used_at TIMESTAMPTZ,

  -- Vector for semantic matching
  embedding vector(1536)
);

-- Feedback history for RLHF-lite
CREATE TABLE ai_feedback_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  widget_id TEXT NOT NULL,

  -- The interaction
  task_description TEXT NOT NULL,
  ai_output TEXT NOT NULL,

  -- User feedback
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  feedback_text TEXT,
  corrections JSONB,  -- Array of {original, corrected}

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Practice session logs
CREATE TABLE ai_practice_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  widget_id TEXT NOT NULL,

  -- Session config
  tool_id TEXT NOT NULL,
  difficulty_level INTEGER DEFAULT 1,

  -- Results
  scenarios_attempted INTEGER DEFAULT 0,
  scenarios_passed INTEGER DEFAULT 0,
  strategies_learned JSONB DEFAULT '[]',

  -- Timestamps
  started_at TIMESTAMPTZ DEFAULT now(),
  completed_at TIMESTAMPTZ
);

-- Indexes for learning tables
CREATE INDEX idx_ai_learning_user_widget ON ai_learning_records(user_id, widget_id);
CREATE INDEX idx_ai_learning_domain ON ai_learning_records(user_id, widget_id, task_domain);
CREATE INDEX idx_ai_feedback_user_widget ON ai_feedback_history(user_id, widget_id);
CREATE INDEX idx_ai_practice_user_widget ON ai_practice_sessions(user_id, widget_id);

-- Vector search for learning patterns
CREATE INDEX idx_ai_learning_embedding ON ai_learning_records
  USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 50);

-- RLS for learning tables
ALTER TABLE ai_learning_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_feedback_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_practice_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users own their learning data"
  ON ai_learning_records FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users own their feedback"
  ON ai_feedback_history FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users own their practice sessions"
  ON ai_practice_sessions FOR ALL USING (auth.uid() = user_id);

-- Search learning patterns semantically
CREATE OR REPLACE FUNCTION search_learning_patterns(
  p_user_id UUID,
  p_widget_id TEXT,
  p_embedding vector(1536),
  p_match_threshold REAL DEFAULT 0.7,
  p_match_count INTEGER DEFAULT 5
) RETURNS TABLE (
  id UUID,
  learning_type TEXT,
  task_domain TEXT,
  pattern_type TEXT,
  pattern_content JSONB,
  confidence REAL,
  similarity REAL
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    r.id,
    r.learning_type,
    r.task_domain,
    r.pattern_type,
    r.pattern_content,
    r.confidence,
    1 - (r.embedding <=> p_embedding) as similarity
  FROM ai_learning_records r
  WHERE r.user_id = p_user_id
    AND r.widget_id = p_widget_id
    AND r.embedding IS NOT NULL
    AND 1 - (r.embedding <=> p_embedding) > p_match_threshold
  ORDER BY r.embedding <=> p_embedding
  LIMIT p_match_count;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;
