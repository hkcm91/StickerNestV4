-- AI Learning RPC Functions
-- Part of Phase 5 improvements
-- Migration: 016_ai_learning_functions.sql
--
-- This migration adds missing RPC functions for AI learning services:
-- 1. increment_pattern_usage - Update pattern success/failure counts
-- 2. Improved get_ai_memory_stats - Fixed aggregation query
--
-- Functions already defined in 014_ai_memory.sql:
-- - search_ai_memory
-- - increment_memory_access
-- - prune_ai_memory
-- - cleanup_expired_ai_memory
-- - search_learning_patterns

-- Enable pgvector if not already enabled (should exist from 014)
CREATE EXTENSION IF NOT EXISTS vector;

-- ============================================
-- 1. Increment Pattern Usage
-- ============================================
-- Updates success or failure count for a learning pattern
-- Called by SelfRefineService when applying learned patterns

CREATE OR REPLACE FUNCTION increment_pattern_usage(
  p_pattern_id UUID,
  p_success BOOLEAN
)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
AS $$
BEGIN
  -- Validate that the pattern exists
  IF NOT EXISTS (SELECT 1 FROM ai_learning_records WHERE id = p_pattern_id) THEN
    RAISE EXCEPTION 'Pattern not found: %', p_pattern_id;
  END IF;

  -- Update the appropriate counter and last_used_at timestamp
  IF p_success THEN
    UPDATE ai_learning_records
    SET
      success_count = success_count + 1,
      last_used_at = now(),
      -- Increase confidence on success (max 1.0)
      confidence = LEAST(confidence + 0.02, 1.0)
    WHERE id = p_pattern_id;
  ELSE
    UPDATE ai_learning_records
    SET
      failure_count = failure_count + 1,
      last_used_at = now(),
      -- Decrease confidence on failure (min 0.0)
      confidence = GREATEST(confidence - 0.05, 0.0)
    WHERE id = p_pattern_id;
  END IF;
END;
$$;

-- Add comment for documentation
COMMENT ON FUNCTION increment_pattern_usage(UUID, BOOLEAN) IS
  'Increments success or failure count for an AI learning pattern and adjusts confidence';

-- ============================================
-- 2. Improved AI Memory Stats Function
-- ============================================
-- The original function in 014 has a flawed LATERAL join query
-- This version provides correct aggregated statistics

