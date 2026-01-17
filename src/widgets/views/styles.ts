/**
 * View Widget Styles
 *
 * CSS-in-JS styles using StickerNest theme tokens.
 * Glassmorphism aesthetic matching the existing UI.
 */

import type { CSSProperties } from 'react';

// ============================================
// Theme Tokens
// ============================================

export const viewThemeVars = {
  color: {
    bgPrimary: 'var(--sn-bg-primary, #0a0a1a)',
    bgSecondary: 'var(--sn-bg-secondary, #12122a)',
    bgTertiary: 'var(--sn-bg-tertiary, #1a1a3a)',
    bgElevated: 'var(--sn-bg-elevated, #1e1e42)',
    glassBg: 'var(--sn-glass-bg, rgba(15, 15, 36, 0.8))',
    glassBgLight: 'var(--sn-glass-bg-light, rgba(255, 255, 255, 0.02))',
    glassBorder: 'var(--sn-glass-border, rgba(255, 255, 255, 0.1))',
    textPrimary: 'var(--sn-text-primary, #f0f4f8)',
    textSecondary: 'var(--sn-text-secondary, #94a3b8)',
    textTertiary: 'var(--sn-text-tertiary, #64748b)',
    accent: 'var(--sn-accent-primary, #8b5cf6)',
    accentMuted: 'rgba(139, 92, 246, 0.15)',
    accentBlue: '#3b82f6',
    accentBlueMuted: 'rgba(59, 130, 246, 0.15)',
    success: '#22c55e',
    successMuted: 'rgba(34, 197, 94, 0.15)',
    error: '#ef4444',
    errorMuted: 'rgba(239, 68, 68, 0.15)',
    warning: '#f59e0b',
    warningMuted: 'rgba(245, 158, 11, 0.15)',
    borderPrimary: 'var(--sn-border-primary, rgba(255, 255, 255, 0.08))',
    borderSecondary: 'var(--sn-border-secondary, rgba(255, 255, 255, 0.04))',
  },
  radius: {
    sm: 'var(--sn-radius-sm, 4px)',
    md: 'var(--sn-radius-md, 6px)',
    lg: 'var(--sn-radius-lg, 8px)',
    xl: 'var(--sn-radius-xl, 12px)',
    full: '999px',
  },
  shadow: {
    sm: 'var(--sn-shadow-sm, 0 1px 2px rgba(0, 0, 0, 0.3))',
    md: 'var(--sn-shadow-md, 0 4px 6px rgba(0, 0, 0, 0.4))',
    lg: 'var(--sn-shadow-lg, 0 10px 15px rgba(0, 0, 0, 0.5))',
    glow: 'var(--sn-shadow-glow, 0 0 20px rgba(139, 92, 246, 0.3))',
  },
  spacing: {
    xs: '4px',
    sm: '8px',
    md: '12px',
    lg: '16px',
    xl: '24px',
    xxl: '32px',
  },
  transition: {
    fast: 'var(--sn-transition-fast, 100ms ease-out)',
    normal: 'var(--sn-transition-normal, 200ms ease-out)',
    slow: 'var(--sn-transition-slow, 300ms ease-out)',
  },
  blur: {
    sm: '4px',
    md: '8px',
    lg: '12px',
    xl: '16px',
  },
};

// ============================================
// Container Styles
// ============================================

export const containerStyles = {
  /** Glassmorphism card container */
  glassCard: {
    background: viewThemeVars.color.glassBg,
    border: `1px solid ${viewThemeVars.color.glassBorder}`,
    backdropFilter: `blur(${viewThemeVars.blur.lg})`,
    WebkitBackdropFilter: `blur(${viewThemeVars.blur.lg})`,
    borderRadius: viewThemeVars.radius.xl,
    boxShadow: viewThemeVars.shadow.md,
    overflow: 'hidden',
  } as CSSProperties,

  /** Elevated card (no blur for performance) */
  elevatedCard: {
    background: viewThemeVars.color.bgElevated,
    border: `1px solid ${viewThemeVars.color.borderPrimary}`,
    borderRadius: viewThemeVars.radius.xl,
    boxShadow: viewThemeVars.shadow.lg,
    overflow: 'hidden',
  } as CSSProperties,

  /** Flat card (minimal styling) */
  flatCard: {
    background: viewThemeVars.color.bgSecondary,
    border: `1px solid ${viewThemeVars.color.borderPrimary}`,
    borderRadius: viewThemeVars.radius.lg,
    overflow: 'hidden',
  } as CSSProperties,

  /** Ghost container (transparent) */
  ghost: {
    background: 'transparent',
    border: 'none',
  } as CSSProperties,
};

