/**
 * TryThisPanel - Curated Experiments for Widget Lab
 *
 * A playful panel showing fun things users can try with one click.
 * Designed to make exploration feel like play, not work.
 */

import React, { useState, useCallback } from 'react';
import { theme } from '../../theme';
import type { TryThisExperiment, TryThisCategory } from './types';

// =============================================================================
// EXPERIMENT DEFINITIONS
// =============================================================================

export const EXPERIMENTS: TryThisExperiment[] = [
  // Easy experiments - perfect for beginners
  {
    id: 'click-counter',
    title: 'Make a Click Counter',
    description: 'A button that counts how many times you click it',
    icon: '👆',
    difficulty: 'easy',
    timeEstimate: 'Quick',
    tags: ['button', 'interactive', 'beginner'],
    execute: () => {}, // Will be wired up during integration
  },
  {
    id: 'color-display',
    title: 'Color Picker + Display',
    description: 'Pick a color and see it appear in a display',
    icon: '🎨',
    difficulty: 'easy',
    timeEstimate: 'Quick',
    tags: ['color', 'visual', 'beginner'],
    execute: () => {},
  },
  {
    id: 'simple-timer',
    title: 'Countdown Timer',
    description: 'A timer that counts down from 10 seconds',
    icon: '⏱️',
    difficulty: 'easy',
    timeEstimate: 'Quick',
    tags: ['timer', 'animation', 'beginner'],
    execute: () => {},
  },
  {
    id: 'hello-world',
    title: 'Hello World Button',
    description: 'Click a button, see "Hello World!" appear',
    icon: '👋',
    difficulty: 'easy',
    timeEstimate: 'Quick',
    tags: ['button', 'text', 'beginner'],
    execute: () => {},
  },

  // Medium experiments - a bit more interesting
  {
    id: 'button-timer-combo',
    title: 'Start/Stop Timer',
    description: 'A button that starts and stops a countdown',
    icon: '▶️',
    difficulty: 'medium',
    timeEstimate: '2 min',
    tags: ['button', 'timer', 'pipeline'],
    execute: () => {},
  },
  {
    id: 'color-mixer',
    title: 'RGB Color Mixer',
    description: 'Three sliders that mix to create any color',
    icon: '🌈',
    difficulty: 'medium',
    timeEstimate: '2 min',
    tags: ['color', 'slider', 'visual'],
    execute: () => {},
  },
  {
    id: 'progress-bar',
    title: 'Animated Progress Bar',
    description: 'A progress bar that fills up over time',
    icon: '📊',
    difficulty: 'medium',
    timeEstimate: '2 min',
    tags: ['animation', 'visual', 'timer'],
    execute: () => {},
  },
  {
    id: 'toggle-theme',
    title: 'Light/Dark Toggle',
    description: 'A switch that changes between light and dark mode',
    icon: '🌓',
    difficulty: 'medium',
    timeEstimate: '2 min',
    tags: ['toggle', 'theme', 'visual'],
    execute: () => {},
  },

  // Challenging experiments - for those ready to explore
  {
    id: 'multi-step-form',
    title: 'Multi-Step Form',
    description: 'A wizard-style form with next/back buttons',
    icon: '📝',
    difficulty: 'challenging',
    timeEstimate: '5 min',
    tags: ['form', 'navigation', 'advanced'],
    execute: () => {},
  },
  {
    id: 'data-dashboard',
    title: 'Mini Dashboard',
    description: 'Multiple stats that update together',
    icon: '📈',
    difficulty: 'challenging',
    timeEstimate: '5 min',
    tags: ['dashboard', 'data', 'advanced'],
    execute: () => {},
  },
  {
    id: 'notification-system',
    title: 'Toast Notifications',
    description: 'Pop-up messages triggered by buttons',
    icon: '🔔',
    difficulty: 'challenging',
    timeEstimate: '5 min',
    tags: ['notification', 'animation', 'advanced'],
    execute: () => {},
  },
];

export const CATEGORIES: TryThisCategory[] = [
  {
    id: 'getting-started',
    name: 'Getting Started',
    icon: '🚀',
    experiments: EXPERIMENTS.filter((e) => e.difficulty === 'easy'),
  },
  {
    id: 'fun-combinations',
    name: 'Fun Combinations',
    icon: '✨',
    experiments: EXPERIMENTS.filter((e) => e.difficulty === 'medium'),
  },
  {
    id: 'challenge-yourself',
    name: 'Challenge Yourself',
    icon: '🏆',
    experiments: EXPERIMENTS.filter((e) => e.difficulty === 'challenging'),
  },
];

// =============================================================================
// TRY THIS PANEL COMPONENT
// =============================================================================

export interface TryThisPanelProps {
  /** Callback when an experiment is selected */
  onSelectExperiment: (experiment: TryThisExperiment) => void;
  /** Completed experiment IDs for progress tracking */
  completedExperiments?: string[];
  /** Panel collapsed state */
  isCollapsed?: boolean;
  /** Toggle collapsed state */
  onToggleCollapsed?: () => void;
}

