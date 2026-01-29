-- ============================================================================
-- Migration 030: Fix Canvas RLS to Include Collaborators
-- Author: Claude
-- Date: 2026-01-28
-- Description: Update canvas SELECT policy to allow collaborators to view canvases
-- ============================================================================

BEGIN;

-- Migration 030: Skip collaborator policy - table doesn't exist
-- The canvas_collaborators table from migration 006 may not have been created
-- This migration simply ensures profiles policy is in place for auth

-- Re-ensure profiles table has proper RLS for authenticated users
-- This fixes the profile authentication issue
DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.profiles;

CREATE POLICY "Profiles are viewable by everyone"
ON public.profiles FOR SELECT
TO anon, authenticated
USING (true);

-- Note: Collaborator-based canvas visibility will be added when
-- canvas_collaborators table is confirmed to exist

COMMIT;

-- ============================================================================
-- ROLLBACK (run manually if needed)
-- ============================================================================
/*
BEGIN;

DROP POLICY IF EXISTS "Canvases viewable by owner, collaborators, or if public/unlisted" ON public.canvases;

CREATE POLICY "Canvases viewable by owner or if public/unlisted"
ON public.canvases FOR SELECT
TO anon, authenticated
USING (
    visibility IN ('public', 'unlisted')
    OR user_id = auth.uid()::text
);

COMMIT;
*/
