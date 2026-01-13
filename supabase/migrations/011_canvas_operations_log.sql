-- ============================================================================
-- StickerNest v2 - Canvas Operations Log for Collaboration
-- Migration: 011_canvas_operations_log.sql
-- Description: Persistent operation log for real-time collaboration sync
-- ============================================================================

-- ============================================================================
-- SECTION 1: OPERATION TYPES
-- ============================================================================

-- Operation types for canvas changes
CREATE TYPE canvas_operation_type AS ENUM (
  'widget:create',
  'widget:update',
  'widget:delete',
  'widget:move',
  'widget:resize',
  'widget:state',
  'sticker:create',
  'sticker:update',
  'sticker:delete',
  'canvas:update',
  'layer:create',
  'layer:update',
  'layer:delete',
  'selection:change',
  'batch'
);

-- ============================================================================
-- SECTION 2: CANVAS OPERATIONS LOG TABLE
-- ============================================================================

-- Individual operations log for collaboration
CREATE TABLE canvas_operations_log (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- Canvas reference
    canvas_id UUID NOT NULL REFERENCES canvases(id) ON DELETE CASCADE,

    -- Operation details
    operation_type canvas_operation_type NOT NULL,
    target_id TEXT, -- Widget ID, sticker ID, or other entity ID

    -- Vector clock for conflict detection
    -- Format: { "userId": clockValue, ... }
    vector_clock JSONB NOT NULL DEFAULT '{}',

    -- The actual change data
    -- For updates: { before: {...}, after: {...} }
    -- For creates: { data: {...} }
    -- For deletes: { data: {...} } (snapshot before deletion)
    payload JSONB NOT NULL DEFAULT '{}',

    -- Who performed the operation
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    session_id TEXT, -- Collaboration session identifier

    -- Sequence number within the session (for ordering)
    sequence_number BIGINT,

    -- Server timestamp for ordering
    server_timestamp TIMESTAMPTZ DEFAULT NOW(),

    -- Client timestamp (for latency analysis)
    client_timestamp TIMESTAMPTZ,

    -- Was this operation applied successfully?
    applied BOOLEAN DEFAULT TRUE,

    -- If there was a conflict, how was it resolved?
    conflict_resolution TEXT, -- 'accepted', 'rejected', 'merged'

    -- Parent operation ID for undo chains
    parent_operation_id UUID REFERENCES canvas_operations_log(id) ON DELETE SET NULL,

    -- Is this an undo operation?
    is_undo BOOLEAN DEFAULT FALSE,

    -- Timestamp
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- SECTION 3: COLLABORATION SESSION METADATA
-- ============================================================================

-- Track collaboration sessions for a canvas
CREATE TABLE canvas_collaboration_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- Canvas reference
    canvas_id UUID NOT NULL REFERENCES canvases(id) ON DELETE CASCADE,

    -- Session identifier
    session_id TEXT NOT NULL,

    -- User who initiated or is part of this session
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,

    -- Session state
    started_at TIMESTAMPTZ DEFAULT NOW(),
    ended_at TIMESTAMPTZ,
    is_active BOOLEAN DEFAULT TRUE,

    -- Last known vector clock for this session
    vector_clock JSONB DEFAULT '{}',

    -- Last operation sequence number
    last_sequence_number BIGINT DEFAULT 0,

    -- Connection metadata
    connection_id TEXT,
    device_info JSONB DEFAULT '{}',

    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE(canvas_id, session_id, user_id)
);

-- ============================================================================
-- SECTION 4: CANVAS SYNC STATE
-- ============================================================================

