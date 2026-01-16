# SPEC: Transform System

## Overview
A hierarchical transform system that enables parent-child relationships between widgets with proper position, rotation, and scale inheritance. Essential for scene graph architecture, VR environments, and complex widget compositions.

## Requirements Summary
- **Transform Inheritance**: Full (position, rotation, scale)
- **Coordinate Spaces**: Local and world coordinates
- **2D and 3D Support**: Works in both canvas modes

---

## Transform Model

```typescript
// src/types/transform.ts

export interface Transform2D {
  position: { x: number; y: number };
  rotation: number;                    // Degrees
  scale: { x: number; y: number };
}

export interface Transform3D {
  position: { x: number; y: number; z: number };
  rotation: { x: number; y: number; z: number };  // Euler angles in degrees
  scale: { x: number; y: number; z: number };
}

export type Transform = Transform2D | Transform3D;

export interface TransformNode {
  id: string;
  localTransform: Transform;
  worldTransform: Transform;          // Computed from hierarchy
  parentId: string | null;
  childIds: string[];
  dirty: boolean;                     // Needs world transform recalculation
}
```

---

## Scene Graph Structure

```
┌─────────────────────────────────────────────────────────────┐
│                      SCENE GRAPH                             │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  Canvas (root)                                               │
│  └── Room Widget (local: 100,100)                           │
│      ├── Table Widget (local: 50,50)                        │
│      │   ├── Lamp Widget (local: 10,-20)                    │
│      │   └── Book Widget (local: 30,0)                      │
│      └── Chair Widget (local: 100,50)                       │
│                                                              │
│  World positions computed:                                   │
│  - Room:  (100, 100)                                        │
│  - Table: (150, 150)  ← Room + Table local                  │
│  - Lamp:  (160, 130)  ← Room + Table + Lamp local           │
│  - Book:  (180, 150)  ← Room + Table + Book local           │
│  - Chair: (200, 150)  ← Room + Chair local                  │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

---

## Transform Service

```typescript
// src/services/TransformService.ts

export class TransformService {
  private nodes = new Map<string, TransformNode>();
  private roots: string[] = [];

  // === HIERARCHY MANAGEMENT ===

  /**
   * Register a widget in the transform hierarchy
   */
  register(id: string, parentId: string | null, localTransform: Transform): void {
    const node: TransformNode = {
      id,
      localTransform,
      worldTransform: { ...localTransform },
      parentId,
      childIds: [],
      dirty: true,
    };

    this.nodes.set(id, node);

    if (parentId) {
      const parent = this.nodes.get(parentId);
      if (parent) {
        parent.childIds.push(id);
      }
    } else {
      this.roots.push(id);
    }

    this.markDirty(id);
  }

  /**
   * Unregister a widget (and optionally its children)
   */
  unregister(id: string, cascade: boolean = true): void {
    const node = this.nodes.get(id);
    if (!node) return;

    if (cascade) {
      // Remove all descendants first
      for (const childId of [...node.childIds]) {
        this.unregister(childId, true);
      }
    } else {
      // Reparent children to grandparent
      for (const childId of node.childIds) {
        this.setParent(childId, node.parentId);
      }
    }

    // Remove from parent's children
    if (node.parentId) {
      const parent = this.nodes.get(node.parentId);
      if (parent) {
        parent.childIds = parent.childIds.filter(c => c !== id);
      }
    } else {
      this.roots = this.roots.filter(r => r !== id);
    }

    this.nodes.delete(id);
  }

  /**
   * Change a widget's parent
   */
  setParent(id: string, newParentId: string | null): void {
    const node = this.nodes.get(id);
    if (!node) return;

    // Remove from old parent
    if (node.parentId) {
      const oldParent = this.nodes.get(node.parentId);
      if (oldParent) {
        oldParent.childIds = oldParent.childIds.filter(c => c !== id);
      }
    } else {
      this.roots = this.roots.filter(r => r !== id);
    }

    // Add to new parent
    node.parentId = newParentId;
    if (newParentId) {
      const newParent = this.nodes.get(newParentId);
      if (newParent) {
        newParent.childIds.push(id);
      }
    } else {
      this.roots.push(id);
    }

    this.markDirty(id);
  }

  // === TRANSFORM OPERATIONS ===

