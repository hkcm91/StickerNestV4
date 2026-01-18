/**
 * AmbientSceneRenderer - Renders the active ambient scene
 *
 * Switches between different environment types based on store state.
 * Handles scene transitions and provides common props to all environments.
 */

import React, { Suspense } from 'react';
import { useAmbientScene } from '../../../state/useSpatialEnvironmentStore';
import { useSpatialModeStore, useActiveSpatialMode } from '../../../state/useSpatialModeStore';

// Lazy load environments for better performance
const CosmosEnvironment = React.lazy(() =>
  import('./CosmosEnvironment').then((m) => ({ default: m.CosmosEnvironment }))
);
const ForestEnvironment = React.lazy(() =>
  import('./ForestEnvironment').then((m) => ({ default: m.ForestEnvironment }))
);
const GalaxyEnvironment = React.lazy(() =>
  import('./GalaxyEnvironment').then((m) => ({ default: m.GalaxyEnvironment }))
);
const InteriorEnvironment = React.lazy(() =>
  import('./InteriorEnvironment').then((m) => ({ default: m.InteriorEnvironment }))
);
const EarthOrbitEnvironment = React.lazy(() =>
  import('./EarthOrbitEnvironment').then((m) => ({ default: m.EarthOrbitEnvironment }))
);
const RoomComposerRendererComponent = React.lazy(() =>
  import('./RoomComposerRenderer').then((m) => ({ default: m.RoomComposerRenderer }))
);

export interface AmbientSceneRendererProps {
  /** Override scene intensity */
  intensityOverride?: number;
  /** Override animation state */
  animateOverride?: boolean;
}

/**
 * Main scene renderer component
 * Automatically renders the appropriate environment based on store state
 */
export function AmbientSceneRenderer({
  intensityOverride,
  animateOverride,
}: AmbientSceneRendererProps = {}) {
  const ambientScene = useAmbientScene();
  const spatialMode = useActiveSpatialMode();
  const sessionState = useSpatialModeStore((s) => s.sessionState);
  const targetMode = useSpatialModeStore((s) => s.targetMode);

  // Don't render in AR mode (real world is the environment)
  const isARMode =
    spatialMode === 'ar' ||
    (sessionState === 'requesting' && targetMode === 'ar');

  if (isARMode) return null;

  // Only show in VR mode or when 3D canvas is active
  const shouldShow =
    spatialMode === 'vr' ||
    spatialMode === 'desktop' ||
    sessionState === 'active';

  if (!shouldShow) return null;

  const intensity = intensityOverride ?? ambientScene.intensity;
  const animate = animateOverride ?? ambientScene.animate;
  const { options } = ambientScene;

  return (
    <Suspense fallback={null}>
      <group name="ambient-scene-renderer">
        {ambientScene.type === 'cosmos' && (
          <CosmosEnvironment
            intensity={intensity}
            animate={animate}
            showParticles={options.showParticles ?? true}
            showNebulae={options.showNebulae ?? true}
            showStructures={options.showStructures ?? true}
            showAurora={options.showAurora ?? true}
            showRings={options.showRings ?? true}
          />
        )}

        {ambientScene.type === 'forest' && (
          <ForestEnvironment
            intensity={intensity}
            animate={animate}
            treeDensity={options.treeDensity ?? 0.7}
            showGrass={options.showGrass ?? true}
            showFireflies={options.showFireflies ?? true}
            timeOfDay={options.timeOfDay ?? 'day'}
          />
        )}

        {ambientScene.type === 'galaxy' && (
          <GalaxyEnvironment
            intensity={intensity}
            animate={animate}
            showMilkyWay={options.showMilkyWay ?? true}
            showShootingStars={options.showShootingStars ?? true}
            nebulaIntensity={options.nebulaIntensity ?? 0.8}
          />
        )}

        {ambientScene.type === 'interior' && (
          <InteriorEnvironment
            intensity={intensity}
            animate={animate}
            roomStyle={options.roomStyle ?? 'cozy'}
            showWindowLight={options.showWindowLight ?? true}
            showDustMotes={options.showDustMotes ?? true}
          />
        )}

        {ambientScene.type === 'earth-orbit' && (
          <EarthOrbitEnvironment
            intensity={intensity}
            animate={animate}
            rotationSpeed={options.rotationSpeed ?? 0.5}
            showClouds={options.showClouds ?? true}
            showAtmosphere={options.showAtmosphere ?? true}
          />
        )}

        {ambientScene.type === 'room-composer' && (
          <RoomComposerRendererComponent />
        )}
      </group>
    </Suspense>
  );
}

export default AmbientSceneRenderer;
