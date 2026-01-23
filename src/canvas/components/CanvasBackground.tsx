/**
 * CanvasBackground
 * Renders the canvas background with glass effect, grid, and size indicator
 *
 * Integrates with useCanvasAppearanceStore for:
 * - Background color/image
 * - Border radius and styling
 * - Glassmorphism effects
 * - Grid display and snap settings
 */

import React from 'react';
import type { CanvasMode, CanvasProperties } from '../MainCanvas';
import { useCanvasAppearanceStore, useBackgroundSettings, useGlassSettings, useBorderSettings, useOpacitySettings } from '../../state/useCanvasAppearanceStore';

export interface Viewport {
  panX: number;
  panY: number;
  zoom: number;
}

export interface GridSettings {
  showGrid: boolean;
  gridType: 'regular' | 'isometric';
  gridSize: number;
  gridColor: string;
  gridOpacity: number;
  showCenterGuides: boolean;
}

export interface BackgroundImageSettings {
  imageUrl?: string;
  imageOpacity: number;
  imageBlur: number;
}

export interface CanvasBackgroundProps {
  canvasId: string;
  viewport: Viewport;
  canvasSize: { width: number; height: number };
  properties: CanvasProperties;
  canvasController: {
    canvasStyles: {
      background: React.CSSProperties;
      filter: string;
      borderRadius?: number;
    };
  };
  backgroundStyle?: React.CSSProperties & {
    // Extended props for appearance store integration
    gridSettings?: GridSettings;
    imageSettings?: BackgroundImageSettings;
  };
  mode: CanvasMode;
  isPanning: boolean;
  isCanvasResizeMode: boolean;
}

