/**
 * PlannedConnectionLine
 * Displays a connection arrow between two planned widgets in the pipeline.
 * Features hover states, click selection, and optional data flow animation.
 */

import React, { useState, useCallback, useMemo } from "react";
import type { PlannedConnection } from "../../types/widgetLab";
import { theme } from "../theme";

// ============================================================================
// Style Constants
// ============================================================================

const STYLES = {
  container: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: "6px 10px",
    borderRadius: 4,
    fontSize: 11,
    cursor: "pointer",
    transition: "all 0.15s ease",
    position: "relative" as const,
    overflow: "hidden" as const,
  },
  widgetName: {
    fontWeight: 500,
    transition: "color 0.15s ease",
  },
  arrow: {
    display: "flex",
    alignItems: "center",
    gap: 4,
    color: theme.text.tertiary,
  },
  portLabel: {
    fontSize: 10,
    opacity: 0.7,
  },
  dataFlowDot: {
    position: "absolute" as const,
    width: 4,
    height: 4,
    borderRadius: "50%",
    backgroundColor: theme.accent,
    top: "50%",
    transform: "translateY(-50%)",
    animation: "flowPulse 1.5s ease-in-out infinite",
  },
  focusOutline: {
    outline: `2px solid ${theme.accent}`,
    outlineOffset: 2,
  },
} as const;

// ============================================================================
// Types
// ============================================================================

interface PlannedConnectionLineProps {
  connection: PlannedConnection;
  fromWidgetName: string;
  toWidgetName: string;
  isHighlighted?: boolean;
  isSelected?: boolean;
  showDataFlow?: boolean;
  onClick?: (connection: PlannedConnection) => void;
  onKeyDown?: (e: React.KeyboardEvent, connection: PlannedConnection) => void;
}

// ============================================================================
// Component
// ============================================================================

export const PlannedConnectionLine = React.memo<PlannedConnectionLineProps>(({
  connection,
  fromWidgetName,
  toWidgetName,
  isHighlighted = false,
  isSelected = false,
  showDataFlow = false,
  onClick,
  onKeyDown,
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  // Memoized event handlers
  const handleClick = useCallback(() => {
    onClick?.(connection);
  }, [onClick, connection]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onClick?.(connection);
    }
    onKeyDown?.(e, connection);
  }, [onClick, onKeyDown, connection]);

  const handleMouseEnter = useCallback(() => setIsHovered(true), []);
  const handleMouseLeave = useCallback(() => setIsHovered(false), []);
  const handleFocus = useCallback(() => setIsFocused(true), []);
  const handleBlur = useCallback(() => setIsFocused(false), []);

  // Compute container styles based on state
  const containerStyle = useMemo(() => {
    const isActive = isHighlighted || isSelected || isHovered;
    return {
      ...STYLES.container,
      backgroundColor: isSelected
        ? theme.accentMuted
        : isHighlighted || isHovered
          ? `${theme.accent}10`
          : "transparent",
      border: `1px solid ${isSelected ? theme.accent : isHovered ? theme.border : "transparent"}`,
      color: isActive ? theme.text.secondary : theme.text.tertiary,
      ...(isFocused ? STYLES.focusOutline : {}),
    };
  }, [isHighlighted, isSelected, isHovered, isFocused]);

  // Compute widget name styles
  const widgetNameStyle = useMemo(() => ({
    ...STYLES.widgetName,
    color: isHovered || isSelected ? theme.text.primary : theme.text.secondary,
  }), [isHovered, isSelected]);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onFocus={handleFocus}
      onBlur={handleBlur}
      style={containerStyle}
      aria-label={`Connection from ${fromWidgetName} to ${toWidgetName}`}
      aria-selected={isSelected}
    >
      {/* Data flow animation dot */}
      {showDataFlow && (
        <div
          style={STYLES.dataFlowDot}
          aria-hidden="true"
        />
      )}

      {/* From widget */}
      <span style={widgetNameStyle}>
        {fromWidgetName}
      </span>

      {/* Port labels (if available) */}
      {connection.fromPort && (
        <span style={STYLES.portLabel}>
          .{connection.fromPort}
        </span>
      )}

      {/* Arrow */}
      <span style={STYLES.arrow}>
        <svg
          width="16"
          height="10"
          viewBox="0 0 16 10"
          fill="none"
          style={{ opacity: isHovered || isSelected ? 1 : 0.6 }}
        >
          <path
            d="M0 5h14M10 1l4 4-4 4"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>

      {/* Port labels (if available) */}
      {connection.toPort && (
        <span style={STYLES.portLabel}>
          .{connection.toPort}
        </span>
      )}

      {/* To widget */}
      <span style={widgetNameStyle}>
        {toWidgetName}
      </span>
    </div>
  );
});

PlannedConnectionLine.displayName = "PlannedConnectionLine";

export default PlannedConnectionLine;