// ============================================
// Header Styles
// ============================================

export const headerStyles = {
  base: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: viewThemeVars.spacing.md,
    padding: `${viewThemeVars.spacing.md} ${viewThemeVars.spacing.lg}`,
    borderBottom: `1px solid ${viewThemeVars.color.borderSecondary}`,
    background: viewThemeVars.color.glassBgLight,
  } as CSSProperties,

  title: {
    fontSize: '14px',
    fontWeight: 600,
    color: viewThemeVars.color.textPrimary,
    margin: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
  } as CSSProperties,

  subtitle: {
    fontSize: '12px',
    color: viewThemeVars.color.textSecondary,
    margin: 0,
  } as CSSProperties,

  actions: {
    display: 'flex',
    alignItems: 'center',
    gap: viewThemeVars.spacing.sm,
  } as CSSProperties,
};

// ============================================
// Content Styles
// ============================================

export const contentStyles = {
  base: {
    padding: viewThemeVars.spacing.lg,
  } as CSSProperties,

  scrollable: {
    padding: viewThemeVars.spacing.lg,
    overflowY: 'auto',
    overflowX: 'hidden',
  } as CSSProperties,
};

// ============================================
// Footer Styles
// ============================================

export const footerStyles = {
  base: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: viewThemeVars.spacing.md,
    padding: `${viewThemeVars.spacing.sm} ${viewThemeVars.spacing.lg}`,
    borderTop: `1px solid ${viewThemeVars.color.borderSecondary}`,
    background: viewThemeVars.color.glassBgLight,
  } as CSSProperties,

  pagination: {
    display: 'flex',
    alignItems: 'center',
    gap: viewThemeVars.spacing.sm,
    fontSize: '12px',
    color: viewThemeVars.color.textSecondary,
  } as CSSProperties,
};

// ============================================
// Button Styles
// ============================================

export const buttonStyles = {
  /** Primary action button */
  primary: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: viewThemeVars.spacing.sm,
    padding: `${viewThemeVars.spacing.sm} ${viewThemeVars.spacing.md}`,
    background: viewThemeVars.color.accent,
    color: '#ffffff',
    border: 'none',
    borderRadius: viewThemeVars.radius.md,
    fontSize: '12px',
    fontWeight: 500,
    cursor: 'pointer',
    transition: `all ${viewThemeVars.transition.fast}`,
  } as CSSProperties,

  /** Secondary action button */
  secondary: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: viewThemeVars.spacing.sm,
    padding: `${viewThemeVars.spacing.sm} ${viewThemeVars.spacing.md}`,
    background: viewThemeVars.color.accentMuted,
    color: viewThemeVars.color.accent,
    border: `1px solid ${viewThemeVars.color.accent}`,
    borderRadius: viewThemeVars.radius.md,
    fontSize: '12px',
    fontWeight: 500,
    cursor: 'pointer',
    transition: `all ${viewThemeVars.transition.fast}`,
  } as CSSProperties,

  /** Ghost button */
  ghost: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: viewThemeVars.spacing.xs,
    padding: viewThemeVars.spacing.sm,
    background: 'transparent',
    color: viewThemeVars.color.textSecondary,
    border: 'none',
    borderRadius: viewThemeVars.radius.md,
    fontSize: '12px',
    cursor: 'pointer',
    transition: `all ${viewThemeVars.transition.fast}`,
  } as CSSProperties,

  /** Icon-only button */
  icon: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '28px',
    height: '28px',
    padding: 0,
    background: 'transparent',
    color: viewThemeVars.color.textSecondary,
    border: 'none',
    borderRadius: viewThemeVars.radius.md,
    cursor: 'pointer',
    transition: `all ${viewThemeVars.transition.fast}`,
  } as CSSProperties,
};

