/**
 * StickerNest - SpatialWidgetContainer
 *
 * Container component that renders multiple widgets in 3D space.
 * Manages widget selection, transforms, and visibility.
 *
 * HIERARCHY ARCHITECTURE:
 * - Widget hierarchy is managed by TransformService (shared with 2D canvas)
 * - Each SpatialWidget registers with useTransformRegistration hook
 * - World transforms are computed from parent-child relationships
 * - Widgets render at their world positions (hierarchy already applied)
 * - Moving a parent in 2D canvas automatically moves children in VR
 *
 * The container renders a flat list because world transforms are pre-computed.
 * Nested Three.js groups are NOT needed for transform inheritance.
 */

import React, { useCallback, useMemo, useEffect } from 'react';
import type { WidgetInstance } from '../../../types/domain';
import { useActiveSpatialMode } from '../../../state/useSpatialModeStore';
import { toSpatialPosition, toSpatialSize, DEFAULT_WIDGET_Z } from '../../../utils/spatialCoordinates';
import { SpatialWidget } from './SpatialWidget';
import { vrLog } from '../xr/VRDebugPanel';
import { useTransformStore } from '../../../state/useTransformStore';

// ============================================================================
// Native 3D Widgets (rendered by Native3DWidgetManager, not as 2D panels)
// ============================================================================

/**
 * Widget IDs that have native 3D implementations.
 * These are rendered directly in Three.js by Native3DWidgetManager,
 * so they should NOT be rendered as 2D iframe panels.
 */
const NATIVE_3D_WIDGET_IDS = new Set([
  // Games
  'stickernest.target-practice-game',
  'stickernest.frisbee-golf-game',
  'stickernest.dart-board-game',
  // Navigation
  'stickernest.real-world-portal',
  'stickernest.ar-portal',
  'stickernest.teleport-spots',
  // Interactive
  'stickernest.bubble-wand',
  'stickernest.snare-drum',
  'stickernest.aquarium',
  'stickernest.companion',
  'stickernest.parrot',
  // Building
  'stickernest.home-builder',
  // Media
  'stickernest.model-browser-3d',
  'stickernest.retro-tv-3d',
  'stickernest.media-screen-3d',
  'stickernest.media-controller',
  'stickernest.youtube-playlist',
  'stickernest.spatial-media-controller',
  // Environment
  'stickernest.environment-theme-selector',
  'stickernest.scene-lighting',
  'stickernest.environment-control',
  // Library (data-driven 3D assets)
  'stickernest.book3d',
]);

// ============================================================================
// Types
// ============================================================================

export interface SpatialWidgetContainerProps {
  /** Widget instances to render */
  widgets: WidgetInstance[];
  /** Currently selected widget ID */
  selectedWidgetId?: string;
  /** Called when a widget is selected */
  onWidgetSelect?: (widgetId: string) => void;
  /** Called when widget transforms change */
  onWidgetTransformChange?: (
    widgetId: string,
    transform: {
      position?: [number, number, number];
      rotation?: [number, number, number];
      scale?: number;
      size?: { width: number; height: number };
    }
  ) => void;
  /** Base Z position for all widgets */
  baseZ?: number;
  /** Enable interactions */
  interactive?: boolean;
  /** Show debug info */
  debug?: boolean;
  /** Force render even in desktop mode (for transitions) */
  forceRender?: boolean;
}

// ============================================================================
// Main Component
// ============================================================================

