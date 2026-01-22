/**
 * StickerNest - Dev Dashboard Store
 * Tracks feature status, background jobs, and system health for developers
 */

import { create } from 'zustand';
import { persist, createJSONStorage, devtools } from 'zustand/middleware';

// ==================
// Types
// ==================

export type FeatureStatus = 'working' | 'partial' | 'broken' | 'not-started' | 'testing';

export interface Feature {
  id: string;
  name: string;
  category: 'canvas' | 'social' | 'widgets' | 'ai' | 'auth' | 'storage' | 'realtime' | 'commerce';
  backendStatus: FeatureStatus;
  frontendStatus: FeatureStatus;
  notes: string;
  lastTested?: string;
  priority: 'critical' | 'high' | 'medium' | 'low';
}

export interface BackgroundJob {
  id: string;
  type: 'image-gen' | 'video-gen' | 'widget-compile' | 'export' | 'ai-request' | 'bulk-operation';
  name: string;
  progress: number; // 0-100
  status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
  startedAt?: string;
  completedAt?: string;
  error?: string;
  metadata?: Record<string, unknown>;
}

export interface SystemHealth {
  database: 'healthy' | 'degraded' | 'unhealthy' | 'unknown';
  redis: 'healthy' | 'degraded' | 'unhealthy' | 'unknown';
  storage: 'healthy' | 'degraded' | 'unhealthy' | 'unknown';
  websocket: 'healthy' | 'degraded' | 'unhealthy' | 'unknown';
  lastChecked?: string;
  memoryUsage?: { heapUsed: number; heapTotal: number; rss: number };
  uptime?: number;
}

export interface AIUsageMetrics {
  totalTokensToday: number;
  totalCostToday: number;
  requestsToday: number;
  avgLatencyMs: number;
  byProvider: Record<string, { tokens: number; cost: number; requests: number }>;
}

export interface DevDashboardState {
  // Feature tracking
  features: Feature[];

  // Background jobs
  jobs: BackgroundJob[];

  // System health
  health: SystemHealth;

  // AI usage
  aiUsage: AIUsageMetrics;

  // UI state
  selectedCategory: Feature['category'] | 'all';
  showCompletedJobs: boolean;
  autoRefresh: boolean;
  refreshInterval: number; // ms
}

export interface DevDashboardActions {
  // Feature management
  updateFeatureStatus: (id: string, updates: Partial<Feature>) => void;
  addFeature: (feature: Omit<Feature, 'id'>) => void;
  removeFeature: (id: string) => void;

  // Job management
  addJob: (job: Omit<BackgroundJob, 'id'>) => string;
  updateJob: (id: string, updates: Partial<BackgroundJob>) => void;
  removeJob: (id: string) => void;
  clearCompletedJobs: () => void;

  // Health
  updateHealth: (health: Partial<SystemHealth>) => void;
  fetchHealth: () => Promise<void>;

  // AI Usage
  updateAIUsage: (usage: Partial<AIUsageMetrics>) => void;
  recordAIRequest: (provider: string, tokens: number, cost: number, latencyMs: number) => void;

  // UI
  setSelectedCategory: (category: Feature['category'] | 'all') => void;
  setShowCompletedJobs: (show: boolean) => void;
  setAutoRefresh: (enabled: boolean) => void;
  setRefreshInterval: (ms: number) => void;

  // Bulk operations
  resetDailyMetrics: () => void;
}

// ==================
// Initial Features
// ==================

