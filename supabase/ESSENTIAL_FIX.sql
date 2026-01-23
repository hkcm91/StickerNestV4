-- ============================================================================
-- ESSENTIAL FIX: Canvas & Social Tables with RLS
-- Run this in Supabase Dashboard → SQL Editor
-- This combines the critical parts needed for canvases and follows to work
-- ============================================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- SECTION 1: PROFILES TABLE (required for follows)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
    username TEXT UNIQUE,
    display_name TEXT,
    avatar_url TEXT,
    bio TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;

CREATE POLICY "Public profiles are viewable by everyone"
ON public.profiles FOR SELECT
TO anon, authenticated
USING (true);

CREATE POLICY "Users can insert their own profile"
ON public.profiles FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update own profile"
ON public.profiles FOR UPDATE
TO authenticated
USING (auth.uid() = id);

GRANT SELECT ON public.profiles TO anon;
GRANT ALL ON public.profiles TO authenticated;

-- ============================================================================
-- SECTION 2: FOLLOWS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.follows (
    follower_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    following_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    PRIMARY KEY (follower_id, following_id)
);

ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Follows are viewable by everyone" ON public.follows;
DROP POLICY IF EXISTS "Users can follow others" ON public.follows;
DROP POLICY IF EXISTS "Users can unfollow" ON public.follows;

CREATE POLICY "Follows are viewable by everyone"
ON public.follows FOR SELECT
TO anon, authenticated
USING (true);

CREATE POLICY "Users can follow others"
ON public.follows FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = follower_id);

CREATE POLICY "Users can unfollow"
ON public.follows FOR DELETE
TO authenticated
USING (auth.uid() = follower_id);

GRANT SELECT ON public.follows TO anon;
GRANT ALL ON public.follows TO authenticated;

-- ============================================================================
-- SECTION 3: CANVAS VISIBILITY ENUM
-- ============================================================================

DO $$ BEGIN
    CREATE TYPE canvas_visibility AS ENUM ('private', 'unlisted', 'public');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- ============================================================================
-- SECTION 4: CANVASES TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.canvases (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL DEFAULT 'Untitled Canvas',
    description TEXT,
    visibility canvas_visibility DEFAULT 'private',
    slug TEXT UNIQUE,
    width INTEGER DEFAULT 1920,
    height INTEGER DEFAULT 1080,
    background_config JSONB DEFAULT '{"type": "color", "color": "#0f0f19"}',
    sizing_mode TEXT DEFAULT 'responsive',
    preview_scroll_mode TEXT DEFAULT 'fixed',
    has_password BOOLEAN DEFAULT FALSE,
    password_hash TEXT,
    view_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.canvases ENABLE ROW LEVEL SECURITY;

-- Drop existing canvas policies
DROP POLICY IF EXISTS "Public canvases are viewable by everyone" ON public.canvases;
DROP POLICY IF EXISTS "Canvases viewable by owner, collaborators, or if public/unlisted" ON public.canvases;
DROP POLICY IF EXISTS "Authenticated users can create canvases" ON public.canvases;
DROP POLICY IF EXISTS "Users can update own canvases" ON public.canvases;
DROP POLICY IF EXISTS "Owners and editors can update canvases" ON public.canvases;
DROP POLICY IF EXISTS "Users can delete own canvases" ON public.canvases;
DROP POLICY IF EXISTS "anon_can_read_public_canvases" ON public.canvases;

-- Canvas SELECT policy - public/unlisted visible to all, private only to owner
CREATE POLICY "Canvases viewable by owner or if public/unlisted"
ON public.canvases FOR SELECT
TO anon, authenticated
USING (
    visibility = 'public'
    OR visibility = 'unlisted'
    OR auth.uid() = user_id
);

-- Canvas INSERT policy
CREATE POLICY "Authenticated users can create canvases"
ON public.canvases FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Canvas UPDATE policy
CREATE POLICY "Users can update own canvases"
ON public.canvases FOR UPDATE
TO authenticated
USING (auth.uid() = user_id);

-- Canvas DELETE policy
CREATE POLICY "Users can delete own canvases"
ON public.canvases FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

GRANT SELECT ON public.canvases TO anon;
GRANT ALL ON public.canvases TO authenticated;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_canvases_user_id ON public.canvases(user_id);
CREATE INDEX IF NOT EXISTS idx_canvases_visibility ON public.canvases(visibility);
CREATE INDEX IF NOT EXISTS idx_canvases_slug ON public.canvases(slug) WHERE slug IS NOT NULL;

-- ============================================================================
-- SECTION 5: WIDGET INSTANCES TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.widget_instances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    canvas_id UUID NOT NULL REFERENCES public.canvases(id) ON DELETE CASCADE,
    manifest_id TEXT NOT NULL,
    config JSONB DEFAULT '{}',
    position JSONB DEFAULT '{"x": 0, "y": 0}',
    size JSONB DEFAULT '{"width": 200, "height": 150}',
    z_index INTEGER DEFAULT 0,
    locked BOOLEAN DEFAULT FALSE,
    visible BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.widget_instances ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Widget instances follow canvas permissions" ON public.widget_instances;

CREATE POLICY "Widget instances follow canvas permissions"
ON public.widget_instances FOR ALL
TO anon, authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.canvases
        WHERE canvases.id = widget_instances.canvas_id
        AND (
            canvases.visibility = 'public'
            OR canvases.visibility = 'unlisted'
            OR auth.uid() = canvases.user_id
        )
    )
);

GRANT SELECT ON public.widget_instances TO anon;
GRANT ALL ON public.widget_instances TO authenticated;

CREATE INDEX IF NOT EXISTS idx_widget_instances_canvas_id ON public.widget_instances(canvas_id);

-- ============================================================================
-- SECTION 6: ENABLE REALTIME
-- ============================================================================

DO $$
BEGIN
    -- Add tables to realtime publication if not already added
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'profiles') THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.profiles;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'follows') THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.follows;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'canvases') THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.canvases;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = 'widget_instances') THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.widget_instances;
    END IF;
EXCEPTION
    WHEN undefined_object THEN
        RAISE NOTICE 'supabase_realtime publication does not exist, skipping';
END $$;

-- ============================================================================
-- SECTION 7: AUTO-CREATE PROFILE TRIGGER
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
    INSERT INTO public.profiles (id, username, display_name, avatar_url)
    VALUES (
        NEW.id,
        COALESCE(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1)),
        COALESCE(NEW.raw_user_meta_data->>'name', NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1)),
        NEW.raw_user_meta_data->>'avatar_url'
    )
    ON CONFLICT (id) DO UPDATE SET
        display_name = COALESCE(EXCLUDED.display_name, profiles.display_name),
        avatar_url = COALESCE(EXCLUDED.avatar_url, profiles.avatar_url),
        updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- VERIFY: Show created policies
-- ============================================================================

SELECT 'POLICIES CREATED:' as status;
SELECT tablename, policyname, cmd
FROM pg_policies
WHERE schemaname = 'public'
AND tablename IN ('profiles', 'follows', 'canvases', 'widget_instances')
ORDER BY tablename, policyname;
