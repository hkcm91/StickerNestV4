# More Tools Dropdown - Fix TODO List

> **Created:** 2026-01-18  
> **Status:** In Progress  
> **Component:** `src/components/canvas/ExpandableToolbar.tsx`

---

## ❌ Non-Working Buttons (17 total)

### Create Group
- [ ] **Shape** - Button activates but doesn't allow drawing shapes on canvas
- [ ] **Text** - Button activates but doesn't allow adding text to canvas
- [ ] **Image** - Button activates but doesn't allow adding images to canvas
- [ ] **3D** - Has TODO in code, dropdown handler does nothing

### History Group
- [ ] **Undo** - Not functioning even with history available
- [ ] **Redo** - Not functioning even with history available

### Clipboard Group
- [ ] **Cut** - Not functioning even with selection
- [ ] **Copy** - Not functioning even with selection
- [ ] **Paste** - Not functioning even with clipboard content

### Arrange Group
- [ ] **Lock** - Not functioning even with selection
- [ ] **Delete** - Not functioning even with selection

### Canvas Group
- [ ] **Size** - Should open `CanvasSizeDialog` but doesn't
- [ ] **Settings** - Should open `CanvasSettingsDialog` but doesn't

### Panels Group
- [ ] **Gallery** - Should open `GalleryPanel` but doesn't
- [ ] **Properties** - Should open `PropertiesPanel` but doesn't
- [ ] **Fullscreen** - Should enter fullscreen mode but doesn't

### Tools Group
- [ ] **Performance** - Should open Performance tab but doesn't

---

## ✅ Working Buttons (11 total)

### Selection Group
- [x] **Select** - Works correctly

### Arrange Group
- [x] **Front** - Works correctly
- [x] **Back** - Works correctly
- [x] **Hide** - Works correctly

### Spatial Mode Group
- [x] **2D** - Works correctly
- [x] **3D** - Works correctly (enters 3D preview)
- [x] **VR** - Works correctly
- [x] **AR** - Works correctly

### Panels Group
- [x] **Stickers** - Opens Sticker Library panel
- [x] **Dock** - Opens Main Docker panel
- [x] **Layers** - Opens Layers panel
- [x] **Hierarchy** - Opens Widget Hierarchy panel

---

## Technical Notes

### Key Files
- **Toolbar Component:** `src/components/canvas/ExpandableToolbar.tsx`
- **Canvas Page:** `src/pages/CanvasPage.tsx`
- **Landing Page:** `src/pages/LandingPage.tsx`

### Common Issues to Check
1. Props not being passed from parent page to `ExpandableToolbar`
2. State handlers not connected to actual functionality
3. Store actions not properly wired up
4. Missing dialog/panel components or incorrect imports

### Callback Props on ExpandableToolbar
```typescript
interface ExpandableToolbarProps {
  onOpenStickers?: () => void;      // ✅ Working
  onOpenDock?: () => void;          // ✅ Working
  onOpenSettings?: () => void;      // ❌ Not working
  onOpenProperties?: () => void;    // ❌ Not working
  onOpenLayers?: () => void;        // ✅ Working
  onEnterFullscreen?: () => void;   // ❌ Not working
  onOpenCanvasSize?: () => void;    // ❌ Not working
  onOpenGallery?: () => void;       // ❌ Not working
  onOpenPerformance?: () => void;   // ❌ Not working
  onOpenHierarchy?: () => void;     // ✅ Working
}
```

---

## Progress Log

| Date | Changes |
|------|---------|
| 2026-01-18 | Initial audit completed - identified 17 non-working buttons |

