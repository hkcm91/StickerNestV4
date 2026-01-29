# StickerNest v4 - Hierarchy & Slot UX Design

> **Version:** 1.0.0
> **Status:** Design Specification
> **Principle:** Make wrong actions impossible, make right actions obvious.

---

## Design Philosophy

### The Bolt Principle
> "Compatible ports highlight, incompatible ports dim. You **cannot create** a connection to a non-highlighted port."

This is the foundation of our UX. Users should never encounter errors - we prevent them through visual design.

### The Scratch Metaphor
> "If it snaps, it works."

Connections should feel physical. When a widget snaps into a slot, users know it's valid without needing to understand types.

### The Progressive Disclosure Rule
> "Show only what's needed now. Reveal more when asked."

Don't overwhelm non-coders with options. Show compatible widgets, hide incompatible ones.

---

## User Journey: Building a Character

Let's walk through how a non-coder builds a game character:

### Step 1: Add a Character Widget

**User Action:** Drags "Character" from widget library to canvas

**System Response:**
1. Widget spawns with `sn-widget-spawn` animation (scale 0.8→1, 400ms)
2. Widget is selected, showing selection glow
3. **Slot indicators appear** - empty circles on edges showing available slots
4. Hierarchy panel shows new node

**Visual Design:**
```
┌─────────────────────────────────┐
│     🎭 Character                │
│                                 │
│  ○──────────────────────────○   │  ← Empty input slots (outlined)
│  │                          │   │
│  │     [No Visual]          │   │  ← Placeholder when slot empty
│  │                          │   │
│  ○──────────────────────────○   │
│                                 │
│     ●───────────●───────────●   │  ← Output slots (filled)
└─────────────────────────────────┘
```

### Step 2: User Notices Empty "Visual" Slot

**Affordance:**
- Empty input slots show pulsing outline (subtle, 2s animation)
- Tooltip on hover: "Connect a Sprite or Model to show this character"
- Slot has a **+** icon that invites clicking

**User Action:** Clicks the empty "visual" slot

### Step 3: Compatible Widget Picker Opens

**System Response:**
1. Contextual picker panel slides in (250ms spring animation)
2. Shows ONLY compatible widgets (Sprites, Models)
3. Incompatible widgets are hidden, not dimmed (cleaner for non-coders)
4. Current canvas widgets with compatible outputs shown first
5. Library widgets shown second

**Visual Design:**
```
┌─────────────────────────────────────┐
│  Connect to "Visual" slot           │
│  ─────────────────────────────────  │
│                                     │
│  📍 ON THIS CANVAS                  │
│  (none yet)                         │
│                                     │
│  📚 FROM LIBRARY                    │
│  ┌─────────┐ ┌─────────┐ ┌───────┐  │
│  │ 🖼️      │ │ 📦      │ │ 🎨    │  │
│  │ Sprite  │ │ 3D Model│ │ Anim  │  │
│  │         │ │         │ │ Sprite│  │
│  └─────────┘ └─────────┘ └───────┘  │
│                                     │
│  [Search widgets...]                │
└─────────────────────────────────────┘
```

### Step 4: User Selects a Sprite

**User Action:** Clicks "Sprite" widget

**System Response:**
1. Sprite widget is created as **child** of Character
2. Connection wire animates from Sprite output → Character visual input
3. Character immediately shows the sprite visual
4. Success feedback: Brief green glow on the connection
5. Picker closes with exit animation

**After Connection:**
```
┌─────────────────────────────────┐
│     🎭 Character                │
│                                 │
│  ●──────────────────────────○   │  ← "visual" now filled (solid dot)
│  │                          │   │
│  │     [Sprite Visible]     │   │  ← Actually showing sprite
│  │                          │   │
│  ○──────────────────────────○   │
│                                 │
│     ●───────────●───────────●   │
└─────────────────────────────────┘

Hierarchy:
├── Character
│   └── Sprite ─────connection───→ Character.visual
```

### Step 5: User Fills More Slots

Repeat for AI, Stats, Inventory...

---

## Interaction Patterns

