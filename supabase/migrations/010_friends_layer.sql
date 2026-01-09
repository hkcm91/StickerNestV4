-- Migration: 010_friends_layer.sql
-- Author: AI Assistant
-- Date: 2026-01-09
-- Description: Add friends layer - mutual followers become friends
--              Friends get special privileges for invites, DMs, and visibility
--
-- ROLLBACK INSTRUCTIONS:
-- To undo this migration, run the commands in the ROLLBACK section at bottom

-- =============================================
-- FORWARD MIGRATION
-- =============================================

BEGIN;

-- =============================================
-- 1. FRIENDS HELPER FUNCTIONS
-- =============================================

-- Check if two users are friends (mutual followers)
CREATE OR REPLACE FUNCTION public.are_friends(user1 UUID, user2 UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.follows f1
        INNER JOIN public.follows f2
            ON f1.follower_id = f2.following_id
            AND f1.following_id = f2.follower_id
        WHERE f1.follower_id = user1
            AND f1.following_id = user2
    )
$$;

-- Get friend count for a user
CREATE OR REPLACE FUNCTION public.get_friend_count(p_user_id UUID)
RETURNS BIGINT
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
    SELECT COUNT(*)
    FROM public.follows f1
    INNER JOIN public.follows f2
        ON f1.follower_id = f2.following_id
        AND f1.following_id = f2.follower_id
    WHERE f1.follower_id = p_user_id
$$;

-- Get list of friends for a user
CREATE OR REPLACE FUNCTION public.get_friends(
    p_user_id UUID,
    p_limit INT DEFAULT 50,
    p_offset INT DEFAULT 0
)
RETURNS TABLE(
    friend_id UUID,
    username TEXT,
    display_name TEXT,
    avatar_url TEXT,
    bio TEXT,
    is_verified BOOLEAN,
    friends_since TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
    SELECT
        p.id AS friend_id,
        p.username,
        p.display_name,
        p.avatar_url,
        p.bio,
        COALESCE(up.is_verified, false) AS is_verified,
        -- Friends since = when mutual follow was established (later of two follow dates)
        GREATEST(f1.created_at, f2.created_at) AS friends_since
    FROM public.follows f1
    INNER JOIN public.follows f2
        ON f1.follower_id = f2.following_id
        AND f1.following_id = f2.follower_id
    INNER JOIN public.profiles p ON p.id = f1.following_id
    LEFT JOIN public.user_profiles up ON up.user_id = p.id
    WHERE f1.follower_id = p_user_id
    ORDER BY friends_since DESC
    LIMIT p_limit
    OFFSET p_offset
$$;

-- =============================================
-- 2. ENHANCED USER SEARCH WITH FRIEND STATUS
-- =============================================

-- Update search function to include friend status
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
    is_follower BOOLEAN,
    is_friend BOOLEAN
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
        ) AS is_follower,
        -- Are they friends (mutual followers)?
        public.are_friends(v_searcher_id, p.id) AS is_friend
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
        -- Friends first
        public.are_friends(v_searcher_id, p.id) DESC,
        -- Then mutual follows (people who follow back)
        EXISTS(SELECT 1 FROM public.follows WHERE follower_id = p.id AND following_id = v_searcher_id) DESC,
        -- Exact username match
        CASE WHEN LOWER(p.username) = LOWER(p_query) THEN 0 ELSE 1 END,
        -- Then starts with
        CASE WHEN LOWER(p.username) LIKE LOWER(p_query) || '%' THEN 0 ELSE 1 END,
        p.username
    LIMIT p_limit
    OFFSET p_offset;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- =============================================
-- 3. UPDATE PRIVACY SETTINGS FOR FRIENDS
-- =============================================

-- Add 'friends' option to allow_canvas_invites and allow_dms
ALTER TABLE public.user_privacy_settings
    DROP CONSTRAINT IF EXISTS user_privacy_settings_allow_canvas_invites_check,
    DROP CONSTRAINT IF EXISTS user_privacy_settings_allow_dms_check;

ALTER TABLE public.user_privacy_settings
    ADD CONSTRAINT user_privacy_settings_allow_canvas_invites_check
        CHECK (allow_canvas_invites IN ('everyone', 'friends', 'followers', 'following', 'none')),
    ADD CONSTRAINT user_privacy_settings_allow_dms_check
        CHECK (allow_dms IN ('everyone', 'friends', 'followers', 'following', 'none'));

-- =============================================
-- 4. UPDATE CAN INVITE FUNCTION FOR FRIENDS
-- =============================================

