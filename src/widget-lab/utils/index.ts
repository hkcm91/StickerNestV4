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
