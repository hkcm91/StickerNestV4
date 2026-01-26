-- ============================================================================
-- Migration 028: Fix Missing Table and Function Grants
-- Author: AI Assistant
-- Date: 2026-01-25
-- Description: Add missing GRANT statements for tables and functions
-- ============================================================================

BEGIN;

-- ============================================================================
-- 1. FOLLOWS TABLE GRANTS
-- ============================================================================

-- Enable RLS (should already be enabled, but ensure it is)
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;

-- Grant table access to authenticated users
GRANT SELECT, INSERT, DELETE ON public.follows TO authenticated;

-- Grant SELECT to anon for public visibility
GRANT SELECT ON public.follows TO anon;

-- ============================================================================
-- 2. CANVASES TABLE GRANTS
-- ============================================================================

-- Enable RLS
ALTER TABLE public.canvases ENABLE ROW LEVEL SECURITY;

-- Grant table access to authenticated users
GRANT SELECT, INSERT, UPDATE, DELETE ON public.canvases TO authenticated;

-- Grant SELECT to anon for public canvases
GRANT SELECT ON public.canvases TO anon;

-- ============================================================================
-- 3. PROFILES TABLE GRANTS (ensure complete)
-- ============================================================================

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Grant table access
GRANT SELECT ON public.profiles TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated;

-- ============================================================================
-- 4. FUNCTION GRANTS FOR RPC ACCESS
-- ============================================================================

-- Core social functions
GRANT EXECUTE ON FUNCTION public.are_friends(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.are_friends(UUID, UUID) TO anon;
GRANT EXECUTE ON FUNCTION public.is_blocked(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_blocked(UUID, UUID) TO anon;

-- Create can_send_dm_to_user if it doesn't exist
CREATE OR REPLACE FUNCTION public.can_send_dm_to_user(
    p_sender_id UUID,
    p_recipient_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
AS $$
DECLARE
    v_recipient_allow_dms TEXT;
    v_are_friends BOOLEAN;
BEGIN
    -- Check if blocked
    IF public.is_blocked(p_sender_id, p_recipient_id) OR public.is_blocked(p_recipient_id, p_sender_id) THEN
        RETURN false;
    END IF;

    -- Get recipient's DM settings
    SELECT allow_dms INTO v_recipient_allow_dms
    FROM public.profiles
    WHERE id = p_recipient_id;

    -- Check settings
    CASE v_recipient_allow_dms
        WHEN 'everyone' THEN
            RETURN true;
        WHEN 'friends' THEN
            RETURN public.are_friends(p_sender_id, p_recipient_id);
        WHEN 'none' THEN
            RETURN false;
        ELSE
            -- Default to friends only
            RETURN public.are_friends(p_sender_id, p_recipient_id);
    END CASE;
END;
$$;

GRANT EXECUTE ON FUNCTION public.can_send_dm_to_user(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_send_dm_to_user(UUID, UUID) TO anon;

-- ============================================================================
-- 5. OTHER COMMONLY USED TABLES (only those that exist)
-- ============================================================================

-- Canvas products
ALTER TABLE public.canvas_products ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.canvas_products TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.canvas_products TO authenticated;

-- Canvas orders
ALTER TABLE public.canvas_orders ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.canvas_orders TO authenticated;

-- Canvas versions
ALTER TABLE public.canvas_versions ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.canvas_versions TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.canvas_versions TO authenticated;

-- Stickers
ALTER TABLE public.stickers ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.stickers TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.stickers TO authenticated;

-- Blocks
ALTER TABLE public.blocks ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, DELETE ON public.blocks TO authenticated;

-- Notifications
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
GRANT SELECT, UPDATE, DELETE ON public.notifications TO authenticated;

-- Chat rooms
ALTER TABLE public.chat_rooms ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.chat_rooms TO authenticated;

-- Chat room members
ALTER TABLE public.chat_room_members ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.chat_room_members TO authenticated;

-- Chat messages
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON public.chat_messages TO authenticated;

-- Message reactions
ALTER TABLE public.message_reactions ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, DELETE ON public.message_reactions TO authenticated;

-- User mutes (from migration 025)
ALTER TABLE public.user_mutes ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_mutes TO authenticated;

-- Follow requests (from migration 025)
ALTER TABLE public.follow_requests ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.follow_requests TO authenticated;

-- Mentions (from migration 025)
ALTER TABLE public.mentions ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.mentions TO authenticated;
GRANT INSERT ON public.mentions TO authenticated;

-- Reactions (from migration 026)
ALTER TABLE public.reactions ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.reactions TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.reactions TO authenticated;

-- Badge definitions (from migration 026)
ALTER TABLE public.badge_definitions ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.badge_definitions TO anon;
GRANT SELECT ON public.badge_definitions TO authenticated;

-- User badges (from migration 026)
ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.user_badges TO anon;
GRANT SELECT ON public.user_badges TO authenticated;

-- Reports (from migration 026)
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON public.reports TO authenticated;

-- Profile views (from migration 027)
ALTER TABLE public.profile_views ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON public.profile_views TO authenticated;

-- Friend lists (from migration 027)
ALTER TABLE public.friend_lists ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.friend_lists TO authenticated;

-- Friend list members (from migration 027)
ALTER TABLE public.friend_list_members ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.friend_list_members TO authenticated;

-- Marketplace items
ALTER TABLE public.marketplace_items ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.marketplace_items TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.marketplace_items TO authenticated;

-- Marketplace comments
ALTER TABLE public.marketplace_comments ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.marketplace_comments TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.marketplace_comments TO authenticated;

-- Marketplace ratings
ALTER TABLE public.marketplace_ratings ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.marketplace_ratings TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.marketplace_ratings TO authenticated;

-- Widget instances
ALTER TABLE public.widget_instances ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.widget_instances TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.widget_instances TO authenticated;

-- Widget packages
ALTER TABLE public.widget_packages ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.widget_packages TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.widget_packages TO authenticated;

-- Activities
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.activities TO authenticated;
GRANT INSERT ON public.activities TO authenticated;

-- Assets
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.assets TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.assets TO authenticated;

COMMIT;

-- ============================================================================
-- ROLLBACK (run manually if needed)
-- ============================================================================
/*
BEGIN;

-- Revoke is rarely needed but here for completeness
REVOKE ALL ON public.follows FROM authenticated, anon;
REVOKE ALL ON public.canvases FROM authenticated, anon;
-- ... etc

DROP FUNCTION IF EXISTS public.can_send_dm_to_user(UUID, UUID);

COMMIT;
*/