export function SpatialWidgetContainer({
  widgets,
  selectedWidgetId,
  onWidgetSelect,
  onWidgetTransformChange,
  baseZ = DEFAULT_WIDGET_Z,
  interactive = true,
  debug = false,
  forceRender = false,
}: SpatialWidgetContainerProps) {
  const spatialMode = useActiveSpatialMode();
  // Use selectors to avoid re-renders on every store state change
  const getAncestors = useTransformStore(state => state.getAncestors);
  const getChildrenFromStore = useTransformStore(state => state.getChildren);

  // Filter to visible widgets only, excluding native 3D widgets
  // Native 3D widgets are rendered by Native3DWidgetManager directly in Three.js
  const visibleWidgets = useMemo(() => {
    return widgets.filter((w) => {
      // Skip hidden widgets
      if (w.visible === false) return false;
      // Skip native 3D widgets - they render directly in Three.js
      if (NATIVE_3D_WIDGET_IDS.has(w.widgetDefId)) return false;
      return true;
    });
  }, [widgets]);

  // Compute z-offsets based on hierarchy depth (children render in front of parents)
  const widgetZOffsets = useMemo(() => {
    const offsets = new Map<string, number>();
    visibleWidgets.forEach((w) => {
      // Get depth from transform store (falls back to 0 if not registered yet)
      const ancestors = getAncestors(w.id);
      const depth = ancestors.length;
      // Each depth level adds 0.02 meters forward (closer to user)
      offsets.set(w.id, depth * 0.02);
    });
    return offsets;
  }, [visibleWidgets, getAncestors, getChildrenFromStore]);

  // Handle widget click
  const handleWidgetClick = useCallback(
    (widget: WidgetInstance) => {
      vrLog(`[Container] handleWidgetClick: ${widget.id}`);
      if (onWidgetSelect) {
        vrLog(`[Container] Calling onWidgetSelect`);
        onWidgetSelect(widget.id);
      } else {
        vrLog(`[Container] NO onWidgetSelect callback!`);
      }
    },
    [onWidgetSelect]
  );

  // Handle position change
  const handlePositionChange = useCallback(
    (widgetId: string, position: [number, number, number]) => {
      onWidgetTransformChange?.(widgetId, { position });
    },
    [onWidgetTransformChange]
  );

  // Handle rotation change
  const handleRotationChange = useCallback(
    (widgetId: string, rotation: [number, number, number]) => {
      onWidgetTransformChange?.(widgetId, { rotation });
    },
    [onWidgetTransformChange]
  );

  // Handle size change
  const handleSizeChange = useCallback(
    (widgetId: string, width: number, height: number) => {
      onWidgetTransformChange?.(widgetId, { size: { width, height } });
    },
    [onWidgetTransformChange]
  );

  // Debug logging
  useEffect(() => {
    console.log('[SpatialWidgetContainer] Rendering state:', {
      spatialMode,
      forceRender,
      shouldRender: spatialMode !== 'desktop' || forceRender,
      totalWidgets: widgets.length,
      visibleWidgets: visibleWidgets.length,
    });

    if (debug) {
      visibleWidgets.forEach((w, i) => {
        const pos3D = toSpatialPosition(w.position, DEFAULT_WIDGET_Z);
        const size3D = toSpatialSize({ width: w.width, height: w.height });
        const ancestors = getAncestors(w.id);
        const children = getChildrenFromStore(w.id);
        console.log(`[Widget ${i}] "${w.name || w.widgetDefId}":`, {
          id: w.id,
          '2D pos': w.position,
          '2D size': { width: w.width, height: w.height },
          '3D pos': pos3D,
          '3D size': size3D,
          parentId: w.parentId ?? '(root)',
          depth: ancestors.length,
          children: children.length > 0 ? children : '(none)',
          zOffset: widgetZOffsets.get(w.id) ?? 0,
        });
      });
    }
  }, [spatialMode, forceRender, widgets.length, visibleWidgets, debug, getAncestors, getChildrenFromStore, widgetZOffsets]);

  // Only render in VR/AR modes (or when forceRender is true)
  if (spatialMode === 'desktop' && !forceRender) {
    return null;
  }

  return (
    <group name="spatial-widget-container">
      {visibleWidgets.map((widget) => (
        <SpatialWidget
          key={widget.id}
          widget={widget}
          selected={widget.id === selectedWidgetId}
          onClick={handleWidgetClick}
          onPositionChange={handlePositionChange}
          onRotationChange={handleRotationChange}
          onSizeChange={handleSizeChange}
          zOffset={widgetZOffsets.get(widget.id) ?? 0}
          interactive={interactive}
          debug={debug}
          accentColor="#8b5cf6"
        />
      ))}
    </group>
  );
}

export default SpatialWidgetContainer;
