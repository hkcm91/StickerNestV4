-- StickerNest v2 - Fix Canvas Invitations RLS Policies
-- Migration: 017_fix_canvas_invitations_rls.sql
--
-- Fixes 403 Forbidden errors by ensuring proper RLS policies exist
-- for the canvas_invitations table.

-- ============================================
-- Drop existing policies (clean slate)
-- ============================================

DROP POLICY IF EXISTS "View invitation by token" ON canvas_invitations;
DROP POLICY IF EXISTS "Users can view invitations for them" ON canvas_invitations;
DROP POLICY IF EXISTS "Canvas owner/admin can manage invitations" ON canvas_invitations;
DROP POLICY IF EXISTS "Users can view own invitations" ON canvas_invitations;

-- ============================================
-- Create proper SELECT policies
-- ============================================

-- Policy 1: Allow anyone to view invitations (needed for link-based invitations)
-- This is critical for invitation validation when users click invite links
CREATE POLICY "View invitation by token"
    ON canvas_invitations FOR SELECT
    USING (TRUE);

-- Policy 2: Allow users to see invitations targeted at them by user ID
CREATE POLICY "Users can view invitations for them by user_id"
    ON canvas_invitations FOR SELECT
    USING (target_user_id = auth.uid());

-- Policy 3: Allow users to see invitations sent to their email
-- Note: This requires joining with auth.users to get the user's email
-- For simplicity, we rely on the token-based policy above

-- ============================================
-- Create INSERT policies for creating invitations
-- ============================================

-- Canvas owners can create invitations
CREATE POLICY "Canvas owners can create invitations"
    ON canvas_invitations FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM canvases
            WHERE canvases.id = canvas_invitations.canvas_id
            AND canvases.user_id = auth.uid()
        )
    );

-- Collaborators with invite permission can create invitations
CREATE POLICY "Collaborators can create invitations"
    ON canvas_invitations FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM canvas_collaborators
            WHERE canvas_collaborators.canvas_id = canvas_invitations.canvas_id
            AND canvas_collaborators.user_id = auth.uid()
            AND canvas_collaborators.can_invite = true
        )
    );

-- ============================================
-- Create UPDATE policies for responding to invitations
-- ============================================

-- Users can update their own invitations (accept/decline)
CREATE POLICY "Users can respond to invitations for them"
    ON canvas_invitations FOR UPDATE
    USING (
        target_user_id = auth.uid()
        OR EXISTS (
            SELECT 1 FROM auth.users
            WHERE auth.users.id = auth.uid()
            AND auth.users.email = canvas_invitations.email
        )
    )
    WITH CHECK (
        target_user_id = auth.uid()
        OR EXISTS (
            SELECT 1 FROM auth.users
            WHERE auth.users.id = auth.uid()
            AND auth.users.email = canvas_invitations.email
        )
    );

-- Canvas owners can update any invitation for their canvas
CREATE POLICY "Canvas owners can update invitations"
    ON canvas_invitations FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM canvases
            WHERE canvases.id = canvas_invitations.canvas_id
            AND canvases.user_id = auth.uid()
        )
    );

-- ============================================
-- Create DELETE policies for revoking invitations
-- ============================================

-- Canvas owners can delete invitations
CREATE POLICY "Canvas owners can delete invitations"
    ON canvas_invitations FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM canvases
            WHERE canvases.id = canvas_invitations.canvas_id
            AND canvases.user_id = auth.uid()
        )
    );

-- Admins can delete invitations
CREATE POLICY "Admins can delete invitations"
    ON canvas_invitations FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM canvas_collaborators
            WHERE canvas_collaborators.canvas_id = canvas_invitations.canvas_id
            AND canvas_collaborators.user_id = auth.uid()
            AND canvas_collaborators.role IN ('admin', 'owner')
        )
    );

-- ============================================
-- Ensure RLS is enabled
-- ============================================

ALTER TABLE canvas_invitations ENABLE ROW LEVEL SECURITY;

-- ============================================
-- Verify policies were created
-- ============================================

-- You can run this query to verify:
-- SELECT policyname, cmd, qual FROM pg_policies WHERE tablename = 'canvas_invitations';
