/**
 * Protocol Canvas Handlers
 *
 * Allows widgets to request canvas appearance changes via Protocol messages.
 * Provides a secure, capability-based interface to canvas settings.
 *
 * This enables widgets to:
 * - Read current canvas appearance (background, glass, border, grid, mask)
 * - Modify canvas appearance settings
 * - Subscribe to canvas appearance changes via broadcasts
 *
 * Message types:
 * - canvas:get - Get current canvas appearance state
 * - canvas:set - Set canvas appearance properties (bulk)
 * - canvas:background - Change background (color, image, gradient)
 * - canvas:background:color - Set background color
 * - canvas:background:image - Set background image
 * - canvas:glass - Modify glassmorphism settings
 * - canvas:border - Modify border settings
 * - canvas:grid - Modify grid settings
 * - canvas:mask - Modify mask overlay
 * - canvas:opacity - Modify opacity settings
 * - canvas:opacity:canvas - Set canvas opacity (0-100)
 * - canvas:opacity:content - Set content opacity (0-100)
 * - canvas:reset - Reset to defaults
 */

import {
  useCanvasAppearanceStore,
  type CanvasAppearanceState,
  type GlassmorphismSettings,
  type BorderSettings,
  type GridSettings,
  type BackgroundSettings,
  type MaskSettings,
  type ColorSettings,
  type OpacitySettings,
} from '../../../state/useCanvasAppearanceStore';

export interface CanvasRequest {
  type: string;
  payload?: unknown;
}

export interface CanvasResponse {
  success: boolean;
  data?: unknown;
  error?: string;
}

// Capability levels for canvas control
export type CanvasCapability =
  | 'canvas:read'        // Can read canvas appearance state
  | 'canvas:background'  // Can modify background
  | 'canvas:glass'       // Can modify glassmorphism
  | 'canvas:border'      // Can modify border
  | 'canvas:grid'        // Can modify grid
  | 'canvas:mask'        // Can modify mask overlay
  | 'canvas:colors'      // Can modify accent/background colors
  | 'canvas:opacity'     // Can modify canvas/content opacity
  | 'canvas:full';       // Full access

/**
 * Check if a widget has a specific capability
 */
function hasCapability(
  widgetCapabilities: CanvasCapability[],
  required: CanvasCapability
): boolean {
  if (widgetCapabilities.includes('canvas:full')) return true;
  return widgetCapabilities.includes(required);
}

/**
 * Handle canvas protocol messages
 */
