-- StickerNest V2 - Widget Transforms Migration
-- Phase 3b: Transform System - Database schema updates
--
-- Adds local transform columns to widget_instances table for persistence
-- of hierarchical transform data. World transforms are computed at runtime.
--
-- ARCHITECTURE NOTES:
-- - local_position: Position relative to parent widget (JSONB for 2D/3D support)
-- - local_rotation: Rotation relative to parent (REAL for 2D, JSONB for 3D)
-- - local_scale: Scale relative to parent (JSONB)
-- - parent_id and child_ids already exist in widget_instances table
--
-- World transforms are NOT stored - they are computed at runtime from the
-- hierarchy using the TransformService. This ensures consistency and avoids
-- synchronization issues.

-- Add local transform columns to widget_instances
-- Using JSONB for flexibility between 2D and 3D coordinate systems

-- Local position (relative to parent)
-- 2D: {"x": 0, "y": 0}
-- 3D: {"x": 0, "y": 0, "z": 0}
ALTER TABLE widget_instances
  ADD COLUMN IF NOT EXISTS local_position JSONB DEFAULT '{"x": 0, "y": 0}';

-- Local rotation (relative to parent)
-- Stored as degrees
-- Note: widget_instances already has a 'rotation' column for world/absolute rotation
-- We keep both for backwards compatibility and to support widgets that don't use hierarchy
ALTER TABLE widget_instances
  ADD COLUMN IF NOT EXISTS local_rotation REAL DEFAULT 0;

-- Local rotation for 3D (Euler angles in degrees)
-- {"x": 0, "y": 0, "z": 0}
-- Only used when widget is in 3D spatial mode
ALTER TABLE widget_instances
  ADD COLUMN IF NOT EXISTS local_rotation_3d JSONB DEFAULT NULL;

-- Local scale (relative to parent)
-- {"x": 1, "y": 1} for 2D
-- {"x": 1, "y": 1, "z": 1} for 3D
ALTER TABLE widget_instances
  ADD COLUMN IF NOT EXISTS local_scale JSONB DEFAULT '{"x": 1, "y": 1}';

-- Transform mode indicator
-- 'absolute': Uses position_x, position_y, rotation columns (legacy/root widgets)
-- 'local': Uses local_position, local_rotation, local_scale (child widgets)
ALTER TABLE widget_instances
  ADD COLUMN IF NOT EXISTS transform_mode TEXT DEFAULT 'absolute'
  CHECK (transform_mode IN ('absolute', 'local'));

-- Add index for faster hierarchy traversal
-- parent_id already exists, but let's ensure we have a good index
CREATE INDEX IF NOT EXISTS idx_widget_instances_parent_id
  ON widget_instances(parent_id);

-- Add index for finding children
CREATE INDEX IF NOT EXISTS idx_widget_instances_child_ids
  ON widget_instances USING GIN(child_ids);

-- Function to migrate existing widgets to use local transforms
-- This converts absolute positions to local positions based on parent
CREATE OR REPLACE FUNCTION migrate_widget_to_local_transform(
  p_widget_id UUID
) RETURNS void AS $$
DECLARE
  v_widget RECORD;
  v_parent RECORD;
  v_local_x NUMERIC;
  v_local_y NUMERIC;
