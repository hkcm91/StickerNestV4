-- ============================================================================
-- Migration 032: User Book Collections
-- ============================================================================
--
-- PURPOSE:
--   Enable users to create and manage personal book collections with rich metadata.
--   Supports the LibraryManager widget for tracking reading lists, libraries, and book data.
--
-- TABLES:
--   - user_books: Individual book entries with metadata
--   - book_collections: Named collections/shelves for organizing books
--   - book_tags: Flexible tagging system for categorization
--
-- FEATURES:
--   - Full book metadata (title, author, ISBN, rating, summary, etc.)
--   - Custom collections/shelves (e.g., "Want to Read", "Currently Reading", "Favorites")
--   - Tagging system for flexible categorization
--   - Reading status tracking
--   - Cover image storage
--   - RLS policies for user privacy
--
-- ============================================================================

-- ============================================================================
-- TABLES
-- ============================================================================

-- User Books Table
-- Stores individual book entries with full metadata
CREATE TABLE IF NOT EXISTS user_books (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Book Metadata
  title TEXT NOT NULL,
  author TEXT,
  isbn TEXT,
  cover_url TEXT,
  summary TEXT,
  genre TEXT,
  rating NUMERIC(2,1) CHECK (rating >= 0 AND rating <= 5),
  page_count INTEGER CHECK (page_count > 0),
  published_year INTEGER,
  publisher TEXT,
  language TEXT DEFAULT 'en',

  -- Reading Status
  status TEXT CHECK (status IN ('want_to_read', 'currently_reading', 'completed', 'dnf', 'reference')),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  progress INTEGER DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),

  -- User Notes
  notes TEXT,
  favorite BOOLEAN DEFAULT false,
  owned BOOLEAN DEFAULT false,

  -- Custom Fields (flexible JSON for additional metadata)
  metadata JSONB DEFAULT '{}',

  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Book Collections Table
-- Named collections/shelves for organizing books
CREATE TABLE IF NOT EXISTS book_collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  name TEXT NOT NULL,
  description TEXT,
  icon TEXT, -- Emoji or icon identifier
  color TEXT, -- Hex color for UI
  is_public BOOLEAN DEFAULT false,
  sort_order INTEGER DEFAULT 0,

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(user_id, name)
);

-- Book Collection Memberships
-- Many-to-many relationship between books and collections
CREATE TABLE IF NOT EXISTS book_collection_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_id UUID NOT NULL REFERENCES book_collections(id) ON DELETE CASCADE,
  book_id UUID NOT NULL REFERENCES user_books(id) ON DELETE CASCADE,
  sort_order INTEGER DEFAULT 0,
  added_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(collection_id, book_id)
);

-- Book Tags Table
-- Flexible tagging system for categorization
CREATE TABLE IF NOT EXISTS book_tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  name TEXT NOT NULL,
  color TEXT,

  created_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(user_id, name)
);

-- Book Tag Assignments
-- Many-to-many relationship between books and tags
CREATE TABLE IF NOT EXISTS book_tag_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  book_id UUID NOT NULL REFERENCES user_books(id) ON DELETE CASCADE,
  tag_id UUID NOT NULL REFERENCES book_tags(id) ON DELETE CASCADE,

  created_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(book_id, tag_id)
);

-- ============================================================================
-- INDEXES
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_user_books_user_id ON user_books(user_id);
CREATE INDEX IF NOT EXISTS idx_user_books_status ON user_books(status);
CREATE INDEX IF NOT EXISTS idx_user_books_favorite ON user_books(favorite) WHERE favorite = true;
CREATE INDEX IF NOT EXISTS idx_user_books_isbn ON user_books(isbn) WHERE isbn IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_user_books_created_at ON user_books(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_book_collections_user_id ON book_collections(user_id);
CREATE INDEX IF NOT EXISTS idx_book_collection_items_collection_id ON book_collection_items(collection_id);
CREATE INDEX IF NOT EXISTS idx_book_collection_items_book_id ON book_collection_items(book_id);

CREATE INDEX IF NOT EXISTS idx_book_tags_user_id ON book_tags(user_id);
CREATE INDEX IF NOT EXISTS idx_book_tag_assignments_book_id ON book_tag_assignments(book_id);
CREATE INDEX IF NOT EXISTS idx_book_tag_assignments_tag_id ON book_tag_assignments(tag_id);

-- ============================================================================
-- TRIGGERS
-- ============================================================================

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_user_books_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER user_books_updated_at
  BEFORE UPDATE ON user_books
  FOR EACH ROW
  EXECUTE FUNCTION update_user_books_updated_at();

CREATE TRIGGER book_collections_updated_at
  BEFORE UPDATE ON book_collections
  FOR EACH ROW
  EXECUTE FUNCTION update_user_books_updated_at();

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================

ALTER TABLE user_books ENABLE ROW LEVEL SECURITY;
ALTER TABLE book_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE book_collection_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE book_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE book_tag_assignments ENABLE ROW LEVEL SECURITY;

-- User Books Policies
CREATE POLICY user_books_select_own ON user_books
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY user_books_insert_own ON user_books
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY user_books_update_own ON user_books
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY user_books_delete_own ON user_books
  FOR DELETE USING (auth.uid() = user_id);

-- Book Collections Policies
CREATE POLICY book_collections_select_own ON book_collections
  FOR SELECT USING (auth.uid() = user_id OR is_public = true);

CREATE POLICY book_collections_insert_own ON book_collections
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY book_collections_update_own ON book_collections
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY book_collections_delete_own ON book_collections
  FOR DELETE USING (auth.uid() = user_id);

-- Book Collection Items Policies
CREATE POLICY book_collection_items_select ON book_collection_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM book_collections
      WHERE book_collections.id = book_collection_items.collection_id
      AND (book_collections.user_id = auth.uid() OR book_collections.is_public = true)
    )
  );

