/**
 * StickerNest - Connection Indicator Component
 *
 * A small circular indicator that shows the connection status of a widget
 * in the hierarchy panel. Uses glow effects and pulse animations to
 * convey connection state at a glance.
 *
 * @version 1.1.0
 */

import React, { useMemo, useEffect, useRef } from 'react';
import { useConnectionIndicator } from '../../hooks/useWidgetDebug';
import { SNIcon, type IconName } from '../../shared-ui/SNIcon';

// ============================================
// Types
// ============================================

export interface ConnectionIndicatorProps {
  /** Widget ID to show connection status for */
  widgetId: string;
  /** Size of the indicator in pixels (default: 10) */
  size?: number;
  /** Whether to show the indicator (default: true) */
  show?: boolean;
  /** Custom className */
  className?: string;
  /** Custom inline styles */
  style?: React.CSSProperties;
}

// ============================================
// Icon Name Mapping
// ============================================

/**
 * Map connection status icons to SNIcon names.
 * Some icons need mapping to available Lucide icons.
 */
const iconNameMap: Record<string, IconName> = {
  'check-circle': 'checkCircle',
  'alert-circle': 'alertCircle',
  'alert-triangle': 'alertTriangle',
  'x-circle': 'error',
  'circle': 'circle',
  'slash': 'minus', // Using minus as fallback for incompatible
};

/**
 * Get the SNIcon name from a connection status icon string.
 */
const getIconName = (icon: string): IconName => {
  return iconNameMap[icon] || (icon as IconName);
};

// ============================================
// Utilities (pure functions outside component)
// ============================================

/** Style element ID for singleton pattern */
const STYLE_ID = 'sn-connection-indicator-styles';

/** CSS content for the indicator animations and theming */
const INDICATOR_CSS = `
  @keyframes sn-indicator-pulse {
    0%, 100% {
      opacity: 1;
      transform: scale(1);
    }
    50% {
      opacity: 0.6;
      transform: scale(0.9);
    }
  }

  .sn-connection-indicator {
    --indicator-color: var(--sn-indicator-color, #6B7280);
    --indicator-glow-color: var(--sn-indicator-glow-color, transparent);
    --indicator-glow-intensity: var(--sn-indicator-glow-intensity, 0);
  }

  .sn-connection-indicator--pulse {
    animation: sn-indicator-pulse 1.5s ease-in-out infinite;
  }
`;

/**
 * Convert a hex color to RGB values string.
 * Pure utility function - no side effects.
 */
function hexToRgb(hex: string): string {
  const cleanHex = hex.replace('#', '');
  const r = parseInt(cleanHex.substring(0, 2), 16);
  const g = parseInt(cleanHex.substring(2, 4), 16);
  const b = parseInt(cleanHex.substring(4, 6), 16);
  return `${r}, ${g}, ${b}`;
}

/** Track style injection across instances */
let styleRefCount = 0;

// ============================================
// Component
// ============================================

export const ConnectionIndicator: React.FC<ConnectionIndicatorProps> = ({
  widgetId,
  size = 10,
  show = true,
  className = '',
  style,
}) => {
  // Track if this instance has registered its style ref
  const hasRegisteredRef = useRef(false);

  // Inject styles on mount, cleanup on unmount (ref-counted singleton)
  useEffect(() => {
    if (typeof document === 'undefined') return;

    // Only inject if this is the first instance
    if (styleRefCount === 0) {
      const existingStyle = document.getElementById(STYLE_ID);
      if (!existingStyle) {
        const styleEl = document.createElement('style');
        styleEl.id = STYLE_ID;
        styleEl.textContent = INDICATOR_CSS;
        document.head.appendChild(styleEl);
      }
    }

    styleRefCount++;
    hasRegisteredRef.current = true;

    return () => {
      if (hasRegisteredRef.current) {
        styleRefCount--;
        hasRegisteredRef.current = false;

        // Remove styles when last instance unmounts
        if (styleRefCount === 0) {
          const styleEl = document.getElementById(STYLE_ID);
          styleEl?.remove();
        }
      }
    };
  }, []);

  // Get connection indicator visual props from hook
  const {
    color,
    glowColor,
    showGlow,
    glowIntensity,
    icon,
    pulse,
    tooltip,
    issueCount,
  } = useConnectionIndicator(widgetId);

  // Memoize hex to RGB conversion separately for stable reference
  const colorRgb = useMemo(() => hexToRgb(color), [color]);

  // Compute the box-shadow for glow effect
  const boxShadow = useMemo(() => {
    if (!showGlow || !glowColor) return 'none';
    const blur1 = Math.round(size * 0.8);
    const blur2 = Math.round(size * 1.5);
    return `0 0 ${blur1}px ${glowColor}, 0 0 ${blur2}px rgba(${colorRgb}, ${glowIntensity * 0.3})`;
  }, [showGlow, glowColor, glowIntensity, colorRgb, size]);

  // Build tooltip text with issue count - simple string concat, no memo needed
  const fullTooltip = issueCount > 0
    ? `${tooltip} (${issueCount} issue${issueCount > 1 ? 's' : ''})`
    : tooltip;

  // Don't render if hidden
  if (!show) return null;

  // Icon size is slightly smaller than container
  const iconSize = Math.max(6, Math.round(size * 0.7));

  return (
    <div
      className={`sn-connection-indicator ${pulse ? 'sn-connection-indicator--pulse' : ''} ${className}`}
      title={fullTooltip}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: size,
        height: size,
        borderRadius: '50%',
        backgroundColor: `${color}20`,
        boxShadow,
        flexShrink: 0,
        transition: 'box-shadow 0.2s ease, background-color 0.2s ease',
        cursor: 'help',
        // CSS custom properties for theming.
        // TypeScript doesn't recognize CSS custom properties on CSSProperties,
        // so we cast the key to string to bypass the type check. This is safe
        // because React correctly passes these through to the DOM.
        ['--sn-indicator-color' as string]: color,
        ['--sn-indicator-glow-color' as string]: glowColor || 'transparent',
        ['--sn-indicator-glow-intensity' as string]: glowIntensity,
        ...style,
      }}
      role="status"
      aria-label={fullTooltip}
    >
      <SNIcon
        name={getIconName(icon)}
        size={iconSize}
        style={{
          color,
          opacity: showGlow ? 1 : 0.7,
        }}
      />
    </div>
  );
};

// ============================================
// Exports
// ============================================

export default ConnectionIndicator;
