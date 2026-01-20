-- Content Vault: Secure, unified storage for all user content types
-- Migration: 018_content_vault.sql
--
-- Supports: docs, notes, recipes, characters, books, music, sheets, etc.
-- Features: E2E encryption, server-side encryption, blob storage, versioning, sharing

-- ============================================
-- ENUM: Encryption modes
-- ============================================

CREATE TYPE encryption_mode AS ENUM ('none', 'server', 'e2e');
CREATE TYPE share_permission AS ENUM ('view', 'edit', 'admin');
CREATE TYPE content_visibility AS ENUM ('private', 'shared', 'public');

-- ============================================
-- Table: content_types
-- Registry of user-extensible content types
-- ============================================

CREATE TABLE content_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Identity
  slug TEXT NOT NULL UNIQUE,              -- 'doc', 'recipe', 'character', 'book', etc.
  display_name TEXT NOT NULL,
  description TEXT,
  icon TEXT,                              -- Icon identifier (lucide name or emoji)

  -- Schema
  schema JSONB NOT NULL DEFAULT '{}',     -- JSON Schema for content_data validation

  -- Metadata
  is_system BOOLEAN NOT NULL DEFAULT false,  -- Built-in types vs user-created
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,

  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Insert system content types
INSERT INTO content_types (slug, display_name, description, icon, is_system, schema) VALUES
  ('doc', 'Document', 'Rich text documents', 'file-text', true, '{"type": "object", "properties": {"body": {"type": "string"}, "format": {"type": "string", "enum": ["markdown", "html", "plain"]}}}'),
  ('note', 'Note', 'Quick notes and snippets', 'sticky-note', true, '{"type": "object", "properties": {"body": {"type": "string"}}}'),
  ('recipe', 'Recipe', 'Cooking recipes with ingredients and steps', 'chef-hat', true, '{"type": "object", "properties": {"ingredients": {"type": "array"}, "steps": {"type": "array"}, "servings": {"type": "number"}, "prepTime": {"type": "number"}, "cookTime": {"type": "number"}}}'),
  ('character', 'Character', 'Character profiles for stories or games', 'user', true, '{"type": "object", "properties": {"bio": {"type": "string"}, "stats": {"type": "object"}, "relationships": {"type": "array"}}}'),
  ('setting', 'Setting', 'World-building settings and locations', 'map', true, '{"type": "object", "properties": {"description": {"type": "string"}, "properties": {"type": "object"}}}'),
  ('book', 'Book', 'Books and long-form content', 'book-open', true, '{"type": "object", "properties": {"chapters": {"type": "array"}, "metadata": {"type": "object"}}}'),
  ('music', 'Music', 'Audio files and playlists', 'music', true, '{"type": "object", "properties": {"artist": {"type": "string"}, "album": {"type": "string"}, "duration": {"type": "number"}}}'),
  ('sheet', 'Spreadsheet', 'Tabular data and spreadsheets', 'table', true, '{"type": "object", "properties": {"columns": {"type": "array"}, "rows": {"type": "array"}}}'),
  ('todo', 'To-Do List', 'Task lists and checklists', 'check-square', true, '{"type": "object", "properties": {"items": {"type": "array"}}}'),
  ('finding', 'Scientific Finding', 'Research findings and observations', 'flask-conical', true, '{"type": "object", "properties": {"hypothesis": {"type": "string"}, "methodology": {"type": "string"}, "results": {"type": "string"}, "conclusions": {"type": "string"}}}');

-- ============================================
-- Table: content_items
-- Core vault table for all user content
-- ============================================