const initialFeatures: Feature[] = [
  // Canvas
  { id: 'canvas-crud', name: 'Canvas CRUD', category: 'canvas', backendStatus: 'working', frontendStatus: 'working', notes: '', priority: 'critical' },
  { id: 'canvas-collab', name: 'Real-time Collaboration', category: 'canvas', backendStatus: 'working', frontendStatus: 'partial', notes: 'Cursor presence works, entity sync needs testing', priority: 'high' },
  { id: 'canvas-history', name: 'Undo/Redo History', category: 'canvas', backendStatus: 'working', frontendStatus: 'working', notes: '', priority: 'medium' },
  { id: 'canvas-export', name: 'Canvas Export', category: 'canvas', backendStatus: 'partial', frontendStatus: 'working', notes: 'PNG works, SVG has issues', priority: 'medium' },

  // Social
  { id: 'social-follow', name: 'Follow/Unfollow', category: 'social', backendStatus: 'working', frontendStatus: 'working', notes: 'Events not broadcasting', priority: 'high' },
  { id: 'social-feed', name: 'Activity Feed', category: 'social', backendStatus: 'partial', frontendStatus: 'working', notes: 'Backend not creating activities', priority: 'high' },
  { id: 'social-notifications', name: 'Notifications', category: 'social', backendStatus: 'partial', frontendStatus: 'working', notes: 'Backend not creating notifications', priority: 'high' },
  { id: 'social-comments', name: 'Comments', category: 'social', backendStatus: 'working', frontendStatus: 'working', notes: '', priority: 'medium' },
  { id: 'social-dm', name: 'Direct Messages', category: 'social', backendStatus: 'working', frontendStatus: 'partial', notes: 'Real-time needs testing', priority: 'medium' },

  // Widgets
  { id: 'widget-sandbox', name: 'Widget Sandbox', category: 'widgets', backendStatus: 'working', frontendStatus: 'partial', notes: 'Race conditions in message handling', priority: 'critical' },
  { id: 'widget-registry', name: 'Widget Registry', category: 'widgets', backendStatus: 'working', frontendStatus: 'working', notes: '', priority: 'high' },
  { id: 'widget-permissions', name: 'Widget Permissions', category: 'widgets', backendStatus: 'not-started', frontendStatus: 'not-started', notes: 'No permission enforcement', priority: 'critical' },
  { id: 'widget-marketplace', name: 'Widget Marketplace', category: 'widgets', backendStatus: 'working', frontendStatus: 'working', notes: '', priority: 'medium' },

  // AI
  { id: 'ai-generation', name: 'AI Image Generation', category: 'ai', backendStatus: 'working', frontendStatus: 'working', notes: '', priority: 'high' },
  { id: 'ai-widget-gen', name: 'AI Widget Generation', category: 'ai', backendStatus: 'partial', frontendStatus: 'working', notes: 'Security scanner needed', priority: 'high' },
  { id: 'ai-usage-tracking', name: 'AI Usage Tracking', category: 'ai', backendStatus: 'partial', frontendStatus: 'not-started', notes: 'Schema exists, service needs work', priority: 'high' },

  // Auth
  { id: 'auth-login', name: 'Login/Signup', category: 'auth', backendStatus: 'working', frontendStatus: 'working', notes: '', priority: 'critical' },
  { id: 'auth-oauth', name: 'OAuth (Google/GitHub)', category: 'auth', backendStatus: 'working', frontendStatus: 'working', notes: '', priority: 'high' },
  { id: 'auth-sessions', name: 'Session Management', category: 'auth', backendStatus: 'working', frontendStatus: 'working', notes: '', priority: 'critical' },

  // Storage
  { id: 'storage-upload', name: 'File Upload', category: 'storage', backendStatus: 'working', frontendStatus: 'working', notes: '', priority: 'high' },
  { id: 'storage-cdn', name: 'CDN Delivery', category: 'storage', backendStatus: 'partial', frontendStatus: 'working', notes: 'Need to configure R2', priority: 'medium' },

  // Realtime
  { id: 'realtime-presence', name: 'User Presence', category: 'realtime', backendStatus: 'working', frontendStatus: 'working', notes: '', priority: 'medium' },
  { id: 'realtime-sync', name: 'Data Sync', category: 'realtime', backendStatus: 'working', frontendStatus: 'partial', notes: 'Occasional desyncs', priority: 'high' },

  // Commerce
  { id: 'commerce-checkout', name: 'Stripe Checkout', category: 'commerce', backendStatus: 'working', frontendStatus: 'working', notes: '', priority: 'high' },
  { id: 'commerce-tiers', name: 'Subscription Tiers', category: 'commerce', backendStatus: 'working', frontendStatus: 'partial', notes: 'UI needs work', priority: 'medium' },
];

const initialState: DevDashboardState = {
  features: initialFeatures,
  jobs: [],
  health: {
    database: 'unknown',
    redis: 'unknown',
    storage: 'unknown',
    websocket: 'unknown',
  },
  aiUsage: {
    totalTokensToday: 0,
    totalCostToday: 0,
    requestsToday: 0,
    avgLatencyMs: 0,
    byProvider: {},
  },
  selectedCategory: 'all',
  showCompletedJobs: false,
  autoRefresh: true,
  refreshInterval: 30000,
};

// ==================
// Store
// ==================

