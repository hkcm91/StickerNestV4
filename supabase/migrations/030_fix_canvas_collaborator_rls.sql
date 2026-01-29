-- ============================================================================
-- Migration 030: Fix Canvas RLS to Include Collaborators
-- Author: Claude
-- Date: 2026-01-28
-- Updated: 2026-01-29
-- Description: Restore canvas collaborator access that was removed in migration 029
--
-- Background:
--   - Migration 006 created canvas_collaborators table with proper RLS
--   - Migration 029 inadvertently removed collaborator logic from canvas policies
--   - This migration restores the collaborator-aware policies
-- ============================================================================

BEGIN;

-- ============================================================================
-- SECTION 1: RESTORE CANVAS SELECT POLICY WITH COLLABORATOR SUPPORT
-- ============================================================================

-- Migration 029 replaced the collaborator-aware policy with a simpler one
-- We need to restore the original logic that checks canvas_collaborators

DROP POLICY IF EXISTS "Canvases viewable by owner or if public/unlisted" ON public.canvases;
DROP POLICY IF EXISTS "Canvases viewable by owner, collaborators, or if public/unlisted" ON public.canvases;

CREATE POLICY "Canvases viewable by owner, collaborators, or if public/unlisted"
ON public.canvases FOR SELECT
TO anon, authenticated
USING (
    -- Public and unlisted canvases are viewable by everyone
    visibility IN ('public', 'unlisted')
    OR
    -- Canvas owner can always view
    user_id = auth.uid()::text
    OR
    -- Canvas collaborators can view
    EXISTS (
        SELECT 1 FROM canvas_collaborators
        WHERE canvas_collaborators.canvas_id = canvases.id
        AND canvas_collaborators.user_id = auth.uid()
    )
);

-- ============================================================================
-- SECTION 2: RESTORE CANVAS UPDATE POLICY WITH EDITOR SUPPORT
-- ============================================================================

-- Migration 029 only allowed owners to update canvases
-- We need to restore editor collaborator support

DROP POLICY IF EXISTS "Users can update own canvases" ON public.canvases;
DROP POLICY IF EXISTS "Owners and editors can update canvases" ON public.canvases;

CREATE POLICY "Owners and editors can update canvases"
ON public.canvases FOR UPDATE
TO authenticated
USING (
    -- Canvas owner can update
    user_id = auth.uid()::text
    OR
    -- Editor collaborators can update
    EXISTS (
        SELECT 1 FROM canvas_collaborators
        WHERE canvas_collaborators.canvas_id = canvases.id
        AND canvas_collaborators.user_id = auth.uid()
        AND canvas_collaborators.role IN ('editor', 'owner')
    )
)
WITH CHECK (
    -- Same logic for the WITH CHECK clause
    user_id = auth.uid()::text
    OR
    EXISTS (
        SELECT 1 FROM canvas_collaborators
        WHERE canvas_collaborators.canvas_id = canvases.id
        AND canvas_collaborators.user_id = auth.uid()
        AND canvas_collaborators.role IN ('editor', 'owner')
    )
);

-- ============================================================================
-- SECTION 3: VERIFY WIDGET POLICIES STILL HAVE COLLABORATOR SUPPORT
-- ============================================================================

-- Migration 006 updated widget policies to support collaborators
-- Migration 029 didn't touch these, but let's verify they still exist
-- The "Owners and editors can manage widgets" policy should still be in place

-- No changes needed - just documenting that widget_instances policies
-- were not affected by migration 029

COMMIT;

-- ============================================================================
-- ROLLBACK (run manually if needed)
-- ============================================================================
/*
BEGIN;

-- Revert to migration 029 state (owner-only policies)

DROP POLICY IF EXISTS "Canvases viewable by owner, collaborators, or if public/unlisted" ON public.canvases;

CREATE POLICY "Canvases viewable by owner or if public/unlisted"
ON public.canvases FOR SELECT
TO anon, authenticated
USING (
    visibility IN ('public', 'unlisted')
    OR user_id = auth.uid()::text
);

DROP POLICY IF EXISTS "Owners and editors can update canvases" ON public.canvases;

CREATE POLICY "Users can update own canvases"
ON public.canvases FOR UPDATE
TO authenticated
USING (user_id = auth.uid()::text)
WITH CHECK (user_id = auth.uid()::text);

COMMIT;
*/
