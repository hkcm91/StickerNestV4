# Environment Theme Selector Widget - Implementation Roadmap

## Overview

Create an **Environment Theme Selector Widget** that controls immersive 3D/VR environment scenes. This extends beyond the existing lighting/background presets to provide distinct, visually rich environmental experiences.

## Current Architecture

The existing system has:
- **6 Presets**: default, dark, neon, nature, studio, void
- **Controls**: lighting, background, floor, fog, filters (bloom, vignette)
- **AmbientEnvironment**: Purple geometric meshes, particles, nebulae, aurora

## New Architecture

Add an **Ambient Scene** concept that controls the 3D objects and atmosphere:

### Environment Scenes

| Scene | Description | Key Elements |
|-------|-------------|--------------|
| **cosmos** | Default purple geometric void | Wireframe shapes, aurora ribbons, particles, orbital rings |
| **forest** | Peaceful nature setting | Procedural trees, grass patches, butterflies, birdsong particles |
| **galaxy** | Deep space milky way | Cosmic dust, star clusters, nebula bands, distant galaxies |
| **interior** | Cozy explorable house | Walls, floor, furniture silhouettes, windows with light |

---

## Phase 1: Design & Architecture ✅

### Tasks
- [x] Analyze existing environment system
- [x] Document current spatial tokens structure
- [x] Design ambient scene type system
- [x] Plan widget UI/UX
- [x] Create this roadmap

### Deliverables
- This roadmap document
- Understanding of integration points

---

## Phase 2: Core Environment Infrastructure

### Tasks
1. **Extend SpatialEnvironmentState** with `ambientScene` field
2. **Add scene types**: cosmos, forest, galaxy, interior
3. **Update spatial tokens** with scene-specific tokens
4. **Add protocol handler** for `environment:scene`
5. **Create useAmbientSceneStore** or extend existing store

### Files to Modify
- `src/stores/useSpatialEnvironmentStore.ts`
- `src/themes/spatialTokens.ts`
- `src/services/protocol/handlers/environmentHandlers.ts`

### New Types
```typescript
type AmbientSceneType = 'cosmos' | 'forest' | 'galaxy' | 'interior';

interface AmbientSceneConfig {
  type: AmbientSceneType;
  intensity: number; // 0-1, controls density of elements
  animate: boolean;
}
```

---

## Phase 3: Forest Environment

### Visual Design
- **Sky**: Warm blue gradient with soft clouds
- **Trees**: Stylized low-poly trees at varying distances
- **Ground**: Grass patches with subtle movement
- **Atmosphere**: Floating particles (pollen/fireflies), fog
- **Sound**: Optional birdsong audio particles

### Components to Create
- `ForestAmbientEnvironment.tsx`
  - `ProceduralTree` - Simple tree shapes
  - `GrassField` - Waving grass shader
  - `ForestParticles` - Pollen/fireflies
  - `ForestSkyDome` - Warm sky gradient

### Technical Approach
- Use instanced meshes for trees (performance)
- Vertex shader animation for grass
- Particle system for floating elements

---

## Phase 4: Galaxy Environment

### Visual Design
- **Core**: Milky way band across the sky
- **Stars**: Dense star clusters with color variation
- **Nebulae**: Colorful cosmic dust clouds
- **Features**: Distant spiral galaxies, shooting stars

### Components to Create
- `GalaxyAmbientEnvironment.tsx`
  - `MilkyWayBand` - Central galaxy band shader
  - `StarClusters` - Dense star regions
  - `CosmicNebulae` - Colorful gas clouds
  - `DistantGalaxies` - Small spiral shapes
  - `ShootingStars` - Occasional meteor trails

### Technical Approach
- Shader-based milky way (performance)
- Point sprites for dense stars
- Volumetric shader for nebulae

---

## Phase 5: Interior/House Environment

### Visual Design
- **Structure**: Simple room boundaries (walls/ceiling)
- **Lighting**: Warm interior lighting, window light shafts
- **Furniture**: Abstract/silhouette furniture shapes
- **Atmosphere**: Dust motes in light, cozy feeling

