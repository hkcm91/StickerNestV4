/**
 * StickerNest v3 - Mobile Toolbar Constants
 *
 * Tool definitions and configuration for the mobile canvas toolbar.
 */

import {
  MousePointer2,
  Square,
  Circle,
  Triangle,
  Hexagon,
  Star,
  Minus,
  ArrowRight,
  RectangleHorizontal,
  Type,
  SquareMousePointer,
  Image,
  Scissors,
  Copy,
  ClipboardPaste,
  Trash2,
  Undo2,
  Redo2,
  ArrowUpToLine,
  ArrowDownToLine,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  AlignCenterVertical,
  Maximize2,
  ZoomIn,
  ZoomOut,
  Layers,
  Shrink,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { VectorShapeType } from '../../../types/entities';

// Touch interaction thresholds
export const TOUCH_CONFIG = {
  TAP_MAX_DURATION: 200,
  TAP_MAX_MOVEMENT: 10,
  LONG_PRESS_DURATION: 300,
  SWIPE_THRESHOLD: 50,
  SWIPE_VELOCITY_THRESHOLD: 0.3,
  DOUBLE_TAP_WINDOW: 300,
};

// Touch target sizes (iOS HIG / Material Design)
export const TOUCH_TARGETS = {
  MIN_SIZE: 44,
  COMFORTABLE_SIZE: 48,
  ICON_SIZE: 20,
  BADGE_SIZE: 14,
};

// Animation durations
export const ANIMATION_CONFIG = {
  PAGE_SNAP_DURATION: 200,
  SUBMENU_OPEN_DURATION: 150,
  BUTTON_PRESS_DURATION: 100,
};

// Shape configurations for submenu
export const SHAPE_CONFIGS: Array<{
  type: VectorShapeType;
  icon: LucideIcon;
  label: string;
}> = [
  { type: 'rectangle', icon: Square, label: 'Rectangle' },
  { type: 'circle', icon: Circle, label: 'Circle' },
  { type: 'triangle', icon: Triangle, label: 'Triangle' },
  { type: 'polygon', icon: Hexagon, label: 'Polygon' },
  { type: 'star', icon: Star, label: 'Star' },
  { type: 'ellipse', icon: RectangleHorizontal, label: 'Ellipse' },
  { type: 'line', icon: Minus, label: 'Line' },
  { type: 'arrow', icon: ArrowRight, label: 'Arrow' },
];

// Tool definitions
export interface ToolDefinition {
  id: string;
  icon: LucideIcon;
  label: string;
  shortcut?: string;
  hasSubmenu?: boolean;
  requiresSelection?: boolean;
  requiresMultiSelection?: boolean;
  requiresEditMode?: boolean;
  danger?: boolean;
}

// Page 1: Create Tools
export const CREATE_TOOLS: ToolDefinition[] = [
  { id: 'select', icon: MousePointer2, label: 'Select', shortcut: 'V' },
  { id: 'shape', icon: Square, label: 'Shape', hasSubmenu: true, requiresEditMode: true },
  { id: 'text', icon: Type, label: 'Text', shortcut: 'T', requiresEditMode: true },
  { id: 'button', icon: SquareMousePointer, label: 'Button', shortcut: 'B', requiresEditMode: true },
  { id: 'image', icon: Image, label: 'Image', shortcut: 'I', requiresEditMode: true },
];

// Page 2: Transform Tools
export const TRANSFORM_TOOLS: ToolDefinition[] = [
  { id: 'bringFront', icon: ArrowUpToLine, label: 'Bring Front', requiresSelection: true },
  { id: 'sendBack', icon: ArrowDownToLine, label: 'Send Back', requiresSelection: true },
  { id: 'lock', icon: Lock, label: 'Lock', requiresSelection: true },
  { id: 'visibility', icon: Eye, label: 'Visibility', requiresSelection: true },
  { id: 'align', icon: AlignCenterVertical, label: 'Align', hasSubmenu: true, requiresMultiSelection: true },
];

// Page 3: Edit Tools
export const EDIT_TOOLS: ToolDefinition[] = [
  { id: 'cut', icon: Scissors, label: 'Cut', shortcut: 'X', requiresSelection: true },
  { id: 'copy', icon: Copy, label: 'Copy', shortcut: 'C', requiresSelection: true },
  { id: 'paste', icon: ClipboardPaste, label: 'Paste', shortcut: 'V' },
  { id: 'delete', icon: Trash2, label: 'Delete', requiresSelection: true, danger: true },
  { id: 'undo', icon: Undo2, label: 'Undo', shortcut: 'Z' },
  { id: 'redo', icon: Redo2, label: 'Redo', shortcut: 'Y' },
];

// Page 4: View Tools
export const VIEW_TOOLS: ToolDefinition[] = [
  { id: 'fitView', icon: Shrink, label: 'Fit View' },
  { id: 'zoomIn', icon: ZoomIn, label: 'Zoom In' },
  { id: 'zoomOut', icon: ZoomOut, label: 'Zoom Out' },
  { id: 'fullscreen', icon: Maximize2, label: 'Fullscreen', shortcut: 'F' },
  { id: 'layers', icon: Layers, label: 'Layers' },
];

// Toolbar page definitions
export const TOOLBAR_PAGES = [
  { id: 'create', label: 'Create', tools: CREATE_TOOLS },
  { id: 'transform', label: 'Transform', tools: TRANSFORM_TOOLS },
  { id: 'edit', label: 'Edit', tools: EDIT_TOOLS },
  { id: 'view', label: 'View', tools: VIEW_TOOLS },
] as const;

export type ToolbarPageId = typeof TOOLBAR_PAGES[number]['id'];
