# Migration 030 Fix Analysis

## Problem Statement

Migration 030 was incomplete and didn't actually implement canvas collaborator RLS logic. The migration only patched the profiles table policy but skipped the canvas_collaborators implementation with a comment claiming the table "may not exist."

## Root Cause

1. **Migration 006** (completed) created:
   - `canvas_collaborators` table with proper structure
   - RLS policy: "Canvases viewable by owner, collaborators, or if public/unlisted"
   - RLS policy: "Owners and editors can update canvases"

2. **Migration 029** (inadvertent regression):
   - Dropped the collaborator-aware policies
   - Replaced with simpler owner-only policies:
     - "Canvases viewable by owner or if public/unlisted"
     - "Users can update own canvases"
   - This broke canvas collaboration features

3. **Migration 030** (incomplete):
   - Was meant to fix the regression from migration 029
   - But was written with assumption that canvas_collaborators might not exist
   - Only fixed the profiles policy instead

## Solution

The corrected migration 030 now:

1. **Restores SELECT policy** with collaborator support:
   - Public/unlisted canvases: viewable by everyone
   - Private canvases: viewable by owner + collaborators
   
2. **Restores UPDATE policy** with editor support:
   - Owners can always update
   - Editor collaborators can update
   - Viewer collaborators cannot update

3. **Preserves widget policies**:
   - No changes needed (they were not affected by migration 029)

## Policy Logic Comparison

### Before Migration 029 (from Migration 006)
```sql
CREATE POLICY "Canvases viewable by owner, collaborators, or if public/unlisted"
USING (
    visibility = 'public'
    OR visibility = 'unlisted'
    OR auth.uid() = user_id
    OR EXISTS (
        SELECT 1 FROM canvas_collaborators
        WHERE canvas_collaborators.canvas_id = canvases.id
        AND canvas_collaborators.user_id = auth.uid()
    )
);
```

### After Migration 029 (broken)
```sql
CREATE POLICY "Canvases viewable by owner or if public/unlisted"
USING (
    visibility IN ('public', 'unlisted')
    OR user_id = auth.uid()::text
);
```

### After Corrected Migration 030 (fixed)
```sql
CREATE POLICY "Canvases viewable by owner, collaborators, or if public/unlisted"
USING (
    visibility IN ('public', 'unlisted')
    OR user_id = auth.uid()::text
    OR EXISTS (
        SELECT 1 FROM canvas_collaborators
        WHERE canvas_collaborators.canvas_id = canvases.id
        AND canvas_collaborators.user_id = auth.uid()
    )
);
```

## Key Differences

1. **Type casting**: Added `::text` to auth.uid() for consistency
2. **IN operator**: Changed `visibility = 'public' OR visibility = 'unlisted'` to `visibility IN ('public', 'unlisted')` for cleaner syntax
3. **Complete restoration**: Both SELECT and UPDATE policies now include collaborator logic

## Database Schema Dependencies

The migration relies on:

- **Table**: `canvases` (created in migration 001)
  - Columns: `id`, `user_id`, `visibility`
  
- **Table**: `canvas_collaborators` (created in migration 006)
  - Columns: `canvas_id`, `user_id`, `role`
  - Indexes: `idx_canvas_collaborators_canvas_user`

- **Enum**: `collab_role` (created in migration 001)
  - Values: 'viewer', 'editor', 'owner'

- **Enum**: `canvas_visibility` (created in migration 001)
  - Values: 'public', 'private', 'unlisted'

## Testing Verification

See `030_fix_canvas_collaborator_rls_TEST_PLAN.md` for comprehensive test cases.

Key scenarios to verify:
- ✅ Canvas owners can view/edit their canvases
- ✅ Editor collaborators can view/edit shared canvases
- ✅ Viewer collaborators can view but not edit shared canvases
- ✅ Non-collaborators cannot access private canvases
- ✅ Everyone can view public/unlisted canvases
- ✅ Widget policies respect collaborator permissions

## Impact Assessment

### Before Fix (Broken State)
- ❌ Collaborators cannot view private canvases shared with them
- ❌ Editor collaborators cannot edit canvases even if granted permission
- ❌ Canvas invitation feature is effectively broken
- ✅ Owner access works
- ✅ Public/unlisted canvas access works

### After Fix (Working State)
- ✅ All collaboration features work as designed
- ✅ Invitation system is functional
- ✅ Role-based access control works (owner > editor > viewer)
- ✅ Backward compatible with migration 006's original design

## Rollback Plan

The migration includes a rollback section that reverts to migration 029's state if needed:

```sql
/*
BEGIN;

DROP POLICY IF EXISTS "Canvases viewable by owner, collaborators, or if public/unlisted" ON public.canvases;

CREATE POLICY "Canvases viewable by owner or if public/unlisted"
ON public.canvases FOR SELECT
TO anon, authenticated
USING (
    visibility IN ('public', 'unlisted')
    OR user_id = auth.uid()::text
);

-- ... (rest of rollback)

COMMIT;
*/
```

## Migration Safety

- ✅ Uses `DROP POLICY IF EXISTS` for idempotency
- ✅ Wrapped in BEGIN/COMMIT transaction
- ✅ Can be re-run safely if needed
- ✅ Includes documented rollback procedure
- ✅ No data modifications (only policy changes)

## Performance Considerations

The collaborator check uses an EXISTS subquery which is optimized by PostgreSQL and benefits from indexes:

```sql
EXISTS (
    SELECT 1 FROM canvas_collaborators
    WHERE canvas_collaborators.canvas_id = canvases.id
    AND canvas_collaborators.user_id = auth.uid()
)
```

This query will use the `idx_canvas_collaborators_canvas_user` index created in migration 006, ensuring fast lookups.

## Conclusion

The corrected migration 030 successfully restores the canvas collaboration functionality that was inadvertently broken in migration 029. The fix:

1. Properly identifies the root cause
2. Restores the original collaborator-aware policies
3. Maintains backward compatibility
4. Includes comprehensive testing guidance
5. Provides safe rollback procedures
