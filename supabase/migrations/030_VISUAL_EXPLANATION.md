# Migration 030 Visual Explanation

## The Problem

```
Migration 006 (Working)           Migration 029 (Broke It)         Migration 030 (Fixed)
      ✓                                  ✗                              ✓

┌─────────────────┐              ┌─────────────────┐              ┌─────────────────┐
│ Canvas (Private)│              │ Canvas (Private)│              │ Canvas (Private)│
├─────────────────┤              ├─────────────────┤              ├─────────────────┤
│ Owner: Alice    │              │ Owner: Alice    │              │ Owner: Alice    │
│ Visibility:     │              │ Visibility:     │              │ Visibility:     │
│   private       │              │   private       │              │   private       │
└─────────────────┘              └─────────────────┘              └─────────────────┘
        ↓                                ↓                                ↓
   RLS Check:                       RLS Check:                       RLS Check:
   ✓ Owner                          ✓ Owner                          ✓ Owner
   ✓ Collaborator                   ✗ No collaborator                ✓ Collaborator
                                        check!

   Alice: ✓ View/Edit              Alice: ✓ View/Edit              Alice: ✓ View/Edit
   Bob (editor): ✓ View/Edit       Bob (editor): ✗ Denied          Bob (editor): ✓ View/Edit
   Charlie (viewer): ✓ View        Charlie (viewer): ✗ Denied      Charlie (viewer): ✓ View
```

## The Flow

### Working Collaboration Flow (After Fix)

```
1. Alice creates private canvas
   ┌─────────────────────────────┐
   │ canvases                    │
   │ id: canvas-123              │
   │ user_id: alice-uuid         │
   │ visibility: private         │
   └─────────────────────────────┘

2. Alice invites Bob as editor
   ┌─────────────────────────────┐
   │ canvas_invitations          │
   │ canvas_id: canvas-123       │
   │ target_user_id: bob-uuid    │
   │ role: editor                │
   │ token: xyz...               │
   └─────────────────────────────┘

3. Bob accepts invitation
   ┌─────────────────────────────┐
   │ canvas_collaborators        │
   │ canvas_id: canvas-123       │
   │ user_id: bob-uuid           │
   │ role: editor                │
   └─────────────────────────────┘

4. Bob tries to view canvas
   ┌─────────────────────────────────────────┐
   │ RLS Policy Check                        │
   │                                         │
   │ visibility = 'public'? → NO            │
   │ user_id = bob-uuid? → NO               │
   │ EXISTS in collaborators? → YES ✓       │
   │                                         │
   │ Result: ALLOW ACCESS                    │
   └─────────────────────────────────────────┘

5. Bob tries to edit canvas
   ┌─────────────────────────────────────────┐
   │ RLS Policy Check                        │
   │                                         │
   │ user_id = bob-uuid? → NO               │
   │ collaborator with editor role? → YES ✓ │
   │                                         │
   │ Result: ALLOW UPDATE                    │
   └─────────────────────────────────────────┘
```

## Policy Comparison

### Migration 029 (Broken)
```sql
USING (
    visibility IN ('public', 'unlisted')
    OR user_id = auth.uid()::text
)
```
**Missing**: No collaborator check!

### Migration 030 (Fixed)
```sql
USING (
    visibility IN ('public', 'unlisted')
    OR user_id = auth.uid()::text
    OR EXISTS (
        SELECT 1 FROM canvas_collaborators
        WHERE canvas_collaborators.canvas_id = canvases.id
        AND canvas_collaborators.user_id = auth.uid()
    )
)
```
**Added**: Collaborator check restored!

## Access Matrix

| User Type           | Public Canvas | Unlisted Canvas | Private Canvas (Not Invited) | Private Canvas (Invited) |
|---------------------|---------------|-----------------|------------------------------|--------------------------|
| Anonymous           | ✓ View        | ✓ View          | ✗ Denied                     | ✗ Denied                 |
| Authenticated       | ✓ View        | ✓ View          | ✗ Denied                     | ✗ Denied                 |
| Owner               | ✓ View/Edit   | ✓ View/Edit     | ✓ View/Edit                  | ✓ View/Edit              |
| Editor Collaborator | ✓ View        | ✓ View          | ✗ Denied                     | ✓ View/Edit              |
| Viewer Collaborator | ✓ View        | ✓ View          | ✗ Denied                     | ✓ View (no edit)         |

## Database Diagram

```
┌──────────────────┐
│ canvases         │
│ ───────────────  │
│ id (PK)          │──┐
│ user_id (FK)     │  │
│ visibility       │  │
│ ...              │  │
└──────────────────┘  │
                      │
                      │ Many-to-Many
                      │ via collaborators
                      │
┌──────────────────┐  │
│ canvas_          │  │
│ collaborators    │  │
│ ───────────────  │  │
│ id (PK)          │  │
│ canvas_id (FK)   │──┘
│ user_id (FK)     │──────→ auth.users
│ role             │         (viewer/editor/owner)
│ can_invite       │
│ can_manage       │
│ ...              │
└──────────────────┘
       ↑
       │ Created by
       │
┌──────────────────┐
│ canvas_          │
│ invitations      │
│ ───────────────  │
│ id (PK)          │
│ canvas_id (FK)   │
│ target_user_id   │
│ role             │
│ token            │
│ status           │
│ ...              │
└──────────────────┘
```

## Performance Path

```
Query: SELECT * FROM canvases WHERE id = 'canvas-123'

Step 1: Apply RLS Policy
   ↓
Step 2: Check visibility = 'public'/'unlisted' (Fast - column lookup)
   ↓ NO
Step 3: Check user_id = auth.uid() (Fast - column lookup)
   ↓ NO
Step 4: Check EXISTS in canvas_collaborators
   ↓
   Uses index: idx_canvas_collaborators_canvas_user
   ↓
   Index Scan: O(log n) - Very Fast! ⚡
   ↓
Step 5: Found match → ALLOW
   ↓
Return canvas data
```

## Error Scenarios

### Before Fix
```
User Bob (editor) tries: SELECT * FROM canvases WHERE id = 'canvas-123'
                         ↓
                    RLS Check Failed ✗
                         ↓
                    Returns: [] (empty)
                         ↓
                    UI shows: "Canvas not found" or "Access Denied"
```

### After Fix
```
User Bob (editor) tries: SELECT * FROM canvases WHERE id = 'canvas-123'
                         ↓
                    RLS Check Passed ✓
                         ↓
                    Returns: { id: 'canvas-123', name: '...', ... }
                         ↓
                    UI shows: Canvas content with edit capabilities
```

## Migration Timeline

```
Time ──────────────────────────────────────────────────────────►

Migration 006          Migration 029          Migration 030
(Created table         (Broke policies        (Fixed policies
& policies) ✓          accidentally) ✗        completely) ✓
    │                       │                       │
    │                       │                       │
    ▼                       ▼                       ▼
Collaboration         Collaboration          Collaboration
works perfectly       broken!                works again!
    │                       │                       │
    ├─ Users can            ├─ Invites sent         ├─ All features
    │  be invited           │  but no access         │  restored
    ├─ Editors can          ├─ Editors              ├─ Proper role
    │  edit                 │  can't edit            │  enforcement
    └─ Viewers can          └─ Viewers              └─ Access control
       view                    can't view              working
```