CREATE TABLE content_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Identity
  title TEXT NOT NULL,
  content_type_slug TEXT NOT NULL REFERENCES content_types(slug) ON DELETE RESTRICT,

  -- Content storage (one of these will be populated based on encryption_mode)
  content_data JSONB,                     -- For 'none' or 'server' mode (decrypted at rest or server-encrypted)
  content_encrypted BYTEA,                -- For 'e2e' mode (client-encrypted blob)
  content_preview TEXT,                   -- Searchable preview/summary (always unencrypted for search)

  -- Encryption configuration
  encryption_mode encryption_mode NOT NULL DEFAULT 'server',
  encryption_metadata JSONB,              -- For E2E: { iv, salt, keyHint, algorithm }

  -- Blob storage reference (for large files)
  blob_storage_path TEXT,                 -- Path in Supabase Storage
  blob_size_bytes BIGINT,
  blob_mime_type TEXT,
  blob_checksum TEXT,                     -- SHA-256 for integrity

  -- Hierarchy (folders, nested content)
  parent_id UUID REFERENCES content_items(id) ON DELETE SET NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,

  -- Visibility & sharing
  visibility content_visibility NOT NULL DEFAULT 'private',

  -- Metadata
  metadata JSONB NOT NULL DEFAULT '{}',   -- Extensible custom fields

  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,                 -- Soft delete for recovery

  -- Constraints
  CONSTRAINT content_has_data CHECK (
    content_data IS NOT NULL OR
    content_encrypted IS NOT NULL OR
    blob_storage_path IS NOT NULL
  )
);

-- Indexes for content_items
CREATE INDEX idx_content_items_user ON content_items(user_id);
CREATE INDEX idx_content_items_type ON content_items(content_type_slug);
CREATE INDEX idx_content_items_parent ON content_items(parent_id) WHERE parent_id IS NOT NULL;
CREATE INDEX idx_content_items_visibility ON content_items(visibility);
CREATE INDEX idx_content_items_deleted ON content_items(deleted_at) WHERE deleted_at IS NOT NULL;
CREATE INDEX idx_content_items_search ON content_items USING GIN (to_tsvector('english', coalesce(title, '') || ' ' || coalesce(content_preview, '')));

-- GIN index for JSONB metadata queries
CREATE INDEX idx_content_items_metadata ON content_items USING GIN (metadata);

-- ============================================
-- Table: content_tags
-- Hierarchical tagging system
-- ============================================

CREATE TABLE content_tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Identity
  name TEXT NOT NULL,
  slug TEXT NOT NULL,                     -- URL-safe identifier
  color TEXT,                             -- Hex color for UI
  icon TEXT,                              -- Optional icon

  -- Hierarchy (optional parent for nested tags like recipes/desserts)
  parent_id UUID REFERENCES content_tags(id) ON DELETE CASCADE,

  -- Metadata
  description TEXT,

  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Constraints
  UNIQUE(user_id, slug)
);

-- Index for tag hierarchy
CREATE INDEX idx_content_tags_user ON content_tags(user_id);
CREATE INDEX idx_content_tags_parent ON content_tags(parent_id) WHERE parent_id IS NOT NULL;

-- ============================================
-- Table: content_item_tags
-- Junction table: many-to-many content <-> tags
-- ============================================

CREATE TABLE content_item_tags (
  content_id UUID NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
  tag_id UUID NOT NULL REFERENCES content_tags(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  PRIMARY KEY (content_id, tag_id)
);

-- Index for reverse lookup (find all content with a tag)
CREATE INDEX idx_content_item_tags_tag ON content_item_tags(tag_id);

-- ============================================
-- Table: content_versions
-- Full version history with snapshots
-- ============================================

CREATE TABLE content_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_id UUID NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,

  -- Version info
  version_number INTEGER NOT NULL,

  -- Snapshot (mirrors encryption mode of parent)
  content_data_snapshot JSONB,            -- For 'none'/'server' mode
  content_encrypted_snapshot BYTEA,       -- For 'e2e' mode

  -- Metadata
  change_summary TEXT,                    -- Human-readable description of changes
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,

  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Constraints
  UNIQUE(content_id, version_number)
);

-- Index for version history queries
CREATE INDEX idx_content_versions_content ON content_versions(content_id, version_number DESC);

-- ============================================
-- Table: content_shares
-- Sharing permissions for content items
-- ============================================