// ============================================
// Input Styles
// ============================================

export const inputStyles = {
  /** Text input */
  text: {
    width: '100%',
    padding: `${viewThemeVars.spacing.sm} ${viewThemeVars.spacing.md}`,
    background: viewThemeVars.color.bgTertiary,
    color: viewThemeVars.color.textPrimary,
    border: `1px solid ${viewThemeVars.color.borderPrimary}`,
    borderRadius: viewThemeVars.radius.md,
    fontSize: '13px',
    outline: 'none',
    transition: `all ${viewThemeVars.transition.fast}`,
  } as CSSProperties,

  /** Search input with icon space */
  search: {
    width: '100%',
    padding: `${viewThemeVars.spacing.sm} ${viewThemeVars.spacing.md}`,
    paddingLeft: '36px',
    background: viewThemeVars.color.bgTertiary,
    color: viewThemeVars.color.textPrimary,
    border: `1px solid ${viewThemeVars.color.borderPrimary}`,
    borderRadius: viewThemeVars.radius.md,
    fontSize: '13px',
    outline: 'none',
    transition: `all ${viewThemeVars.transition.fast}`,
  } as CSSProperties,

  /** Select dropdown */
  select: {
    padding: `${viewThemeVars.spacing.sm} ${viewThemeVars.spacing.md}`,
    paddingRight: '28px',
    background: viewThemeVars.color.bgTertiary,
    color: viewThemeVars.color.textPrimary,
    border: `1px solid ${viewThemeVars.color.borderPrimary}`,
    borderRadius: viewThemeVars.radius.md,
    fontSize: '12px',
    outline: 'none',
    appearance: 'none',
    cursor: 'pointer',
  } as CSSProperties,
};

// ============================================
// Badge Styles
// ============================================

export const badgeStyles = {
  /** Default badge */
  default: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: `2px ${viewThemeVars.spacing.sm}`,
    background: viewThemeVars.color.accentMuted,
    color: viewThemeVars.color.accent,
    borderRadius: viewThemeVars.radius.full,
    fontSize: '11px',
    fontWeight: 500,
  } as CSSProperties,

  /** Success badge */
  success: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: `2px ${viewThemeVars.spacing.sm}`,
    background: viewThemeVars.color.successMuted,
    color: viewThemeVars.color.success,
    borderRadius: viewThemeVars.radius.full,
    fontSize: '11px',
    fontWeight: 500,
  } as CSSProperties,

  /** Error badge */
  error: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: `2px ${viewThemeVars.spacing.sm}`,
    background: viewThemeVars.color.errorMuted,
    color: viewThemeVars.color.error,
    borderRadius: viewThemeVars.radius.full,
    fontSize: '11px',
    fontWeight: 500,
  } as CSSProperties,

  /** Warning badge */
  warning: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: `2px ${viewThemeVars.spacing.sm}`,
    background: viewThemeVars.color.warningMuted,
    color: viewThemeVars.color.warning,
    borderRadius: viewThemeVars.radius.full,
    fontSize: '11px',
    fontWeight: 500,
  } as CSSProperties,

  /** Neutral badge */
  neutral: {
    display: 'inline-flex',
    alignItems: 'center',
    padding: `2px ${viewThemeVars.spacing.sm}`,
    background: 'rgba(148, 163, 184, 0.15)',
    color: viewThemeVars.color.textSecondary,
    borderRadius: viewThemeVars.radius.full,
    fontSize: '11px',
    fontWeight: 500,
  } as CSSProperties,
};

// ============================================
// Pagination Styles
// ============================================