CREATE OR REPLACE FUNCTION get_ai_memory_stats(
  p_user_id UUID,
  p_widget_id TEXT
)
RETURNS TABLE (
  total_memories BIGINT,
  total_by_type JSONB,
  avg_importance REAL,
  oldest_memory TIMESTAMPTZ,
  newest_memory TIMESTAMPTZ
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH type_counts AS (
    SELECT
      m.type,
      COUNT(*)::BIGINT as count
    FROM ai_memory m
    WHERE m.user_id = p_user_id
      AND m.widget_id = p_widget_id
    GROUP BY m.type
  ),
  aggregates AS (
    SELECT
      COUNT(*)::BIGINT as total,
      AVG(m.importance)::REAL as avg_imp,
      MIN(m.created_at) as oldest,
      MAX(m.created_at) as newest
    FROM ai_memory m
    WHERE m.user_id = p_user_id
      AND m.widget_id = p_widget_id
  )
  SELECT
    COALESCE(a.total, 0)::BIGINT as total_memories,
    COALESCE(
      (SELECT jsonb_object_agg(tc.type, tc.count) FROM type_counts tc),
      '{}'::JSONB
    ) as total_by_type,
    COALESCE(a.avg_imp, 0)::REAL as avg_importance,
    a.oldest as oldest_memory,
    a.newest as newest_memory
  FROM aggregates a;
END;
$$;

COMMENT ON FUNCTION get_ai_memory_stats(UUID, TEXT) IS
  'Returns aggregated statistics for AI memories by user and widget';

-- ============================================
-- 3. Batch Increment Memory Access
-- ============================================
-- Allows incrementing access counts for multiple memories at once
-- Useful for batch recall operations

CREATE OR REPLACE FUNCTION batch_increment_memory_access(
  p_memory_ids UUID[]
)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER
AS $$
DECLARE
  updated_count INTEGER;
BEGIN
  UPDATE ai_memory
  SET
    access_count = access_count + 1,
    last_accessed_at = now()
  WHERE id = ANY(p_memory_ids);

  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count;
END;
$$;

COMMENT ON FUNCTION batch_increment_memory_access(UUID[]) IS
  'Batch updates access count and timestamp for multiple memories';

-- ============================================
-- 4. Get Learning Pattern Statistics
-- ============================================
-- Returns statistics about learning patterns for a widget

CREATE OR REPLACE FUNCTION get_learning_pattern_stats(
  p_user_id UUID,
  p_widget_id TEXT
)
RETURNS TABLE (
  total_patterns BIGINT,
  patterns_by_type JSONB,
  patterns_by_domain JSONB,
  avg_confidence REAL,
  total_successes BIGINT,
  total_failures BIGINT,
  success_rate REAL
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH pattern_data AS (
    SELECT
      r.pattern_type,
      r.task_domain,
      r.confidence,
      r.success_count,
      r.failure_count
    FROM ai_learning_records r
    WHERE r.user_id = p_user_id
      AND r.widget_id = p_widget_id
  ),
  type_counts AS (
    SELECT pattern_type, COUNT(*)::BIGINT as count
    FROM pattern_data
    GROUP BY pattern_type
  ),
  domain_counts AS (
    SELECT task_domain, COUNT(*)::BIGINT as count
    FROM pattern_data
    GROUP BY task_domain
  ),
  totals AS (
    SELECT
      COUNT(*)::BIGINT as total,
      AVG(confidence)::REAL as avg_conf,
      SUM(success_count)::BIGINT as successes,
      SUM(failure_count)::BIGINT as failures
    FROM pattern_data
  )
  SELECT
    COALESCE(t.total, 0)::BIGINT,
    COALESCE((SELECT jsonb_object_agg(tc.pattern_type, tc.count) FROM type_counts tc), '{}'::JSONB),
    COALESCE((SELECT jsonb_object_agg(dc.task_domain, dc.count) FROM domain_counts dc), '{}'::JSONB),
    COALESCE(t.avg_conf, 0)::REAL,
    COALESCE(t.successes, 0)::BIGINT,
    COALESCE(t.failures, 0)::BIGINT,
    CASE
      WHEN COALESCE(t.successes, 0) + COALESCE(t.failures, 0) = 0 THEN 0
      ELSE (COALESCE(t.successes, 0)::REAL / (COALESCE(t.successes, 0) + COALESCE(t.failures, 0)))
    END::REAL
  FROM totals t;
END;
$$;

COMMENT ON FUNCTION get_learning_pattern_stats(UUID, TEXT) IS
  'Returns aggregated statistics for AI learning patterns by user and widget';

-- ============================================
-- 5. Prune Low-Confidence Patterns
-- ============================================
-- Removes patterns that have low confidence and many failures
-- Helps keep the pattern database clean and effective

CREATE OR REPLACE FUNCTION prune_learning_patterns(
  p_user_id UUID,
  p_widget_id TEXT,
  p_min_confidence REAL DEFAULT 0.2,
  p_min_uses INTEGER DEFAULT 5
)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER
AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  -- Delete patterns that have:
  -- 1. Confidence below threshold AND
  -- 2. Been used enough times to establish a track record (success + failure >= min_uses)
  DELETE FROM ai_learning_records
  WHERE user_id = p_user_id
    AND widget_id = p_widget_id
    AND confidence < p_min_confidence
    AND (success_count + failure_count) >= p_min_uses;

  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;

COMMENT ON FUNCTION prune_learning_patterns(UUID, TEXT, REAL, INTEGER) IS
  'Removes learning patterns with low confidence that have been used enough times';

-- ============================================
-- 6. Search Memories by Type with Embedding
-- ============================================
-- Enhanced search that filters by memory type

CREATE OR REPLACE FUNCTION search_ai_memory_by_type(
  p_user_id UUID,
  p_widget_id TEXT,
  p_types TEXT[],
  p_embedding vector(1536),
  p_match_threshold REAL DEFAULT 0.7,
  p_match_count INTEGER DEFAULT 10
)
RETURNS TABLE (
  id UUID,
  type TEXT,
  content_encrypted TEXT,
  metadata_encrypted TEXT,
  importance REAL,
  access_count INTEGER,
  last_accessed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ,
  similarity REAL
)
LANGUAGE plpgsql STABLE SECURITY DEFINER
AS $$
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
    AND m.type = ANY(p_types)
    AND m.embedding IS NOT NULL
    AND 1 - (m.embedding <=> p_embedding) > p_match_threshold
    AND (m.expires_at IS NULL OR m.expires_at > now())
  ORDER BY m.embedding <=> p_embedding
  LIMIT p_match_count;
END;
$$;

COMMENT ON FUNCTION search_ai_memory_by_type(UUID, TEXT, TEXT[], vector(1536), REAL, INTEGER) IS
  'Semantic search for AI memories filtered by type array';

-- ============================================
-- 7. Decay Old Pattern Confidence
-- ============================================
-- Reduces confidence for patterns that haven't been used recently
-- Implements forgetting curve for better pattern relevance

CREATE OR REPLACE FUNCTION decay_pattern_confidence(
  p_user_id UUID,
  p_widget_id TEXT,
  p_decay_days INTEGER DEFAULT 30,
  p_decay_rate REAL DEFAULT 0.1
)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER
AS $$
DECLARE
  updated_count INTEGER;
BEGIN
  -- Reduce confidence for patterns not used in p_decay_days
  UPDATE ai_learning_records
  SET confidence = GREATEST(confidence - p_decay_rate, 0.0)
  WHERE user_id = p_user_id
    AND widget_id = p_widget_id
    AND (
      last_used_at IS NULL
      OR last_used_at < now() - (p_decay_days || ' days')::INTERVAL
    )
    AND confidence > 0;

  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count;
END;
$$;

COMMENT ON FUNCTION decay_pattern_confidence(UUID, TEXT, INTEGER, REAL) IS
  'Reduces confidence for patterns not used within specified days';

-- ============================================
-- Grants for service role
-- ============================================
-- These functions use SECURITY DEFINER so they run with creator privileges
-- They should only be called through authenticated Supabase client

-- No explicit grants needed since SECURITY DEFINER functions
-- run with the privileges of the function owner (typically postgres/superuser)