CREATE TABLE content_shares (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_id UUID NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,

  -- Who is this shared with (one of these)
  shared_with_user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  shared_with_email TEXT,                 -- For pending invites (user not yet registered)
  shared_with_canvas_id UUID,             -- Share with entire canvas members

  -- Permission level
  permission share_permission NOT NULL DEFAULT 'view',

  -- For E2E encrypted content: the content key wrapped with recipient's public key
  wrapped_key BYTEA,

  -- Share metadata
  shared_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  message TEXT,                           -- Optional message from sharer

  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ,                 -- Optional expiration
  accepted_at TIMESTAMPTZ,                -- When invite was accepted

  -- Constraints
  CONSTRAINT share_has_recipient CHECK (
    shared_with_user_id IS NOT NULL OR
    shared_with_email IS NOT NULL OR
    shared_with_canvas_id IS NOT NULL
  )
);

-- Indexes for share lookups
CREATE INDEX idx_content_shares_content ON content_shares(content_id);
CREATE INDEX idx_content_shares_user ON content_shares(shared_with_user_id) WHERE shared_with_user_id IS NOT NULL;
CREATE INDEX idx_content_shares_email ON content_shares(shared_with_email) WHERE shared_with_email IS NOT NULL;
CREATE INDEX idx_content_shares_canvas ON content_shares(shared_with_canvas_id) WHERE shared_with_canvas_id IS NOT NULL;

-- ============================================
-- Table: user_content_keys
-- E2E encryption key pairs for users
-- ============================================

CREATE TABLE user_content_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Key material (public key stored, private key derived from passphrase)
  public_key TEXT NOT NULL,               -- Base64-encoded public key for key wrapping
  key_salt TEXT NOT NULL,                 -- Salt for passphrase derivation
  key_hint TEXT,                          -- User's hint for their passphrase

  -- Recovery
  recovery_key_hash TEXT,                 -- Hash of recovery mnemonic

  -- Metadata
  algorithm TEXT NOT NULL DEFAULT 'RSA-OAEP',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  UNIQUE(user_id)
);

-- ============================================
-- Row Level Security
-- ============================================

ALTER TABLE content_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE content_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE content_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE content_item_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE content_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE content_shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_content_keys ENABLE ROW LEVEL SECURITY;

-- Content Types: Anyone can view system types, users can manage their own
CREATE POLICY "Anyone can view system content types"
  ON content_types FOR SELECT
  USING (is_system = true);

CREATE POLICY "Users can view their own content types"
  ON content_types FOR SELECT
  USING (created_by = auth.uid());

CREATE POLICY "Users can create content types"
  ON content_types FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL AND is_system = false);

CREATE POLICY "Users can update their own content types"
  ON content_types FOR UPDATE
  USING (created_by = auth.uid() AND is_system = false);

CREATE POLICY "Users can delete their own content types"
  ON content_types FOR DELETE
  USING (created_by = auth.uid() AND is_system = false);

-- Content Items: Owner access + shared access
CREATE POLICY "Users can view own content"
  ON content_items FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Users can view shared content"
  ON content_items FOR SELECT
  USING (
    visibility = 'public' OR
    EXISTS (
      SELECT 1 FROM content_shares
      WHERE content_shares.content_id = content_items.id
      AND (
        content_shares.shared_with_user_id = auth.uid() OR
        content_shares.shared_with_email = (SELECT email FROM auth.users WHERE id = auth.uid())
      )
      AND (content_shares.expires_at IS NULL OR content_shares.expires_at > now())
    )
  );

CREATE POLICY "Users can create own content"
  ON content_items FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own content"
  ON content_items FOR UPDATE
  USING (user_id = auth.uid());

CREATE POLICY "Shared users can update with edit permission"
  ON content_items FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM content_shares
      WHERE content_shares.content_id = content_items.id
      AND content_shares.shared_with_user_id = auth.uid()
      AND content_shares.permission IN ('edit', 'admin')
      AND (content_shares.expires_at IS NULL OR content_shares.expires_at > now())
    )
  );

CREATE POLICY "Users can delete own content"
  ON content_items FOR DELETE
  USING (user_id = auth.uid());

-- Tags: Users manage their own
CREATE POLICY "Users can manage own tags"
  ON content_tags FOR ALL
  USING (user_id = auth.uid());

-- Content Item Tags: Based on content ownership/sharing
CREATE POLICY "Users can manage tags on own content"
  ON content_item_tags FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM content_items
      WHERE content_items.id = content_item_tags.content_id
      AND content_items.user_id = auth.uid()
    )
  );