### Components to Create
- `InteriorAmbientEnvironment.tsx`
  - `RoomBoundary` - Walls, floor, ceiling
  - `WindowLight` - Light shafts through windows
  - `FurnitureSilhouettes` - Abstract furniture
  - `InteriorParticles` - Dust motes in light

### Technical Approach
- Simple box geometry for room
- Volumetric light shafts (shader)
- Minimal furniture (silhouettes for performance)

---

## Phase 6: Environment Theme Selector Widget

### Widget Design
- **Header**: Scene preview thumbnails in a carousel
- **Quick Select**: Large clickable scene cards
- **Customization**: Per-scene sliders (intensity, animation)
- **Presets**: Quick access to lighting presets

### UI Layout
```
┌─────────────────────────────────────┐
│  🌌 Environment Themes              │
├─────────────────────────────────────┤
│  ┌─────┐ ┌─────┐ ┌─────┐ ┌─────┐   │
│  │Cosmo│ │Fores│ │Galax│ │Inter│   │
│  │  ✓  │ │     │ │     │ │     │   │
│  └─────┘ └─────┘ └─────┘ └─────┘   │
├─────────────────────────────────────┤
│  Scene Settings                      │
│  ├─ Intensity    ●━━━━━━━━━━━━━━━  │
│  ├─ Animation    [✓]                │
│  └─ Fog          ●━━━━━━━━━━━━━━━  │
├─────────────────────────────────────┤
│  Quick Presets                       │
│  [Default] [Dark] [Neon] [Nature]   │
└─────────────────────────────────────┘
```

### Files to Create
- `src/widgets/builtin/spatial/EnvironmentThemeSelectorWidget.ts`

---

## Phase 7: Testing & Polish

### Tasks
1. **VR Testing**: Ensure all scenes work in VR mode
2. **Performance**: Profile and optimize each scene
3. **AR Mode**: Ensure scenes are properly hidden in AR
4. **Transitions**: Smooth fade between scenes
5. **Persistence**: Save user's preferred scene

### Performance Targets
- Maintain 72+ FPS in VR
- No visible pop-in
- Smooth scene transitions

---

## Technical Considerations

### Scene Switching Strategy
```typescript
// In AmbientEnvironment.tsx or new SceneManager
function AmbientSceneRenderer({ scene }: { scene: AmbientSceneType }) {
  switch (scene) {
    case 'cosmos': return <CosmosAmbientEnvironment />;
    case 'forest': return <ForestAmbientEnvironment />;
    case 'galaxy': return <GalaxyAmbientEnvironment />;
    case 'interior': return <InteriorAmbientEnvironment />;
  }
}
```

### Integration with Existing System
- Scenes apply their own optimal presets
- User can override lighting after scene selection
- Scene settings persist alongside environment state

### Widget Protocol Messages
```typescript
// New message types
'environment:scene'     // Set ambient scene type
'environment:scene:get' // Get current scene
'environment:scene:settings' // Update scene-specific settings
```

---

## Risk Mitigation

| Risk | Mitigation |
|------|------------|
| Performance in VR | Use instanced meshes, LOD, culling |
| Breaking existing environments | Feature flag, fallback to cosmos |
| Complex shaders failing | Test on multiple GPUs, provide fallbacks |
| AR mode showing background | Proper mode detection in each scene |

---

## Success Criteria

1. All 4 scenes render correctly in desktop 3D and VR
2. Widget allows easy switching between scenes
3. No regression in existing environment functionality
4. Performance remains acceptable in VR (72+ FPS)
5. Scenes are visually distinct and immersive

---

## File Structure

```
src/
├── components/spatial/
│   ├── environments/
│   │   ├── CosmosEnvironment.tsx    # Refactored from AmbientEnvironment
│   │   ├── ForestEnvironment.tsx    # New
│   │   ├── GalaxyEnvironment.tsx    # New
│   │   ├── InteriorEnvironment.tsx  # New
│   │   └── index.ts                 # Scene renderer
│   └── AmbientEnvironment.tsx       # Updated to use scene renderer
├── stores/
│   └── useSpatialEnvironmentStore.ts # Extended with scene support
├── themes/
│   └── spatialTokens.ts             # Extended with scene tokens
└── widgets/builtin/spatial/
    └── EnvironmentThemeSelectorWidget.ts # New widget
```
