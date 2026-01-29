-- ============================================================================
-- Migration: 023_commerce_infrastructure.sql
-- Description: Commerce readiness infrastructure for selling Notion-powered
--              products and embeddable widgets with data access
-- ============================================================================

-- ============================================================================
-- PREREQUISITE: MARKETPLACE_PURCHASES TABLE
-- Create marketplace_purchases if not exists (for foreign key references)
-- ============================================================================

-- Create enum types if they don't exist
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'purchase_type') THEN
    CREATE TYPE purchase_type AS ENUM ('one_time', 'subscription');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'purchase_status') THEN
    CREATE TYPE purchase_status AS ENUM ('active', 'cancelled', 'refunded', 'expired', 'pending');
  END IF;
END $$;

-- Create marketplace_purchases table if not exists
CREATE TABLE IF NOT EXISTS marketplace_purchases (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT NOT NULL,
  item_id TEXT NOT NULL REFERENCES marketplace_items(id) ON DELETE CASCADE,
  purchase_type purchase_type NOT NULL DEFAULT 'one_time',
  status purchase_status NOT NULL DEFAULT 'active',
  price_amount INT NOT NULL DEFAULT 0,
  stripe_payment_intent_id TEXT,
  stripe_subscription_id TEXT,
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  creator_earnings INT NOT NULL DEFAULT 0,
  platform_fee INT NOT NULL DEFAULT 0,
  payout_complete BOOLEAN NOT NULL DEFAULT false,
  purchased_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Add index if table was just created
CREATE INDEX IF NOT EXISTS idx_marketplace_purchases_user_id ON marketplace_purchases(user_id);
CREATE INDEX IF NOT EXISTS idx_marketplace_purchases_item_id ON marketplace_purchases(item_id);
CREATE INDEX IF NOT EXISTS idx_marketplace_purchases_status ON marketplace_purchases(status);

-- RLS for marketplace_purchases
ALTER TABLE marketplace_purchases ENABLE ROW LEVEL SECURITY;

-- Users can view their own purchases
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'marketplace_purchases' AND policyname = 'Users can view own purchases'
  ) THEN
    CREATE POLICY "Users can view own purchases" ON marketplace_purchases
      FOR SELECT USING (user_id = auth.uid()::text);
  END IF;
END $$;

-- ============================================================================
-- BRIDGE DATA PRODUCTS
-- Links marketplace items to bridge data sources they grant access to
-- ============================================================================

CREATE TABLE IF NOT EXISTS bridge_data_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  marketplace_item_id TEXT NOT NULL REFERENCES marketplace_items(id) ON DELETE CASCADE,
  bridge_type TEXT NOT NULL,           -- 'notion', 'obsidian', 'airtable'
  bridge_source_id TEXT NOT NULL,      -- External ID (Notion database ID)
  access_level TEXT NOT NULL DEFAULT 'read_only'
    CHECK (access_level IN ('read_only', 'read_write', 'full')),
  allowed_fields JSONB DEFAULT NULL,   -- Specific fields user can access (null = all)
  license_config JSONB DEFAULT '{}',   -- License configuration snapshot
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(marketplace_item_id, bridge_type, bridge_source_id)
);

-- Indexes for bridge_data_products
CREATE INDEX idx_bridge_data_products_item ON bridge_data_products(marketplace_item_id);
CREATE INDEX idx_bridge_data_products_bridge ON bridge_data_products(bridge_type, bridge_source_id);

-- RLS for bridge_data_products
ALTER TABLE bridge_data_products ENABLE ROW LEVEL SECURITY;

-- Creators can manage their product bridge links
CREATE POLICY bridge_data_products_creator_policy ON bridge_data_products
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM marketplace_items mi
      WHERE mi.id = marketplace_item_id AND mi.author_id = auth.uid()::text
    )
  );

-- Anyone can read published products
CREATE POLICY bridge_data_products_read_policy ON bridge_data_products
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM marketplace_items mi
      WHERE mi.id = marketplace_item_id AND mi.is_published = true
    )
  );

