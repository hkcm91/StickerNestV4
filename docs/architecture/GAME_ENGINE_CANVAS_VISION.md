# StickerNest: Game Engine Canvas Vision

> A spatial widget platform where AI is a natural citizen, not a bolted-on feature.

## Executive Summary

StickerNest is evolving from a creative widget platform into something more ambitious: a **composable spatial engine** that spans 2D canvas, 3D environments, AR, and VR. The architecture we've built for widgets—sandboxed execution, permissions, databases, event buses, and pipelines—accidentally created the perfect substrate for AI agents.

This document outlines the vision for:
1. **Hierarchical Scene Graph** - Game-engine-like parent-child transforms for widgets
2. **Widget Lab** - Visual editor for composing widget hierarchies
3. **AI Widgets** - Intelligent agents as first-class citizens in the widget ecosystem
4. **Permission Protocol** - User-controlled, transparent AI data access

---

## Part 1: The Hierarchy System

### Current State

Widgets currently exist in a flat structure with absolute world coordinates:

```
Canvas
├── Widget A (pos: 100, 100)
├── Widget B (pos: 200, 200)
└── Widget C (pos: 300, 300)
    (no relationship between transforms)
```

### Target State

Widgets form a scene graph with cascading transforms:

```
Canvas
└── Room Widget (world: 0, 0)
    ├── Character Widget (local: 5, 0 → world: 5, 0)
    │   ├── Hat Widget (local: 0, 2 → world: 5, 2)
    │   ├── Weapon Widget (local: 1, 0 → world: 6, 0)
    │   └── AI Brain Widget (no transform, logical)
    └── Furniture Widget (local: -3, 0 → world: -3, 0)
```

### Core Concepts

#### Local vs World Transform

```typescript
interface WidgetTransform {
  // Position relative to parent (or world if no parent)
  local: {
    position: { x: number; y: number; z: number };
    rotation: { x: number; y: number; z: number };  // Euler or Quaternion
    scale: { x: number; y: number; z: number };
  };

  // Computed: parent.world * this.local
  world: {
    position: { x: number; y: number; z: number };
    rotation: { x: number; y: number; z: number };
    scale: { x: number; y: number; z: number };
  };
}
```

#### Hierarchy Manifest Declaration

Widgets declare their hierarchy capabilities in their manifest:

```typescript
interface HierarchyManifest {
  // What can this widget contain?
  canContain?: WidgetTypeId[];  // e.g., ["furniture", "decoration"]

  // What can contain this widget?
  canBeContainedBy?: WidgetTypeId[];  // e.g., ["room", "vehicle"]

  // Named attachment points (like bones in a skeleton)
  slots?: {
    name: string;             // "right-hand", "seat-1"
    localTransform: Transform; // Offset from widget origin
    accepts: WidgetTypeId[];  // What can attach here
  }[];

  // Is this a logical widget (no spatial presence)?
  logical?: boolean;  // true for AI brains, score trackers, etc.
}
```

#### Example: Character Widget

```typescript
{
  type: "stickernest.character",
  hierarchy: {
    canContain: ["equipment", "ai-brain", "particle-effect"],
    canBeContainedBy: ["room", "vehicle", "world"],
    slots: [
      {
        name: "head",
        localTransform: { position: { x: 0, y: 1.7, z: 0 } },
        accepts: ["hat", "helmet", "accessory"]
      },
      {
        name: "right-hand",
        localTransform: { position: { x: 0.5, y: 1.0, z: 0 } },
        accepts: ["tool", "weapon", "item"]
      },
      {
        name: "back",
        localTransform: { position: { x: 0, y: 1.2, z: -0.2 } },
        accepts: ["backpack", "wings", "cape"]
      },
      {
        name: "brain",
        logical: true,
        accepts: ["ai-brain", "behavior-controller"]
      }
    ]
  }
}
```

### Transform Computation

```typescript
class SceneGraph {
  computeWorldTransform(widget: WidgetInstance): Transform {
    if (!widget.parentId) {
      return widget.localTransform;
    }

    const parent = this.getWidget(widget.parentId);
    const parentWorld = this.computeWorldTransform(parent);

    // Matrix multiplication: parent * local = world
    return multiplyTransforms(parentWorld, widget.localTransform);
  }

  // When parent moves, all children move with it
  onParentTransformChanged(parentId: string): void {
    const children = this.getChildren(parentId);
    for (const child of children) {
      child.worldTransform = this.computeWorldTransform(child);
      this.onParentTransformChanged(child.id);  // Recursive
    }
  }
}
```

