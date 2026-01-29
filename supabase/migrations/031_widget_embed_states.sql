-- =============================================================================
-- Migration 028: Widget Embed States
-- =============================================================================
-- Adds persistent state storage for embedded widgets, enabling save state
-- functionality for purchasers of widget embeds.
-- =============================================================================

-- Create the widget_embed_states table
CREATE TABLE IF NOT EXISTS widget_embed_states (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    token_id UUID NOT NULL REFERENCES widget_embed_tokens(id) ON DELETE CASCADE,
    namespace TEXT NOT NULL DEFAULT 'default',
    state JSONB NOT NULL DEFAULT '{}',
    version INTEGER NOT NULL DEFAULT 1,
    size_bytes INTEGER NOT NULL DEFAULT 0,
    last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Each token can have multiple namespaces (e.g., 'user_preferences', 'form_data')
    UNIQUE(token_id, namespace)
);

-- Indexes for efficient lookups
CREATE INDEX IF NOT EXISTS idx_widget_embed_states_token_id ON widget_embed_states(token_id);
CREATE INDEX IF NOT EXISTS idx_widget_embed_states_last_synced ON widget_embed_states(last_synced_at);

-- Enable Row Level Security
ALTER TABLE widget_embed_states ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Note: Embed state is accessed via token validation, not user auth
-- The API validates the token and then performs operations
-- We still need policies for direct database access

-- Allow service role full access (for API operations)
DROP POLICY IF EXISTS "Service role has full access to embed states" ON widget_embed_states;
CREATE POLICY "Service role has full access to embed states"
    ON widget_embed_states
    FOR ALL
    USING (true)
    WITH CHECK (true);

-- Function to auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_widget_embed_state_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    NEW.last_synced_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for auto-updating timestamps
DROP TRIGGER IF EXISTS trigger_widget_embed_states_updated_at ON widget_embed_states;
CREATE TRIGGER trigger_widget_embed_states_updated_at
    BEFORE UPDATE ON widget_embed_states
    FOR EACH ROW
    EXECUTE FUNCTION update_widget_embed_state_updated_at();

-- Function to calculate and update size_bytes on state change
CREATE OR REPLACE FUNCTION update_widget_embed_state_size()
RETURNS TRIGGER AS $$
BEGIN
    NEW.size_bytes = octet_length(NEW.state::text);
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for auto-calculating state size
DROP TRIGGER IF EXISTS trigger_widget_embed_states_size ON widget_embed_states;
CREATE TRIGGER trigger_widget_embed_states_size
    BEFORE INSERT OR UPDATE OF state ON widget_embed_states
    FOR EACH ROW
    EXECUTE FUNCTION update_widget_embed_state_size();

-- Add state storage quota tracking to widget_embed_tokens
ALTER TABLE widget_embed_tokens
    ADD COLUMN IF NOT EXISTS state_quota_bytes INTEGER NOT NULL DEFAULT 1048576, -- 1MB default
    ADD COLUMN IF NOT EXISTS state_used_bytes INTEGER NOT NULL DEFAULT 0;

-- Function to update used bytes on token when state changes
CREATE OR REPLACE FUNCTION update_token_state_usage()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        UPDATE widget_embed_tokens
        SET state_used_bytes = GREATEST(0, state_used_bytes - OLD.size_bytes)
        WHERE id = OLD.token_id;
        RETURN OLD;
    ELSIF TG_OP = 'INSERT' THEN
        UPDATE widget_embed_tokens
        SET state_used_bytes = state_used_bytes + NEW.size_bytes
        WHERE id = NEW.token_id;
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        UPDATE widget_embed_tokens
        SET state_used_bytes = state_used_bytes - OLD.size_bytes + NEW.size_bytes
        WHERE id = NEW.token_id;
        RETURN NEW;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- Trigger to track state usage per token
DROP TRIGGER IF EXISTS trigger_token_state_usage ON widget_embed_states;
CREATE TRIGGER trigger_token_state_usage
    AFTER INSERT OR UPDATE OF size_bytes OR DELETE ON widget_embed_states
    FOR EACH ROW
    EXECUTE FUNCTION update_token_state_usage();

-- Index for quota enforcement queries
CREATE INDEX IF NOT EXISTS idx_widget_embed_tokens_state_usage
    ON widget_embed_tokens(state_used_bytes, state_quota_bytes);

COMMENT ON TABLE widget_embed_states IS 'Persists state for embedded widgets, enabling save state functionality for purchasers';
COMMENT ON COLUMN widget_embed_states.namespace IS 'Allows multiple state containers per token (e.g., user_prefs, form_data)';
COMMENT ON COLUMN widget_embed_states.version IS 'For optimistic locking and migration tracking';
COMMENT ON COLUMN widget_embed_states.size_bytes IS 'Auto-calculated state size for quota enforcement';
