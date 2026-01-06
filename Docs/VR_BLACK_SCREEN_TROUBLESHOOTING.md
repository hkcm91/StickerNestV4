# VR Black Screen on Quest 2 - Troubleshooting Guide

## Summary

This document provides diagnosis and solutions for the **black screen issue** when launching VR mode on Meta Quest 2.

## Diagnostic Results

The Playwright diagnostic tests revealed the following:

### Key Findings

1. **XR Session Creates Successfully** ✅
   - Session mode: `immersive-vr`
   - Reference space requested: `local-floor` (correct for Quest 2)

2. **Critical Issues Found** ❌
   - `XRWebGLLayer` is **not being created**
   - Render state is **never updated**
   - Error: `TypeError: XRWebGLLayer.getNativeFramebufferScaleFactor is not a function`

3. **Fallback Works Correctly** ✅
   - App correctly falls back to "VR preview mode" when XR session fails
   - In preview mode, 3D content renders correctly

## Root Causes

### 1. Meta Quest Browser Update (August 2024)

Starting around August 2024, the Meta Quest browser has a known issue causing black screens for some WebXR applications. This is often related to:

- Reference space configuration (but we're using `local-floor` which is correct)
- Browser caching issues
- Outdated browser version

**Solution:**
- Clear Quest browser cache: Settings → Apps → Meta Quest Browser → Clear Cache
- Update to latest Quest system software
- Force restart headset (hold power button 10+ seconds)

### 2. WebGL Context XR Compatibility

The WebXR spec requires the WebGL context to be XR-compatible. Three.js calls `makeXRCompatible()` asynchronously, which can sometimes fail or cause context loss.

**Current Code (SpatialCanvas.tsx):**
```typescript
onCreated={({ gl }) => {
  if (gl.xr) {
    gl.xr.enabled = true;
  }
}}
```

This is correct, but the actual XR session setup happens in `@react-three/xr` which manages the `XRWebGLLayer` creation.

### 3. @react-three/xr Version

Current version: `@react-three/xr: ^6.6.28`

This is a recent version and should work. However, verify compatibility with:
- Three.js version: `^0.182.0`  
- @react-three/fiber: `^8.18.0`

## Debugging on Quest 2

### Enable Remote Debugging

1. **On Quest 2:**
   - Settings → System → Developer → USB Connection Dialog: ON
   - Enable Developer Mode in Oculus mobile app

2. **On PC:**
   - Connect Quest 2 via USB
   - Open Chrome and navigate to: `chrome://inspect#devices`
   - Look for the Quest browser tabs
   - Click "inspect" on your app

3. **Check Console for Errors:**
   - Look for any errors related to:
     - `XRWebGLLayer`
     - `XRSession`
     - `WebGL context`
     - Three.js errors

### Common Console Errors

| Error | Cause | Solution |
|-------|-------|----------|
| `XRWebGLLayer.getNativeFramebufferScaleFactor is not a function` | Mock XR environment (emulator issue, not real device) | Test on real Quest 2 |
| `Failed to execute 'requestSession' on 'XRSystem'` | Browser doesn't support required features | Disable optional features (meshDetection, etc.) |
| `WebGL context lost` | GPU memory issue or context conflict | Reduce scene complexity |
| `ReferenceSpace 'bounded-floor' not supported` | Quest 2 in stationary boundary | Use `local-floor` instead |

## Configuration Verification

### xrStore.ts (✅ Correct)

```typescript
export const xrStore = createXRStore({
  referenceSpace: 'local-floor',  // ✅ Correct for Quest 2
  controller: true,
  hand: true,
  handTracking: true,
  
  // ✅ Quest 2-incompatible features disabled
  meshDetection: false,  // Quest 3+ only
  hitTest: false,
  anchors: false,
  planeDetection: false,
  depthSensing: false,
});
```

## Potential Fixes to Try

### Fix 1: Add Explicit XR Layer Configuration

The `@react-three/xr` library should handle this, but you can try adding explicit layer configuration:

```typescript
// In SpatialCanvas.tsx, after session starts
useEffect(() => {
  const session = xrStore.getState().session;
  if (session && gl) {
    const layer = new XRWebGLLayer(session, gl, {
      antialias: true,
      depth: true,
      stencil: false,
      alpha: false,
    });
    session.updateRenderState({ baseLayer: layer });
  }
}, [session, gl]);
```

### Fix 2: Verify Frame Loop is Running

Add debug logging to confirm the XR frame loop is active:

```typescript
function XRFrameDebug() {
  useFrame(() => {
    console.log('[XRFrameDebug] Frame');
  });
  return null;
}
```

### Fix 3: Check Three.js Renderer XR State

```typescript
function XRRendererDebug() {
  const { gl } = useThree();
  
  useEffect(() => {
    console.log('[XRRendererDebug] Renderer state:', {
      xrEnabled: gl.xr?.enabled,
      xrIsPresenting: gl.xr?.isPresenting,
    });
    
    const checkXR = setInterval(() => {
      console.log('[XRRendererDebug] XR presenting:', gl.xr?.isPresenting);
    }, 1000);
    
    return () => clearInterval(checkXR);
  }, [gl]);
  
  return null;
}
```

### Fix 4: Force Scene Visibility

Ensure the debug objects in SpatialCanvas.tsx are visible:

```typescript
{/* DEBUG: Always visible cube at eye level */}
<mesh position={[0, 1.5, -2]}>
  <boxGeometry args={[0.3, 0.3, 0.3]} />
  <meshStandardMaterial 
    color="#ff0000" 
    emissive="#ff0000" 
    emissiveIntensity={0.5} 
  />
</mesh>
```

If you can see this red cube in VR, rendering is working and the issue is with content positioning.

## Testing Checklist

- [ ] Quest 2 software up to date
- [ ] Browser cache cleared
- [ ] USB debugging enabled
- [ ] Chrome inspect shows no errors
- [ ] Red debug cube visible in VR
- [ ] Green debug floor visible in VR
- [ ] VR background (stars) visible
- [ ] Controllers or hands tracked

## Playwright Test for Quest 2

Run the diagnostic test:

```bash
npx playwright test vr-quest2-black-screen.spec.ts --project=chromium --reporter=list
```

This test simulates Quest 2 XR behavior and checks:
- Session creation
- Reference space configuration
- Layer setup
- Frame loop execution
- State transitions

## Related Files

- `src/components/spatial/xrStore.ts` - XR session configuration
- `src/components/spatial/SpatialCanvas.tsx` - Main VR/AR canvas
- `src/components/SpatialModeToggle.tsx` - VR/AR mode switching
- `src/components/spatial/VRBackground.tsx` - VR environment
- `tests/vr-quest2-black-screen.spec.ts` - Diagnostic test