---

## Part 2: The Widget Lab

### Vision

A visual editor for composing widget hierarchies, with two synchronized views:

```
┌─────────────────────────────────────────────────────────────────┐
│  WIDGET LAB                                            [2D][3D] │
├─────────────────────┬───────────────────────────────────────────┤
│                     │                                           │
│  HIERARCHY TREE     │         NODE GRAPH / 3D PREVIEW          │
│                     │                                           │
│  ▼ 🏠 Room          │    ┌─────────┐      ┌─────────┐          │
│    ▼ 🤖 Robot       │    │  Room   │──────│ Lighting│          │
│      ├─ 🏃 Movement │    └────┬────┘      └─────────┘          │
│      ├─ 💬 Dialogue │         │                                 │
│      └─ 🎒 Inventory│    ┌────▼────┐                           │
│    ├─ 🪑 Chair      │    │  Robot  │                           │
│    └─ 💡 Lamp       │    └─┬──┬──┬─┘                           │
│                     │      │  │  │                              │
│  ▼ 📦 Prefabs       │   ┌──┘  │  └──┐                          │
│    └─ 🤖 Robot v2   │   ▼     ▼     ▼                          │
│                     │ [Move][Talk][Inv]                         │
│                     │                                           │
├─────────────────────┴───────────────────────────────────────────┤
│  INSPECTOR: Robot                                               │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ Slots:  [head: empty    ] [right-hand: Sword ✓]        │   │
│  │         [back: empty    ] [brain: AI Brain ✓  ]        │   │
│  │                                                         │   │
│  │ Transform: Local (5, 0, 0)  World (5, 0, 0)            │   │
│  │                                                         │   │
│  │ + Add Capability Widget...                              │   │
│  └─────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

### Tree View (Left Panel)

- Hierarchical list of all widgets
- Drag to reparent
- Expand/collapse children
- Visual indicators for slots (filled/empty)
- Context menu for add/remove/duplicate

### Node Graph (Center Panel)

- Widgets as nodes
- Connections show parent-child relationships
- Pipeline connections show data flow
- Can switch to 3D preview mode

### Inspector (Bottom Panel)

- Selected widget properties
- Slot management
- Transform editing (local and world)
- Add/remove capability widgets

### Prefab System

Save widget compositions as reusable prefabs:

```typescript
interface Prefab {
  id: string;
  name: string;
  description: string;
  thumbnail: string;

  // The root widget and all its descendants
  root: WidgetInstance;
  children: WidgetInstance[];

  // Exposed parameters (customizable on instantiation)
  parameters: {
    name: string;
    type: 'string' | 'number' | 'color' | 'widget-ref';
    default: any;
    target: string;  // Path to property, e.g., "root.ai.personality"
  }[];
}

// Usage:
instantiatePrefab("robot-shopkeeper", {
  personality: "friendly and helpful",
  inventory: ["sword", "shield", "potion"]
});
```

---

## Part 3: AI Widgets

### Philosophy

AI is not a special system. AI is a widget that:
- Has personality (configuration)
- Reads databases (context)
- Writes databases (memory)
- Calls capabilities (actions)
- Follows the same permission model as all widgets

### AI Widget Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     AI WIDGET                               │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────────┐    ┌─────────────────┐                │
│  │   PERSONALITY   │    │     MEMORY      │                │
│  │                 │    │                 │                │
│  │  Defined in     │    │  Per-user-per-  │                │
│  │  manifest or    │    │  entity storage │                │
│  │  configuration  │    │  in Supabase    │                │
│  └────────┬────────┘    └────────┬────────┘                │
│           │                      │                          │
│           ▼                      ▼                          │
│  ┌──────────────────────────────────────────┐              │
│  │              LLM BRAIN                    │              │
│  │                                           │              │
│  │  Context = Personality + Memory +         │              │
│  │            Permitted DB reads +           │              │
│  │            Current situation              │              │
│  │                                           │              │
│  │  Output = Decisions + Speech +            │              │
│  │           Capability invocations +        │              │
│  │           Memory updates                  │              │
│  └──────────────────────────────────────────┘              │
│                      │                                      │
│                      ▼                                      │
│  ┌──────────────────────────────────────────┐              │
│  │           CAPABILITY EXECUTOR             │              │
│  │                                           │              │
│  │  Calls permitted widget capabilities      │              │
│  │  Emits events through event bus           │              │
│  │  Writes to permitted databases            │              │
│  └──────────────────────────────────────────┘              │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### AI Widget Manifest

```typescript
interface AIWidgetManifest extends WidgetManifest {
  type: string;
  name: string;
  version: string;