CREATE POLICY book_collection_items_insert ON book_collection_items
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM book_collections
      WHERE book_collections.id = book_collection_items.collection_id
      AND book_collections.user_id = auth.uid()
    )
  );

CREATE POLICY book_collection_items_delete ON book_collection_items
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM book_collections
      WHERE book_collections.id = book_collection_items.collection_id
      AND book_collections.user_id = auth.uid()
    )
  );

-- Book Tags Policies
CREATE POLICY book_tags_select_own ON book_tags
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY book_tags_insert_own ON book_tags
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY book_tags_delete_own ON book_tags
  FOR DELETE USING (auth.uid() = user_id);

-- Book Tag Assignments Policies
CREATE POLICY book_tag_assignments_select ON book_tag_assignments
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM user_books
      WHERE user_books.id = book_tag_assignments.book_id
      AND user_books.user_id = auth.uid()
    )
  );

CREATE POLICY book_tag_assignments_insert ON book_tag_assignments
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM user_books
      WHERE user_books.id = book_tag_assignments.book_id
      AND user_books.user_id = auth.uid()
    )
  );

CREATE POLICY book_tag_assignments_delete ON book_tag_assignments
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM user_books
      WHERE user_books.id = book_tag_assignments.book_id
      AND user_books.user_id = auth.uid()
    )
  );

-- ============================================================================
-- SEED DATA (Default Collections)
-- ============================================================================

-- Function to create default collections for a new user
CREATE OR REPLACE FUNCTION create_default_book_collections()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO book_collections (user_id, name, description, icon, color)
  VALUES
    (NEW.id, 'Want to Read', 'Books I plan to read', '📚', '#3b82f6'),
    (NEW.id, 'Currently Reading', 'Books I''m reading now', '📖', '#10b981'),
    (NEW.id, 'Completed', 'Books I''ve finished', '✅', '#8b5cf6'),
    (NEW.id, 'Favorites', 'My favorite books', '⭐', '#f59e0b');

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to create default collections when a user signs up
-- Note: This trigger assumes auth.users table exists (Supabase default)
CREATE TRIGGER create_user_default_book_collections
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION create_default_book_collections();

-- ============================================================================
-- HELPFUL VIEWS
-- ============================================================================

-- View: Books with collection and tag counts
CREATE OR REPLACE VIEW user_books_enriched AS
SELECT
  b.*,
  COUNT(DISTINCT bci.collection_id) as collection_count,
  COUNT(DISTINCT bta.tag_id) as tag_count,
  ARRAY_AGG(DISTINCT c.name) FILTER (WHERE c.name IS NOT NULL) as collection_names,
  ARRAY_AGG(DISTINCT t.name) FILTER (WHERE t.name IS NOT NULL) as tag_names
FROM user_books b
LEFT JOIN book_collection_items bci ON b.id = bci.book_id
LEFT JOIN book_collections c ON bci.collection_id = c.id
LEFT JOIN book_tag_assignments bta ON b.id = bta.book_id
LEFT JOIN book_tags t ON bta.tag_id = t.id
GROUP BY b.id;

-- ============================================================================
-- ROLLBACK
-- ============================================================================

-- To rollback this migration, run:
/*
DROP TRIGGER IF EXISTS create_user_default_book_collections ON auth.users;
DROP FUNCTION IF EXISTS create_default_book_collections();
DROP FUNCTION IF EXISTS update_user_books_updated_at();
DROP VIEW IF EXISTS user_books_enriched;
DROP TABLE IF EXISTS book_tag_assignments;
DROP TABLE IF EXISTS book_tags;
DROP TABLE IF EXISTS book_collection_items;
DROP TABLE IF EXISTS book_collections;
DROP TABLE IF EXISTS user_books;
*/
