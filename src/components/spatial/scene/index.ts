/**
 * StickerNest - Spatial Scene Components
 *
 * Reusable components for the 3D spatial scene.
 * Extracted from SpatialScene.tsx for better maintainability.
 */

// Native 3D widget management
export { Native3DWidgetManager } from './Native3DWidgetManager';
export type { Native3DWidgetManagerProps } from './Native3DWidgetManager';

// Floating UI elements
export { FloatingWidgetButton } from './FloatingWidgetButton';
export type { FloatingWidgetButtonProps } from './FloatingWidgetButton';

// Welcome panel
export { XRWelcomePanel } from './XRWelcomePanel';
export type { XRWelcomePanelProps } from './XRWelcomePanel';

// AR boundary indicators
export { ARPlayspaceBoundary } from './ARPlayspaceBoundary';

// Canvas and interactive elements
export { CanvasPanel3D } from './CanvasPanel3D';
export type { CanvasPanel3DProps } from './CanvasPanel3D';

export { InteractiveBox } from './InteractiveBox';
export type { InteractiveBoxProps } from './InteractiveBox';

// Placed markers (AR)
export { PlacedMarkerObject } from './PlacedMarkerObject';
export type { PlacedMarker, PlacedMarkerObjectProps } from './PlacedMarkerObject';
