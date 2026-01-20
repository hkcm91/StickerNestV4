/**
 * StickerNest v2 - Tool Store (Zustand)
 * Manages active tool state for the creative toolbar
 */

import { create } from 'zustand';
import type { VectorShapeType, Object3DPrimitiveType } from '../types/entities';
import type { ButtonShadow } from '../types/canvasEntity';

// ==================
// Tool Types
// ==================

/** Tool categories */
export type ToolCategory = 'select' | 'hand' | 'zoom' | 'pan' | 'shape' | 'line' | 'text' | 'image' | 'button' | 'object3d' | 'more' | 'container';

/** Zoom tool mode */
export type ZoomToolMode = 'in' | 'out';

/** Active tool configuration */
export interface ActiveTool {
  category: ToolCategory;
  /** Shape type when category is 'shape' */
  shapeType?: VectorShapeType;
  /** 3D primitive type when category is 'object3d' */
  object3dType?: Object3DPrimitiveType;
  /** Zoom mode when category is 'zoom' */
  zoomMode?: ZoomToolMode;
}

/** Tool defaults for new shapes */
export interface ShapeDefaults {
  fill: string;
  fillOpacity: number;
  stroke: string;
  strokeWidth: number;
  strokeOpacity: number;
  cornerRadius: number;
}

/** Tool defaults for new text */
export interface TextDefaults {
  fontFamily: string;
  fontSize: number;
  fontWeight: number | 'normal' | 'bold';
  color: string;
  textAlign: 'left' | 'center' | 'right' | 'justify';
}

/** Tool defaults for new buttons */
export interface ButtonDefaults {
  label: string;
  href?: string;
  openInNewTab?: boolean;
  rel?: string;
  ariaLabel?: string;
  disabled?: boolean;
  backgroundColor: string;
  textColor: string;
  borderColor: string;
  borderWidth: number;
  borderRadius: number;
  fontFamily: string;
  fontSize: number;
  fontWeight: number | 'normal' | 'bold';
  textAlign: 'left' | 'center' | 'right';
  letterSpacing?: number;
  textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
  textDecoration?: 'none' | 'underline' | 'line-through' | string;
  paddingX: number;
  paddingY: number;
  imageSrc?: string;
  imageFit?: 'cover' | 'contain' | 'none';
  hoverBackgroundColor?: string;
  hoverTextColor?: string;
  hoverBorderColor?: string;
  activeBackgroundColor?: string;
  activeTextColor?: string;
  activeBorderColor?: string;
  shadow?: ButtonShadow;
}

/** Tool defaults for new 3D objects */
export interface Object3DDefaults {
  color: string;
  materialType: 'basic' | 'standard' | 'phong' | 'toon' | 'wireframe';
  opacity: number;
  metalness: number;
  roughness: number;
}

// ==================
// Store State
// ==================

export interface ToolState {
  /** Currently active tool */
  activeTool: ActiveTool;
  /**
   * Previous tool before temporary tool activation (e.g., Space for pan).
   * Used to restore tool when temporary activation ends.
   */
  previousTool: ActiveTool | null;
  /**
   * Whether current tool is a temporary override (e.g., Space bar held).
   * When true, releasing the modifier returns to previousTool.
   */
  isTemporaryTool: boolean;
  /** Whether the shape submenu is expanded */
  shapeSubmenuOpen: boolean;
  /** Whether the 3D object submenu is expanded */
  object3dSubmenuOpen: boolean;
  /** Whether the properties panel is explicitly open */
  propertiesPanelOpen: boolean;
  /** Type of properties panel to show when explicitly opened */
  propertiesPanelType: 'text' | 'shape' | 'image' | 'button' | null;
  /** Default settings for shapes */
  shapeDefaults: ShapeDefaults;
  /** Default settings for text */
  textDefaults: TextDefaults;
  /** Default settings for buttons */
  buttonDefaults: ButtonDefaults;
  /** Default settings for 3D objects */
  object3dDefaults: Object3DDefaults;
}

