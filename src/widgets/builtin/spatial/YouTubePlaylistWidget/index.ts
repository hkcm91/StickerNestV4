/**
 * YouTubePlaylistWidget - Exports
 *
 * A floating 2D panel for YouTube playlist management.
 * Communicates with RetroTV3D via EventBus.
 */

import type { BuiltinWidget } from '../../../../types/manifest';
import { YouTubePlaylistWidget, YouTubePlaylistWidgetHTML } from './YouTubePlaylistWidget';
import { YouTubePlaylistWidgetManifest } from './manifest';

// Main exports
export { YouTubePlaylistWidget, YouTubePlaylistWidgetHTML } from './YouTubePlaylistWidget';
export { YouTubePlaylistWidgetManifest } from './manifest';

export default YouTubePlaylistWidget;
