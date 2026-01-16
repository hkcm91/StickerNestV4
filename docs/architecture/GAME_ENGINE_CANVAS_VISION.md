# StickerNest: Game Engine Canvas Vision

> A spatial widget platform where AI is a natural citizen, widgets are Lego bricks, and users own their data.

## Executive Summary

StickerNest is evolving from a creative widget platform into something more ambitious: a **composable spatial engine** that spans 2D canvas, 3D environments, AR, and VR. The architecture we've built for widgets—sandboxed execution, permissions, databases, event buses, and pipelines—accidentally created the perfect substrate for AI agents.

**Core Philosophy:** Widgets are Lego bricks. They have standard connectors (event protocol), swappable appearance (themes/skins), external data (schemas/databases), and can be composed into pipelines and ecosystems.

This document outlines the vision for:
1. **Widget Architecture** - Lego brick model with layered separation of concerns
2. **Data Layer** - Schemas, external bridges, and the data/view separation
3. **Hierarchical Scene Graph** - Game-engine-like parent-child transforms
4. **Widget Lab** - Visual editor for composing widget hierarchies
5. **AI Widgets** - Intelligent agents as first-class citizens
6. **Permission Protocol** - User-controlled, transparent data access

---

## Part 1: The Lego Brick Model

### Core Principle

**Widgets don't store data. Widgets display data.**

A widget is a functional unit that:
- Pulls data from any compatible source
- Displays/edits that data according to its logic
- Communicates via a standard event protocol
- Can be themed/skinned without changing functionality
- Is interchangeable with any widget of the same type

### Widget Layers

```
┌─────────────────────────────────────────────────────────────┐
│                      WIDGET = LEGO BRICK                     │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌─────────────────────────────────────────────────────┐    │
│  │                    THEME/SKIN LAYER                  │    │
│  │                                                      │    │
│  │   Visual appearance only. Swappable.                │    │
│  │   Theme tokens: colors, fonts, spacing, borders     │    │
│  │   Skins: "cyberpunk", "cozy", "minimal", "retro"   │    │
│  │                                                      │    │
│  │   Same widget, different look.                      │    │
│  └─────────────────────────────────────────────────────┘    │
│                          │                                   │
│  ┌─────────────────────────────────────────────────────┐    │
│  │                    LOGIC LAYER                       │    │
│  │                                                      │    │
│  │   Functionality. Hardcoded per widget type.         │    │
│  │   I/O definitions, event handling, capabilities     │    │
│  │                                                      │    │
│  │   "Inventory Widget" = display items, filter, sort  │    │
│  │   Doesn't care about data source or appearance      │    │
│  └─────────────────────────────────────────────────────┘    │
│                          │                                   │
│  ┌─────────────────────────────────────────────────────┐    │
│  │                    STATE LAYER                       │    │
│  │                                                      │    │
│  │   UI state only (not data). Persistence options.    │    │
│  │   Current filter, scroll position, selected tab     │    │
│  │   Saved per: session, user, or canvas               │    │
│  └─────────────────────────────────────────────────────┘    │
│                          │                                   │
│  ┌─────────────────────────────────────────────────────┐    │
│  │                    DATA BINDING                      │    │
│  │                                                      │    │
│  │   Connects widget to any compatible data source     │    │
│  │   Field mappings, filters, transforms               │    │
│  │   Widget doesn't own data, just displays/edits it   │    │
│  └─────────────────────────────────────────────────────┘    │
│                          │                                   │
│  ┌─────────────────────────────────────────────────────┐    │
│  │                    PIPELINE I/O                      │    │
│  │                                                      │    │
│  │   Standard connectors (like Lego studs)             │    │
│  │   Events emitted, events listened to                │    │
│  │   Inputs accepted, outputs produced                 │    │
│  │   Works with any widget speaking same protocol      │    │
│  └─────────────────────────────────────────────────────┘    │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### The Standard Interface

Every widget implements:

```typescript
interface WidgetInterface {
  // === IDENTITY ===
  type: string;              // "community.fancy-inventory"
  version: string;           // "1.2.0"

  // === DATA BINDING ===
  dataRequirements: {
    shape: FieldRequirement[];  // What shape of data can I display?
    binding: DataBinding;       // Currently connected to what?
  };

  // === PIPELINE I/O ===
  io: {
    inputs: InputPort[];       // What events/data do I accept?
    outputs: OutputPort[];     // What events/data do I emit?
  };

