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

import { useEffect, useMemo } from 'react';
import { VRShooterGame } from '../widgets';
import { toSpatialPosition } from '../../../utils/spatialCoordinates';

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
  // Filter widgets to find native 3D widgets
  const targetPracticeWidgets = widgets.filter(
    (w) => w.widgetDefId === 'stickernest.target-practice-game'
  );

  // Convert 2D widget positions to 3D spatial positions with offset for multiple instances
  const widgetPositions = useMemo(() => {
    return targetPracticeWidgets.map((widget, index) => {
      // Convert 2D position to 3D spatial coordinates
      const basePosition = toSpatialPosition(widget.position);
      // Add horizontal offset for multiple instances (8 meters apart)
      const xOffset = index * 8;
      return [basePosition[0] + xOffset, basePosition[1], basePosition[2]] as [number, number, number];
    });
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
      positions: widgetPositions,
      enabled,
    });
  }, [widgets, targetPracticeWidgets, widgetPositions, enabled]);

  return (
    <group name="native-3d-widget-manager">
      {/* Target Practice Game instances - spawned from widget library */}
      {targetPracticeWidgets.map((widget, index) => (
        <VRShooterGame
          key={widget.id}
          enabled={enabled}
          initialDifficulty="medium"
          position={widgetPositions[index]}
          onGameEnd={(score, stats) => onGameEnd?.(widget.id, score, stats)}
        />
      ))}

      {/* No default game - must add via widget library */}
    </group>
  );
}

export default Native3DWidgetManager;