BEGIN
  -- Get the widget
  SELECT * INTO v_widget
  FROM widget_instances
  WHERE id = p_widget_id;

  IF v_widget IS NULL THEN
    RETURN;
  END IF;

  -- If no parent, local = absolute
  IF v_widget.parent_id IS NULL THEN
    UPDATE widget_instances
    SET
      local_position = jsonb_build_object('x', position_x, 'y', position_y),
      local_rotation = rotation,
      local_scale = COALESCE(local_scale, '{"x": 1, "y": 1}'::jsonb),
      transform_mode = 'local'
    WHERE id = p_widget_id;
    RETURN;
  END IF;

  -- Get parent widget
  SELECT * INTO v_parent
  FROM widget_instances
  WHERE id::text = v_widget.parent_id;

  IF v_parent IS NULL THEN
    -- Parent doesn't exist, treat as root
    UPDATE widget_instances
    SET
      local_position = jsonb_build_object('x', position_x, 'y', position_y),
      local_rotation = rotation,
      local_scale = COALESCE(local_scale, '{"x": 1, "y": 1}'::jsonb),
      transform_mode = 'local'
    WHERE id = p_widget_id;
    RETURN;
  END IF;

  -- Compute local position (simple subtraction, ignoring rotation for migration)
  -- Full rotation-aware conversion should be done in application code
  v_local_x := v_widget.position_x - v_parent.position_x;
  v_local_y := v_widget.position_y - v_parent.position_y;

  UPDATE widget_instances
  SET
    local_position = jsonb_build_object('x', v_local_x, 'y', v_local_y),
    local_rotation = v_widget.rotation - v_parent.rotation,
    local_scale = COALESCE(local_scale, '{"x": 1, "y": 1}'::jsonb),
    transform_mode = 'local'
  WHERE id = p_widget_id;
END;
$$ LANGUAGE plpgsql;

-- Function to get world position for a widget (for queries)
-- Note: This is a simplified version - full transform math should be done in app
CREATE OR REPLACE FUNCTION get_widget_world_position(
  p_widget_id UUID
) RETURNS TABLE(x NUMERIC, y NUMERIC) AS $$
DECLARE
  v_widget RECORD;
  v_parent_pos RECORD;
  v_local_x NUMERIC;
  v_local_y NUMERIC;
BEGIN
  SELECT * INTO v_widget
  FROM widget_instances
  WHERE id = p_widget_id;

  IF v_widget IS NULL THEN
    RETURN;
  END IF;

  -- If absolute mode or no parent, return absolute position
  IF v_widget.transform_mode = 'absolute' OR v_widget.parent_id IS NULL THEN
    x := v_widget.position_x;
    y := v_widget.position_y;
    RETURN NEXT;
    RETURN;
  END IF;

  -- Get local position
  v_local_x := (v_widget.local_position->>'x')::NUMERIC;
  v_local_y := (v_widget.local_position->>'y')::NUMERIC;

  -- Recursively get parent world position
  SELECT gwp.x, gwp.y INTO v_parent_pos
  FROM get_widget_world_position(v_widget.parent_id::UUID) gwp;

  IF v_parent_pos IS NULL THEN
    x := v_local_x;
    y := v_local_y;
  ELSE
    x := v_parent_pos.x + v_local_x;
    y := v_parent_pos.y + v_local_y;
  END IF;

  RETURN NEXT;
END;
$$ LANGUAGE plpgsql;

-- Add comments for documentation
COMMENT ON COLUMN widget_instances.local_position IS
  'Position relative to parent widget. JSON format: {"x": number, "y": number} for 2D, {"x": number, "y": number, "z": number} for 3D';

COMMENT ON COLUMN widget_instances.local_rotation IS
  'Rotation relative to parent widget in degrees (2D). For absolute rotation, use the rotation column.';

COMMENT ON COLUMN widget_instances.local_rotation_3d IS
  '3D rotation relative to parent as Euler angles in degrees. JSON format: {"x": number, "y": number, "z": number}';

COMMENT ON COLUMN widget_instances.local_scale IS
  'Scale relative to parent widget. JSON format: {"x": number, "y": number} for 2D, {"x": number, "y": number, "z": number} for 3D';

COMMENT ON COLUMN widget_instances.transform_mode IS
  'Transform mode: "absolute" uses position_x/position_y/rotation columns, "local" uses local_position/local_rotation/local_scale';

COMMENT ON FUNCTION migrate_widget_to_local_transform IS
  'Migrates a widget from absolute positioning to local transform mode based on its parent';

COMMENT ON FUNCTION get_widget_world_position IS
  'Recursively computes world position for a widget by traversing the parent hierarchy';