### Pattern 1: Click-to-Connect (Primary for Non-Coders)

**Trigger:** User clicks an empty input slot

**Flow:**
1. Slot highlights with accent color
2. Contextual picker opens showing compatible options
3. User clicks an option
4. Widget is created/connected automatically
5. Picker closes

**Benefits:**
- No dragging required
- No type knowledge needed
- Cannot make invalid connections

### Pattern 2: Drag-to-Connect (For Power Users)

**Trigger:** User drags from an output slot

**Flow:**
1. Dragging starts, wire follows cursor
2. Compatible input slots across ALL widgets glow/highlight
3. Incompatible slots dim to 20% opacity
4. User drops on compatible slot
5. Connection created with animation

**Visual Feedback:**
```
Dragging from Sprite.output:image

┌──────────┐                    ┌──────────────┐
│  Sprite  │                    │  Character   │
│          │     ~~~wire~~~     │              │
│      ●───┼────────────────────┼──→ ○ visual  │  ← GLOWING (compatible)
│          │                    │              │
└──────────┘                    │    ◌ ai      │  ← DIM (incompatible)
                                │              │
                                └──────────────┘
```

### Pattern 3: Drop-to-Suggest (Smart Placement)

**Trigger:** User drops a widget near another widget

**Flow:**
1. User drags Sprite from library
2. Drops it near (but not on) a Character
3. System detects proximity + compatible slots
4. Shows suggestion popup: "Connect Sprite to Character's visual?"
5. User confirms or dismisses

**Visual Design:**
```
┌─ Suggestion ──────────────────┐
│                               │
│  🔗 Connect to Character?     │
│                               │
│  Sprite → Character.visual    │
│                               │
│  [Connect]        [Just Add]  │
│                               │
└───────────────────────────────┘
```

### Pattern 4: Hierarchy Reparenting

**Trigger:** User drags item in hierarchy panel

**Flow:**
1. Drag starts, item lifts with shadow
2. Drop zones appear:
   - **Blue line ABOVE/BELOW** = sibling position
   - **Blue box AROUND** = become child
3. Invalid drop zones don't highlight
4. Drop creates animation + updates connections

**Visual Indicators:**
```
├── World
│   ├── Terrain
│   │   ─────── ← Blue line (drop as sibling after Terrain)
│   └── Weather
├── ┌──────────┐ ← Blue box (drop as child of Player)
│   │  Player  │
│   └──────────┘
```

---

## Visual Design System

### Slot States

| State | Input Slot | Output Slot | Visual |
|-------|-----------|-------------|--------|
| **Empty** | ○ outlined circle | (n/a - outputs always available) | Pulsing subtle animation |
| **Connected** | ● filled circle | ● filled circle | Static, colored by type |
| **Hover** | ○ with glow | ● with glow | Accent color glow |
| **Dragging Over** | ○ → ◉ enlarged | (n/a) | Scale 1.2x, strong glow |
| **Incompatible** | ◌ faded | ◌ faded | 20% opacity, no interaction |
| **Required Empty** | ○ with ! badge | (n/a) | Warning amber color |

### Slot Type Colors

Align with existing StickerNest rainbow system:

| Type Category | Color | Hex | Example Types |
|--------------|-------|-----|---------------|
| **Widget Reference** | Blue | `#3B82F6` | widget_ref, entity_ref |
| **Visual** | Purple | `#8B5CF6` | image, video, lottie |
| **Numeric** | Green | `#22C55E` | number, integer, percentage |
| **Text** | Cyan | `#06B6D4` | string, text, json |
| **Spatial** | Orange | `#F97316` | point2d, vector2, rect |
| **Boolean** | Pink | `#EC4899` | boolean |
| **Event/Trigger** | Red | `#EF4444` | event, trigger |
| **Object/Any** | Gray | `#6B7280` | object, any |

### Connection Wire Styles

