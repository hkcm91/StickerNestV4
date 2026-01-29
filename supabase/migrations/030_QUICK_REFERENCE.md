# Migration 030 Quick Reference

## What This Migration Does

Fixes canvas collaboration by restoring RLS policies that allow:
- ✅ Invited collaborators to view canvases
- ✅ Editor collaborators to edit canvases  
- ✅ Proper role-based access control

## Before & After

### BEFORE (Broken)
```
User invited as editor → Cannot see canvas ❌
User invited as viewer → Cannot see canvas ❌
Canvas owner → Can see/edit ✅
```

### AFTER (Fixed)
```
User invited as editor → Can see/edit ✅
User invited as viewer → Can see only ✅
Canvas owner → Can see/edit ✅
```

## Key Changes

1. **SELECT Policy** - Added collaborator check
2. **UPDATE Policy** - Added editor collaborator check

## How Collaboration Works

```sql
-- User gets invited
INSERT INTO canvas_invitations (canvas_id, target_user_id, role) 
VALUES (...);

-- User accepts invitation
SELECT accept_canvas_invitation(token, user_id);

-- Record created in canvas_collaborators
INSERT INTO canvas_collaborators (canvas_id, user_id, role)
VALUES (...);

-- RLS now grants access via EXISTS check ✅
```

## Role Hierarchy

- **Owner**: Full control (via ownership)
- **Editor**: Can view + edit (via collaborators table)
- **Viewer**: Can view only (via collaborators table)

## Testing Commands

```sql
-- Check if user has access
SELECT user_has_canvas_access(
  'user-uuid'::uuid, 
  'canvas-uuid'::uuid, 
  'viewer'::collab_role
);

-- Get user's role on canvas
SELECT get_user_canvas_role(
  'user-uuid'::uuid, 
  'canvas-uuid'::uuid
);

-- List all collaborators
SELECT * FROM get_canvas_collaborators('canvas-uuid'::uuid);
```

## Troubleshooting

**Problem**: User accepted invitation but can't see canvas  
**Solution**: Check if this migration has been applied

**Problem**: Editor can't edit canvas  
**Solution**: Verify role is 'editor' or 'owner' in canvas_collaborators

**Problem**: Public canvas not visible  
**Solution**: Check visibility column is 'public' or 'unlisted'

## Related Tables

- `canvases` - Main canvas table
- `canvas_collaborators` - Who has access
- `canvas_invitations` - Pending invites
- `canvas_permission_log` - Audit trail

## Migration Safety

- ✅ Idempotent (safe to re-run)
- ✅ Transactional (rolls back on error)
- ✅ No data changes
- ✅ Rollback included

## Performance

Collaborator checks use indexes:
- `idx_canvas_collaborators_canvas_user` (primary lookup)
- Query plan: Index Scan → Fast ⚡

## When to Apply

Apply this migration if:
- Canvas invitations don't grant access
- Collaborators can't see shared canvases
- Editors can't edit canvases they're invited to

## Files

- **030_fix_canvas_collaborator_rls.sql** - The migration
- **030_fix_canvas_collaborator_rls_TEST_PLAN.md** - Test scenarios
- **030_MIGRATION_ANALYSIS.md** - Detailed analysis
- **MIGRATION_030_FIX_SUMMARY.md** - Executive summary

