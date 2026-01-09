-- Migration: 009_user_privacy_settings.sql
-- Author: AI Assistant
-- Date: 2026-01-09
-- Description: Add user privacy settings for search/follow/invite controls
--              Enables granular control over discoverability and interaction permissions
--
-- ROLLBACK INSTRUCTIONS:
-- To undo this migration, run the commands in the ROLLBACK section at bottom

-- =============================================
-- FORWARD MIGRATION
-- =============================================

BEGIN;

-- =============================================
-- 1. USER PRIVACY SETTINGS TABLE
-- =============================================

CREATE TABLE IF NOT EXISTS public.user_privacy_settings (
    -- Primary key links to user profile
    user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,

    -- Discovery settings
    allow_search_by_email BOOLEAN DEFAULT false,
    allow_search_by_username BOOLEAN DEFAULT true,
    show_in_suggestions BOOLEAN DEFAULT true,

    -- Interaction settings
    allow_canvas_invites TEXT DEFAULT 'everyone'
        CHECK (allow_canvas_invites IN ('everyone', 'followers', 'following', 'none')),
    allow_follow_requests BOOLEAN DEFAULT true,
    allow_dms TEXT DEFAULT 'everyone'
        CHECK (allow_dms IN ('everyone', 'followers', 'following', 'none')),

    -- Profile visibility
    profile_visibility TEXT DEFAULT 'public'
        CHECK (profile_visibility IN ('public', 'followers_only', 'private')),

    -- Activity visibility
    show_activity_status BOOLEAN DEFAULT true,
    show_canvas_count BOOLEAN DEFAULT true,
    show_follower_count BOOLEAN DEFAULT true,

    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Performance index for lookups
CREATE INDEX idx_user_privacy_settings_visibility
ON public.user_privacy_settings(profile_visibility)
WHERE profile_visibility != 'public';

-- =============================================
-- 2. AUTO-CREATE PRIVACY SETTINGS FOR NEW USERS
-- =============================================

-- Trigger to create default privacy settings when a profile is created
CREATE OR REPLACE FUNCTION public.create_default_privacy_settings()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.user_privacy_settings (user_id)
    VALUES (NEW.id)
    ON CONFLICT (user_id) DO NOTHING;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger (only if it doesn't exist)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_trigger WHERE tgname = 'on_profile_created_create_privacy'
    ) THEN
        CREATE TRIGGER on_profile_created_create_privacy
            AFTER INSERT ON public.profiles
            FOR EACH ROW
            EXECUTE FUNCTION public.create_default_privacy_settings();
    END IF;
END $$;

-- =============================================
-- 3. AUTO-UPDATE TIMESTAMPS
-- =============================================

CREATE TRIGGER update_user_privacy_settings_updated_at
    BEFORE UPDATE ON public.user_privacy_settings
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- =============================================
-- 4. ROW LEVEL SECURITY
-- =============================================

ALTER TABLE public.user_privacy_settings ENABLE ROW LEVEL SECURITY;

-- Users can view their own privacy settings
CREATE POLICY "privacy_settings_select_own"
ON public.user_privacy_settings FOR SELECT
TO authenticated
USING (user_id = (SELECT auth.uid()));

-- Users can insert their own privacy settings (for initial setup)
CREATE POLICY "privacy_settings_insert_own"
ON public.user_privacy_settings FOR INSERT
TO authenticated
WITH CHECK (user_id = (SELECT auth.uid()));

-- Users can update their own privacy settings
CREATE POLICY "privacy_settings_update_own"
ON public.user_privacy_settings FOR UPDATE
TO authenticated
USING (user_id = (SELECT auth.uid()));

-- =============================================
-- 5. PRIVACY-AWARE USER SEARCH FUNCTION
-- =============================================

-- Function to search users while respecting privacy settings
CREATE OR REPLACE FUNCTION public.search_users_with_privacy(
    p_query TEXT,
    p_search_by TEXT DEFAULT 'all',  -- 'username', 'email', 'displayName', 'all'
    p_limit INT DEFAULT 20,
    p_offset INT DEFAULT 0,
    p_searcher_id UUID DEFAULT NULL
)
RETURNS TABLE(
    id UUID,
    username TEXT,
    display_name TEXT,
    avatar_url TEXT,
    bio TEXT,
    is_verified BOOLEAN,
    is_creator BOOLEAN,
    follower_count BIGINT,
    following_count BIGINT,
    canvas_count BIGINT,
    is_following BOOLEAN,
    is_follower BOOLEAN
) AS $$
DECLARE
    v_searcher_id UUID := COALESCE(p_searcher_id, auth.uid());
BEGIN
    RETURN QUERY
    SELECT
        p.id,
        p.username,
        p.display_name,
        p.avatar_url,
        p.bio,
        COALESCE(up.is_verified, false) AS is_verified,
        COALESCE(up.is_creator, false) AS is_creator,
        -- Respect show_follower_count setting
        CASE
            WHEN COALESCE(ups.show_follower_count, true) OR p.id = v_searcher_id
            THEN (SELECT COUNT(*) FROM public.follows WHERE following_id = p.id)
            ELSE 0
        END AS follower_count,
        -- Following count
        (SELECT COUNT(*) FROM public.follows WHERE follower_id = p.id) AS following_count,
        -- Respect show_canvas_count setting
        CASE
            WHEN COALESCE(ups.show_canvas_count, true) OR p.id = v_searcher_id
            THEN (SELECT COUNT(*) FROM public.canvases WHERE user_id = p.id AND visibility = 'public')
            ELSE 0
        END AS canvas_count,
        -- Is the searcher following this user?
        EXISTS(
            SELECT 1 FROM public.follows
            WHERE follower_id = v_searcher_id AND following_id = p.id
        ) AS is_following,
        -- Is this user following the searcher?
        EXISTS(
            SELECT 1 FROM public.follows
            WHERE follower_id = p.id AND following_id = v_searcher_id
        ) AS is_follower
    FROM public.profiles p
    LEFT JOIN public.user_privacy_settings ups ON ups.user_id = p.id
    LEFT JOIN public.user_profiles up ON up.user_id = p.id
    WHERE
        -- Privacy filter: respect profile_visibility
        (
            COALESCE(ups.profile_visibility, 'public') = 'public'
            OR p.id = v_searcher_id
            OR (
                ups.profile_visibility = 'followers_only'
                AND EXISTS(
                    SELECT 1 FROM public.follows
                    WHERE follower_id = p.id AND following_id = v_searcher_id
                )
            )
        )
        -- Block filter: exclude blocked users
        AND NOT public.is_blocked(v_searcher_id, p.id)
        -- Search filter based on search_by parameter
        AND (
            (
                p_search_by IN ('username', 'all')
                AND COALESCE(ups.allow_search_by_username, true)
                AND p.username ILIKE '%' || p_query || '%'
            )
            OR (
                p_search_by IN ('displayName', 'all')
                AND p.display_name ILIKE '%' || p_query || '%'
            )
            OR (
                p_search_by = 'email'
                AND COALESCE(ups.allow_search_by_email, false)
                AND EXISTS(
                    SELECT 1 FROM auth.users u
                    WHERE u.id = p.id AND LOWER(u.email) = LOWER(p_query)
                )
            )
        )
    ORDER BY
        -- Exact username match first
        CASE WHEN LOWER(p.username) = LOWER(p_query) THEN 0 ELSE 1 END,
        -- Then starts with
        CASE WHEN LOWER(p.username) LIKE LOWER(p_query) || '%' THEN 0 ELSE 1 END,
        p.username
    LIMIT p_limit
    OFFSET p_offset;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- =============================================
-- 6. CHECK IF USER CAN BE INVITED TO CANVAS
-- =============================================

CREATE OR REPLACE FUNCTION public.can_invite_user_to_canvas(
    p_inviter_id UUID,
    p_invitee_id UUID
)
RETURNS BOOLEAN AS $$
DECLARE
    v_invite_setting TEXT;
    v_is_following BOOLEAN;
    v_is_follower BOOLEAN;
BEGIN
    -- Get invitee's privacy setting
    SELECT allow_canvas_invites INTO v_invite_setting
    FROM public.user_privacy_settings
    WHERE user_id = p_invitee_id;

    -- Default to 'everyone' if not set
    v_invite_setting := COALESCE(v_invite_setting, 'everyone');

    -- Check based on setting
    CASE v_invite_setting
        WHEN 'everyone' THEN
            RETURN NOT public.is_blocked(p_inviter_id, p_invitee_id);
        WHEN 'followers' THEN
            -- Invitee must be following the inviter
            SELECT EXISTS(
                SELECT 1 FROM public.follows
                WHERE follower_id = p_invitee_id AND following_id = p_inviter_id
            ) INTO v_is_follower;
            RETURN v_is_follower AND NOT public.is_blocked(p_inviter_id, p_invitee_id);
        WHEN 'following' THEN
            -- Inviter must be following the invitee
            SELECT EXISTS(
                SELECT 1 FROM public.follows
                WHERE follower_id = p_inviter_id AND following_id = p_invitee_id
            ) INTO v_is_following;
            RETURN v_is_following AND NOT public.is_blocked(p_inviter_id, p_invitee_id);
        WHEN 'none' THEN
            RETURN FALSE;
        ELSE
            RETURN NOT public.is_blocked(p_inviter_id, p_invitee_id);
    END CASE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- =============================================
-- 7. CHECK IF USER CAN SEND DM
-- =============================================

CREATE OR REPLACE FUNCTION public.can_send_dm_to_user(
    p_sender_id UUID,
    p_recipient_id UUID
)
RETURNS BOOLEAN AS $$
DECLARE
    v_dm_setting TEXT;
    v_is_following BOOLEAN;
    v_is_follower BOOLEAN;
BEGIN
    -- Get recipient's privacy setting
    SELECT allow_dms INTO v_dm_setting
    FROM public.user_privacy_settings
    WHERE user_id = p_recipient_id;

    -- Default to 'everyone' if not set
    v_dm_setting := COALESCE(v_dm_setting, 'everyone');

    -- Check based on setting
    CASE v_dm_setting
        WHEN 'everyone' THEN
            RETURN NOT public.is_blocked(p_sender_id, p_recipient_id);
        WHEN 'followers' THEN
            -- Recipient must be following the sender
            SELECT EXISTS(
                SELECT 1 FROM public.follows
                WHERE follower_id = p_recipient_id AND following_id = p_sender_id
            ) INTO v_is_follower;
            RETURN v_is_follower AND NOT public.is_blocked(p_sender_id, p_recipient_id);
        WHEN 'following' THEN
            -- Sender must be following the recipient
            SELECT EXISTS(
                SELECT 1 FROM public.follows
                WHERE follower_id = p_sender_id AND following_id = p_recipient_id
            ) INTO v_is_following;
            RETURN v_is_following AND NOT public.is_blocked(p_sender_id, p_recipient_id);
        WHEN 'none' THEN
            RETURN FALSE;
        ELSE
            RETURN NOT public.is_blocked(p_sender_id, p_recipient_id);
    END CASE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- =============================================
-- 8. GET USER'S PRIVACY SETTINGS (with defaults)
-- =============================================

CREATE OR REPLACE FUNCTION public.get_user_privacy_settings(
    p_user_id UUID DEFAULT NULL
)
RETURNS TABLE(
    user_id UUID,
    allow_search_by_email BOOLEAN,
    allow_search_by_username BOOLEAN,
    show_in_suggestions BOOLEAN,
    allow_canvas_invites TEXT,
    allow_follow_requests BOOLEAN,
    allow_dms TEXT,
    profile_visibility TEXT,
    show_activity_status BOOLEAN,
    show_canvas_count BOOLEAN,
    show_follower_count BOOLEAN
) AS $$
DECLARE
    v_user_id UUID := COALESCE(p_user_id, auth.uid());
BEGIN
    RETURN QUERY
    SELECT
        v_user_id AS user_id,
        COALESCE(ups.allow_search_by_email, false),
        COALESCE(ups.allow_search_by_username, true),
        COALESCE(ups.show_in_suggestions, true),
        COALESCE(ups.allow_canvas_invites, 'everyone'),
        COALESCE(ups.allow_follow_requests, true),
        COALESCE(ups.allow_dms, 'everyone'),
        COALESCE(ups.profile_visibility, 'public'),
        COALESCE(ups.show_activity_status, true),
        COALESCE(ups.show_canvas_count, true),
        COALESCE(ups.show_follower_count, true)
    FROM public.user_privacy_settings ups
    WHERE ups.user_id = v_user_id;

    -- If no settings exist, return defaults
    IF NOT FOUND THEN
        RETURN QUERY SELECT
            v_user_id,
            false,  -- allow_search_by_email
            true,   -- allow_search_by_username
            true,   -- show_in_suggestions
            'everyone'::TEXT,  -- allow_canvas_invites
            true,   -- allow_follow_requests
            'everyone'::TEXT,  -- allow_dms
            'public'::TEXT,    -- profile_visibility
            true,   -- show_activity_status
            true,   -- show_canvas_count
            true;   -- show_follower_count
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- =============================================
-- 9. GRANT PERMISSIONS
-- =============================================

GRANT EXECUTE ON FUNCTION public.search_users_with_privacy(TEXT, TEXT, INT, INT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_invite_user_to_canvas(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_send_dm_to_user(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_privacy_settings(UUID) TO authenticated;

-- =============================================
-- 10. BACKFILL EXISTING USERS
-- =============================================

-- Create privacy settings for existing profiles that don't have them
INSERT INTO public.user_privacy_settings (user_id)
SELECT id FROM public.profiles
WHERE id NOT IN (SELECT user_id FROM public.user_privacy_settings)
ON CONFLICT (user_id) DO NOTHING;

COMMIT;

-- =============================================
-- ROLLBACK (run manually if needed)
-- =============================================
/*
BEGIN;

-- Drop functions first
DROP FUNCTION IF EXISTS public.get_user_privacy_settings(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.can_send_dm_to_user(UUID, UUID) CASCADE;
DROP FUNCTION IF EXISTS public.can_invite_user_to_canvas(UUID, UUID) CASCADE;
DROP FUNCTION IF EXISTS public.search_users_with_privacy(TEXT, TEXT, INT, INT, UUID) CASCADE;
DROP FUNCTION IF EXISTS public.create_default_privacy_settings() CASCADE;

-- Drop triggers
DROP TRIGGER IF EXISTS on_profile_created_create_privacy ON public.profiles;
DROP TRIGGER IF EXISTS update_user_privacy_settings_updated_at ON public.user_privacy_settings;

-- Drop table
DROP TABLE IF EXISTS public.user_privacy_settings CASCADE;

COMMIT;
*/