  ai: {
    // Transparency: what AI provider
    provider: 'anthropic' | 'openai' | 'local' | 'custom';
    model?: string;

    // Does data leave user's device?
    dataExfiltration: boolean;

    // Human-readable purpose
    purpose: string;

    // Contractual commitments
    commitments: string[];
  };

  permissions: {
    databaseRead: DatabasePermission[];
    databaseWrite: DatabasePermission[];
    capabilities: CapabilityPermission[];
    events: EventPermission[];
  };
}
```

### Capability Composition Pattern

The same 3D model can have completely different behaviors based on attached AI:

```
Character Model Widget
├─ Attach "Friendly Guide" AI     → Helpful NPC, gives directions
├─ Attach "Mysterious Stranger"   → Cryptic quest-giver
├─ Attach "Shopkeeper" AI         → Merchant with inventory
├─ Attach "Pet" AI                → Follows player, plays
└─ Attach "Guard" AI              → Patrols, challenges intruders

The model stays the same. The brain widget changes.
This is shareable, remixable, composable.
```

### Memory System

```typescript
// Per-user-per-entity memory stored in Supabase
interface AIMemory {
  ai_widget_id: string;     // "robot-greeter-001"
  user_id: string;          // "user-abc-123"

  // Structured memories
  memories: {
    content: string;        // "User's name is Alex"
    timestamp: Date;
    importance: number;     // For relevance filtering
    tags: string[];         // ["personal", "name"]
  }[];

  // Compressed summary for context window
  summary: string;          // "Alex, cat lover, completed puzzle quest"

  // Relationship state
  relationship: {
    familiarity: number;    // 0-1, how well AI knows user
    sentiment: number;      // -1 to 1, relationship quality
    lastInteraction: Date;
  };
}
```

### AI Execution Tiers

| Tier | Latency | Cost | Use Case |
|------|---------|------|----------|
| **Client heuristics** | 1-10ms | Free | Rule-based responses, pattern matching |
| **Client ML** | 50-200ms | Free | Small models via TensorFlow.js/ONNX |
| **Edge inference** | 100-500ms | Low | Cloudflare Workers AI |
| **Server LLM** | 500ms-5s | Medium | Full conversations, complex decisions |

---

## Part 4: AI Permission Protocol

### Core Principle

**AI widgets are untrusted by default.** They see nothing, can do nothing, until the user explicitly grants permissions.

### Permission Types

```typescript
interface DatabasePermission {
  widgetType: string;           // "stickernest.inventory"
  tables: string[] | '*';       // Specific tables or all
  fields: string[] | '*';       // Specific fields or all
  filter?: string;              // "owner_id = $current_user"
  justification: string;        // Human-readable reason
}

interface CapabilityPermission {
  widgetType: string;
  capability: string;
  justification: string;
  requiresConfirmation: boolean; // If true, user confirms each use
}

interface EventPermission {
  widgetType: string;
  event: string;
  justification: string;
}
```

### User Approval Flow

```
┌─────────────────────────────────────────────────────────────┐
│                                                             │
│  🤖 "Shop Assistant" wants permissions                      │
│                                                             │
│  ⚠️  This AI sends data to external servers (Anthropic)     │
│                                                             │
│  📖 WILL BE ABLE TO READ:                                   │
│  ✓ Marketplace listings and prices                         │
│    "To show you available items"                           │
│  ✓ Your inventory (names and quantities only)              │
│    "To know what you already own"                          │
│  ✗ Cannot see: private notes, messages, other users        │
│                                                             │
│  ✏️  WILL BE ABLE TO DO:                                    │
│  ✓ Search marketplace (automatic)                          │
│  ⚠️ Place bids (asks confirmation each time)                │
│  ✗ Cannot: access wallet, modify inventory directly        │
│                                                             │
│  💾 WILL REMEMBER:                                          │
│  ✓ Your conversations with this assistant                  │
│    [View stored data] [Delete all memory]                  │
│                                                             │
│  [Deny]                              [Allow Selected]       │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### Enforcement

All AI actions are validated at the protocol level:

