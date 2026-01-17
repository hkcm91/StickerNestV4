/**
 * OverviewSection - Learning Dashboard Overview
 *
 * Displays AI learning system status cards and insights.
 */

import React from 'react';
import { SNIcon } from '../../../shared-ui/SNIcon';
import { LearningStatusCard } from '../../../components/ai';
import { learningStyles } from '../learningStyles';
import type { LearningStatus } from '../../../services/learning/types';

interface OverviewSectionProps {
  status: LearningStatus | null;
  insights: string[];
  isLoading?: boolean;
}

export function OverviewSection({
  status,
  insights,
  isLoading = false,
}: OverviewSectionProps) {
  if (isLoading) {
    return (
      <div style={learningStyles.panel}>
        <h2 style={learningStyles.panelTitle}>Overview</h2>
        <p style={learningStyles.panelDescription}>Loading AI learning status...</p>
        <div style={learningStyles.statsGrid}>
          {[1, 2, 3].map((i) => (
            <div key={i} style={{
              ...learningStyles.statCard,
              opacity: 0.5,
              animation: 'pulse 1.5s ease-in-out infinite',
            }}>
              <div style={{ ...learningStyles.statIcon, opacity: 0.3 }} />
              <div style={{ height: 28, background: 'rgba(255,255,255,0.1)', borderRadius: 4 }} />
              <div style={{ height: 14, width: '60%', background: 'rgba(255,255,255,0.05)', borderRadius: 4 }} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const selfRefineActive = status?.selfRefineEnabled ?? false;
  const feedbackActive = status?.feedbackEnabled ?? false;
  const practiceActive = status?.practiceEnabled ?? false;

  return (
    <div style={learningStyles.panel}>
      <h2 style={learningStyles.panelTitle}>Overview</h2>
      <p style={learningStyles.panelDescription}>
        Monitor your AI's learning progress and self-improvement systems.
      </p>

      {/* Status Cards */}
      <div style={learningStyles.statsGrid}>
        <LearningStatusCard
          icon="sparkles"
          value={status?.selfRefineScore ?? 0}
          label="Self-Refinement Score"
          badge={selfRefineActive ? 'Active' : 'Paused'}
          active={selfRefineActive}
          trend={status?.selfRefineTrend}
        />

        <LearningStatusCard
          icon="star"
          value={status?.totalFeedback ?? 0}
          label="Feedback Collected"
          badge={feedbackActive ? 'Active' : 'Paused'}
          active={feedbackActive}
          trend={status?.feedbackTrend}
        />

        <LearningStatusCard
          icon="widget"
          value={status?.practiceCount ?? 0}
          label="Practice Sessions"
          badge={practiceActive ? 'Active' : 'Paused'}
          active={practiceActive}
          trend={status?.practiceTrend}
        />
      </div>

      {/* Additional Stats Row */}
      {status && (
        <div style={{ ...learningStyles.statsGrid, gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
          <LearningStatusCard
            icon="check"
            value={`${status.accuracyRate ?? 0}%`}
            label="Accuracy Rate"
          />
          <LearningStatusCard
            icon="clock"
            value={status.avgResponseTime ?? '0ms'}
            label="Avg Response Time"
          />
          <LearningStatusCard
            icon="layers"
            value={status.skillsLearned ?? 0}
            label="Skills Learned"
          />
        </div>
      )}

      {/* Insights Panel */}
      {insights.length > 0 && (
        <div style={{ ...learningStyles.section, borderBottom: 'none' }}>
          <div style={learningStyles.insightsPanel}>
            <h3 style={learningStyles.insightsTitle}>
              <SNIcon name="sparkles" size="sm" />
              AI Insights
            </h3>
            <div style={learningStyles.insightsList}>
              {insights.map((insight, index) => (
                <div key={index} style={learningStyles.insightItem}>
                  <span style={learningStyles.insightBullet}>
                    <SNIcon name="check" size="xs" />
                  </span>
                  <span>{insight}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* No Data State */}
      {!status && (
        <div style={learningStyles.emptyState}>
          <div style={learningStyles.emptyIcon}>
            <SNIcon name="sparkles" size="lg" />
          </div>
          <h3 style={learningStyles.emptyTitle}>No Learning Data Yet</h3>
          <p style={learningStyles.emptyDescription}>
            Start using AI features to see learning metrics and insights here.
            The AI will improve based on your feedback and usage patterns.
          </p>
        </div>
      )}
    </div>
  );
}

export default OverviewSection;
