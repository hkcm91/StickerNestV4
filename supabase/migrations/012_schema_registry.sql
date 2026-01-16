-- Schema Registry: User-defined data schemas for widget binding
-- Migration: 012_schema_registry.sql

-- ============================================
-- Table: widget_schema_registry
-- Stores schema definitions created by users
-- ============================================

CREATE TABLE widget_schema_registry (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Identity
  namespace TEXT NOT NULL,           -- e.g., 'author', 'game', user's username
  name TEXT NOT NULL,                -- e.g., 'story_characters', 'inventory_items'
  version INTEGER NOT NULL DEFAULT 1,

  -- Schema Definition
  fields JSONB NOT NULL DEFAULT '[]',             -- Array of field definitions
  relationships JSONB NOT NULL DEFAULT '[]',      -- Array of relationship definitions

  -- Metadata
  display_name TEXT,                 -- Human-readable name
  description TEXT,
  icon TEXT,                         -- Icon identifier

  -- Visibility
  visibility TEXT NOT NULL DEFAULT 'private'
    CHECK (visibility IN ('private', 'canvas', 'public')),

  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Constraints
  UNIQUE(user_id, namespace, name)
);

-- Indexes for fast lookups
CREATE INDEX idx_schema_registry_user ON widget_schema_registry(user_id);
CREATE INDEX idx_schema_registry_namespace ON widget_schema_registry(namespace, name);
CREATE INDEX idx_schema_registry_visibility ON widget_schema_registry(visibility)
  WHERE visibility = 'public';

-- ============================================
-- Table: widget_schema_data
-- Stores actual data records for each schema
-- ============================================

CREATE TABLE widget_schema_data (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  schema_id UUID NOT NULL REFERENCES widget_schema_registry(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- The actual data (flexible JSONB)
  data JSONB NOT NULL DEFAULT '{}',

  -- Canvas association (optional)
  canvas_id UUID REFERENCES canvases(id) ON DELETE SET NULL,

  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX idx_schema_data_schema ON widget_schema_data(schema_id);
CREATE INDEX idx_schema_data_user ON widget_schema_data(user_id);
CREATE INDEX idx_schema_data_canvas ON widget_schema_data(canvas_id) WHERE canvas_id IS NOT NULL;

-- GIN index for JSONB queries
CREATE INDEX idx_schema_data_jsonb ON widget_schema_data USING GIN (data);

-- ============================================
-- Row Level Security
-- ============================================

ALTER TABLE widget_schema_registry ENABLE ROW LEVEL SECURITY;
ALTER TABLE widget_schema_data ENABLE ROW LEVEL SECURITY;

-- Schema Registry Policies
CREATE POLICY "Users can view own schemas"
  ON widget_schema_registry FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can view public schemas"
  ON widget_schema_registry FOR SELECT
  USING (visibility = 'public');

CREATE POLICY "Users can create own schemas"
  ON widget_schema_registry FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own schemas"
  ON widget_schema_registry FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own schemas"
  ON widget_schema_registry FOR DELETE
  USING (auth.uid() = user_id);

-- Schema Data Policies
CREATE POLICY "Users can manage own schema data"
  ON widget_schema_data FOR ALL
  USING (auth.uid() = user_id);

-- ============================================
-- Triggers for updated_at
-- ============================================

CREATE OR REPLACE FUNCTION update_schema_registry_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_schema_registry_updated_at
  BEFORE UPDATE ON widget_schema_registry
  FOR EACH ROW
  EXECUTE FUNCTION update_schema_registry_updated_at();

CREATE TRIGGER trigger_schema_data_updated_at
  BEFORE UPDATE ON widget_schema_data
  FOR EACH ROW
  EXECUTE FUNCTION update_schema_registry_updated_at();

-- ============================================
-- Helper Functions
-- ============================================

-- Function to validate data against schema
CREATE OR REPLACE FUNCTION validate_schema_data(
  p_schema_id UUID,
  p_data JSONB
) RETURNS JSONB AS $$
DECLARE
  v_schema RECORD;
  v_field JSONB;
  v_errors JSONB := '[]'::JSONB;
  v_field_name TEXT;
  v_field_type TEXT;
  v_required BOOLEAN;
  v_value JSONB;
BEGIN
  -- Get schema
  SELECT * INTO v_schema FROM widget_schema_registry WHERE id = p_schema_id;

  IF v_schema IS NULL THEN
    RETURN jsonb_build_object('valid', false, 'errors', '[{"field": "_schema", "message": "Schema not found", "code": "SCHEMA_NOT_FOUND"}]'::JSONB);
  END IF;

  -- Validate each field
  FOR v_field IN SELECT * FROM jsonb_array_elements(v_schema.fields)
  LOOP
    v_field_name := v_field->>'name';
    v_field_type := v_field->>'type';
    v_required := COALESCE((v_field->>'required')::BOOLEAN, false);
    v_value := p_data->v_field_name;

    -- Check required fields
    IF v_required AND (v_value IS NULL OR v_value = 'null'::JSONB) THEN
      v_errors := v_errors || jsonb_build_object(
        'field', v_field_name,
        'message', 'Field is required',
        'code', 'REQUIRED'
      );
    END IF;

    -- Type validation (basic)
    IF v_value IS NOT NULL AND v_value != 'null'::JSONB THEN
      CASE v_field_type
        WHEN 'number' THEN
          IF jsonb_typeof(v_value) != 'number' THEN
            v_errors := v_errors || jsonb_build_object(
              'field', v_field_name,
              'message', 'Expected number',
              'code', 'TYPE_MISMATCH'
            );
          END IF;
        WHEN 'boolean' THEN
          IF jsonb_typeof(v_value) != 'boolean' THEN
            v_errors := v_errors || jsonb_build_object(
              'field', v_field_name,
              'message', 'Expected boolean',
              'code', 'TYPE_MISMATCH'
            );
          END IF;
        ELSE
          -- Text types accept strings
          NULL;
      END CASE;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'valid', jsonb_array_length(v_errors) = 0,
    'errors', v_errors
  );
END;
$$ LANGUAGE plpgsql STABLE;

-- Function to get schema by namespace.name
CREATE OR REPLACE FUNCTION get_schema_by_name(
  p_user_id UUID,
  p_namespace TEXT,
  p_name TEXT
) RETURNS SETOF widget_schema_registry AS $$
BEGIN
  RETURN QUERY
  SELECT * FROM widget_schema_registry
  WHERE (user_id = p_user_id OR visibility = 'public')
    AND namespace = p_namespace
    AND name = p_name
  LIMIT 1;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;
