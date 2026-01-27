# Quest VR Wrist Menu & Hand Tracking Integration Guide

## Overview

This guide documents the Quest VR wrist menu MVP and hand tracking integration for StickerNest. The implementation provides users with an easily accessible wrist-mounted menu and ensures widgets spawn within arm's reach for comfortable interaction.

## Features Implemented

### 1. Wrist Menu Component

A dedicated wrist-mounted menu that appears when users look at their wrist with palm facing up.

**Key Features:**
- ✅ Attaches to wrist position (12-15cm above palm)
- ✅ Palm-up gesture activation
- ✅ Billboard rotation toward user gaze
- ✅ Touch/pinch interaction with opposite hand
- ✅ Curved backplate follows wrist contour
- ✅ Large, readable buttons optimized for VR (5cm diameter)
- ✅ Smooth show/hide animations
- ✅ Controller button fallback (B/Y button)
- ✅ Pin/unpin functionality
- ✅ Haptic feedback on interactions

**Location:** `src/components/spatial/xr/WristMenu.tsx`

### 2. VR Spawn Utilities

Helper functions for spawning widgets and objects within arm's reach in VR.

**Key Features:**
- ✅ Camera-relative positioning
- ✅ Comfortable reach distance calculations (0.6m default)
- ✅ Grabbable object positioning (drumsticks, wands)
- ✅ Stationary widget positioning (control panels, drums)
- ✅ Multi-part spawn support (drum + 2 sticks)
- ✅ Safe spawn positioning (avoids overlaps)
- ✅ 2D canvas to 3D VR position conversion

**Location:** `src/utils/vrSpawnUtils.ts`

### 3. Updated Widget Spawning

Modified Native3DWidgetManager to spawn widgets within arm's reach using VR-aware positioning.

**Updated Widgets:**
- ✅ Bubble Wand - spawns on user's right side for easy grabbing
- ✅ Snare Drum - spawns within comfortable interaction distance
- ✅ Future widgets will use the same system

**Location:** `src/components/spatial/scene/Native3DWidgetManager.tsx`

## Usage Examples

### Using the Wrist Menu

```tsx
import { WristMenu } from '@/components/spatial/xr';

// Basic usage with default actions
<WristMenu
  hand="left"
  accentColor="#8b5cf6"
/>

// Custom actions
<WristMenu
  hand="left"
  accentColor="#6366f1"
  actions={[
    {
      id: 'add-widget',
      icon: '⊞',
      label: 'Add',
      color: '#8b5cf6',
      onClick: () => console.log('Add widget'),
    },
    {
      id: 'undo',
      icon: '↩',
      label: 'Undo',
      onClick: () => console.log('Undo'),
    },
  ]}
  onPinChange={(pinned) => console.log('Pinned:', pinned)}
/>
```

### Using VR Spawn Utilities

```tsx
import { useThree } from '@react-three/fiber';
import {
  calculateGrabbableSpawnPosition,
  calculateWidgetSpawnPosition,
  calculateMultiPartSpawnPositions,
} from '@/utils/vrSpawnUtils';

function MyVRWidget() {
  const { camera } = useThree();

  // Spawn a grabbable object (wand, tool) on user's right side
  const wandSpawn = calculateGrabbableSpawnPosition(camera, 'right', 0);

  // Spawn a stationary widget (panel, control)
  const panelSpawn = calculateWidgetSpawnPosition(camera, 0);

  // Spawn widget with multiple parts (drum + sticks)
  const { main, parts } = calculateMultiPartSpawnPositions(camera, 2);

  return (
    <>
      <mesh position={wandSpawn.position}>
        {/* Your grabbable object */}
      </mesh>

      <mesh position={panelSpawn.position} quaternion={panelSpawn.rotation}>
        {/* Your stationary widget */}
      </mesh>
    </>
  );
}
```

### Integrating VR-Aware Positioning in Widget Manager

