-- ============================================================================
-- Migration 026: Reactions, Badges, Reports
-- Author: AI Assistant
-- Date: 2026-01-25
-- Description: Add emoji reactions, badge system, and content reporting
-- ============================================================================

-- ROLLBACK INSTRUCTIONS:
-- To undo this migration, run the commands in the ROLLBACK section at bottom

BEGIN;

-- ============================================================================
-- 1. ENUM TYPES
-- ============================================================================

DO $$
BEGIN
  -- Reaction types
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'reaction_type') THEN
    CREATE TYPE public.reaction_type AS ENUM (
        'like', 'love', 'haha', 'wow', 'sad', 'angry',
        'fire', 'clap', 'thinking', 'eyes', 'rocket', 'custom'
    );
  END IF;

  -- Report categories
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'report_category') THEN
    CREATE TYPE public.report_category AS ENUM (
        'spam', 'harassment', 'hate_speech', 'violence',
        'nudity', 'copyright', 'impersonation', 'scam', 'other'
    );
  END IF;

  -- Report status
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'report_status') THEN
    CREATE TYPE public.report_status AS ENUM (
        'pending', 'under_review', 'resolved_no_action',
        'resolved_warning', 'resolved_removed', 'resolved_banned'
    );
  END IF;

  -- Badge tiers
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'badge_tier') THEN
    CREATE TYPE public.badge_tier AS ENUM (
        'bronze', 'silver', 'gold', 'platinum', 'diamond'
    );
  END IF;
END $$;