```css
/* Normal connection */
.connection-wire {
  stroke: var(--slot-type-color);
  stroke-width: 2px;
  fill: none;
}

/* Dragging/preview connection */
.connection-wire-preview {
  stroke: var(--slot-type-color);
  stroke-width: 2px;
  stroke-dasharray: 8 4;
  animation: dash 0.5s linear infinite;
}

/* Invalid connection attempt */
.connection-wire-invalid {
  stroke: var(--sn-color-error);
  stroke-width: 2px;
  opacity: 0.5;
}
```

### Animations

**Slot Pulse (empty required slot):**
```css
@keyframes slot-pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(var(--accent-rgb), 0.4); }
  50% { box-shadow: 0 0 0 8px rgba(var(--accent-rgb), 0); }
}
```

**Connection Success:**
```css
@keyframes connection-success {
  0% { stroke-width: 2px; filter: none; }
  50% { stroke-width: 4px; filter: drop-shadow(0 0 4px var(--slot-type-color)); }
  100% { stroke-width: 2px; filter: none; }
}
```

**Slot Highlight on Drag:**
```css
@keyframes slot-highlight {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.15); }
}
```

---

## Hierarchy Panel Design

### Dual View Mode

**Tree View** (Default for game building):
- Shows parent-child relationships
- Indentation indicates depth
- Slot connections shown as subtle lines or badges

**Pipeline View** (Node graph):
- Shows all widgets as nodes
- Shows all slot connections as wires
- Can pan/zoom independently

**Toggle:** Tab buttons at top of panel

### Tree View Item Design

```
┌────────────────────────────────────────────────────┐
│ ▼ 🎭 Character                    👁 🔒 ⋮        │
│   ├─ 🖼️ PlayerSprite ────────────→ visual        │
│   ├─ 🎮 Controller ──────────────→ controller    │
│   └─ 📊 Stats ───────────────────→ stats         │
│                                                    │
│   ○ ai (empty) [+]                                │
│   ○ inventory (empty) [+]                         │
└────────────────────────────────────────────────────┘

Legend:
▼ = Expanded (▶ when collapsed)
🎭 = Widget type icon (colored by category)
────→ = Connected to slot (subtle, on hover shows full)
👁 = Visibility toggle
🔒 = Lock toggle
⋮ = More options menu
[+] = Click to fill slot
```

### Empty Slots Display

When a widget has unfilled slots, show them inline:

```
│ ▼ 🎭 Character
│   ├─ 🖼️ Sprite → visual
│   │
│   ├─ ○ ai                    [Add AI Brain]
│   ├─ ○ controller            [Add Controller]
│   └─ ○ stats                 [Add Stats]
```

**Empty slot row:**
- Dimmed compared to filled slots
- "Add X" button appears on hover
- Click opens contextual picker

---

## Contextual Picker Design

### Trigger Points

1. Click empty slot in hierarchy
2. Click empty slot on widget (canvas view)
3. Click [+] button on empty slot row
4. Right-click widget → "Add to slot..."
5. Drag from output and drop on empty canvas (creates new + connects)

### Picker Layout

```
┌──────────────────────────────────────────────────┐
│  🔌 Fill "visual" slot                      ✕    │
│  ────────────────────────────────────────────    │
│                                                  │
│  Accepts: sprite, model, lottie                  │
│                                                  │
│  ┌────────────────────────────────────────────┐  │
│  │ 🔍 Search compatible widgets...            │  │
│  └────────────────────────────────────────────┘  │
│                                                  │
│  📍 ALREADY ON CANVAS                            │
│  ┌─────────────────────────────────────────┐     │
│  │  (No compatible widgets on canvas yet)  │     │
│  └─────────────────────────────────────────┘     │
│                                                  │
│  📚 ADD FROM LIBRARY                             │
│                                                  │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐          │
│  │  🖼️     │  │  📦     │  │  🎬     │          │
│  │ Sprite  │  │  Model  │  │ Lottie  │          │
│  │         │  │         │  │ Anim    │          │
│  └─────────┘  └─────────┘  └─────────┘          │
│                                                  │
│  💡 Suggested                                    │
│  ┌─────────────────────────────────────────┐     │
│  │  Player Sprite - Most used for players  │     │
│  └─────────────────────────────────────────┘     │
│                                                  │
└──────────────────────────────────────────────────┘
```