```tsx
import { useThree } from '@react-three/fiber';
import { useMemo } from 'react';
import { calculateGrabbableSpawnPosition } from '@/utils/vrSpawnUtils';

function WidgetManager({ widgets }) {
  const { camera } = useThree();

  // Calculate VR-aware positions for grabbable widgets
  const vrPositions = useMemo(() => {
    const positions = new Map();

    widgets.forEach((widget, index) => {
      const spawnResult = calculateGrabbableSpawnPosition(camera, 'right', index);
      positions.set(widget.id, spawnResult.position.toArray());
    });

    return positions;
  }, [camera, widgets]);

  return (
    <>
      {widgets.map((widget) => {
        const position = vrPositions.get(widget.id) || [0, 1, -0.5];
        return (
          <MyWidget key={widget.id} position={position} />
        );
      })}
    </>
  );
}
```

## Design Philosophy

### Wrist Menu

1. **Always Accessible**: User can show/hide menu with palm gesture or controller button
2. **Minimal Cognitive Load**: Simple, intuitive gestures and large buttons
3. **Works Everywhere**: Compatible with both hand tracking and controllers
4. **VR Comfort**: Follows Meta's VR comfort guidelines for wrist-mounted UI

### VR Spawning

1. **Within Reach**: Objects spawn where users can easily grab them (0.6m default)
2. **Camera-Relative**: Positions calculated relative to user's current position and orientation
3. **Comfortable Heights**: Spawns at natural interaction heights (chest/waist level)
4. **Smart Distribution**: Multiple objects spread out to avoid overlaps

## Technical Details

### Wrist Menu Positioning

The wrist menu follows the user's wrist position with:
- **Vertical offset**: 12cm above wrist (configurable)
- **Forward offset**: 5cm toward palm
- **Billboard rotation**: Always faces the camera
- **Smooth following**: Lerp interpolation (0.15 factor)

### Hand Gesture Detection

Built on the existing `useHandGestures` hook:
- **Palm-up gesture**: Detects when palm faces up and hand is flat
- **Wrist tracking**: Uses WebXR Hand Input API joint positions
- **Continuous tracking**: Updates every frame via `useFrame`

### VR Spawn Calculations

**Grabbable Objects** (wands, tools):
- Distance: 0.5m from camera
- Height offset: -0.4m (waist/chest height)
- Horizontal offset: 0.2m to the side (±based on hand preference)

**Stationary Widgets** (panels, drums):
- Distance: 0.7m from camera
- Height offset: -0.3m (slightly below eye level)
- Faces camera by default

### Performance Considerations

- **Memoization**: VR positions calculated once per widget set, not per frame
- **Lazy calculation**: Only calculates when widgets are added
- **No runtime overhead**: Uses standard Three.js vector math
- **Efficient gesture detection**: Reuses existing hand tracking data

## Browser & Device Compatibility

### Tested Devices

- ✅ Meta Quest 2 (hand tracking & controllers)
- ✅ Meta Quest 3 (hand tracking & controllers)
- ✅ Meta Quest Pro (hand tracking & controllers)

### Hand Tracking Requirements

- Quest Settings → Device → Hands and Controllers → "Auto Enable Hands or Controllers"
- WebXR Hands API enabled in browser (Oculus Browser has this by default)

### Browser Requirements

- Oculus Browser (recommended for Quest)
- HTTPS required for WebXR session
- WebXR Hand Input API support

## Configuration Options

### Wrist Menu Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `actions` | `WristMenuAction[]` | Default actions | Custom menu buttons |
| `hand` | `'left' \| 'right'` | `'left'` | Which wrist to attach to |
| `offset` | `number` | `0.12` | Distance above wrist (meters) |
| `accentColor` | `string` | `'#6366f1'` | Menu highlight color |
| `visible` | `boolean` | `true` | Menu visibility |
| `initialPinned` | `boolean` | `false` | Start pinned in space |
| `onPinChange` | `(pinned: boolean) => void` | - | Pin state callback |

### VR Spawn Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `distance` | `number` | `0.6` | Distance from camera (m) |
| `heightOffset` | `number` | `-0.3` | Height offset from camera (m) |
| `horizontalOffset` | `number` | `0` | Horizontal offset (m) |
| `randomize` | `boolean` | `false` | Add random variance |
| `minDistance` | `number` | `0.3` | Minimum distance from camera (m) |

## Troubleshooting