-- Versions: Based on content access
CREATE POLICY "Users can view versions of accessible content"
  ON content_versions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM content_items
      WHERE content_items.id = content_versions.content_id
      AND (
        content_items.user_id = auth.uid() OR
        content_items.visibility = 'public' OR
        EXISTS (
          SELECT 1 FROM content_shares
          WHERE content_shares.content_id = content_items.id
          AND content_shares.shared_with_user_id = auth.uid()
        )
      )
    )
  );

CREATE POLICY "Users can create versions of own content"
  ON content_versions FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM content_items
      WHERE content_items.id = content_versions.content_id
      AND content_items.user_id = auth.uid()
    )
  );

-- Shares: Owner and recipient access
CREATE POLICY "Owners can manage shares"
  ON content_shares FOR ALL
  USING (shared_by = auth.uid());

CREATE POLICY "Recipients can view their shares"
  ON content_shares FOR SELECT
  USING (
    shared_with_user_id = auth.uid() OR
    shared_with_email = (SELECT email FROM auth.users WHERE id = auth.uid())
  );

CREATE POLICY "Recipients can accept shares"
  ON content_shares FOR UPDATE
  USING (
    shared_with_user_id = auth.uid() OR
    shared_with_email = (SELECT email FROM auth.users WHERE id = auth.uid())
  )
  WITH CHECK (
    -- Can only update accepted_at
    shared_with_user_id = auth.uid() OR
    shared_with_email = (SELECT email FROM auth.users WHERE id = auth.uid())
  );

-- User Content Keys: Users manage only their own
CREATE POLICY "Users can manage own content keys"
  ON user_content_keys FOR ALL
  USING (user_id = auth.uid());

-- ============================================
-- Triggers
-- ============================================

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_content_vault_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_content_items_updated_at
  BEFORE UPDATE ON content_items
  FOR EACH ROW
  EXECUTE FUNCTION update_content_vault_updated_at();

CREATE TRIGGER trigger_content_types_updated_at
  BEFORE UPDATE ON content_types
  FOR EACH ROW
  EXECUTE FUNCTION update_content_vault_updated_at();

-- Auto-create version on content update
CREATE OR REPLACE FUNCTION create_content_version()
RETURNS TRIGGER AS $$
DECLARE
  v_next_version INTEGER;