-- ============================================================================
-- BRIDGE ACCESS GRANTS
-- Caches user's active access grants for fast permission lookup
-- ============================================================================

CREATE TABLE IF NOT EXISTS bridge_access_grants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  bridge_type TEXT NOT NULL,
  bridge_source_id TEXT NOT NULL,
  access_level TEXT NOT NULL CHECK (access_level IN ('read_only', 'read_write', 'full')),
  purchase_id TEXT REFERENCES marketplace_purchases(id) ON DELETE SET NULL,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ,              -- NULL = never expires
  is_active BOOLEAN NOT NULL DEFAULT true,
  license_snapshot JSONB DEFAULT '{}', -- Snapshot of license at grant time
  UNIQUE(user_id, bridge_type, bridge_source_id)
);

-- Indexes for bridge_access_grants
CREATE INDEX idx_bridge_access_grants_user ON bridge_access_grants(user_id);
CREATE INDEX idx_bridge_access_grants_bridge ON bridge_access_grants(bridge_type, bridge_source_id);
CREATE INDEX idx_bridge_access_grants_active ON bridge_access_grants(user_id, is_active) WHERE is_active = true;
CREATE INDEX idx_bridge_access_grants_expiry ON bridge_access_grants(expires_at) WHERE expires_at IS NOT NULL;

-- RLS for bridge_access_grants
ALTER TABLE bridge_access_grants ENABLE ROW LEVEL SECURITY;

-- Users can only see their own grants
CREATE POLICY bridge_access_grants_user_policy ON bridge_access_grants
  FOR SELECT
  USING (user_id = auth.uid());

-- Service role can manage all grants
CREATE POLICY bridge_access_grants_service_policy ON bridge_access_grants
  FOR ALL
  USING (auth.role() = 'service_role');

-- ============================================================================
-- ASSET LICENSE MANIFESTS
-- Stores generated license manifests for marketplace item versions
-- ============================================================================

CREATE TABLE IF NOT EXISTS asset_license_manifests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id TEXT NOT NULL,               -- References marketplace_items(id) or can be any asset
  version_id TEXT NOT NULL,            -- References marketplace_item_versions(id)
  license_config JSONB NOT NULL,       -- Full LicenseConfig JSON
  lineage_snapshot JSONB,              -- Snapshot of dependencies at publish time
  total_royalty_rate FLOAT DEFAULT 0 CHECK (total_royalty_rate >= 0 AND total_royalty_rate <= 1),
  compliance_status TEXT DEFAULT 'pending'
    CHECK (compliance_status IN ('compliant', 'needs_review', 'violation', 'pending')),
  compliance_issues JSONB DEFAULT '[]', -- Array of ComplianceIssue objects
  signature TEXT,                       -- Digital signature for verification
  signed_by TEXT,                       -- User ID who signed
  signed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(item_id, version_id)
);

-- Indexes for asset_license_manifests
CREATE INDEX idx_asset_license_manifests_item ON asset_license_manifests(item_id);
CREATE INDEX idx_asset_license_manifests_compliance ON asset_license_manifests(compliance_status);

-- RLS for asset_license_manifests
ALTER TABLE asset_license_manifests ENABLE ROW LEVEL SECURITY;

-- Anyone can read manifests for published items
CREATE POLICY asset_license_manifests_read_policy ON asset_license_manifests
  FOR SELECT
  USING (true);

-- Creators can manage manifests for their items
CREATE POLICY asset_license_manifests_creator_policy ON asset_license_manifests
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM marketplace_items mi
      WHERE mi.id = item_id AND mi.author_id = auth.uid()::text
    )
  );

-- ============================================================================
-- ASSET DEPENDENCIES
-- Tracks parent-child relationships for lineage/royalty tracking
-- ============================================================================

