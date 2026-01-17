/**
 * FeedbackSection - Learning Dashboard Feedback History
 *
 * Displays feedback history, rating distribution, and inline feedback widget.
 */

import React from 'react';
import { SNIcon } from '../../../shared-ui/SNIcon';
import { FeedbackWidget } from '../../../components/ai';
import { learningStyles } from '../learningStyles';
import type { FeedbackEntry, FeedbackTrends } from '../../../services/learning/types';

interface FeedbackSectionProps {
  feedbackHistory: FeedbackEntry[];
  trends: FeedbackTrends | null;
  onSubmitFeedback?: (rating: number, comment?: string) => void;
  isLoading?: boolean;
}

export function FeedbackSection({
  feedbackHistory,
  trends,
  onSubmitFeedback,
  isLoading = false,
}: FeedbackSectionProps) {
  const formatTime = (timestamp: string | number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString();
  };

  if (isLoading) {
    return (
      <div style={learningStyles.panel}>
        <h2 style={learningStyles.panelTitle}>Feedback</h2>
        <p style={learningStyles.panelDescription}>Loading feedback data...</p>
      </div>
    );
  }

  return (
    <div style={learningStyles.panel}>
      <h2 style={learningStyles.panelTitle}>Feedback</h2>
      <p style={learningStyles.panelDescription}>
        Review feedback history and contribute to AI improvement.
      </p>

      {/* Rating Distribution Chart */}
      {trends && (
        <div style={learningStyles.section}>
          <h3 style={learningStyles.sectionTitle}>
            <SNIcon name="star" size="sm" />
            Rating Distribution
          </h3>

          <div style={learningStyles.chartContainer}>
            <div style={learningStyles.barChart}>
              {[5, 4, 3, 2, 1].map((star) => {
                const count = trends.distribution?.[star] ?? 0;
                const total = Object.values(trends.distribution ?? {}).reduce((a, b) => a + b, 0);
                const percentage = total > 0 ? (count / total) * 100 : 0;

                return (
                  <div key={star} style={learningStyles.barWrapper}>
                    <span style={learningStyles.barValue}>{count}</span>
                    <div
                      style={{
                        ...learningStyles.bar,
                        height: `${Math.max(4, percentage)}%`,
                      }}
                    />
                    <span style={learningStyles.barLabel}>{star}★</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Trends Summary */}
          <div style={{ display: 'flex', gap: 24, marginTop: 16 }}>
            <div>
              <span style={{ fontSize: 24, fontWeight: 700, color: '#f1f5f9' }}>
                {trends.averageRating?.toFixed(1) ?? '0.0'}
              </span>
              <span style={{ fontSize: 14, color: '#94a3b8', marginLeft: 8 }}>avg rating</span>
            </div>
            {trends.trendDirection && (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                color: trends.trendDirection === 'up' ? '#4ade80' : '#f87171',
              }}>
                <SNIcon name={trends.trendDirection === 'up' ? 'up' : 'down'} size="sm" />
                <span style={{ fontSize: 14 }}>
                  {trends.trendDirection === 'up' ? 'Improving' : 'Declining'}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Submit Feedback */}
      <div style={learningStyles.section}>
        <h3 style={learningStyles.sectionTitle}>
          <SNIcon name="messageCircle" size="sm" />
          Rate Recent AI Generation
        </h3>
        <FeedbackWidget
          feedbackType="general"
          showTextInput
          textPlaceholder="What could the AI do better?"
          onSubmit={onSubmitFeedback}
        />
      </div>

      {/* Feedback History */}
      <div style={{ ...learningStyles.section, borderBottom: 'none' }}>
        <h3 style={learningStyles.sectionTitle}>
          <SNIcon name="clock" size="sm" />
          Recent Feedback
        </h3>

        {feedbackHistory.length > 0 ? (
          <div style={learningStyles.feedbackList}>
            {feedbackHistory.slice(0, 10).map((entry, index) => (
              <div key={entry.id || index} style={learningStyles.feedbackItem}>
                <div style={learningStyles.feedbackHeader}>
                  <span style={learningStyles.feedbackType}>{entry.type}</span>
                  <span style={learningStyles.feedbackTime}>
                    {formatTime(entry.timestamp)}
                  </span>
                </div>
                <div style={learningStyles.feedbackRating}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <span
                      key={star}
                      style={{
                        color: star <= entry.rating ? '#fbbf24' : '#374151',
                      }}
                    >
                      <SNIcon name="star" size="xs" />
                    </span>
                  ))}
                </div>
                {entry.comment && (
                  <div style={{ ...learningStyles.feedbackContent, marginTop: 8 }}>
                    "{entry.comment}"
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div style={learningStyles.emptyState}>
            <div style={learningStyles.emptyIcon}>
              <SNIcon name="messageCircle" size="lg" />
            </div>
            <h3 style={learningStyles.emptyTitle}>No Feedback Yet</h3>
            <p style={learningStyles.emptyDescription}>
              Rate AI-generated content to help improve the system.
              Your feedback directly impacts AI quality.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default FeedbackSection;
