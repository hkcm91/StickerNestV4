-- ============================================================================
-- Migration 012: Sync user_profiles to profiles table
-- ============================================================================
-- The social layer (003_social_layer.sql) created a 'profiles' table for
-- follows, activities, etc. but this table was never populated.
-- User data lives in 'user_profiles' from 001_initial_schema.sql.
-- This migration syncs the data and adds triggers to keep them in sync.
-- ============================================================================

-- Step 1: Populate profiles table from user_profiles
INSERT INTO public.profiles (id, username, display_name, avatar_url, bio, created_at, updated_at)
SELECT
    user_id,  -- user_profiles.user_id becomes profiles.id
    username,
    display_name,
    avatar_url,
    bio,
    created_at,
    updated_at
FROM public.user_profiles
ON CONFLICT (id) DO UPDATE SET
    username = EXCLUDED.username,
    display_name = EXCLUDED.display_name,
    avatar_url = EXCLUDED.avatar_url,
    bio = EXCLUDED.bio,
    updated_at = EXCLUDED.updated_at;

-- Step 2: Create trigger function to sync user_profiles changes to profiles
CREATE OR REPLACE FUNCTION sync_user_profiles_to_profiles()
RETURNS TRIGGER AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        INSERT INTO public.profiles (id, username, display_name, avatar_url, bio, created_at, updated_at)
        VALUES (NEW.user_id, NEW.username, NEW.display_name, NEW.avatar_url, NEW.bio, NEW.created_at, NEW.updated_at)
        ON CONFLICT (id) DO UPDATE SET
            username = EXCLUDED.username,
            display_name = EXCLUDED.display_name,
            avatar_url = EXCLUDED.avatar_url,
            bio = EXCLUDED.bio,
            updated_at = EXCLUDED.updated_at;
        RETURN NEW;
    ELSIF TG_OP = 'UPDATE' THEN
        UPDATE public.profiles SET
            username = NEW.username,
            display_name = NEW.display_name,
            avatar_url = NEW.avatar_url,
            bio = NEW.bio,
            updated_at = NEW.updated_at
        WHERE id = NEW.user_id;
        RETURN NEW;
    ELSIF TG_OP = 'DELETE' THEN
        DELETE FROM public.profiles WHERE id = OLD.user_id;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Step 3: Create trigger on user_profiles table
DROP TRIGGER IF EXISTS sync_to_profiles_trigger ON public.user_profiles;
CREATE TRIGGER sync_to_profiles_trigger
    AFTER INSERT OR UPDATE OR DELETE ON public.user_profiles
    FOR EACH ROW EXECUTE FUNCTION sync_user_profiles_to_profiles();

-- Step 4: Grant necessary permissions
GRANT SELECT ON public.profiles TO anon, authenticated;
GRANT ALL ON public.profiles TO service_role;
