/**
 * PipelineProgress
 * Shows progress bar and status during pipeline generation.
 * Features hover states, animated progress, and accessible status updates.
 */

import React, { useState, useCallback, useMemo } from "react";
import { theme } from "../theme";

// ============================================================================
// Style Constants
// ============================================================================

const STYLES = {
  container: {
    padding: "12px 0",
    transition: "opacity 0.2s ease",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  statusMessage: {
    fontSize: 12,
    fontWeight: 500,
    transition: "color 0.2s ease",
  },
  counter: {
    fontSize: 12,
    color: theme.text.tertiary,
    fontFamily: "monospace",
    letterSpacing: "0.5px",
  },
  progressTrack: {
    height: 6,
    backgroundColor: theme.bg.tertiary,
    borderRadius: 3,
    overflow: "hidden" as const,
    position: "relative" as const,
    cursor: "pointer",
    transition: "height 0.15s ease",
  },
  progressTrackHovered: {
    height: 8,
  },
  progressFill: {
    height: "100%",
    borderRadius: 3,
    transition: "width 0.3s ease-out, background-color 0.2s ease",
    position: "relative" as const,
  },
  shimmer: {
    position: "absolute" as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.2), transparent)",
    animation: "shimmer 1.5s infinite",
  },
  tooltip: {
    position: "absolute" as const,
    top: -28,
    left: "50%",
    transform: "translateX(-50%)",
    backgroundColor: theme.bg.tertiary,
    color: theme.text.primary,
    padding: "4px 8px",
    borderRadius: 4,
    fontSize: 11,
    whiteSpace: "nowrap" as const,
    pointerEvents: "none" as const,
    opacity: 0,
    transition: "opacity 0.15s ease",
    zIndex: 10,
  },
  tooltipVisible: {
    opacity: 1,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: "50%",
    marginRight: 6,
    display: "inline-block",
  },
  focusOutline: {
    outline: `2px solid ${theme.accent}`,
    outlineOffset: 2,
  },
} as const;

// ============================================================================
// Types
// ============================================================================

type PipelineStatus = "review" | "approved" | "generating" | "confirmed" | "error" | "cancelled" | "testing" | "planning";

interface PipelineProgressProps {
  current: number;
  total: number;
  percent: number;
  currentWidgetName?: string;
  status: PipelineStatus;
  onClick?: () => void;
}

// ============================================================================
// Utility Functions
// ============================================================================

const getStatusMessage = (status: PipelineStatus, currentWidgetName?: string): string => {
  switch (status) {
    case "planning": return "Planning pipeline...";
    case "review": return "Ready for review";
    case "approved": return "Starting generation...";
    case "generating": return currentWidgetName ? `Generating ${currentWidgetName}...` : "Generating...";
    case "testing": return "Running tests...";
    case "confirmed": return "All widgets generated!";
    case "cancelled": return "Pipeline cancelled";
    case "error": return "Generation failed";
    default: return "";
  }
};

const getStatusColor = (status: PipelineStatus): string => {
  switch (status) {
    case "generating":
    case "planning":
    case "approved":
      return theme.warning;
    case "confirmed":
      return theme.success;
    case "error":
    case "cancelled":
      return theme.error;
    case "testing":
      return theme.accentPurple;
    default:
      return theme.accent;
  }
};

const isAnimatedStatus = (status: PipelineStatus): boolean => {
  return status === "generating" || status === "planning" || status === "testing";
};

// ============================================================================
// Component
// ============================================================================

export const PipelineProgress = React.memo<PipelineProgressProps>(({
  current,
  total,
  percent,
  currentWidgetName,
  status,
  onClick,
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  const statusColor = getStatusColor(status);
  const message = getStatusMessage(status, currentWidgetName);
  const isAnimated = isAnimatedStatus(status);

  // Memoized event handlers
  const handleMouseEnter = useCallback(() => setIsHovered(true), []);
  const handleMouseLeave = useCallback(() => setIsHovered(false), []);
  const handleFocus = useCallback(() => setIsFocused(true), []);
  const handleBlur = useCallback(() => setIsFocused(false), []);

  const handleClick = useCallback(() => {
    onClick?.();
  }, [onClick]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onClick?.();
    }
  }, [onClick]);

  // Memoized styles
  const progressTrackStyle = useMemo(() => ({
    ...STYLES.progressTrack,
    ...(isHovered ? STYLES.progressTrackHovered : {}),
    ...(isFocused ? STYLES.focusOutline : {}),
  }), [isHovered, isFocused]);

  const progressFillStyle = useMemo(() => ({
    ...STYLES.progressFill,
    width: `${Math.max(0, Math.min(100, percent))}%`,
    backgroundColor: statusColor,
  }), [percent, statusColor]);

  const tooltipStyle = useMemo(() => ({
    ...STYLES.tooltip,
    ...(isHovered ? STYLES.tooltipVisible : {}),
  }), [isHovered]);

  const statusDotStyle = useMemo(() => ({
    ...STYLES.statusDot,
    backgroundColor: statusColor,
    animation: isAnimated ? "pulse 1s infinite" : "none",
  }), [statusColor, isAnimated]);

  return (
    <div
      style={STYLES.container}
      role="progressbar"
      aria-valuenow={current}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-label={`Pipeline progress: ${message}`}
    >
      {/* Status message */}
      <div style={STYLES.header}>
        <span style={{ ...STYLES.statusMessage, color: statusColor }}>
          <span style={statusDotStyle} aria-hidden="true" />
          {message}
        </span>
        <span style={STYLES.counter}>
          {current} / {total}
        </span>
      </div>

      {/* Progress bar */}
      <div
        style={progressTrackStyle}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        tabIndex={onClick ? 0 : -1}
        role={onClick ? "button" : undefined}
        aria-label={onClick ? "Click to view progress details" : undefined}
      >
        <div style={progressFillStyle}>
          {/* Animated shimmer for active states */}
          {isAnimated && (
            <div style={STYLES.shimmer} aria-hidden="true" />
          )}
        </div>

        {/* Hover tooltip */}
        <div style={tooltipStyle}>
          {Math.round(percent)}% complete
        </div>
      </div>
    </div>
  );
});

PipelineProgress.displayName = "PipelineProgress";

export default PipelineProgress;
