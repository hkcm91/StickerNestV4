/**
 * Native 3D Widget Manager
 *
 * Manages native 3D widgets (widgets that render directly in Three.js, not in iframes).
 * When a widget with a native 3D implementation is added to the canvas,
 * this manager renders the corresponding 3D component in the spatial scene.
 *
 * Provides Spatial3DContext to all child widgets with:
 * - Current spatial mode (desktop/vr/ar)
 * - Passthrough state
 * - Interaction mode (edit/view)
 * - Detected AR surfaces
 * - EventBus bridge for widget communication
 *
 * Currently supports:
 * - stickernest.target-practice-game -> VRShooterGame
 * - stickernest.frisbee-golf-game -> FrisbeeGolfGame
 * - stickernest.real-world-portal -> RealWorldPortal3D
 * - stickernest.ar-portal -> ARPortal3D
 * - stickernest.teleport-spots -> TeleportSpots3D
 * - stickernest.bubble-wand -> BubbleWand3D
 * - stickernest.home-builder -> HomeBuilder3D
 * - stickernest.model-browser-3d -> ModelBrowser3D
 * - stickernest.snare-drum -> SnareDrum3D
 * - stickernest.environment-theme-selector -> EnvironmentThemeSelector3D
 * - stickernest.scene-lighting -> SceneLighting3D
 * - stickernest.retro-tv-3d -> RetroTV3D
 * - stickernest.dart-board-game -> DartBoardGame
 * - stickernest.companion -> Companion3D
 * - stickernest.aquarium -> Aquarium3D
 */