export const CanvasBackground: React.FC<CanvasBackgroundProps> = ({
  canvasId,
  viewport,
  canvasSize,
  properties,
  canvasController,
  backgroundStyle,
  mode,
  isPanning,
  isCanvasResizeMode,
}) => {
  // Get settings from appearance store (primary source - updated by widgets via WidgetAPI)
  const appearanceGrid = useCanvasAppearanceStore((s) => s.grid);
  const appearanceBackground = useBackgroundSettings();
  const appearanceGlass = useGlassSettings();
  const appearanceBorder = useBorderSettings();
  const appearanceOpacity = useOpacitySettings();

  // Extract grid settings from backgroundStyle or fall back to appearance store, then properties
  const gridSettings = backgroundStyle?.gridSettings;
  const showGrid = gridSettings?.showGrid ?? appearanceGrid.showGrid ?? properties.showGrid;
  const gridSize = gridSettings?.gridSize ?? appearanceGrid.gridSize ?? properties.gridSize;
  const gridType = gridSettings?.gridType ?? appearanceGrid.gridType ?? 'regular';
  const gridColor = gridSettings?.gridColor ?? appearanceGrid.gridColor ?? 'rgba(139, 92, 246, 0.15)';
  const gridOpacity = gridSettings?.gridOpacity ?? appearanceGrid.gridOpacity ?? 50;
  const showCenterGuides = gridSettings?.showCenterGuides ?? appearanceGrid.showCenterGuides ?? false;

  // Extract image settings
  const imageSettings = backgroundStyle?.imageSettings;
  const hasBackgroundImage = !!imageSettings?.imageUrl;

  // Calculate background styles
  // PRIMARY SOURCE: useCanvasAppearanceStore (updated via WidgetAPI.setCanvasBackgroundColor, etc.)
  // FALLBACK: canvasController (EventBus events), backgroundStyle (props)
  const getBackgroundStyles = (): React.CSSProperties => {
    const controllerBg = canvasController.canvasStyles.background;

    // ===== PRIORITY 1: useCanvasAppearanceStore (WidgetAPI) =====
    // This is the primary source - widgets use WidgetAPI which updates this store

    // 1a. Image background from appearance store
    if (appearanceBackground.type === 'image' && appearanceBackground.imageUrl) {
      return {
        backgroundImage: `url(${appearanceBackground.imageUrl})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      };
    }

    // 1b. Gradient background from appearance store
    if (appearanceBackground.type === 'gradient' && appearanceBackground.gradientStart && appearanceBackground.gradientEnd) {
      const angle = appearanceBackground.gradientAngle ?? 135;
      return {
        background: `linear-gradient(${angle}deg, ${appearanceBackground.gradientStart}, ${appearanceBackground.gradientEnd})`,
      };
    }

    // 1c. Color background from appearance store (type === 'color')
    // Always use the appearance store color as it's updated by WidgetAPI
    if (appearanceBackground.type === 'color' && appearanceBackground.color) {
      return { background: appearanceBackground.color };
    }

    // ===== PRIORITY 2: Legacy backgroundStyle prop =====
    if (hasBackgroundImage && imageSettings?.imageUrl) {
      return {
        backgroundImage: `url(${imageSettings.imageUrl})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      };
    }

    // ===== PRIORITY 3: EventBus canvasController (for backwards compatibility) =====
    if (controllerBg.backgroundImage) {
      return {
        backgroundImage: `linear-gradient(rgba(15, 15, 25, 0.3), rgba(15, 15, 25, 0.3)), ${controllerBg.backgroundImage}`,
        backgroundSize: controllerBg.backgroundSize || 'cover',
        backgroundPosition: controllerBg.backgroundPosition || 'center',
        backgroundRepeat: controllerBg.backgroundRepeat || 'no-repeat',
      };
    }

    if (backgroundStyle?.background) {
      return { background: backgroundStyle.background };
    }

    if (backgroundStyle?.backgroundColor) {
      return { backgroundColor: backgroundStyle.backgroundColor };
    }

    if (controllerBg.background) {
      return { background: controllerBg.background };
    }

    if (controllerBg.backgroundColor && controllerBg.backgroundColor !== '#f0f0f0') {
      return { backgroundColor: controllerBg.backgroundColor };
    }

    // ===== PRIORITY 4: Default fallback =====
    return { background: 'rgba(15, 15, 25, 0.25)' };
  };

  // Generate grid pattern based on type
  const renderGrid = () => {
    if (!showGrid) return null;

    // Ensure scaledSize is always positive to prevent invalid SVG pattern dimensions
    const scaledSize = Math.max(1, gridSize * viewport.zoom);
    const colorWithOpacity = gridColor.includes('rgba')
      ? gridColor.replace(/[\d.]+\)$/, `${gridOpacity / 100})`)
      : `rgba(139, 92, 246, ${gridOpacity / 100})`;

    if (gridType === 'isometric') {
      // Isometric grid pattern
      return (
        <svg
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
            opacity: gridOpacity / 100,
          }}
        >
          <defs>
            <pattern
              id={`iso-grid-${canvasId}`}
              width={scaledSize * 2}
              height={scaledSize * 1.732}
              patternUnits="userSpaceOnUse"
            >
              <path
                d={`M 0 0 L ${scaledSize} ${scaledSize * 0.866} L 0 ${scaledSize * 1.732} M ${scaledSize * 2} 0 L ${scaledSize} ${scaledSize * 0.866} L ${scaledSize * 2} ${scaledSize * 1.732}`}
                fill="none"
                stroke={colorWithOpacity}
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#iso-grid-${canvasId})`} />
        </svg>
      );
    }

    // Regular grid pattern
    return (
      <svg
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
        }}
      >
        <defs>
          <pattern
            id={`grid-${canvasId}`}
            width={scaledSize}
            height={scaledSize}
            patternUnits="userSpaceOnUse"
          >
            <path
              d={`M ${scaledSize} 0 L 0 0 0 ${scaledSize}`}
              fill="none"
              stroke={colorWithOpacity}
              strokeWidth="1"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#grid-${canvasId})`} />
      </svg>
    );
  };

  // Render center guides
  const renderCenterGuides = () => {
    if (!showCenterGuides) return null;

    return (
      <>
        {/* Horizontal center line */}
        <div
          style={{
            position: 'absolute',
            top: '50%',
            left: 0,
            right: 0,
            height: 1,
            background: 'rgba(139, 92, 246, 0.4)',
            borderTop: '1px dashed rgba(139, 92, 246, 0.6)',
            pointerEvents: 'none',
            zIndex: 2,
          }}
        />
        {/* Vertical center line */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: 0,
            bottom: 0,
            width: 1,
            background: 'rgba(139, 92, 246, 0.4)',
            borderLeft: '1px dashed rgba(139, 92, 246, 0.6)',
            pointerEvents: 'none',
            zIndex: 2,
          }}
        />
      </>
    );
  };

  // Compute glass effect styles from appearance store
  const glassFilter = appearanceGlass.enabled
    ? `blur(${appearanceGlass.blur}px) saturate(${appearanceGlass.saturation}%)`
    : undefined;

  // Compute border styles from appearance store
  const borderStyle = appearanceBorder.enabled && appearanceBorder.width > 0
    ? `${appearanceBorder.width}px ${appearanceBorder.style} ${appearanceBorder.color}`
    : 'none';

  return (
    <div
      data-canvas-background
      style={{
        position: 'absolute',
        left: viewport.panX,
        top: viewport.panY,
        width: canvasSize.width * viewport.zoom,
        height: canvasSize.height * viewport.zoom,
        // Glass effect - use appearance store settings (primary) or fallback to props
        backdropFilter: backgroundStyle?.backdropFilter !== undefined
          ? backgroundStyle.backdropFilter
          : glassFilter ?? 'blur(24px) saturate(180%)',
        WebkitBackdropFilter: backgroundStyle?.WebkitBackdropFilter !== undefined
          ? backgroundStyle.WebkitBackdropFilter
          : glassFilter ?? 'blur(24px) saturate(180%)',
        // Border - use appearance store settings (primary) or fallback to props
        border: backgroundStyle?.border !== undefined
          ? backgroundStyle.border
          : borderStyle !== 'none' ? borderStyle : '1px solid rgba(255, 255, 255, 0.18)',
        borderRadius: backgroundStyle?.borderRadius !== undefined
          ? backgroundStyle.borderRadius
          : appearanceBorder.radius ?? (canvasController.canvasStyles.borderRadius ?? 16),
        boxShadow: backgroundStyle?.boxShadow !== undefined
          ? backgroundStyle.boxShadow
          : (appearanceGlass.enabled ? '0 8px 32px rgba(0, 0, 0, 0.12)' : undefined),
        // Background - from getBackgroundStyles() which uses appearance store as primary
        ...getBackgroundStyles(),
        // Filter
        filter: canvasController.canvasStyles.filter !== 'none'
          ? canvasController.canvasStyles.filter
          : properties.filter !== 'none'
            ? properties.filter
            : (hasBackgroundImage && imageSettings?.imageBlur
              ? `blur(${imageSettings.imageBlur}px)`
              : undefined),
        // Opacity - appearance store (primary) > image settings > controller > properties
        opacity: appearanceOpacity.canvasOpacity < 100
          ? appearanceOpacity.canvasOpacity / 100
          : (hasBackgroundImage && imageSettings
              ? imageSettings.imageOpacity / 100
              : (canvasController.canvasStyles.background.opacity ?? properties.opacity)),
        transition: 'background 0.3s, filter 0.3s, border-radius 0.3s',
        cursor: isPanning ? 'grabbing' : mode === 'edit' ? 'default' : 'grab',
        zIndex: 1,
        pointerEvents: 'auto', // Always receive clicks - needed for entity creation and deselection
        overflow: 'hidden',
      }}
    >
      {/* Grid overlay */}
      {mode === 'edit' && renderGrid()}

      {/* Center guides */}
      {mode === 'edit' && renderCenterGuides()}

      {/* Canvas Resize Mode Indicator */}
      {isCanvasResizeMode && (
        <div
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            padding: '8px 16px',
            background: 'rgba(139, 92, 246, 0.9)',
            borderRadius: 8,
            color: '#fff',
            fontSize: 14,
            fontWeight: 600,
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
            zIndex: 100,
          }}
        >
          {Math.round(canvasSize.width)} × {Math.round(canvasSize.height)}
        </div>
      )}
    </div>
  );
};
