-- Bridge Infrastructure: External integration support
-- Migration: 015_bridge_infrastructure.sql

-- ============================================
-- Table: user_integrations
-- Stores user's external service integrations
-- ============================================

CREATE TABLE user_integrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Integration identity
  provider TEXT NOT NULL,           -- 'notion', 'obsidian', 'airtable', etc.

  -- Encrypted credentials (never exposed to client directly)
  access_token TEXT,                -- Encrypted via pgcrypto
  refresh_token TEXT,               -- Encrypted (if applicable)

  -- Provider-specific metadata (workspace info, etc.)
  metadata JSONB NOT NULL DEFAULT '{}',

  -- Connection status
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'expired', 'revoked', 'error')),
  last_sync_at TIMESTAMPTZ,
  error_message TEXT,

  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Each user can have one integration per provider
  UNIQUE(user_id, provider)
);

-- Indexes
CREATE INDEX idx_user_integrations_user ON user_integrations(user_id);
CREATE INDEX idx_user_integrations_provider ON user_integrations(provider);
CREATE INDEX idx_user_integrations_status ON user_integrations(status)
  WHERE status != 'active';

-- ============================================
-- Table: bridge_cache
-- Caches external data locally for offline support
-- ============================================

CREATE TABLE bridge_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  integration_id UUID NOT NULL REFERENCES user_integrations(id) ON DELETE CASCADE,

  -- Source identification
  source_type TEXT NOT NULL,        -- 'notion_database', 'notion_page', 'obsidian_vault', etc.
  source_id TEXT NOT NULL,          -- External ID (e.g., Notion database ID)

  -- Cached data
  data JSONB NOT NULL DEFAULT '[]', -- Array of records
  schema JSONB NOT NULL DEFAULT '{}', -- Inferred schema from source

  -- Sync metadata
  last_synced_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  etag TEXT,                        -- For conditional requests (If-None-Match)
  stale_after TIMESTAMPTZ,          -- When cache should be refreshed

  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Each integration can have one cache entry per source
  UNIQUE(integration_id, source_type, source_id)
);

-- Indexes
CREATE INDEX idx_bridge_cache_user ON bridge_cache(user_id);
CREATE INDEX idx_bridge_cache_integration ON bridge_cache(integration_id);
CREATE INDEX idx_bridge_cache_source ON bridge_cache(source_type, source_id);
CREATE INDEX idx_bridge_cache_stale ON bridge_cache(stale_after)
  WHERE stale_after IS NOT NULL;

-- GIN index for JSONB data queries
CREATE INDEX idx_bridge_cache_data ON bridge_cache USING GIN (data);

-- ============================================
-- Row Level Security
-- ============================================

ALTER TABLE user_integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE bridge_cache ENABLE ROW LEVEL SECURITY;

-- User Integrations Policies
-- Users can only see their own integrations
CREATE POLICY "Users can view own integrations"
  ON user_integrations FOR SELECT
  USING (auth.uid() = user_id);

-- Users can create integrations for themselves
CREATE POLICY "Users can create own integrations"
  ON user_integrations FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Users can update their own integrations
CREATE POLICY "Users can update own integrations"
  ON user_integrations FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Users can delete their own integrations
CREATE POLICY "Users can delete own integrations"
  ON user_integrations FOR DELETE
  USING (auth.uid() = user_id);

-- Bridge Cache Policies
-- Users can only read their own cache
CREATE POLICY "Users can read own cache"
  ON bridge_cache FOR SELECT
  USING (auth.uid() = user_id);

-- Users can create cache entries for their integrations
CREATE POLICY "Users can create own cache"
  ON bridge_cache FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Users can update their own cache entries
CREATE POLICY "Users can update own cache"
  ON bridge_cache FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Users can delete their own cache entries
CREATE POLICY "Users can delete own cache"
  ON bridge_cache FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================
-- Triggers for updated_at
-- ============================================

CREATE OR REPLACE FUNCTION update_user_integrations_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_user_integrations_updated_at
  BEFORE UPDATE ON user_integrations
  FOR EACH ROW
  EXECUTE FUNCTION update_user_integrations_updated_at();

CREATE OR REPLACE FUNCTION update_bridge_cache_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_bridge_cache_updated_at
  BEFORE UPDATE ON bridge_cache
  FOR EACH ROW
  EXECUTE FUNCTION update_bridge_cache_updated_at();

-- ============================================
-- Helper Functions
-- ============================================

-- Function to get user's integration by provider
CREATE OR REPLACE FUNCTION get_user_integration(
  p_user_id UUID,
  p_provider TEXT
) RETURNS user_integrations AS $$
DECLARE
  v_integration user_integrations;
BEGIN
  SELECT * INTO v_integration
  FROM user_integrations
  WHERE user_id = p_user_id AND provider = p_provider;

  RETURN v_integration;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Function to mark cache as stale
CREATE OR REPLACE FUNCTION mark_cache_stale(
  p_integration_id UUID,
  p_source_id TEXT
) RETURNS VOID AS $$
BEGIN
  UPDATE bridge_cache
  SET stale_after = now()
  WHERE integration_id = p_integration_id
    AND source_id = p_source_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to clean up expired cache entries
CREATE OR REPLACE FUNCTION cleanup_stale_cache(
  p_older_than INTERVAL DEFAULT INTERVAL '24 hours'
) RETURNS INTEGER AS $$
DECLARE
  v_deleted INTEGER;
BEGIN
  DELETE FROM bridge_cache
  WHERE stale_after < (now() - p_older_than);

  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  RETURN v_deleted;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to check if cache is stale
CREATE OR REPLACE FUNCTION is_cache_stale(
  p_integration_id UUID,
  p_source_id TEXT
) RETURNS BOOLEAN AS $$
DECLARE
  v_stale_after TIMESTAMPTZ;
BEGIN
  SELECT stale_after INTO v_stale_after
  FROM bridge_cache
  WHERE integration_id = p_integration_id
    AND source_id = p_source_id;

  IF v_stale_after IS NULL THEN
    RETURN FALSE;
  END IF;

  RETURN v_stale_after < now();
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- ============================================
-- Comments
-- ============================================

COMMENT ON TABLE user_integrations IS
  'Stores OAuth tokens and metadata for external service integrations (Notion, Obsidian, etc.)';

COMMENT ON TABLE bridge_cache IS
  'Local cache of external data for offline support and reduced API calls';

COMMENT ON COLUMN user_integrations.access_token IS
  'Encrypted OAuth access token - should be decrypted only in edge functions';

COMMENT ON COLUMN user_integrations.metadata IS
  'Provider-specific data like workspace_id, workspace_name, bot_id for Notion';

COMMENT ON COLUMN bridge_cache.stale_after IS
  'Timestamp after which cache should be refreshed on next access';
