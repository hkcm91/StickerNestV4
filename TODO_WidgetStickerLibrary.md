# Widget & Sticker Library - TODO List

> **Created:** 2026-01-18  
> **Status:** In Progress

---

## 🔴 Critical Issues

- [ ] **Image Generator Pipeline crash** - Adding widget causes `API.onMount is not a function` error
- [ ] **"Waiting for data..." widgets** - Some pipeline widgets show indefinite waiting state

---

## 📐 Layout & Space Optimization

### Header Area
- [ ] Remove Quick Access section from header (move to Saved tab)
- [ ] Reduce tab bar height (56px → 36px)
- [ ] Make search bar slimmer (40px → 32px)
- [ ] Use horizontal scroll for category chips
- [ ] Make category chips more compact (36px → 24px height)

### Widget Cards
- [ ] Reduce card height (~160px → ~100px)
- [ ] Move icon inline with title (not stacked)
- [ ] Fit 3 cards per row instead of 2
- [ ] Remove excessive decorative orb background
- [ ] Remove redundant "Official" badge on every builtin widget

---

## 🏷️ Tab Structure

### Current Tabs
- [x] Widgets
- [x] Stickers  
- [x] Pipelines
- [x] Upload

### New Tabs to Add
- [ ] **⭐ Saved Tab** - Contains:
  - [ ] Favorites (moved from header)
  - [ ] Recently Used (moved from header)
  - [ ] Custom Presets
  - [ ] Saved Filter Sets

---

## 🎨 Theme Tokens

### Create CSS Variables
- [ ] `--lib-panel-bg` - Panel background
- [ ] `--lib-tab-*` - Tab styling tokens
- [ ] `--lib-search-*` - Search bar tokens
- [ ] `--lib-chip-*` - Category chip tokens
- [ ] `--lib-card-*` - Widget card tokens
- [ ] `--lib-type-*` - Widget type colors (display, control, generator, etc.)
- [ ] `--lib-cat-*` - Category gradient colors

### Apply Theme Tokens
- [ ] Update `WidgetCardV2.module.css`
- [ ] Update `LibraryTabBar.tsx` inline styles
- [ ] Update `LibraryPanel.tsx` inline styles
- [ ] Update `LibraryQuickAccess.tsx` inline styles

---

## 🧩 Widget Organization

### Widget Types (Add to Manifest)
- [ ] `display` - Shows data (text, charts)
- [ ] `control` - User input (buttons, sliders)
- [ ] `generator` - Creates content (AI widgets)
- [ ] `transformer` - Modifies data (filters)
- [ ] `container` - Holds widgets (docks)
- [ ] `connector` - Links widgets (sync)
- [ ] `ambient` - Decorative (particles)
- [ ] `spatial` - 3D/VR widgets

### New Category Hierarchy
- [ ] AI & Generation
  - [ ] AI Assistants
  - [ ] Image Generators
  - [ ] Text Generators
- [ ] Data & Analytics
  - [ ] Charts & Graphs
  - [ ] Live Statistics
- [ ] Controls & Inputs
  - [ ] Sliders & Knobs
  - [ ] Buttons & Toggles
  - [ ] Color Pickers
- [ ] Media & Display
  - [ ] Images & Frames
  - [ ] Video Players
  - [ ] Audio Players
- [ ] Containers & Layout
  - [ ] Docks & Panels
  - [ ] Folders & Groups
- [ ] Connectors & Sync
  - [ ] Data Bridges
  - [ ] Sync Widgets
- [ ] Spatial & 3D
  - [ ] VR Widgets
  - [ ] 3D Interactive
- [ ] Utilities
  - [ ] Timers & Clocks
  - [ ] Dev Tools

---

## 🖼️ Sticker Organization

### Sticker Categories
- [ ] Emoji
- [ ] Controls (UI elements)
- [ ] Gaming
- [ ] Decorative
- [ ] Animated
- [ ] User Uploads