  // === THEMING ===
  theme: {
    tokens: ThemeTokens;       // Inherited + overrides
    skin?: string;             // Optional skin package
  };

  // === STATE ===
  state: {
    current: WidgetState;      // Current UI state
    persistence: 'ephemeral' | 'session' | 'user' | 'canvas';
  };

  // === CAPABILITIES ===
  capabilities: Capability[];  // What can I do? (for AI access)
}
```

### Widget Interchangeability

Any widget of the same functional type can replace another:

```
SCENARIO: User wants a different inventory widget

BEFORE:
┌──────────────┐
│  Inventory   │  ← Basic grid layout
│  Widget A    │  ← Skin: "Minimal"
│  (community) │
└──────────────┘
      │
      ├─ Data: user_123.game_items (schema)
      ├─ Events: inventory:add, inventory:remove, item:select
      └─ Theme: current canvas theme

USER ACTION: Swap to different inventory widget from marketplace

AFTER:
┌──────────────┐
│  Inventory   │  ← Fancy list with previews
│  Widget B    │  ← Skin: "Cyberpunk"
│  (different  │
│   creator)   │
└──────────────┘
      │
      ├─ Data: user_123.game_items (SAME schema)
      ├─ Events: inventory:add, inventory:remove, item:select (SAME)
      └─ Theme: current canvas theme (inherits)

