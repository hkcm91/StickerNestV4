-- ============================================================================
-- Migration 024: Profile Consolidation
-- Author: AI Assistant
-- Date: 2026-01-25
-- Description: Consolidate duplicate profile systems (public.profiles + user_profiles)
--              Keep public.profiles as source of truth, extend with missing fields
-- ============================================================================

-- ROLLBACK INSTRUCTIONS:
-- To undo this migration, run the commands in the ROLLBACK section at bottom

BEGIN;

-- ============================================================================
-- 1. EXTEND public.profiles WITH MISSING COLUMNS FROM user_profiles
-- ============================================================================

-- Add social and extended profile fields
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS banner_url TEXT,
    ADD COLUMN IF NOT EXISTS website TEXT,
    ADD COLUMN IF NOT EXISTS location TEXT,
    ADD COLUMN IF NOT EXISTS twitter_handle TEXT,
    ADD COLUMN IF NOT EXISTS github_handle TEXT,
    ADD COLUMN IF NOT EXISTS discord_handle TEXT;

-- Add privacy and visibility settings
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS privacy_mode TEXT DEFAULT 'public'
        CHECK (privacy_mode IN ('public', 'friends_only', 'private')),
    ADD COLUMN IF NOT EXISTS show_online_status BOOLEAN DEFAULT true,
    ADD COLUMN IF NOT EXISTS allow_dms BOOLEAN DEFAULT true;

-- Add stats and verification fields
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS canvas_count INTEGER DEFAULT 0,
    ADD COLUMN IF NOT EXISTS is_verified BOOLEAN DEFAULT false,
    ADD COLUMN IF NOT EXISTS is_creator BOOLEAN DEFAULT false,
    ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'user'
        CHECK (role IN ('user', 'creator', 'admin', 'moderator'));

-- Add email for consistency (optional, synced from auth.users)
ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS email TEXT;

-- ============================================================================
-- 2. CREATE INDEXES FOR NEW COLUMNS
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_profiles_privacy_mode
    ON public.profiles(privacy_mode)
    WHERE privacy_mode != 'public';

CREATE INDEX IF NOT EXISTS idx_profiles_is_verified
    ON public.profiles(is_verified)
    WHERE is_verified = true;

CREATE INDEX IF NOT EXISTS idx_profiles_is_creator
    ON public.profiles(is_creator)
    WHERE is_creator = true;

CREATE INDEX IF NOT EXISTS idx_profiles_role
    ON public.profiles(role)
    WHERE role != 'user';

CREATE INDEX IF NOT EXISTS idx_profiles_canvas_count
    ON public.profiles(canvas_count DESC);

-- ============================================================================
-- 3. CREATE COMPATIBILITY VIEW FOR PRISMA (user_profiles_compat)
-- ============================================================================

-- This view provides backward compatibility for code expecting user_profiles structure
CREATE OR REPLACE VIEW public.user_profiles_compat AS
SELECT
    p.id,
    p.id AS user_id,  -- user_profiles had separate id and user_id
    p.display_name,
    p.bio,
    p.avatar_url,
    p.banner_url,
    p.website,
    p.location,
    p.twitter_handle,
    p.github_handle,
    p.discord_handle,
    p.privacy_mode,
    p.show_online_status,
    p.allow_dms,
    p.follower_count,
    p.following_count,
    p.canvas_count,
    p.is_verified,
    p.is_creator,
    p.created_at,
    p.updated_at
FROM public.profiles p;

-- ============================================================================
-- 4. MIGRATE EXISTING DATA FROM user_profiles TO profiles (if any exists)
-- ============================================================================

