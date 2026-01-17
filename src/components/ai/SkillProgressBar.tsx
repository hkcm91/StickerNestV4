/**
 * SkillProgressBar - Displays AI proficiency level for a skill
 *
 * Shows a skill name with a progress bar indicating proficiency level.
 * Used in the Skills section of the Learning Dashboard.
 */

import React from 'react';
import { SNIcon, type IconName } from '../../shared-ui/SNIcon';
import { learningStyles } from '../../pages/learning/learningStyles';

interface SkillProgressBarProps {
  /** Skill name */
  name: string;
  /** Proficiency level (0-100) */
  proficiency: number;
  /** Optional icon */
  icon?: IconName;
  /** Number of practice sessions */
  practiceCount?: number;
  /** Last practiced timestamp */
  lastPracticed?: string;
}

export function SkillProgressBar({
  name,
  proficiency,
  icon,
  practiceCount,
  lastPracticed,
}: SkillProgressBarProps) {
  // Get color based on proficiency level
  const getBarColor = () => {
    if (proficiency >= 80) return 'linear-gradient(90deg, #10b981 0%, #34d399 100%)';
    if (proficiency >= 50) return 'linear-gradient(90deg, #f59e0b 0%, #fbbf24 100%)';
    return 'linear-gradient(90deg, #ef4444 0%, #f87171 100%)';
  };

  // Get proficiency label
  const getProficiencyLabel = () => {
    if (proficiency >= 90) return 'Expert';
    if (proficiency >= 75) return 'Advanced';
    if (proficiency >= 50) return 'Intermediate';
    if (proficiency >= 25) return 'Learning';
    return 'Beginner';
  };

  return (
    <div style={learningStyles.progressItem}>
      <div style={learningStyles.progressHeader}>
        <span style={learningStyles.progressLabel}>
          {icon && <SNIcon name={icon} size="xs" />}
          {name}
        </span>
        <span style={learningStyles.progressValue}>
          {proficiency}% • {getProficiencyLabel()}
        </span>
      </div>

      <div style={learningStyles.progressTrack}>
        <div
          style={{
            ...learningStyles.progressFill,
            width: `${Math.min(100, Math.max(0, proficiency))}%`,
            background: getBarColor(),
          }}
        />
      </div>

      {(practiceCount !== undefined || lastPracticed) && (
        <div style={{ display: 'flex', gap: 16, fontSize: 12, color: '#64748b' }}>
          {practiceCount !== undefined && (
            <span>{practiceCount} practice sessions</span>
          )}
          {lastPracticed && (
            <span>Last practiced: {lastPracticed}</span>
          )}
        </div>
      )}
    </div>
  );
}

export default SkillProgressBar;