CREATE TABLE IF NOT EXISTS asset_dependencies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  child_item_id TEXT NOT NULL,         -- The derived/child asset
  parent_item_id TEXT NOT NULL,        -- The parent/source asset
  derivation_type TEXT NOT NULL CHECK (derivation_type IN ('original', 'modified', 'incorporated', 'reference')),
  parent_license_snapshot JSONB,       -- License snapshot at time of dependency creation
  description TEXT,                    -- Optional description of how parent is used
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(child_item_id, parent_item_id)
);

-- Indexes for asset_dependencies
CREATE INDEX idx_asset_dependencies_child ON asset_dependencies(child_item_id);
CREATE INDEX idx_asset_dependencies_parent ON asset_dependencies(parent_item_id);

-- RLS for asset_dependencies
ALTER TABLE asset_dependencies ENABLE ROW LEVEL SECURITY;

-- Anyone can view dependencies
CREATE POLICY asset_dependencies_read_policy ON asset_dependencies
  FOR SELECT
  USING (true);

-- Creators can manage dependencies for their child items
CREATE POLICY asset_dependencies_creator_policy ON asset_dependencies
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM marketplace_items mi
      WHERE mi.id = child_item_id AND mi.author_id = auth.uid()::text
    )
  );

-- ============================================================================
-- ROYALTY DISTRIBUTIONS
-- Records royalty payments for each sale
-- ============================================================================

CREATE TABLE IF NOT EXISTS royalty_distributions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_id TEXT NOT NULL,           -- The purchase that triggered this royalty
  recipient_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  source_item_id TEXT NOT NULL,        -- The parent asset that earns the royalty
  royalty_rate FLOAT NOT NULL CHECK (royalty_rate >= 0 AND royalty_rate <= 1),
  amount_cents INT NOT NULL CHECK (amount_cents >= 0),
  stripe_transfer_id TEXT,             -- Stripe transfer ID when distributed
  transfer_status TEXT DEFAULT 'pending'
    CHECK (transfer_status IN ('pending', 'processing', 'completed', 'failed', 'skipped')),
  transferred_at TIMESTAMPTZ,
  error_message TEXT,
  retry_count INT DEFAULT 0,
  next_retry_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for royalty_distributions
CREATE INDEX idx_royalty_distributions_purchase ON royalty_distributions(purchase_id);
CREATE INDEX idx_royalty_distributions_recipient ON royalty_distributions(recipient_user_id);
CREATE INDEX idx_royalty_distributions_status ON royalty_distributions(transfer_status);
CREATE INDEX idx_royalty_distributions_pending ON royalty_distributions(transfer_status, next_retry_at)
  WHERE transfer_status IN ('pending', 'failed');

-- RLS for royalty_distributions
ALTER TABLE royalty_distributions ENABLE ROW LEVEL SECURITY;

-- Users can see royalties they receive
CREATE POLICY royalty_distributions_recipient_policy ON royalty_distributions
  FOR SELECT
  USING (recipient_user_id = auth.uid());

-- Service role can manage all distributions
CREATE POLICY royalty_distributions_service_policy ON royalty_distributions
  FOR ALL
  USING (auth.role() = 'service_role');

-- ============================================================================
-- WIDGET EMBED TOKENS
-- Individual widget embed tokens (separate from canvas embed tokens)
-- ============================================================================

CREATE TABLE IF NOT EXISTS widget_embed_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  widget_id TEXT NOT NULL,             -- Widget definition ID or instance ID
  marketplace_item_id TEXT REFERENCES marketplace_items(id) ON DELETE CASCADE,

  -- Token
  token TEXT UNIQUE NOT NULL,

  -- Ownership
  purchaser_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  purchase_id TEXT REFERENCES marketplace_purchases(id) ON DELETE SET NULL,
  creator_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Embed settings
  allowed_origins TEXT[] DEFAULT '{}',
  mode TEXT DEFAULT 'view' CHECK (mode IN ('view', 'interact', 'full')),

  -- Customization
  show_branding BOOLEAN DEFAULT true,
  theme TEXT DEFAULT 'dark',
  custom_config JSONB DEFAULT '{}',

  -- Rate limiting
  rate_limit_requests INT DEFAULT 1000,
  rate_limit_window_ms INT DEFAULT 3600000,  -- 1 hour
  request_count INT DEFAULT 0,
  window_start_at TIMESTAMPTZ,

  -- Usage tracking
  view_count INT DEFAULT 0,
  interaction_count INT DEFAULT 0,
  last_used_at TIMESTAMPTZ,
  last_used_origin TEXT,

  -- Status
  is_active BOOLEAN DEFAULT true,
  expires_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  revoked_by UUID REFERENCES auth.users(id),
  revoke_reason TEXT,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for widget_embed_tokens
