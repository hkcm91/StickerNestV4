/**
 * SkillsSection - Learning Dashboard Skills Overview
 *
 * Displays AI tool proficiency levels and practice recommendations.
 */

import React from 'react';
import { SNIcon } from '../../../shared-ui/SNIcon';
import { SkillProgressBar } from '../../../components/ai';
import { learningStyles } from '../learningStyles';
import type { SkillProficiency } from '../../../services/learning/types';

interface SkillsSectionProps {
  skills: SkillProficiency[];
  recommendations: string[];
  isLoading?: boolean;
}

export function SkillsSection({
  skills,
  recommendations,
  isLoading = false,
}: SkillsSectionProps) {
  if (isLoading) {
    return (
      <div style={learningStyles.panel}>
        <h2 style={learningStyles.panelTitle}>Skills</h2>
        <p style={learningStyles.panelDescription}>Loading skill data...</p>
      </div>
    );
  }

  // Group skills by category
  const skillsByCategory = skills.reduce((acc, skill) => {
    const category = skill.category || 'General';
    if (!acc[category]) acc[category] = [];
    acc[category].push(skill);
    return acc;
  }, {} as Record<string, SkillProficiency[]>);

  // Sort skills within each category by proficiency (highest first)
  Object.values(skillsByCategory).forEach(categorySkills => {
    categorySkills.sort((a, b) => b.proficiency - a.proficiency);
  });

  return (
    <div style={learningStyles.panel}>
      <h2 style={learningStyles.panelTitle}>Skills</h2>
      <p style={learningStyles.panelDescription}>
        Track AI proficiency across different tools and capabilities.
      </p>

      {/* Skills by Category */}
      {Object.entries(skillsByCategory).map(([category, categorySkills]) => (
        <div key={category} style={learningStyles.section}>
          <h3 style={learningStyles.sectionTitle}>
            <SNIcon name="widget" size="sm" />
            {category}
          </h3>

          <div style={learningStyles.progressContainer}>
            {categorySkills.map((skill) => (
              <SkillProgressBar
                key={skill.name}
                name={skill.name}
                proficiency={skill.proficiency}
                practiceCount={skill.practiceCount}
                lastPracticed={skill.lastPracticed}
              />
            ))}
          </div>
        </div>
      ))}

      {/* Practice Recommendations */}
      {recommendations.length > 0 && (
        <div style={{ ...learningStyles.section, borderBottom: 'none' }}>
          <div style={learningStyles.insightsPanel}>
            <h3 style={learningStyles.insightsTitle}>
              <SNIcon name="sparkles" size="sm" />
              Practice Recommendations
            </h3>
            <div style={learningStyles.insightsList}>
              {recommendations.map((rec, index) => (
                <div key={index} style={learningStyles.insightItem}>
                  <span style={learningStyles.insightBullet}>
                    <SNIcon name="arrowRight" size="xs" />
                  </span>
                  <span>{rec}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Empty State */}
      {skills.length === 0 && (
        <div style={learningStyles.emptyState}>
          <div style={learningStyles.emptyIcon}>
            <SNIcon name="widget" size="lg" />
          </div>
          <h3 style={learningStyles.emptyTitle}>No Skills Data Yet</h3>
          <p style={learningStyles.emptyDescription}>
            Use AI tools to start building proficiency.
            Skills are tracked automatically based on usage and feedback.
          </p>
        </div>
      )}
    </div>
  );
}

export default SkillsSection;