export const paginationStyles = {
  container: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: viewThemeVars.spacing.md,
    padding: `${viewThemeVars.spacing.sm} ${viewThemeVars.spacing.lg}`,
    borderTop: `1px solid ${viewThemeVars.color.borderSecondary}`,
    background: viewThemeVars.color.glassBgLight,
  } as CSSProperties,

  info: {
    fontSize: '12px',
    color: viewThemeVars.color.textSecondary,
  } as CSSProperties,

  buttons: {
    display: 'flex',
    alignItems: 'center',
    gap: viewThemeVars.spacing.xs,
  } as CSSProperties,

  button: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '28px',
    height: '28px',
    padding: 0,
    background: 'transparent',
    color: viewThemeVars.color.textSecondary,
    border: `1px solid ${viewThemeVars.color.borderPrimary}`,
    borderRadius: viewThemeVars.radius.sm,
    cursor: 'pointer',
    transition: `all ${viewThemeVars.transition.fast}`,
    fontSize: '12px',
  } as CSSProperties,

  pageNumber: {
    fontSize: '12px',
    color: viewThemeVars.color.textSecondary,
    padding: `0 ${viewThemeVars.spacing.sm}`,
    minWidth: '60px',
    textAlign: 'center' as const,
  } as CSSProperties,
};

// ============================================
// Table Styles
// ============================================

export const tableStyles = {
  container: {
    width: '100%',
    overflowX: 'auto',
  } as CSSProperties,

  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '13px',
  } as CSSProperties,

  headerRow: {
    background: viewThemeVars.color.glassBgLight,
    borderBottom: `1px solid ${viewThemeVars.color.borderPrimary}`,
  } as CSSProperties,

  headerCell: {
    padding: `${viewThemeVars.spacing.sm} ${viewThemeVars.spacing.md}`,
    textAlign: 'left' as const,
    fontWeight: 600,
    fontSize: '12px',
    color: viewThemeVars.color.textSecondary,
    whiteSpace: 'nowrap',
    userSelect: 'none',
    cursor: 'pointer',
  } as CSSProperties,

  row: {
    borderBottom: `1px solid ${viewThemeVars.color.borderSecondary}`,
    transition: `background ${viewThemeVars.transition.fast}`,
    cursor: 'pointer',
  } as CSSProperties,

  rowHover: {
    background: viewThemeVars.color.glassBgLight,
  } as CSSProperties,

  rowSelected: {
    background: viewThemeVars.color.accentMuted,
  } as CSSProperties,

  cell: {
    padding: `${viewThemeVars.spacing.md} ${viewThemeVars.spacing.md}`,
    color: viewThemeVars.color.textPrimary,
    verticalAlign: 'middle',
  } as CSSProperties,

  bodyRow: {
    borderBottom: `1px solid ${viewThemeVars.color.borderSecondary}`,
    transition: `background ${viewThemeVars.transition.fast}`,
  } as CSSProperties,

  bodyCell: {
    padding: `${viewThemeVars.spacing.md} ${viewThemeVars.spacing.md}`,
    color: viewThemeVars.color.textPrimary,
    verticalAlign: 'middle',
  } as CSSProperties,

  selectedRow: {
    background: viewThemeVars.color.accentMuted,
  } as CSSProperties,
};

// ============================================
// Skeleton Styles
// ============================================

export const skeletonStyles = {
  base: {
    background: `linear-gradient(90deg, ${viewThemeVars.color.bgTertiary} 0%, ${viewThemeVars.color.bgSecondary} 50%, ${viewThemeVars.color.bgTertiary} 100%)`,
    backgroundSize: '200% 100%',
    animation: 'shimmer 1.5s infinite',
    borderRadius: viewThemeVars.radius.md,
  } as CSSProperties,

  text: {
    height: '14px',
    borderRadius: viewThemeVars.radius.sm,
  } as CSSProperties,

  title: {
    height: '20px',
    width: '60%',
    borderRadius: viewThemeVars.radius.sm,
  } as CSSProperties,

  image: {
    width: '100%',
    height: '120px',
    borderRadius: viewThemeVars.radius.md,
  } as CSSProperties,
};

// ============================================
// Card-Specific Styles
// ============================================