CREATE OR REPLACE FUNCTION public.can_invite_user_to_canvas(
    p_inviter_id UUID,
    p_invitee_id UUID
)
RETURNS BOOLEAN AS $$
DECLARE
    v_invite_setting TEXT;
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
        WHEN 'friends' THEN
            RETURN public.are_friends(p_inviter_id, p_invitee_id)
                AND NOT public.is_blocked(p_inviter_id, p_invitee_id);
        WHEN 'followers' THEN
            -- Invitee must be following the inviter
            RETURN EXISTS(
                SELECT 1 FROM public.follows
                WHERE follower_id = p_invitee_id AND following_id = p_inviter_id
            ) AND NOT public.is_blocked(p_inviter_id, p_invitee_id);
        WHEN 'following' THEN
            -- Inviter must be following the invitee
            RETURN EXISTS(
                SELECT 1 FROM public.follows
                WHERE follower_id = p_inviter_id AND following_id = p_invitee_id
            ) AND NOT public.is_blocked(p_inviter_id, p_invitee_id);
        WHEN 'none' THEN
            RETURN FALSE;
        ELSE
            RETURN NOT public.is_blocked(p_inviter_id, p_invitee_id);
    END CASE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- =============================================
-- 5. UPDATE CAN SEND DM FUNCTION FOR FRIENDS
-- =============================================

CREATE OR REPLACE FUNCTION public.can_send_dm_to_user(
    p_sender_id UUID,
    p_recipient_id UUID
)
RETURNS BOOLEAN AS $$
DECLARE
    v_dm_setting TEXT;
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
        WHEN 'friends' THEN
            RETURN public.are_friends(p_sender_id, p_recipient_id)
                AND NOT public.is_blocked(p_sender_id, p_recipient_id);
        WHEN 'followers' THEN
            -- Recipient must be following the sender
            RETURN EXISTS(
                SELECT 1 FROM public.follows
                WHERE follower_id = p_recipient_id AND following_id = p_sender_id
            ) AND NOT public.is_blocked(p_sender_id, p_recipient_id);
        WHEN 'following' THEN
            -- Sender must be following the recipient
            RETURN EXISTS(
                SELECT 1 FROM public.follows
                WHERE follower_id = p_sender_id AND following_id = p_recipient_id
            ) AND NOT public.is_blocked(p_sender_id, p_recipient_id);
        WHEN 'none' THEN
            RETURN FALSE;
        ELSE
            RETURN NOT public.is_blocked(p_sender_id, p_recipient_id);
    END CASE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- =============================================
-- 6. GET PRIVACY SETTINGS (updated for friends)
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
-- 7. PERFORMANCE INDEX FOR FRIEND LOOKUPS
-- =============================================

-- Index to speed up mutual follow (friend) lookups
CREATE INDEX IF NOT EXISTS idx_follows_mutual_lookup
ON public.follows(follower_id, following_id);

-- =============================================
-- 8. GRANT PERMISSIONS
-- =============================================

GRANT EXECUTE ON FUNCTION public.are_friends(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_friend_count(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_friends(UUID, INT, INT) TO authenticated;

COMMIT;

-- =============================================
-- ROLLBACK (run manually if needed)
-- =============================================
/*
BEGIN;

-- Drop new functions
DROP FUNCTION IF EXISTS public.are_friends(UUID, UUID) CASCADE;
DROP FUNCTION IF EXISTS public.get_friend_count(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.get_friends(UUID, INT, INT) CASCADE;

-- Drop index
DROP INDEX IF EXISTS idx_follows_mutual_lookup;

-- Restore original constraints (without 'friends' option)
ALTER TABLE public.user_privacy_settings
    DROP CONSTRAINT IF EXISTS user_privacy_settings_allow_canvas_invites_check,
    DROP CONSTRAINT IF EXISTS user_privacy_settings_allow_dms_check;

ALTER TABLE public.user_privacy_settings
    ADD CONSTRAINT user_privacy_settings_allow_canvas_invites_check
        CHECK (allow_canvas_invites IN ('everyone', 'followers', 'following', 'none')),
    ADD CONSTRAINT user_privacy_settings_allow_dms_check
        CHECK (allow_dms IN ('everyone', 'followers', 'following', 'none'));

-- Note: Functions can_invite_user_to_canvas, can_send_dm_to_user,
-- search_users_with_privacy, get_user_privacy_settings would need
-- to be restored from migration 009

COMMIT;
*/
