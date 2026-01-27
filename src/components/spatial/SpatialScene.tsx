/**
 * StickerNest - SpatialScene
 *
 * The 3D scene content for VR/AR modes.
 * This component renders widgets, entities, and canvases in 3D space.
 * Includes AR hit testing for mobile and VR teleportation for headsets.
 *
 * Key features:
 * - Renders 2D canvas widgets as 3D panels
 * - Spatial stickers for anchored content
 * - VR teleportation and AR hit testing
 * - Room visualization and occlusion for AR
 */

import { useState, useCallback, useMemo, useEffect } from 'react';
import { useActiveSpatialMode, useSpatialModeStore, useSpatialInteractionMode } from '../../state/useSpatialModeStore';
import {
  useSpatialStickerStore,
  useDetectedQRCodes,
} from '../../state/useSpatialStickerStore';
import { useSpatialEnvironmentStore } from '../../state/useSpatialEnvironmentStore';
import { useCanvasStore } from '../../state/useCanvasStore';
import { useUndoRedoStore } from '../../state/useUndoRedoStore';
import { ARHitTest, ARPlacedObject } from './ARHitTest';
import { VRTeleport } from './VRTeleport';
import {
  VRToolHubSleek,
  WristMenu,
  Spatial3DWidgetLibrary,
  type XRToolType,
  RoomVisualizer,
  OcclusionLayer,
  RoomSetupGuide,
  vrLog,
} from './xr';
import { SpatialStickerManager } from './stickers';
import { SpatialWidgetContainer } from './widgets';
import { SpatialSticker } from '../../types/spatialEntity';

// Extracted scene components
import {
  Native3DWidgetManager,
  FloatingWidgetButton,
  ARPlayspaceBoundary,
  PlacedMarkerObject,
  VRRecoveryPanel,
  type PlacedMarker,
} from './scene';

// VR crash recovery
import { useVRSafeMode, useCrashedWidgets } from '../../state/useVRCrashRecoveryStore';

// ============================================================================
// Main SpatialScene Component
// ============================================================================

