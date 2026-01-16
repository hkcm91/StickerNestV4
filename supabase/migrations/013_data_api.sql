-- DataAPI: Unified data access layer for widgets
-- Migration: 013_data_api.sql

-- ============================================
-- Enable Realtime for schema data
-- ============================================

-- Add widget_schema_data to realtime publication
ALTER PUBLICATION supabase_realtime ADD TABLE widget_schema_data;

-- ============================================
-- Helper Functions for DataAPI
-- ============================================

-- Function to query schema data with pagination and filtering
CREATE OR REPLACE FUNCTION query_schema_data(
  p_schema_id UUID,
  p_user_id UUID,
  p_filters JSONB DEFAULT '[]'::JSONB,
  p_order_by JSONB DEFAULT '[]'::JSONB,
  p_limit INTEGER DEFAULT 50,
  p_offset INTEGER DEFAULT 0
) RETURNS TABLE (
  id UUID,
  schema_id UUID,
  user_id UUID,
  data JSONB,
  canvas_id UUID,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  total_count BIGINT
) AS $$
DECLARE
  v_query TEXT;
  v_where TEXT := '';
  v_order TEXT := '';
  v_filter JSONB;
  v_field TEXT;
  v_operator TEXT;
  v_value JSONB;
  v_order_item JSONB;
