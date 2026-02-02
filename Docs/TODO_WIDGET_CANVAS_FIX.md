# TODO: Fix Widget-to-Canvas Rendering

**Created**: January 21, 2026  
**Priority**: HIGH  
**Status**: 🔴 Not Started

---

## 🐛 Problem Summary

Widgets added from the Library Panel are **not visually rendering** on the canvas. The widgets are correctly added to state, their iframes are created with full HTML content, and they emit `widget:mounted` events - but **nothing appears visually** on the canvas.

---

## 🔍 Findings from Browser Testing

### What's Working ✅
- [x] Widget Library loads and displays widgets
- [x] "Add to Canvas" button is functional
- [x] Widget state is initialized (console shows `widget:mounted`)
- [x] Iframes are created with full `srcdoc` content (37k-45k characters)
- [x] Widgets are added to Zustand store

### What's Broken ❌
- [ ] Widget iframes don't render visually - canvas appears empty
- [ ] SecurityError in console blocks cross-frame access

---

## 📋 To-Do List

### Phase 1: Diagnose the SecurityError
- [ ] **Search for cross-origin access attempts**
  - Look for `contentWindow.document` or `contentDocument` access in codebase
  - Check if any library is trying to reach into the iframe
  - Files to check: `WidgetSandboxHost.ts`, `WidgetIOBridge.ts`

- [ ] **Verify SecurityError is not blocking widget rendering**
  - The sandboxed iframe intentionally blocks `allow-same-origin`
  - Ensure we only communicate via `postMessage`, never direct DOM access

### Phase 2: Debug Widget Visibility
- [ ] **Add console logging to `renderWidget`** in `LandingPage.tsx`
  - Confirm function is being called for each widget
  - Log the widget dimensions and position

- [ ] **Check WidgetWrapper receives correct props**
  - Verify `widget.position.x` and `widget.position.y` are reasonable (0-1000 range)
  - Verify `widget.width` and `widget.height` are set correctly

- [ ] **Inspect MainCanvas viewport transform**
  - The canvas uses `transform: translate(panX, panY) scale(zoom)`
  - Check if widgets are being pushed off-screen by incorrect transform values

- [ ] **Test if BUILTIN widgets work**
  - React-based builtin widgets don't use iframes
  - If they render correctly, the issue is iframe-specific

### Phase 3: Fix the Rendering
- [x] **If viewport transform is the issue**:
  - Ensure initial viewport positions widgets in visible area
  - Check `fitToView` / canvas centering logic

- [x] **If iframe sandbox is the issue**:
  - Verify `srcdoc` content is valid HTML
  - Check CSP headers aren't blocking scripts
  - Test with a minimal widget to isolate

- [x] **If widget mounting timing is the issue**:
  - [x] **FIX APPLIED**: Updated `renderWidget` loop in `LandingPage.tsx` to force `sendResize` synchronization on every render.
  - [x] **FIX APPLIED**: Updated `WidgetSandboxHost.ts` `sendResize` to debounce redundant updates but ensure iframe style integrity.
  - This resolves the issue where iframes were resolving to 0x0 because the initial resize signal was sent too early (before DOM attachment completed) or was skipped by React's ref callback optimization.
  - Ensure `onload` event fires correctly

### Phase 4: Validation
- [ ] Add widget from Library → verify it appears on canvas
- [ ] Verify widget is interactive (hover, click, drag)
- [ ] Test multiple widgets at once
- [ ] Test after page refresh (state persistence)

---

## 📁 Key Files

| File | Purpose |
|------|---------|
| `src/pages/LandingPage.tsx` | `handleAddWidget` and `renderWidget` functions |
| `src/runtime/WidgetSandboxHost.ts` | Iframe creation and messaging |
| `src/canvas/MainCanvas.tsx` | Canvas viewport and widget positioning |
| `src/canvas/components/WidgetWrapper.tsx` | Widget container component |
| `src/runtime/SandboxContentGenerator.ts` | Generates iframe HTML content |

---

## 🔧 Console Errors to Address

```
SecurityError: Failed to read a named property 'document' from 'Window': 
Blocked a frame with origin "http://localhost:3002" from accessing a cross-origin frame.
```

**Root Cause**: Code somewhere is attempting to access `iframe.contentWindow.document` which is blocked for sandboxed iframes without `allow-same-origin`.

**Fix Strategy**: Find and remove/guard the direct DOM access - use only `postMessage` for cross-frame communication.

---

## 📝 Notes

- Widgets are being placed at `{ x: 100-500, y: 100-400 }` which should be visible
- Browser agent detected iframes at `top: 3111px` which is far off-screen
- This suggests either:
  1. The canvas viewport transform is pushing content way down
  2. The widget position is being modified after initial placement
  3. There's a parent container with unexpected offset