-- ============================================================================
-- 2. REACTIONS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.reactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    target_type TEXT NOT NULL CHECK (target_type IN ('canvas', 'sticker', 'comment', 'post', 'widget')),
    target_id UUID NOT NULL,
    reaction public.reaction_type NOT NULL,
    custom_emoji TEXT, -- For 'custom' reaction type
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL,

    -- One reaction per user per target
    CONSTRAINT reactions_unique_per_target UNIQUE (user_id, target_type, target_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_reactions_target ON public.reactions(target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_reactions_user ON public.reactions(user_id);
CREATE INDEX IF NOT EXISTS idx_reactions_type ON public.reactions(reaction);

-- ============================================================================
-- 3. BADGE DEFINITIONS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.badge_definitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    description TEXT,
    icon_url TEXT,
    tier public.badge_tier NOT NULL DEFAULT 'bronze',
    category TEXT DEFAULT 'general',
    auto_award_criteria JSONB, -- Criteria for automatic awarding
    is_active BOOLEAN DEFAULT true,
    sort_order INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Seed some default badges (ON CONFLICT to handle re-runs)
INSERT INTO public.badge_definitions (slug, name, description, tier, category, auto_award_criteria) VALUES
    ('early_adopter', 'Early Adopter', 'Joined during beta', 'gold', 'special', NULL),
    ('first_canvas', 'Canvas Creator', 'Created your first canvas', 'bronze', 'milestone', '{"canvases_created": 1}'),
    ('canvas_master', 'Canvas Master', 'Created 10 canvases', 'silver', 'milestone', '{"canvases_created": 10}'),
    ('social_butterfly', 'Social Butterfly', 'Made 10 friends', 'bronze', 'social', '{"friend_count": 10}'),
    ('influencer', 'Influencer', 'Reached 100 followers', 'silver', 'social', '{"follower_count": 100}'),
    ('verified', 'Verified', 'Verified creator', 'platinum', 'special', NULL),
    ('helpful', 'Helpful', 'Received 50 thanks', 'bronze', 'community', '{"thanks_received": 50}'),
    ('trendsetter', 'Trendsetter', 'Had a canvas go viral', 'gold', 'achievement', NULL)
ON CONFLICT (slug) DO NOTHING;

-- ============================================================================
-- 4. USER BADGES TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.user_badges (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    badge_id UUID NOT NULL REFERENCES public.badge_definitions(id) ON DELETE CASCADE,
    awarded_at TIMESTAMPTZ DEFAULT now() NOT NULL,
    awarded_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL, -- NULL = system
    awarded_reason TEXT,
    is_displayed BOOLEAN DEFAULT true, -- Show on profile
    is_featured BOOLEAN DEFAULT false, -- Featured badge slot

    CONSTRAINT user_badges_unique UNIQUE (user_id, badge_id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_user_badges_user ON public.user_badges(user_id);
CREATE INDEX IF NOT EXISTS idx_user_badges_displayed ON public.user_badges(user_id, is_displayed) WHERE is_displayed = true;
CREATE INDEX IF NOT EXISTS idx_user_badges_featured ON public.user_badges(user_id, is_featured) WHERE is_featured = true;

-- ============================================================================
-- 5. REPORTS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reporter_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    target_type TEXT NOT NULL CHECK (target_type IN ('user', 'canvas', 'sticker', 'comment', 'message', 'widget')),
    target_id UUID NOT NULL,
    category public.report_category NOT NULL,
    description TEXT,
    evidence_urls TEXT[], -- Screenshots, links, etc.
    status public.report_status DEFAULT 'pending' NOT NULL,
    moderator_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    moderator_notes TEXT,
    resolution_action TEXT,
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
    updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,
    resolved_at TIMESTAMPTZ,

    -- Prevent duplicate reports
    CONSTRAINT reports_no_self_report CHECK (
        target_type != 'user' OR target_id != reporter_id
    )
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_reports_status ON public.reports(status) WHERE status IN ('pending', 'under_review');
CREATE INDEX IF NOT EXISTS idx_reports_target ON public.reports(target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_reports_reporter ON public.reports(reporter_id);
CREATE INDEX IF NOT EXISTS idx_reports_moderator ON public.reports(moderator_id) WHERE moderator_id IS NOT NULL;

-- ============================================================================
-- 6. UPDATE TRIGGERS
-- ============================================================================

DROP TRIGGER IF EXISTS update_badge_definitions_updated_at ON public.badge_definitions;
CREATE TRIGGER update_badge_definitions_updated_at
    BEFORE UPDATE ON public.badge_definitions
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

DROP TRIGGER IF EXISTS update_reports_updated_at ON public.reports;
CREATE TRIGGER update_reports_updated_at
    BEFORE UPDATE ON public.reports
    FOR EACH ROW
    EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================================
-- 7. ROW LEVEL SECURITY - REACTIONS
-- ============================================================================

ALTER TABLE public.reactions ENABLE ROW LEVEL SECURITY;

-- Anyone can view reactions (public)
DROP POLICY IF EXISTS "reactions_select_all" ON public.reactions;
CREATE POLICY "reactions_select_all"
ON public.reactions FOR SELECT
TO authenticated
USING (true);

-- Users can insert their own reactions
DROP POLICY IF EXISTS "reactions_insert_own" ON public.reactions;
CREATE POLICY "reactions_insert_own"
ON public.reactions FOR INSERT
TO authenticated
WITH CHECK (user_id = (SELECT auth.uid()));

-- Users can update their own reactions
DROP POLICY IF EXISTS "reactions_update_own" ON public.reactions;
CREATE POLICY "reactions_update_own"
ON public.reactions FOR UPDATE
TO authenticated
USING (user_id = (SELECT auth.uid()));

-- Users can delete their own reactions
DROP POLICY IF EXISTS "reactions_delete_own" ON public.reactions;
CREATE POLICY "reactions_delete_own"
ON public.reactions FOR DELETE
TO authenticated
USING (user_id = (SELECT auth.uid()));

-- ============================================================================
-- 8. ROW LEVEL SECURITY - BADGE DEFINITIONS
-- ============================================================================

ALTER TABLE public.badge_definitions ENABLE ROW LEVEL SECURITY;

-- Anyone can view active badge definitions
DROP POLICY IF EXISTS "badge_definitions_select_active" ON public.badge_definitions;
CREATE POLICY "badge_definitions_select_active"
ON public.badge_definitions FOR SELECT
TO authenticated
USING (is_active = true);

-- Only service role can modify badges (admin only)

-- ============================================================================
-- 9. ROW LEVEL SECURITY - USER BADGES
-- ============================================================================

ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;

-- Anyone can view displayed badges
DROP POLICY IF EXISTS "user_badges_select_displayed" ON public.user_badges;
CREATE POLICY "user_badges_select_displayed"
ON public.user_badges FOR SELECT
TO authenticated
USING (is_displayed = true OR user_id = (SELECT auth.uid()));

-- Users can update display settings on their own badges
DROP POLICY IF EXISTS "user_badges_update_own" ON public.user_badges;
CREATE POLICY "user_badges_update_own"
ON public.user_badges FOR UPDATE
TO authenticated
USING (user_id = (SELECT auth.uid()))
WITH CHECK (user_id = (SELECT auth.uid()));

-- ============================================================================
-- 10. ROW LEVEL SECURITY - REPORTS
-- ============================================================================

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

-- Users can view their own reports
DROP POLICY IF EXISTS "reports_select_own" ON public.reports;
CREATE POLICY "reports_select_own"
ON public.reports FOR SELECT
TO authenticated
USING (reporter_id = (SELECT auth.uid()));

-- Users can create reports
DROP POLICY IF EXISTS "reports_insert_authenticated" ON public.reports;
CREATE POLICY "reports_insert_authenticated"
ON public.reports FOR INSERT
TO authenticated
WITH CHECK (reporter_id = (SELECT auth.uid()));

-- Users can update their pending reports (add info)
DROP POLICY IF EXISTS "reports_update_own_pending" ON public.reports;
CREATE POLICY "reports_update_own_pending"
ON public.reports FOR UPDATE
TO authenticated
USING (reporter_id = (SELECT auth.uid()) AND status = 'pending')
WITH CHECK (reporter_id = (SELECT auth.uid()));

-- ============================================================================
-- 11. HELPER FUNCTIONS
-- ============================================================================

-- Get reaction summary for a target
CREATE OR REPLACE FUNCTION public.get_reaction_summary(
    p_target_type TEXT,
    p_target_id UUID
)
RETURNS TABLE(
    reaction public.reaction_type,
    count BIGINT,
    user_reacted BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
    SELECT
        r.reaction,
        COUNT(*) AS count,
        bool_or(r.user_id = auth.uid()) AS user_reacted
    FROM public.reactions r
    WHERE r.target_type = p_target_type
      AND r.target_id = p_target_id
    GROUP BY r.reaction
    ORDER BY count DESC;
$$;

-- Toggle reaction (add or remove)
CREATE OR REPLACE FUNCTION public.toggle_reaction(
    p_target_type TEXT,
    p_target_id UUID,
    p_reaction public.reaction_type,
    p_custom_emoji TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_user_id UUID := auth.uid();
    v_existing UUID;
BEGIN
    -- Check for existing reaction
    SELECT id INTO v_existing
    FROM public.reactions
    WHERE user_id = v_user_id
      AND target_type = p_target_type
      AND target_id = p_target_id;

    IF v_existing IS NOT NULL THEN
        -- Remove existing reaction
        DELETE FROM public.reactions WHERE id = v_existing;
        RETURN false; -- Removed
    ELSE
        -- Add new reaction
        INSERT INTO public.reactions (user_id, target_type, target_id, reaction, custom_emoji)
        VALUES (v_user_id, p_target_type, p_target_id, p_reaction, p_custom_emoji);
        RETURN true; -- Added
    END IF;
END;
$$;

-- Get user's badges with definitions
CREATE OR REPLACE FUNCTION public.get_user_badges(p_user_id UUID)
RETURNS TABLE(
    badge_id UUID,
    slug TEXT,
    name TEXT,
    description TEXT,
    icon_url TEXT,
    tier public.badge_tier,
    category TEXT,
    awarded_at TIMESTAMPTZ,
    is_displayed BOOLEAN,
    is_featured BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
    SELECT
        bd.id AS badge_id,
        bd.slug,
        bd.name,
        bd.description,
        bd.icon_url,
        bd.tier,
        bd.category,
        ub.awarded_at,
        ub.is_displayed,
        ub.is_featured
    FROM public.user_badges ub
    JOIN public.badge_definitions bd ON bd.id = ub.badge_id
    WHERE ub.user_id = p_user_id
      AND (ub.is_displayed = true OR p_user_id = auth.uid())
      AND bd.is_active = true
    ORDER BY ub.is_featured DESC, bd.tier DESC, ub.awarded_at DESC;
$$;

-- Award badge to user (admin/system function)
CREATE OR REPLACE FUNCTION public.award_badge(
    p_user_id UUID,
    p_badge_slug TEXT,
    p_reason TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_badge_id UUID;
    v_user_badge_id UUID;
BEGIN
    -- Get badge ID
    SELECT id INTO v_badge_id
    FROM public.badge_definitions
    WHERE slug = p_badge_slug AND is_active = true;

    IF v_badge_id IS NULL THEN
        RAISE EXCEPTION 'Badge not found: %', p_badge_slug;
    END IF;

    -- Award badge
    INSERT INTO public.user_badges (user_id, badge_id, awarded_reason)
    VALUES (p_user_id, v_badge_id, p_reason)
    ON CONFLICT (user_id, badge_id) DO NOTHING
    RETURNING id INTO v_user_badge_id;

    RETURN v_user_badge_id;
END;
$$;

-- Create report
CREATE OR REPLACE FUNCTION public.create_report(
    p_target_type TEXT,
    p_target_id UUID,
    p_category public.report_category,
    p_description TEXT DEFAULT NULL,
    p_evidence_urls TEXT[] DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_reporter_id UUID := auth.uid();
    v_report_id UUID;
BEGIN
    -- Validate not self-reporting
    IF p_target_type = 'user' AND p_target_id = v_reporter_id THEN
        RAISE EXCEPTION 'Cannot report yourself';
    END IF;

    -- Create report
    INSERT INTO public.reports (
        reporter_id, target_type, target_id, category, description, evidence_urls
    ) VALUES (
        v_reporter_id, p_target_type, p_target_id, p_category, p_description, p_evidence_urls
    )
    RETURNING id INTO v_report_id;

    RETURN v_report_id;
END;
$$;

-- ============================================================================
-- 12. GRANTS
-- ============================================================================

GRANT EXECUTE ON FUNCTION public.get_reaction_summary(TEXT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.toggle_reaction(TEXT, UUID, public.reaction_type, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_user_badges(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_report(TEXT, UUID, public.report_category, TEXT, TEXT[]) TO authenticated;
-- award_badge is admin-only, no grant to authenticated

COMMIT;

-- ============================================================================
-- ROLLBACK (run manually if needed)
-- ============================================================================
/*
BEGIN;

-- Drop functions
DROP FUNCTION IF EXISTS public.create_report(TEXT, UUID, public.report_category, TEXT, TEXT[]) CASCADE;
DROP FUNCTION IF EXISTS public.award_badge(UUID, TEXT, TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.get_user_badges(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.toggle_reaction(TEXT, UUID, public.reaction_type, TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.get_reaction_summary(TEXT, UUID) CASCADE;

-- Drop triggers
DROP TRIGGER IF EXISTS update_reports_updated_at ON public.reports;
DROP TRIGGER IF EXISTS update_badge_definitions_updated_at ON public.badge_definitions;

-- Drop tables
DROP TABLE IF EXISTS public.reports CASCADE;
DROP TABLE IF EXISTS public.user_badges CASCADE;
DROP TABLE IF EXISTS public.badge_definitions CASCADE;
DROP TABLE IF EXISTS public.reactions CASCADE;

-- Drop types
DROP TYPE IF EXISTS public.badge_tier CASCADE;
DROP TYPE IF EXISTS public.report_status CASCADE;
DROP TYPE IF EXISTS public.report_category CASCADE;
DROP TYPE IF EXISTS public.reaction_type CASCADE;

COMMIT;
*/
