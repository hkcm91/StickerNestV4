# StickerNest Widget Lab - Architecture Design

## Overview

The Widget Lab is a comprehensive development environment for creating, testing, and debugging widgets in StickerNest. It provides visual tools for understanding widget internals, testing data flows, and ensuring protocol compliance before widgets are deployed to canvases.

## Core Components

### 1. Enhanced Outliner (Left Panel)

The Outliner provides a hierarchical tree view of all canvas items and systems.

**Structure:**
```
Canvas: CozyRoom.canvas
├── Background
├── Sticker: Cat
│   ├── State
│   └── Behaviors
├── Sticker: Calendar
│   ├── Widget
│   └── Data
└── Systems
    ├── EventBus [status]
    ├── DataStore [status]
    └── Runtime [status]
```

**Features:**
- Extends existing `HierarchyPanel` with system monitoring
- Real-time status indicators (green/yellow/red)
- Drag-drop reordering with parent-child relationships
- Search/filter functionality
- Context menus for common operations
- "Add New" quick actions

### 2. Node Graph View (Center Panel - Hierarchy Mode)

A visual node-based representation of widget internals showing data flow.

**Node Types:**
- **Canvas Node**: Root container showing canvas name
- **Widget Node**: Contains sub-sections for internals
- **State Node**: Shows state fields with values and validation
- **Bindings Node**: Shows data binding connections
- **Events Node**: Shows event subscriptions and emissions
- **Outputs Node**: Shows connections to EventBus, DataStore, Runtime

**Visual Features:**
- Connection lines with animated data flow indicators
- Validation status badges (warning/error triangles)
- Collapsible sections within nodes
- Mini-map for navigation
- Zoom controls and pan

**Data Flow Visualization:**
```
State Field → Binding → Display Property
     ↓
Validation → Error Badge
```

### 3. Inspector Panel (Right Panel)

Tabbed property editor for selected items.

**Tabs:**
- **UI Layer**: Visual properties (position, size, opacity, etc.)
- **State**: State field values with inline validation
- **Bindings**: Data binding configuration
- **Outputs**: External connections

**Features:**
- Inline error messages with suggestions
- Date picker, color picker, enum dropdowns
- Validation in real-time
- Debug Mode toggle
- Event history per-field

### 4. Preview Canvas (Center Panel - Runtime Mode)

A sandboxed 2D/3D canvas for testing widgets in isolation.

**Modes:**
- **Edit Mode**: Design and configure
- **Preview Mode**: Runtime simulation
- **Debug Mode**: Overlay with connection visualization

**Features:**
- Toggle between 2D and 3D views
- Floating error badges on widgets
- Debug console at bottom
- Timeline scrubber for state history
- Play/pause/step controls
- Canvas background customization

### 5. Debug Console

Bottom panel for real-time debugging information.

**Sections:**
- **Log Stream**: Real-time event/error log
- **Timeline**: Visual timeline of events with playback
- **Inspector**: Quick access to current selection state

**Features:**
- Filter by severity (info/warning/error)
- Filter by widget
- Click to jump to source
- Export debug session

### 6. AI Assistant Integration

Context-aware AI that understands the current hierarchy and can generate widgets.

**Capabilities:**
- Generate widget from description
- Plan multi-widget pipelines
- Suggest fixes for validation errors
- Explain data flow
- Auto-wire connections

## Data Models

### LabSession Extended

```typescript
interface WidgetLabSession extends LabSession {
  // Existing fields from LabSession

  // New Lab-specific fields
  view: 'hierarchy' | 'preview';
  debugMode: boolean;
  selectedNodeIds: string[];
  expandedNodeIds: string[];

  // Node graph state
  nodeGraph: {
    zoom: number;
    pan: { x: number; y: number };
    layout: 'auto' | 'manual';
    nodePositions?: Map<string, { x: number; y: number }>;
  };

  // Timeline state
  timeline: {
    recording: boolean;
    playing: boolean;
    currentTime: number;
    events: TimelineEvent[];
  };

  // Systems status
  systems: {
    eventBus: SystemStatus;
    dataStore: SystemStatus;
    runtime: SystemStatus;
  };
}

type SystemStatus = 'active' | 'idle' | 'error' | 'disconnected';
```

### Node Graph Types

```typescript
interface LabGraphNode {
  id: string;
  type: 'canvas' | 'widget' | 'state' | 'bindings' | 'events' | 'outputs' | 'system';
  label: string;
  position: { x: number; y: number };
  data: LabGraphNodeData;
  children?: LabGraphNode[];
  expanded: boolean;
  validationStatus: 'valid' | 'warning' | 'error';
}

interface LabGraphConnection {
  id: string;
  sourceNodeId: string;
  sourcePortId: string;
  targetNodeId: string;
  targetPortId: string;
  type: 'binding' | 'event' | 'output';
  active: boolean;
  dataFlow?: 'flowing' | 'idle' | 'error';
}
```

### Inspector Types

```typescript
interface InspectorTab {
  id: string;
  label: string;
  icon: string;
  component: React.ComponentType<InspectorTabProps>;
}

interface InspectorField {
  name: string;
  label: string;
  type: FieldType;
  value: unknown;
  validation?: ValidationResult;
  bindings?: string[];
  events?: string[];
}
```

## Component Hierarchy

```
WidgetLabPage
├── LabHeader
│   ├── ViewToggle (Hierarchy | Preview)
│   ├── DebugModeToggle
│   └── SessionControls
├── LabMainArea
│   ├── Outliner (Left)
│   │   ├── CanvasTree
│   │   └── SystemsPanel
│   ├── CenterPanel
│   │   ├── NodeGraphView (when hierarchy)
│   │   └── PreviewCanvas (when preview)
│   └── Inspector (Right)
│       └── InspectorTabs
└── DebugConsole (Bottom)
    ├── LogStream
    ├── Timeline
    └── QuickInspector
```

## Integration Points

### With Existing Systems

1. **WidgetLabService**: Already handles generation, extend for testing
2. **EventBus**: Subscribe for real-time event monitoring
3. **WidgetDebugService**: Leverage for connection tracking
4. **TransformService**: Use for hierarchy relationships
5. **CanvasStore**: Sync selection and state

### New Services Required

1. **LabSessionManager**: Manage lab sessions with persistence
2. **NodeGraphService**: Layout and interaction for node graph
3. **TimelineService**: Record and playback state changes
4. **ValidationService**: Extended validation with lab-specific rules

## User Flows

### 1. Testing an Existing Widget

1. Open Widget Lab
2. Select canvas from dropdown
3. Select widget in Outliner
4. View internals in Node Graph
5. Toggle to Preview Mode
6. Test interactions
7. Review Debug Console for issues

### 2. Creating a New Widget

1. Open Widget Lab
2. Click "Add New" → "Generate Widget"
3. Describe widget to AI
4. Review generated draft in Preview
5. Inspect State/Bindings/Events
6. Fix validation errors
7. Confirm and save

### 3. Debugging Data Flow

1. Select widget with issues
2. Enable Debug Mode
3. View connections in Node Graph
4. Trace data flow (animated)
5. Click connection to inspect
6. Review Timeline for event history
7. Identify and fix binding issues

## Performance Considerations

- Node Graph uses virtualization for large hierarchies
- Timeline uses circular buffer (max 1000 events)
- Preview Canvas runs in isolated iframe
- Debounced updates for real-time monitoring
- Lazy loading of widget internals

## Future Enhancements

- Collaborative lab sessions (multi-user)
- Widget version diffing
- Automated test generation
- Performance profiling
- Export/import lab sessions
- Widget marketplace integration
