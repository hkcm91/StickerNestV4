/**
 * Shared styles for Learning Dashboard components
 * Follows the SettingsPage pattern with AI-specific accents
 */

import type { CSSProperties } from 'react';

// AI accent color (green/teal for AI/learning theme)
const AI_ACCENT = '#10b981';
const AI_ACCENT_LIGHT = 'rgba(16, 185, 129, 0.1)';
const AI_ACCENT_MEDIUM = 'rgba(16, 185, 129, 0.2)';

export const learningStyles: Record<string, CSSProperties> = {
  // Layout
  container: {
    minHeight: '100vh',
    background: 'linear-gradient(135deg, #0f0f19 0%, #1a1a2e 100%)',
    display: 'flex',
    flexDirection: 'column',
  },
  content: {
    display: 'flex',
    flex: 1,
  },
  sidebar: {
    width: 260,
    padding: 20,
    borderRight: '1px solid rgba(16, 185, 129, 0.1)',
    background: 'rgba(15, 15, 25, 0.4)',
    display: 'flex',
    flexDirection: 'column',
  },
  main: {
    flex: 1,
    padding: 32,
    overflowY: 'auto',
    maxWidth: 1200,
  },

  // Navigation tabs
  tabList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  tabButton: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '12px 14px',
    background: 'transparent',
    border: 'none',
    borderRadius: 8,
    color: '#94a3b8',
    fontSize: 14,
    cursor: 'pointer',
    textAlign: 'left',
    transition: 'all 0.2s ease',
  },
  tabButtonActive: {
    background: AI_ACCENT_LIGHT,
    color: AI_ACCENT,
  },

  // Panel
  panel: {
    maxWidth: 900,
  },
  panelTitle: {
    fontSize: 24,
    fontWeight: 700,
    color: '#f1f5f9',
    margin: '0 0 8px',
  },
  panelDescription: {
    fontSize: 14,
    color: '#94a3b8',
    margin: '0 0 32px',
  },

  // Section
  section: {
    marginBottom: 32,
    paddingBottom: 32,
    borderBottom: '1px solid rgba(16, 185, 129, 0.1)',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 600,
    color: '#f1f5f9',
    margin: '0 0 16px',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },

  // Stats Grid
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
    gap: 20,
    marginBottom: 32,
  },
  statCard: {
    padding: 20,
    background: 'rgba(30, 30, 46, 0.6)',
    borderRadius: 12,
    border: '1px solid rgba(16, 185, 129, 0.1)',
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  statCardActive: {
    borderColor: AI_ACCENT,
    background: AI_ACCENT_LIGHT,
  },
  statHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statIcon: {
    width: 36,
    height: 36,
    borderRadius: 8,
    background: AI_ACCENT_LIGHT,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: AI_ACCENT,
  },
  statBadge: {
    padding: '4px 8px',
    background: AI_ACCENT_MEDIUM,
    borderRadius: 6,
    fontSize: 11,
    fontWeight: 600,
    color: AI_ACCENT,
  },
  statValue: {
    fontSize: 28,
    fontWeight: 700,
    color: '#f1f5f9',
    lineHeight: 1,
  },
  statLabel: {
    fontSize: 13,
    color: '#94a3b8',
  },
  statTrend: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    fontSize: 12,
  },
  statTrendUp: {
    color: '#4ade80',
  },
  statTrendDown: {
    color: '#f87171',
  },

  // Progress Bars
  progressContainer: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  progressItem: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  progressHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressLabel: {
    fontSize: 14,
    fontWeight: 500,
    color: '#f1f5f9',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  progressValue: {
    fontSize: 13,
    color: '#94a3b8',
  },
  progressTrack: {
    height: 8,
    background: 'rgba(30, 30, 46, 0.6)',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    background: `linear-gradient(90deg, ${AI_ACCENT} 0%, #34d399 100%)`,
    borderRadius: 4,
    transition: 'width 0.3s ease',
  },

  // Feedback List
  feedbackList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  feedbackItem: {
    padding: 16,
    background: 'rgba(30, 30, 46, 0.6)',
    borderRadius: 12,
    border: '1px solid rgba(16, 185, 129, 0.1)',
  },
  feedbackHeader: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  feedbackType: {
    fontSize: 12,
    fontWeight: 600,
    color: '#94a3b8',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  feedbackTime: {
    fontSize: 12,
    color: '#64748b',
  },
  feedbackContent: {
    fontSize: 14,
    color: '#f1f5f9',
    lineHeight: 1.5,
  },
  feedbackRating: {
    display: 'flex',
    gap: 4,
    marginTop: 12,
  },
  feedbackStar: {
    cursor: 'pointer',
    color: '#64748b',
    transition: 'color 0.2s ease',
  },
  feedbackStarActive: {
    color: '#fbbf24',
  },

  // Insights Panel
  insightsPanel: {
    padding: 20,
    background: AI_ACCENT_LIGHT,
    borderRadius: 12,
    border: `1px solid ${AI_ACCENT_MEDIUM}`,
  },
  insightsTitle: {
    fontSize: 14,
    fontWeight: 600,
    color: AI_ACCENT,
    margin: '0 0 12px',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  insightsList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  insightItem: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 8,
    fontSize: 13,
    color: '#f1f5f9',
    lineHeight: 1.5,
  },
  insightBullet: {
    color: AI_ACCENT,
    marginTop: 2,
    flexShrink: 0,
  },

  // Toggle
  toggleRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px 16px',
    background: 'rgba(30, 30, 46, 0.6)',
    borderRadius: 8,
    marginBottom: 12,
  },
  toggleInfo: {
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  },
  toggleLabel: {
    fontSize: 14,
    fontWeight: 500,
    color: '#f1f5f9',
  },
  toggleDescription: {
    fontSize: 12,
    color: '#64748b',
  },
  toggle: {
    width: 44,
    height: 24,
    background: 'rgba(15, 15, 25, 0.6)',
    borderRadius: 12,
    padding: 2,
    cursor: 'pointer',
    transition: 'background 0.2s ease',
  },
  toggleActive: {
    background: AI_ACCENT,
  },
  toggleKnob: {
    width: 20,
    height: 20,
    background: '#fff',
    borderRadius: '50%',
    transition: 'transform 0.2s ease',
  },
  toggleKnobActive: {
    transform: 'translateX(20px)',
  },

  // Chart
  chartContainer: {
    background: 'rgba(30, 30, 46, 0.6)',
    borderRadius: 12,
    padding: 20,
    marginBottom: 24,
  },
  chartTitle: {
    fontSize: 14,
    fontWeight: 600,
    color: '#f1f5f9',
    margin: '0 0 16px',
  },
  barChart: {
    display: 'flex',
    alignItems: 'flex-end',
    gap: 8,
    height: 140,
  },
  barWrapper: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 6,
    height: '100%',
    justifyContent: 'flex-end',
  },
  bar: {
    width: '100%',
    minHeight: 4,
    background: `linear-gradient(180deg, ${AI_ACCENT} 0%, #059669 100%)`,
    borderRadius: '4px 4px 0 0',
    transition: 'height 0.3s ease',
  },
  barLabel: {
    fontSize: 11,
    color: '#64748b',
  },
  barValue: {
    fontSize: 12,
    fontWeight: 600,
    color: AI_ACCENT,
  },

  // Empty State
  emptyState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 16,
    padding: 48,
    background: 'rgba(30, 30, 46, 0.4)',
    borderRadius: 12,
    textAlign: 'center',
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 16,
    background: AI_ACCENT_LIGHT,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: AI_ACCENT,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: 600,
    color: '#f1f5f9',
    margin: 0,
  },
  emptyDescription: {
    fontSize: 14,
    color: '#94a3b8',
    margin: 0,
    maxWidth: 400,
  },

  // Loading
  loadingContainer: {
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'linear-gradient(135deg, #0f0f19 0%, #1a1a2e 100%)',
    gap: 16,
  },
  loadingSpinner: {
    width: 40,
    height: 40,
    border: `3px solid ${AI_ACCENT_MEDIUM}`,
    borderTopColor: AI_ACCENT,
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
  loadingText: {
    color: '#94a3b8',
    fontSize: 14,
  },
};