### Sticker Features
- [ ] Pack grouping
- [ ] Animated vs Static filter
- [ ] Favorite toggle
- [ ] Upload custom stickers
- [ ] Search by name/tags

---

## 🔗 Pipeline Improvements

### New Pipeline Categories
- [ ] Starter Kits
  - [ ] Streamer Setup
  - [ ] Artist Workspace
  - [ ] Dashboard Kit
- [ ] AI Workflows
  - [ ] Chat + Image Gen
  - [ ] Document Analyzer
- [ ] Game Templates
  - [ ] Score Tracker
  - [ ] Random Generator Suite
- [ ] Productivity
  - [ ] Daily Planner
  - [ ] Pomodoro Timer
- [ ] Social & Media
  - [ ] Social Feed Combo
  - [ ] Music Visualizer

### Pipeline Features
- [ ] Preview modal showing all widgets
- [ ] "Add all widgets" button
- [ ] Widget count badge
- [ ] Difficulty/complexity indicator

---

## 🎯 Widget Card V3 Features

### Visual
- [ ] Compact layout (100px height max)
- [ ] Type indicator with icon + color
- [ ] I/O summary badge (e.g., "2 in → 3 out")
- [ ] "New" badge for recent additions
- [ ] "Popular" badge for high-use widgets

### Interaction
- [ ] Hover preview animation
- [ ] Quick-add on double-click
- [ ] Drag-and-drop with ghost preview
- [ ] Favorite toggle star
- [ ] Keyboard navigation (arrows, enter)

### View Modes
- [ ] Grid View (3-4 cards per row)
- [ ] List View (full width rows)
- [ ] Compact View (4+ cards per row)

---

## 🔍 Search & Filter

### Search Features
- [ ] Fuzzy search by name
- [ ] Search by description
- [ ] Search by tags
- [ ] Search history
- [ ] AI-enhanced search suggestions

### Filter Features
- [ ] Filter by category
- [ ] Filter by type
- [ ] Filter by source (builtin, community, user)
- [ ] Filter by capabilities
- [ ] Save filter presets

### Sort Options
- [ ] Newest first
- [ ] Alphabetical
- [ ] Most used
- [ ] Recently used
- [ ] Popularity
- [ ] Quality score

---

## 📁 Files to Create

- [ ] `LibraryTheme.css` - CSS variables/tokens
- [ ] `WidgetCardV3.tsx` - New compact card
- [ ] `WidgetCardV3.module.css` - Card styles
- [ ] `LibrarySavedTab.tsx` - New Saved tab
- [ ] `LibraryCategoryTree.tsx` - Hierarchical categories
- [ ] `PipelineCard.tsx` - Enhanced pipeline card
- [ ] `PipelinePreviewModal.tsx` - Pipeline preview

## 📁 Files to Modify

- [ ] `LibraryPanel.tsx` - Use new layout
- [ ] `LibraryTabBar.tsx` - Add new tabs
- [ ] `LibraryWidgetGrid.tsx` - Use V3 cards
- [ ] `LibraryQuickAccess.tsx` - Move to Saved tab
- [ ] `LibraryPipelinesTab.tsx` - Add new pipelines
- [ ] `useLibraryStore.ts` - Add saved tab state
- [ ] `library.ts` (types) - Add new types
- [ ] `manifest.ts` (types) - Add widgetType field

---

## 📊 Success Metrics

| Metric | Current | Target |
|--------|---------|--------|
| Visible widgets on load | 4-6 | 9-12 |
| Header height | ~200px | ~96px |
| Cards per row | 2 | 3-4 |
| Card height | ~160px | ~100px |
| Categories | 6 flat | 8 hierarchical |
| Pipelines | ~10 | 25+ |

---

## 📝 Progress Log

| Date | Changes |
|------|---------|
| 2026-01-18 | Created TODO list |

