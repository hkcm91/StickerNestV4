/**
 * StickerNest - Widget3DContainer
 *
 * Container for Widget3D instances in VR/AR space.
 * Converts 2D canvas widgets to 3D and renders them.
 * Only renders widgets that have actual content - no placeholders.
 */

import React, { useState, useCallback, useMemo } from 'react';
import { Widget3D, type Widget3DData } from './Widget3D';
import { useActiveSpatialMode } from '../../../state/useSpatialModeStore';
import { useCanvasStore } from '../../../state/useCanvasStore';
import type { WidgetInstance } from '../../../types/domain';
import { getBuiltinWidget } from '../../../widgets/builtin';
import {
  PIXELS_PER_METER,
  DEFAULT_WIDGET_Z,
  DEFAULT_EYE_HEIGHT,
} from '../../../utils/spatialCoordinates';

export interface Widget3DContainerProps {
  /** Interactive mode */
  interactive?: boolean;
  /** Debug mode */
  debug?: boolean;
  /** Accent color for selection */
  accentColor?: string;
  /** Force render even in desktop mode (for 3D preview) */
  forceRender?: boolean;
}

/**
 * Check if a widget can actually render content (not just a placeholder)
 */
function canWidgetRender(widget: WidgetInstance): boolean {
  const builtin = getBuiltinWidget(widget.widgetDefId);
  // Has React component
  if (builtin?.component) return true;
  // Has HTML content
  if (builtin?.html) return true;
  // Has generated content
  if (widget.metadata?.source === 'generated' && widget.metadata?.generatedContent?.html) return true;
  // Local widgets (will attempt to fetch HTML)
  if (widget.metadata?.source === 'local') return true;
  return false;
}

/**
 * Convert a 2D canvas WidgetInstance to 3D Widget3DData
 */
function convertToWidget3D(widget: WidgetInstance, index: number): Widget3DData | null {
  // Only convert widgets that can actually render
  if (!canWidgetRender(widget)) {
    return null;
  }

  // Convert 2D pixel position to 3D meters
  // Spread widgets in an arc around the user
  const rawX = widget.position.x / PIXELS_PER_METER;
  const rawY = widget.position.y / PIXELS_PER_METER;

  // Normalize to screen space (assuming 1920x1080)
  const normalizedX = Math.min(1, Math.max(0, rawX / 19.2));
  const normalizedY = Math.min(1, Math.max(0, rawY / 10.8));

  // Position in arc around user
  const maxSpreadX = 3; // meters left/right
  const maxSpreadY = 1.5; // meters up/down

  const arcX = (normalizedX - 0.5) * 2 * maxSpreadX;
  const arcY = DEFAULT_EYE_HEIGHT - (normalizedY - 0.5) * maxSpreadY;

  // Z position with slight curve
  const baseZ = DEFAULT_WIDGET_Z + index * 0.1; // Stagger Z to avoid z-fighting
  const curvedZ = baseZ - Math.abs(arcX) * 0.1; // Slight curve

  // Convert size
  const width3D = widget.width / PIXELS_PER_METER;
  const height3D = widget.height / PIXELS_PER_METER;

  // Check if it's a React widget
  const builtin = getBuiltinWidget(widget.widgetDefId);
  const contentType = builtin?.component ? 'react' : 'html';

  return {
    id: widget.id,
    name: widget.name || widget.widgetDefId,
    position: [arcX, arcY, curvedZ],
    width: Math.max(0.1, width3D), // Minimum 10cm
    height: Math.max(0.1, height3D),
    rotation: [0, 0, 0],
    contentType,
    locked: widget.locked || false,
    visible: widget.visible !== false,
    opacity: widget.opacity ?? 1,
  };
}

export function Widget3DContainer({
  interactive = true,
  debug = false,
  accentColor = '#8b5cf6',
  forceRender = true,
}: Widget3DContainerProps) {
  const spatialMode = useActiveSpatialMode();

  // Get canvas widgets directly from store - with defensive check for hydration
  const widgetsMap = useCanvasStore((state) => state?.widgets ?? new Map());
  const canvasWidgets = useMemo(
    () => Array.from(widgetsMap.values()).filter(w => w.visible !== false),
    [widgetsMap]
  );

  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Convert canvas widgets to 3D format, filtering out those that can't render
  const widgets3D = useMemo(() => {
    return canvasWidgets
      .map((widget, index) => convertToWidget3D(widget, index))
      .filter((w): w is Widget3DData => w !== null);
  }, [canvasWidgets]);

  // Selection handler
  const handleSelect = useCallback((id: string) => {
    setSelectedId(prev => prev === id ? null : id);
  }, []);

  // Position change handler
  const handlePositionChange = useCallback((id: string, position: [number, number, number]) => {
    // TODO: Update canvas store position
    console.log('[Widget3DContainer] Position change:', id, position);
  }, []);

  // Size change handler
  const handleSizeChange = useCallback((id: string, width: number, height: number) => {
    // TODO: Update canvas store size
    console.log('[Widget3DContainer] Size change:', id, width, height);
  }, []);

  // Only skip render in desktop mode if forceRender is false
  if (spatialMode === 'desktop' && !forceRender) {
    return null;
  }

  // Don't render if no widgets can render
  if (widgets3D.length === 0) {
    return null;
  }

  return (
    <group name="widget-3d-container">
      {widgets3D.map(widget => (
        <Widget3D
          key={widget.id}
          widget={widget}
          selected={widget.id === selectedId}
          onSelect={handleSelect}
          onPositionChange={handlePositionChange}
          onSizeChange={handleSizeChange}
          interactive={interactive}
          accentColor={accentColor}
          debug={debug}
        />
      ))}
    </group>
  );
}

export default Widget3DContainer;