export interface ToolActions {
  /** Set the active tool */
  setActiveTool: (tool: ActiveTool) => void;
  /** Select a specific shape tool */
  selectShapeTool: (shapeType: VectorShapeType) => void;
  /** Select a specific 3D object tool */
  selectObject3DTool: (primitiveType: Object3DPrimitiveType) => void;
  /** Toggle shape submenu */
  toggleShapeSubmenu: () => void;
  /** Toggle 3D object submenu */
  toggleObject3DSubmenu: () => void;
  /** Close all submenus */
  closeAllSubmenus: () => void;
  /** Update shape defaults */
  setShapeDefaults: (defaults: Partial<ShapeDefaults>) => void;
  /** Update text defaults */
  setTextDefaults: (defaults: Partial<TextDefaults>) => void;
  /** Update button defaults */
  setButtonDefaults: (defaults: Partial<ButtonDefaults>) => void;
  /** Update 3D object defaults */
  setObject3DDefaults: (defaults: Partial<Object3DDefaults>) => void;
  /** Reset to select tool */
  resetToSelect: () => void;
  /** Open properties panel for a specific type */
  openPropertiesPanel: (type: 'text' | 'shape' | 'image' | 'button') => void;
  /** Close properties panel */
  closePropertiesPanel: () => void;
  /** Select hand tool (pan canvas, grab widgets) */
  selectHandTool: () => void;
  /** Select zoom tool */
  selectZoomTool: (mode?: ZoomToolMode) => void;
  /**
   * Activate a temporary tool (e.g., Space for pan).
   * Saves current tool and sets isTemporaryTool flag.
   */
  activateTemporaryTool: (tool: ActiveTool) => void;
  /**
   * Deactivate temporary tool, restoring previous tool.
   * Only works if isTemporaryTool is true.
   */
  deactivateTemporaryTool: () => void;
  /** Check if hand tool is active (either permanently or temporarily) */
  isHandToolActive: () => boolean;
  /** Check if zoom tool is active */
  isZoomToolActive: () => boolean;
}

// ==================
// Initial State
// ==================

const initialShapeDefaults: ShapeDefaults = {
  fill: '#8b5cf6',
  fillOpacity: 1,
  stroke: '#ffffff',
  strokeWidth: 0,
  strokeOpacity: 1,
  cornerRadius: 0,
};

const initialTextDefaults: TextDefaults = {
  fontFamily: 'Inter, system-ui, sans-serif',
  fontSize: 24,
  fontWeight: 'normal',
  color: '#e2e8f0',
  textAlign: 'left',
};

const initialButtonDefaults: ButtonDefaults = {
  label: 'Button',
  href: '',
  openInNewTab: true,
  rel: 'noopener noreferrer',
  ariaLabel: '',
  disabled: false,
  backgroundColor: '#8b5cf6',
  textColor: '#ffffff',
  borderColor: '#8b5cf6',
  borderWidth: 0,
  borderRadius: 10,
  fontFamily: 'Inter, system-ui, sans-serif',
  fontSize: 16,
  fontWeight: 600,
  textAlign: 'center',
  letterSpacing: 0,
  textTransform: 'none',
  textDecoration: 'none',
  paddingX: 16,
  paddingY: 10,
  imageFit: 'cover',
};

const initialObject3DDefaults: Object3DDefaults = {
  color: '#8b5cf6',
  materialType: 'standard',
  opacity: 1,
  metalness: 0.1,
  roughness: 0.5,
};

const initialState: ToolState = {
  activeTool: { category: 'select' },
  previousTool: null,
  isTemporaryTool: false,
  shapeSubmenuOpen: false,
  object3dSubmenuOpen: false,
  propertiesPanelOpen: false,
  propertiesPanelType: null,
  shapeDefaults: initialShapeDefaults,
  textDefaults: initialTextDefaults,
  buttonDefaults: initialButtonDefaults,
  object3dDefaults: initialObject3DDefaults,
};

// ==================
// Store Creation
// ==================

