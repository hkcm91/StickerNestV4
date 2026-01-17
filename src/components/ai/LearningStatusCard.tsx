/**
 * LearningStatusCard - Displays AI learning system status
 *
 * Shows a single stat card with icon, value, label, and optional trend indicator.
 * Used in the Overview section of the Learning Dashboard.
 */

import React from 'react';
import { SNIcon, type IconName } from '../../shared-ui/SNIcon';
import { learningStyles } from '../../pages/learning/learningStyles';

interface LearningStatusCardProps {
  /** Icon to display */
  icon: IconName;
  /** Main value (e.g., "95%", "127") */
  value: string | number;
  /** Label describing the value */
  label: string;
  /** Optional badge text (e.g., "Active", "Paused") */
  badge?: string;
  /** Trend indicator - positive number for up, negative for down */
  trend?: number;
  /** Trend period (e.g., "vs last week") */
  trendPeriod?: string;
  /** Whether this card represents an active/enabled feature */
  active?: boolean;
  /** Click handler */
  onClick?: () => void;
}

export function LearningStatusCard({
  icon,
  value,
  label,
  badge,
  trend,
  trendPeriod = 'vs last week',
  active = false,
  onClick,
}: LearningStatusCardProps) {
  const isPositiveTrend = trend !== undefined && trend > 0;
  const isNegativeTrend = trend !== undefined && trend < 0;

  return (
    <div
      style={{
        ...learningStyles.statCard,
        ...(active ? learningStyles.statCardActive : {}),
        cursor: onClick ? 'pointer' : 'default',
      }}
      onClick={onClick}
    >
      <div style={learningStyles.statHeader}>
        <div style={learningStyles.statIcon}>
          <SNIcon name={icon} size="sm" />
        </div>
        {badge && <span style={learningStyles.statBadge}>{badge}</span>}
      </div>

      <div style={learningStyles.statValue}>{value}</div>
      <div style={learningStyles.statLabel}>{label}</div>

      {trend !== undefined && (
        <div
          style={{
            ...learningStyles.statTrend,
            ...(isPositiveTrend ? learningStyles.statTrendUp : {}),
            ...(isNegativeTrend ? learningStyles.statTrendDown : {}),
          }}
        >
          <SNIcon
            name={isPositiveTrend ? 'up' : isNegativeTrend ? 'down' : 'minus'}
            size="xs"
          />
          <span>{Math.abs(trend)}% {trendPeriod}</span>
        </div>
      )}
    </div>
  );
}

export default LearningStatusCard;