export const cardStyles = {
  image: {
    width: '100%',
    height: '140px',
    objectFit: 'cover' as const,
    borderRadius: viewThemeVars.radius.md,
  } as CSSProperties,

  title: {
    fontSize: '16px',
    fontWeight: 600,
    color: viewThemeVars.color.textPrimary,
    margin: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
  } as CSSProperties,

  description: {
    fontSize: '13px',
    color: viewThemeVars.color.textSecondary,
    margin: 0,
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    display: '-webkit-box',
    WebkitLineClamp: 3,
    WebkitBoxOrient: 'vertical',
    lineHeight: 1.5,
  } as CSSProperties,

  metadata: {
    display: 'flex',
    alignItems: 'center',
    gap: viewThemeVars.spacing.md,
    fontSize: '12px',
    color: viewThemeVars.color.textTertiary,
  } as CSSProperties,

  actions: {
    display: 'flex',
    alignItems: 'center',
    gap: viewThemeVars.spacing.sm,
    marginTop: viewThemeVars.spacing.md,
    paddingTop: viewThemeVars.spacing.md,
    borderTop: `1px solid ${viewThemeVars.color.borderSecondary}`,
  } as CSSProperties,
};

// ============================================
// Empty State Styles
// ============================================

export const emptyStateStyles = {
  container: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    justifyContent: 'center',
    padding: viewThemeVars.spacing.xxl,
    textAlign: 'center' as const,
  } as CSSProperties,

  icon: {
    fontSize: '48px',
    color: viewThemeVars.color.textTertiary,
    marginBottom: viewThemeVars.spacing.lg,
    opacity: 0.5,
  } as CSSProperties,

  title: {
    fontSize: '16px',
    fontWeight: 600,
    color: viewThemeVars.color.textPrimary,
    margin: 0,
    marginBottom: viewThemeVars.spacing.sm,
  } as CSSProperties,

  message: {
    fontSize: '13px',
    color: viewThemeVars.color.textSecondary,
    margin: 0,
    maxWidth: '300px',
  } as CSSProperties,
};

// ============================================
// Error State Styles
// ============================================

export const errorStateStyles = {
  container: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    justifyContent: 'center',
    padding: viewThemeVars.spacing.xl,
    background: viewThemeVars.color.errorMuted,
    borderRadius: viewThemeVars.radius.lg,
    border: `1px solid ${viewThemeVars.color.error}`,
  } as CSSProperties,

  icon: {
    fontSize: '32px',
    color: viewThemeVars.color.error,
    marginBottom: viewThemeVars.spacing.md,
  } as CSSProperties,

  title: {
    fontSize: '14px',
    fontWeight: 600,
    color: viewThemeVars.color.error,
    margin: 0,
    marginBottom: viewThemeVars.spacing.xs,
  } as CSSProperties,

  message: {
    fontSize: '12px',
    color: viewThemeVars.color.textSecondary,
    margin: 0,
    textAlign: 'center' as const,
  } as CSSProperties,
};

// ============================================
// Animation Keyframes (inject once)
// ============================================

export const injectViewWidgetStyles = (): void => {
  if (typeof document === 'undefined') return;
  if (document.getElementById('view-widget-styles')) return;

  const style = document.createElement('style');
  style.id = 'view-widget-styles';
  style.textContent = `
    @keyframes shimmer {
      0% { background-position: -200% 0; }
      100% { background-position: 200% 0; }
    }

    .view-widget-skeleton {
      background: linear-gradient(90deg,
        var(--sn-bg-tertiary, #1a1a3a) 0%,
        var(--sn-bg-secondary, #12122a) 50%,
        var(--sn-bg-tertiary, #1a1a3a) 100%
      );
      background-size: 200% 100%;
      animation: shimmer 1.5s infinite;
    }

    .view-widget-row:hover {
      background: var(--sn-glass-bg-light, rgba(255, 255, 255, 0.02));
    }

    .view-widget-row.selected {
      background: rgba(139, 92, 246, 0.15);
    }

    .view-widget-btn:hover {
      filter: brightness(1.1);
    }

    .view-widget-btn:active {
      transform: scale(0.98);
    }

    .view-widget-input:focus {
      border-color: var(--sn-accent-primary, #8b5cf6);
      box-shadow: 0 0 0 2px rgba(139, 92, 246, 0.2);
    }

    .view-widget-sortable {
      cursor: pointer;
      user-select: none;
    }

    .view-widget-sortable:hover {
      color: var(--sn-text-primary, #f0f4f8);
    }
  `;
  document.head.appendChild(style);
};
