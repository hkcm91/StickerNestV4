-- ============================================================================
-- Migration 027: Profile Views, Close Friends
-- Author: AI Assistant
-- Date: 2026-01-25
-- Description: Add profile view tracking and close friends lists
-- ============================================================================

-- ROLLBACK INSTRUCTIONS:
-- To undo this migration, run the commands in the ROLLBACK section at bottom

BEGIN;

-- ============================================================================
-- 1. PROFILE VIEWS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.profile_views (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    viewer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL, -- NULL = anonymous
    source TEXT DEFAULT 'direct', -- Where view came from
    view_date DATE DEFAULT CURRENT_DATE NOT NULL, -- Date for rate limiting
    viewed_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Prevent spam views (same viewer, same profile within same day)
CREATE UNIQUE INDEX IF NOT EXISTS idx_profile_views_rate_limit
    ON public.profile_views(profile_id, viewer_id, view_date)
    WHERE viewer_id IS NOT NULL;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_profile_views_profile ON public.profile_views(profile_id, viewed_at DESC);
CREATE INDEX IF NOT EXISTS idx_profile_views_viewer ON public.profile_views(viewer_id) WHERE viewer_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_profile_views_date ON public.profile_views(profile_id, viewed_at);

-- ============================================================================
-- 2. FRIEND LISTS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.friend_lists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    icon TEXT, -- emoji or icon name
    is_default BOOLEAN DEFAULT false, -- System default lists
    is_secret BOOLEAN DEFAULT false, -- Hidden from list members
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,

    CONSTRAINT friend_lists_unique_name UNIQUE (owner_id, name)
);

-- Create default "Close Friends" list for each user via function
CREATE INDEX IF NOT EXISTS idx_friend_lists_owner ON public.friend_lists(owner_id);

-- ============================================================================
-- 3. FRIEND LIST MEMBERS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.friend_list_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    list_id UUID NOT NULL REFERENCES public.friend_lists(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    nickname TEXT, -- Optional nickname within list
    notes TEXT, -- Private notes about member
    added_at TIMESTAMPTZ DEFAULT now() NOT NULL,

    CONSTRAINT friend_list_members_unique UNIQUE (list_id, user_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_friend_list_members_list ON public.friend_list_members(list_id);
CREATE INDEX IF NOT EXISTS idx_friend_list_members_user ON public.friend_list_members(user_id);

-- ============================================================================
-- 4. UPDATE TRIGGERS
-- ============================================================================

DROP TRIGGER IF EXISTS update_friend_lists_updated_at ON public.friend_lists;
CREATE TRIGGER update_friend_lists_updated_at
    BEFORE UPDATE ON public.friend_lists
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================================
-- 5. AUTO-CREATE DEFAULT CLOSE FRIENDS LIST
-- ============================================================================

CREATE OR REPLACE FUNCTION public.create_default_friend_list()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.friend_lists (owner_id, name, description, is_default)
    VALUES (NEW.id, 'Close Friends', 'Your closest friends with special access', true)
    ON CONFLICT (owner_id, name) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger
DROP TRIGGER IF EXISTS on_profile_created_create_friend_list ON public.profiles;
CREATE TRIGGER on_profile_created_create_friend_list
    AFTER INSERT ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.create_default_friend_list();

-- ============================================================================
-- 6. ROW LEVEL SECURITY - PROFILE VIEWS
-- ============================================================================

ALTER TABLE public.profile_views ENABLE ROW LEVEL SECURITY;

-- Profile owners can view their profile views
DROP POLICY IF EXISTS "profile_views_select_own" ON public.profile_views;
CREATE POLICY "profile_views_select_own"
ON public.profile_views FOR SELECT
TO authenticated
USING (profile_id = (SELECT auth.uid()));

-- System/authenticated can insert views
DROP POLICY IF EXISTS "profile_views_insert" ON public.profile_views;
CREATE POLICY "profile_views_insert"
ON public.profile_views FOR INSERT
TO authenticated
WITH CHECK (true);

-- ============================================================================
-- 7. ROW LEVEL SECURITY - FRIEND LISTS
-- ============================================================================

ALTER TABLE public.friend_lists ENABLE ROW LEVEL SECURITY;

-- Owners can see their lists
DROP POLICY IF EXISTS "friend_lists_select_own" ON public.friend_lists;
CREATE POLICY "friend_lists_select_own"
ON public.friend_lists FOR SELECT
TO authenticated
USING (owner_id = (SELECT auth.uid()));

-- Owners can insert lists
DROP POLICY IF EXISTS "friend_lists_insert_own" ON public.friend_lists;
CREATE POLICY "friend_lists_insert_own"
ON public.friend_lists FOR INSERT
TO authenticated
WITH CHECK (owner_id = (SELECT auth.uid()));

-- Owners can update their lists (except default)
DROP POLICY IF EXISTS "friend_lists_update_own" ON public.friend_lists;
CREATE POLICY "friend_lists_update_own"
ON public.friend_lists FOR UPDATE
TO authenticated
USING (owner_id = (SELECT auth.uid()) AND is_default = false)
WITH CHECK (owner_id = (SELECT auth.uid()));

-- Owners can delete their lists (except default)
DROP POLICY IF EXISTS "friend_lists_delete_own" ON public.friend_lists;
CREATE POLICY "friend_lists_delete_own"
ON public.friend_lists FOR DELETE
TO authenticated
USING (owner_id = (SELECT auth.uid()) AND is_default = false);

-- ============================================================================
-- 8. ROW LEVEL SECURITY - FRIEND LIST MEMBERS
-- ============================================================================

ALTER TABLE public.friend_list_members ENABLE ROW LEVEL SECURITY;

-- List owners can view members
DROP POLICY IF EXISTS "friend_list_members_select_owner" ON public.friend_list_members;
CREATE POLICY "friend_list_members_select_owner"
ON public.friend_list_members FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.friend_lists
        WHERE id = list_id AND owner_id = (SELECT auth.uid())
    )
);

