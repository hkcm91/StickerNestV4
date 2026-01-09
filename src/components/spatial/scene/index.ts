/**
 * StickerNest - Spatial Scene Components
 *
 * Reusable components for the 3D spatial scene.
 * Extracted from SpatialScene.tsx for better maintainability.
 */

// Native 3D widget management
export { Native3DWidgetManager } from './Native3DWidgetManager';
export type { Native3DWidgetManagerProps } from './Native3DWidgetManager';

// Environment theme selector 3D UI
export { EnvironmentThemeSelector3D } from './EnvironmentThemeSelector3D';
export type { EnvironmentThemeSelector3DProps } from './EnvironmentThemeSelector3D';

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

// 3D Widget Error Boundary (crash recovery)
export { Widget3DErrorBoundary, withWidget3DErrorBoundary } from './Widget3DErrorBoundary';

// VR Recovery Panel (crash recovery UI)
export { VRRecoveryPanel } from './VRRecoveryPanel';
export type { default as VRRecoveryPanelProps } from './VRRecoveryPanel';
