-- ============================================================================
-- Migration 025: Mutes, Follow Requests, and Mentions
-- Author: AI Assistant
-- Date: 2026-01-25
-- Description: Add user mutes (soft-hide), follow requests (for private accounts),
--              and @mention tracking with enterprise-grade security
-- ============================================================================

-- ROLLBACK INSTRUCTIONS:
-- To undo this migration, run the commands in the ROLLBACK section at bottom

BEGIN;

-- ============================================================================
-- 0. HELPER FUNCTION (if not exists)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 1. USER MUTES TABLE
-- ============================================================================
-- Soft-hide users without blocking - they can still see you, but you don't see them

CREATE TABLE IF NOT EXISTS public.user_mutes (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    muter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    muted_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,

    -- Granular mute controls
    mute_posts BOOLEAN DEFAULT true,          -- Hide their posts/canvases from feed
    mute_notifications BOOLEAN DEFAULT true,   -- Hide notifications from them
    mute_dms BOOLEAN DEFAULT false,           -- Hide DMs from them (but still receive)
    mute_comments BOOLEAN DEFAULT false,      -- Hide their comments

    -- Temporary mutes
    expires_at TIMESTAMPTZ,                   -- NULL = permanent
    reason TEXT,                              -- Optional reason for personal reference

    created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,

    UNIQUE(muter_id, muted_id),
    CHECK (muter_id != muted_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_user_mutes_muter_id ON public.user_mutes(muter_id);
CREATE INDEX IF NOT EXISTS idx_user_mutes_muted_id ON public.user_mutes(muted_id);
CREATE INDEX IF NOT EXISTS idx_user_mutes_expires_at ON public.user_mutes(expires_at)
    WHERE expires_at IS NOT NULL;

-- Enable RLS
ALTER TABLE public.user_mutes ENABLE ROW LEVEL SECURITY;

-- RLS Policies
DROP POLICY IF EXISTS "user_mutes_select_own" ON public.user_mutes;
CREATE POLICY "user_mutes_select_own"
    ON public.user_mutes FOR SELECT
    TO authenticated
    USING (muter_id = auth.uid());

DROP POLICY IF EXISTS "user_mutes_insert_own" ON public.user_mutes;
CREATE POLICY "user_mutes_insert_own"
    ON public.user_mutes FOR INSERT
    TO authenticated
    WITH CHECK (muter_id = auth.uid() AND NOT public.is_blocked(auth.uid(), muted_id));

DROP POLICY IF EXISTS "user_mutes_update_own" ON public.user_mutes;
CREATE POLICY "user_mutes_update_own"
    ON public.user_mutes FOR UPDATE
    TO authenticated
    USING (muter_id = auth.uid());

DROP POLICY IF EXISTS "user_mutes_delete_own" ON public.user_mutes;
CREATE POLICY "user_mutes_delete_own"
    ON public.user_mutes FOR DELETE
    TO authenticated
    USING (muter_id = auth.uid());

-- Auto-update timestamp
DROP TRIGGER IF EXISTS update_user_mutes_updated_at ON public.user_mutes;
CREATE TRIGGER update_user_mutes_updated_at
    BEFORE UPDATE ON public.user_mutes
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================================
-- 2. FOLLOW REQUESTS TABLE (for private/approval-required accounts)
-- ============================================================================

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'follow_request_status') THEN
    CREATE TYPE follow_request_status AS ENUM ('pending', 'approved', 'rejected', 'cancelled');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.follow_requests (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    requester_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    target_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,

    status follow_request_status DEFAULT 'pending' NOT NULL,
    message TEXT,                             -- Optional message with request

    -- Response tracking
    responded_at TIMESTAMPTZ,
    rejection_reason TEXT,

    created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,

    UNIQUE(requester_id, target_id),
    CHECK (requester_id != target_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_follow_requests_requester_id ON public.follow_requests(requester_id);
CREATE INDEX IF NOT EXISTS idx_follow_requests_target_id ON public.follow_requests(target_id);
CREATE INDEX IF NOT EXISTS idx_follow_requests_status ON public.follow_requests(status)
    WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_follow_requests_created_at ON public.follow_requests(created_at DESC);

-- Enable RLS
ALTER TABLE public.follow_requests ENABLE ROW LEVEL SECURITY;

-- RLS Policies
DROP POLICY IF EXISTS "follow_requests_select_involved" ON public.follow_requests;
CREATE POLICY "follow_requests_select_involved"
    ON public.follow_requests FOR SELECT
    TO authenticated
    USING (
        requester_id = auth.uid()
        OR target_id = auth.uid()
    );

DROP POLICY IF EXISTS "follow_requests_insert_requester" ON public.follow_requests;
CREATE POLICY "follow_requests_insert_requester"
    ON public.follow_requests FOR INSERT
    TO authenticated
    WITH CHECK (
        requester_id = auth.uid()
        AND NOT public.is_blocked(auth.uid(), target_id)
        -- Only allow if target requires follow approval
        AND EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = target_id
            AND p.privacy_mode = 'private'
        )
    );

DROP POLICY IF EXISTS "follow_requests_update_target" ON public.follow_requests;
CREATE POLICY "follow_requests_update_target"
    ON public.follow_requests FOR UPDATE
    TO authenticated
    USING (target_id = auth.uid() OR requester_id = auth.uid());

DROP POLICY IF EXISTS "follow_requests_delete_involved" ON public.follow_requests;
CREATE POLICY "follow_requests_delete_involved"
    ON public.follow_requests FOR DELETE
    TO authenticated
    USING (requester_id = auth.uid() OR target_id = auth.uid());

-- Auto-update timestamp
DROP TRIGGER IF EXISTS update_follow_requests_updated_at ON public.follow_requests;
CREATE TRIGGER update_follow_requests_updated_at
    BEFORE UPDATE ON public.follow_requests
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================================
-- 3. MENTIONS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.mentions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    mentioner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    mentioned_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,

    -- Context of the mention
    context_type TEXT NOT NULL CHECK (context_type IN ('canvas', 'comment', 'chat', 'dm', 'activity', 'bio')),
    context_id TEXT NOT NULL,                 -- ID of the canvas/comment/etc

    -- Additional context
    excerpt TEXT,                             -- Snippet of text around mention
    position_start INTEGER,                   -- Character position in source
    position_end INTEGER,

    -- Status
    is_read BOOLEAN DEFAULT false,
    read_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ DEFAULT now() NOT NULL,

    CHECK (mentioner_id != mentioned_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_mentions_mentioned_id ON public.mentions(mentioned_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mentions_mentioner_id ON public.mentions(mentioner_id);
CREATE INDEX IF NOT EXISTS idx_mentions_context ON public.mentions(context_type, context_id);
CREATE INDEX IF NOT EXISTS idx_mentions_unread ON public.mentions(mentioned_id, is_read)
    WHERE is_read = false;

-- Enable RLS
ALTER TABLE public.mentions ENABLE ROW LEVEL SECURITY;

-- RLS Policies
DROP POLICY IF EXISTS "mentions_select_involved" ON public.mentions;
CREATE POLICY "mentions_select_involved"
    ON public.mentions FOR SELECT
    TO authenticated
    USING (
        (mentioned_id = auth.uid() OR mentioner_id = auth.uid())
        AND NOT public.is_blocked(auth.uid(),
            CASE WHEN mentioned_id = auth.uid() THEN mentioner_id ELSE mentioned_id END)
    );

DROP POLICY IF EXISTS "mentions_insert_mentioner" ON public.mentions;
CREATE POLICY "mentions_insert_mentioner"
    ON public.mentions FOR INSERT
    TO authenticated
    WITH CHECK (
        mentioner_id = auth.uid()
        AND NOT public.is_blocked(auth.uid(), mentioned_id)
    );

DROP POLICY IF EXISTS "mentions_update_mentioned" ON public.mentions;
CREATE POLICY "mentions_update_mentioned"
    ON public.mentions FOR UPDATE
    TO authenticated
    USING (mentioned_id = auth.uid());

DROP POLICY IF EXISTS "mentions_delete_mentioner" ON public.mentions;
CREATE POLICY "mentions_delete_mentioner"
    ON public.mentions FOR DELETE
    TO authenticated
    USING (mentioner_id = auth.uid());

-- ============================================================================
-- 4. HELPER FUNCTIONS
-- ============================================================================

-- Check if user is muted by another user
CREATE OR REPLACE FUNCTION public.is_muted(
    p_viewer_id UUID,
    p_target_id UUID
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.user_mutes
        WHERE muter_id = p_viewer_id
        AND muted_id = p_target_id
        AND (expires_at IS NULL OR expires_at > now())
    )
$$;

-- Check mute status with details
CREATE OR REPLACE FUNCTION public.get_mute_status(
    p_viewer_id UUID,
    p_target_id UUID
)
RETURNS TABLE(
    is_muted BOOLEAN,
    mute_posts BOOLEAN,
    mute_notifications BOOLEAN,
    mute_dms BOOLEAN,
    mute_comments BOOLEAN,
    expires_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
    SELECT
        true AS is_muted,
        m.mute_posts,
        m.mute_notifications,
        m.mute_dms,
        m.mute_comments,
        m.expires_at
    FROM public.user_mutes m
    WHERE m.muter_id = p_viewer_id
    AND m.muted_id = p_target_id
    AND (m.expires_at IS NULL OR m.expires_at > now())
    UNION ALL
    SELECT false, false, false, false, false, NULL
    WHERE NOT EXISTS (
        SELECT 1 FROM public.user_mutes
        WHERE muter_id = p_viewer_id
        AND muted_id = p_target_id
        AND (expires_at IS NULL OR expires_at > now())
    )
    LIMIT 1
$$;

-- Request to follow a private account
CREATE OR REPLACE FUNCTION public.request_follow(p_target_id UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_requester_id UUID := auth.uid();
    v_request_id UUID;
    v_target_privacy TEXT;
BEGIN
    -- Validate
    IF v_requester_id IS NULL THEN
        RAISE EXCEPTION 'Not authenticated';
    END IF;

    IF v_requester_id = p_target_id THEN
        RAISE EXCEPTION 'Cannot follow yourself';
    END IF;

    IF public.is_blocked(v_requester_id, p_target_id) THEN
        RAISE EXCEPTION 'Cannot follow this user';
    END IF;

    -- Check target's privacy mode
    SELECT privacy_mode INTO v_target_privacy
    FROM public.profiles
    WHERE id = p_target_id;

    IF v_target_privacy IS NULL THEN
        RAISE EXCEPTION 'User not found';
    END IF;

    -- If public profile, just follow directly
    IF v_target_privacy = 'public' THEN
        INSERT INTO public.follows (follower_id, following_id)
        VALUES (v_requester_id, p_target_id)
        ON CONFLICT DO NOTHING;
        RETURN NULL; -- No request needed
    END IF;

    -- Create or update follow request
    INSERT INTO public.follow_requests (requester_id, target_id, status)
    VALUES (v_requester_id, p_target_id, 'pending')
    ON CONFLICT (requester_id, target_id)
    DO UPDATE SET
        status = 'pending',
        responded_at = NULL,
        rejection_reason = NULL,
        updated_at = now()
    WHERE public.follow_requests.status IN ('rejected', 'cancelled')
    RETURNING id INTO v_request_id;

    RETURN v_request_id;
END;
$$;

-- Approve a follow request
CREATE OR REPLACE FUNCTION public.approve_follow_request(p_request_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_request RECORD;
BEGIN
    -- Get request and verify ownership
    SELECT * INTO v_request
    FROM public.follow_requests
    WHERE id = p_request_id
    AND target_id = v_user_id
    AND status = 'pending';

    IF v_request IS NULL THEN
        RAISE EXCEPTION 'Request not found or already processed';
    END IF;

    -- Update request status
    UPDATE public.follow_requests
    SET status = 'approved', responded_at = now(), updated_at = now()
    WHERE id = p_request_id;

    -- Create the follow relationship
    INSERT INTO public.follows (follower_id, following_id)
    VALUES (v_request.requester_id, v_user_id)
    ON CONFLICT DO NOTHING;

    -- Create notification for requester
    INSERT INTO public.notifications (recipient_id, actor_id, type, metadata)
    VALUES (
        v_request.requester_id,
        v_user_id,
        'follow',
        jsonb_build_object(
            'action', 'request_approved',
            'request_id', p_request_id
        )
    );

    RETURN true;
END;
$$;

-- Reject a follow request
CREATE OR REPLACE FUNCTION public.reject_follow_request(
    p_request_id UUID,
    p_reason TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID := auth.uid();
BEGIN
    UPDATE public.follow_requests
    SET
        status = 'rejected',
        responded_at = now(),
        rejection_reason = p_reason,
        updated_at = now()
    WHERE id = p_request_id
    AND target_id = v_user_id
    AND status = 'pending';

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Request not found or already processed';
    END IF;

    RETURN true;
END;
$$;

-- Parse text and create mentions
CREATE OR REPLACE FUNCTION public.parse_and_create_mentions(
    p_mentioner_id UUID,
    p_content TEXT,
    p_context_type TEXT,
    p_context_id TEXT
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_mention_count INTEGER := 0;
    v_match RECORD;
    v_mentioned_user_id UUID;
    v_username TEXT;
BEGIN
    -- Find all @username patterns
    FOR v_match IN
        SELECT
            (regexp_matches(p_content, '@([a-zA-Z0-9_]+)', 'g'))[1] AS username,
            position('@' || (regexp_matches(p_content, '@([a-zA-Z0-9_]+)', 'g'))[1] IN p_content) AS pos
    LOOP
        v_username := v_match.username;

        -- Look up user by username
        SELECT id INTO v_mentioned_user_id
        FROM public.profiles
        WHERE LOWER(username) = LOWER(v_username);

        -- Create mention if user exists and isn't the mentioner
        IF v_mentioned_user_id IS NOT NULL
           AND v_mentioned_user_id != p_mentioner_id
           AND NOT public.is_blocked(p_mentioner_id, v_mentioned_user_id) THEN

            INSERT INTO public.mentions (
                mentioner_id,
                mentioned_id,
                context_type,
                context_id,
                excerpt,
                position_start
            )
            VALUES (
                p_mentioner_id,
                v_mentioned_user_id,
                p_context_type,
                p_context_id,
                substring(p_content FROM GREATEST(1, v_match.pos - 20) FOR 50),
                v_match.pos
            )
            ON CONFLICT DO NOTHING;

            -- Create notification
            INSERT INTO public.notifications (recipient_id, actor_id, type, metadata)
            VALUES (
                v_mentioned_user_id,
                p_mentioner_id,
                'mention',
                jsonb_build_object(
                    'context_type', p_context_type,
                    'context_id', p_context_id,
                    'excerpt', substring(p_content FROM GREATEST(1, v_match.pos - 20) FOR 50)
                )
            );

            v_mention_count := v_mention_count + 1;
        END IF;
    END LOOP;

    RETURN v_mention_count;
END;
$$;

-- Get pending follow requests for a user
CREATE OR REPLACE FUNCTION public.get_pending_follow_requests(
    p_user_id UUID DEFAULT NULL,
    p_limit INTEGER DEFAULT 50,
    p_offset INTEGER DEFAULT 0
)
RETURNS TABLE(
    id UUID,
    requester_id UUID,
    requester_username TEXT,
    requester_display_name TEXT,
    requester_avatar_url TEXT,
    requester_is_verified BOOLEAN,
    message TEXT,
    created_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
    SELECT
        fr.id,
        fr.requester_id,
        p.username AS requester_username,
        p.display_name AS requester_display_name,
        p.avatar_url AS requester_avatar_url,
        p.is_verified AS requester_is_verified,
        fr.message,
        fr.created_at
    FROM public.follow_requests fr
    INNER JOIN public.profiles p ON p.id = fr.requester_id
    WHERE fr.target_id = COALESCE(p_user_id, auth.uid())
    AND fr.status = 'pending'
    ORDER BY fr.created_at DESC
    LIMIT p_limit
    OFFSET p_offset
$$;

-- ============================================================================
-- 5. REALTIME CONFIGURATION
-- ============================================================================

-- Add to realtime publication if not already there
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'follow_requests'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.follow_requests;
  END IF;
EXCEPTION WHEN OTHERS THEN
  -- Ignore if publication doesn't exist or table already added
  NULL;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'mentions'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.mentions;
  END IF;
EXCEPTION WHEN OTHERS THEN
  -- Ignore if publication doesn't exist or table already added
  NULL;
END $$;

-- ============================================================================
-- 6. GRANTS
-- ============================================================================

GRANT EXECUTE ON FUNCTION public.is_muted(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_mute_status(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.request_follow(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_follow_request(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_follow_request(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.parse_and_create_mentions(UUID, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_pending_follow_requests(UUID, INTEGER, INTEGER) TO authenticated;

COMMIT;

-- ============================================================================
-- ROLLBACK (run manually if needed)
-- ============================================================================
/*
BEGIN;

-- Remove from realtime
ALTER PUBLICATION supabase_realtime DROP TABLE IF EXISTS public.follow_requests;
ALTER PUBLICATION supabase_realtime DROP TABLE IF EXISTS public.mentions;

-- Drop functions
DROP FUNCTION IF EXISTS public.get_pending_follow_requests(UUID, INTEGER, INTEGER) CASCADE;
DROP FUNCTION IF EXISTS public.parse_and_create_mentions(UUID, TEXT, TEXT, TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.reject_follow_request(UUID, TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.approve_follow_request(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.request_follow(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.get_mute_status(UUID, UUID) CASCADE;
DROP FUNCTION IF EXISTS public.is_muted(UUID, UUID) CASCADE;

-- Drop triggers
DROP TRIGGER IF EXISTS update_follow_requests_updated_at ON public.follow_requests;
DROP TRIGGER IF EXISTS update_user_mutes_updated_at ON public.user_mutes;

-- Drop tables
DROP TABLE IF EXISTS public.mentions CASCADE;
DROP TABLE IF EXISTS public.follow_requests CASCADE;
DROP TABLE IF EXISTS public.user_mutes CASCADE;

-- Drop types
DROP TYPE IF EXISTS follow_request_status CASCADE;

COMMIT;
*/