export const useDevDashboardStore = create<DevDashboardState & DevDashboardActions>()(
  devtools(
    persist(
      (set, get) => ({
        ...initialState,

        // Feature management
        updateFeatureStatus: (id, updates) => {
          set(state => ({
            features: state.features.map(f =>
              f.id === id ? { ...f, ...updates, lastTested: new Date().toISOString() } : f
            ),
          }), false, 'updateFeatureStatus');
        },

        addFeature: (feature) => {
          const id = `feature-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
          set(state => ({
            features: [...state.features, { ...feature, id }],
          }), false, 'addFeature');
        },

        removeFeature: (id) => {
          set(state => ({
            features: state.features.filter(f => f.id !== id),
          }), false, 'removeFeature');
        },

        // Job management
        addJob: (job) => {
          const id = `job-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
          set(state => ({
            jobs: [...state.jobs, { ...job, id, startedAt: new Date().toISOString() }],
          }), false, 'addJob');
          return id;
        },

        updateJob: (id, updates) => {
          set(state => ({
            jobs: state.jobs.map(j =>
              j.id === id ? {
                ...j,
                ...updates,
                ...(updates.status === 'completed' || updates.status === 'failed'
                  ? { completedAt: new Date().toISOString() }
                  : {}),
              } : j
            ),
          }), false, 'updateJob');
        },

        removeJob: (id) => {
          set(state => ({
            jobs: state.jobs.filter(j => j.id !== id),
          }), false, 'removeJob');
        },

        clearCompletedJobs: () => {
          set(state => ({
            jobs: state.jobs.filter(j => j.status !== 'completed' && j.status !== 'failed'),
          }), false, 'clearCompletedJobs');
        },

        // Health
        updateHealth: (health) => {
          set(state => ({
            health: { ...state.health, ...health, lastChecked: new Date().toISOString() },
          }), false, 'updateHealth');
        },

        fetchHealth: async () => {
          try {
            const apiUrl = import.meta.env.VITE_API_URL || '';
            const response = await fetch(`${apiUrl}/health/detailed`);
            if (response.ok) {
              const data = await response.json();
              get().updateHealth({
                database: data.components?.database?.status || 'unknown',
                redis: data.components?.pubsub?.status || 'unknown',
                storage: 'unknown', // Add storage check if available
                websocket: data.components?.pubsub?.status || 'unknown',
                memoryUsage: data.memory,
                uptime: data.uptime,
              });
            }
          } catch (error) {
            console.error('Failed to fetch health:', error);
          }
        },

        // AI Usage
        updateAIUsage: (usage) => {
          set(state => ({
            aiUsage: { ...state.aiUsage, ...usage },
          }), false, 'updateAIUsage');
        },

        recordAIRequest: (provider, tokens, cost, latencyMs) => {
          set(state => {
            const current = state.aiUsage;
            const providerData = current.byProvider[provider] || { tokens: 0, cost: 0, requests: 0 };
            const newRequests = current.requestsToday + 1;
            const newAvgLatency = ((current.avgLatencyMs * current.requestsToday) + latencyMs) / newRequests;

            return {
              aiUsage: {
                totalTokensToday: current.totalTokensToday + tokens,
                totalCostToday: current.totalCostToday + cost,
                requestsToday: newRequests,
                avgLatencyMs: Math.round(newAvgLatency),
                byProvider: {
                  ...current.byProvider,
                  [provider]: {
                    tokens: providerData.tokens + tokens,
                    cost: providerData.cost + cost,
                    requests: providerData.requests + 1,
                  },
                },
              },
            };
          }, false, 'recordAIRequest');
        },

        // UI
        setSelectedCategory: (category) => {
          set({ selectedCategory: category }, false, 'setSelectedCategory');
        },

        setShowCompletedJobs: (show) => {
          set({ showCompletedJobs: show }, false, 'setShowCompletedJobs');
        },

        setAutoRefresh: (enabled) => {
          set({ autoRefresh: enabled }, false, 'setAutoRefresh');
        },

        setRefreshInterval: (ms) => {
          set({ refreshInterval: ms }, false, 'setRefreshInterval');
        },

        // Bulk operations
        resetDailyMetrics: () => {
          set({
            aiUsage: {
              totalTokensToday: 0,
              totalCostToday: 0,
              requestsToday: 0,
              avgLatencyMs: 0,
              byProvider: {},
            },
          }, false, 'resetDailyMetrics');
        },
      }),
      {
        name: 'stickernest-dev-dashboard',
        storage: createJSONStorage(() => localStorage),
        partialize: (state) => ({
          features: state.features,
          selectedCategory: state.selectedCategory,
          showCompletedJobs: state.showCompletedJobs,
          autoRefresh: state.autoRefresh,
          refreshInterval: state.refreshInterval,
        }),
      }
    ),
    { name: 'DevDashboardStore', enabled: import.meta.env.DEV }
  )
);

// ==================
// Selectors
// ==================

export const selectFeaturesByCategory = (state: DevDashboardState, category: Feature['category'] | 'all') =>
  category === 'all' ? state.features : state.features.filter(f => f.category === category);

export const selectActiveJobs = (state: DevDashboardState) =>
  state.jobs.filter(j => j.status === 'queued' || j.status === 'running');

export const selectFeatureStats = (state: DevDashboardState) => {
  const total = state.features.length;
  const working = state.features.filter(f => f.backendStatus === 'working' && f.frontendStatus === 'working').length;
  const partial = state.features.filter(f => f.backendStatus === 'partial' || f.frontendStatus === 'partial').length;
  const broken = state.features.filter(f => f.backendStatus === 'broken' || f.frontendStatus === 'broken').length;

  return { total, working, partial, broken, progress: Math.round((working / total) * 100) };
};