import { useEffect, useMemo, useRef, useCallback, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { VRShooterGame } from '../widgets';
import { FrisbeeGolfGame } from '../widgets/FrisbeeGolfGame';
import { DartBoardGame } from '../widgets/DartBoardGame';
import { toSpatialPosition } from '../../../utils/spatialCoordinates';
import { useCanvasStore } from '../../../state/useCanvasStore';
import { calculateGrabbableSpawnPosition, calculateWidgetSpawnPosition, calculateMultiPartSpawnPositions } from '../../../utils/vrSpawnUtils';
import { RealWorldPortal3D } from '../../../widgets/builtin/spatial/RealWorldPortalWidget';
import { ARPortal3D } from '../../../widgets/builtin/spatial/ARPortalWidget';
import { TeleportSpots3D } from '../../../widgets/builtin/spatial/TeleportSpotsWidget';
import { BubbleWand3D } from '../../../widgets/builtin/spatial/BubbleWand';
import { HomeBuilder3D } from '../../../widgets/builtin/spatial/HomeBuilder';
import { ModelBrowser3D, PlacedModelsRenderer } from '../../../widgets/builtin/spatial/ModelBrowser3D';
import { SnareDrum3D } from '../../../widgets/builtin/spatial/SnareDrum';
import { SceneLighting3D } from '../../../widgets/builtin/spatial/SceneLighting';
import { RetroTV3D } from '../../../widgets/builtin/spatial/RetroTV3D';
import { Companion3D } from '../../../widgets/builtin/spatial/Companion/CompanionWidget';
import { Aquarium3D } from '../../../widgets/builtin/spatial/Aquarium';
import { EnvironmentThemeSelector3D } from './EnvironmentThemeSelector3D';
import { Widget3DErrorBoundary } from './Widget3DErrorBoundary';
import { Spatial3DProvider } from './Spatial3DContext';
import {
  useActiveSpatialMode,
  usePassthroughEnabled,
  useSpatialInteractionMode,
} from '../../../state/useSpatialModeStore';
import { useCollisionStore } from '../../../state/useCollisionStore';
import { useEventBus } from '../../../hooks/useEventBus';
import { useShallow } from 'zustand/react/shallow';
import {
  useVRCrashRecoveryStore,
  useVRSafeMode,
  initializeSafeModeFromUrl,
} from '../../../state/useVRCrashRecoveryStore';

// ============================================================================
// Types
// ============================================================================

export interface Native3DWidgetManagerProps {
  widgets: Array<{ id: string; widgetDefId: string; position: { x: number; y: number } }>;
  enabled: boolean;
  onGameEnd?: (widgetId: string, score: number, stats: { hits: number; misses: number; maxCombo: number }) => void;
}

// ============================================================================
// Component
// ============================================================================

export function Native3DWidgetManager({ widgets, enabled, onGameEnd }: Native3DWidgetManagerProps) {
  // Get Three.js camera for VR-aware positioning
  const { camera } = useThree();

  // Track previous widget count to detect changes
  const prevWidgetCountRef = useRef(widgets.length);
  const prevTargetCountRef = useRef(0);
  const renderCountRef = useRef(0);
  renderCountRef.current++;

  // Track if we've calculated VR positions (do this once when widgets spawn)
  const [vrPositionsCalculated, setVRPositionsCalculated] = useState(false);

  // ============================================================================
  // VR Crash Recovery
  // ============================================================================

  // Check for safe mode on mount
  useEffect(() => {
    initializeSafeModeFromUrl();
  }, []);

  // Get safe mode and quarantine state
  // IMPORTANT: Don't select functions from the store - they can cause instability
  // Instead, get the data directly and check quarantine status inline
  // Use useShallow to prevent re-renders when object reference changes
  const safeModeActive = useVRSafeMode();
  const crashedWidgetsRecord = useVRCrashRecoveryStore(
    useShallow((s) => s.crashedWidgets)
  );

  // Filter out quarantined widgets
  const safeWidgets = useMemo(() => {
    if (safeModeActive) {
      console.log('[Native3DWidgetManager] Safe mode active - skipping all native 3D widgets');
      return [];
    }
    return widgets.filter((w) => {
      const record = crashedWidgetsRecord[w.id];
      const quarantined = record?.quarantined ?? false;
      if (quarantined) {
        console.log(`[Native3DWidgetManager] Skipping quarantined widget: ${w.id} (${w.widgetDefId})`);
      }
      return !quarantined;
    });
  }, [widgets, safeModeActive, crashedWidgetsRecord]);

  // ============================================================================
  // Spatial Context State
  // ============================================================================

  // Get spatial mode state from store
  const spatialMode = useActiveSpatialMode();
  const passthroughEnabled = usePassthroughEnabled();
  const interactionMode = useSpatialInteractionMode();

  // Get detected surfaces from collision store (populated by XR surface bridge)
  // Note: s.surfaces is a Map - get the Map directly and memoize array conversion
  // to avoid infinite re-renders (Array.from creates new reference every call)
  const surfacesMap = useCollisionStore((s) => s.surfaces);
  const detectedSurfaces = useMemo(
    () => Array.from(surfacesMap.values()),
    [surfacesMap]
  );

  // Get EventBus for widget communication
  const eventBus = useEventBus();

  // Event emitter callback for widgets
  const handleEmitEvent = useCallback(
    (type: string, payload: unknown, sourceWidgetId?: string) => {
      eventBus.emit({
        type,
        scope: 'spatial-widget',
        sourceWidgetId: sourceWidgetId || 'native-3d-widget-manager',
        payload,
        timestamp: Date.now(),
      });
    },
    [eventBus]
  );

  // Log spatial context changes for debugging
  useEffect(() => {
    console.log('[Native3DWidgetManager] Spatial context updated:', {
      spatialMode,
      passthroughEnabled,
      interactionMode,
      detectedSurfaceCount: detectedSurfaces.length,
    });
  }, [spatialMode, passthroughEnabled, interactionMode, detectedSurfaces.length]);

  // Subscribe directly to the store to track any changes
  useEffect(() => {
    console.log('[Native3DWidgetManager] Setting up store subscription');

    const unsubscribe = useCanvasStore.subscribe((state, prevState) => {
      // Guard against undefined state during store hydration
      if (!state?.widgets || !prevState?.widgets) {
        return;
      }

      const currentSize = state.widgets.size;
      const prevSize = prevState.widgets.size;

      if (currentSize !== prevSize) {
        console.log('[Native3DWidgetManager] STORE CHANGE DETECTED:', {
          from: prevSize,
          to: currentSize,
          currentIds: Array.from(state.widgets.keys()),
          prevIds: Array.from(prevState.widgets.keys()),
        });

        // Find removed widgets
        const removedIds = Array.from(prevState.widgets.keys()).filter(
          id => !state.widgets.has(id)
        );
        if (removedIds.length > 0) {
          console.log('[Native3DWidgetManager] WIDGETS REMOVED:', removedIds);
          console.trace('[Native3DWidgetManager] Widget removal stack trace');
        }

        // Find added widgets
        const addedIds = Array.from(state.widgets.keys()).filter(
          id => !prevState.widgets.has(id)
        );
        if (addedIds.length > 0) {
          console.log('[Native3DWidgetManager] WIDGETS ADDED:', addedIds);
        }
      }
    });

    return () => {
      console.log('[Native3DWidgetManager] Cleaning up store subscription');
      unsubscribe();
    };
  }, []);

  // Memoize filtered widgets to prevent new array reference every render
  // Uses safeWidgets (quarantine-filtered) instead of raw widgets
  const targetPracticeWidgets = useMemo(
    () => safeWidgets.filter((w) => w.widgetDefId === 'stickernest.target-practice-game'),
    [safeWidgets]
  );

  const realWorldPortalWidgets = useMemo(
    () => safeWidgets.filter((w) => w.widgetDefId === 'stickernest.real-world-portal'),
    [safeWidgets]
  );

  const arPortalWidgets = useMemo(
    () => safeWidgets.filter((w) => w.widgetDefId === 'stickernest.ar-portal'),
    [safeWidgets]
  );

  const teleportSpotsWidgets = useMemo(
    () => safeWidgets.filter((w) => w.widgetDefId === 'stickernest.teleport-spots'),
    [safeWidgets]
  );

  const bubbleWandWidgets = useMemo(
    () => safeWidgets.filter((w) => w.widgetDefId === 'stickernest.bubble-wand'),
    [safeWidgets]
  );

  const homeBuilderWidgets = useMemo(
    () => safeWidgets.filter((w) => w.widgetDefId === 'stickernest.home-builder'),
    [safeWidgets]
  );

  const modelBrowserWidgets = useMemo(
    () => safeWidgets.filter((w) => w.widgetDefId === 'stickernest.model-browser-3d'),
    [safeWidgets]
  );

  const frisbeeGolfWidgets = useMemo(
    () => safeWidgets.filter((w) => w.widgetDefId === 'stickernest.frisbee-golf-game'),
    [safeWidgets]
  );

  const snareDrumWidgets = useMemo(
    () => safeWidgets.filter((w) => w.widgetDefId === 'stickernest.snare-drum'),
    [safeWidgets]
  );

  const environmentThemeSelectorWidgets = useMemo(
    () => safeWidgets.filter((w) => w.widgetDefId === 'stickernest.environment-theme-selector'),
    [safeWidgets]
  );

  const sceneLightingWidgets = useMemo(
    () => safeWidgets.filter((w) => w.widgetDefId === 'stickernest.scene-lighting'),
    [safeWidgets]
  );

  const retroTV3DWidgets = useMemo(
    () => safeWidgets.filter((w) => w.widgetDefId === 'stickernest.retro-tv-3d'),
    [safeWidgets]
  );

  const dartBoardWidgets = useMemo(
    () => safeWidgets.filter((w) => w.widgetDefId === 'stickernest.dart-board-game'),
    [safeWidgets]
  );

  const companionWidgets = useMemo(
    () => safeWidgets.filter((w) => w.widgetDefId === 'stickernest.companion'),
    [safeWidgets]
  );

  const aquariumWidgets = useMemo(
    () => safeWidgets.filter((w) => w.widgetDefId === 'stickernest.aquarium'),
    [safeWidgets]
  );

  // Track changes in target practice widgets specifically
  useEffect(() => {
    const prevCount = prevTargetCountRef.current;
    if (prevCount !== targetPracticeWidgets.length) {
      console.log('[Native3DWidgetManager] Target practice count changed:', {
        from: prevCount,
        to: targetPracticeWidgets.length,
        renderCount: renderCountRef.current,
        ids: targetPracticeWidgets.map(w => w.id),
      });
      prevTargetCountRef.current = targetPracticeWidgets.length;
    }
  }, [targetPracticeWidgets]);

  // Create a stable map of widget ID to position
  const widgetPositionMap = useMemo(() => {
    const map = new Map<string, [number, number, number]>();
    targetPracticeWidgets.forEach((widget, index) => {
      // Convert 2D position to 3D spatial coordinates
      const basePosition = toSpatialPosition(widget.position);
      // Add horizontal offset for multiple instances (8 meters apart)
      const xOffset = index * 8;
      map.set(widget.id, [basePosition[0] + xOffset, basePosition[1], basePosition[2]]);
    });
    // Add positions for portal widgets (spread them out)
    realWorldPortalWidgets.forEach((widget, index) => {
      map.set(widget.id, [-1 - index * 1.5, 1.5, -1.5]);
    });
    arPortalWidgets.forEach((widget, index) => {
      map.set(widget.id, [1 + index * 1.5, 1.5, -1.5]);
    });
    return map;
  }, [targetPracticeWidgets, realWorldPortalWidgets, arPortalWidgets]);

  // Calculate VR-aware positions for grabbable widgets
  // These should spawn within arm's reach when added in VR mode
  const vrGrabbablePositions = useMemo(() => {
    const positions = new Map<string, [number, number, number]>();

    // Bubble Wand - grabbable, spawn on user's right side
    bubbleWandWidgets.forEach((widget, index) => {
      const spawnResult = calculateGrabbableSpawnPosition(camera, 'right', index);
      positions.set(widget.id, spawnResult.position.toArray());
    });

    // Snare Drum - needs multi-part spawn (drum + 2 sticks)
    // For now, just spawn drum within reach, sticks handled by widget itself
    snareDrumWidgets.forEach((widget, index) => {
      const spawnResult = calculateWidgetSpawnPosition(camera, index);
      positions.set(widget.id, spawnResult.position.toArray());
    });

    return positions;
  }, [camera, bubbleWandWidgets, snareDrumWidgets]);

  // Debug: Log on every render to track widget count changes
  console.log('[Native3DWidgetManager] RENDER:', {
    totalWidgets: widgets.length,
    targetPracticeCount: targetPracticeWidgets.length,
    enabled,
    widgetIds: targetPracticeWidgets.map(w => w.id),
  });

  // Debug: Log what widgets we're receiving and filtering
  useEffect(() => {
    console.log('[Native3DWidgetManager] Widget state changed:', {
      totalWidgets: widgets.length,
      allWidgetDefIds: widgets.map(w => w.widgetDefId),
      targetPracticeCount: targetPracticeWidgets.length,
      targetPracticeIds: targetPracticeWidgets.map(w => w.id),
      positions: Array.from(widgetPositionMap.entries()),
      enabled,
    });
  }, [widgets, targetPracticeWidgets, widgetPositionMap, enabled]);

  return (
    <Spatial3DProvider
      spatialMode={spatialMode}
      passthroughEnabled={passthroughEnabled}
      interactionMode={interactionMode}
      detectedSurfaces={detectedSurfaces}
      onEmitEvent={handleEmitEvent}
    >
      <group name="native-3d-widget-manager">
        {/* Target Practice Game instances - spawned from widget library */}
        {targetPracticeWidgets.map((widget) => {
          const position = widgetPositionMap.get(widget.id) || [0, 1.6, -2];
          return (
            <Widget3DErrorBoundary
              key={widget.id}
              widgetId={widget.id}
              widgetDefId={widget.widgetDefId}
              widgetName="Target Practice"
              position={position}
            >
              <VRShooterGame
                enabled={enabled}
                initialDifficulty="medium"
                position={position}
                onGameEnd={(score, stats) => onGameEnd?.(widget.id, score, stats)}
              />
            </Widget3DErrorBoundary>
          );
        })}

        {/* Real World Portal instances - passthrough windows to reality */}
        {realWorldPortalWidgets.map((widget, index) => {
          const position = widgetPositionMap.get(widget.id) || [-1 - index * 1.5, 1.5, -1.5];
          return (
            <Widget3DErrorBoundary
              key={widget.id}
              widgetId={widget.id}
              widgetDefId={widget.widgetDefId}
              widgetName="Reality Portal"
              position={position}
            >
              <group position={position}>
                <RealWorldPortal3D
                  id={widget.id}
                  width={0.5}
                  height={0.6}
                  shape="rounded"
                  label="Reality Portal"
                  enableShimmer={true}
                  showHandles={true}
                />
              </group>
            </Widget3DErrorBoundary>
          );
        })}

        {/* AR Portal instances - basic passthrough portals */}
        {arPortalWidgets.map((widget, index) => {
          const position = widgetPositionMap.get(widget.id) || [1 + index * 1.5, 1.5, -1.5];
          return (
            <Widget3DErrorBoundary
              key={widget.id}
              widgetId={widget.id}
              widgetDefId={widget.widgetDefId}
              widgetName="AR Portal"
              position={position}
            >
              <group position={position}>
                <ARPortal3D
                  width={0.5}
                  height={0.4}
                  shape="rounded"
                  label="AR Portal"
                />
              </group>
            </Widget3DErrorBoundary>
          );
        })}

        {/* Teleport Spots - only render once (it manages multiple spots internally) */}
        {teleportSpotsWidgets.length > 0 && (
          <Widget3DErrorBoundary
            widgetId={teleportSpotsWidgets[0].id}
            widgetDefId="stickernest.teleport-spots"
            widgetName="Teleport Spots"
          >
            <TeleportSpots3D
              accentColor="#8b5cf6"
              spotSize={0.4}
              enableFade={true}
              showLabels={true}
              allowAdd={true}
            />
          </Widget3DErrorBoundary>
        )}

        {/* Bubble Wand instances - spawns within arm's reach */}
        {bubbleWandWidgets.map((widget, index) => {
          const vrPosition = vrGrabbablePositions.get(widget.id);
          const position: [number, number, number] = vrPosition || [0 + index * 0.5, 1.2, -0.8];
          return (
            <Widget3DErrorBoundary
              key={widget.id}
              widgetId={widget.id}
              widgetDefId={widget.widgetDefId}
              widgetName="Bubble Wand"
              position={position}
            >
              <group position={position}>
                <BubbleWand3D />
              </group>
            </Widget3DErrorBoundary>
          );
        })}

        {/* Home Builder instances */}
        {homeBuilderWidgets.map((widget, index) => {
          // Place each builder instance spread out
          const xOffset = index * 20; // 20 meters apart for building areas
          return (
            <Widget3DErrorBoundary
              key={widget.id}
              widgetId={widget.id}
              widgetDefId={widget.widgetDefId}
              widgetName="Home Builder"
              position={[xOffset, 0, 0]}
            >
              <HomeBuilder3D
                position={[xOffset, 0, 0]}
                showGrid={true}
                initialMode="wall"
              />
            </Widget3DErrorBoundary>
          );
        })}

        {/* Model Browser instances */}
        {modelBrowserWidgets.map((widget, index) => (
          <Widget3DErrorBoundary
            key={widget.id}
            widgetId={widget.id}
            widgetDefId={widget.widgetDefId}
            widgetName="Model Browser"
            position={[-1.5 - index * 0.8, 1.5, -1]}
          >
            <ModelBrowser3D
              position={[-1.5 - index * 0.8, 1.5, -1]}
              visible={true}
            />
          </Widget3DErrorBoundary>
        ))}

        {/* Frisbee Golf Game instances */}
        {frisbeeGolfWidgets.map((widget, index) => {
          // Place each frisbee golf instance spread out
          const xOffset = index * 30; // 30 meters apart for course space
          return (
            <Widget3DErrorBoundary
              key={widget.id}
              widgetId={widget.id}
              widgetDefId={widget.widgetDefId}
              widgetName="Frisbee Golf"
              position={[xOffset, 0, -5]}
            >
              <FrisbeeGolfGame
                enabled={enabled}
                position={[xOffset, 0, -5]}
              />
            </Widget3DErrorBoundary>
          );
        })}

        {/* Snare Drum instances - spawns within arm's reach */}
        {snareDrumWidgets.map((widget, index) => {
          const vrPosition = vrGrabbablePositions.get(widget.id);
          const position: [number, number, number] = vrPosition || [0 + index * 0.8, 0.9, -0.6];
          return (
            <Widget3DErrorBoundary
              key={widget.id}
              widgetId={widget.id}
              widgetDefId={widget.widgetDefId}
              widgetName="Snare Drum"
              position={position}
            >
              <SnareDrum3D
                position={position}
                volume={0.8}
                onHit={(hit) => {
                  console.log(`[SnareDrum ${widget.id}] Hit! velocity=${hit.velocity}, articulation=${hit.articulation}`);
                }}
              />
            </Widget3DErrorBoundary>
          );
        })}

        {/* Environment Theme Selector instances */}
        {environmentThemeSelectorWidgets.map((widget, index) => (
          <Widget3DErrorBoundary
            key={widget.id}
            widgetId={widget.id}
            widgetDefId={widget.widgetDefId}
            widgetName="Theme Selector"
            position={[0.8 + index * 0.5, 1.5, -1.2]}
          >
            <EnvironmentThemeSelector3D
              position={[0.8 + index * 0.5, 1.5, -1.2]}
              visible={true}
            />
          </Widget3DErrorBoundary>
        ))}

        {/* Scene Lighting instances */}
        {sceneLightingWidgets.map((widget, index) => (
          <Widget3DErrorBoundary
            key={widget.id}
            widgetId={widget.id}
            widgetDefId={widget.widgetDefId}
            widgetName="Scene Lighting"
            position={[-0.6 - index * 0.5, 1.5, -1.0]}
          >
            <SceneLighting3D
              position={[-0.6 - index * 0.5, 1.5, -1.0]}
              visible={true}
            />
          </Widget3DErrorBoundary>
        ))}

        {/* Retro TV 3D instances */}
        {retroTV3DWidgets.map((widget, index) => (
          <Widget3DErrorBoundary
            key={widget.id}
            widgetId={widget.id}
            widgetDefId={widget.widgetDefId}
            widgetName="Retro TV"
            position={[1.5 + index * 0.8, 1.2, -1.5]}
          >
            <RetroTV3D
              widgetId={widget.id}
              position={[1.5 + index * 0.8, 1.2, -1.5]}
              scale={1}
              initialPower={true}
              initialChannel={1}
              enableHaptics={true}
              enableSound={true}
            />
          </Widget3DErrorBoundary>
        ))}

        {/* Dart Board Game instances */}
        {dartBoardWidgets.map((widget, index) => {
          // Place each instance spread out if multiple
          const xOffset = index * 5;
          const position = widgetPositionMap.get(widget.id) || [xOffset, 1.6, -2.5];
          return (
            <Widget3DErrorBoundary
              key={widget.id}
              widgetId={widget.id}
              widgetDefId={widget.widgetDefId}
              widgetName="Dart Board"
              position={position}
            >
              <DartBoardGame
                enabled={enabled}
                position={position}
              />
            </Widget3DErrorBoundary>
          );
        })}

        {/* Robo Companion instances */}
        {companionWidgets.map((widget, index) => (
          <Widget3DErrorBoundary
            key={widget.id}
            widgetId={widget.id}
            widgetDefId={widget.widgetDefId}
            widgetName="Companion"
            position={[0.5 + index * 1.5, 0, -1]}
          >
            <group position={[0.5 + index * 1.5, 0, -1]}>
              <Companion3D
                name="Robo-Friend"
                scale={0.3}
                active={true}
              />
            </group>
          </Widget3DErrorBoundary>
        ))}

        {/* Aquarium instances */}
        {aquariumWidgets.map((widget, index) => {
          const position: [number, number, number] = [0 + index * 1.6, 0.6, -1.6];
          return (
            <Widget3DErrorBoundary
              key={widget.id}
              widgetId={widget.id}
              widgetDefId={widget.widgetDefId}
              widgetName="Aquarium"
              position={position}
            >
              <Aquarium3D position={position} />
            </Widget3DErrorBoundary>
          );
        })}

        {/* Placed Models Environment - Persists independently of the browser widget */}
        {!safeModeActive && (
          <Widget3DErrorBoundary
            widgetId="placed-models-renderer"
            widgetDefId="placed-models-renderer"
            widgetName="Placed Models"
          >
            <PlacedModelsRenderer />
          </Widget3DErrorBoundary>
        )}
      </group>
    </Spatial3DProvider>
  );
}

export default Native3DWidgetManager;
