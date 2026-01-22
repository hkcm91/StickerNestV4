# Widget-to-Canvas Bug Report

## Date: January 21, 2026

## Summary
Widgets added from the Library Panel are not visually rendering on the canvas, despite being correctly added to state.

---

## Issue Analysis

### Confirmed Working ✅
1. **Widget Library** loads and displays widgets correctly
2. **"Add to Canvas" button** triggers the `handleAddWidget` function
3. **Widget state is initialized** - console shows `widget:mounted` and `widget READY` messages
4. **Iframes are created** - DOM contains iframes with populated `srcdoc` content (37k-45k characters)
5. **Widgets are added to the store** - `useCanvasStore.addWidget()` is being called

### Confirmed Broken ❌
1. **Widget iframes are not visually rendering** on the canvas - canvas appears empty
2. **SecurityError in console**: 
   ```
   SecurityError: Failed to read a named property 'document' from 'Window': 
   Blocked a frame with origin "http://localhost:3002" from accessing a cross-origin frame.
   ```

---

## Root Cause Analysis

### Issue 1: SecurityError (Cross-Origin Frame Access)
- **Source**: Some code is attempting to access `iframe.contentWindow.document`
- **Why it fails**: The iframes use `sandbox="allow-scripts"` WITHOUT `allow-same-origin`
- **Effect**: Browser treats the `srcdoc` content as a unique origin and blocks document access
- **Impact**: This may prevent proper initialization/styling of widget content

### Issue 2: Widget Positioning (Suspected)
- The browser agent detected iframes at coordinates like `top: 3111, left: 358` 
- The viewport height is only ~655px
- This suggests widgets may be rendered far off-screen OR the coordinate system is being applied incorrectly

---

## Technical Details

### Widget Addition Flow
```
1. User clicks "Add to Canvas" in LibraryPanel
2. LibraryPanel.handleAddWidget() calls onAddWidget(widgetId)
3. LandingPage.handleAddWidget() calls canvas.addWidget({ position: { x: 100-500, y: 100-400 } })
4. MainCanvas.addWidget() adds to widget array
5. renderWidget() creates WidgetSandboxHost
6. WidgetSandboxHost.mount() creates iframe and loads content
7. Widget sends READY message
8. Parent sends INIT message
9. Widget should render but DOES NOT show
```

### Iframe Configuration
```html
<iframe 
  sandbox="allow-scripts" 
  style="width: 100%; height: 100%; border: none; overflow: hidden; display: block;"
  srcdoc="...widget HTML content..."
>
</iframe>
```

### Widget Position in handleAddWidget
```javascript
position: { x: 100 + Math.random() * 400, y: 100 + Math.random() * 300 }
```
This is correct - widgets should appear within visible canvas area.

---

## Files to Investigate

1. `src/runtime/WidgetSandboxHost.ts` - May be trying to access iframe.contentWindow.document
2. `src/canvas/components/WidgetWrapper.tsx` - Widget container rendering
3. `src/pages/LandingPage.tsx:renderWidget` - Widget rendering function
4. `src/canvas/MainCanvas.tsx` - Canvas transform and widget positioning

---

## Next Steps

1. [ ] Search for code that accesses `contentWindow.document` or `contentDocument`
2. [ ] Verify the viewport transform is not pushing widgets off-screen
3. [ ] Check if WidgetWrapper is receiving correct dimensions
4. [ ] Add debug logging to renderWidget to confirm it's being called
5. [ ] Test if BUILTIN_WIDGETS (React components) render correctly vs sandboxed widgets
