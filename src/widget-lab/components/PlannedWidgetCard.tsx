/**
 * PlannedWidgetCard
 * Displays a planned widget in the pipeline planner with status, ports, and actions.
 * Features hover states, keyboard navigation, and accessible interactions.
 */

import React, { useState, useCallback, useMemo } from "react";
import type { PlannedWidget, GenerationStatus } from "../../types/widgetLab";
import { CATEGORY_METADATA } from "../../types/widgetCategory";
import { theme } from "../theme";

// ============================================================================
// Style Constants
// ============================================================================

const STYLES = {
  container: {
    borderRadius: 8,
    padding: 12,
    cursor: "pointer",
    transition: "all 0.15s ease",
    position: "relative" as const,
    overflow: "hidden" as const,
  },
  header: {
    display: "flex",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  orderNumber: {
    fontSize: 12,
    fontWeight: 600,
  },
  widgetName: {
    flex: 1,
    fontWeight: 500,
    color: theme.text.primary,
    fontSize: 14,
  },
  statusBadge: {
    fontSize: 10,
    padding: "2px 6px",
    borderRadius: 4,
    fontWeight: 500,
  },
  description: {
    fontSize: 12,
    color: theme.text.secondary,
    margin: "0 0 8px 0",
    lineHeight: 1.4,
  },
  ports: {
    display: "flex",
    gap: 16,
    fontSize: 11,
    color: theme.text.tertiary,
  },
  portLabel: {
    fontWeight: 500,
  },
  actions: {
    display: "flex",
    gap: 4,
    marginTop: 8,
    paddingTop: 8,
  },
  actionButton: {
    padding: "4px 8px",
    fontSize: 11,
    border: "none",
    borderRadius: 4,
    cursor: "pointer",
    transition: "all 0.15s ease",
  },
  spacer: {
    flex: 1,
  },
  generatingIndicator: {
    position: "absolute" as const,
    bottom: 0,
    left: 0,
    right: 0,
    height: 2,
    animation: "pulse 1s infinite",
  },
  focusOutline: {
    outline: `2px solid ${theme.accent}`,
    outlineOffset: 2,
  },
} as const;

// ============================================================================
// Types
// ============================================================================

interface PlannedWidgetCardProps {
  widget: PlannedWidget;
  isSelected: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onSelect: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
}

// ============================================================================
// Utility Functions
// ============================================================================

const getStatusColor = (status?: GenerationStatus): string => {
  switch (status) {
    case "generating":
      return theme.warning;
    case "confirmed":
    case "saved":
      return theme.success;
    case "error":
      return theme.error;
    default:
      return theme.text.tertiary;
  }
};

const getStatusLabel = (status?: GenerationStatus): string => {
  switch (status) {
    case "generating": return "Generating...";
    case "confirmed": return "Confirmed";
    case "saved": return "Saved";
    case "error": return "Error";
    case "idle": return "Pending";
    default: return "Planned";
  }
};

// ============================================================================
// Sub-components
// ============================================================================

interface ActionButtonProps {
  onClick: (e: React.MouseEvent) => void;
  disabled?: boolean;
  variant?: "default" | "danger";
  isHovered: boolean;
  children: React.ReactNode;
}

const ActionButton = React.memo<ActionButtonProps>(({
  onClick,
  disabled = false,
  variant = "default",
  isHovered,
  children,
}) => {
  const [buttonHovered, setButtonHovered] = useState(false);

  const style = useMemo(() => {
    const isDanger = variant === "danger";
    const isActive = buttonHovered && !disabled;

    return {
      ...STYLES.actionButton,
      backgroundColor: disabled
        ? "transparent"
        : isActive
          ? isDanger ? `${theme.error}20` : theme.bg.secondary
          : theme.bg.tertiary,
      color: disabled
        ? theme.text.tertiary
        : isDanger
          ? theme.error
          : isActive ? theme.text.primary : theme.text.secondary,
      cursor: disabled ? "not-allowed" : "pointer",
      transform: isActive ? "translateY(-1px)" : "none",
    };
  }, [disabled, variant, buttonHovered]);

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={style}
      onMouseEnter={() => setButtonHovered(true)}
      onMouseLeave={() => setButtonHovered(false)}
    >
      {children}
    </button>
  );
});

ActionButton.displayName = "ActionButton";

// ============================================================================
// Main Component
// ============================================================================