CREATE INDEX idx_widget_embed_tokens_token ON widget_embed_tokens(token);
CREATE INDEX idx_widget_embed_tokens_widget ON widget_embed_tokens(widget_id);
CREATE INDEX idx_widget_embed_tokens_purchaser ON widget_embed_tokens(purchaser_id);
CREATE INDEX idx_widget_embed_tokens_creator ON widget_embed_tokens(creator_id);
CREATE INDEX idx_widget_embed_tokens_active ON widget_embed_tokens(is_active, expires_at);

-- RLS for widget_embed_tokens
ALTER TABLE widget_embed_tokens ENABLE ROW LEVEL SECURITY;

-- Token owners (purchasers) can view their tokens
CREATE POLICY widget_embed_tokens_owner_policy ON widget_embed_tokens
  FOR SELECT
  USING (purchaser_id = auth.uid() OR creator_id = auth.uid());

-- Creators can manage tokens for their widgets
CREATE POLICY widget_embed_tokens_creator_manage_policy ON widget_embed_tokens
  FOR ALL
  USING (creator_id = auth.uid());

-- Service role has full access
CREATE POLICY widget_embed_tokens_service_policy ON widget_embed_tokens
  FOR ALL
  USING (auth.role() = 'service_role');

-- ============================================================================
-- CREATOR LICENSE SETTINGS
-- Default license settings for each creator
-- ============================================================================

CREATE TABLE IF NOT EXISTS creator_license_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Defaults for new assets
  default_visibility TEXT DEFAULT 'public' CHECK (default_visibility IN ('public', 'obfuscated', 'private')),
  default_ai_access TEXT DEFAULT 'none' CHECK (default_ai_access IN ('none', 'read', 'edit', 'full')),
  default_pipeline_usage TEXT DEFAULT 'read_only' CHECK (default_pipeline_usage IN ('none', 'read_only', 'derivative_allowed', 'commercial_derivatives')),
  default_royalty_rate FLOAT DEFAULT 0 CHECK (default_royalty_rate >= 0 AND default_royalty_rate <= 0.5),

  -- Derivative rules
  default_allow_fork BOOLEAN DEFAULT true,
  default_require_credit BOOLEAN DEFAULT true,
  default_require_royalty BOOLEAN DEFAULT false,
  default_commercial_derivatives BOOLEAN DEFAULT true,

  -- Resale rules
  default_allow_resale BOOLEAN DEFAULT true,
  default_allow_marketplace BOOLEAN DEFAULT true,
  default_allow_bundling BOOLEAN DEFAULT true,

  -- Global settings
  global_training_opt_out BOOLEAN DEFAULT true,
  attribution_format TEXT DEFAULT 'Created by {creator}',

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RLS for creator_license_settings
ALTER TABLE creator_license_settings ENABLE ROW LEVEL SECURITY;

-- Users can only manage their own settings
CREATE POLICY creator_license_settings_user_policy ON creator_license_settings
  FOR ALL
  USING (user_id = auth.uid());

-- ============================================================================
-- ENHANCED CONTENT GATES (add paywall columns)
-- ============================================================================

