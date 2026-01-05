/**
 * MainCanvas Helper Functions
 */

import type { WidgetInstance } from '../../types/domain';
import type { ViewportMode } from '../../state/useViewportModeStore';

/**
 * Get the effective layout for a widget based on the current viewport mode.
 * In mobile mode, uses mobileLayout if available, otherwise falls back to default.
 */
export function getWidgetLayout(
  widget: WidgetInstance,
  mode: ViewportMode
): { position: { x: number; y: number }; width: number; height: number; visible: boolean } {
  if (mode === 'mobile' && widget.mobileLayout) {
    return {
      position: widget.mobileLayout.position,
      width: widget.mobileLayout.width,
      height: widget.mobileLayout.height,
      visible: widget.mobileLayout.visible ?? true,
    };
  }
  return {
    position: widget.position,
    width: widget.width,
    height: widget.height,
    visible: widget.visible ?? true,
  };
}

/**
 * Apply the effective layout to a widget instance for the current mode.
 * Returns a new widget object with position/size from the appropriate layout.
 */
export function applyViewportLayout(widget: WidgetInstance, mode: ViewportMode): WidgetInstance {
  const layout = getWidgetLayout(widget, mode);
  return {
    ...widget,
    position: layout.position,
    width: layout.width,
    height: layout.height,
    visible: layout.visible,
  };
}