```typescript
class AIPermissionEnforcer {
  async checkDatabaseRead(
    aiWidgetId: string,
    targetWidget: string,
    table: string,
    fields: string[]
  ): Promise<boolean> {
    const permission = this.getPermission(aiWidgetId, 'databaseRead', targetWidget);

    if (!permission) return false;
    if (permission.tables !== '*' && !permission.tables.includes(table)) return false;
    if (permission.fields !== '*') {
      const disallowed = fields.filter(f => !permission.fields.includes(f));
      if (disallowed.length > 0) return false;
    }

    this.logAccess(aiWidgetId, 'read', targetWidget, table, fields);
    return true;
  }
}
```

### Audit Trail

Every AI action is logged and user-viewable:

```
"Shop Assistant" Activity Log:

10:30 AM  Read marketplace.listings (42 items)
10:31 AM  Read your inventory.items (12 items)
10:32 AM  Searched for "rare sword"
10:35 AM  Attempted to read messages.private → DENIED
10:40 AM  place_bid("item_123", 500) → You confirmed

[Export Log] [Clear Log] [Revoke All Permissions]
```

### Security Properties

| Property | Enforcement |
|----------|-------------|
| **Least privilege** | AI requests specific permissions, user grants subset |
| **Transparency** | All access logged, viewable anytime |
| **Revocability** | User can revoke instantly |
| **Data minimization** | Field-level permissions, not "all or nothing" |
| **Isolation** | Each AI widget has its own memory database |
| **Confirmation** | Sensitive actions require user approval |
| **User ownership** | User can delete AI memory anytime |

---

## Part 5: Use Cases

### Rhythm Games

Widget hierarchy enables composable rhythm games:

```
RhythmGame Widget (root)
├─ AudioSync Widget
│  ├─ Owns AudioContext (source of truth for timing)
│  └─ Provides currentTime to siblings via events
│
├─ Track Widget (per lane)
│  ├─ localTransform: offset per lane
│  └─ children: Note Widgets (pooled, recycled)
│      └─ localTransform: position along track
│
├─ ScoreDisplay Widget
│  └─ Listens to note-hit/miss events
│
├─ AI Beatmap Generator Widget
│  ├─ Reads: audio frequency, energy, beats
│  └─ Writes: note spawning events
│
└─ Calibration Widget
   └─ Measures latency, provides offset
```

**Novel capability:** Any song → instant playable rhythm game via AI beatmap generation.

### Persistent Worlds

```
WorldRoot Widget
├─ TownSquare Zone Widget (loaded)
│  ├─ Fountain Widget (placed week 1)
│  ├─ Bench Widget (placed week 2)
│  ├─ Musician NPC Widget (placed week 3)
│  │  ├─ AI Brain Widget (personality, memory)
│  │  └─ Playlist Widget (songs to perform)
│  └─ EventStage Widget (placed for festival)
│
├─ ResidentialZone Widget (cached, loads on approach)
│  └─ House Widgets (user-owned, persist)
│
└─ Forest Zone Widget (unloaded until visited)
```

Worlds grow over time as users add widgets. Persistence via Supabase.

### AI-Inhabited Spaces

```
Museum Widget
├─ AI Curator Widget
│  ├─ Personality: "Enthusiastic art historian"
│  ├─ Memory: Remembers each visitor's interests
│  └─ Capabilities: Give tours, answer questions
│
├─ AI Security Widget
│  ├─ Personality: "Stern but fair"
│  └─ Capabilities: Patrol, enforce rules
│
├─ Artwork Widgets
│  └─ AI Docent Widgets (per artwork)
│     └─ Can discuss the specific piece
│
└─ Visitor Widgets
   └─ Each visitor has relationship state with each AI
```

The AIs know each other, reference each other, remember visitors.

### Education

```
Chemistry Lab Widget
├─ Beaker Widget
│  ├─ Temperature Sensor Widget
│  ├─ pH Meter Widget
│  └─ Contents Widget (H2O)
│
├─ Burner Widget
│  └─ Heat Output Widget
│
└─ AI Lab Assistant Widget
   ├─ Guides students through experiments
   ├─ Remembers each student's progress
   └─ Adapts explanations to skill level
```

No software installation. Works on school Chromebooks. Teacher updates, all students see.

---

## Part 6: Technical Considerations

### Performance Budgets

| Metric | Budget | Enforcement |
|--------|--------|-------------|
| Frame time (60fps) | 16.67ms | Profile, optimize hot paths |
| Frame time (VR 72fps) | 13.89ms | Strict, or VR sickness |
| Draw calls | < 1000/frame | Batching, instancing |
| Texture memory | < 512MB | Compression, streaming |
| Widget count | ~500 interactive | LOD, culling |

