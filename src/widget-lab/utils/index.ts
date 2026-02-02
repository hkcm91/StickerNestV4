/**
 * StickerNest Widget Lab - Utilities
 */

export {
  exportSession,
  downloadSession,
  importSession,
  readSessionFile,
  validateSession,
} from './sessionIO';

export type {
  ExportedSession,
  ImportResult,
} from './sessionIO';

export {
  calculateAutoLayout,
  autoLayoutNodes,
  createLayoutNodesFromSession,
  applyLayoutToPositions,
  calculateAutoLayoutWithRoot,
  calculateAutoLayoutWithPreset,
  LAYOUT_PRESETS,
} from './autoLayout';

export type {
  LayoutNode,
  NodePosition,
  LayoutSpacing,
  AutoLayoutOptions,
  AutoLayoutResult,
  LayoutPreset,
} from './autoLayout';

// Widget Lab V2 utilities
export {
  isDefinitionId,
  generateId,
  normalizeDemoWidgetFolder,
  resolveDefinitionId,
  fetchBuiltinManifest,
  fetchWidgetManifest,
  buildPipelinePorts,
  buildSelectablePorts,
  computeBounds,
  getPipelineNodePosition,
  getPipelineBounds,
  getWidgetBounds,
  getPipelineOffset,
  getPipelineInsertionPosition,
  createFallbackDemoPipeline,
} from './widgetLabUtils';

export type { Bounds } from './widgetLabUtils';

// Widget Lab V2 constants
export {
  DEMO_PIPELINE_NAME,
  DEMO_WIDGET_FOLDERS,
  DEMO_WIDGET_IDS,
  DEMO_LAYOUT,
  REGISTRY_WIDGET_IDS,
  DEFAULT_PANEL_SIZES,
} from './widgetLabConstants';

export type {
  DemoStatus,
  PanelSizes,
} from './widgetLabConstants';

// Graph geometry utilities
export {
  screenToGraphCoords,
  graphToScreenCoords,
  snapPositionToGrid,
  nodeIntersectsSelectionBox,
  getSelectionBoxScreenCoords,
  calculateConnectionPath,
  getConnectionMidpoint,
  getPortPosition,
  // Magnetic snap utilities
  MAGNETIC_PULL_DISTANCE,
  MAGNETIC_SNAP_DISTANCE,
  distanceBetweenPoints,
  findNearestPort,
  getMagneticPhase,
  interpolateMagneticPosition,
} from './graphGeometry';
