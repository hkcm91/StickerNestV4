# Architecture Decisions

Record of key architectural decisions for StickerNest v4.

**Document Date:** January 29, 2026
**Version:** 1.0
**Branch:** claude/spatial-systems-grid-tilemap

---

## Overview

This document captures critical architectural decisions made during StickerNest v4 development. Each decision includes the chosen approach, rationale, and implementation notes to guide future development and maintain consistency.

---

## 1. Physics: Opt-in Per Scene

**Decision:** Physics simulation is opt-in per scene and disabled by default.

**Auto-enable:** When a widget with `capabilities.physics: true` is added to a scene, physics automatically enables.

**Implementation Details:**
- Scene stores physics enabled state in metadata
- Check widget capabilities on instantiation
- Auto-enable on first physics-capable widget
- User can manually disable in scene settings if needed

**Rationale:**
Wiki and productivity-focused canvases incur unnecessary overhead with physics simulation enabled. Opt-in approach keeps performance minimal for non-physics scenarios while supporting physics-heavy experiences transparently.

---

## 2. Prefabs and Slot Connections

**Decision:** Prefabs store internal connections and expose external slots for composition.

**Internal Connections:** Preserved and auto-wired on prefab instantiation.

**External Slots:** Appear on the prefab instance node, allowing external connections from outside the prefab.

**Slot Categorization:**
- **Internal slots:** Used only within the prefab, hidden from instance
- **External slots:** Exposed on prefab instance for external wiring
- **Manifest declares:** Which slots are internal vs. external

**Implementation Details:**
- Prefab manifest includes internal connection graph
- On instantiation, rebuild all internal connections automatically
- External slots appear as normal slots on the instance node

**Rationale:**
Prefabs should be self-contained (internal connections preserved) but composable (external slots allow integration). This maintains data integrity and enables modular widget composition.

---

## 3. Migration Path for Existing Canvases

**Decision:** Use versioned migrations with legacy renderer fallback for backward compatibility.

**Version Field:** All saved canvas data includes a schema version field.

**Migration Functions:**
- Per version bump (e.g., v3 → v4)
- Executed sequentially during load
- Must be idempotent and reversible where possible

**Legacy Renderer:**
- Kept functional during transition period
- Old canvases render with legacy renderer until migrated
- User can export/re-import to trigger migration

**Implementation Details:**
- Store schema version in canvas metadata
- Registry of migration functions keyed by version
- Load canvas → detect version → apply migrations → render
- Error handling: fallback to legacy renderer on migration failure

**Rationale:**
Cannot break existing user content. Migrations ensure smooth upgrade path while legacy renderer provides safety net. Users maintain control over when to upgrade their canvases.

---

## 4. Multiplayer / Collaboration

**Decision:** CRDT-based scene graph with operation transforms for conflict resolution.

**Operations:**
- Each mutation is an operation with timestamp, user ID, and operation ID
- Operations store in immutable log
- Scene applies operations in causal order

**Conflict Resolution:**
- Use CRDTs for node tree structure (position in tree is stable)
- Last-writer-wins for connection properties
- Conflict UI shows when multiple versions of same property exist
- User can review and choose winning version

**Implementation Details:**
- Operation log persisted locally and synced
- Timestamps use server time for consistency
- Tombstones for deleted nodes (not removed, just marked)
- Presence layer tracks active users + cursors

**Rationale:**
Multiple users editing scenes require conflict resolution. CRDTs provide eventual consistency. Last-writer-wins is simple and transparent. Conflict UI ensures users understand resolution strategy.

---

## 5. Widgets Creating Other Widgets

**Decision:** Yes, but only through command API with permission declarations.

**Command API:**
- `node:spawn` command with parameters:
  - `template`: Widget manifest or ID
  - `position`: { x, y } in scene
  - `parent`: Optional parent node ID
  - `config`: Initial widget config

**Permissions:**
- Manifest declares `canSpawn: ['enemy', 'projectile']`
- Permission check on spawn command execution
- Audit log records who spawned what

**Implementation Details:**
- Command routed through same system as user actions
- Spawned nodes appear in undo/redo history
- Parent-child relationships tracked properly
- Connections initialized per child manifest

**Rationale:**
Direct internal creation would bypass validation and undo/redo. Command API ensures all mutations go through same channel, maintaining consistency and auditability.

---

## 6. Widget Slot Versioning

**Decision:** Use semantic versioning for manifests with per-version migration rules.

**Breaking Changes** (MAJOR version):
- Slot removal
- Slot type change
- Slot direction change (input → output)

**Non-Breaking Changes** (MINOR version):
- Add optional slot
- Rename slot (with alias)
- Add new capability

**Stable Slot IDs:**
- Slots have stable UUID ID
- Display name can change (e.g., via localization or rename)
- Old connections still work if mapping provided

**Migration Metadata:**
- Manifest includes `migrations` object
- Maps old slot ID/name to new slot ID/name
- Executed when loading widget with newer manifest

**Implementation Details:**
- Store slot ID (stable) + name (display) separately
- Connections reference slot ID, not name
- Migration function transforms connection data
- Validation warns on unmapped connections

**Rationale:**
Widgets evolve. Stable IDs decouple identity from display, allowing renames. Semver provides clear contract about breaking vs. non-breaking changes. Per-version migrations handle evolution gracefully.

---

## 7. Delete Cascade Behavior

**Decision:** Cascade disconnect all connections with full undo support.

**On Delete:**
1. Find all connections touching the node
2. Disconnect connections (fire disconnect events)
3. Remove node from scene graph
4. Record operation in undo history

**Undo Behavior:**
- Undo restores node to exact previous state
- All connections automatically restored
- If connected nodes were deleted, connections remain pending until nodes restored

**Redo Behavior:**
- Redo re-deletes node and re-disconnects

**Implementation Details:**
- Store "connection removal" as side-effect in delete operation
- Undo operation includes full node + connection state
- Connections stored as references (not embedded)
- Garbage collection safe because operations preserve data

**Rationale:**
Clean state without orphaned connections. Full undo support (including connections) provides recovery path for accidental deletes. Users can safely experiment knowing they can undo.

---

## Summary Table

| Decision | Approach | Tradeoff |
|----------|----------|----------|
| Physics | Opt-in per scene | Slightly more config, but no perf overhead for non-physics |
| Prefabs | Internal + External slots | Requires explicit slot marking, but ensures composability |
| Migration | Versioned with legacy fallback | Extra code, but zero breaking changes |
| Multiplayer | CRDT + Last-writer-wins | More complex state management, but handles offline edits |
| Widget Creation | Command API with permissions | Indirection, but ensures validation + audit |
| Slot Versioning | Semver + stable IDs | More metadata, but smooth evolution |
| Deletion | Cascade + full undo | Requires connection tracking, but safe + recoverable |

---

## Related Documentation

- `src/types/manifest.ts` - Widget manifest schema
- `src/types/hierarchy.ts` - Scene graph structure
- `src/services/SceneGraphService.ts` - Scene graph implementation
- `Docs/HIERARCHY-ARCHITECTURE.md` - Hierarchy system design
- `Docs/WIDGET-PROTOCOL.md` - Widget communication protocol

---

*This document will be updated as new architectural decisions are made. Please reference specific decisions when making changes that impact these areas.*