export const TryThisPanel: React.FC<TryThisPanelProps> = ({
  onSelectExperiment,
  completedExperiments = [],
  isCollapsed = false,
  onToggleCollapsed,
}) => {
  const [expandedCategory, setExpandedCategory] = useState<string | null>(
    'getting-started'
  );
  const [hoveredExperiment, setHoveredExperiment] = useState<string | null>(null);

  const handleCategoryToggle = useCallback((categoryId: string) => {
    setExpandedCategory((prev) => (prev === categoryId ? null : categoryId));
  }, []);

  if (isCollapsed) {
    return (
      <CollapsedTryThis
        completedCount={completedExperiments.length}
        totalCount={EXPERIMENTS.length}
        onExpand={onToggleCollapsed}
      />
    );
  }

  return (
    <div
      style={{
        background: theme.bg.secondary,
        borderRadius: 12,
        border: `1px solid ${theme.border}`,
        overflow: 'hidden',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '12px 16px',
          background: `linear-gradient(135deg, ${theme.accent}10, ${theme.accentPurple}10)`,
          borderBottom: `1px solid ${theme.border}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 18 }}>✨</span>
          <span
            style={{
              fontSize: 14,
              fontWeight: 600,
              color: theme.text.primary,
            }}
          >
            Try This!
          </span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <ProgressPill
            completed={completedExperiments.length}
            total={EXPERIMENTS.length}
          />
          {onToggleCollapsed && (
            <button
              onClick={onToggleCollapsed}
              style={{
                background: 'none',
                border: 'none',
                color: theme.text.tertiary,
                cursor: 'pointer',
                padding: 4,
                borderRadius: 4,
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <span style={{ fontSize: 12 }}>▼</span>
            </button>
          )}
        </div>
      </div>

      {/* Categories */}
      <div style={{ padding: 8 }}>
        {CATEGORIES.map((category) => (
          <CategorySection
            key={category.id}
            category={category}
            isExpanded={expandedCategory === category.id}
            onToggle={() => handleCategoryToggle(category.id)}
            onSelectExperiment={onSelectExperiment}
            completedExperiments={completedExperiments}
            hoveredExperiment={hoveredExperiment}
            onHoverExperiment={setHoveredExperiment}
          />
        ))}
      </div>

      {/* Footer hint */}
      <div
        style={{
          padding: '8px 16px 12px',
          borderTop: `1px solid ${theme.border}`,
          textAlign: 'center',
        }}
      >
        <span
          style={{
            fontSize: 11,
            color: theme.text.tertiary,
          }}
        >
          Click any experiment to try it instantly
        </span>
      </div>
    </div>
  );
};

// =============================================================================
// CATEGORY SECTION
// =============================================================================

interface CategorySectionProps {
  category: TryThisCategory;
  isExpanded: boolean;
  onToggle: () => void;
  onSelectExperiment: (experiment: TryThisExperiment) => void;
  completedExperiments: string[];
  hoveredExperiment: string | null;
  onHoverExperiment: (id: string | null) => void;
}

const CategorySection: React.FC<CategorySectionProps> = ({
  category,
  isExpanded,
  onToggle,
  onSelectExperiment,
  completedExperiments,
  hoveredExperiment,
  onHoverExperiment,
}) => {
  const completedInCategory = category.experiments.filter((e) =>
    completedExperiments.includes(e.id)
  ).length;

  return (
    <div style={{ marginBottom: 4 }}>
      {/* Category header */}
      <button
        onClick={onToggle}
        style={{
          width: '100%',
          padding: '8px 12px',
          background: isExpanded
            ? theme.bg.tertiary
            : 'transparent',
          border: 'none',
          borderRadius: 8,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          transition: 'background 0.15s ease',
        }}
      >
        <span style={{ fontSize: 16 }}>{category.icon}</span>
        <span
          style={{
            flex: 1,
            textAlign: 'left',
            fontSize: 13,
            fontWeight: 500,
            color: theme.text.primary,
          }}
        >
          {category.name}
        </span>
        <span
          style={{
            fontSize: 11,
            color: theme.text.tertiary,
          }}
        >
          {completedInCategory}/{category.experiments.length}
        </span>
        <span
          style={{
            fontSize: 10,
            color: theme.text.tertiary,
            transform: isExpanded ? 'rotate(180deg)' : 'rotate(0)',
            transition: 'transform 0.2s ease',
          }}
        >
          ▼
        </span>
      </button>

      {/* Experiments list */}
      {isExpanded && (
        <div
          style={{
            padding: '4px 0 4px 24px',
            animation: 'categoryExpand 0.2s ease',
          }}
        >
          {category.experiments.map((experiment) => (
            <ExperimentCard
              key={experiment.id}
              experiment={experiment}
              isCompleted={completedExperiments.includes(experiment.id)}
              isHovered={hoveredExperiment === experiment.id}
              onSelect={() => onSelectExperiment(experiment)}
              onHover={(hovering) =>
                onHoverExperiment(hovering ? experiment.id : null)
              }
            />
          ))}
        </div>
      )}

      <style>{`
        @keyframes categoryExpand {
          from {
            opacity: 0;
            transform: translateY(-8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
};

// =============================================================================
// EXPERIMENT CARD
// =============================================================================

interface ExperimentCardProps {
  experiment: TryThisExperiment;
  isCompleted: boolean;
  isHovered: boolean;
  onSelect: () => void;
  onHover: (hovering: boolean) => void;
}

const ExperimentCard: React.FC<ExperimentCardProps> = ({
  experiment,
  isCompleted,
  isHovered,
  onSelect,
  onHover,
}) => {
  return (
    <button
      onClick={onSelect}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      style={{
        width: '100%',
        padding: '10px 12px',
        marginBottom: 4,
        background: isHovered
          ? theme.bg.tertiary
          : 'transparent',
        border: `1px solid ${
          isHovered ? theme.accent : 'transparent'
        }`,
        borderRadius: 8,
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'flex-start',
        gap: 10,
        textAlign: 'left',
        transition: 'all 0.15s ease',
        opacity: isCompleted ? 0.6 : 1,
      }}
    >
      {/* Icon */}
      <span
        style={{
          fontSize: 20,
          lineHeight: 1,
          transform: isHovered ? 'scale(1.1)' : 'scale(1)',
          transition: 'transform 0.15s ease',
        }}
      >
        {experiment.icon}
      </span>

      {/* Content */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <span
            style={{
              fontSize: 13,
              fontWeight: 500,
              color: theme.text.primary,
            }}
          >
            {experiment.title}
          </span>
          {isCompleted && (
            <span style={{ fontSize: 12, color: theme.success }}>
              ✓
            </span>
          )}
        </div>
        <p
          style={{
            margin: '2px 0 0',
            fontSize: 11,
            color: theme.text.secondary,
            lineHeight: 1.4,
          }}
        >
          {experiment.description}
        </p>
      </div>

      {/* Time estimate */}
      <span
        style={{
          fontSize: 10,
          color: theme.text.tertiary,
          whiteSpace: 'nowrap',
        }}
      >
        {experiment.timeEstimate}
      </span>
    </button>
  );
};

// =============================================================================
// PROGRESS PILL
// =============================================================================

interface ProgressPillProps {
  completed: number;
  total: number;
}

const ProgressPill: React.FC<ProgressPillProps> = ({ completed, total }) => {
  const percentage = total > 0 ? (completed / total) * 100 : 0;

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        padding: '2px 8px',
        background: theme.bg.tertiary,
        borderRadius: 12,
      }}
    >
      <div
        style={{
          width: 40,
          height: 4,
          background: theme.border,
          borderRadius: 2,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${percentage}%`,
            height: '100%',
            background: theme.accent,
            transition: 'width 0.3s ease',
          }}
        />
      </div>
      <span
        style={{
          fontSize: 10,
          color: theme.text.tertiary,
          fontWeight: 500,
        }}
      >
        {completed}/{total}
      </span>
    </div>
  );
};

// =============================================================================
// COLLAPSED STATE
// =============================================================================

interface CollapsedTryThisProps {
  completedCount: number;
  totalCount: number;
  onExpand?: () => void;
}

const CollapsedTryThis: React.FC<CollapsedTryThisProps> = ({
  completedCount,
  totalCount,
  onExpand,
}) => {
  return (
    <button
      onClick={onExpand}
      style={{
        width: '100%',
        padding: '12px 16px',
        background: theme.bg.secondary,
        border: `1px solid ${theme.border}`,
        borderRadius: 12,
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        transition: 'all 0.15s ease',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 18 }}>✨</span>
        <span
          style={{
            fontSize: 14,
            fontWeight: 500,
            color: theme.text.primary,
          }}
        >
          Try This!
        </span>
      </div>
      <ProgressPill completed={completedCount} total={totalCount} />
    </button>
  );
};

// =============================================================================
// FLOATING TRY THIS BUTTON
// =============================================================================

interface FloatingTryThisButtonProps {
  onClick: () => void;
}

export const FloatingTryThisButton: React.FC<FloatingTryThisButtonProps> = ({
  onClick,
}) => {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      style={{
        position: 'fixed',
        bottom: 80,
        right: 24,
        padding: '10px 16px',
        background: theme.accent,
        color: '#fff',
        border: 'none',
        borderRadius: 20,
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.4)',
        transform: isHovered ? 'scale(1.05)' : 'scale(1)',
        transition: 'all 0.2s ease',
        zIndex: 900,
      }}
    >
      <span style={{ fontSize: 16 }}>✨</span>
      <span style={{ fontSize: 13, fontWeight: 500 }}>Try Something Fun</span>
    </button>
  );
};

// Note: EXPERIMENTS and CATEGORIES are already exported at their declaration
