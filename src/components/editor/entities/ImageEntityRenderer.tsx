/**
 * StickerNest v2 - Image Entity Renderer
 *
 * Renders image entities with filters, transforms, crop, masks, and blend modes.
 * Industry-standard image editing capabilities (Figma/Canva/Adobe level).
 */

import React, { useMemo, useState } from 'react';
import type { CanvasImageEntity, CanvasImageMaskShape } from '../../../types/canvasEntity';

// ============================================================================
// Types
// ============================================================================

interface ImageEntityRendererProps {
  entity: CanvasImageEntity;
}

// ============================================================================
// Mask clip-path definitions
// ============================================================================

const MASK_CLIP_PATHS: Record<CanvasImageMaskShape, string> = {
  rect: 'none',
  rounded: 'none', // Uses border-radius instead
  circle: 'circle(50% at 50% 50%)',
  triangle: 'polygon(50% 0%, 0% 100%, 100% 100%)',
  diamond: 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)',
  hexagon: 'polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)',
  star: 'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)',
  heart: 'polygon(50% 15%, 30% 0%, 0% 15%, 0% 45%, 50% 100%, 100% 45%, 100% 15%, 70% 0%)',
};

// ============================================================================
// Component
// ============================================================================

export function ImageEntityRenderer({ entity }: ImageEntityRendererProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  // Compute CSS filter string from entity filters
  const filterStyle = useMemo(() => {
    if (!entity.filters) return 'none';

    const filters: string[] = [];

    if (entity.filters.brightness !== undefined && entity.filters.brightness !== 100) {
      filters.push(`brightness(${entity.filters.brightness}%)`);
    }
    if (entity.filters.contrast !== undefined && entity.filters.contrast !== 100) {
      filters.push(`contrast(${entity.filters.contrast}%)`);
    }
    if (entity.filters.saturation !== undefined && entity.filters.saturation !== 100) {
      filters.push(`saturate(${entity.filters.saturation}%)`);
    }
    if (entity.filters.blur !== undefined && entity.filters.blur > 0) {
      filters.push(`blur(${entity.filters.blur}px)`);
    }
    if (entity.filters.grayscale !== undefined && entity.filters.grayscale > 0) {
      filters.push(`grayscale(${entity.filters.grayscale}%)`);
    }
    // Extended filters
    if (entity.filters.hue !== undefined && entity.filters.hue !== 0) {
      filters.push(`hue-rotate(${entity.filters.hue}deg)`);
    }
    if (entity.filters.sepia !== undefined && entity.filters.sepia > 0) {
      filters.push(`sepia(${entity.filters.sepia}%)`);
    }
    if (entity.filters.invert !== undefined && entity.filters.invert > 0) {
      filters.push(`invert(${entity.filters.invert}%)`);
    }
    if (entity.filters.opacity !== undefined && entity.filters.opacity !== 100) {
      filters.push(`opacity(${entity.filters.opacity}%)`);
    }
    // Drop shadow filter
    if (entity.filters.dropShadow) {
      const { offsetX, offsetY, blur, color } = entity.filters.dropShadow;
      filters.push(`drop-shadow(${offsetX}px ${offsetY}px ${blur}px ${color})`);
    }

    return filters.length > 0 ? filters.join(' ') : 'none';
  }, [entity.filters]);

  // Compute transform string for rotation and flip
  const transformStyle = useMemo(() => {
    const transforms: string[] = [];

    // Image rotation (separate from entity rotation)
    if (entity.imageRotation && entity.imageRotation !== 0) {
      transforms.push(`rotate(${entity.imageRotation}deg)`);
    }

    // Flip transforms
    if (entity.flipX) {
      transforms.push('scaleX(-1)');
    }
    if (entity.flipY) {
      transforms.push('scaleY(-1)');
    }

    return transforms.length > 0 ? transforms.join(' ') : 'none';
  }, [entity.imageRotation, entity.flipX, entity.flipY]);

  // Compute mask/clip-path
  const clipPathStyle = useMemo(() => {
    const mask = entity.mask || 'rect';
    return MASK_CLIP_PATHS[mask] || 'none';
  }, [entity.mask]);

  // Compute crop styles using object-position and clip-path
  const cropStyles = useMemo((): React.CSSProperties => {
    if (!entity.crop || !entity.crop.enabled) {
      return {};
    }

    const { x, y, width, height } = entity.crop;

    // Calculate the scale factor to show only the cropped portion
    const scaleX = 1 / width;
    const scaleY = 1 / height;

    // Calculate the position to offset the image
    const posX = -x * scaleX * 100;
    const posY = -y * scaleY * 100;

    return {
      objectPosition: `${posX}% ${posY}%`,
      transform: `scale(${scaleX}, ${scaleY})`,
      transformOrigin: 'top left',
    };
  }, [entity.crop]);

  // Determine effective border radius (mask takes precedence)
  const effectiveBorderRadius = useMemo(() => {
    const mask = entity.mask || 'rect';
    if (mask === 'rounded') {
      return entity.borderRadius || 20;
    }
    if (mask !== 'rect') {
      return 0; // Clip-path handles the shape
    }
    return entity.borderRadius;
  }, [entity.mask, entity.borderRadius]);

  // Image styles
  const imageStyle = useMemo((): React.CSSProperties => {
    const baseStyles: React.CSSProperties = {
      width: '100%',
      height: '100%',
      objectFit: entity.objectFit,
      borderRadius: effectiveBorderRadius,
      filter: filterStyle,
      display: isLoading || hasError ? 'none' : 'block',
      mixBlendMode: entity.blendMode || 'normal',
    };

    // Apply transform (rotation + flip)
    if (transformStyle !== 'none') {
      baseStyles.transform = transformStyle;
    }

    // Apply clip-path for masks
    if (clipPathStyle !== 'none') {
      baseStyles.clipPath = clipPathStyle;
    }

    // Merge crop styles if active
    if (entity.crop?.enabled) {
      return { ...baseStyles, ...cropStyles };
    }

    return baseStyles;
  }, [
    entity.objectFit,
    entity.blendMode,
    entity.crop,
    effectiveBorderRadius,
    filterStyle,
    transformStyle,
    clipPathStyle,
    cropStyles,
    isLoading,
    hasError,
  ]);

  // Container styles
  const containerStyle = useMemo((): React.CSSProperties => {
    return {
      width: '100%',
      height: '100%',
      overflow: 'hidden',
      borderRadius: effectiveBorderRadius,
      backgroundColor: hasError ? 'var(--sn-bg-secondary)' : 'transparent',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    };
  }, [effectiveBorderRadius, hasError]);

  // Handle image load
  const handleLoad = () => {
    setIsLoading(false);
    setHasError(false);
  };

  // Handle image error
  const handleError = () => {
    setIsLoading(false);
    setHasError(true);
  };

  return (
    <div style={containerStyle}>
      {/* Loading placeholder */}
      {isLoading && !hasError && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--sn-text-muted)',
            fontSize: 12,
            gap: 8,
          }}
        >
          <div
            style={{
              width: 24,
              height: 24,
              border: '2px solid var(--sn-text-muted)',
              borderTopColor: 'transparent',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite',
            }}
          />
          Loading...
        </div>
      )}

      {/* Error placeholder */}
      {hasError && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--sn-error)',
            fontSize: 12,
            gap: 4,
            textAlign: 'center',
            padding: 8,
          }}
        >
          <span style={{ fontSize: 24 }}>Image</span>
          <span>Failed to load image</span>
        </div>
      )}

      {/* Actual image */}
      <img
        src={entity.src}
        alt={entity.alt}
        style={imageStyle}
        onLoad={handleLoad}
        onError={handleError}
        draggable={false}
      />

      {/* Inline keyframes for loading spinner */}
      <style>
        {`
          @keyframes spin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
        `}
      </style>
    </div>
  );
}

export default ImageEntityRenderer;
