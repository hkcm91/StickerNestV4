/**
 * StickerNest v2 - Blurred Content Component
 *
 * Wraps content with a blur effect for gated content.
 *
 * @version 1.0.0
 */

import React from 'react';

export interface BlurredContentProps {
  /** Content to blur */
  children: React.ReactNode;
  /** Blur intensity (0-100) */
  intensity?: number;
  /** Whether blur is active */
  isBlurred?: boolean;
  /** Optional className */
  className?: string;
  /** Optional onClick when blurred */
  onBlurClick?: () => void;
}

export const BlurredContent: React.FC<BlurredContentProps> = ({
  children,
  intensity = 10,
  isBlurred = true,
  className = '',
  onBlurClick,
}) => {
  // Map intensity (0-100) to blur px (0-20px)
  const blurPx = isBlurred ? Math.round((intensity / 100) * 20) : 0;

  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={{
        filter: isBlurred ? `blur(${blurPx}px)` : 'none',
        transition: 'filter 0.3s ease-in-out',
        pointerEvents: isBlurred ? 'none' : 'auto',
        userSelect: isBlurred ? 'none' : 'auto',
      }}
      onClick={isBlurred ? onBlurClick : undefined}
      role={isBlurred ? 'presentation' : undefined}
      aria-hidden={isBlurred}
    >
      {children}
    </div>
  );
};

export default BlurredContent;