export const useToolStore = create<ToolState & ToolActions>()((set, get) => ({
  ...initialState,

  setActiveTool: (tool: ActiveTool) => {
    set({
      activeTool: tool,
      previousTool: null,
      isTemporaryTool: false,
      shapeSubmenuOpen: false,
      object3dSubmenuOpen: false,
    });
  },

  selectShapeTool: (shapeType: VectorShapeType) => {
    set({
      activeTool: { category: 'shape', shapeType },
      shapeSubmenuOpen: false,
    });
  },

  selectObject3DTool: (primitiveType: Object3DPrimitiveType) => {
    set({
      activeTool: { category: 'object3d', object3dType: primitiveType },
      object3dSubmenuOpen: false,
    });
  },

  toggleShapeSubmenu: () => {
    const { shapeSubmenuOpen } = get();
    set({
      shapeSubmenuOpen: !shapeSubmenuOpen,
      object3dSubmenuOpen: false,
    });
  },

  toggleObject3DSubmenu: () => {
    const { object3dSubmenuOpen } = get();
    set({
      object3dSubmenuOpen: !object3dSubmenuOpen,
      shapeSubmenuOpen: false,
    });
  },

  closeAllSubmenus: () => {
    set({
      shapeSubmenuOpen: false,
      object3dSubmenuOpen: false,
    });
  },

  setShapeDefaults: (defaults: Partial<ShapeDefaults>) => {
    set({ shapeDefaults: { ...get().shapeDefaults, ...defaults } });
  },

  setTextDefaults: (defaults: Partial<TextDefaults>) => {
    set({ textDefaults: { ...get().textDefaults, ...defaults } });
  },

  setButtonDefaults: (defaults: Partial<ButtonDefaults>) => {
    set({ buttonDefaults: { ...get().buttonDefaults, ...defaults } });
  },

  setObject3DDefaults: (defaults: Partial<Object3DDefaults>) => {
    set({ object3dDefaults: { ...get().object3dDefaults, ...defaults } });
  },

  resetToSelect: () => {
    set({
      activeTool: { category: 'select' },
      shapeSubmenuOpen: false,
      object3dSubmenuOpen: false,
    });
  },

  openPropertiesPanel: (type: 'text' | 'shape' | 'image' | 'button') => {
    set({
      propertiesPanelOpen: true,
      propertiesPanelType: type,
    });
  },

  closePropertiesPanel: () => {
    set({
      propertiesPanelOpen: false,
      propertiesPanelType: null,
    });
  },

  selectHandTool: () => {
    set({
      activeTool: { category: 'hand' },
      previousTool: null,
      isTemporaryTool: false,
      shapeSubmenuOpen: false,
      object3dSubmenuOpen: false,
    });
  },

  selectZoomTool: (mode: ZoomToolMode = 'in') => {
    set({
      activeTool: { category: 'zoom', zoomMode: mode },
      previousTool: null,
      isTemporaryTool: false,
      shapeSubmenuOpen: false,
      object3dSubmenuOpen: false,
    });
  },

  activateTemporaryTool: (tool: ActiveTool) => {
    const currentTool = get().activeTool;
    // Don't re-activate if already in temporary mode with same tool
    if (get().isTemporaryTool && currentTool.category === tool.category) {
      return;
    }
    set({
      previousTool: currentTool,
      activeTool: tool,
      isTemporaryTool: true,
    });
  },

  deactivateTemporaryTool: () => {
    const { previousTool, isTemporaryTool } = get();
    if (!isTemporaryTool || !previousTool) return;
    set({
      activeTool: previousTool,
      previousTool: null,
      isTemporaryTool: false,
    });
  },

  isHandToolActive: () => {
    return get().activeTool.category === 'hand' || get().activeTool.category === 'pan';
  },

  isZoomToolActive: () => {
    return get().activeTool.category === 'zoom';
  },
}));

// ==================
// Selector Hooks
// ==================

export const useActiveTool = () => useToolStore(state => state.activeTool);
export const useActiveToolCategory = () => useToolStore(state => state.activeTool.category);
export const useIsTemporaryTool = () => useToolStore(state => state.isTemporaryTool);
export const useShapeSubmenuOpen = () => useToolStore(state => state.shapeSubmenuOpen);
export const useObject3DSubmenuOpen = () => useToolStore(state => state.object3dSubmenuOpen);
export const usePropertiesPanelOpen = () => useToolStore(state => state.propertiesPanelOpen);
export const usePropertiesPanelType = () => useToolStore(state => state.propertiesPanelType);
export const useShapeDefaults = () => useToolStore(state => state.shapeDefaults);
export const useTextDefaults = () => useToolStore(state => state.textDefaults);
export const useButtonDefaults = () => useToolStore(state => state.buttonDefaults);
export const useObject3DDefaults = () => useToolStore(state => state.object3dDefaults);
export const useIsHandToolActive = () => useToolStore(state =>
  state.activeTool.category === 'hand' || state.activeTool.category === 'pan'
);
export const useIsZoomToolActive = () => useToolStore(state => state.activeTool.category === 'zoom');
export const useZoomToolMode = () => useToolStore(state => state.activeTool.zoomMode ?? 'in');