  /**
   * Set local transform (relative to parent)
   */
  setLocalTransform(id: string, transform: Partial<Transform>): void {
    const node = this.nodes.get(id);
    if (!node) return;

    node.localTransform = { ...node.localTransform, ...transform };
    this.markDirty(id);
  }

  /**
   * Set world transform (will compute local from parent)
   */
  setWorldTransform(id: string, worldTransform: Transform): void {
    const node = this.nodes.get(id);
    if (!node) return;

    if (node.parentId) {
      const parent = this.nodes.get(node.parentId);
      if (parent) {
        // Compute local from world - parent
        node.localTransform = this.subtractTransforms(worldTransform, parent.worldTransform);
      }
    } else {
      node.localTransform = worldTransform;
    }

    this.markDirty(id);
  }

  /**
   * Get local transform
   */
  getLocalTransform(id: string): Transform | null {
    return this.nodes.get(id)?.localTransform ?? null;
  }

  /**
   * Get world transform (recomputes if dirty)
   */
  getWorldTransform(id: string): Transform | null {
    this.updateIfDirty();
    return this.nodes.get(id)?.worldTransform ?? null;
  }

  // === DIRTY FLAG MANAGEMENT ===

  private markDirty(id: string): void {
    const node = this.nodes.get(id);
    if (!node || node.dirty) return;

    node.dirty = true;

    // Mark all descendants dirty
    for (const childId of node.childIds) {
      this.markDirty(childId);
    }
  }

  private updateIfDirty(): void {
    // Process roots first, then children (BFS)
    const queue = [...this.roots];

    while (queue.length > 0) {
      const id = queue.shift()!;
      const node = this.nodes.get(id);
      if (!node) continue;

      if (node.dirty) {
        this.computeWorldTransform(node);
        node.dirty = false;
      }

      queue.push(...node.childIds);
    }
  }

  private computeWorldTransform(node: TransformNode): void {
    if (node.parentId) {
      const parent = this.nodes.get(node.parentId);
      if (parent) {
        node.worldTransform = this.combineTransforms(
          parent.worldTransform,
          node.localTransform
        );
        return;
      }
    }

    // No parent, world = local
    node.worldTransform = { ...node.localTransform };
  }

  // === TRANSFORM MATH ===

  private combineTransforms(parent: Transform, local: Transform): Transform {
    if (this.is3D(parent) && this.is3D(local)) {
      return this.combineTransforms3D(parent, local);
    }
    return this.combineTransforms2D(parent as Transform2D, local as Transform2D);
  }

  private combineTransforms2D(parent: Transform2D, local: Transform2D): Transform2D {
    // Rotate local position by parent rotation
    const rad = (parent.rotation * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    const rotatedX = local.position.x * cos - local.position.y * sin;
    const rotatedY = local.position.x * sin + local.position.y * cos;

    return {
      position: {
        x: parent.position.x + rotatedX * parent.scale.x,
        y: parent.position.y + rotatedY * parent.scale.y,
      },
      rotation: parent.rotation + local.rotation,
      scale: {
        x: parent.scale.x * local.scale.x,
        y: parent.scale.y * local.scale.y,
      },
    };
  }

  private combineTransforms3D(parent: Transform3D, local: Transform3D): Transform3D {
    // Use quaternion math for proper 3D rotation composition
    // (Simplified here - real implementation would use a math library)
    return {
      position: {
        x: parent.position.x + local.position.x * parent.scale.x,
        y: parent.position.y + local.position.y * parent.scale.y,
        z: parent.position.z + local.position.z * parent.scale.z,
      },
      rotation: {
        x: parent.rotation.x + local.rotation.x,
        y: parent.rotation.y + local.rotation.y,
        z: parent.rotation.z + local.rotation.z,
      },
      scale: {
        x: parent.scale.x * local.scale.x,
        y: parent.scale.y * local.scale.y,
        z: parent.scale.z * local.scale.z,
      },
    };
  }

  private subtractTransforms(world: Transform, parent: Transform): Transform {
    // Inverse of combineTransforms - compute local from world
    // Implementation omitted for brevity
    return world; // Placeholder
  }

  private is3D(t: Transform): t is Transform3D {
    return 'z' in t.position;
  }

  // === QUERIES ===

  getChildren(id: string): string[] {
    return this.nodes.get(id)?.childIds ?? [];
  }

  getParent(id: string): string | null {
    return this.nodes.get(id)?.parentId ?? null;
  }

  getAncestors(id: string): string[] {
    const ancestors: string[] = [];
    let current = this.nodes.get(id);

    while (current?.parentId) {
      ancestors.push(current.parentId);
      current = this.nodes.get(current.parentId);
    }

    return ancestors;
  }

  getDescendants(id: string): string[] {
    const descendants: string[] = [];
    const queue = [...(this.nodes.get(id)?.childIds ?? [])];

    while (queue.length > 0) {
      const childId = queue.shift()!;
      descendants.push(childId);
      const child = this.nodes.get(childId);
      if (child) {
        queue.push(...child.childIds);
      }
    }

    return descendants;
  }
}
```

---

## Integration with Canvas Store

```typescript
// Updates to src/stores/useCanvasStore.ts

interface CanvasState {
  // ... existing state ...