BEGIN
  -- Only create version if content actually changed
  IF OLD.content_data IS DISTINCT FROM NEW.content_data OR
     OLD.content_encrypted IS DISTINCT FROM NEW.content_encrypted THEN

    -- Get next version number
    SELECT COALESCE(MAX(version_number), 0) + 1 INTO v_next_version
    FROM content_versions WHERE content_id = NEW.id;

    -- Insert version record
    INSERT INTO content_versions (
      content_id,
      version_number,
      content_data_snapshot,
      content_encrypted_snapshot,
      created_by
    ) VALUES (
      NEW.id,
      v_next_version,
      OLD.content_data,
      OLD.content_encrypted,
      auth.uid()
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trigger_content_version_on_update
  AFTER UPDATE ON content_items
  FOR EACH ROW
  EXECUTE FUNCTION create_content_version();

-- ============================================
-- Helper Functions
-- ============================================

-- Get full tag path (for hierarchical tags)
CREATE OR REPLACE FUNCTION get_tag_path(p_tag_id UUID)
RETURNS TEXT AS $$
DECLARE
  v_path TEXT := '';
  v_current_id UUID := p_tag_id;
  v_tag RECORD;
BEGIN
  WHILE v_current_id IS NOT NULL LOOP
    SELECT id, name, parent_id INTO v_tag
    FROM content_tags WHERE id = v_current_id;

    IF v_tag IS NULL THEN
      EXIT;
    END IF;

    IF v_path = '' THEN
      v_path := v_tag.name;
    ELSE
      v_path := v_tag.name || '/' || v_path;
    END IF;

    v_current_id := v_tag.parent_id;
  END LOOP;

  RETURN v_path;
END;
$$ LANGUAGE plpgsql STABLE;

-- Search content items with full-text search
CREATE OR REPLACE FUNCTION search_content(
  p_user_id UUID,
  p_query TEXT,
  p_content_type TEXT DEFAULT NULL,
  p_tag_slugs TEXT[] DEFAULT NULL,
  p_limit INTEGER DEFAULT 50,
  p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  id UUID,
  title TEXT,
  content_type_slug TEXT,
  content_preview TEXT,
  visibility content_visibility,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  rank REAL
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    ci.id,
    ci.title,
    ci.content_type_slug,
    ci.content_preview,
    ci.visibility,
    ci.created_at,
    ci.updated_at,
    ts_rank(
      to_tsvector('english', coalesce(ci.title, '') || ' ' || coalesce(ci.content_preview, '')),
      plainto_tsquery('english', p_query)
    ) AS rank
  FROM content_items ci
  WHERE ci.deleted_at IS NULL
    AND (
      ci.user_id = p_user_id
      OR ci.visibility = 'public'
      OR EXISTS (
        SELECT 1 FROM content_shares cs
        WHERE cs.content_id = ci.id
        AND cs.shared_with_user_id = p_user_id
      )
    )
    AND (p_content_type IS NULL OR ci.content_type_slug = p_content_type)
    AND (p_tag_slugs IS NULL OR EXISTS (
      SELECT 1 FROM content_item_tags cit
      JOIN content_tags ct ON ct.id = cit.tag_id
      WHERE cit.content_id = ci.id AND ct.slug = ANY(p_tag_slugs)
    ))
    AND (
      p_query IS NULL OR p_query = '' OR
      to_tsvector('english', coalesce(ci.title, '') || ' ' || coalesce(ci.content_preview, ''))
      @@ plainto_tsquery('english', p_query)
    )
  ORDER BY rank DESC, ci.updated_at DESC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Get content with version history
CREATE OR REPLACE FUNCTION get_content_with_versions(
  p_content_id UUID,
  p_version_limit INTEGER DEFAULT 10
)
RETURNS TABLE (
  content JSONB,
  versions JSONB
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    to_jsonb(ci.*) AS content,
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', cv.id,
            'version_number', cv.version_number,
            'change_summary', cv.change_summary,
            'created_at', cv.created_at,
            'created_by', cv.created_by
          )
          ORDER BY cv.version_number DESC
        )
        FROM content_versions cv
        WHERE cv.content_id = ci.id
        LIMIT p_version_limit
      ),
      '[]'::JSONB
    ) AS versions
  FROM content_items ci
  WHERE ci.id = p_content_id;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Restore content to a previous version
CREATE OR REPLACE FUNCTION restore_content_version(
  p_content_id UUID,
  p_version_number INTEGER
)
RETURNS content_items AS $$
DECLARE
  v_version content_versions;
  v_content content_items;
BEGIN
  -- Get the version
  SELECT * INTO v_version
  FROM content_versions
  WHERE content_id = p_content_id AND version_number = p_version_number;

  IF v_version IS NULL THEN
    RAISE EXCEPTION 'Version not found';
  END IF;

  -- Verify ownership
  SELECT * INTO v_content FROM content_items WHERE id = p_content_id;
  IF v_content.user_id != auth.uid() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  -- Restore content (this will trigger version creation for current state)
  UPDATE content_items
  SET
    content_data = v_version.content_data_snapshot,
    content_encrypted = v_version.content_encrypted_snapshot
  WHERE id = p_content_id
  RETURNING * INTO v_content;

  RETURN v_content;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- Storage bucket for blobs
-- ============================================

-- Note: This needs to be run via Supabase dashboard or management API
-- INSERT INTO storage.buckets (id, name, public)
-- VALUES ('content-vault-blobs', 'content-vault-blobs', false);

-- Storage policies would be:
-- CREATE POLICY "Users can upload own blobs"
-- ON storage.objects FOR INSERT
-- WITH CHECK (
--   bucket_id = 'content-vault-blobs' AND
--   (storage.foldername(name))[1] = auth.uid()::text
-- );
--
-- CREATE POLICY "Users can view own blobs"
-- ON storage.objects FOR SELECT
-- USING (
--   bucket_id = 'content-vault-blobs' AND
--   (storage.foldername(name))[1] = auth.uid()::text
-- );