export function SpatialScene() {
  const spatialMode = useActiveSpatialMode();
  const sessionState = useSpatialModeStore((s) => s.sessionState);
  const targetMode = useSpatialModeStore((s) => s.targetMode);
  const interactionMode = useSpatialInteractionMode();
  const isEditMode = interactionMode === 'edit';
  const [placedObjects, setPlacedObjects] = useState<PlacedMarker[]>([]);
  const [activeTool, setActiveTool] = useState<XRToolType>('select');

  // VR crash recovery state
  const safeModeActive = useVRSafeMode();
  const crashedWidgets = useCrashedWidgets();

  // Room mapping settings - DEFAULT TO TRUE IN AR MODE for boundary visibility
  const [showRoomVisualization, setShowRoomVisualization] = useState(true);
  const [enableOcclusion, setEnableOcclusion] = useState(true);

  // Widget library visibility - starts visible in XR modes for discoverability
  const [showWidgetLibrary, setShowWidgetLibrary] = useState(false);

  // Environment-specific physics
  const ambientScene = useSpatialEnvironmentStore((s) => s.ambientScene);
  const isMoonLike = ambientScene.type === 'earth-orbit';
  const gravity = isMoonLike ? -1.625 : -9.8;
  const jumpForce = isMoonLike ? 3.0 : 4.0; // Standard jump on earth, floaty on moon

  // Effective mode considers transitioning states
  // When sessionState is 'requesting', use targetMode to determine what to render
  // When 'active', spatialMode (from activeMode) is already set correctly
  const effectiveMode = useMemo(() => {
    if (sessionState === 'requesting' && targetMode) {
      return targetMode;
    }
    return spatialMode;
  }, [spatialMode, sessionState, targetMode]);

  // Debug logging - also log to VR panel so we can see mode changes in headset
  useEffect(() => {
    const msg = `[Mode] spatial=${spatialMode} session=${sessionState} target=${targetMode} effective=${effectiveMode} interaction=${interactionMode}`;
    console.log('[SpatialScene] Mode state:', {
      spatialMode,
      sessionState,
      targetMode,
      effectiveMode,
      interactionMode,
      isEditMode,
    });
    vrLog(msg);
  }, [spatialMode, sessionState, targetMode, effectiveMode, interactionMode, isEditMode]);

  // COMPREHENSIVE DEBUG: Monitor xrStore session every 2 seconds
  useEffect(() => {
    const checkSession = () => {
      // Import dynamically to avoid circular deps
      import('../spatial/xrStore').then(({ xrStore }) => {
        const xrSession = xrStore.getState().session;
        const storeState = useSpatialModeStore.getState();
        const status = `[MONITOR] xrSession=${xrSession ? 'ACTIVE' : 'null'} mode=${storeState.activeMode} state=${storeState.sessionState}`;
        console.log(status);
        vrLog(status);

        // CRITICAL: Log if there's a mismatch
        if (xrSession && storeState.activeMode === 'desktop') {
          const warning = '[MISMATCH] xrSession active but mode is desktop!';
          console.error(warning);
          vrLog(warning);
        }
        if (!xrSession && storeState.activeMode !== 'desktop' && storeState.sessionState === 'active') {
          const warning = '[MISMATCH] No xrSession but mode is ' + storeState.activeMode;
          console.error(warning);
          vrLog(warning);
        }
      });
    };

    // Check immediately and then every 2 seconds
    checkSession();
    const interval = setInterval(checkSession, 2000);
    return () => clearInterval(interval);
  }, []);

  // Canvas widgets from the main canvas store
  // These are the actual widgets that users have placed on their 2D canvas
  // IMPORTANT: Don't use useWidgets() or useSelectedIds() directly - they create new arrays every render causing infinite loops!
  // Access the raw Map/Set and convert to array with useMemo for stable references (same pattern as spatialStickers)
  const widgetsMap = useCanvasStore((state) => state?.widgets ?? new Map());
  const canvasWidgets = useMemo(
    () => Array.from(widgetsMap.values()),
    [widgetsMap]
  );
  const selectionSet = useCanvasStore((state) => state?.selection?.selectedIds ?? new Set());
  const selectedWidgetIds = useMemo(
    () => Array.from(selectionSet),
    [selectionSet]
  );
  const selectWidget = useCanvasStore((state) => state.select);
  const updateWidget = useCanvasStore((state) => state.updateWidget);

  // Primary selected widget (for single selection operations)
  const primarySelectedWidgetId = selectedWidgetIds.length > 0 ? selectedWidgetIds[0] : undefined;

  // Native 3D widget IDs - these render directly in Three.js, not as iframes
  // They should be excluded from SpatialWidgetContainer to avoid double rendering
  const NATIVE_3D_WIDGET_IDS = useMemo(() => new Set([
    'stickernest.target-practice-game',
    'stickernest.frisbee-golf-game',
    'stickernest.real-world-portal',
    'stickernest.ar-portal',
    'stickernest.teleport-spots',
    'stickernest.bubble-wand',
    'stickernest.home-builder',
    'stickernest.model-browser-3d',
    'stickernest.snare-drum',
    'stickernest.environment-theme-selector',
    'stickernest.scene-lighting',
    'stickernest.retro-tv-3d',
    'stickernest.dart-board-game',
    'stickernest.companion', // Robo companion with Floor is Lava game
  ]), []);

  // Filter widgets for SpatialWidgetContainer (exclude native 3D widgets)
  const iframeWidgets = useMemo(
    () => canvasWidgets.filter(w => !NATIVE_3D_WIDGET_IDS.has(w.widgetDefId)),
    [canvasWidgets, NATIVE_3D_WIDGET_IDS]
  );

  // Debug: Log widget data
  useEffect(() => {
    console.log('[SpatialScene] Canvas widgets:', {
      widgetsMapSize: widgetsMap.size,
      canvasWidgetsCount: canvasWidgets.length,
      iframeWidgetsCount: iframeWidgets.length,
      native3DWidgetsCount: canvasWidgets.length - iframeWidgets.length,
      effectiveMode,
      shouldRenderWidgets: effectiveMode !== 'desktop',
      widgets: canvasWidgets.map(w => ({
        id: w.id,
        name: w.name,
        widgetDefId: w.widgetDefId,
        visible: w.visible,
        position: w.position,
        isNative3D: NATIVE_3D_WIDGET_IDS.has(w.widgetDefId),
      })),
    });
  }, [widgetsMap, canvasWidgets, iframeWidgets, effectiveMode, NATIVE_3D_WIDGET_IDS]);

  // Spatial sticker state
  // IMPORTANT: Don't call functions inside Zustand selectors - it creates new references every render!
  // Access the raw Map and convert to array with useMemo for stable references
  const spatialStickersMap = useSpatialStickerStore((state) => state.spatialStickers);
  const spatialStickers = useMemo(
    () => Array.from(spatialStickersMap.values()),
    [spatialStickersMap]
  );
  const selectedStickerId = useSpatialStickerStore((state) => state.selectedSpatialStickerId);
  const selectSticker = useSpatialStickerStore((state) => state.selectSpatialSticker);
  const persistentAnchors = useSpatialStickerStore((state) => state.persistentAnchors);
  const showDebugInfo = useSpatialStickerStore((state) => state.showDebugInfo);
  const detectedQRCodes = useDetectedQRCodes();

  // Convert Maps to the format expected by SpatialStickerManager
  const detectedQRCodesMap = useMemo(() => {
    const map = new Map<string, { position: [number, number, number]; rotation: [number, number, number, number] }>();
    detectedQRCodes.forEach((code, content) => {
      map.set(content, { position: code.position, rotation: code.rotation });
    });
    return map;
  }, [detectedQRCodes]);

  const persistentAnchorsMap = useMemo(() => {
    const map = new Map<string, { position: [number, number, number]; rotation: [number, number, number, number] }>();
    persistentAnchors.forEach((anchor, handle) => {
      map.set(handle, { position: anchor.position, rotation: anchor.rotation });
    });
    return map;
  }, [persistentAnchors]);

  // Handle AR object placement
  const handleARPlace = useCallback(
    (position: [number, number, number], rotation: [number, number, number, number]) => {
      const newObject: PlacedMarker = {
        id: `placed-${Date.now()}`,
        position,
        rotation,
      };
      setPlacedObjects((prev) => [...prev, newObject]);
    },
    []
  );

  // Handle VR teleportation
  const handleTeleport = useCallback((position: [number, number, number]) => {
    console.log('Teleported to:', position);
  }, []);

  // Handle XR toolbar actions
  const handleToolChange = useCallback((tool: XRToolType) => {
    setActiveTool(tool);
    console.log('XR Tool changed:', tool);
  }, []);

  const handleAddWidget = useCallback(() => {
    console.log('Add widget requested from XR toolbar');
    setShowWidgetLibrary((prev) => !prev);
  }, []);

  // Get undo/redo actions from the unified store
  const undoAction = useUndoRedoStore((state) => state.undo);
  const redoAction = useUndoRedoStore((state) => state.redo);

  const handleUndo = useCallback(() => {
    console.log('Undo requested from XR toolbar');
    const success = undoAction();
    if (success) {
      console.log('Undo successful');
    } else {
      console.log('Nothing to undo');
    }
  }, [undoAction]);

  const handleRedo = useCallback(() => {
    console.log('Redo requested from XR toolbar');
    const success = redoAction();
    if (success) {
      console.log('Redo successful');
    } else {
      console.log('Nothing to redo');
    }
  }, [redoAction]);

  const handleSettings = useCallback(() => {
    console.log('Settings requested from XR toolbar');
    // TODO: Open settings panel
  }, []);

  // Handle spatial sticker click
  const handleStickerClick = useCallback((sticker: SpatialSticker) => {
    selectSticker(sticker.id);
    console.log('Spatial sticker clicked:', sticker.name);
  }, [selectSticker]);

  // Handle widget launch from sticker
  const handleLaunchWidget = useCallback((widgetDefId: string, sticker: SpatialSticker) => {
    console.log('Launch widget:', widgetDefId, 'from sticker:', sticker.name);
    // TODO: Connect to widget spawning system
  }, []);

  // Handle widget toggle from sticker
  const handleToggleWidget = useCallback((widgetInstanceId: string, sticker: SpatialSticker) => {
    console.log('Toggle widget:', widgetInstanceId, 'from sticker:', sticker.name);
    // TODO: Connect to widget visibility system
  }, []);

  // Handle event emission from sticker
  const handleEmitEvent = useCallback((event: string, sticker: SpatialSticker) => {
    console.log('Emit event:', event, 'from sticker:', sticker.name);
    // TODO: Connect to EventBus
  }, []);

  // Handle pipeline execution from sticker
  const handleRunPipeline = useCallback((pipelineId: string, sticker: SpatialSticker) => {
    console.log('Run pipeline:', pipelineId, 'from sticker:', sticker.name);
    // TODO: Connect to pipeline execution system
  }, []);

  // Handle widget selection in 3D space
  const handleWidgetSelect = useCallback((widgetId: string) => {
    vrLog(`[Scene] handleWidgetSelect: ${widgetId}`);
    vrLog(`[Scene] Calling selectWidget store action`);
    selectWidget(widgetId, false); // false = not additive (single select)
    vrLog(`[Scene] selectWidget completed`);
    console.log('Widget selected in 3D:', widgetId);
  }, [selectWidget]);

  // Handle widget transform changes from 3D manipulation
  const handleWidgetTransformChange = useCallback((
    widgetId: string,
    transform: {
      position?: [number, number, number];
      rotation?: [number, number, number];
      scale?: number;
    }
  ) => {
    // Convert 3D position back to 2D canvas coordinates if needed
    // For now, log the transform - full sync will come in Phase 6+
    console.log('Widget transform changed in 3D:', widgetId, transform);

    // If we have position, we could convert it back to 2D
    // This would require the inverse of toSpatialPosition
    // For MVP, we track 3D-specific positions separately
  }, [updateWidget]);

  // Auto-show widget library when entering XR mode for discoverability
  useEffect(() => {
    if ((effectiveMode === 'vr' || effectiveMode === 'ar') && sessionState === 'active') {
      // Show widget library briefly to let user know it's available
      console.log('[SpatialScene] XR session active, widget library available');
    }
  }, [effectiveMode, sessionState]);

  // Check if we're in any 3D mode (VR, AR, or desktop preview)
  const is3DMode = effectiveMode === 'vr' || effectiveMode === 'ar' || effectiveMode === 'desktop';

  return (
    <group name="spatial-scene-root">
      {/* VR Tool Hub Sleek - Modern glassmorphic toolbar (available in all 3D modes) */}
      {is3DMode && (
        <VRToolHubSleek
          onToolChange={handleToolChange}
          onAddWidget={handleAddWidget}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onSettings={handleSettings}
        />
      )}

      {/* Wrist Menu - Hand tracking wrist-mounted menu (available in all 3D modes) */}
      {is3DMode && (
        <WristMenu
          hand="left"
          accentColor="#8b5cf6"
          actions={[
            {
              id: 'add-widget',
              icon: '⊞',
              label: 'Add',
              color: '#8b5cf6',
              onClick: handleAddWidget,
            },
            {
              id: 'undo',
              icon: '↩',
              label: 'Undo',
              onClick: handleUndo,
            },
            {
              id: 'redo',
              icon: '↪',
              label: 'Redo',
              onClick: handleRedo,
            },
          ]}
        />
      )}

      {/* VR Recovery Panel - shown when widgets have crashed or safe mode is active */}
      {is3DMode && (safeModeActive || crashedWidgets.length > 0) && (
        <VRRecoveryPanel
          position={[-0.8, 1.6, -0.8]}
          visible={true}
        />
      )}


      {/* Floating Widget Library Button (visible in all 3D modes) */}
      {is3DMode && (
        <FloatingWidgetButton
          position={[-1.2, 1.5, -1.0]}
          onClick={() => setShowWidgetLibrary((prev) => !prev)}
          isLibraryOpen={showWidgetLibrary}
        />
      )}

      {/* Spatial 3D Widget Library - native 3D games/widgets only */}
      <Spatial3DWidgetLibrary
        visible={showWidgetLibrary}
        onClose={() => setShowWidgetLibrary(false)}
        position={[0, 1.5, -1.0]}
      />

      {/* VR Teleportation (only in VR mode) */}
      <VRTeleport
        initialPosition={[0, 0, 0]}
        floorSize={[20, 20]}
        enabled={effectiveMode === 'vr'}
        onTeleport={handleTeleport}
        gravity={gravity}
        jumpForce={jumpForce}
      />

      {/* AR Room Mapping - Occlusion Layer (renders first for proper depth) */}
      {/* In AR mode, detected surfaces act as colliders for virtual content */}
      {effectiveMode === 'ar' && enableOcclusion && (
        <OcclusionLayer renderOrder={0} />
      )}

      {/* AR Room Visualization - Real-world surface detection for mixed reality */}
      {/* Planes = walls, floors, tables. Meshes = detailed room geometry (Quest 3+) */}
      {/* Lower opacity (0.15/0.08) for true mixed reality - see real world through */}
      {effectiveMode === 'ar' && (
        <RoomVisualizer
          showPlanes={true}
          showMesh={true}
          showLabels={showRoomVisualization}
          showStats={showRoomVisualization}
          planeOpacity={0.15}
          meshOpacity={0.08}
        />
      )}

      {/* AR Playspace Boundary Indicator */}
      {effectiveMode === 'ar' && (
        <ARPlayspaceBoundary />
      )}

      {/* AR Room Setup Guide (shown when no room data available) */}
      {effectiveMode === 'ar' && (
        <RoomSetupGuide
          onDismiss={() => console.log('Room setup guide dismissed')}
        />
      )}

      {/* AR Hit Test Indicator (only in AR mode) */}
      <ARHitTest
        enabled={effectiveMode === 'ar'}
        onPlace={handleARPlace}
        indicatorColor="#8b5cf6"
        indicatorSize={0.12}
      />

      {/* AR Placed Objects (render after occlusion for proper depth sorting) */}
      <group renderOrder={1}>
        {placedObjects.map((obj) => (
          <ARPlacedObject key={obj.id} position={obj.position} rotation={obj.rotation}>
            <PlacedMarkerObject position={[0, 0, 0]} />
          </ARPlacedObject>
        ))}
      </group>

      {/* Spatial Stickers (both VR and AR) */}
      <group renderOrder={2}>
        <SpatialStickerManager
          stickers={spatialStickers}
          selectedStickerId={selectedStickerId ?? undefined}
          detectedQRCodes={detectedQRCodesMap}
          persistentAnchors={persistentAnchorsMap}
          onStickerClick={handleStickerClick}
          onLaunchWidget={handleLaunchWidget}
          onToggleWidget={handleToggleWidget}
          onEmitEvent={handleEmitEvent}
          onRunPipeline={handleRunPipeline}
          debug={showDebugInfo}
        />
      </group>

      {/* Canvas widgets rendered in 3D space (excludes native 3D widgets like games) */}
      {/* Only render when NOT in desktop mode to prevent double-rendering with CanvasRenderer */}
      {effectiveMode !== 'desktop' && (
        <SpatialWidgetContainer
          widgets={iframeWidgets}
          selectedWidgetId={primarySelectedWidgetId}
          onWidgetSelect={handleWidgetSelect}
          onWidgetTransformChange={handleWidgetTransformChange}
          interactive={isEditMode && (activeTool === 'select' || activeTool === 'move')}
          forceRender={false}
        />
      )}

      {/* Native 3D Widget Pipelines - Rendered based on canvas widget store */}
      {/* Target Practice Game - spawned when stickernest.target-practice-game widget exists */}
      {/* Works in all 3D modes: VR, AR, and desktop preview */}
      <Native3DWidgetManager
        widgets={canvasWidgets}
        enabled={is3DMode}
        onGameEnd={(widgetId, score, stats) => {
          console.log(`[${widgetId}] Game over! Score: ${score}, Hits: ${stats.hits}, Misses: ${stats.misses}, Max Combo: ${stats.maxCombo}`);
        }}
      />
    </group>
  );
}

export default SpatialScene;
