-- Fix Follows RLS Policies
-- The original policies may have type mismatch issues between UUID and TEXT

-- Drop existing policies
DROP POLICY IF EXISTS "Follows are viewable by everyone" ON public.follows;
DROP POLICY IF EXISTS "Users can follow others" ON public.follows;
DROP POLICY IF EXISTS "Users can unfollow" ON public.follows;

-- Recreate policies with explicit type handling
-- SELECT: Anyone can view follows
CREATE POLICY "Follows are viewable by everyone"
ON public.follows FOR SELECT
USING (true);

-- INSERT: Users can only create follows where they are the follower
CREATE POLICY "Users can follow others"
ON public.follows FOR INSERT
WITH CHECK (auth.uid()::text = follower_id::text);

-- DELETE: Users can only delete their own follows
CREATE POLICY "Users can unfollow"
ON public.follows FOR DELETE
USING (auth.uid()::text = follower_id::text);

-- Also ensure RLS is enabled
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;