-- List owners can add members (must be friends)
DROP POLICY IF EXISTS "friend_list_members_insert_owner" ON public.friend_list_members;
CREATE POLICY "friend_list_members_insert_owner"
ON public.friend_list_members FOR INSERT
TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.friend_lists
        WHERE id = list_id AND owner_id = (SELECT auth.uid())
    )
    AND public.are_friends((SELECT auth.uid()), user_id)
);

-- List owners can update members
DROP POLICY IF EXISTS "friend_list_members_update_owner" ON public.friend_list_members;
CREATE POLICY "friend_list_members_update_owner"
ON public.friend_list_members FOR UPDATE
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.friend_lists
        WHERE id = list_id AND owner_id = (SELECT auth.uid())
    )
);

-- List owners can remove members
DROP POLICY IF EXISTS "friend_list_members_delete_owner" ON public.friend_list_members;
CREATE POLICY "friend_list_members_delete_owner"
ON public.friend_list_members FOR DELETE
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.friend_lists
        WHERE id = list_id AND owner_id = (SELECT auth.uid())
    )
);

-- ============================================================================
-- 9. HELPER FUNCTIONS
-- ============================================================================

-- Record profile view
CREATE OR REPLACE FUNCTION public.record_profile_view(
    p_profile_id UUID,
    p_source TEXT DEFAULT 'direct'
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_viewer_id UUID := auth.uid();
    v_exists BOOLEAN;
BEGIN
    -- Don't record self-views
    IF p_profile_id = v_viewer_id THEN
        RETURN false;
    END IF;

    -- Check if already viewed today (rate limiting)
    SELECT EXISTS(
        SELECT 1 FROM public.profile_views
        WHERE profile_id = p_profile_id
          AND viewer_id = v_viewer_id
          AND view_date = CURRENT_DATE
    ) INTO v_exists;

    IF v_exists THEN
        RETURN false;
    END IF;

    -- Insert view
    INSERT INTO public.profile_views (profile_id, viewer_id, source, view_date)
    VALUES (p_profile_id, v_viewer_id, p_source, CURRENT_DATE);

    RETURN true;
END;
$$;

-- Get profile view stats
CREATE OR REPLACE FUNCTION public.get_profile_view_stats(
    p_profile_id UUID,
    p_days INTEGER DEFAULT 30
)
RETURNS TABLE(
    total_views BIGINT,
    unique_viewers BIGINT,
    views_by_day JSONB
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
AS $$
BEGIN
    -- Only profile owner can view stats
    IF p_profile_id != auth.uid() THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT
        COUNT(*)::BIGINT AS total_views,
        COUNT(DISTINCT pv.viewer_id)::BIGINT AS unique_viewers,
        jsonb_object_agg(
            to_char(pv.viewed_at::date, 'YYYY-MM-DD'),
            day_count
        ) AS views_by_day
    FROM public.profile_views pv
    CROSS JOIN LATERAL (
        SELECT COUNT(*) AS day_count
        FROM public.profile_views
        WHERE profile_id = p_profile_id
          AND viewed_at::date = pv.viewed_at::date
    ) counts
    WHERE pv.profile_id = p_profile_id
      AND pv.viewed_at > now() - (p_days || ' days')::interval;
END;
$$;

-- Check if user is in someone's close friends list
CREATE OR REPLACE FUNCTION public.is_close_friend(
    p_owner_id UUID,
    p_user_id UUID
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.friend_list_members flm
        JOIN public.friend_lists fl ON fl.id = flm.list_id
        WHERE fl.owner_id = p_owner_id
          AND fl.name = 'Close Friends'
          AND flm.user_id = p_user_id
    );
$$;

-- Get all friend lists containing a user
CREATE OR REPLACE FUNCTION public.get_user_friend_lists(p_user_id UUID)
RETURNS TABLE(
    list_id UUID,
    list_name TEXT,
    owner_id UUID,
    owner_username TEXT,
    is_secret BOOLEAN,
    added_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
AS $$
BEGIN
    -- Users can only see non-secret lists they're in (or their own lists)
    RETURN QUERY
    SELECT
        fl.id AS list_id,
        fl.name AS list_name,
        fl.owner_id,
        p.username AS owner_username,
        fl.is_secret,
        flm.added_at
    FROM public.friend_list_members flm
    JOIN public.friend_lists fl ON fl.id = flm.list_id
    JOIN public.profiles p ON p.id = fl.owner_id
    WHERE flm.user_id = p_user_id
      AND (fl.is_secret = false OR fl.owner_id = auth.uid());
END;
$$;

-- Get close friends list for a user
CREATE OR REPLACE FUNCTION public.get_close_friends(p_user_id UUID DEFAULT NULL)
RETURNS TABLE(
    user_id UUID,
    username TEXT,
    display_name TEXT,
    avatar_url TEXT,
    added_at TIMESTAMPTZ
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID := COALESCE(p_user_id, auth.uid());
BEGIN
    -- Only the owner can view their close friends
    IF v_user_id != auth.uid() THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT
        p.id AS user_id,
        p.username,
        p.display_name,
        p.avatar_url,
        flm.added_at
    FROM public.friend_list_members flm
    JOIN public.friend_lists fl ON fl.id = flm.list_id
    JOIN public.profiles p ON p.id = flm.user_id
    WHERE fl.owner_id = v_user_id
      AND fl.name = 'Close Friends'
    ORDER BY flm.added_at DESC;
END;
$$;

-- Add user to close friends
CREATE OR REPLACE FUNCTION public.add_close_friend(p_friend_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_list_id UUID;
BEGIN
    -- Must be actual friends first
    IF NOT public.are_friends(v_user_id, p_friend_id) THEN
        RAISE EXCEPTION 'Must be friends to add to Close Friends';
    END IF;

    -- Get close friends list
    SELECT id INTO v_list_id
    FROM public.friend_lists
    WHERE owner_id = v_user_id AND name = 'Close Friends';

    IF v_list_id IS NULL THEN
        -- Create if doesn't exist
        INSERT INTO public.friend_lists (owner_id, name, is_default)
        VALUES (v_user_id, 'Close Friends', true)
        RETURNING id INTO v_list_id;
    END IF;

    -- Add to list
    INSERT INTO public.friend_list_members (list_id, user_id)
    VALUES (v_list_id, p_friend_id)
    ON CONFLICT (list_id, user_id) DO NOTHING;

    RETURN true;
END;
$$;

-- Remove user from close friends
CREATE OR REPLACE FUNCTION public.remove_close_friend(p_friend_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID := auth.uid();
BEGIN
    DELETE FROM public.friend_list_members
    WHERE list_id IN (
        SELECT id FROM public.friend_lists
        WHERE owner_id = v_user_id AND name = 'Close Friends'
    )
    AND user_id = p_friend_id;

    RETURN true;
END;
$$;

-- ============================================================================
-- 10. GRANTS
-- ============================================================================

GRANT EXECUTE ON FUNCTION public.record_profile_view(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_profile_view_stats(UUID, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_close_friend(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_friend_lists(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_close_friends(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_close_friend(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_close_friend(UUID) TO authenticated;

-- ============================================================================
-- 11. BACKFILL DEFAULT FRIEND LISTS
-- ============================================================================

INSERT INTO public.friend_lists (owner_id, name, description, is_default)
SELECT id, 'Close Friends', 'Your closest friends with special access', true
FROM public.profiles
WHERE id NOT IN (
    SELECT owner_id FROM public.friend_lists WHERE name = 'Close Friends'
)
ON CONFLICT (owner_id, name) DO NOTHING;

COMMIT;

-- ============================================================================
-- ROLLBACK (run manually if needed)
-- ============================================================================
/*
BEGIN;

-- Drop functions
DROP FUNCTION IF EXISTS public.remove_close_friend(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.add_close_friend(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.get_close_friends(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.get_user_friend_lists(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.is_close_friend(UUID, UUID) CASCADE;
DROP FUNCTION IF EXISTS public.get_profile_view_stats(UUID, INTEGER) CASCADE;
DROP FUNCTION IF EXISTS public.record_profile_view(UUID, TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.create_default_friend_list() CASCADE;

-- Drop triggers
DROP TRIGGER IF EXISTS on_profile_created_create_friend_list ON public.profiles;
DROP TRIGGER IF EXISTS update_friend_lists_updated_at ON public.friend_lists;

-- Drop tables
DROP TABLE IF EXISTS public.friend_list_members CASCADE;
DROP TABLE IF EXISTS public.friend_lists CASCADE;
DROP TABLE IF EXISTS public.profile_views CASCADE;

COMMIT;
*/