export function handleCanvasMessage(
  message: CanvasRequest,
  widgetCapabilities: CanvasCapability[] = ['canvas:read']
): CanvasResponse {
  const store = useCanvasAppearanceStore.getState();

  switch (message.type) {
    // ========== Read Operations ==========

    case 'canvas:get': {
      if (!hasCapability(widgetCapabilities, 'canvas:read')) {
        return { success: false, error: 'Permission denied: canvas:read required' };
      }

      const { payload } = message as { payload?: { property?: string } };

      if (payload?.property) {
        // Get specific property
        const prop = payload.property as keyof CanvasAppearanceState;
        if (prop in store) {
          return { success: true, data: store[prop] };
        }
        return { success: false, error: `Unknown property: ${payload.property}` };
      }

      // Get full appearance state
      return {
        success: true,
        data: {
          glass: store.glass,
          border: store.border,
          grid: store.grid,
          background: store.background,
          colors: store.colors,
          mask: store.mask,
          opacity: store.opacity,
        },
      };
    }

    // ========== Background Operations ==========

    case 'canvas:background': {
      if (!hasCapability(widgetCapabilities, 'canvas:background')) {
        return { success: false, error: 'Permission denied: canvas:background required' };
      }

      const { payload } = message as { payload?: Partial<BackgroundSettings> };
      if (!payload) {
        return { success: false, error: 'Missing background configuration' };
      }

      store.setBackground(payload);
      return { success: true };
    }

    case 'canvas:background:color': {
      if (!hasCapability(widgetCapabilities, 'canvas:background')) {
        return { success: false, error: 'Permission denied' };
      }

      const { payload } = message as { payload?: { color: string } };
      if (!payload?.color) {
        return { success: false, error: 'Missing color' };
      }

      store.setBackgroundColor(payload.color);
      return { success: true };
    }

    case 'canvas:background:image': {
      if (!hasCapability(widgetCapabilities, 'canvas:background')) {
        return { success: false, error: 'Permission denied' };
      }

      const { payload } = message as { payload?: { url?: string; opacity?: number; blur?: number; fixed?: boolean } };
      if (payload?.url) {
        store.setBackgroundImage(payload.url);
        // Set additional image properties if provided
        const imageSettings: Partial<BackgroundSettings> = { type: 'image', imageUrl: payload.url };
        if (payload.opacity !== undefined) imageSettings.imageOpacity = payload.opacity;
        if (payload.blur !== undefined) imageSettings.imageBlur = payload.blur;
        if (payload.fixed !== undefined) imageSettings.imageFixed = payload.fixed;
        store.setBackground(imageSettings);
      } else {
        store.removeBackgroundImage();
      }
      return { success: true };
    }

    case 'canvas:background:gradient': {
      if (!hasCapability(widgetCapabilities, 'canvas:background')) {
        return { success: false, error: 'Permission denied' };
      }

      const { payload } = message as { payload?: { start?: string; end?: string; angle?: number } };
      if (!payload) {
        return { success: false, error: 'Missing gradient configuration' };
      }

      store.setBackground({
        type: 'gradient',
        gradientStart: payload.start,
        gradientEnd: payload.end,
        gradientAngle: payload.angle,
      });
      return { success: true };
    }

    // ========== Glassmorphism Operations ==========

    case 'canvas:glass': {
      if (!hasCapability(widgetCapabilities, 'canvas:glass')) {
        return { success: false, error: 'Permission denied: canvas:glass required' };
      }

      const { payload } = message as { payload?: Partial<GlassmorphismSettings> };
      if (!payload) {
        return { success: false, error: 'Missing glass configuration' };
      }

      store.setGlass(payload);
      return { success: true };
    }

    case 'canvas:glass:toggle': {
      if (!hasCapability(widgetCapabilities, 'canvas:glass')) {
        return { success: false, error: 'Permission denied' };
      }

      store.toggleGlass();
      return { success: true, data: { enabled: store.glass.enabled } };
    }

    case 'canvas:glass:blur': {
      if (!hasCapability(widgetCapabilities, 'canvas:glass')) {
        return { success: false, error: 'Permission denied' };
      }

      const { payload } = message as { payload?: { blur: number } };
      if (payload?.blur !== undefined) {
        store.setGlass({ blur: payload.blur });
      }
      return { success: true };
    }

    // ========== Border Operations ==========

    case 'canvas:border': {
      if (!hasCapability(widgetCapabilities, 'canvas:border')) {
        return { success: false, error: 'Permission denied: canvas:border required' };
      }

      const { payload } = message as { payload?: Partial<BorderSettings> };
      if (!payload) {
        return { success: false, error: 'Missing border configuration' };
      }

      store.setBorder(payload);
      return { success: true };
    }

    case 'canvas:border:toggle': {
      if (!hasCapability(widgetCapabilities, 'canvas:border')) {
        return { success: false, error: 'Permission denied' };
      }

      store.toggleBorder();
      return { success: true, data: { enabled: store.border.enabled } };
    }

    case 'canvas:border:radius': {
      if (!hasCapability(widgetCapabilities, 'canvas:border')) {
        return { success: false, error: 'Permission denied' };
      }

      const { payload } = message as { payload?: { radius: number } };
      if (payload?.radius !== undefined) {
        store.setRadius(payload.radius);
      }
      return { success: true };
    }

    // ========== Grid Operations ==========

    case 'canvas:grid': {
      if (!hasCapability(widgetCapabilities, 'canvas:grid')) {
        return { success: false, error: 'Permission denied: canvas:grid required' };
      }

      const { payload } = message as { payload?: Partial<GridSettings> };
      if (!payload) {
        return { success: false, error: 'Missing grid configuration' };
      }

      store.setGrid(payload);
      return { success: true };
    }

    case 'canvas:grid:toggle': {
      if (!hasCapability(widgetCapabilities, 'canvas:grid')) {
        return { success: false, error: 'Permission denied' };
      }

      store.toggleGrid();
      return { success: true, data: { visible: store.grid.showGrid } };
    }

    case 'canvas:grid:snap': {
      if (!hasCapability(widgetCapabilities, 'canvas:grid')) {
        return { success: false, error: 'Permission denied' };
      }

      store.toggleSnap();
      return { success: true, data: { snapEnabled: store.grid.snapToGrid } };
    }

    case 'canvas:grid:type': {
      if (!hasCapability(widgetCapabilities, 'canvas:grid')) {
        return { success: false, error: 'Permission denied' };
      }

      const { payload } = message as { payload?: { type: 'regular' | 'isometric' } };
      if (payload?.type) {
        store.setGridType(payload.type);
      }
      return { success: true };
    }

    // ========== Mask Operations ==========

    case 'canvas:mask': {
      if (!hasCapability(widgetCapabilities, 'canvas:mask')) {
        return { success: false, error: 'Permission denied: canvas:mask required' };
      }

      const { payload } = message as { payload?: Partial<MaskSettings> };
      if (!payload) {
        return { success: false, error: 'Missing mask configuration' };
      }

      store.setMask(payload);
      return { success: true };
    }

    case 'canvas:mask:toggle': {
      if (!hasCapability(widgetCapabilities, 'canvas:mask')) {
        return { success: false, error: 'Permission denied' };
      }

      store.toggleMask();
      return { success: true, data: { enabled: store.mask.enabled } };
    }

    // ========== Color Operations ==========

    case 'canvas:colors': {
      if (!hasCapability(widgetCapabilities, 'canvas:colors')) {
        return { success: false, error: 'Permission denied: canvas:colors required' };
      }

      const { payload } = message as { payload?: Partial<ColorSettings> };
      if (!payload) {
        return { success: false, error: 'Missing color configuration' };
      }

      store.setColors(payload);
      return { success: true };
    }

    case 'canvas:colors:accent': {
      if (!hasCapability(widgetCapabilities, 'canvas:colors')) {
        return { success: false, error: 'Permission denied' };
      }

      const { payload } = message as { payload?: { color: string } };
      if (payload?.color) {
        store.setAccentColor(payload.color);
      }
      return { success: true };
    }

    // ========== Opacity Operations ==========

    case 'canvas:opacity': {
      if (!hasCapability(widgetCapabilities, 'canvas:opacity')) {
        return { success: false, error: 'Permission denied: canvas:opacity required' };
      }

      const { payload } = message as { payload?: Partial<OpacitySettings> };
      if (!payload) {
        return { success: false, error: 'Missing opacity configuration' };
      }

      store.setOpacity(payload);
      return { success: true };
    }

    case 'canvas:opacity:canvas': {
      if (!hasCapability(widgetCapabilities, 'canvas:opacity')) {
        return { success: false, error: 'Permission denied' };
      }

      const { payload } = message as { payload?: { opacity: number } };
      if (payload?.opacity !== undefined) {
        store.setCanvasOpacity(payload.opacity);
      }
      return { success: true };
    }

    case 'canvas:opacity:content': {
      if (!hasCapability(widgetCapabilities, 'canvas:opacity')) {
        return { success: false, error: 'Permission denied' };
      }

      const { payload } = message as { payload?: { opacity: number } };
      if (payload?.opacity !== undefined) {
        store.setContentOpacity(payload.opacity);
      }
      return { success: true };
    }

    // ========== Bulk Update ==========

    case 'canvas:set': {
      // Requires full access for bulk updates
      if (!hasCapability(widgetCapabilities, 'canvas:full')) {
        return { success: false, error: 'Permission denied: canvas:full required' };
      }

      const { payload } = message as { payload?: Partial<CanvasAppearanceState> };
      if (payload) {
        if (payload.glass) store.setGlass(payload.glass);
        if (payload.border) store.setBorder(payload.border);
        if (payload.grid) store.setGrid(payload.grid);
        if (payload.background) store.setBackground(payload.background);
        if (payload.colors) store.setColors(payload.colors);
        if (payload.mask) store.setMask(payload.mask);
        if (payload.opacity) store.setOpacity(payload.opacity);
      }
      return { success: true };
    }

    // ========== Reset ==========

    case 'canvas:reset': {
      if (!hasCapability(widgetCapabilities, 'canvas:full')) {
        return { success: false, error: 'Permission denied' };
      }

      store.reset();
      return { success: true };
    }

    // ========== Get computed style ==========

    case 'canvas:style': {
      if (!hasCapability(widgetCapabilities, 'canvas:read')) {
        return { success: false, error: 'Permission denied' };
      }

      return { success: true, data: store.getCanvasStyle() };
    }

    default:
      return { success: false, error: `Unknown canvas message type: ${message.type}` };
  }
}