### Hierarchy Performance

```typescript
// Avoid recomputing entire tree every frame
class OptimizedSceneGraph {
  private dirty: Set<string> = new Set();

  markDirty(widgetId: string): void {
    this.dirty.add(widgetId);
    // Mark all descendants dirty too
    for (const childId of this.getDescendants(widgetId)) {
      this.dirty.add(childId);
    }
  }

  update(): void {
    // Only recompute dirty transforms
    for (const widgetId of this.dirty) {
      this.recomputeWorldTransform(widgetId);
    }
    this.dirty.clear();
  }
}
```

### AI Latency Management

```
Real-time needs (rhythm, movement): Client-side only
├─ Heuristics: 1-10ms
├─ Small ML models: 50-200ms
└─ No server round-trip

Conversational: Server-side acceptable
├─ LLM responses: 500ms-5s
├─ Humans are slower than this anyway
└─ Stream responses for perceived speed

Hybrid: Pre-compute + real-time execution
├─ AI generates behavior plan during idle time
├─ Execution is instant (following plan)
└─ Re-plan when situation changes significantly
```

### Audio Latency (Rhythm Games)

```
Latency sources:
├─ Audio decode: ~5-20ms
├─ Audio output: ~10-40ms (device dependent)
├─ Input detection: ~5-15ms
└─ Frame timing: ~16ms

Total: 36-91ms, but CONSISTENT

Solution:
├─ Use AudioContext.currentTime as source of truth
├─ Measure output latency via AudioContext.baseLatency
├─ Offset note spawning by measured latency
├─ Allow user calibration for edge cases
├─ Target ~50-100ms timing windows (achievable)
```

---

## Part 7: Implementation Phases

### Phase 1: Scene Graph Foundation
- Add `localTransform` and `worldTransform` to WidgetInstance
- Create SceneGraph utility for transform computation
- Update renderers (2D and 3D) to use world transforms
- Proof of concept: rhythm game with track → notes hierarchy

### Phase 2: Hierarchy Manifest
- Add hierarchy fields to widget manifest schema
- Implement validation when attaching widgets
- Slot system for 3D models

### Phase 3: Widget Lab MVP
- Tree view with drag-to-reparent
- Inspector showing slots and transforms
- Works in 2D and 3D modes

### Phase 4: AI Widget Foundation
- AI widget manifest schema
- Permission request/grant flow
- Basic personality + memory
- Single conversational character

### Phase 5: AI Permission Protocol
- Granular database permissions
- Capability invocation with confirmation
- Audit trail and user controls
- Permission presets

### Phase 6: Advanced Features
- Node graph view in Widget Lab
- Prefab system
- AI relationships (AIs aware of each other)
- Visual scripting (behavior nodes)

---

## Part 8: Why This Matters

### What We're Building

Not a game engine. Not an AI platform. A **spatial widget compositor** where:

- Widgets are composable, sandboxed units
- Hierarchy provides game-engine-like structure
- AI is a natural participant, not a special case
- Users control their data, always
- Runs in browser, works everywhere

### What Makes It Novel

| Aspect | Traditional | StickerNest |
|--------|-------------|-------------|
| AI integration | Bolted on, opaque | Native citizen, transparent |
| Permissions | Trust the developer | Trust the protocol |
| Composition | Code-based | Visual, user-accessible |
| Platform | Native apps, downloads | Browser, URL = experience |
| Creative control | Developer-defined | User-composable |

### The Opportunity

The components exist: LLMs, WebXR, real-time databases, widget protocols. No one has composed them into an accessible, user-controlled platform.

> "StickerNest: Build interactive worlds from composable widgets. No code, runs anywhere, real-time collaboration, AI-ready."

---

## Appendix: Key Files

```
/src/types/domain.ts              - Widget types (extend with hierarchy)
/src/protocol/runtimeMessage.ts   - Wire protocol (extend for AI permissions)
/src/runtime/WidgetAPI.ts         - Widget communication
/src/runtime/PipelineRuntime.ts   - Widget pipelines
/src/canvas/MainCanvas.tsx        - 2D rendering
/src/components/spatial/          - 3D/XR rendering
/src/state/useCanvasStore.ts      - Canvas state
/src/state/useSpatialModeStore.ts - XR state
```

---

*Document created: January 2026*
*Status: Vision document, pending implementation*
