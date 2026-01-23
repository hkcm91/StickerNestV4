-- ============================================================================
-- FIX: Follows Table RLS Policies
-- Run this in Supabase Dashboard → SQL Editor
-- ============================================================================

-- First, check if the follows table exists
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'follows') THEN
        RAISE NOTICE 'Creating follows table...';

        -- Create the follows table
        CREATE TABLE public.follows (
            follower_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
            following_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
            created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
            PRIMARY KEY (follower_id, following_id)
        );
    ELSE
        RAISE NOTICE 'Follows table already exists';
    END IF;
END $$;

-- Enable RLS on follows table
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;

-- Drop existing policies to avoid conflicts
DROP POLICY IF EXISTS "Follows are viewable by everyone" ON public.follows;
DROP POLICY IF EXISTS "Users can follow others" ON public.follows;
DROP POLICY IF EXISTS "Users can unfollow" ON public.follows;
DROP POLICY IF EXISTS "anon_can_read_follows" ON public.follows;

-- Create permissive SELECT policy for everyone (including anonymous)
CREATE POLICY "Follows are viewable by everyone"
ON public.follows FOR SELECT
TO anon, authenticated
USING (true);

-- Create INSERT policy for authenticated users
CREATE POLICY "Users can follow others"
ON public.follows FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = follower_id);

-- Create DELETE policy for authenticated users
CREATE POLICY "Users can unfollow"
ON public.follows FOR DELETE
TO authenticated
USING (auth.uid() = follower_id);

-- Enable realtime for follows table
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND tablename = 'follows'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.follows;
        RAISE NOTICE 'Added follows to supabase_realtime publication';
    ELSE
        RAISE NOTICE 'Follows already in supabase_realtime publication';
    END IF;
END $$;

-- Grant permissions
GRANT SELECT ON public.follows TO anon;
GRANT ALL ON public.follows TO authenticated;

-- Verify the policies are created
SELECT tablename, policyname, permissive, roles, cmd, qual
FROM pg_policies
WHERE tablename = 'follows';
