/**
 * Native 3D Widget Manager
 *
 * Manages native 3D widgets (widgets that render directly in Three.js, not in iframes).
 * When a widget with a native 3D implementation is added to the canvas,
 * this manager renders the corresponding 3D component in the spatial scene.
 *
 * Currently supports:
 * - stickernest.target-practice-game -> VRShooterGame
 */

import { useEffect, useMemo, useRef } from 'react';
import { VRShooterGame } from '../widgets';
import { toSpatialPosition } from '../../../utils/spatialCoordinates';
import { useCanvasStore } from '../../../state/useCanvasStore';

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
  // Track previous widget count to detect changes
  const prevWidgetCountRef = useRef(widgets.length);
  const prevTargetCountRef = useRef(0);
  const renderCountRef = useRef(0);
  renderCountRef.current++;

  // Subscribe directly to the store to track any changes
  useEffect(() => {
    console.log('[Native3DWidgetManager] Setting up store subscription');

    const unsubscribe = useCanvasStore.subscribe((state, prevState) => {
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
  const targetPracticeWidgets = useMemo(
    () => widgets.filter((w) => w.widgetDefId === 'stickernest.target-practice-game'),
    [widgets]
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
    return map;
  }, [targetPracticeWidgets]);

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
    <group name="native-3d-widget-manager">
      {/* Target Practice Game instances - spawned from widget library */}
      {targetPracticeWidgets.map((widget) => {
        const position = widgetPositionMap.get(widget.id) || [0, 1.6, -2];
        return (
          <VRShooterGame
            key={widget.id}
            enabled={enabled}
            initialDifficulty="medium"
            position={position}
            onGameEnd={(score, stats) => onGameEnd?.(widget.id, score, stats)}
          />
        );
      })}

      {/* No default game - must add via widget library */}
    </group>
  );
}

export default Native3DWidgetManager;
