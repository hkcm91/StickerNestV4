/**
 * Widget Lab Theme Tokens
 * Centralized design tokens for consistent styling
 */

export const theme = {
  bg: {
    primary: '#0f0f19',
    secondary: '#1a1a2e',
    tertiary: '#252542',
  },
  text: {
    primary: '#e2e8f0',
    secondary: '#94a3b8',
    tertiary: '#64748b',
  },
  accent: '#3b82f6',
  accentMuted: 'rgba(59, 130, 246, 0.15)',
  accentPurple: '#8b5cf6',
  accentPurpleMuted: 'rgba(139, 92, 246, 0.15)',
  border: 'rgba(255, 255, 255, 0.08)',
  success: '#22c55e',
  error: '#ef4444',
  warning: '#f59e0b',
  // Extended theme structure for components like PipelineWizard
  colors: {
    accent: {
      primary: '#3b82f6',
      secondary: '#8b5cf6',
      tertiary: '#a78bfa',
    },
    surface: {
      base: '#0f0f19',
      elevated: '#1a1a2e',
    },
    border: {
      default: 'rgba(255, 255, 255, 0.08)',
      subtle: 'rgba(255, 255, 255, 0.04)',
    },
    text: {
      primary: '#e2e8f0',
      secondary: '#94a3b8',
      muted: '#64748b',
    },
  },
  borderRadius: {
    sm: '4px',
    md: '6px',
    lg: '8px',
    xl: '12px',
  },
  shadows: {
    sm: '0 1px 2px rgba(0, 0, 0, 0.3)',
    md: '0 4px 6px rgba(0, 0, 0, 0.4)',
    lg: '0 10px 15px rgba(0, 0, 0, 0.5)',
    xl: '0 20px 25px rgba(0, 0, 0, 0.6)',
  },
};

export type Theme = typeof theme;

/**
 * Data Type Colors
 * Colors for differentiating port data types in the node graph
 */
export const dataTypeColors = {
  number: '#f59e0b',   // amber
  string: '#60a5fa',   // blue
  boolean: '#34d399',  // green
  event: '#fbbf24',    // yellow
  object: '#a78bfa',   // purple
  array: '#c084fc',    // violet
  color: '#f472b6',    // pink
  date: '#22d3ee',     // cyan
  any: '#94a3b8',      // gray
  unknown: '#6b7280',  // gray
} as const;

export type PortDataType = keyof typeof dataTypeColors;
