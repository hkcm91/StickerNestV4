/**
 * AmbientSceneRenderer - Renders the active ambient scene
 *
 * Switches between different environment types based on store state.
 * Handles scene transitions and provides common props to all environments.
 */

import React, { Suspense, Component, ReactNode } from 'react';
import { useAmbientScene, useSpatialEnvironmentStore } from '../../../state/useSpatialEnvironmentStore';
import { useSpatialModeStore, useActiveSpatialMode } from '../../../state/useSpatialModeStore';
import { Stars } from '@react-three/drei';
import { Html } from '@react-three/drei';

// ============================================================================
// Error Boundary - Falls back to cosmos if environment fails to load
// ============================================================================

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback: ReactNode;
  onError?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class EnvironmentErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('[AmbientSceneRenderer] Environment failed to load:', error, errorInfo);
    this.props.onError?.();
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

// ============================================================================
// Loading Fallback - Shows while environment loads (with timeout)
// ============================================================================

const LOAD_TIMEOUT_MS = 10000; // 10 seconds max for environment to load

interface LoadingEnvironmentProps {
  onTimeout?: () => void;
}

function LoadingEnvironment({ onTimeout }: LoadingEnvironmentProps) {
  const [timedOut, setTimedOut] = React.useState(false);

  React.useEffect(() => {
    const timeoutId = setTimeout(() => {
      console.warn('[AmbientSceneRenderer] Environment loading timed out after', LOAD_TIMEOUT_MS, 'ms');
      setTimedOut(true);
      onTimeout?.();
    }, LOAD_TIMEOUT_MS);

    return () => clearTimeout(timeoutId);
  }, [onTimeout]);

  return (
    <group name="loading-environment">
      {/* Basic stars so the scene isn't empty */}
      <Stars radius={100} depth={50} count={1000} factor={4} saturation={0} fade speed={0} />
      <ambientLight intensity={0.3} color="#6366f1" />
      {/* Loading indicator */}
      <Html center>
        <div style={{
          color: 'white',
          fontSize: '14px',
          fontFamily: 'system-ui, sans-serif',
          padding: '12px 20px',
          background: 'rgba(0,0,0,0.6)',
          borderRadius: '8px',
          backdropFilter: 'blur(8px)',
        }}>
          {timedOut ? 'Loading failed, using fallback...' : 'Loading environment...'}
        </div>
      </Html>
    </group>
  );
}

// ============================================================================
// Fallback Environment - Used when loading fails
// ============================================================================

function FallbackEnvironment() {
  return (
    <group name="fallback-environment">
      <Stars radius={100} depth={50} count={2000} factor={4} saturation={0} fade speed={0.3} />
      <ambientLight intensity={0.3} color="#6366f1" />
    </group>
  );
}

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
const ColorfulStarfieldEnvironment = React.lazy(() =>
  import('./ColorfulStarfieldEnvironment').then((m) => ({ default: m.ColorfulStarfieldEnvironment }))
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
  const setAmbientScene = useSpatialEnvironmentStore((s) => s.setAmbientScene);

  // Handle environment load failures by falling back to cosmos
  const handleEnvironmentError = React.useCallback(() => {
    console.warn('[AmbientSceneRenderer] Environment failed to load, falling back to cosmos');
    setAmbientScene('cosmos');
  }, [setAmbientScene]);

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
    <EnvironmentErrorBoundary
      fallback={<FallbackEnvironment />}
      onError={handleEnvironmentError}
    >
      <Suspense fallback={<LoadingEnvironment onTimeout={handleEnvironmentError} />}>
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

          {ambientScene.type === 'colorful-starfield' && (
            <ColorfulStarfieldEnvironment
              intensity={intensity}
              showParticles={options.showParticles ?? true}
              particleCount={options.particleCount ?? 1500}
            />
          )}
        </group>
      </Suspense>
    </EnvironmentErrorBoundary>
  );
}

export default AmbientSceneRenderer;
