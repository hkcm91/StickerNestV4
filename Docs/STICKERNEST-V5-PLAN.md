# StickerNest v5 - Architecture Overhaul Plan

> **Status**: Planning
> **Created**: 2026-01-30
> **Updated**: 2026-01-30
> **Authors**: Architecture Review Session

---

## Executive Summary

StickerNest v4 is conceptually brilliant but structurally overbuilt. The engine carries the weight of multiple futures simultaneously, creating cognitive debt and architectural confusion.

**The Core Problem**: The hierarchy system is documented and theorized but not enforced. Widgets, grids, pipelines, and state can all bypass it. Until hierarchy becomes inescapable, the engine will feel confusing instead of powerful.

**The Solution**: v5 is a focused rebuild that:
1. Enforces hierarchy as the only reality
2. Separates Platform, Engine, and Widgets into clean layers
3. Deletes dead weight and consolidates duplicates
4. Ships one working world before adding features

---

## Table of Contents

1. [Philosophy](#1-philosophy)
2. [Three-Layer Architecture](#2-three-layer-architecture)
3. [The Hierarchy Model](#3-the-hierarchy-model)
4. [Canvas as Node](#4-canvas-as-node)
5. [Cross-Canvas Communication](#5-cross-canvas-communication)
6. [Platform Layer Design](#6-platform-layer-design)
7. [Engine Core Design](#7-engine-core-design)
8. [Widget Layer Design](#8-widget-layer-design)
9. [Social System Design](#9-social-system-design)
10. [Multi-User & Collaboration](#10-multi-user--collaboration)
11. [API Credentials System](#11-api-credentials-system)
12. [v4 Audit Plan](#12-v4-audit-plan)
13. [Migration Strategy](#13-migration-strategy)
14. [Implementation Phases](#14-implementation-phases)
15. [Success Criteria](#15-success-criteria)
16. [Appendix: v4 Problem Inventory](#appendix-v4-problem-inventory)

---

## 1. Philosophy

### What StickerNest Is

StickerNest is a **creative engine** where:
- Everything is a node (including canvases)
- Canvases contain nodes (widgets, groups, other canvases)
- Nodes connect through typed ports
- The hierarchy is the source of truth
- Users build, share, and remix

### What StickerNest Is Not

- A SaaS dashboard with widgets bolted on
- A game engine pretending to be a no-code tool
- A social network with a canvas feature

### Core Principles for v5

```
1. HIERARCHY IS INESCAPABLE
   Nothing exists outside the node tree.
   No exceptions. No shortcuts. No bypass stores.

2. CANVAS IS A NODE
   Canvases are nodes, not special containers.
   Widgets can alter canvas properties.
   Canvases can nest inside canvases.

3. THREE CLEAN LAYERS
   Platform = shared backend infrastructure
   Engine = hierarchy, nodes, events, ports
   Widgets = UI built on engine, calling platform

4. LESS IS MORE
   Delete before adding.
   Merge before creating.
   Prove before scaling.

5. ONE WORKING WORLD
   A single canvas with widgets that save and reload
   is worth more than ten theoretical systems.

6. PRODUCT SURFACE IS WIDGETS
   If it's user-facing and not structural, it's a widget.
   Social, AI, integrations = widgets, not engine.
```

---

## 2. Three-Layer Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         WIDGET LAYER                            │
│  Social widgets, content widgets, integration widgets           │
│  Built-in + Marketplace + User-created                         │
├─────────────────────────────────────────────────────────────────┤
│                         ENGINE LAYER                            │
│  Node hierarchy (canvas is a node), EventBus, Ports, Caps      │
│  Runtime sandbox, Persistence, Local state                      │
├─────────────────────────────────────────────────────────────────┤
│                        PLATFORM LAYER                           │
│  Auth, Social Graph, Content Storage, Sync, Notifications      │
│  Supabase + Custom APIs + Real-time channels                   │
└─────────────────────────────────────────────────────────────────┘
```

### Layer Responsibilities

| Layer | Owns | Doesn't Own |
|-------|------|-------------|
| **Platform** | Users, relationships, shared content, sync | UI, hierarchy, widget logic |
| **Engine** | Hierarchy, nodes, events, ports, rendering | User accounts, social graph, storage |
| **Widgets** | UI, user interaction, feature logic | Infrastructure, core abstractions |

### Layer Communication

```
Widget ──calls──▶ Engine API ──if needed──▶ Platform API
                      │
                      ▼
              EventBus (local)
                      │
            ┌─────────┴─────────┐
            ▼                   ▼
       Other Widgets      Sync Layer ──▶ Platform
```

---

## 3. The Hierarchy Model

### The Universal Abstraction

**Everything is a node.** Canvas is not special - it's just a node type.

```
Node (kind: 'canvas', root)
├── Node (kind: 'widget')
├── Node (kind: 'canvas')          ← Nested canvas!
│   ├── Node (kind: 'widget')
│   └── Node (kind: 'widget')
├── Node (kind: 'group')
│   ├── Node (kind: 'widget')
│   └── Node (kind: 'widget')
└── Node (kind: 'grid')
    ├── Node (kind: 'widget')
    └── Node (kind: 'widget')
```

### Node Types

| Type | Description | Can Have Children | Has Own Coordinate Space |
|------|-------------|-------------------|-------------------------|
| `canvas` | A world/workspace | Yes | Yes |
| `widget` | Leaf node, renders component | No (unless container) | No |
| `container` | Widget with slots for children | Yes | No |
| `group` | Logical grouping, no render | Yes | No |
| `grid` | Spatial layout for children | Yes | Yes (cells) |

### Base Node Structure

```typescript
interface BaseNode {
  // Identity
  id: string;
  kind: 'canvas' | 'widget' | 'container' | 'group' | 'grid';

  // Hierarchy
  parentId: string | null;
  childIds: string[];

  // Transform (position in parent's space)
  transform: {
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
    scale: number;
    zIndex: number;
  };

  // State (node-specific data)
  state: Record<string, unknown>;

  // Ports (for connections)
  inputs: PortConnection[];
  outputs: PortConnection[];

  // Metadata
  name?: string;
  locked: boolean;
  visible: boolean;
  createdAt: number;
  updatedAt: number;
}
```

### The Inescapable Rule

```
╔════════════════════════════════════════════════════════════════╗
║  RULE: If it's not in the hierarchy, it doesn't exist.        ║
║                                                                 ║
║  - Widget state? Stored on the node.                           ║
║  - Widget position? Transform on the node.                     ║
║  - Widget connections? Ports on the node.                      ║
║  - Canvas properties? State on the canvas node.                ║
║  - Grid cells? Child nodes of grid node.                       ║
║  - Nested canvas? Child node with kind: 'canvas'.              ║
║  - Persistence? Serialize the hierarchy.                       ║
║  - Collaboration? Sync the hierarchy.                          ║
╚════════════════════════════════════════════════════════════════╝
```

---

## 4. Canvas as Node

### Canvas is Not Special

Canvas is a node type like any other. This means:
- Canvases can be nested (canvas inside canvas)
- Widgets can read/write canvas properties
- Canvas state follows the same rules as widget state
- Ports can connect across canvas boundaries

### Canvas Node Structure

```typescript
interface CanvasNode extends BaseNode {
  kind: 'canvas';

  // Canvas-specific state (widgets can alter these via ports or direct access)
  state: {
    // Appearance
    background: string | Gradient | Image;
    theme: ThemeId;
    gridVisible: boolean;
    gridSize: number;
    gridSnap: boolean;

    // Bounds
    width: number;
    height: number;
    infinite: boolean;  // or bounded

    // Viewport (current view state)
    pannable: boolean;
    zoomable: boolean;
    zoomLevel: number;
    zoomMin: number;
    zoomMax: number;
    panOffset: { x: number; y: number };

    // Metadata
    title: string;
    description: string;
    thumbnail?: string;
    tags: string[];

    // Permissions (synced to platform)
    visibility: 'private' | 'unlisted' | 'public';

    // Playback (for interactive canvases)
    playing: boolean;
    playbackSpeed: number;
  };

  // Canvas has implicit input ports (widgets can connect to these)
  implicitInputs: {
    background: PortDefinition;
    theme: PortDefinition;
    zoom: PortDefinition;
    pan: PortDefinition;
    playing: PortDefinition;
  };

  // Canvas can have output ports (publish data to children or siblings)
  implicitOutputs: {
    viewport: PortDefinition;     // Current view state
    dimensions: PortDefinition;   // Width/height
    pointerPosition: PortDefinition;  // Mouse/touch position
  };
}
```

### Widgets Altering Canvas

Widgets can modify their containing canvas (or any ancestor canvas):

```typescript
// Method 1: Direct state access
function BackgroundPicker({ runtime }: WidgetProps) {
  const setBackground = (color: string) => {
    const canvas = runtime.nodes.getAncestor(runtime.nodeId, 'canvas');
    runtime.state.set(canvas.id, 'background', color);
  };

  return <ColorPicker onChange={setBackground} />;
}

// Method 2: Port connection
// Widget outputs connect to canvas implicit inputs
manifest: {
  outputs: [
    { name: 'color', type: 'color' }
  ]
}

// User connects: ColorPicker.color → Canvas.background
// Now color changes automatically update canvas background
```

### Canvas Implicit Ports

Every canvas node has implicit input ports that widgets can connect to:

| Port | Type | Description |
|------|------|-------------|
| `background` | `color \| gradient \| image` | Sets canvas background |
| `theme` | `themeId` | Switches canvas theme |
| `zoom` | `number` | Sets zoom level |
| `pan` | `{ x, y }` | Sets pan offset |
| `playing` | `boolean` | Starts/stops playback |
| `gridVisible` | `boolean` | Shows/hides grid |
| `title` | `string` | Updates canvas title |

And implicit output ports that widgets can read:

| Port | Type | Description |
|------|------|-------------|
| `viewport` | `Viewport` | Current zoom, pan, dimensions |
| `dimensions` | `{ w, h }` | Canvas size |
| `pointer` | `{ x, y }` | Current pointer position |
| `time` | `number` | Playback time (if playing) |

### Nested Canvases

Since canvas is a node, canvases can contain other canvases:

```
Root Canvas (user's workspace)
├── Header Widget
├── Sidebar Widget
└── Game Canvas (nested, kind: 'canvas')
    ├── Player Widget
    ├── Enemy Widgets
    └── Level Canvas (doubly nested)
        └── Tile Widgets
```

Each nested canvas:
- Has its own coordinate space
- Has its own state (background, zoom, etc.)
- Can be navigated into (drill-down)
- Can be collapsed in hierarchy view
- Receives data from parent via ports
- Is sandboxed (can't directly access parent's nodes)

### Canvas Navigation

```typescript
// Engine provides navigation between canvases
interface EngineAPI {
  canvas: {
    // Get current active canvas
    getActive(): CanvasNode;

    // Navigate into a nested canvas
    enter(canvasNodeId: string): void;

    // Navigate up to parent canvas
    exit(): void;

    // Get breadcrumb path
    getPath(): CanvasNode[];
  };
}
```

UI shows breadcrumbs:
```
Root > Game Canvas > Level 1
[←] [Home] / [Game Canvas] / [Level 1]
```

---

## 5. Cross-Canvas Communication

### Within the Hierarchy: Ports

Nodes within the same hierarchy tree can connect via ports, even across canvas boundaries:

```
Root Canvas
├── Data Canvas (nested)
│   ├── DataLoader widget
│   └── DataFilter widget
│       └── output: filteredData ───────┐
│                                       │
└── Display Canvas (nested)             │
    └── ChartWidget                     │
        └── input: data ◀───────────────┘

The port connection crosses canvas boundaries but stays in the hierarchy.
```

### Port Routing Rules

```typescript
// Ports can connect to:
// 1. Siblings (same parent)
// 2. Parent's siblings (uncle/aunt nodes)
// 3. Descendants of siblings (cousin nodes)
// 4. Canvas implicit ports (ancestor canvases)

// Ports CANNOT connect to:
// 1. Nodes in a completely different hierarchy (different user's canvas)
// 2. Nodes that would create a cycle

interface PortConnection {
  id: string;
  fromNode: string;      // Can be in different canvas
  fromPort: string;
  toNode: string;        // Can be in different canvas
  toPort: string;
  // Path through hierarchy for routing
  path: string[];
}
```

### Across Users: Platform DataSources

When you need data from a canvas you don't own (different user, different session):

```
Your Canvas                           Platform                        Their Canvas
├── FeedWidget                                                        ├── Public Output
│   └── input ◀───────────────── DataSource ◀─────────────────────────┘
```

DataSources are platform-mediated and require:
- The source canvas to publish outputs explicitly
- Permissions (public, or shared with you)
- Real-time subscription for live updates

### DataSource Types

| Type | Description | Example |
|------|-------------|---------|
| **Canvas Output** | Published output from another canvas | Friend's "characterData" |
| **User Vault** | Your persistent data collections | "My Characters" database |
| **Shared Collection** | Multi-user shared data | "Party Inventory" |
| **External API** | Third-party data (via credential system) | Notion database |
| **Real-time Channel** | Live platform events | Chat, notifications |

### Publishing Canvas Outputs

A canvas can publish some of its data for external consumption:

```typescript
// Canvas state includes published outputs
interface CanvasNode {
  state: {
    // ... other state ...

    // Published outputs (available as DataSources)
    publishedOutputs: {
      [name: string]: {
        description: string;
        type: PortType;
        value: unknown;
        public: boolean;  // Anyone can subscribe
      };
    };
  };
}
```

Widgets can write to published outputs:

```typescript
// Widget that publishes data for external use
function CharacterExporter({ runtime }: WidgetProps) {
  const publishCharacter = (character: Character) => {
    const canvas = runtime.nodes.getAncestor(runtime.nodeId, 'canvas');
    runtime.state.patch(canvas.id, {
      'publishedOutputs.character': {
        description: 'Current character data',
        type: 'entity:character',
        value: character,
        public: true,
      }
    });
  };
}
```

### Cross-Canvas Summary

| Scenario | Mechanism | Speed |
|----------|-----------|-------|
| Widget → Widget (same canvas) | Ports | Instant |
| Widget → Canvas (modify background) | Ports or state access | Instant |
| Widget → Widget (nested canvas) | Ports (hierarchy traversal) | Instant |
| Widget → Widget (sibling canvas) | Ports (up then down) | Instant |
| Widget → Another user's canvas | Platform DataSource | Network latency |
| Widget → External API | Platform DataSource | Network latency |

---

## 6. Platform Layer Design

### What Platform Provides

```
Platform Services (Backend)
├── AuthService
│   ├── Sign up / Sign in / Sign out
│   ├── Session management
│   ├── OAuth providers
│   └── User profiles
│
├── SocialGraphService
│   ├── Follow / Unfollow
│   ├── Friend requests
│   ├── Block / Mute
│   └── Relationship queries
│
├── ContentService
│   ├── Canvas storage (serialized hierarchies)
│   ├── Asset storage (images, files)
│   ├── Version history
│   └── Permissions
│
├── DataSourceService
│   ├── Published canvas outputs
│   ├── User vault collections
│   ├── Shared collections
│   └── Subscriptions
│
├── DiscoveryService
│   ├── Public canvas index
│   ├── Search
│   ├── Trending
│   └── Recommendations
│
├── NotificationService
│   ├── Event routing
│   ├── Push notifications
│   └── Email notifications
│
├── MessagingService
│   ├── Direct messages
│   ├── Canvas comments
│   └── Thread storage
│
├── SyncService
│   ├── Real-time presence
│   ├── Canvas collaboration
│   ├── Conflict resolution (CRDT)
│   └── Offline queue
│
├── MarketplaceService
│   ├── Widget catalog
│   ├── Purchases / Downloads
│   ├── Reviews / Ratings
│   └── Creator payouts
│
└── ModerationService
    ├── Report handling
    ├── Content policies
    ├── Automated safety
    └── Appeals
```

### Platform API Surface

```typescript
// Platform client (injected into widget runtime)
interface PlatformClient {
  // Auth
  auth: {
    getCurrentUser(): Promise<User | null>;
    signIn(provider: string): Promise<void>;
    signOut(): Promise<void>;
  };

  // Social
  social: {
    follow(userId: string): Promise<void>;
    unfollow(userId: string): Promise<void>;
    getFollowers(userId: string): Promise<User[]>;
    getFollowing(userId: string): Promise<User[]>;
    getFriends(): Promise<User[]>;
  };

  // Content
  content: {
    saveCanvas(canvasId: string, data: SerializedCanvas): Promise<void>;
    loadCanvas(canvasId: string): Promise<SerializedCanvas>;
    listMyCanvases(): Promise<CanvasMeta[]>;
    deleteCanvas(canvasId: string): Promise<void>;
  };

  // DataSources (cross-canvas data)
  dataSources: {
    list(): Promise<DataSourceMeta[]>;
    subscribe(sourceId: string, handler: DataHandler): Unsubscribe;
    publish(name: string, data: unknown, options: PublishOptions): Promise<void>;
  };

  // Discovery
  discover: {
    search(query: string): Promise<SearchResults>;
    getTrending(): Promise<CanvasMeta[]>;
    getFeed(): Promise<FeedItem[]>;
  };

  // Real-time
  realtime: {
    subscribe(channel: string, handler: EventHandler): Unsubscribe;
    publish(channel: string, event: Event): void;
    getPresence(canvasId: string): Promise<Presence[]>;
  };

  // Messaging
  messages: {
    sendDM(userId: string, content: string): Promise<void>;
    getDMs(userId: string): Promise<Message[]>;
    subscribeToMessages(handler: MessageHandler): Unsubscribe;
  };

  // External APIs (credential-managed)
  apis: {
    call(apiName: string, endpoint: string, payload: unknown): Promise<unknown>;
    hasCredential(apiName: string): boolean;
  };
}
```

---

## 7. Engine Core Design

### What Engine Provides

```
Engine Core
├── NodeManager
│   ├── CRUD for all node types (including canvas)
│   ├── Parent/child operations
│   ├── Hierarchy traversal
│   ├── Transform management
│   └── State management
│
├── CanvasManager
│   ├── Active canvas tracking
│   ├── Canvas navigation (enter/exit)
│   ├── Serialization
│   └── Canvas-specific operations
│
├── EventBus (ONE, canonical)
│   ├── Publish / Subscribe
│   ├── Event routing through hierarchy
│   ├── Bubbling and capturing
│   └── Debug logging
│
├── PortSystem
│   ├── Port type registry
│   ├── Connection validation
│   ├── Cross-canvas routing
│   ├── Data flow
│   └── Compatibility checking
│
├── CapabilitySystem
│   ├── Permission declarations
│   ├── Runtime checks
│   └── Sandbox enforcement
│
├── WidgetRuntime
│   ├── Widget instantiation
│   ├── Lifecycle management
│   ├── Sandbox isolation
│   └── Hot reload
│
├── RenderEngine
│   ├── Hierarchy traversal
│   ├── Transform composition
│   ├── Canvas viewport management
│   ├── Visibility culling
│   └── Z-index sorting
│
└── PersistenceEngine
    ├── Serialize hierarchy (including nested canvases)
    ├── Deserialize hierarchy
    ├── State hydration
    └── Migration support
```

### Engine API Surface

```typescript
interface EngineAPI {
  // Nodes (unified API for all node types including canvas)
  nodes: {
    create(kind: NodeKind, parentId: string, options?: NodeOptions): Node;
    delete(nodeId: string): void;
    move(nodeId: string, newParentId: string, index?: number): void;
    getNode(nodeId: string): Node | null;
    getChildren(nodeId: string): Node[];
    getParent(nodeId: string): Node | null;
    getAncestor(nodeId: string, kind: NodeKind): Node | null;
    getDescendants(nodeId: string, kind?: NodeKind): Node[];
    query(predicate: (node: Node) => boolean): Node[];
  };

  // Canvas-specific operations
  canvas: {
    getActive(): CanvasNode;
    getRoot(): CanvasNode;
    enter(canvasNodeId: string): void;
    exit(): void;
    getPath(): CanvasNode[];
    serialize(canvasId?: string): SerializedCanvas;
    load(data: SerializedCanvas, parentId?: string): CanvasNode;
  };

  // Transform
  transform: {
    setPosition(nodeId: string, x: number, y: number): void;
    setSize(nodeId: string, width: number, height: number): void;
    setRotation(nodeId: string, degrees: number): void;
    getLocalTransform(nodeId: string): Transform;
    getWorldTransform(nodeId: string): WorldTransform;
  };

  // State (works for any node, including canvas)
  state: {
    get<T>(nodeId: string, key: string): T | undefined;
    set<T>(nodeId: string, key: string, value: T): void;
    patch(nodeId: string, partial: Record<string, unknown>): void;
    subscribe(nodeId: string, handler: StateHandler): Unsubscribe;
    subscribeKey(nodeId: string, key: string, handler: ValueHandler): Unsubscribe;
  };

  // Events
  events: {
    emit(event: EngineEvent): void;
    on(type: string, handler: EventHandler): Unsubscribe;
    onNode(nodeId: string, type: string, handler: EventHandler): Unsubscribe;
  };

  // Ports (supports cross-canvas connections)
  ports: {
    connect(fromNode: string, fromPort: string, toNode: string, toPort: string): Connection;
    disconnect(connectionId: string): void;
    getConnections(nodeId: string): Connection[];
    getConnectionsToCanvas(canvasId: string): Connection[];  // Cross-canvas
    send(nodeId: string, portId: string, data: unknown): void;
    canConnect(fromNode: string, fromPort: string, toNode: string, toPort: string): boolean;
  };
}
```

### Engine Events

```typescript
type EngineEvent =
  // Hierarchy
  | { type: 'node:created'; nodeId: string; kind: NodeKind; parentId: string }
  | { type: 'node:deleted'; nodeId: string; kind: NodeKind }
  | { type: 'node:moved'; nodeId: string; oldParent: string; newParent: string }
  | { type: 'node:reordered'; nodeId: string; newIndex: number }

  // Transform
  | { type: 'transform:changed'; nodeId: string; transform: Transform }

  // State (includes canvas state changes)
  | { type: 'state:changed'; nodeId: string; key: string; value: unknown; oldValue: unknown }

  // Ports
  | { type: 'port:connected'; connectionId: string; from: PortRef; to: PortRef }
  | { type: 'port:disconnected'; connectionId: string }
  | { type: 'port:data'; nodeId: string; portId: string; data: unknown }

  // Lifecycle
  | { type: 'widget:mounted'; nodeId: string }
  | { type: 'widget:unmounted'; nodeId: string }

  // Canvas-specific
  | { type: 'canvas:entered'; canvasId: string; previousCanvasId: string }
  | { type: 'canvas:exited'; canvasId: string; newCanvasId: string }
  | { type: 'canvas:saved'; canvasId: string }
  | { type: 'canvas:loaded'; canvasId: string };
```

---

## 8. Widget Layer Design

### Widget Definition

```typescript
interface WidgetDefinition {
  // Identity
  id: string;                    // Unique widget type ID
  name: string;
  version: string;
  author: string;

  // Classification (7-category system)
  category: WidgetCategory;      // Primary: display, create, data, logic, layout, connect, world
  secondaryCategory?: WidgetCategory;
  tags: string[];                // Max 10, for search

  // Capabilities
  capabilities: {
    // Interaction
    draggable: boolean;
    resizable: boolean;
    rotatable?: boolean;

    // Content
    createsContent?: boolean;
    editsContent?: boolean;
    playsMedia?: boolean;

    // Data
    persistent?: boolean;
    queryable?: boolean;
    emitsEvents?: boolean;

    // Canvas interaction
    canModifyCanvas?: boolean;   // Can alter parent canvas properties
    canCreateNodes?: boolean;    // Can create child nodes
    canNavigate?: boolean;       // Can trigger canvas navigation

    // Runtime
    realtime?: boolean;
    aiPowered?: boolean;
    requiresAuth?: boolean;

    // Platform
    supports2d?: boolean;
    supports3d?: boolean;
  };

  // Ports
  inputs: PortDefinition[];
  outputs: PortDefinition[];

  // Slots (for containers)
  slots?: SlotDefinition[];

  // Required APIs
  requiredAPIs?: string[];
  optionalAPIs?: string[];

  // Default state
  defaultState: Record<string, unknown>;

  // Render
  component: React.ComponentType<WidgetProps>;
}
```

### Widget Categories (Final)

```typescript
type WidgetCategory =
  | 'display'   // Shows or plays content (galleries, players, viewers)
  | 'create'    // Makes or edits content (editors, generators, input forms)
  | 'data'      // Stores, browses, or queries (databases, file browsers, search)
  | 'logic'     // Controls or automates (filters, triggers, state machines)
  | 'layout'    // Organizes other widgets (containers, grids, tabs)
  | 'connect'   // Bridges external sources (API connectors, embeds, imports)
  | 'world';    // Affects canvas/environment (backgrounds, physics, audio zones)
```

### Built-in Widget Categories

```
Built-in Widgets (ship with engine)
├── Core Layout
│   ├── Container (generic slot container)
│   ├── Grid (spatial layout)
│   ├── Tabs (tabbed container)
│   └── Stack (vertical/horizontal layout)
│
├── Core Display
│   ├── Text (rich text display)
│   ├── Image (image display)
│   └── Embed (iframe wrapper)
│
├── Core Create
│   ├── TextInput (text editor)
│   └── ImageUpload (file upload)
│
├── Core World
│   ├── BackgroundController (sets canvas background)
│   ├── ThemeSwitcher (changes canvas theme)
│   └── ViewportController (zoom/pan controls)
│
└── Core Logic
    └── EventLogger (debug widget)

Social Widgets (platform-integrated, built-in)
├── ProfileCard
├── FollowButton
├── FeedWidget
├── CommentsWidget
├── NotificationsWidget
├── DMWidget
└── ShareButton

Marketplace Widgets (user-created, installable)
├── ... unlimited variety ...
```

---

## 9. Social System Design

### Social as Canvases + Widgets

The insight: **social features are views into shared platform data, rendered as widgets on canvases.**

```
User Profile = Public Canvas (node)
├── ProfileHeader widget
│   └── Data from: platform.auth.getCurrentUser()
├── BioWidget
│   └── Data from: platform.content.getUserBio()
├── FollowButton widget
│   └── Action: platform.social.follow()
├── PostFeed widget
│   └── Data from: platform.discover.getUserPosts()
│   └── Subscribe: platform.realtime.subscribe('user:posts')
└── CanvasGallery widget
    └── Data from: platform.content.getUserCanvases()

Home Feed = Personal Canvas (node)
├── FeedWidget
│   └── Data from: platform.discover.getFeed()
│   └── Subscribe: platform.realtime.subscribe('feed')
├── StoriesWidget
│   └── Data from: platform.discover.getStories()
├── NotificationsWidget
│   └── Data from: platform.notifications.getRecent()
│   └── Subscribe: platform.realtime.subscribe('notifications')
└── SuggestedWidget
    └── Data from: platform.discover.getSuggested()
```

### Social Graph in Platform

```typescript
// Platform handles all relationship logic
interface SocialGraphService {
  // Relationships
  follow(userId: string): Promise<void>;
  unfollow(userId: string): Promise<void>;
  sendFriendRequest(userId: string): Promise<void>;
  acceptFriendRequest(requestId: string): Promise<void>;
  block(userId: string): Promise<void>;

  // Queries
  getFollowers(userId: string, pagination?: Pagination): Promise<User[]>;
  getFollowing(userId: string, pagination?: Pagination): Promise<User[]>;
  getFriends(pagination?: Pagination): Promise<User[]>;
  getRelationship(userId: string): Promise<Relationship>;

  // Real-time
  onRelationshipChange(handler: (change: RelationshipChange) => void): Unsubscribe;
}
```

### Feed Algorithm

```typescript
// Platform computes feed, widgets just display
interface FeedService {
  // Get personalized feed
  getFeed(options?: FeedOptions): Promise<FeedItem[]>;

  // Real-time updates
  subscribeFeed(handler: (item: FeedItem) => void): Unsubscribe;

  // Interactions
  like(itemId: string): Promise<void>;
  comment(itemId: string, content: string): Promise<void>;
  share(itemId: string): Promise<void>;
  report(itemId: string, reason: string): Promise<void>;
}

interface FeedItem {
  id: string;
  type: 'canvas' | 'widget' | 'activity';
  authorId: string;
  content: CanvasMeta | WidgetMeta | ActivityMeta;
  timestamp: number;
  likes: number;
  comments: number;
  hasLiked: boolean;
}
```

---

## 10. Multi-User & Collaboration

### Collaboration Model

```
Solo Mode:
  User → Canvas → Local changes → Save to Platform

Async Collaboration:
  User A → Canvas → Save
  User B → Load → Edit → Save
  Conflict? → Last-write-wins + Version history

Real-time Collaboration:
  User A ──┐
           ├──▶ Sync Layer ──▶ Canonical State ──▶ All Users
  User B ──┘

  Uses: CRDT for conflict-free merging
```

### Presence System

```typescript
interface PresenceService {
  // Join/leave canvas
  join(canvasId: string): Promise<void>;
  leave(canvasId: string): Promise<void>;

  // Cursor/selection sync
  updateCursor(canvasId: string, position: Position): void;
  updateSelection(canvasId: string, nodeIds: string[]): void;

  // Nested canvas awareness
  updateActiveCanvas(canvasId: string): void;

  // Get others
  getPresence(canvasId: string): Promise<Presence[]>;
  onPresenceChange(canvasId: string, handler: PresenceHandler): Unsubscribe;
}

interface Presence {
  userId: string;
  userName: string;
  avatar: string;
  cursor?: Position;
  selection?: string[];
  activeCanvasId: string;  // Which nested canvas they're in
  color: string;  // Assigned color for this session
  lastActive: number;
}
```

### Permission Model

```typescript
interface CanvasPermissions {
  owner: string;                    // User ID
  visibility: 'private' | 'unlisted' | 'public';

  collaborators: {
    [userId: string]: 'view' | 'comment' | 'edit' | 'admin';
  };

  // Node-level overrides (optional, applies to nested canvases too)
  nodePermissions?: {
    [nodeId: string]: {
      [userId: string]: 'view' | 'edit' | 'none';
    };
  };
}
```

### Sync Protocol

```typescript
// CRDT-based sync for real-time collaboration
interface SyncService {
  // Connect to canvas sync session (includes nested canvases)
  connect(rootCanvasId: string): SyncSession;

  // Local changes
  applyLocal(operation: Operation): void;

  // Remote changes
  onRemote(handler: (operation: Operation) => void): Unsubscribe;

  // Conflict resolution (automatic with CRDT)
  // No manual merge needed
}

type Operation =
  | { type: 'node:create'; node: Node }
  | { type: 'node:delete'; nodeId: string }
  | { type: 'node:move'; nodeId: string; parentId: string; index: number }
  | { type: 'transform:set'; nodeId: string; transform: Partial<Transform> }
  | { type: 'state:set'; nodeId: string; key: string; value: unknown }
  | { type: 'port:connect'; from: PortRef; to: PortRef }
  | { type: 'port:disconnect'; connectionId: string };
```

---

## 11. API Credentials System

### The Problem

Widgets need to call external APIs (OpenAI, Spotify, Notion, etc.), but:
- Credentials can't be baked into widgets (security risk)
- Can't share/sell widgets without exposing keys
- Users should control their own credentials

### The Solution

```
User Settings (Platform)
├── API Credentials
│   ├── openai: sk-xxxxx (encrypted)
│   ├── spotify: token (encrypted)
│   ├── notion: integration-key (encrypted)
│   └── [custom]: { name, key } (encrypted)
```

```
Widget Manifest
├── requiredAPIs: ['openai']
├── optionalAPIs: ['spotify']
```

```
Runtime Flow
1. Widget calls: runtime.apis.call('openai', '/chat/completions', payload)
2. Runtime checks: Does user have 'openai' credential?
3. If yes: Inject credential, make request, return response
4. If no: Throw 'API_CREDENTIAL_MISSING' error
5. Widget never sees raw credential
```

### Credential Management UI

```
User Settings > API Credentials

┌─────────────────────────────────────────────────────────────┐
│ API Credentials                                    [+ Add]  │
├─────────────────────────────────────────────────────────────┤
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ 🟢 OpenAI                                               │ │
│ │ sk-xxxx...xxxx                           [Edit] [Delete]│ │
│ └─────────────────────────────────────────────────────────┘ │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ 🟢 Spotify                                              │ │
│ │ Connected as @username              [Reconnect] [Remove]│ │
│ └─────────────────────────────────────────────────────────┘ │
│ ┌─────────────────────────────────────────────────────────┐ │
│ │ ⚪ Notion                                    [Connect]  │ │
│ │ Not connected                                           │ │
│ └─────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

### Widget API Access

```typescript
// In widget code
async function generateImage(prompt: string) {
  try {
    const result = await runtime.apis.call('openai', '/images/generations', {
      prompt,
      n: 1,
      size: '512x512',
    });
    return result.data[0].url;
  } catch (error) {
    if (error.code === 'API_CREDENTIAL_MISSING') {
      // Show UI to prompt user to add OpenAI key
      showCredentialPrompt('openai');
    }
    throw error;
  }
}
```

### Security Considerations

```
1. Credentials stored encrypted in Platform database
2. Decrypted only at request time, never sent to client
3. All API calls proxied through Platform backend
4. Rate limiting per user per API
5. Audit log of all API calls
6. Users can revoke credentials anytime
7. Widgets declare required APIs upfront (transparency)
```

---

## 12. v4 Audit Plan

### Audit Scope

```
Directories to Audit:
├── src/services/     (40+ files)
├── src/hooks/        (20+ files)
├── src/types/        (15+ files)
├── src/components/   (many)
├── src/runtime/      (EventBus, etc.)
└── src/widgets/      (registry, builtins)
```

### Audit Categories

| Status | Meaning | Action |
|--------|---------|--------|
| **CORE** | Essential for engine | Keep, possibly refactor |
| **PLATFORM** | Belongs in platform layer | Keep, move to platform/ |
| **WIDGET** | Should be a widget, not engine | Move to widgets/ or delete |
| **DUPLICATE** | Redundant with another file | Merge into canonical version |
| **UNUSED** | Not imported anywhere | Delete |
| **UNCERTAIN** | Needs investigation | Research before deciding |

### Known Issues to Address

```
DUPLICATES:
├── src/runtime/EventBus.ts vs src/services/eventBus.ts
├── src/types/widgetCategory.ts vs src/widgets/registry/WidgetCategory.ts
├── Multiple grid implementations
└── Multiple state management approaches

WRONG LAYER:
├── src/hooks/useFriends.ts (should be platform)
├── src/hooks/useFollowRealtime.ts (should be platform)
├── src/hooks/useDirectMessageRealtime.ts (should be platform)
├── src/hooks/useAILearning.ts (should be widget)
├── src/services/polyHavenApi.ts (should be widget)
├── src/services/sketchfabAPI.ts (should be widget)
├── src/services/GoogleBooksService.ts (should be widget)
└── src/services/externalStickerAPIs.ts (should be widget)

NAMING:
├── Scene vs Canvas (decision: Canvas)
├── SceneGraph vs NodeManager (decision: NodeManager)
└── Multiple ways to refer to nodes
```

### Audit Deliverable

```markdown
# v4 Code Audit Results

## Summary
- Total files audited: XXX
- CORE: XX files
- PLATFORM: XX files
- WIDGET: XX files
- DUPLICATE: XX files (merge into X)
- UNUSED: XX files (delete)
- UNCERTAIN: XX files

## Detailed Inventory
| File | Status | Notes | Action |
|------|--------|-------|--------|
| src/runtime/EventBus.ts | CORE | Canonical event bus | Keep |
| src/services/eventBus.ts | DUPLICATE | Simple version | Delete, use runtime |
| ... | ... | ... | ... |
```

---

## 13. Migration Strategy

### Approach: Parallel Build

```
v4 (current)                    v5 (new)
    │                               │
    │  ┌─────────────────────────┐  │
    │  │ Extract working pieces  │  │
    │  │ into v5 architecture    │  │
    │  └─────────────────────────┘  │
    │                               │
    ▼                               ▼
[Freeze]                      [Active Dev]
```

**Not** a gradual refactor. A clean rebuild taking proven pieces from v4.

### What Transfers

```
FROM v4                           TO v5
────────────────────────────────────────────
CanvasNode concept      ──▶      Node (unified, canvas is a kind)
EventBus (runtime)      ──▶      EventBus (canonical)
Port types              ──▶      Port system
Capability flags        ──▶      Capability system
Widget manifest         ──▶      Widget definition
Supabase client         ──▶      Platform layer
React components        ──▶      Widget implementations
```

### What Gets Rebuilt

```
v4 Concept                        v5 Rebuild
────────────────────────────────────────────
SceneGraph + Canvas + Grid  ──▶   Unified node hierarchy
Canvas as container         ──▶   Canvas as node type
Multiple EventBuses         ──▶   One EventBus
State bypass stores         ──▶   State on nodes only
Social in engine            ──▶   Social as widgets
External APIs in engine     ──▶   Bridge widgets
3+ category systems         ──▶   One 7-category system
```

### Data Migration

```
v4 Canvas Data                    v5 Canvas Data
────────────────────────────────────────────
{                                 {
  id: 'canvas-1',                   id: 'canvas-1',
  widgets: [...],                   kind: 'canvas',
  grid: {...},          ──▶         state: { background, theme, ... },
  state: {...},                     childIds: [...],
  ...                               // Children include widgets AND nested canvases
}                                 }

Migration script converts v4 → v5 format
Backwards compatibility not required (clean break)
```

---

## 14. Implementation Phases

### Phase 0: Audit & Plan (1-2 weeks)

```
□ Complete v4 code audit
□ Document all duplicates
□ Identify all dead code
□ Map what transfers vs rebuilds
□ Finalize v5 architecture doc
□ Set up v5 repository structure
```

### Phase 1: Engine Core (3-4 weeks)

```
□ Implement unified Node type (canvas as a kind)
□ Implement NodeManager (CRUD, hierarchy ops for all node types)
□ Implement canvas-specific operations (enter/exit, viewport)
□ Implement single EventBus
□ Implement basic serialization (including nested canvases)
□ Implement Transform system
□ Implement State system (on nodes, including canvas state)
□ Prove: Create canvas → Add widgets → Nest canvas → Save → Load

Deliverable: Nested canvases that persist
```

### Phase 2: Widget Runtime (2-3 weeks)

```
□ Implement WidgetDefinition type
□ Implement WidgetRuntime (instantiation, lifecycle)
□ Implement basic sandbox
□ Implement canvas property access from widgets
□ Create core widgets: Container, Text, Image, BackgroundController
□ Prove: Widget changes canvas background via port connection

Deliverable: Widgets that can alter canvas properties
```

### Phase 3: Port System (2-3 weeks)

```
□ Implement PortDefinition type
□ Implement connection validation
□ Implement cross-canvas port routing
□ Implement canvas implicit ports
□ Implement data flow between ports
□ Implement connection visualization
□ Create example: DataWidget → DisplayWidget across nested canvases
□ Prove: Data flows through port connections, even across canvas boundaries

Deliverable: Connected widget pipeline with cross-canvas support
```

### Phase 4: Platform Integration (3-4 weeks)

```
□ Set up platform service layer
□ Implement AuthService
□ Implement ContentService (save/load canvas hierarchies)
□ Implement DataSourceService (published outputs, cross-user data)
□ Implement basic permissions
□ Connect engine to platform
□ Prove: Sign in → Create canvas → Save → Sign out → Sign in → Load

Deliverable: Authenticated canvas persistence with DataSources
```

### Phase 5: Basic Social (2-3 weeks)

```
□ Implement SocialGraphService
□ Create ProfileCard widget
□ Create FollowButton widget
□ Create basic FeedWidget
□ Prove: Follow user → See their public canvases in feed

Deliverable: Minimal social functionality
```

### Phase 6: Collaboration (3-4 weeks)

```
□ Implement PresenceService (with nested canvas awareness)
□ Implement SyncService (CRDT, syncs entire canvas tree)
□ Implement permission UI
□ Prove: Two users editing same canvas tree in real-time

Deliverable: Real-time collaboration on canvas hierarchies
```

### Phase 7: Polish & Launch (2-3 weeks)

```
□ API credentials system
□ Error handling & edge cases
□ Performance optimization
□ Documentation
□ Migration script for v4 users
□ Beta testing

Deliverable: v5 beta launch
```

### Total Timeline: ~18-22 weeks

```
Phase 0: ██ (2 weeks)
Phase 1: ████ (4 weeks)
Phase 2: ███ (3 weeks)
Phase 3: ███ (3 weeks)
Phase 4: ████ (4 weeks)
Phase 5: ███ (3 weeks)
Phase 6: ████ (4 weeks)
Phase 7: ███ (3 weeks)
         ────────────────
         ~22 weeks / ~5 months
```

---

## 15. Success Criteria

### Phase 1 Success: "Canvas is a Node"

```
✓ Create empty canvas (as a node)
✓ Add widget nodes to canvas
✓ Create nested canvas (canvas inside canvas)
✓ Navigate into nested canvas
✓ Navigate back to parent canvas
✓ Move nodes between canvases
✓ Delete canvas node (and all children)
✓ Serialize entire hierarchy including nested canvases
✓ Deserialize and reconstruct
✓ All state lives on nodes (including canvas state)
```

### Phase 2 Success: "Widgets Control Canvas"

```
✓ Widget can read canvas state (background, theme, etc.)
✓ Widget can write canvas state
✓ Port connection from widget to canvas implicit input works
✓ Canvas state change triggers re-render
✓ Widgets work correctly in nested canvases
```

### Phase 3 Success: "Lego Snaps Across Canvases"

```
✓ Widgets have typed input/output ports
✓ Can connect compatible ports
✓ Cannot connect incompatible ports
✓ Data flows through connections
✓ Connections can cross canvas boundaries
✓ Connections persist with canvas hierarchy
✓ Visual indication of connections (including cross-canvas)
```

### Phase 5 Success: "It's Social"

```
✓ User profiles are canvases (nodes)
✓ Can follow other users
✓ Feed shows followed users' canvases
✓ Can comment on public canvases
✓ Social widgets work on any canvas
✓ DataSources work for cross-user data
```

### Phase 6 Success: "Real-Time"

```
✓ Two users see same canvas hierarchy
✓ Changes sync in <100ms
✓ See other user's cursor
✓ Presence shows which nested canvas each user is in
✓ No conflicts or data loss
✓ Graceful offline handling
```

### v5 Launch Success

```
✓ User can create account
✓ User can create canvas (as a node)
✓ User can nest canvases
✓ User can add widgets from library
✓ User can connect widgets (including cross-canvas)
✓ User can connect widgets to canvas properties
✓ User can save and reload entire hierarchy
✓ User can share publicly or with friends
✓ User can collaborate in real-time
✓ User can browse and follow others
✓ All v4 essential features working
✓ Performance: <16ms frame time
✓ Bundle size: <500kb initial load
```

---

## Appendix: v4 Problem Inventory

### Architectural Issues

| Issue | Description | Impact |
|-------|-------------|--------|
| Hierarchy bypass | Widgets can exist outside SceneGraph | State fragmentation |
| Canvas not a node | Canvas is special, can't nest or control | Limited composition |
| Multiple EventBuses | runtime vs services | Unclear event routing |
| Multiple grids | Grid, TileMap, Canvas positioning | Confused spatial model |
| Multiple categories | types/widgetCategory vs widgets/registry | Classification chaos |
| Social in engine | useFriends, useFollowRealtime in core | Bloated engine |
| External APIs in engine | polyHaven, Sketchfab as services | Wrong abstraction level |

### Code Debt

| Area | Files | Notes |
|------|-------|-------|
| Services | 40+ | Many appear unused or duplicated |
| Hooks | 20+ | Mix of engine and product surface |
| Types | 15+ | Some overlap, some unused |
| Components | Many | Need audit for usage |

### Naming Confusion

| Concept | Names Used | Decision |
|---------|------------|----------|
| Root container | Canvas, Scene | **Canvas** (as a node type) |
| Node types | Widget, Entity, Item | **Node** (with `kind` property) |
| Event system | EventBus, eventBus | **EventBus (runtime)** |
| Categories | 7-category, 3-axis, 10-legacy | **7-category** |

---

## Document History

| Date | Author | Changes |
|------|--------|---------|
| 2026-01-30 | Architecture Review | Initial v5 plan |
| 2026-01-30 | Architecture Review | Added "Canvas as Node" model, cross-canvas communication, nested canvases |

---

*This is a living document. Update as decisions are made and phases complete.*