export const PlannedWidgetCard = React.memo<PlannedWidgetCardProps>(({
  widget,
  isSelected,
  canMoveUp,
  canMoveDown,
  onSelect,
  onMoveUp,
  onMoveDown,
  onRemove,
}) => {
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  const categoryMeta = CATEGORY_METADATA[widget.category];
  const statusColor = getStatusColor(widget.status);
  const statusLabel = getStatusLabel(widget.status);
  const isGenerating = widget.status === "generating";

  // Memoized event handlers
  const handleMouseEnter = useCallback(() => setIsHovered(true), []);
  const handleMouseLeave = useCallback(() => setIsHovered(false), []);
  const handleFocus = useCallback(() => setIsFocused(true), []);
  const handleBlur = useCallback(() => setIsFocused(false), []);

  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    switch (e.key) {
      case "Enter":
      case " ":
        e.preventDefault();
        onSelect();
        break;
      case "ArrowUp":
        if (canMoveUp && isSelected) {
          e.preventDefault();
          onMoveUp();
        }
        break;
      case "ArrowDown":
        if (canMoveDown && isSelected) {
          e.preventDefault();
          onMoveDown();
        }
        break;
      case "Delete":
      case "Backspace":
        if (isSelected && !isGenerating) {
          e.preventDefault();
          onRemove();
        }
        break;
    }
  }, [onSelect, onMoveUp, onMoveDown, onRemove, canMoveUp, canMoveDown, isSelected, isGenerating]);

  const handleMoveUp = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onMoveUp();
  }, [onMoveUp]);

  const handleMoveDown = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onMoveDown();
  }, [onMoveDown]);

  const handleRemove = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onRemove();
  }, [onRemove]);

  // Memoized styles
  const containerStyle = useMemo(() => ({
    ...STYLES.container,
    backgroundColor: isSelected
      ? theme.accentMuted
      : isHovered
        ? `${theme.accent}08`
        : theme.bg.secondary,
    border: `1px solid ${isSelected ? theme.accent : isHovered ? theme.border : theme.border}`,
    boxShadow: isHovered && !isSelected ? "0 2px 8px rgba(0,0,0,0.15)" : "none",
    transform: isHovered ? "translateY(-1px)" : "none",
    ...(isFocused ? STYLES.focusOutline : {}),
  }), [isSelected, isHovered, isFocused]);

  const statusBadgeStyle = useMemo(() => ({
    ...STYLES.statusBadge,
    backgroundColor: `${statusColor}20`,
    color: statusColor,
  }), [statusColor]);

  const orderNumberStyle = useMemo(() => ({
    ...STYLES.orderNumber,
    color: categoryMeta?.color || theme.text.secondary,
  }), [categoryMeta]);

  const actionsStyle = useMemo(() => ({
    ...STYLES.actions,
    borderTop: `1px solid ${theme.border}`,
  }), []);

  const generatingIndicatorStyle = useMemo(() => ({
    ...STYLES.generatingIndicator,
    backgroundColor: theme.warning,
  }), []);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={handleKeyDown}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onFocus={handleFocus}
      onBlur={handleBlur}
      style={containerStyle}
      aria-label={`Widget: ${widget.name}. Status: ${statusLabel}. ${isSelected ? "Selected." : "Press Enter to select."}`}
      aria-selected={isSelected}
      aria-describedby={`widget-desc-${widget.id}`}
    >
      {/* Header */}
      <div style={STYLES.header}>
        <span style={orderNumberStyle}>
          {widget.order + 1}.
        </span>
        <span style={STYLES.widgetName}>
          {widget.name}
        </span>
        <span style={statusBadgeStyle} aria-live="polite">
          {statusLabel}
        </span>
      </div>

      {/* Description */}
      <p id={`widget-desc-${widget.id}`} style={STYLES.description}>
        {widget.description}
      </p>

      {/* Ports */}
      <div style={STYLES.ports}>
        {widget.inputs.length > 0 && (
          <div>
            <span style={STYLES.portLabel}>In:</span>{" "}
            {widget.inputs.map(p => p.name).join(", ")}
          </div>
        )}
        {widget.outputs.length > 0 && (
          <div>
            <span style={STYLES.portLabel}>Out:</span>{" "}
            {widget.outputs.map(p => p.name).join(", ")}
          </div>
        )}
      </div>

      {/* Actions - visible when selected and not generating */}
      {isSelected && !isGenerating && (
        <div style={actionsStyle}>
          <ActionButton
            onClick={handleMoveUp}
            disabled={!canMoveUp}
            isHovered={isHovered}
          >
            Move Up
          </ActionButton>
          <ActionButton
            onClick={handleMoveDown}
            disabled={!canMoveDown}
            isHovered={isHovered}
          >
            Move Down
          </ActionButton>
          <div style={STYLES.spacer} />
          <ActionButton
            onClick={handleRemove}
            variant="danger"
            isHovered={isHovered}
          >
            Remove
          </ActionButton>
        </div>
      )}

      {/* Generating indicator */}
      {isGenerating && (
        <div
          style={generatingIndicatorStyle}
          aria-hidden="true"
        />
      )}
    </div>
  );
});

PlannedWidgetCard.displayName = "PlannedWidgetCard";

export default PlannedWidgetCard;
