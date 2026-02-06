-- ============================================================================
-- Migration 033: Fix RLS Policy UUID/TEXT Type Mismatch
-- Date: 2026-02-06
-- Description: Remove unnecessary ::text casts from auth.uid() in RLS policies.
--   All user_id / follower_id / blocker_id columns are UUID, and auth.uid()
--   already returns UUID, so the ::text cast causes a type mismatch that
--   prevents RLS comparisons from matching.
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. CANVASES TABLE - Fix user_id comparisons
-- ============================================================================

DROP POLICY IF EXISTS "Canvases viewable by owner or if public/unlisted" ON public.canvases;
DROP POLICY IF EXISTS "Authenticated users can create canvases" ON public.canvases;
DROP POLICY IF EXISTS "Users can update own canvases" ON public.canvases;
DROP POLICY IF EXISTS "Users can delete own canvases" ON public.canvases;

CREATE POLICY "Canvases viewable by owner or if public/unlisted"
ON public.canvases FOR SELECT
TO anon, authenticated
USING (
    visibility IN ('public', 'unlisted')
    OR user_id = auth.uid()
);

CREATE POLICY "Authenticated users can create canvases"
ON public.canvases FOR INSERT
TO authenticated
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own canvases"
ON public.canvases FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can delete own canvases"
ON public.canvases FOR DELETE
TO authenticated
USING (user_id = auth.uid());

-- ============================================================================
-- 2. FOLLOWS TABLE - Fix follower_id comparisons
-- ============================================================================

DROP POLICY IF EXISTS "Users can follow others" ON public.follows;
DROP POLICY IF EXISTS "Users can unfollow" ON public.follows;

CREATE POLICY "Users can follow others"
ON public.follows FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = follower_id);

CREATE POLICY "Users can unfollow"
ON public.follows FOR DELETE
TO authenticated
USING (auth.uid() = follower_id);

-- ============================================================================
-- 3. BLOCKS TABLE - Fix blocker_id comparisons
-- ============================================================================

DROP POLICY IF EXISTS "Users can view their blocks" ON public.blocks;
DROP POLICY IF EXISTS "Users can block others" ON public.blocks;
DROP POLICY IF EXISTS "Users can unblock" ON public.blocks;

CREATE POLICY "Users can view their blocks"
ON public.blocks FOR SELECT
TO authenticated
USING (blocker_id = auth.uid());

CREATE POLICY "Users can block others"
ON public.blocks FOR INSERT
TO authenticated
WITH CHECK (blocker_id = auth.uid());

CREATE POLICY "Users can unblock"
ON public.blocks FOR DELETE
TO authenticated
USING (blocker_id = auth.uid());

-- ============================================================================
-- 4. NOTIFICATIONS TABLE - Fix user_id comparisons
-- ============================================================================

DROP POLICY IF EXISTS "Users can view own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can update own notifications" ON public.notifications;
DROP POLICY IF EXISTS "Users can delete own notifications" ON public.notifications;

CREATE POLICY "Users can view own notifications"
ON public.notifications FOR SELECT
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Users can update own notifications"
ON public.notifications FOR UPDATE
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Users can delete own notifications"
ON public.notifications FOR DELETE
TO authenticated
USING (user_id = auth.uid());

COMMIT;