-- Add paywall-specific columns to content_gates if they don't exist
DO $$
BEGIN
  -- Add paywall_config column if not exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'content_gates' AND column_name = 'paywall_config'
  ) THEN
    ALTER TABLE content_gates ADD COLUMN paywall_config JSONB DEFAULT '{}';
  END IF;

  -- Add blur_intensity column if not exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'content_gates' AND column_name = 'blur_intensity'
  ) THEN
    ALTER TABLE content_gates ADD COLUMN blur_intensity INT DEFAULT 10 CHECK (blur_intensity >= 0 AND blur_intensity <= 100);
  END IF;

  -- Add preview_duration column if not exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'content_gates' AND column_name = 'preview_duration'
  ) THEN
    ALTER TABLE content_gates ADD COLUMN preview_duration INT DEFAULT 0; -- Seconds, 0 = no preview
  END IF;

  -- Add cta_text column if not exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'content_gates' AND column_name = 'cta_text'
  ) THEN
    ALTER TABLE content_gates ADD COLUMN cta_text TEXT DEFAULT 'Unlock Full Access';
  END IF;

  -- Add cta_description column if not exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'content_gates' AND column_name = 'cta_description'
  ) THEN
    ALTER TABLE content_gates ADD COLUMN cta_description TEXT;
  END IF;
END $$;

-- ============================================================================
-- ENHANCED EMBED TOKENS (add purchaser tracking)
-- ============================================================================

DO $$
BEGIN
  -- Add purchaser_id column if not exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'embed_tokens' AND column_name = 'purchaser_id'
  ) THEN
    ALTER TABLE embed_tokens ADD COLUMN purchaser_id TEXT;
  END IF;

  -- Add purchase_id column if not exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'embed_tokens' AND column_name = 'purchase_id'
  ) THEN
    ALTER TABLE embed_tokens ADD COLUMN purchase_id TEXT;
  END IF;

  -- Add rate limiting columns
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'embed_tokens' AND column_name = 'rate_limit_requests'
  ) THEN
    ALTER TABLE embed_tokens ADD COLUMN rate_limit_requests INT DEFAULT 1000;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'embed_tokens' AND column_name = 'rate_limit_window_ms'
  ) THEN
    ALTER TABLE embed_tokens ADD COLUMN rate_limit_window_ms INT DEFAULT 3600000;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'embed_tokens' AND column_name = 'request_count'
  ) THEN
    ALTER TABLE embed_tokens ADD COLUMN request_count INT DEFAULT 0;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'embed_tokens' AND column_name = 'window_start_at'
  ) THEN
    ALTER TABLE embed_tokens ADD COLUMN window_start_at TIMESTAMPTZ;
  END IF;

  -- Add enhanced tracking columns
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'embed_tokens' AND column_name = 'last_used_at'
  ) THEN
    ALTER TABLE embed_tokens ADD COLUMN last_used_at TIMESTAMPTZ;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'embed_tokens' AND column_name = 'interaction_count'
  ) THEN
    ALTER TABLE embed_tokens ADD COLUMN interaction_count INT DEFAULT 0;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'embed_tokens' AND column_name = 'revoked_at'
  ) THEN
    ALTER TABLE embed_tokens ADD COLUMN revoked_at TIMESTAMPTZ;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'embed_tokens' AND column_name = 'revoked_by'
  ) THEN
    ALTER TABLE embed_tokens ADD COLUMN revoked_by TEXT;
  END IF;
END $$;

-- ============================================================================
-- ENHANCED MARKETPLACE PURCHASES (add royalty tracking)
-- ============================================================================

DO $$
BEGIN
  -- Add total_royalty_amount column if not exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'marketplace_purchases' AND column_name = 'total_royalty_amount'
  ) THEN
    ALTER TABLE marketplace_purchases ADD COLUMN total_royalty_amount INT DEFAULT 0;
  END IF;

  -- Add royalty_distributed column if not exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'marketplace_purchases' AND column_name = 'royalty_distributed'
  ) THEN
    ALTER TABLE marketplace_purchases ADD COLUMN royalty_distributed BOOLEAN DEFAULT false;
  END IF;

  -- Add royalty_distributed_at column if not exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'marketplace_purchases' AND column_name = 'royalty_distributed_at'
  ) THEN
    ALTER TABLE marketplace_purchases ADD COLUMN royalty_distributed_at TIMESTAMPTZ;
  END IF;
