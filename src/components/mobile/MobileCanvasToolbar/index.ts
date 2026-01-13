/**
 * StickerNest v3 - Mobile Canvas Toolbar
 *
 * Export barrel for the mobile canvas toolbar module.
 */

export { MobileCanvasToolbar } from './MobileCanvasToolbar';
export type { MobileCanvasToolbarProps } from './MobileCanvasToolbar';

// Re-export sub-components for flexibility
export { ToolButton } from './components/ToolButton';
export { PageIndicator } from './components/PageIndicator';
export { SelectionActionsBar } from './components/SelectionActionsBar';

// Re-export hooks
export { useSwipeNavigation } from './useSwipeNavigation';
export type { SwipeNavigationOptions, SwipeNavigationResult } from './useSwipeNavigation';

// Re-export constants
export * from './constants';