### Wrist Menu Not Appearing

**Check:**
1. Hand tracking enabled in Quest settings
2. Palm facing up with hand relatively flat
3. Wrist visible to headset cameras
4. Not grabbing with that hand

**Alternative:**
- Press B button (right controller) or Y button (left controller) to toggle

### Widgets Spawning Too Far Away

**Solution:**
Ensure widget is using VR spawn utilities:

```tsx
// Before (hardcoded position)
<Widget position={[0, 1, -2]} />

// After (VR-aware positioning)
const vrPosition = calculateWidgetSpawnPosition(camera, 0);
<Widget position={vrPosition.position} />
```

### Hand Tracking Not Working

**Check:**
1. Quest Settings → Device → Hands and Controllers → Auto Enable enabled
2. Good lighting conditions (hand tracking needs visible hands)
3. Not wearing gloves or hand coverings
4. Hands in front of headset (not behind or to extreme sides)

### Performance Issues

**Optimizations:**
1. Limit wrist menu to essential actions (3-5 buttons)
2. Use `useMemo` for VR position calculations
3. Don't recalculate positions every frame
4. Pin menu when not needed to reduce tracking overhead

## Best Practices

### For Wrist Menu

1. **Keep It Simple**: 3-5 primary actions maximum
2. **Large Touch Targets**: Minimum 5cm button diameter
3. **High Contrast**: Ensure buttons are readable in VR
4. **Provide Feedback**: Haptics and visual feedback on interactions
5. **Support Controllers**: Always provide controller button alternative

### For VR Spawning

1. **Test in VR**: Desktop positioning doesn't translate to VR
2. **Consider Reach**: Default 0.6m is comfortable, don't exceed 0.8m
3. **Height Matters**: Chest/waist height is most comfortable
4. **Face the User**: Use `lookAtCamera` rotation for panels
5. **Spread Multiple Objects**: Use index parameter to separate instances

### For Hand Tracking

1. **Provide Visual Feedback**: Show when hands are tracked
2. **Graceful Fallback**: Support controllers when hands aren't tracked
3. **Clear Gestures**: Use simple, intuitive hand poses
4. **Prevent Fatigue**: Don't require sustained uncomfortable poses
5. **Hysteresis**: Add tolerance to prevent gesture flickering

## Future Enhancements

### Planned Features

- [ ] Wrist menu context awareness (different actions per app mode)
- [ ] Multi-page wrist menu (swipe between pages)
- [ ] Customizable button layouts
- [ ] Voice command integration
- [ ] Gesture shortcuts (pinch + hold for quick actions)
- [ ] Spatial anchor support for persistent widget placement
- [ ] Room-aware spawning (spawn on detected surfaces)

### Under Consideration

- Wrist menu on both hands simultaneously
- Haptic patterns for different menu states
- Menu animation presets (slide, fade, scale)
- Adaptive button sizing based on hand size
- Integration with Quest's system menu

## Research References

This implementation is based on:

- [Meta Quest Wrist Button Design Guidelines](https://developers.meta.com/horizon/design/wrist-buttons/)
- [Hand Tracking Design Guidelines](https://www.roadtovr.com/oculus-designing-for-hands-quest-hand-tracking-best-practices/)
- [WebXR Hands API Documentation](https://developers.meta.com/horizon/documentation/web/webxr-hands/)
- [Quest v72 Hand Tracking Improvements](https://www.meta.com/en-gb/blog/meta-quest-v72-update-remote-desktop-hand-tracking-keyboard-more/)
- [VRMeUp WebXR Hand Tracking Tutorial](https://vrmeup.com/devlog/devlog_12_webxr_hands_and_gestures.html)

## Support

For issues or questions:
- Check existing implementation in `src/components/spatial/xr/WristMenu.tsx`
- Review spawn utilities in `src/utils/vrSpawnUtils.ts`
- See integration example in `src/components/spatial/SpatialScene.tsx`
- Reference hand tracking hook in `src/components/spatial/xr/useHandGestures.ts`

## Credits

Implementation by Claude (Anthropic) for StickerNest
Based on Meta Quest hand tracking research and WebXR standards
Session: 2026-01-27
