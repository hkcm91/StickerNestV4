# Migration 030 Test Plan: Canvas Collaborator RLS

## Overview
This test plan validates that the corrected migration 030 properly restores canvas collaborator access that was removed in migration 029.

## Test Scenarios

### Setup Test Data
```sql
-- Create test users (assume these exist from auth.users)
-- user_alice: canvas owner
-- user_bob: editor collaborator
-- user_charlie: viewer collaborator
-- user_dave: not a collaborator

-- Create test canvas
INSERT INTO canvases (id, user_id, title, visibility)
VALUES
  ('canvas-private', 'user_alice', 'Private Canvas', 'private'),
  ('canvas-public', 'user_alice', 'Public Canvas', 'public'),
  ('canvas-unlisted', 'user_alice', 'Unlisted Canvas', 'unlisted');

-- Add collaborators to private canvas
INSERT INTO canvas_collaborators (canvas_id, user_id, role)
VALUES
  ('canvas-private', 'user_bob', 'editor'),
  ('canvas-private', 'user_charlie', 'viewer');
```

### Test Case 1: SELECT Policy - Canvas Owner Access
**Expected**: Owner can view their own canvases regardless of visibility

```sql
-- As user_alice (owner)
SET LOCAL "request.jwt.claims" = '{"sub": "user_alice"}';
SELECT id FROM canvases WHERE user_id = 'user_alice';
```

**Expected Result**: All 3 canvases (private, public, unlisted)

### Test Case 2: SELECT Policy - Editor Collaborator Access
**Expected**: Editor can view canvases they're invited to

```sql
-- As user_bob (editor collaborator on private canvas)
SET LOCAL "request.jwt.claims" = '{"sub": "user_bob"}';
SELECT id FROM canvases WHERE id = 'canvas-private';
```

**Expected Result**: Can see canvas-private

### Test Case 3: SELECT Policy - Viewer Collaborator Access
**Expected**: Viewer can view canvases they're invited to

```sql
-- As user_charlie (viewer collaborator on private canvas)
SET LOCAL "request.jwt.claims" = '{"sub": "user_charlie"}';
SELECT id FROM canvases WHERE id = 'canvas-private';
```

**Expected Result**: Can see canvas-private

### Test Case 4: SELECT Policy - Non-Collaborator Access to Private Canvas
**Expected**: Non-collaborator cannot view private canvases

```sql
-- As user_dave (not a collaborator)
SET LOCAL "request.jwt.claims" = '{"sub": "user_dave"}';
SELECT id FROM canvases WHERE id = 'canvas-private';
```

**Expected Result**: Empty result (no access)

### Test Case 5: SELECT Policy - Public Canvas Access
**Expected**: Anyone can view public canvases

```sql
-- As user_dave (not a collaborator)
SET LOCAL "request.jwt.claims" = '{"sub": "user_dave"}';
SELECT id FROM canvases WHERE id = 'canvas-public';
```

**Expected Result**: Can see canvas-public

### Test Case 6: SELECT Policy - Unlisted Canvas Access
**Expected**: Anyone can view unlisted canvases

```sql
-- As user_dave (not a collaborator)
SET LOCAL "request.jwt.claims" = '{"sub": "user_dave"}';
SELECT id FROM canvases WHERE id = 'canvas-unlisted';
```

**Expected Result**: Can see canvas-unlisted

### Test Case 7: UPDATE Policy - Owner Can Update
**Expected**: Owner can update their own canvases

```sql
-- As user_alice (owner)
SET LOCAL "request.jwt.claims" = '{"sub": "user_alice"}';
UPDATE canvases SET title = 'Updated Private Canvas' WHERE id = 'canvas-private';
```

**Expected Result**: Update succeeds

### Test Case 8: UPDATE Policy - Editor Can Update
**Expected**: Editor collaborator can update canvases

```sql
-- As user_bob (editor collaborator)
SET LOCAL "request.jwt.claims" = '{"sub": "user_bob"}';
UPDATE canvases SET title = 'Updated by Editor' WHERE id = 'canvas-private';
```

**Expected Result**: Update succeeds

### Test Case 9: UPDATE Policy - Viewer Cannot Update
**Expected**: Viewer collaborator cannot update canvases

```sql
-- As user_charlie (viewer collaborator)
SET LOCAL "request.jwt.claims" = '{"sub": "user_charlie"}';
UPDATE canvases SET title = 'Attempted by Viewer' WHERE id = 'canvas-private';
```

**Expected Result**: Update fails (RLS policy violation)

### Test Case 10: UPDATE Policy - Non-Collaborator Cannot Update
**Expected**: Non-collaborator cannot update canvases

```sql
-- As user_dave (not a collaborator)
SET LOCAL "request.jwt.claims" = '{"sub": "user_dave"}';
UPDATE canvases SET title = 'Attempted by Non-Collaborator' WHERE id = 'canvas-private';
```

**Expected Result**: Update fails (RLS policy violation)

## Widget Access Tests

### Test Case 11: Widget Management - Editor Can Manage Widgets
**Expected**: Editor collaborators can manage widgets on canvases they have editor access to

```sql
-- Create a widget on the private canvas
INSERT INTO widget_instances (id, canvas_id, widget_type)
VALUES ('widget-1', 'canvas-private', 'notion-tasks');

-- As user_bob (editor collaborator)
SET LOCAL "request.jwt.claims" = '{"sub": "user_bob"}';
UPDATE widget_instances SET position_x = 100 WHERE id = 'widget-1';
```

**Expected Result**: Update succeeds

### Test Case 12: Widget Management - Viewer Cannot Manage Widgets
**Expected**: Viewer collaborators cannot manage widgets

```sql
-- As user_charlie (viewer collaborator)
SET LOCAL "request.jwt.claims" = '{"sub": "user_charlie"}';
UPDATE widget_instances SET position_x = 200 WHERE id = 'widget-1';
```

**Expected Result**: Update fails (RLS policy violation)

## Validation Checklist

- [ ] Owner can view all their canvases
- [ ] Editor collaborators can view canvases they're invited to
- [ ] Viewer collaborators can view canvases they're invited to
- [ ] Non-collaborators cannot view private canvases
- [ ] Everyone can view public/unlisted canvases
- [ ] Owner can update their canvases
- [ ] Editor collaborators can update canvases they're invited to
- [ ] Viewer collaborators cannot update canvases
- [ ] Non-collaborators cannot update canvases
- [ ] Widget policies respect collaborator roles
- [ ] Migration is idempotent (can be run multiple times safely)
- [ ] Rollback works correctly

## Performance Considerations

The policies use `EXISTS` subqueries which should be efficient with the indexes created in migration 006:
- `idx_canvas_collaborators_canvas_id`
- `idx_canvas_collaborators_user_id`
- `idx_canvas_collaborators_canvas_user`

## Expected Performance
- SELECT with collaborator check: Should use index on (canvas_id, user_id)
- No full table scans expected for typical queries

## Notes

1. **auth.uid() type casting**: We cast to `::text` to match the `user_id` column type in canvases table
2. **Role hierarchy**: The `collab_role` enum has values: viewer, editor, owner (defined in earlier migration)
3. **Widget policies**: Migration 006's "Owners and editors can manage widgets" policy was not affected by migration 029, so widgets should still work correctly
4. **Idempotency**: The migration uses `DROP POLICY IF EXISTS` to ensure it can be re-run safely

## Migration History Context

- **Migration 006**: Created canvas_collaborators table and set up collaborator-aware RLS
- **Migration 029**: Simplified canvas policies, inadvertently removing collaborator logic
- **Migration 030 (this fix)**: Restores the collaborator-aware policies from migration 006
