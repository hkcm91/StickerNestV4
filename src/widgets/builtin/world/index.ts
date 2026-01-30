/**
 * StickerNest v5 - World Widgets
 *
 * "World" widgets are V5 widgets that can modify their parent canvas state
 * via implicit port connections. They represent the Canvas as Node architecture
 * where widgets don't just live ON a canvas, they can MODIFY the canvas.
 *
 * Examples:
 * - BackgroundController - Change canvas background
 * - ThemeSwitcher - Switch canvas theme
 * - ViewportController - Control zoom and pan
 * - GridController - Toggle and configure grid
 *
 * @category world
 */

export { BackgroundControllerWidget, BackgroundControllerManifest, BackgroundControllerHTML } from './BackgroundControllerWidget';

// Future world widgets:
// export { ThemeSwitcherWidget } from './ThemeSwitcherWidget';
// export { ViewportControllerWidget } from './ViewportControllerWidget';
// export { GridControllerWidget } from './GridControllerWidget';