BEGIN
  -- Build WHERE clause from filters
  FOR v_filter IN SELECT * FROM jsonb_array_elements(p_filters)
  LOOP
    v_field := v_filter->>'field';
    v_operator := v_filter->>'operator';
    v_value := v_filter->'value';

    IF v_where != '' THEN
      v_where := v_where || ' AND ';
    END IF;

    CASE v_operator
      WHEN 'eq' THEN
        v_where := v_where || format('data->>%L = %L', v_field, v_value #>> '{}');
      WHEN 'neq' THEN
        v_where := v_where || format('data->>%L != %L', v_field, v_value #>> '{}');
      WHEN 'gt' THEN
        v_where := v_where || format('(data->>%L)::numeric > %s', v_field, v_value);
      WHEN 'gte' THEN
        v_where := v_where || format('(data->>%L)::numeric >= %s', v_field, v_value);
      WHEN 'lt' THEN
        v_where := v_where || format('(data->>%L)::numeric < %s', v_field, v_value);
      WHEN 'lte' THEN
        v_where := v_where || format('(data->>%L)::numeric <= %s', v_field, v_value);
      WHEN 'in' THEN
        v_where := v_where || format('data->>%L = ANY(ARRAY(SELECT jsonb_array_elements_text(%L::jsonb)))', v_field, v_value);
      WHEN 'contains' THEN
        v_where := v_where || format('data->>%L LIKE %L', v_field, '%' || (v_value #>> '{}') || '%');
      WHEN 'ilike' THEN
        v_where := v_where || format('data->>%L ILIKE %L', v_field, '%' || (v_value #>> '{}') || '%');
      ELSE
        -- Default to equality
        v_where := v_where || format('data->>%L = %L', v_field, v_value #>> '{}');
    END CASE;
  END LOOP;

  -- Build ORDER BY clause
  FOR v_order_item IN SELECT * FROM jsonb_array_elements(p_order_by)
  LOOP
    IF v_order != '' THEN
      v_order := v_order || ', ';
    END IF;
    v_order := v_order || format('data->>%L %s', v_order_item->>'field',
      CASE WHEN v_order_item->>'direction' = 'desc' THEN 'DESC' ELSE 'ASC' END);
  END LOOP;

  -- Default ordering
  IF v_order = '' THEN
    v_order := 'created_at DESC';
  END IF;

  -- Build and execute query
  v_query := format('
    SELECT
      d.id,
      d.schema_id,
      d.user_id,
      d.data,
      d.canvas_id,
      d.created_at,
      d.updated_at,
      COUNT(*) OVER() as total_count
    FROM widget_schema_data d
    WHERE d.schema_id = %L AND d.user_id = %L
    %s
    ORDER BY %s
    LIMIT %s OFFSET %s
  ',
    p_schema_id,
    p_user_id,
    CASE WHEN v_where != '' THEN ' AND ' || v_where ELSE '' END,
    v_order,
    p_limit,
    p_offset
  );

  RETURN QUERY EXECUTE v_query;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Function to count records matching filters
CREATE OR REPLACE FUNCTION count_schema_data(
  p_schema_id UUID,
  p_user_id UUID,
  p_filters JSONB DEFAULT '[]'::JSONB
) RETURNS BIGINT AS $$
DECLARE
  v_count BIGINT;
BEGIN
  SELECT COUNT(*) INTO v_count
  FROM widget_schema_data
  WHERE schema_id = p_schema_id
    AND user_id = p_user_id;
  RETURN v_count;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Function to create schema data with validation
CREATE OR REPLACE FUNCTION create_schema_data(
  p_schema_id UUID,
  p_user_id UUID,
  p_data JSONB,
  p_canvas_id UUID DEFAULT NULL
) RETURNS widget_schema_data AS $$
DECLARE
  v_validation JSONB;
  v_result widget_schema_data;
BEGIN
  -- Validate data against schema
  v_validation := validate_schema_data(p_schema_id, p_data);

  IF NOT (v_validation->>'valid')::BOOLEAN THEN
    RAISE EXCEPTION 'Validation failed: %', v_validation->>'errors';
  END IF;

  -- Insert record
  INSERT INTO widget_schema_data (schema_id, user_id, data, canvas_id)
  VALUES (p_schema_id, p_user_id, p_data, p_canvas_id)
  RETURNING * INTO v_result;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to update schema data with validation
CREATE OR REPLACE FUNCTION update_schema_data(
  p_id UUID,
  p_user_id UUID,
  p_data JSONB
) RETURNS widget_schema_data AS $$
DECLARE
  v_record widget_schema_data;
  v_validation JSONB;
  v_merged_data JSONB;
BEGIN
  -- Get existing record
  SELECT * INTO v_record
  FROM widget_schema_data
  WHERE id = p_id AND user_id = p_user_id;

  IF v_record IS NULL THEN
    RAISE EXCEPTION 'Record not found or access denied';
  END IF;

  -- Merge data (update only provided fields)
  v_merged_data := v_record.data || p_data;

  -- Validate merged data
  v_validation := validate_schema_data(v_record.schema_id, v_merged_data);

  IF NOT (v_validation->>'valid')::BOOLEAN THEN
    RAISE EXCEPTION 'Validation failed: %', v_validation->>'errors';
  END IF;

  -- Update record
  UPDATE widget_schema_data
  SET data = v_merged_data
  WHERE id = p_id
  RETURNING * INTO v_record;

  RETURN v_record;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to batch operations
CREATE OR REPLACE FUNCTION batch_schema_data(
  p_user_id UUID,
  p_operations JSONB
) RETURNS JSONB AS $$
DECLARE
  v_op JSONB;
  v_results JSONB := '[]'::JSONB;
  v_result JSONB;
  v_record widget_schema_data;
BEGIN
  FOR v_op IN SELECT * FROM jsonb_array_elements(p_operations)
  LOOP
    CASE v_op->>'type'
      WHEN 'create' THEN
        v_record := create_schema_data(
          (v_op->>'schemaId')::UUID,
          p_user_id,
          v_op->'data',
          (v_op->>'canvasId')::UUID
        );
        v_result := jsonb_build_object(
          'type', 'create',
          'success', true,
          'id', v_record.id
        );

      WHEN 'update' THEN
        v_record := update_schema_data(
          (v_op->>'id')::UUID,
          p_user_id,
          v_op->'data'
        );
        v_result := jsonb_build_object(
          'type', 'update',
          'success', true,
          'id', v_record.id
        );

      WHEN 'delete' THEN
        DELETE FROM widget_schema_data
        WHERE id = (v_op->>'id')::UUID AND user_id = p_user_id;
        v_result := jsonb_build_object(
          'type', 'delete',
          'success', true,
          'id', v_op->>'id'
        );

      ELSE
        v_result := jsonb_build_object(
          'type', v_op->>'type',
          'success', false,
          'error', 'Unknown operation type'
        );
    END CASE;

    v_results := v_results || v_result;
  END LOOP;

  RETURN v_results;
EXCEPTION WHEN OTHERS THEN
  -- Return error for failed batch
  RETURN jsonb_build_object(
    'success', false,
    'error', SQLERRM
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================
-- Data Binding Storage
-- ============================================

-- Table to store widget instance data bindings
CREATE TABLE IF NOT EXISTS widget_data_bindings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,

  -- Widget identification
  widget_instance_id UUID NOT NULL,    -- Reference to widget instance
  canvas_id UUID REFERENCES canvases(id) ON DELETE CASCADE,

  -- Data source binding
  source_type TEXT NOT NULL DEFAULT 'schema'
    CHECK (source_type IN ('schema', 'core', 'bridge')),
  source_schema_id UUID REFERENCES widget_schema_registry(id) ON DELETE SET NULL,
  source_identifier TEXT,              -- For bridges: "notion.database_id"

  -- Field mappings: { "widgetRole": "schemaField" }
  mappings JSONB NOT NULL DEFAULT '{}',

  -- Default query options (saved with widget)
  default_query JSONB DEFAULT '{}',

  -- Permissions
  can_create BOOLEAN NOT NULL DEFAULT false,
  can_update BOOLEAN NOT NULL DEFAULT false,
  can_delete BOOLEAN NOT NULL DEFAULT false,

  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Each widget instance can have one binding per source type
  UNIQUE(widget_instance_id, source_type)
);

-- Indexes
CREATE INDEX idx_widget_bindings_instance ON widget_data_bindings(widget_instance_id);
CREATE INDEX idx_widget_bindings_schema ON widget_data_bindings(source_schema_id)
  WHERE source_schema_id IS NOT NULL;
CREATE INDEX idx_widget_bindings_canvas ON widget_data_bindings(canvas_id)
  WHERE canvas_id IS NOT NULL;

-- RLS
ALTER TABLE widget_data_bindings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own bindings"
  ON widget_data_bindings FOR ALL
  USING (auth.uid() = user_id);

-- Trigger for updated_at
CREATE TRIGGER trigger_widget_bindings_updated_at
  BEFORE UPDATE ON widget_data_bindings
  FOR EACH ROW
  EXECUTE FUNCTION update_schema_registry_updated_at();

-- ============================================
-- Binding Helper Functions
-- ============================================

-- Function to get binding with resolved schema
CREATE OR REPLACE FUNCTION get_widget_binding(
  p_widget_instance_id UUID,
  p_user_id UUID
) RETURNS TABLE (
  binding widget_data_bindings,
  schema_definition widget_schema_registry
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    b.*,
    s.*
  FROM widget_data_bindings b
  LEFT JOIN widget_schema_registry s ON s.id = b.source_schema_id
  WHERE b.widget_instance_id = p_widget_instance_id
    AND b.user_id = p_user_id;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Function to set widget binding
CREATE OR REPLACE FUNCTION set_widget_binding(
  p_widget_instance_id UUID,
  p_user_id UUID,
  p_canvas_id UUID,
  p_source_type TEXT,
  p_source_schema_id UUID,
  p_source_identifier TEXT,
  p_mappings JSONB,
  p_default_query JSONB,
  p_can_create BOOLEAN,
  p_can_update BOOLEAN,
  p_can_delete BOOLEAN
) RETURNS widget_data_bindings AS $$
DECLARE
  v_result widget_data_bindings;
BEGIN
  INSERT INTO widget_data_bindings (
    widget_instance_id,
    user_id,
    canvas_id,
    source_type,
    source_schema_id,
    source_identifier,
    mappings,
    default_query,
    can_create,
    can_update,
    can_delete
  ) VALUES (
    p_widget_instance_id,
    p_user_id,
    p_canvas_id,
    p_source_type,
    p_source_schema_id,
    p_source_identifier,
    p_mappings,
    p_default_query,
    p_can_create,
    p_can_update,
    p_can_delete
  )
  ON CONFLICT (widget_instance_id, source_type)
  DO UPDATE SET
    source_schema_id = EXCLUDED.source_schema_id,
    source_identifier = EXCLUDED.source_identifier,
    mappings = EXCLUDED.mappings,
    default_query = EXCLUDED.default_query,
    can_create = EXCLUDED.can_create,
    can_update = EXCLUDED.can_update,
    can_delete = EXCLUDED.can_delete,
    updated_at = now()
  RETURNING * INTO v_result;

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