/**
 * Convenience function to create canvas messages
 */
export const CanvasMessages = {
  getState: () => ({ type: 'canvas:get' }),
  getProperty: (property: string) => ({
    type: 'canvas:get',
    payload: { property },
  }),

  // Background
  setBackgroundColor: (color: string) => ({
    type: 'canvas:background:color',
    payload: { color },
  }),
  setBackgroundImage: (url: string, opacity?: number, blur?: number) => ({
    type: 'canvas:background:image',
    payload: { url, opacity, blur },
  }),
  removeBackgroundImage: () => ({
    type: 'canvas:background:image',
    payload: { url: undefined },
  }),
  setBackgroundGradient: (start: string, end: string, angle?: number) => ({
    type: 'canvas:background:gradient',
    payload: { start, end, angle },
  }),

  // Glass
  setGlass: (settings: Partial<GlassmorphismSettings>) => ({
    type: 'canvas:glass',
    payload: settings,
  }),
  toggleGlass: () => ({ type: 'canvas:glass:toggle' }),
  setGlassBlur: (blur: number) => ({
    type: 'canvas:glass:blur',
    payload: { blur },
  }),

  // Border
  setBorder: (settings: Partial<BorderSettings>) => ({
    type: 'canvas:border',
    payload: settings,
  }),
  toggleBorder: () => ({ type: 'canvas:border:toggle' }),
  setBorderRadius: (radius: number) => ({
    type: 'canvas:border:radius',
    payload: { radius },
  }),

  // Grid
  setGrid: (settings: Partial<GridSettings>) => ({
    type: 'canvas:grid',
    payload: settings,
  }),
  toggleGrid: () => ({ type: 'canvas:grid:toggle' }),
  toggleSnap: () => ({ type: 'canvas:grid:snap' }),
  setGridType: (type: 'regular' | 'isometric') => ({
    type: 'canvas:grid:type',
    payload: { type },
  }),

  // Mask
  setMask: (settings: Partial<MaskSettings>) => ({
    type: 'canvas:mask',
    payload: settings,
  }),
  toggleMask: () => ({ type: 'canvas:mask:toggle' }),

  // Colors
  setAccentColor: (color: string) => ({
    type: 'canvas:colors:accent',
    payload: { color },
  }),

  // Opacity
  setOpacity: (settings: Partial<OpacitySettings>) => ({
    type: 'canvas:opacity',
    payload: settings,
  }),
  setCanvasOpacity: (opacity: number) => ({
    type: 'canvas:opacity:canvas',
    payload: { opacity },
  }),
  setContentOpacity: (opacity: number) => ({
    type: 'canvas:opacity:content',
    payload: { opacity },
  }),

  // Reset
  reset: () => ({ type: 'canvas:reset' }),

  // Style
  getStyle: () => ({ type: 'canvas:style' }),
};

/**
 * Default capabilities for widgets
 * Most widgets get read access by default, but write access requires explicit permission
 */
export const DEFAULT_CANVAS_CAPABILITIES: CanvasCapability[] = ['canvas:read'];

/**
 * Full capabilities for trusted widgets
 */
export const FULL_CANVAS_CAPABILITIES: CanvasCapability[] = [
  'canvas:read',
  'canvas:background',
  'canvas:glass',
  'canvas:border',
  'canvas:grid',
  'canvas:mask',
  'canvas:colors',
  'canvas:opacity',
  'canvas:full',
];
