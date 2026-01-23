/**
 * StickerNest v2 - Storybook Widget Constants
 *
 * Shared constants for all storybook-related widgets.
 * Centralizes theme colors, sizes, timing, and z-index values.
 */

// =============================================================================
// THEME COLORS
// =============================================================================

export const COLORS = {
  // Primary accent (purple)
  accent: {
    base: 'rgba(139, 92, 246, 1)',
    light: 'rgba(139, 92, 246, 0.8)',
    medium: 'rgba(139, 92, 246, 0.5)',
    subtle: 'rgba(139, 92, 246, 0.3)',
    faint: 'rgba(139, 92, 246, 0.2)',
    ghost: 'rgba(139, 92, 246, 0.1)',
  },

  // Danger/stop (red)
  danger: {
    base: 'rgba(239, 68, 68, 1)',
    medium: 'rgba(239, 68, 68, 0.5)',
    subtle: 'rgba(239, 68, 68, 0.3)',
  },

  // Backgrounds
  background: {
    dark: 'rgba(20, 20, 30, 0.95)',
    darker: 'rgba(0, 0, 0, 0.3)',
    panel: 'rgba(0, 0, 0, 0.8)',
    page: '#1a1a2e',
    footer: 'rgba(20, 20, 30, 0.9)',
  },

  // White overlays
  white: {
    full: 'rgba(255, 255, 255, 1)',
    primary: 'rgba(255, 255, 255, 0.9)',
    secondary: 'rgba(255, 255, 255, 0.8)',
    tertiary: 'rgba(255, 255, 255, 0.7)',
    muted: 'rgba(255, 255, 255, 0.6)',
    subtle: 'rgba(255, 255, 255, 0.5)',
    faint: 'rgba(255, 255, 255, 0.3)',
    border: 'rgba(255, 255, 255, 0.15)',
    borderLight: 'rgba(255, 255, 255, 0.2)',
    ghost: 'rgba(255, 255, 255, 0.1)',
    ghostLight: 'rgba(255, 255, 255, 0.08)',
    panel: 'rgba(255, 255, 255, 0.05)',
    panelLight: 'rgba(255, 255, 255, 0.03)',
  },

  // Black overlays
  black: {
    heavy: 'rgba(0, 0, 0, 0.8)',
    medium: 'rgba(0, 0, 0, 0.5)',
    light: 'rgba(0, 0, 0, 0.4)',
    subtle: 'rgba(0, 0, 0, 0.3)',
    faint: 'rgba(0, 0, 0, 0.15)',
    ghost: 'rgba(0, 0, 0, 0.1)',
  },

  // Transparent
  transparent: 'transparent',
} as const;

// =============================================================================
// SIZES
// =============================================================================

export const SIZES = {
  // Padding
  padding: {
    xs: 4,
    sm: 6,
    md: 8,
    lg: 12,
    xl: 16,
  },

  // Gap
  gap: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
  },

  // Border radius
  borderRadius: {
    xs: 2,
    sm: 4,
    md: 6,
    lg: 8,
  },

  // Font sizes
  fontSize: {
    xs: 10,
    sm: 12,
    md: 13,
    lg: 14,
    xl: 18,
    xxl: 24,
  },

  // Button sizes
  button: {
    small: 24,
    medium: 36,
    large: 40,
    xlarge: 44,
  },

  // Panel defaults
  panel: {
    minWidth: 50,
    minHeight: 50,
    defaultWidth: 200,
    defaultHeight: 150,
    defaultPadding: 8,
    defaultBorderWidth: 2,
    defaultBorderRadius: 4,
    resizeHandleSize: 12,
  },

  // Page defaults
  page: {
    defaultWidth: 320,
    defaultHeight: 450,
  },
} as const;

// =============================================================================
// TIMING & ANIMATION
// =============================================================================

export const TIMING = {
  // Transition durations (in seconds)
  transition: {
    fast: 0.1,
    normal: 0.2,
    slow: 0.4,
    pageFlip: 0.6,
  },

  // Easing functions
  easing: {
    default: 'ease',
    smooth: 'cubic-bezier(0.4, 0, 0.2, 1)',
    linear: 'linear',
  },

  // Timer intervals (in ms)
  interval: {
    debounce: 100,
    tick: 1000,
  },

  // Timer defaults (in seconds)
  timer: {
    default: 5,
    min: 1,
    max: 60,
  },
} as const;

// =============================================================================
// Z-INDEX LAYERS
// =============================================================================

export const Z_INDEX = {
  panel: 1,
  entity: 10,
  addButton: 20,
  dropZone: 50,
  pageFlipper: 100,
  panelToolbar: 100,
} as const;

// =============================================================================
// PERSPECTIVE & 3D
// =============================================================================

export const PERSPECTIVE = {
  book: 2000,
} as const;

// =============================================================================
// SHADOWS
// =============================================================================

export const SHADOWS = {
  singlePage: `
    0 25px 50px rgba(0,0,0,0.4),
    0 10px 20px rgba(0,0,0,0.3),
    inset 0 1px 0 rgba(255,255,255,0.1)
  `,
  leftPage: `
    -15px 15px 40px rgba(0,0,0,0.35),
    inset -20px 0 40px rgba(0,0,0,0.1)
  `,
  rightPage: `
    15px 15px 40px rgba(0,0,0,0.35),
    inset 20px 0 40px rgba(0,0,0,0.1)
  `,
  pageFront: '-8px 0 30px rgba(0,0,0,0.4)',
  pageBack: '8px 0 30px rgba(0,0,0,0.4)',
  cardHover: '0 0 0 2px rgba(139, 92, 246, 0.3)',
  cardSelected: '0 0 0 2px rgba(139, 92, 246, 0.6)',
} as const;

// =============================================================================
// CSS STRINGS (for embedding in HTML templates)
// =============================================================================

export const CSS = {
  // Font family
  fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",

  // Transition shortcuts
  transitionFast: `all ${TIMING.transition.fast}s ${TIMING.easing.linear}`,
  transitionNormal: `all ${TIMING.transition.normal}s`,
  transitionSmooth: `all ${TIMING.transition.slow}s ${TIMING.easing.smooth}`,
} as const;

// =============================================================================
// SCROLLBAR STYLES (for CSS-in-JS or style strings)
// =============================================================================

export const SCROLLBAR_CSS = `
  ::-webkit-scrollbar {
    width: 6px;
  }
  ::-webkit-scrollbar-track {
    background: ${COLORS.black.ghost};
  }
  ::-webkit-scrollbar-thumb {
    background: ${COLORS.white.ghost};
    border-radius: 3px;
  }
`;

// =============================================================================
// ANIMATION KEYFRAMES
// =============================================================================

export const KEYFRAMES = {
  pageFlipForward: `
    @keyframes pageFlipForward {
      0% { transform: rotateY(0deg); }
      100% { transform: rotateY(-180deg); }
    }
  `,
  pageFlipBackward: `
    @keyframes pageFlipBackward {
      0% { transform: rotateY(0deg); }
      100% { transform: rotateY(180deg); }
    }
  `,
} as const;

// =============================================================================
// MEDIA QUERIES
// =============================================================================

export const MEDIA_QUERIES = {
  reducedMotion: '@media (prefers-reduced-motion: reduce)',
} as const;