END $$;

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Function to check if a user has access to a bridge source
CREATE OR REPLACE FUNCTION check_bridge_access(
  p_user_id UUID,
  p_bridge_type TEXT,
  p_bridge_source_id TEXT
) RETURNS TABLE (
  has_access BOOLEAN,
  access_level TEXT,
  expires_at TIMESTAMPTZ
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    COALESCE(
      (g.is_active AND (g.expires_at IS NULL OR g.expires_at > now())),
      false
    ) as has_access,
    g.access_level,
    g.expires_at
  FROM bridge_access_grants g
  WHERE g.user_id = p_user_id
    AND g.bridge_type = p_bridge_type
    AND g.bridge_source_id = p_bridge_source_id
  LIMIT 1;

  -- If no row found, return no access
  IF NOT FOUND THEN
    RETURN QUERY SELECT false::BOOLEAN, NULL::TEXT, NULL::TIMESTAMPTZ;
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to grant bridge access after purchase
CREATE OR REPLACE FUNCTION grant_bridge_access_for_purchase(
  p_purchase_id UUID,
  p_user_id UUID
) RETURNS void AS $$
DECLARE
  v_bridge_product RECORD;
BEGIN
  -- Get the marketplace item from the purchase
  FOR v_bridge_product IN
    SELECT
      bdp.bridge_type,
      bdp.bridge_source_id,
      bdp.access_level,
      bdp.license_config,
      mp.expires_at
    FROM marketplace_purchases mp
    JOIN bridge_data_products bdp ON bdp.marketplace_item_id = mp.item_id
    WHERE mp.id = p_purchase_id
  LOOP
    -- Upsert the access grant
    INSERT INTO bridge_access_grants (
      user_id,
      bridge_type,
      bridge_source_id,
      access_level,
      purchase_id,
      granted_at,
      expires_at,
      is_active,
      license_snapshot
    ) VALUES (
      p_user_id,
      v_bridge_product.bridge_type,
      v_bridge_product.bridge_source_id,
      v_bridge_product.access_level,
      p_purchase_id,
      now(),
      v_bridge_product.expires_at,
      true,
      v_bridge_product.license_config
    )
    ON CONFLICT (user_id, bridge_type, bridge_source_id)
    DO UPDATE SET
      access_level = EXCLUDED.access_level,
      purchase_id = EXCLUDED.purchase_id,
      expires_at = EXCLUDED.expires_at,
      is_active = true,
      license_snapshot = EXCLUDED.license_snapshot;
  END LOOP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to revoke expired bridge access
CREATE OR REPLACE FUNCTION revoke_expired_bridge_access()
RETURNS INTEGER AS $$
DECLARE
  v_count INTEGER;
BEGIN
  UPDATE bridge_access_grants
  SET is_active = false
  WHERE is_active = true
    AND expires_at IS NOT NULL
    AND expires_at < now();

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to validate widget embed token
CREATE OR REPLACE FUNCTION validate_widget_embed_token(
  p_token TEXT,
  p_origin TEXT DEFAULT NULL
) RETURNS TABLE (
  is_valid BOOLEAN,
  token_id UUID,
  widget_id TEXT,
  mode TEXT,
  purchaser_id UUID,
  error_message TEXT
) AS $$
DECLARE
  v_token RECORD;
BEGIN
  -- Find the token
  SELECT * INTO v_token
  FROM widget_embed_tokens wet
  WHERE wet.token = p_token
  LIMIT 1;

  -- Token not found
  IF v_token IS NULL THEN
    RETURN QUERY SELECT false, NULL::UUID, NULL::TEXT, NULL::TEXT, NULL::UUID, 'Token not found'::TEXT;
    RETURN;
  END IF;

  -- Token inactive
  IF NOT v_token.is_active THEN
    RETURN QUERY SELECT false, v_token.id, v_token.widget_id, v_token.mode, v_token.purchaser_id, 'Token is inactive'::TEXT;
    RETURN;
  END IF;

  -- Token expired
  IF v_token.expires_at IS NOT NULL AND v_token.expires_at < now() THEN
    RETURN QUERY SELECT false, v_token.id, v_token.widget_id, v_token.mode, v_token.purchaser_id, 'Token has expired'::TEXT;
    RETURN;
  END IF;

  -- Token revoked
  IF v_token.revoked_at IS NOT NULL THEN
    RETURN QUERY SELECT false, v_token.id, v_token.widget_id, v_token.mode, v_token.purchaser_id, 'Token has been revoked'::TEXT;
    RETURN;
  END IF;

  -- Check origin if provided and restrictions exist
  IF p_origin IS NOT NULL AND array_length(v_token.allowed_origins, 1) > 0 THEN
    IF NOT (p_origin = ANY(v_token.allowed_origins)) THEN
      RETURN QUERY SELECT false, v_token.id, v_token.widget_id, v_token.mode, v_token.purchaser_id, 'Origin not allowed'::TEXT;
      RETURN;
    END IF;
  END IF;

  -- Token is valid
  RETURN QUERY SELECT true, v_token.id, v_token.widget_id, v_token.mode, v_token.purchaser_id, NULL::TEXT;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- TRIGGERS
-- ============================================================================

-- Trigger to update updated_at on bridge_data_products
CREATE OR REPLACE FUNCTION update_bridge_data_products_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_bridge_data_products_updated_at ON bridge_data_products;
CREATE TRIGGER trigger_update_bridge_data_products_updated_at
  BEFORE UPDATE ON bridge_data_products
  FOR EACH ROW
  EXECUTE FUNCTION update_bridge_data_products_updated_at();

-- Trigger to update updated_at on widget_embed_tokens
CREATE OR REPLACE FUNCTION update_widget_embed_tokens_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_widget_embed_tokens_updated_at ON widget_embed_tokens;
CREATE TRIGGER trigger_update_widget_embed_tokens_updated_at
  BEFORE UPDATE ON widget_embed_tokens
  FOR EACH ROW
  EXECUTE FUNCTION update_widget_embed_tokens_updated_at();

-- Trigger to update updated_at on creator_license_settings
CREATE OR REPLACE FUNCTION update_creator_license_settings_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_creator_license_settings_updated_at ON creator_license_settings;
CREATE TRIGGER trigger_update_creator_license_settings_updated_at
  BEFORE UPDATE ON creator_license_settings
  FOR EACH ROW
  EXECUTE FUNCTION update_creator_license_settings_updated_at();

-- ============================================================================
-- COMMENTS
-- ============================================================================

COMMENT ON TABLE bridge_data_products IS 'Links marketplace items to external data sources (Notion, Obsidian, etc.) that purchasers get access to';
COMMENT ON TABLE bridge_access_grants IS 'Tracks which users have access to which bridge data sources based on their purchases';
COMMENT ON TABLE asset_license_manifests IS 'Stores WLM v1.0 license manifests for marketplace item versions';
COMMENT ON TABLE asset_dependencies IS 'Tracks parent-child relationships between assets for lineage and royalty calculation';
COMMENT ON TABLE royalty_distributions IS 'Records individual royalty payments to creators for derivative asset sales';
COMMENT ON TABLE widget_embed_tokens IS 'Tokens for embedding individual widgets with rate limiting and usage tracking';
COMMENT ON TABLE creator_license_settings IS 'Default license settings for each creator applied to new assets';

COMMENT ON FUNCTION check_bridge_access IS 'Checks if a user has active access to a bridge data source';
COMMENT ON FUNCTION grant_bridge_access_for_purchase IS 'Grants bridge access to a user after a marketplace purchase';
COMMENT ON FUNCTION revoke_expired_bridge_access IS 'Revokes bridge access grants that have expired';
COMMENT ON FUNCTION validate_widget_embed_token IS 'Validates a widget embed token and returns access information';