-- Only update profiles that have corresponding user_profiles entries
-- This is a safe merge - only fills in NULL values
-- Only use columns that exist in user_profiles:
-- display_name, bio, avatar_url, banner_url, website, location,
-- twitter_handle, github_handle, discord_handle, privacy_mode,
-- show_online_status, allow_dms, canvas_count, is_verified
UPDATE public.profiles p
SET
    banner_url = COALESCE(p.banner_url, up.banner_url),
    website = COALESCE(p.website, up.website),
    location = COALESCE(p.location, up.location),
    twitter_handle = COALESCE(p.twitter_handle, up.twitter_handle),
    github_handle = COALESCE(p.github_handle, up.github_handle),
    discord_handle = COALESCE(p.discord_handle, up.discord_handle),
    privacy_mode = COALESCE(p.privacy_mode, up.privacy_mode::TEXT),
    show_online_status = COALESCE(p.show_online_status, up.show_online_status),
    allow_dms = COALESCE(p.allow_dms, up.allow_dms),
    canvas_count = COALESCE(NULLIF(p.canvas_count, 0), up.canvas_count),
    is_verified = COALESCE(p.is_verified, up.is_verified),
    display_name = COALESCE(p.display_name, up.display_name),
    bio = COALESCE(p.bio, up.bio),
    avatar_url = COALESCE(p.avatar_url, up.avatar_url)
FROM user_profiles up
WHERE p.id = up.user_id::UUID;

-- ============================================================================
-- 5. UPDATE handle_new_user() TRIGGER TO POPULATE EXTENDED FIELDS
-- ============================================================================

-- Check if there's an existing trigger and update the function
CREATE OR REPLACE FUNCTION public.handle_new_profile()
RETURNS TRIGGER AS $$
BEGIN
    -- Initialize extended profile fields with defaults
    NEW.privacy_mode := COALESCE(NEW.privacy_mode, 'public');
    NEW.show_online_status := COALESCE(NEW.show_online_status, true);
    NEW.allow_dms := COALESCE(NEW.allow_dms, true);
    NEW.canvas_count := COALESCE(NEW.canvas_count, 0);
    NEW.is_verified := COALESCE(NEW.is_verified, false);
    NEW.is_creator := COALESCE(NEW.is_creator, false);
    NEW.role := COALESCE(NEW.role, 'user');
    NEW.follower_count := COALESCE(NEW.follower_count, 0);
    NEW.following_count := COALESCE(NEW.following_count, 0);

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger if it doesn't exist
DROP TRIGGER IF EXISTS on_profile_insert_set_defaults ON public.profiles;
CREATE TRIGGER on_profile_insert_set_defaults
    BEFORE INSERT ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_new_profile();

-- ============================================================================
-- 6. SYNC CANVAS COUNT FUNCTION
-- ============================================================================

