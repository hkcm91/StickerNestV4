/**
 * LearningDashboardPage - AI Learning System Dashboard
 *
 * Tab-based dashboard for visualizing AI learning systems:
 * - Overview: Status cards and insights
 * - Feedback: History and inline rating widget
 * - Skills: Proficiency bars and recommendations
 * - Settings: Enable/disable learning features
 *
 * Follows the SettingsPage pattern with AI-specific theming.
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { SNIcon } from '../shared-ui/SNIcon';
import { AppNavbar } from '../components/AppNavbar';
import { learningStyles } from './learning/learningStyles';
import {
  OverviewSection,
  FeedbackSection,
  SkillsSection,
  SettingsSection,
} from './learning/sections';
import type {
  LearningStatus,
  FeedbackEntry,
  FeedbackTrends,
  SkillProficiency,
  LearningSettings,
} from '../services/learning/types';

// Attempt to import the orchestrator
let getAILearningOrchestrator: ((userId: string, scope: string) => any) | null = null;
try {
  const orchestratorModule = require('../services/learning/AILearningOrchestrator');
  getAILearningOrchestrator = orchestratorModule.getAILearningOrchestrator;
} catch {
  console.warn('[LearningDashboard] AILearningOrchestrator not available, using mock data');
}

type DashboardTab = 'overview' | 'feedback' | 'skills' | 'settings';

const LearningDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();

  // Tab state
  const [activeTab, setActiveTab] = useState<DashboardTab>(
    (searchParams.get('tab') as DashboardTab) || 'overview'
  );

  // Data state
  const [isLoading, setIsLoading] = useState(true);
  const [status, setStatus] = useState<LearningStatus | null>(null);
  const [insights, setInsights] = useState<string[]>([]);
  const [feedbackHistory, setFeedbackHistory] = useState<FeedbackEntry[]>([]);
  const [feedbackTrends, setFeedbackTrends] = useState<FeedbackTrends | null>(null);
  const [skills, setSkills] = useState<SkillProficiency[]>([]);
  const [recommendations, setRecommendations] = useState<string[]>([]);
  const [settings, setSettings] = useState<LearningSettings>({
    selfRefineEnabled: true,
    feedbackEnabled: true,
    practiceEnabled: true,
    autoImprove: false,
    collectAnonymousData: false,
  });

  // Redirect if not authenticated
  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      navigate('/login?returnTo=/learning', { replace: true });
    }
  }, [isAuthenticated, authLoading, navigate]);

  // Update URL when tab changes
  useEffect(() => {
    setSearchParams({ tab: activeTab }, { replace: true });
  }, [activeTab, setSearchParams]);

  // Load data from orchestrator
  useEffect(() => {
    const loadData = async () => {
      if (!user?.id) return;

      setIsLoading(true);

      try {
        if (getAILearningOrchestrator) {
          const orchestrator = getAILearningOrchestrator(user.id, 'global');

          // Load all data in parallel
          const [
            statusData,
            insightsData,
            trendsData,
            historyData,
            skillsData,
            recsData,
          ] = await Promise.all([
            orchestrator.getLearningStatus?.() ?? null,
            orchestrator.generateInsights?.() ?? [],
            orchestrator.getFeedbackTrends?.() ?? null,
            orchestrator.getFeedbackHistory?.(10) ?? [],
            orchestrator.getSkillProficiencies?.() ?? [],
            orchestrator.getPracticeRecommendations?.() ?? [],
          ]);

          setStatus(statusData);
          setInsights(insightsData);
          setFeedbackTrends(trendsData);
          setFeedbackHistory(historyData);
          setSkills(skillsData);
          setRecommendations(recsData);

          // Load settings
          if (orchestrator.getSettings) {
            const settingsData = await orchestrator.getSettings();
            setSettings(prev => ({ ...prev, ...settingsData }));
          }
        } else {
          // Mock data for development
          setStatus({
            selfRefineScore: 82,
            selfRefineEnabled: true,
            selfRefineTrend: 5,
            totalFeedback: 127,
            feedbackEnabled: true,
            feedbackTrend: 12,
            practiceCount: 45,
            practiceEnabled: true,
            practiceTrend: -3,
            accuracyRate: 94,
            avgResponseTime: '1.2s',
            skillsLearned: 8,
            lastUpdated: new Date().toISOString(),
          });
          setInsights([
            'Widget generation accuracy improved 5% this week',
            'Code completion confidence is above target',
            'Consider enabling more practice sessions for layout skills',
          ]);
          setFeedbackTrends({
            distribution: { 1: 2, 2: 5, 3: 15, 4: 45, 5: 60 },
            averageRating: 4.2,
            trendDirection: 'up',
            changePercent: 8,
            period: 'week',
          });
          setSkills([
            { name: 'Widget Generation', category: 'Creation', proficiency: 92, practiceCount: 34 },
            { name: 'Code Completion', category: 'Creation', proficiency: 88, practiceCount: 28 },
            { name: 'Layout Suggestions', category: 'Design', proficiency: 65, practiceCount: 12 },
            { name: 'Color Harmony', category: 'Design', proficiency: 78, practiceCount: 18 },
            { name: 'Error Diagnosis', category: 'Support', proficiency: 85, practiceCount: 22 },
          ]);
          setRecommendations([
            'Practice layout suggestions with more complex designs',
            'Collect feedback on recent color harmony suggestions',
            'Enable auto-improvement for widget generation',
          ]);
        }
      } catch (error) {
        console.error('[LearningDashboard] Error loading data:', error);
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, [user?.id]);

  // Handle tab change
  const handleTabChange = useCallback((tab: DashboardTab) => {
    setActiveTab(tab);
  }, []);

  // Handle feedback submission
  const handleSubmitFeedback = useCallback(async (rating: number, comment?: string) => {
    if (!user?.id || !getAILearningOrchestrator) return;

    try {
      const orchestrator = getAILearningOrchestrator(user.id, 'global');
      await orchestrator.submitFeedback?.({
        userId: user.id,
        type: 'general',
        rating,
        comment,
      });

      // Refresh feedback data
      const [historyData, trendsData] = await Promise.all([
        orchestrator.getFeedbackHistory?.(10) ?? [],
        orchestrator.getFeedbackTrends?.() ?? null,
      ]);
      setFeedbackHistory(historyData);
      setFeedbackTrends(trendsData);
    } catch (error) {
      console.error('[LearningDashboard] Error submitting feedback:', error);
    }
  }, [user?.id]);

  // Handle settings change
  const handleSettingChange = useCallback(async (key: keyof LearningSettings, value: boolean) => {
    setSettings(prev => ({ ...prev, [key]: value }));

    if (!user?.id || !getAILearningOrchestrator) return;

    try {
      const orchestrator = getAILearningOrchestrator(user.id, 'global');
      await orchestrator.updateSettings?.({ [key]: value });
    } catch (error) {
      console.error('[LearningDashboard] Error updating settings:', error);
    }
  }, [user?.id]);

  // Loading state
  if (authLoading) {
    return (
      <div style={learningStyles.loadingContainer}>
        <div style={learningStyles.loadingSpinner} />
        <p style={learningStyles.loadingText}>Loading dashboard...</p>
      </div>
    );
  }

  return (
    <div style={learningStyles.container}>
      {/* Navigation */}
      <AppNavbar pageTitle="AI Learning" showCreateButton={false} />

      {/* Main content */}
      <div style={learningStyles.content}>
        {/* Sidebar */}
        <nav style={learningStyles.sidebar}>
          <div style={learningStyles.tabList}>
            <button
              onClick={() => handleTabChange('overview')}
              style={{
                ...learningStyles.tabButton,
                ...(activeTab === 'overview' ? learningStyles.tabButtonActive : {}),
              }}
            >
              <SNIcon name="layout" size="sm" />
              <span>Overview</span>
            </button>
            <button
              onClick={() => handleTabChange('feedback')}
              style={{
                ...learningStyles.tabButton,
                ...(activeTab === 'feedback' ? learningStyles.tabButtonActive : {}),
              }}
            >
              <SNIcon name="star" size="sm" />
              <span>Feedback</span>
            </button>
            <button
              onClick={() => handleTabChange('skills')}
              style={{
                ...learningStyles.tabButton,
                ...(activeTab === 'skills' ? learningStyles.tabButtonActive : {}),
              }}
            >
              <SNIcon name="widget" size="sm" />
              <span>Skills</span>
            </button>
            <button
              onClick={() => handleTabChange('settings')}
              style={{
                ...learningStyles.tabButton,
                ...(activeTab === 'settings' ? learningStyles.tabButtonActive : {}),
              }}
            >
              <SNIcon name="settings" size="sm" />
              <span>Settings</span>
            </button>
          </div>

          {/* Learning Status Indicator */}
          <div style={{
            marginTop: 'auto',
            padding: '16px',
            background: 'rgba(16, 185, 129, 0.1)',
            borderRadius: 12,
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              marginBottom: 8,
            }}>
              <div style={{
                width: 8,
                height: 8,
                borderRadius: '50%',
                background: settings.selfRefineEnabled || settings.feedbackEnabled || settings.practiceEnabled
                  ? '#10b981'
                  : '#64748b',
              }} />
              <span style={{ fontSize: 12, color: '#94a3b8' }}>
                {settings.selfRefineEnabled || settings.feedbackEnabled || settings.practiceEnabled
                  ? 'Learning Active'
                  : 'Learning Paused'}
              </span>
            </div>
            {status && (
              <div style={{ fontSize: 20, fontWeight: 700, color: '#f1f5f9' }}>
                {status.selfRefineScore}%
              </div>
            )}
            <div style={{ fontSize: 11, color: '#64748b' }}>
              Overall proficiency
            </div>
          </div>
        </nav>

        {/* Main panel */}
        <main style={learningStyles.main}>
          {activeTab === 'overview' && (
            <OverviewSection
              status={status}
              insights={insights}
              isLoading={isLoading}
            />
          )}
          {activeTab === 'feedback' && (
            <FeedbackSection
              feedbackHistory={feedbackHistory}
              trends={feedbackTrends}
              onSubmitFeedback={handleSubmitFeedback}
              isLoading={isLoading}
            />
          )}
          {activeTab === 'skills' && (
            <SkillsSection
              skills={skills}
              recommendations={recommendations}
              isLoading={isLoading}
            />
          )}
          {activeTab === 'settings' && (
            <SettingsSection
              settings={settings}
              onSettingChange={handleSettingChange}
              isLoading={isLoading}
            />
          )}
        </main>
      </div>
    </div>
  );
};

export default LearningDashboardPage;
