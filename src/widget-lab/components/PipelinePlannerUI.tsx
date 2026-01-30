/**
 * PipelinePlannerUI
 * Main UI for viewing and managing AI-generated pipeline plans.
 *
 * Features:
 * - Loading, error, and empty states
 * - Keyboard navigation (arrow keys to navigate widgets)
 * - Progress highlight animation
 * - Memoized callbacks for performance
 */

import React, { useCallback, useEffect, useRef, useState, useMemo } from "react";
import type { PipelinePlan, PlannedWidget } from "../../types/widgetLab";
import { theme } from "../theme";
import { PlannedWidgetCard } from "./PlannedWidgetCard";
import { PlannedConnectionLine } from "./PlannedConnectionLine";
import { PipelineProgress } from "./PipelineProgress";
import { SNIcon } from "../../shared-ui/SNIcon";

// ============================================
// Types
// ============================================

interface PipelinePlannerUIProps {
  plan: PipelinePlan;
  selectedWidgetId: string | null;
  progress: { current: number; total: number; percent: number };
  currentGeneratingWidget: PlannedWidget | null;
  onSelectWidget: (tempId: string | null) => void;
  onMoveWidgetUp: (tempId: string) => void;
  onMoveWidgetDown: (tempId: string) => void;
  onRemoveWidget: (tempId: string) => void;
  onApprove: () => void;
  onCancel: () => void;
  canMoveUp: (tempId: string) => boolean;
  canMoveDown: (tempId: string) => boolean;
  isLoading?: boolean;
  error?: string | null;
}

// ============================================
// Style Constants
// ============================================

const STYLES = {
  container: {
    display: "flex",
    flexDirection: "column",
    gap: 16,
    padding: 16,
  } as const,

  header: {
    wrapper: {} as const,
    titleRow: {
      display: "flex",
      alignItems: "center",
      gap: 8,
      marginBottom: 8,
    } as const,
    title: {
      margin: 0,
      color: theme.text.primary,
      fontSize: 16,
    } as const,
    explanation: {
      margin: 0,
      fontSize: 12,
      color: theme.text.secondary,
      lineHeight: 1.5,
    } as const,
  },

  complexityBadge: {
    fontSize: 10,
    padding: "2px 8px",
    borderRadius: 4,
    textTransform: "capitalize",
  } as const,

  widgetList: {
    wrapper: {
      display: "flex",
      flexDirection: "column",
      gap: 8,
    } as const,
    title: {
      margin: "0 0 4px 0",
      color: theme.text.secondary,
      fontSize: 12,
      fontWeight: 500,
    } as const,
  },

  connections: {
    wrapper: {} as const,
    title: {
      margin: "0 0 8px 0",
      color: theme.text.secondary,
      fontSize: 12,
      fontWeight: 500,
    } as const,
    list: {
      display: "flex",
      flexDirection: "column",
      gap: 4,
    } as const,
  },

  actions: {
    wrapper: {
      display: "flex",
      gap: 8,
      marginTop: 8,
    } as const,
    approveButton: {
      flex: 1,
      padding: "10px 16px",
      backgroundColor: theme.accent,
      color: "white",
      border: "none",
      borderRadius: 6,
      fontSize: 13,
      fontWeight: 500,
      cursor: "pointer",
    } as const,
    cancelButton: {
      padding: "10px 16px",
      backgroundColor: "transparent",
      color: theme.text.secondary,
      border: `1px solid ${theme.border}`,
      borderRadius: 6,
      fontSize: 13,
      cursor: "pointer",
    } as const,
  },

  // State displays
  stateContainer: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
    gap: 12,
    minHeight: 150,
  } as const,
  loadingState: {
    color: theme.text.secondary,
    fontSize: 13,
  } as const,
  errorState: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 8,
    padding: 24,
    backgroundColor: `${theme.error}10`,
    borderRadius: 8,
    border: `1px solid ${theme.error}30`,
  } as const,
  errorText: {
    margin: 0,
    color: theme.error,
    fontSize: 13,
    textAlign: "center",
  } as const,
  emptyState: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 8,
    padding: 32,
    color: theme.text.tertiary,
  } as const,
  emptyText: {
    margin: 0,
    fontSize: 13,
  } as const,

  // Animation highlight
  highlightedWidget: {
    animation: "pipelineHighlight 0.6s ease-out",
  } as const,
} as const;

const complexityColors = {
  simple: theme.success,
  moderate: theme.warning,
  complex: theme.accentPurple,
};

// ============================================
// Inject Keyframes
// ============================================