-- Function to recalculate canvas count for a user
CREATE OR REPLACE FUNCTION public.sync_canvas_count(p_user_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_count
    FROM public.canvases
    WHERE user_id = p_user_id;

    UPDATE public.profiles
    SET canvas_count = v_count
    WHERE id = p_user_id;

    RETURN v_count;
END;
$$;

-- Trigger to update canvas count on canvas insert/delete
CREATE OR REPLACE FUNCTION public.update_profile_canvas_count()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        UPDATE public.profiles
        SET canvas_count = canvas_count + 1
        WHERE id = NEW.user_id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        UPDATE public.profiles
        SET canvas_count = GREATEST(0, canvas_count - 1)
        WHERE id = OLD.user_id;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger on canvases table
DROP TRIGGER IF EXISTS on_canvas_update_profile_count ON public.canvases;
CREATE TRIGGER on_canvas_update_profile_count
    AFTER INSERT OR DELETE ON public.canvases
    FOR EACH ROW
    EXECUTE FUNCTION public.update_profile_canvas_count();

-- ============================================================================
-- 7. HELPER FUNCTION: GET FULL PROFILE
-- ============================================================================

CREATE OR REPLACE FUNCTION public.get_full_profile(
    p_user_id UUID,
    p_viewer_id UUID DEFAULT NULL
)
RETURNS TABLE(
    id UUID,
    username TEXT,
    display_name TEXT,
    avatar_url TEXT,
    banner_url TEXT,
    bio TEXT,
    website TEXT,
    location TEXT,
    twitter_handle TEXT,
    github_handle TEXT,
    discord_handle TEXT,
    privacy_mode TEXT,
    show_online_status BOOLEAN,
    allow_dms BOOLEAN,
    follower_count INTEGER,
    following_count INTEGER,
    canvas_count INTEGER,
    is_verified BOOLEAN,
    is_creator BOOLEAN,
    role TEXT,
    is_own_profile BOOLEAN,
    is_following BOOLEAN,
    is_follower BOOLEAN,
    is_friend BOOLEAN,
    is_blocked BOOLEAN,
    can_view BOOLEAN,
    can_dm BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
AS $$
DECLARE
    v_viewer UUID := COALESCE(p_viewer_id, auth.uid());
    v_privacy TEXT;
    v_is_friend BOOLEAN;
    v_is_following_viewer BOOLEAN;
BEGIN
    -- Get privacy mode
    SELECT p.privacy_mode INTO v_privacy
    FROM public.profiles p
    WHERE p.id = p_user_id;

    -- Check friend status
    v_is_friend := public.are_friends(v_viewer, p_user_id);

    -- Check if target follows viewer
    SELECT EXISTS(
        SELECT 1 FROM public.follows
        WHERE follower_id = p_user_id AND following_id = v_viewer
    ) INTO v_is_following_viewer;

    RETURN QUERY
    SELECT
        p.id,
        p.username,
        p.display_name,
        p.avatar_url,
        p.banner_url,
        p.bio,
        p.website,
        p.location,
        p.twitter_handle,
        p.github_handle,
        p.discord_handle,
        p.privacy_mode,
        p.show_online_status,
        p.allow_dms,
        p.follower_count,
        p.following_count,
        p.canvas_count,
        p.is_verified,
        p.is_creator,
        p.role,
        -- Computed fields
        (p.id = v_viewer) AS is_own_profile,
        EXISTS(SELECT 1 FROM public.follows WHERE follower_id = v_viewer AND following_id = p.id) AS is_following,
        v_is_following_viewer AS is_follower,
        v_is_friend AS is_friend,
        public.is_blocked(v_viewer, p.id) AS is_blocked,
        -- Can view based on privacy
        (
            p.id = v_viewer
            OR v_privacy = 'public'
            OR (v_privacy = 'friends_only' AND v_is_friend)
            OR (v_privacy = 'private' AND p.id = v_viewer)
        ) AS can_view,
        -- Can DM based on settings
        public.can_send_dm_to_user(v_viewer, p.id) AS can_dm
    FROM public.profiles p
    WHERE p.id = p_user_id;
END;
$$;

-- ============================================================================
-- 8. GRANTS
-- ============================================================================

GRANT EXECUTE ON FUNCTION public.sync_canvas_count(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_full_profile(UUID, UUID) TO authenticated;

COMMIT;

-- ============================================================================
-- ROLLBACK (run manually if needed)
-- ============================================================================
/*
BEGIN;

-- Drop functions
DROP FUNCTION IF EXISTS public.get_full_profile(UUID, UUID) CASCADE;
DROP FUNCTION IF EXISTS public.sync_canvas_count(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.update_profile_canvas_count() CASCADE;
DROP FUNCTION IF EXISTS public.handle_new_profile() CASCADE;

-- Drop triggers
DROP TRIGGER IF EXISTS on_canvas_update_profile_count ON public.canvases;
DROP TRIGGER IF EXISTS on_profile_insert_set_defaults ON public.profiles;

-- Drop view
DROP VIEW IF EXISTS public.user_profiles_compat CASCADE;

-- Drop indexes
DROP INDEX IF EXISTS idx_profiles_privacy_mode;
DROP INDEX IF EXISTS idx_profiles_is_verified;
DROP INDEX IF EXISTS idx_profiles_is_creator;
DROP INDEX IF EXISTS idx_profiles_role;
DROP INDEX IF EXISTS idx_profiles_canvas_count;

-- Remove columns (if needed - DANGER: data loss)
-- ALTER TABLE public.profiles
--     DROP COLUMN IF EXISTS banner_url,
--     DROP COLUMN IF EXISTS website,
--     DROP COLUMN IF EXISTS location,
--     DROP COLUMN IF EXISTS twitter_handle,
--     DROP COLUMN IF EXISTS github_handle,
--     DROP COLUMN IF EXISTS discord_handle,
--     DROP COLUMN IF EXISTS privacy_mode,
--     DROP COLUMN IF EXISTS show_online_status,
--     DROP COLUMN IF EXISTS allow_dms,
--     DROP COLUMN IF EXISTS canvas_count,
--     DROP COLUMN IF EXISTS is_verified,
--     DROP COLUMN IF EXISTS is_creator,
--     DROP COLUMN IF EXISTS role,
--     DROP COLUMN IF EXISTS email;

COMMIT;
*/