### Sections (Priority Order)

1. **On Canvas** - Existing widgets with compatible outputs (fastest)
2. **From Library** - Widget definitions that can fill this slot
3. **Suggested** - AI-powered or usage-based suggestions
4. **Recent** - Recently used widgets for this slot type

### Keyboard Navigation

- `↑/↓` - Navigate options
- `Enter` - Select highlighted option
- `Escape` - Close picker
- `Tab` - Move between sections
- Type to search

---

## Error Prevention Strategies

### Strategy 1: Hide Invalid Options

Don't show incompatible widgets in the picker. No dimming - just don't show them.

**Why:** Non-coders don't need to know WHY something is incompatible. They just need to see what works.

### Strategy 2: Prevent Invalid Drops

When dragging, incompatible slots become non-interactive:
- Cursor shows "not-allowed"
- Drop is ignored (no error message)
- Valid slots are clearly highlighted

### Strategy 3: Suggest Fixes, Don't Error

If user tries to connect incompatible types via keyboard/API:

```
┌─ Suggestion ────────────────────────┐
│                                     │
│  These widgets aren't compatible    │
│  directly, but you could:           │
│                                     │
│  [Add a Converter Widget]           │
│  [Cancel]                           │
│                                     │
└─────────────────────────────────────┘
```

### Strategy 4: Undo Everything

Every action should be undoable (Ctrl+Z):
- Adding widgets
- Creating connections
- Removing connections
- Reparenting in hierarchy

---

## Mobile Considerations

### Touch-Friendly Slots

- Minimum slot touch target: 44px
- Slots expand on touch start
- Long-press to drag-connect
- Tap to open picker (no drag required)

### Bottom Sheet Picker

On mobile, the contextual picker becomes a bottom sheet:

```
┌────────────────────────────────────┐
│     ────                           │  ← Drag handle
│                                    │
│  Fill "visual" slot                │
│                                    │
│  [🖼️ Sprite] [📦 Model] [🎬 Lottie] │
│                                    │
│  [More options...]                 │
│                                    │
└────────────────────────────────────┘
    ▲ Bottom of screen
```

### Gesture Alternatives

| Desktop | Mobile |
|---------|--------|
| Drag wire | Long-press + drag |
| Click slot | Tap slot |
| Hover to see options | Tap to see options |
| Right-click menu | Long-press menu |

---

## Accessibility

### Keyboard Navigation

- `Tab` through all slots on a widget
- `Enter` to open slot picker
- Arrow keys to navigate hierarchy
- `Delete` to disconnect slot

### Screen Reader Support

```html
<button
  role="button"
  aria-label="Visual slot, empty. Press Enter to connect a Sprite or Model."
  aria-expanded="false"
>
  ○ visual
</button>
```

### Color Blind Considerations

- Don't rely on color alone
- Use shapes: ○ empty, ● filled, ◌ incompatible
- Use labels in addition to colors
- High contrast mode support

---

## Implementation Priorities

### Phase 1: Core UX (Must Have)
1. ✅ Slot definitions on widgets
2. Slot indicators on widget frames (○/●)
3. Click-to-connect with picker
4. Hierarchy tree view with slots
5. Basic connection wires

### Phase 2: Delight (Should Have)
1. Drag-to-connect with highlighting
2. Drop-to-suggest proximity detection
3. Connection animations
4. Slot type colors
5. Pipeline view

### Phase 3: Polish (Nice to Have)
1. AI-powered suggestions
2. Usage-based recommendations
3. Keyboard shortcuts
4. Undo/redo for connections
5. Connection wire routing

---

## Success Metrics

1. **Non-coder can build a character in <2 minutes**
   - Drag character, click slots, select options
   - No errors encountered

2. **Zero invalid connections created**
   - Error prevention, not error handling

3. **Slot purpose is discoverable**
   - Users understand what each slot needs via tooltips/labels

4. **Mobile users can connect widgets**
   - Touch interactions work smoothly

5. **Power users can drag-connect efficiently**
   - Advanced pattern available but not required
