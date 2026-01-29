# StickerNest V4 - Architecture Reference

**Version**: 4.0
**Status**: Production
**Last Updated**: 2026-01-29

StickerNest is an AI-native, user-extensible runtime engine for hosting interactive 2D, 3D, audio, and video widgets inside customizable canvases. It supports sandboxed widgets, visual pipelines, real-time collaboration, and parallel 2D/3D rendering.

---

## 1. System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        CLIENT (React)                          │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────────┐│
│  │ 2D Canvas│  │ 3D Canvas│  │ Widgets  │  │ Pipeline Builder ││
│  │  (DOM)   │  │ (WebGL)  │  │(Sandboxed│  │                  ││
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────────┬─────────┘│
│       │             │             │                  │          │
│  ┌────┴─────────────┴─────────────┴──────────────────┴─────┐   │
│  │                    EventBus + Zustand Stores            │   │
│  └─────────────────────────┬───────────────────────────────┘   │
└────────────────────────────┼───────────────────────────────────┘
                             │ WebSocket / REST
┌────────────────────────────┼───────────────────────────────────┐
│                      SERVER (Express)                          │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────────┐│
│  │   Auth   │  │  Canvas  │  │ Widgets  │  │   Collaboration  ││
│  │ Service  │  │ Service  │  │ Service  │  │     Service      ││
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────────┬─────────┘│
│       └─────────────┴─────────────┴──────────────────┘         │
│                             │                                   │
│  ┌──────────────────────────┴─────────────────────────────┐    │
│  │            PostgreSQL (Prisma) + Supabase Storage      │    │
│  └────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────┘
```

---

## 2. Core Subsystems

### 2.1 Widget Runtime (`/src/runtime/`)

Widgets execute in secure iframe sandboxes with structured communication:

| Component | Purpose |
|-----------|---------|
| `WidgetLoader` | Loads manifests, detects widget types, creates sandbox hosts |
| `WidgetSandboxHost` | Creates iframe containers, manages postMessage protocol |
| `EventBus` | Pub/Sub event distribution with type-based routing |
| `PipelineRuntime` | Connects widget outputs to inputs, enforces type compatibility |

**Widget Lifecycle States**: `uninitialized → loading → ready → running → paused → destroyed`

### 2.2 State Management (`/src/state/`)

40+ Zustand stores organized by domain:

| Store | Responsibility |
|-------|----------------|
| `useCanvasStore` | Widget instances, selections, viewport, history |
| `useCanvasEntityStore` | Canvas entities (images, vectors, text, 3D objects) |
| `useSpatialModeStore` | 3D view mode and spatial rendering state |
| `useLibraryStore` | Widget catalog and marketplace items |
| `usePipelineStore` | Pipeline definitions and connections |

### 2.3 Canvas System (`/src/canvas/`, `/src/components/spatial/`)

**Parallel Rendering Architecture:**
- **2D Canvas (DOM)**: CSS transforms for widget positioning, drag/resize/rotate
- **3D Canvas (WebGL)**: React Three Fiber for spatial environments, physics, XR

Both renderers read from shared Zustand stores - changes sync automatically.

### 2.4 Backend (`/server/`)

Express.js API with service layer pattern:

| Route | Service |
|-------|---------|
| `/api/auth` | JWT authentication, OAuth providers |
| `/api/canvas` | Canvas CRUD, collaboration rooms |
| `/api/widgets` | Widget registration, marketplace |
| `/api/pipelines` | Pipeline persistence, execution |
| `/ws` | Real-time collaboration via WebSocket |

---

## 3. Widget Protocol (v3.0)

### 3.1 Manifest Schema

```typescript
interface WidgetManifest {
  id: string;
  name: string;
  version: string;
  kind: '2d' | '3d' | 'audio' | 'video' | 'hybrid';
  entry: string;                    // HTML entry point
  inputs: PortDefinition[];         // Pipeline input ports
  outputs: PortDefinition[];        // Pipeline output ports
  capabilities: {
    draggable: boolean;
    resizable: boolean;
    rotatable?: boolean;
  };
  permissions?: string[];           // Required capabilities
}
```

### 3.2 Communication Messages

**Parent → Widget**: `INIT`, `EVENT`, `STATE_UPDATE`, `DESTROY`, `RESIZE`, `CAPABILITY`
**Widget → Parent**: `READY`, `EVENT`, `STATE_PATCH`, `OUTPUT`, `CAPABILITY_REQUEST`

### 3.3 Widget API

```typescript
interface WidgetAPI {
  // Events
  emit(type: string, payload: any): void;
  on(type: string, handler: Function): () => void;

  // State
  getState(): Record<string, any>;
  setState(patch: Record<string, any>): void;

  // Pipeline
  emitOutput(port: string, value: any): void;
  onInput(port: string, handler: Function): void;

  // Canvas
  requestMove(x: number, y: number): void;
  requestResize(width: number, height: number): void;
}
```

---

## 4. Pipeline System

Pipelines connect widget outputs to inputs via a visual editor:

```
┌──────────┐    connection    ┌──────────┐
│ Widget A │ ─────────────────▶ Widget B │
│ output:  │                  │ input:   │
│ "value"  │                  │ "data"   │
└──────────┘                  └──────────┘
```

**Runtime Flow:**
1. Widget emits output via `emitOutput(port, value)`
2. `PipelineRuntime` finds connections from that port
3. Connected widgets receive via `onInput(port, handler)`

---

## 5. Security Model

### 5.1 Widget Sandboxing

- Widgets run in `<iframe sandbox="...">`
- Communication only via `postMessage`
- Capability-based permission system
- Network requests proxied through host

### 5.2 Permission Levels

| Permission | Access |
|------------|--------|
| `storage` | localStorage/IndexedDB scoped to widget |
| `network` | Fetch with timeout and CORS restrictions |
| `canvas` | Read canvas state (zoom, mode, theme) |
| `notifications` | Show toast notifications |

---

## 6. Data Models

### 6.1 Core Entities

```
User ──┬── Canvas ──┬── WidgetInstance
       │            └── Pipeline
       ├── Asset
       └── Collection
```

### 6.2 Database Schema (Prisma)

Key tables: `users`, `canvases`, `widget_instances`, `pipelines`, `pipeline_connections`, `assets`, `activities`

---

## 7. Real-time Collaboration

WebSocket-based collaboration with:
- Canvas room isolation
- User presence with color indicators
- Rate limiting (30 msgs/sec per user)
- Heartbeat for connection health
- Origin validation

---

## 8. Technology Stack

| Layer | Technologies |
|-------|--------------|
| Frontend | React 18, TypeScript, Zustand, Vite, TailwindCSS |
| 3D/XR | Three.js, React Three Fiber, @react-three/xr |
| Backend | Express.js, Prisma, PostgreSQL, Redis |
| Storage | Supabase (auth, storage, realtime) |
| Deployment | Vercel, Docker, GitHub Actions |

---

## 9. Directory Structure

```
/src
  /runtime       # Widget sandbox, loader, EventBus, pipelines
  /state         # Zustand stores (40+)
  /canvas        # 2D canvas rendering
  /components
    /spatial     # 3D environments and WebGL
    /ui          # Shared UI components
  /widgets
    /builtin     # 100+ built-in widgets
  /pipelines     # Pipeline builder UI
  /services      # API clients
  /types         # TypeScript definitions

/server
  /routes        # API endpoints
  /services      # Business logic
  /websocket     # Real-time collaboration
  /middleware    # Auth, rate limiting

/prisma          # Database schema
/supabase        # Migrations
/public          # Static assets
```

---

## 10. Key Design Decisions

1. **Widgets are sandboxed by default** - Security over convenience
2. **Parallel 2D/3D rendering** - DOM for speed, WebGL for immersion
3. **Event-driven architecture** - Loose coupling via EventBus
4. **Visual pipelines** - No-code widget connections
5. **Capability-based permissions** - Explicit opt-in for features
6. **Zustand over Redux** - Simpler, modular state management

---

## References

- Widget Protocol: `/docs/WIDGET-PROTOCOL-SPEC.md`
- Pipeline Guide: `/Docs/WIDGET-CONNECTIONS-GUIDE.md`
- Runtime Internals: `/Docs/RUNTIME_ARCHITECTURE.md`
- Skills Reference: `/.claude/skills/`
