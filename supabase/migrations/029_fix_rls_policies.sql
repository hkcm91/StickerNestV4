-- ============================================================================
-- Migration 029: Fix Missing RLS Policies
-- Author: AI Assistant
-- Date: 2026-01-25
-- Description: Add essential RLS policies for core tables
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. FOLLOWS TABLE POLICIES
-- ============================================================================

-- Drop any existing policies to avoid conflicts
DROP POLICY IF EXISTS "Follows are viewable by everyone" ON public.follows;
DROP POLICY IF EXISTS "Users can follow others" ON public.follows;
DROP POLICY IF EXISTS "Users can unfollow" ON public.follows;

-- SELECT: Anyone can view follows
CREATE POLICY "Follows are viewable by everyone"
ON public.follows FOR SELECT
TO anon, authenticated
USING (true);

-- INSERT: Users can only create follows where they are the follower
CREATE POLICY "Users can follow others"
ON public.follows FOR INSERT
TO authenticated
WITH CHECK (auth.uid()::text = follower_id);

-- DELETE: Users can only delete their own follows
CREATE POLICY "Users can unfollow"
ON public.follows FOR DELETE
TO authenticated
USING (auth.uid()::text = follower_id);

-- ============================================================================
-- 2. CANVASES TABLE POLICIES
-- ============================================================================

-- Drop existing policies to avoid conflicts
DROP POLICY IF EXISTS "Public canvases are viewable by everyone" ON public.canvases;
DROP POLICY IF EXISTS "Canvases viewable by owner, collaborators, or if public/unlisted" ON public.canvases;
DROP POLICY IF EXISTS "Canvases viewable by owner or if public/unlisted" ON public.canvases;
DROP POLICY IF EXISTS "Authenticated users can create canvases" ON public.canvases;
DROP POLICY IF EXISTS "Owners and editors can update canvases" ON public.canvases;
DROP POLICY IF EXISTS "Users can update own canvases" ON public.canvases;
DROP POLICY IF EXISTS "Users can delete own canvases" ON public.canvases;
DROP POLICY IF EXISTS "anon_can_read_public_canvases" ON public.canvases;
DROP POLICY IF EXISTS "Users can view unlisted canvases via slug" ON public.canvases;

-- SELECT: Public/unlisted canvases viewable by all, private only by owner
CREATE POLICY "Canvases viewable by owner or if public/unlisted"
ON public.canvases FOR SELECT
TO anon, authenticated
USING (
    visibility IN ('public', 'unlisted')
    OR user_id = auth.uid()::text
);

-- INSERT: Authenticated users can create canvases
CREATE POLICY "Authenticated users can create canvases"
ON public.canvases FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid()::text);

-- UPDATE: Only owners can update their canvases
CREATE POLICY "Users can update own canvases"
ON public.canvases FOR UPDATE
TO authenticated
USING (user_id = auth.uid()::text)
WITH CHECK (user_id = auth.uid()::text);

-- DELETE: Only owners can delete their canvases
CREATE POLICY "Users can delete own canvases"
ON public.canvases FOR DELETE
TO authenticated
USING (user_id = auth.uid()::text);

-- ============================================================================
-- 3. PROFILES TABLE POLICIES
-- ============================================================================

-- Drop existing policies to avoid conflicts
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Users can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Users can delete own profile" ON public.profiles;

-- SELECT: All profiles viewable (privacy handled at app level)
CREATE POLICY "Profiles are viewable by everyone"
ON public.profiles FOR SELECT
TO anon, authenticated
USING (true);

-- INSERT: Users can create their own profile
CREATE POLICY "Users can insert own profile"
ON public.profiles FOR INSERT
TO authenticated
WITH CHECK (id = auth.uid());

-- UPDATE: Users can update only their own profile
CREATE POLICY "Users can update own profile"
ON public.profiles FOR UPDATE
TO authenticated
USING (id = auth.uid())
WITH CHECK (id = auth.uid());

-- DELETE: Users can delete their own profile
CREATE POLICY "Users can delete own profile"
ON public.profiles FOR DELETE
TO authenticated
USING (id = auth.uid());

-- ============================================================================
-- 4. STICKERS TABLE POLICIES
-- ============================================================================

DROP POLICY IF EXISTS "Stickers are viewable by everyone" ON public.stickers;
DROP POLICY IF EXISTS "Authenticated users can manage stickers" ON public.stickers;

-- SELECT: All stickers viewable (stickers don't have user_id, ownership is via pack_id)
CREATE POLICY "Stickers are viewable by everyone"
ON public.stickers FOR SELECT
TO anon, authenticated
USING (true);

-- INSERT/UPDATE/DELETE: Allow authenticated users (ownership checked at pack level)
CREATE POLICY "Authenticated users can manage stickers"
ON public.stickers FOR ALL
TO authenticated
USING (true)
WITH CHECK (true);

-- ============================================================================
-- 5. BLOCKS TABLE POLICIES
-- ============================================================================

DROP POLICY IF EXISTS "Users can view their blocks" ON public.blocks;
DROP POLICY IF EXISTS "Users can block others" ON public.blocks;
DROP POLICY IF EXISTS "Users can unblock" ON public.blocks;

-- SELECT: Users can only view their own blocks
CREATE POLICY "Users can view their blocks"
ON public.blocks FOR SELECT
TO authenticated
USING (blocker_id = auth.uid()::text);

-- INSERT: Users can block others
CREATE POLICY "Users can block others"
ON public.blocks FOR INSERT
TO authenticated
WITH CHECK (blocker_id = auth.uid()::text);

-- DELETE: Users can unblock
CREATE POLICY "Users can unblock"
ON public.blocks FOR DELETE
TO authenticated
USING (blocker_id = auth.uid()::text);

-- ============================================================================
-- 6. NOTIFICATIONS TABLE POLICIES
-- ============================================================================

DROP POLICY IF EXISTS "Users can view own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can update own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can delete own notifications" ON public.notifications;

-- SELECT: Users can view their own notifications
CREATE POLICY "Users can view own notifications"
ON public.notifications FOR SELECT
TO authenticated
USING (user_id = auth.uid()::text);

-- UPDATE: Users can update their own notifications (mark as read)
CREATE POLICY "Users can update own notifications"
ON public.notifications FOR UPDATE
TO authenticated
USING (user_id = auth.uid()::text);

-- DELETE: Users can delete their own notifications
CREATE POLICY "Users can delete own notifications"
ON public.notifications FOR DELETE
TO authenticated
USING (user_id = auth.uid()::text);

COMMIT;

-- ============================================================================
-- ROLLBACK (run manually if needed)
-- ============================================================================
/*
BEGIN;

DROP POLICY IF EXISTS "Follows are viewable by everyone" ON public.follows;
DROP POLICY IF EXISTS "Users can follow others" ON public.follows;
DROP POLICY IF EXISTS "Users can unfollow" ON public.follows;

DROP POLICY IF EXISTS "Canvases viewable by owner or if public/unlisted" ON public.canvases;
DROP POLICY IF EXISTS "Authenticated users can create canvases" ON public.canvases;
DROP POLICY IF EXISTS "Users can update own canvases" ON public.canvases;
DROP POLICY IF EXISTS "Users can delete own canvases" ON public.canvases;

DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can delete own profile" ON public.profiles;

COMMIT;
*/