if (typeof document !== "undefined") {
  const styleId = "pipeline-planner-animations";
  if (!document.getElementById(styleId)) {
    const style = document.createElement("style");
    style.id = styleId;
    style.textContent = `
      @keyframes pipelineHighlight {
        0% {
          box-shadow: 0 0 0 0 ${theme.accent}60;
          transform: scale(1);
        }
        50% {
          box-shadow: 0 0 12px 4px ${theme.accent}40;
          transform: scale(1.01);
        }
        100% {
          box-shadow: 0 0 0 0 ${theme.accent}00;
          transform: scale(1);
        }
      }
      .pipeline-widget-highlight {
        animation: pipelineHighlight 0.6s ease-out;
      }
    `;
    document.head.appendChild(style);
  }
}

// ============================================
// Component
// ============================================

export const PipelinePlannerUI: React.FC<PipelinePlannerUIProps> = ({
  plan,
  selectedWidgetId,
  progress,
  currentGeneratingWidget,
  onSelectWidget,
  onMoveWidgetUp,
  onMoveWidgetDown,
  onRemoveWidget,
  onApprove,
  onCancel,
  canMoveUp,
  canMoveDown,
  isLoading = false,
  error = null,
}) => {
  const isGenerating = plan.status === "generating";
  const isReview = plan.status === "review";

  // Track previous generating widget for animation
  const [highlightedWidgetId, setHighlightedWidgetId] = useState<string | null>(null);
  const prevGeneratingWidgetRef = useRef<string | null>(null);

  // Container ref for keyboard navigation
  const containerRef = useRef<HTMLDivElement>(null);

  // Memoize widget map
  const widgetMap = useMemo(
    () => new Map(plan.widgets.map((w) => [w.tempId, w])),
    [plan.widgets]
  );

  // Memoize sorted widgets
  const sortedWidgets = useMemo(
    () => [...plan.widgets].sort((a, b) => a.order - b.order),
    [plan.widgets]
  );

  // ============================================
  // Memoized Callbacks
  // ============================================

  const handleWidgetSelect = useCallback(
    (widgetId: string) => {
      onSelectWidget(widgetId);
    },
    [onSelectWidget]
  );

  const handleMoveUp = useCallback(
    (widgetId: string) => {
      onMoveWidgetUp(widgetId);
    },
    [onMoveWidgetUp]
  );

  const handleMoveDown = useCallback(
    (widgetId: string) => {
      onMoveWidgetDown(widgetId);
    },
    [onMoveWidgetDown]
  );

  const handleRemove = useCallback(
    (widgetId: string) => {
      onRemoveWidget(widgetId);
    },
    [onRemoveWidget]
  );

  const handleApprove = useCallback(() => {
    onApprove();
  }, [onApprove]);

  const handleCancel = useCallback(() => {
    onCancel();
  }, [onCancel]);

  // ============================================
  // Animation Effect for Progress Updates
  // ============================================

  useEffect(() => {
    const currentId = currentGeneratingWidget?.tempId || null;

    if (currentId && currentId !== prevGeneratingWidgetRef.current) {
      setHighlightedWidgetId(currentId);

      // Clear highlight after animation
      const timer = setTimeout(() => {
        setHighlightedWidgetId(null);
      }, 600);

      return () => clearTimeout(timer);
    }

    prevGeneratingWidgetRef.current = currentId;
  }, [currentGeneratingWidget]);

  // ============================================
  // Keyboard Navigation
  // ============================================

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (sortedWidgets.length === 0) return;

      const currentIndex = selectedWidgetId
        ? sortedWidgets.findIndex((w) => w.tempId === selectedWidgetId)
        : -1;

      switch (e.key) {
        case "ArrowDown":
        case "j": {
          e.preventDefault();
          const nextIndex =
            currentIndex < sortedWidgets.length - 1 ? currentIndex + 1 : 0;
          onSelectWidget(sortedWidgets[nextIndex].tempId);
          break;
        }
        case "ArrowUp":
        case "k": {
          e.preventDefault();
          const prevIndex =
            currentIndex > 0 ? currentIndex - 1 : sortedWidgets.length - 1;
          onSelectWidget(sortedWidgets[prevIndex].tempId);
          break;
        }
        case "Escape": {
          e.preventDefault();
          onSelectWidget(null);
          break;
        }
        case "Delete":
        case "Backspace": {
          if (selectedWidgetId && isReview) {
            e.preventDefault();
            onRemoveWidget(selectedWidgetId);
          }
          break;
        }
        case "Enter":
        case " ": {
          if (!selectedWidgetId && sortedWidgets.length > 0) {
            e.preventDefault();
            onSelectWidget(sortedWidgets[0].tempId);
          }
          break;
        }
      }
    },
    [sortedWidgets, selectedWidgetId, onSelectWidget, onRemoveWidget, isReview]
  );

  // ============================================
  // Render: Loading State
  // ============================================

  if (isLoading) {
    return (
      <div style={STYLES.container}>
        <div style={STYLES.stateContainer}>
          <SNIcon name="loading" size={32} spin style={{ color: theme.accent }} />
          <span style={STYLES.loadingState}>Loading pipeline...</span>
        </div>
      </div>
    );
  }

  // ============================================
  // Render: Error State
  // ============================================

  if (error) {
    return (
      <div style={STYLES.container}>
        <div style={STYLES.errorState}>
          <SNIcon name="alertCircle" size={24} style={{ color: theme.error }} />
          <p style={STYLES.errorText}>{error}</p>
        </div>
      </div>
    );
  }

  // ============================================
  // Render: Empty State
  // ============================================

  if (plan.widgets.length === 0) {
    return (
      <div style={STYLES.container}>
        <div style={STYLES.emptyState}>
          <SNIcon name="package" size={32} style={{ color: theme.text.tertiary }} />
          <p style={STYLES.emptyText}>No widgets in pipeline yet</p>
        </div>
      </div>
    );
  }

  // ============================================
  // Render: Main Content
  // ============================================

  return (
    <div
      ref={containerRef}
      style={STYLES.container}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      role="region"
      aria-label="Pipeline planner"
    >
      {/* Header */}
      <div style={STYLES.header.wrapper}>
        <div style={STYLES.header.titleRow}>
          <h3 style={STYLES.header.title}>Pipeline Plan</h3>
          <span
            style={{
              ...STYLES.complexityBadge,
              backgroundColor: `${complexityColors[plan.complexity]}20`,
              color: complexityColors[plan.complexity],
            }}
          >
            {plan.complexity}
          </span>
        </div>
        <p style={STYLES.header.explanation}>{plan.explanation}</p>
      </div>

      {/* Progress */}
      {(isGenerating || plan.status === "confirmed") && (
        <PipelineProgress
          current={progress.current}
          total={progress.total}
          percent={progress.percent}
          currentWidgetName={currentGeneratingWidget?.name}
          status={plan.status}
        />
      )}

      {/* Widget list */}
      <div
        style={STYLES.widgetList.wrapper}
        role="list"
        aria-label="Pipeline widgets"
      >
        <h4 style={STYLES.widgetList.title}>Widgets ({plan.widgets.length})</h4>
        {sortedWidgets.map((widget, index) => (
          <div
            key={widget.tempId}
            className={
              highlightedWidgetId === widget.tempId
                ? "pipeline-widget-highlight"
                : ""
            }
            role="listitem"
            aria-posinset={index + 1}
            aria-setsize={sortedWidgets.length}
          >
            <PlannedWidgetCard
              widget={widget}
              isSelected={selectedWidgetId === widget.tempId}
              canMoveUp={canMoveUp(widget.tempId)}
              canMoveDown={canMoveDown(widget.tempId)}
              onSelect={() => handleWidgetSelect(widget.tempId)}
              onMoveUp={() => handleMoveUp(widget.tempId)}
              onMoveDown={() => handleMoveDown(widget.tempId)}
              onRemove={() => handleRemove(widget.tempId)}
            />
          </div>
        ))}
      </div>

      {/* Connections */}
      {plan.connections.length > 0 && (
        <div style={STYLES.connections.wrapper}>
          <h4 style={STYLES.connections.title}>
            Connections ({plan.connections.length})
          </h4>
          <div style={STYLES.connections.list}>
            {plan.connections.map((conn, idx) => (
              <PlannedConnectionLine
                key={idx}
                connection={conn}
                fromWidgetName={widgetMap.get(conn.fromWidget)?.name || "Unknown"}
                toWidgetName={widgetMap.get(conn.toWidget)?.name || "Unknown"}
                isHighlighted={
                  selectedWidgetId === conn.fromWidget ||
                  selectedWidgetId === conn.toWidget
                }
              />
            ))}
          </div>
        </div>
      )}

      {/* Actions */}
      {isReview && (
        <div style={STYLES.actions.wrapper}>
          <button onClick={handleApprove} style={STYLES.actions.approveButton}>
            Approve & Generate
          </button>
          <button onClick={handleCancel} style={STYLES.actions.cancelButton}>
            Cancel
          </button>
        </div>
      )}
    </div>
  );
};

export default PipelinePlannerUI;
