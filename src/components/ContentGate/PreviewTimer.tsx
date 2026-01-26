/**
 * StickerNest v2 - Preview Timer Component
 *
 * Displays a countdown timer for time-limited previews.
 *
 * @version 1.0.0
 */

import React from 'react';
import { formatPreviewTime } from './hooks/useGatedAccess';

export interface PreviewTimerProps {
  /** Seconds remaining */
  timeRemaining: number;
  /** Whether the timer is active */
  isActive?: boolean;
  /** Called when timer expires */
  onExpire?: () => void;
  /** Optional className */
  className?: string;
  /** Visual variant */
  variant?: 'badge' | 'banner' | 'minimal';
}

export const PreviewTimer: React.FC<PreviewTimerProps> = ({
  timeRemaining,
  isActive = true,
  onExpire,
  className = '',
  variant = 'badge',
}) => {
  const timeString = formatPreviewTime(timeRemaining);
  const isLowTime = timeRemaining <= 10;
  const isVeryLowTime = timeRemaining <= 5;

  // Call onExpire when time runs out
  React.useEffect(() => {
    if (timeRemaining <= 0 && isActive && onExpire) {
      onExpire();
    }
  }, [timeRemaining, isActive, onExpire]);

  if (!isActive || timeRemaining <= 0) {
    return null;
  }

  if (variant === 'minimal') {
    return (
      <span
        className={`font-mono text-sm ${
          isVeryLowTime
            ? 'text-red-500 animate-pulse'
            : isLowTime
            ? 'text-yellow-500'
            : 'text-muted-foreground'
        } ${className}`}
      >
        {timeString}
      </span>
    );
  }

  if (variant === 'banner') {
    return (
      <div
        className={`w-full px-4 py-2 text-center text-sm font-medium ${
          isVeryLowTime
            ? 'bg-red-500/90 text-white animate-pulse'
            : isLowTime
            ? 'bg-yellow-500/90 text-black'
            : 'bg-primary/90 text-primary-foreground'
        } ${className}`}
      >
        <span>Preview ends in </span>
        <span className="font-mono font-bold">{timeString}</span>
      </div>
    );
  }

  // Default: badge variant
  return (
    <div
      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium ${
        isVeryLowTime
          ? 'bg-red-500/90 text-white animate-pulse'
          : isLowTime
          ? 'bg-yellow-500/90 text-black'
          : 'bg-black/70 text-white'
      } ${className}`}
    >
      <svg
        className="w-4 h-4"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      </svg>
      <span className="font-mono">{timeString}</span>
    </div>
  );
};

export default PreviewTimer;