  // Transform service instance
  transforms: TransformService;

  // Actions
  setWidgetParent: (widgetId: string, parentId: string | null) => void;
  moveWidget: (widgetId: string, position: Position, inWorldSpace?: boolean) => void;
  rotateWidget: (widgetId: string, rotation: number) => void;
  scaleWidget: (widgetId: string, scale: Scale) => void;
}

// When moving a widget
moveWidget: (widgetId, position, inWorldSpace = false) => {
  if (inWorldSpace) {
    transforms.setWorldTransform(widgetId, { position, ... });
  } else {
    transforms.setLocalTransform(widgetId, { position });
  }

  // Children automatically update via dirty flag system
}
```

---

## Database Schema Update

```sql
-- Add to widget_instances table or create separate table

ALTER TABLE widget_instances
  ADD COLUMN local_position JSONB DEFAULT '{"x": 0, "y": 0}',
  ADD COLUMN local_rotation REAL DEFAULT 0,
  ADD COLUMN local_scale JSONB DEFAULT '{"x": 1, "y": 1}';

-- Note: parent_id and child_ids already exist in schema
```

---

## Event Bus Integration

```typescript
// Emit events when transforms change

transforms.on('transform:changed', (id: string, worldTransform: Transform) => {
  eventBus.emit(`widget:${id}:transform`, { worldTransform });
});

transforms.on('hierarchy:changed', (id: string, parentId: string | null) => {
  eventBus.emit(`widget:${id}:reparented`, { parentId });
});
```

---

## React Hook

```typescript
// src/hooks/useWidgetTransform.ts

export function useWidgetTransform(widgetId: string) {
  const transforms = useCanvasStore(s => s.transforms);
  const [worldTransform, setWorldTransform] = useState<Transform | null>(null);

  useEffect(() => {
    // Initial value
    setWorldTransform(transforms.getWorldTransform(widgetId));

    // Subscribe to changes
    const handler = (data: { worldTransform: Transform }) => {
      setWorldTransform(data.worldTransform);
    };

    eventBus.on(`widget:${widgetId}:transform`, handler);
    return () => eventBus.off(`widget:${widgetId}:transform`, handler);
  }, [widgetId, transforms]);

  return {
    worldTransform,
    localTransform: transforms.getLocalTransform(widgetId),
    parent: transforms.getParent(widgetId),
    children: transforms.getChildren(widgetId),
    setLocalPosition: (pos: Position) => transforms.setLocalTransform(widgetId, { position: pos }),
    setWorldPosition: (pos: Position) => transforms.setWorldTransform(widgetId, { position: pos }),
  };
}
```

---

## Files to Create

1. `src/types/transform.ts` - Transform type definitions
2. `src/services/TransformService.ts` - Core transform service
3. `src/hooks/useWidgetTransform.ts` - React hook
4. `supabase/migrations/XXX_widget_transforms.sql` - DB updates
5. `src/tests/TransformService.test.ts` - Tests

---

## Test Cases

```typescript
describe('TransformService', () => {
  describe('hierarchy', () => {
    it('registers widgets with parents', () => {});
    it('unregisters widgets and cascades to children', () => {});
    it('reparents widgets correctly', () => {});
  });

  describe('transforms', () => {
    it('computes world position from local + parent', () => {});
    it('handles rotation inheritance', () => {});
    it('handles scale inheritance', () => {});
    it('marks children dirty when parent moves', () => {});
  });

  describe('performance', () => {
    it('only recomputes dirty nodes', () => {});
    it('handles deep hierarchies efficiently', () => {});
  });
});
```