RESULT:
├─ Same data displayed
├─ Same events emitted/received
├─ Pipeline still works
├─ Just looks different
└─ Zero configuration needed
```

---

## Part 2: Data Architecture

### The Data/View Separation

**Wrong approach:** Character Widget = Character Data + Character View (tightly coupled)

**Right approach:** Data Schemas + View Widgets (loosely coupled)

```
DATA SCHEMAS              VIEW WIDGETS
(What is stored)          (How it's displayed)

├─ Characters             ├─ Wiki View
├─ Inventory              ├─ Card Grid View
├─ B-Roll                 ├─ Table View
├─ Locations              ├─ Kanban View
├─ (user-defined)         ├─ Timeline View
└─ (external/Notion)      └─ (community-created)

Connect any schema to any compatible view.
```

### Data Source Tiers

```
┌─────────────────────────────────────────────────────────────┐
│                   DATA STORAGE OPTIONS                       │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  TIER 1: Core Tables (Built-in, optimized)                  │
│  └─ inventory, characters, events, assets                   │
│  └─ Fast, indexed, well-understood                          │
│                                                              │
│  TIER 2: User Schemas (Flexible, validated)                 │
│  └─ Schema registry + JSONB storage                         │
│  └─ User-defined structures                                 │
│                                                              │
│  TIER 3: External Bridges (Connected, synced)               │
│  └─ Notion, Obsidian, Airtable, Google Sheets              │
│  └─ Data lives elsewhere, accessed via API                  │
│                                                              │
│  TIER 4: Hybrid (Best of both)                              │
│  └─ Sync external → local for offline/speed                │
│  └─ Push changes back when online                           │
│                                                              │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ALL TIERS expose data through the same Widget Data API     │
│  ALL TIERS work with the same permission system             │
│  ALL TIERS are accessible to AI widgets (with permission)   │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### External Bridges

Users already have data in existing tools. Why make them recreate it?

| Service | Auth | Data Flow | Use Case |
|---------|------|-----------|----------|
| **Notion** | OAuth | Read/Write | Databases, wikis, docs |
| **Obsidian** | Local/Plugin | Sync | Notes, knowledge graphs |
| **Airtable** | OAuth | Read/Write | Structured databases |
| **Google Sheets** | OAuth | Read/Write | Spreadsheet data |
| **Google Drive** | OAuth | Read | Files, assets |
| **Figma** | OAuth | Read | Design files, components |
| **Spotify** | OAuth | Read | Playlists, audio features |
| **GitHub** | OAuth | Read/Write | Code, issues, wikis |

```typescript
// Bridge widget manifest
interface BridgeWidgetManifest extends WidgetManifest {
  type: "bridge.notion" | "bridge.obsidian" | ...;

  bridge: {
    service: string;
    auth: 'oauth' | 'api_key' | 'local_file';
    dataFlow: 'read_only' | 'read_write' | 'sync';
    exposedSchema: SchemaDefinition | 'dynamic';
  };
}
```

### Schema Registry

Users can define custom data schemas:

```typescript
// Schema definition
const authorCharacterSchema = {
  namespace: "author",
  name: "story_characters",
  fields: [
    { name: "name", type: "text", required: true },
    { name: "role", type: "enum", options: ["protagonist", "antagonist", "supporting"] },
    { name: "backstory", type: "richtext" },
    { name: "traits", type: "text[]" },
    { name: "relationships", type: "relationship[]", target: "author.story_characters" },
    { name: "portrait", type: "asset_ref" }
  ]
};

// Storage: Schema registry + validated JSONB
// User-defined schemas don't need dedicated tables
```

### View Widgets and Field Mapping

View widgets declare what "shape" of data they can display:

```typescript
const wikiViewManifest = {
  type: "view.wiki",
  name: "Wiki View",

  view: {
    requiredFields: [
      { role: "title", types: ["text"], description: "The page title" },
      { role: "content", types: ["text", "richtext", "markdown"], description: "Main content" }
    ],
    optionalFields: [
      { role: "tags", types: ["text[]"], description: "Categorization tags" },
      { role: "links", types: ["relationship[]"], description: "Related pages" },
      { role: "image", types: ["asset_ref", "url"], description: "Header image" }
    ],
    features: ["search", "backlinks", "table_of_contents", "edit_inline"]
  }
};
```

User experience when adding a view:

```
1. Select view type (Wiki, Table, Cards, Kanban...)
2. Select data source (My Schemas, Connected Notion, Community...)
3. Map fields (Title → Name, Content → Backstory, etc.)
4. Done. View displays data from any compatible source.
```

---

## Part 3: Pipelines and Ecosystems

### Event Bus Protocol (Standard Connectors)

All widgets speak the same event language:

```typescript
interface WidgetEvent {
  source: string;           // Widget instance ID
  type: string;             // Event type (namespaced)
  timestamp: number;
  payload: any;             // Schema-defined
  scope: 'widget' | 'pipeline' | 'canvas' | 'global';
  target?: string;          // Specific widget, or broadcast
}

// Standard events any inventory widget might emit:
"inventory:item:selected"   → { itemId, item }
"inventory:item:used"       → { itemId }
"inventory:item:dropped"    → { itemId, position }
"inventory:filter:changed"  → { filter }

// Any widget listening for these events will work
// regardless of which specific inventory widget emits them
```

### Pipeline = Connected Widgets

```
PIPELINE = Widgets Connected via Event Bus

┌──────────────┐     ┌──────────────┐     ┌──────────────┐
│   Enemy AI   │────▶│   Combat     │────▶│    Loot      │
│   Widget     │     │   Widget     │     │   Widget     │
└──────────────┘     └──────────────┘     └──────────────┘
  emits:               listens:            listens:
  enemy:attack         enemy:attack        combat:victory
                       emits:              emits:
                       combat:victory      inventory:add
                       combat:defeat
```

### Ecosystem = Multiple Pipelines

```
ECOSYSTEM = Complete Experience

┌─────────────────────────────────────────────────────────────┐
│                        RPG GAME                             │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  COMBAT PIPELINE        INVENTORY PIPELINE                  │
│  ├─ Enemy AI            ├─ Inventory Widget                │
│  ├─ Combat Widget       ├─ Equipment Widget                │
│  └─ Loot Widget         └─ Crafting Widget                 │
│         │                       │                          │
│         └───────────────────────┘                          │
│                   │                                         │
│  DIALOGUE PIPELINE      WORLD PIPELINE                      │
│  ├─ NPC Widget          ├─ Map Widget                      │
│  ├─ Dialogue Widget     ├─ Quest Tracker Widget            │
│  └─ Quest Widget        └─ Fast Travel Widget              │
│         │                       │                          │
│         └───────────────────────┘                          │
│                                                             │
│  All pipelines share:                                       │
│  ├─ Same event bus                                         │
│  ├─ Same data sources                                      │
│  └─ Same theme tokens                                      │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### Widget State vs Data

```
DATA (lives in databases)          STATE (lives in widget)

├─ The actual content              ├─ UI state only
│   - Items in inventory           │   - Is panel open?
│   - Character attributes         │   - Current filter
│   - Quest progress               │   - Scroll position
│                                  │   - Selected tab
├─ Shared across widgets           │
├─ Persisted always               ├─ Per-instance
└─ Source of truth                ├─ Optionally saved
                                  └─ User preference

STATE PERSISTENCE OPTIONS:
├─ Ephemeral: Resets on page load
├─ Session: Saved for this visit
├─ User: Saved per user (their preference)
└─ Canvas: Saved for this canvas (all users see same state)
```

---

## Part 4: The Hierarchy System

### Current State

Widgets currently exist in a flat structure with absolute world coordinates.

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

### Transform System

```typescript
interface WidgetTransform {
  // Position relative to parent (or world if no parent)
  local: {
    position: { x: number; y: number; z: number };
    rotation: { x: number; y: number; z: number };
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

### Hierarchy Manifest

Widgets declare their hierarchy capabilities:

```typescript
interface HierarchyManifest {
  canContain?: WidgetTypeId[];      // What can this widget contain?
  canBeContainedBy?: WidgetTypeId[]; // What can contain this widget?

  slots?: {                          // Named attachment points
    name: string;
    localTransform: Transform;
    accepts: WidgetTypeId[];
  }[];

  logical?: boolean;                 // No spatial presence (AI brains, etc.)
}
```

---

## Part 5: The Widget Lab

A visual editor for composing widget hierarchies:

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
│  │ Data Binding: user_123.characters → "Robot Guard"       │   │
│  │ Theme: Cyberpunk (inherited) [Override...]              │   │
│  │ Slots: [head: ✓] [right-hand: Sword] [brain: AI ✓]     │   │
│  │ Pipeline I/O: [Show connections...]                     │   │
│  └─────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

### Prefab System

Save widget compositions as reusable prefabs:

```typescript
interface Prefab {
  id: string;
  name: string;
  root: WidgetInstance;
  children: WidgetInstance[];

  // Exposed parameters
  parameters: {
    name: string;
    type: 'string' | 'number' | 'color' | 'widget-ref' | 'data-source';
    default: any;
    target: string;  // Path to property
  }[];
}

// Usage:
instantiatePrefab("robot-shopkeeper", {
  personality: "friendly and helpful",
  inventorySource: "user_123.shop_items"
});
```

---

## Part 6: AI Widgets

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
│  │  (manifest)     │    │  (per-user DB)  │                │
│  └────────┬────────┘    └────────┬────────┘                │
│           │                      │                          │
│           ▼                      ▼                          │
│  ┌──────────────────────────────────────────┐              │
│  │              LLM BRAIN                    │              │
│  │                                           │              │
│  │  Context = Personality + Memory +         │              │
│  │            Permitted DB reads +           │              │
│  │            Current situation              │              │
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

### Capability Composition

The same 3D model can have different behaviors based on attached AI:

```
Character Model Widget
├─ Attach "Friendly Guide" AI     → Helpful NPC
├─ Attach "Mysterious Stranger"   → Cryptic quest-giver
├─ Attach "Shopkeeper" AI         → Merchant
├─ Attach "Pet" AI                → Follows player
└─ Attach "Guard" AI              → Patrols, challenges

The model stays the same. The brain widget changes.
Shareable. Remixable. Composable.
```

### AI Execution Tiers

| Tier | Latency | Cost | Use Case |
|------|---------|------|----------|
| **Client heuristics** | 1-10ms | Free | Rule-based, pattern matching |
| **Client ML** | 50-200ms | Free | TensorFlow.js/ONNX models |
| **Edge inference** | 100-500ms | Low | Cloudflare Workers AI |
| **Server LLM** | 500ms-5s | Medium | Full conversations |

### AI Memory System

```typescript
interface AIMemory {
  ai_widget_id: string;
  user_id: string;

  memories: {
    content: string;
    timestamp: Date;
    importance: number;
    tags: string[];
  }[];

  summary: string;  // Compressed for context window

  relationship: {
    familiarity: number;   // 0-1
    sentiment: number;     // -1 to 1
    lastInteraction: Date;
  };
}
```

---

## Part 7: Permission Protocol

### Core Principle

**Widgets (including AI) are untrusted by default.** They see nothing, can do nothing, until the user explicitly grants permissions.

### Permission Types

```typescript
interface DatabasePermission {
  source: string;             // Schema or bridge identifier
  tables?: string[];          // Specific tables or all
  fields?: string[];          // Specific fields or all
  filter?: string;            // "owner_id = $current_user"
  justification: string;      // Human-readable reason
}

interface CapabilityPermission {
  widgetType: string;
  capability: string;
  justification: string;
  requiresConfirmation: boolean;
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
│  ✓ Your inventory (names and quantities only)              │
│  ✗ Cannot see: private notes, messages, other users        │
│                                                             │
│  ✏️  WILL BE ABLE TO DO:                                    │
│  ✓ Search marketplace (automatic)                          │
│  ⚠️ Place bids (asks confirmation each time)                │
│                                                             │
│  💾 WILL REMEMBER:                                          │
│  ✓ Your conversations with this assistant                  │
│  [View stored data] [Delete all memory]                    │
│                                                             │
│  [Deny]                              [Allow Selected]       │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### Security Properties

| Property | Enforcement |
|----------|-------------|
| **Least privilege** | Request specific permissions, user grants subset |
| **Transparency** | All access logged, viewable anytime |
| **Revocability** | User can revoke instantly |
| **Data minimization** | Field-level permissions |
| **Isolation** | Each AI widget has its own memory |
| **Confirmation** | Sensitive actions require approval |
| **User ownership** | User can delete all data anytime |

---

## Part 8: Widget Marketplace

### Marketplace Structure

```
┌─────────────────────────────────────────────────────────────┐
│  WIDGET MARKETPLACE                                         │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  Category: Inventory Widgets                                │
│                                                              │
│  All widgets in this category:                              │
│  ├─ Accept same data shapes                                │
│  ├─ Emit same standard events                              │
│  ├─ Work with same pipelines                               │
│  └─ Differ only in presentation + UX details               │
│                                                              │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐          │
│  │ Simple  │ │ Grid+   │ │ List    │ │ Radial  │          │
│  │ Grid    │ │ Preview │ │ Detail  │ │ Wheel   │          │
│  │ ★★★★☆  │ │ ★★★★★  │ │ ★★★☆☆  │ │ ★★★★☆  │          │
│  │ Free    │ │ $2.99   │ │ Free    │ │ $1.99   │          │
│  └─────────┘ └─────────┘ └─────────┘ └─────────┘          │
│                                                              │
│  [Preview] shows widget with YOUR data                      │
│  [Swap] instantly replaces current widget                   │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### Who Defines What

| Layer | Platform | Community | Users |
|-------|----------|-----------|-------|
| **View Widgets** | Core views | Specialized views | Custom (advanced) |
| **Data Schemas** | Core schemas | Domain schemas | Private schemas |
| **Themes/Skins** | Default themes | Creative themes | Personal themes |
| **AI Personalities** | Example AIs | Character packs | Custom personalities |
| **Bridges** | Major services | Additional services | Custom APIs |
| **Prefabs** | Starter kits | Game templates | Personal prefabs |

---

## Part 9: Use Cases

### Rhythm Games

```
RhythmGame Widget (root)
├─ AudioSync Widget (AudioContext source of truth)
├─ Track Widget (per lane)
│   └─ Note Widgets (pooled, recycled)
├─ ScoreDisplay Widget
├─ AI Beatmap Generator Widget
│   └─ Spotify Bridge → AI analysis → note spawning
└─ Calibration Widget
```

**Novel capability:** Any song from Spotify → instant playable rhythm game.

### AI-Inhabited Worlds

```
Museum Widget
├─ AI Curator (remembers each visitor's interests)
├─ AI Security (patrols, enforces rules)
├─ Artwork Widgets
│   └─ AI Docent per artwork
└─ Visitors have relationship state with each AI

The AIs know each other, reference each other, remember you.
```

### Persistent Worlds

```
WorldRoot Widget
├─ TownSquare Zone (loaded)
│   ├─ Fountain (placed week 1)
│   ├─ Bench (placed week 2)
│   └─ Musician NPC (placed week 3, has AI)
├─ ResidentialZone (cached, loads on approach)
└─ Forest Zone (unloaded until visited)

Worlds grow over time as users add widgets.
```

### Education

```
Chemistry Lab Widget
├─ Beaker Widget → connected to Temperature Sensor
├─ Burner Widget → emits heat events
└─ AI Lab Assistant
    └─ Reads student progress from external LMS bridge
    └─ Adapts explanations to skill level
```

No software installation. Works on school Chromebooks.

---

## Part 10: Technical Considerations

### Performance Budgets

| Metric | Budget | Enforcement |
|--------|--------|-------------|
| Frame time (60fps) | 16.67ms | Profile, optimize |
| Frame time (VR 72fps) | 13.89ms | Strict |
| Draw calls | < 1000/frame | Batching, instancing |
| Texture memory | < 512MB | Compression, streaming |
| Widget count | ~500 interactive | LOD, culling |

### Audio Latency (Rhythm Games)

```
Total latency: 36-91ms, but CONSISTENT

Solution:
├─ AudioContext.currentTime as source of truth
├─ Measure via AudioContext.baseLatency
├─ Offset note spawning by measured latency
├─ User calibration for edge cases
└─ Target ~50-100ms timing windows (achievable)
```

### Bridge Caching

```
External APIs are slow. Solution:

User opens canvas
  → Check local cache
  → If fresh, use cache
  → If stale, fetch in background
  → Update cache, notify widgets

User edits data
  → Write to cache immediately (fast UI)
  → Queue sync to external service
  → Handle conflicts if needed
```

---

## Part 11: Implementation Phases

### Phase 1: Data/View Foundation
- Schema registry for user-defined schemas
- View widget base class with field mapping
- Core view widgets (Wiki, Table, Cards)
- Proof of concept: Wiki View + any schema

### Phase 2: External Bridges
- Notion bridge widget
- Obsidian bridge widget
- Bridge caching layer
- Unified Data API

### Phase 3: Scene Graph
- Local/world transforms
- Hierarchy manifest
- Transform computation
- Renderer updates

### Phase 4: Widget Lab MVP
- Tree view
- Inspector
- Basic prefab system

### Phase 5: AI Widget Foundation
- AI manifest schema
- Permission request/grant flow
- Basic personality + memory
- Single conversational character

### Phase 6: Ecosystem Features
- Full pipeline visualization
- Theme/skin system
- Widget marketplace foundation
- AI relationships

---

## Part 12: Why This Will Work

### What We're Building

Not a game engine. Not an AI platform. A **spatial widget compositor** where:

- Widgets are Lego bricks with standard connectors
- Data lives in user-controlled sources
- AI is a natural participant, not a special case
- Appearance and logic are separated
- Users can swap, combine, and create freely
- Runs in browser, works everywhere

### What Makes It Novel

| Aspect | Traditional | StickerNest |
|--------|-------------|-------------|
| Widgets | Monolithic | Layered (theme/logic/data) |
| Data | Widget-owned | External, user-controlled |
| AI | Bolted on | Native citizen |
| Permissions | Trust developer | Trust protocol |
| Composition | Code-based | Visual, drag-and-drop |
| Platform | Native apps | Browser, URL = experience |
| Interoperability | None | Standard event protocol |

### The Opportunity

The components exist: LLMs, WebXR, real-time databases, external APIs. No one has made them **composable, user-controlled, and accessible**.

> "StickerNest: Build interactive worlds from composable widgets. Your data, your rules, runs anywhere."

---

## Appendix: Architecture Summary

```
┌─────────────────────────────────────────────────────────────┐
│                    STICKERNEST ARCHITECTURE                  │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ECOSYSTEMS (games, apps, experiences)                      │
│       │                                                      │
│       ▼                                                      │
│  PIPELINES (connected widget groups)                        │
│       │                                                      │
│       ▼                                                      │
│  WIDGETS (Lego bricks)                                      │
│  ┌─────────────────────────────────────────────────────┐   │
│  │  Theme Layer    │ Skins, tokens, appearance         │   │
│  ├─────────────────────────────────────────────────────┤   │
│  │  Logic Layer    │ Functionality, I/O, capabilities  │   │
│  ├─────────────────────────────────────────────────────┤   │
│  │  State Layer    │ UI state, persistence options     │   │
│  ├─────────────────────────────────────────────────────┤   │
│  │  Binding Layer  │ Connected data source, mappings   │   │
│  └─────────────────────────────────────────────────────┘   │
│       │                                                      │
│       ▼                                                      │
│  EVENT BUS (standard connectors)                            │
│       │                                                      │
│       ▼                                                      │
│  DATA SOURCES                                               │
│  ├─ Native (Supabase schemas)                              │
│  ├─ External (Notion, Obsidian bridges)                    │
│  └─ User-defined (schema registry)                         │
│                                                              │
│  AI LAYER (reads data, invokes capabilities, with perms)   │
│                                                              │
│  HIERARCHY (parent-child transforms for spatial)            │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

---

*Document created: January 2026*
*Last updated: January 2026*
*Status: Vision document, pending implementation*