-- Track the sync state for each canvas
CREATE TABLE canvas_sync_state (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

    -- Canvas reference
    canvas_id UUID NOT NULL UNIQUE REFERENCES canvases(id) ON DELETE CASCADE,

    -- Global vector clock for the canvas
    vector_clock JSONB DEFAULT '{}',

    -- Last operation ID that was successfully applied
    last_applied_operation_id UUID REFERENCES canvas_operations_log(id) ON DELETE SET NULL,

    -- Last sequence number across all sessions
    global_sequence_number BIGINT DEFAULT 0,

    -- Last full snapshot timestamp
    last_snapshot_at TIMESTAMPTZ,

    -- Total operation count (for analytics/cleanup)
    total_operations BIGINT DEFAULT 0,

    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- SECTION 5: INDEXES
-- ============================================================================

-- Operations log indexes
CREATE INDEX idx_canvas_operations_log_canvas_id ON canvas_operations_log(canvas_id);
CREATE INDEX idx_canvas_operations_log_canvas_timestamp ON canvas_operations_log(canvas_id, server_timestamp DESC);
CREATE INDEX idx_canvas_operations_log_target_id ON canvas_operations_log(canvas_id, target_id);
CREATE INDEX idx_canvas_operations_log_user_id ON canvas_operations_log(user_id);
CREATE INDEX idx_canvas_operations_log_type ON canvas_operations_log(operation_type);
CREATE INDEX idx_canvas_operations_log_sequence ON canvas_operations_log(canvas_id, sequence_number DESC);
CREATE INDEX idx_canvas_operations_log_session ON canvas_operations_log(session_id);

-- Session indexes
CREATE INDEX idx_canvas_collab_sessions_canvas_id ON canvas_collaboration_sessions(canvas_id);
CREATE INDEX idx_canvas_collab_sessions_user_id ON canvas_collaboration_sessions(user_id);
CREATE INDEX idx_canvas_collab_sessions_active ON canvas_collaboration_sessions(canvas_id, is_active) WHERE is_active = TRUE;

-- Sync state index
CREATE INDEX idx_canvas_sync_state_canvas_id ON canvas_sync_state(canvas_id);

-- ============================================================================
-- SECTION 6: TRIGGERS
-- ============================================================================

-- Update updated_at for collaboration sessions
CREATE TRIGGER update_canvas_collab_sessions_updated_at
    BEFORE UPDATE ON canvas_collaboration_sessions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Update updated_at for sync state
CREATE TRIGGER update_canvas_sync_state_updated_at
    BEFORE UPDATE ON canvas_sync_state
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Auto-increment global sequence and update sync state on new operation
CREATE OR REPLACE FUNCTION on_canvas_operation_insert()
RETURNS TRIGGER AS $$
BEGIN
    -- Update or create sync state
    INSERT INTO canvas_sync_state (canvas_id, last_applied_operation_id, total_operations)
    VALUES (NEW.canvas_id, NEW.id, 1)
    ON CONFLICT (canvas_id) DO UPDATE SET
        last_applied_operation_id = NEW.id,
        global_sequence_number = canvas_sync_state.global_sequence_number + 1,
        total_operations = canvas_sync_state.total_operations + 1,
        updated_at = NOW();

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER on_canvas_operation_insert_trigger
    AFTER INSERT ON canvas_operations_log
    FOR EACH ROW EXECUTE FUNCTION on_canvas_operation_insert();

-- ============================================================================
-- SECTION 7: HELPER FUNCTIONS
-- ============================================================================

-- Function to log a canvas operation
CREATE OR REPLACE FUNCTION log_canvas_operation(
    p_canvas_id UUID,
    p_operation_type canvas_operation_type,
    p_target_id TEXT,
    p_payload JSONB,
    p_user_id UUID,
    p_session_id TEXT DEFAULT NULL,
    p_vector_clock JSONB DEFAULT '{}'::JSONB,
    p_client_timestamp TIMESTAMPTZ DEFAULT NULL
) RETURNS UUID AS $$
DECLARE
    v_operation_id UUID;
    v_sequence_number BIGINT;
BEGIN
    -- Get next sequence number for this session
    IF p_session_id IS NOT NULL THEN
        SELECT COALESCE(last_sequence_number, 0) + 1 INTO v_sequence_number
        FROM canvas_collaboration_sessions
        WHERE canvas_id = p_canvas_id AND session_id = p_session_id AND user_id = p_user_id;

        -- Update session's last sequence number
        UPDATE canvas_collaboration_sessions
        SET last_sequence_number = v_sequence_number, updated_at = NOW()
        WHERE canvas_id = p_canvas_id AND session_id = p_session_id AND user_id = p_user_id;
    END IF;

    -- Insert the operation
    INSERT INTO canvas_operations_log (
        canvas_id,
        operation_type,
        target_id,
        payload,
        user_id,
        session_id,
        vector_clock,
        sequence_number,
        client_timestamp
    ) VALUES (
        p_canvas_id,
        p_operation_type,
        p_target_id,
        p_payload,
        p_user_id,
        p_session_id,
        p_vector_clock,
        v_sequence_number,
        p_client_timestamp
    ) RETURNING id INTO v_operation_id;

    RETURN v_operation_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to get operations since a given timestamp or operation
CREATE OR REPLACE FUNCTION get_canvas_operations_since(
    p_canvas_id UUID,
    p_since_timestamp TIMESTAMPTZ DEFAULT NULL,
    p_since_operation_id UUID DEFAULT NULL,
    p_limit INTEGER DEFAULT 100
) RETURNS TABLE(
    id UUID,
    operation_type canvas_operation_type,
    target_id TEXT,
    payload JSONB,
    user_id UUID,
    session_id TEXT,
    vector_clock JSONB,
    sequence_number BIGINT,
    server_timestamp TIMESTAMPTZ,
    applied BOOLEAN
) AS $$
BEGIN
    IF p_since_operation_id IS NOT NULL THEN
        -- Get operations after the specified operation
        RETURN QUERY
        SELECT
            ol.id,
            ol.operation_type,
            ol.target_id,
            ol.payload,
            ol.user_id,
            ol.session_id,
            ol.vector_clock,
            ol.sequence_number,
            ol.server_timestamp,
            ol.applied
        FROM canvas_operations_log ol
        WHERE ol.canvas_id = p_canvas_id
          AND ol.server_timestamp > (
              SELECT server_timestamp FROM canvas_operations_log WHERE canvas_operations_log.id = p_since_operation_id
          )
        ORDER BY ol.server_timestamp ASC
        LIMIT p_limit;
    ELSIF p_since_timestamp IS NOT NULL THEN
        -- Get operations after the specified timestamp
        RETURN QUERY
        SELECT
            ol.id,
            ol.operation_type,
            ol.target_id,
            ol.payload,
            ol.user_id,
            ol.session_id,
            ol.vector_clock,
            ol.sequence_number,
            ol.server_timestamp,
            ol.applied
        FROM canvas_operations_log ol
        WHERE ol.canvas_id = p_canvas_id
          AND ol.server_timestamp > p_since_timestamp
        ORDER BY ol.server_timestamp ASC
        LIMIT p_limit;
    ELSE
        -- Get most recent operations
        RETURN QUERY
        SELECT
            ol.id,
            ol.operation_type,
            ol.target_id,
            ol.payload,
            ol.user_id,
            ol.session_id,
            ol.vector_clock,
            ol.sequence_number,
            ol.server_timestamp,
            ol.applied
        FROM canvas_operations_log ol
        WHERE ol.canvas_id = p_canvas_id
        ORDER BY ol.server_timestamp DESC
        LIMIT p_limit;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to start a collaboration session
CREATE OR REPLACE FUNCTION start_collaboration_session(
    p_canvas_id UUID,
    p_user_id UUID,
    p_session_id TEXT,
    p_connection_id TEXT DEFAULT NULL,
    p_device_info JSONB DEFAULT '{}'::JSONB
) RETURNS UUID AS $$
DECLARE
    v_session_record_id UUID;
BEGIN
    -- End any existing active sessions for this user on this canvas
    UPDATE canvas_collaboration_sessions
    SET is_active = FALSE, ended_at = NOW()
    WHERE canvas_id = p_canvas_id
      AND user_id = p_user_id
      AND is_active = TRUE;

    -- Create new session
    INSERT INTO canvas_collaboration_sessions (
        canvas_id,
        session_id,
        user_id,
        connection_id,
        device_info
    ) VALUES (
        p_canvas_id,
        p_session_id,
        p_user_id,
        p_connection_id,
        p_device_info
    ) RETURNING id INTO v_session_record_id;

    -- Ensure sync state exists
    INSERT INTO canvas_sync_state (canvas_id)
    VALUES (p_canvas_id)
    ON CONFLICT (canvas_id) DO NOTHING;

    RETURN v_session_record_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to end a collaboration session
CREATE OR REPLACE FUNCTION end_collaboration_session(
    p_canvas_id UUID,
    p_user_id UUID,
    p_session_id TEXT
) RETURNS VOID AS $$
BEGIN
    UPDATE canvas_collaboration_sessions
    SET is_active = FALSE, ended_at = NOW()
    WHERE canvas_id = p_canvas_id
      AND user_id = p_user_id
      AND session_id = p_session_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to clean up old operations (for maintenance)
CREATE OR REPLACE FUNCTION cleanup_old_canvas_operations(
    p_canvas_id UUID,
    p_keep_days INTEGER DEFAULT 30,
    p_keep_count INTEGER DEFAULT 1000
) RETURNS INTEGER AS $$
DECLARE
    v_deleted_count INTEGER;
    v_cutoff_timestamp TIMESTAMPTZ;
    v_keep_from_id UUID;
BEGIN
    -- Calculate cutoff
    v_cutoff_timestamp := NOW() - (p_keep_days || ' days')::INTERVAL;

    -- Find the ID to keep from (keep at least p_keep_count most recent)
    SELECT id INTO v_keep_from_id
    FROM canvas_operations_log
    WHERE canvas_id = p_canvas_id
    ORDER BY server_timestamp DESC
    OFFSET p_keep_count
    LIMIT 1;

    -- Delete old operations
    WITH deleted AS (
        DELETE FROM canvas_operations_log
        WHERE canvas_id = p_canvas_id
          AND server_timestamp < v_cutoff_timestamp
          AND (v_keep_from_id IS NULL OR server_timestamp < (
              SELECT server_timestamp FROM canvas_operations_log WHERE id = v_keep_from_id
          ))
        RETURNING id
    )
    SELECT COUNT(*) INTO v_deleted_count FROM deleted;

    RETURN v_deleted_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- SECTION 8: ROW LEVEL SECURITY
-- ============================================================================

-- Enable RLS
ALTER TABLE canvas_operations_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE canvas_collaboration_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE canvas_sync_state ENABLE ROW LEVEL SECURITY;

-- Operations log policies
CREATE POLICY "View operations for accessible canvases"
    ON canvas_operations_log FOR SELECT
    USING (
        -- Canvas owner
        EXISTS (
            SELECT 1 FROM canvases
            WHERE canvases.id = canvas_operations_log.canvas_id
            AND canvases.user_id = auth.uid()
        )
        OR
        -- Canvas collaborator
        EXISTS (
            SELECT 1 FROM canvas_collaborators
            WHERE canvas_collaborators.canvas_id = canvas_operations_log.canvas_id
            AND canvas_collaborators.user_id = auth.uid()
        )
        OR
        -- Public canvas
        EXISTS (
            SELECT 1 FROM canvases
            WHERE canvases.id = canvas_operations_log.canvas_id
            AND canvases.visibility = 'public'
        )
    );

-- Insert via function only (SECURITY DEFINER)
CREATE POLICY "Insert operations via function"
    ON canvas_operations_log FOR INSERT
    WITH CHECK (
        -- Canvas owner
        EXISTS (
            SELECT 1 FROM canvases
            WHERE canvases.id = canvas_operations_log.canvas_id
            AND canvases.user_id = auth.uid()
        )
        OR
        -- Canvas editor
        EXISTS (
            SELECT 1 FROM canvas_collaborators
            WHERE canvas_collaborators.canvas_id = canvas_operations_log.canvas_id
            AND canvas_collaborators.user_id = auth.uid()
            AND canvas_collaborators.role IN ('editor', 'owner')
        )
    );

-- Session policies
CREATE POLICY "View own collaboration sessions"
    ON canvas_collaboration_sessions FOR SELECT
    USING (
        auth.uid() = user_id
        OR
        EXISTS (
            SELECT 1 FROM canvases
            WHERE canvases.id = canvas_collaboration_sessions.canvas_id
            AND canvases.user_id = auth.uid()
        )
    );

CREATE POLICY "Manage own collaboration sessions"
    ON canvas_collaboration_sessions FOR ALL
    USING (auth.uid() = user_id);

-- Sync state policies
CREATE POLICY "View sync state for accessible canvases"
    ON canvas_sync_state FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM canvases
            WHERE canvases.id = canvas_sync_state.canvas_id
            AND (
                canvases.user_id = auth.uid()
                OR canvases.visibility = 'public'
            )
        )
        OR
        EXISTS (
            SELECT 1 FROM canvas_collaborators
            WHERE canvas_collaborators.canvas_id = canvas_sync_state.canvas_id
            AND canvas_collaborators.user_id = auth.uid()
        )
    );

-- ============================================================================
-- DONE!
-- ============================================================================
