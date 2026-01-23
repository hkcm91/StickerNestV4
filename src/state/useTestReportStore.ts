/**
 * StickerNest v2 - Test Report Store
 * Zustand store for managing test reports and analysis state
 */

import { create } from 'zustand';
import { persist, devtools } from 'zustand/middleware';
import { TestReportService } from '../services/dev/TestReportService';
import type {
  TestReport,
  TestTrend,
  BrowserComparison,
  AITestAnalysis,
} from '../services/dev/TestReportService';

// ============================================
// Types
// ============================================

export interface TestReportState {
  // Reports
  reports: TestReport[];
  selectedReportId: string | null;

  // Analysis
  currentAnalysis: AITestAnalysis | null;
  isAnalyzing: boolean;

  // Trends
  trends: TestTrend[];
  browserComparisons: BrowserComparison[];

  // UI State
  activeView: 'overview' | 'failures' | 'trends' | 'browsers';
  filterStatus: 'all' | 'passed' | 'failed' | 'skipped' | 'flaky';
  searchQuery: string;

  // Loading
  isLoading: boolean;
  error: string | null;
}

export interface TestReportActions {
  // Report Management
  loadReport: (jsonData: unknown) => TestReport;
  loadMockReport: () => TestReport;
  selectReport: (reportId: string | null) => void;
  deleteReport: (reportId: string) => void;
  refreshReports: () => void;

  // Analysis
  analyzeReport: (reportId: string) => Promise<void>;
  clearAnalysis: () => void;

  // Trends
  loadTrends: (days?: number) => void;
  compareBrowsers: (reportId: string) => void;

  // UI Actions
  setActiveView: (view: TestReportState['activeView']) => void;
  setFilterStatus: (status: TestReportState['filterStatus']) => void;
  setSearchQuery: (query: string) => void;
  clearError: () => void;
}

// ============================================
// Initial State
// ============================================

const initialState: TestReportState = {
  reports: [],
  selectedReportId: null,
  currentAnalysis: null,
  isAnalyzing: false,
  trends: [],
  browserComparisons: [],
  activeView: 'overview',
  filterStatus: 'all',
  searchQuery: '',
  isLoading: false,
  error: null,
};

// ============================================
// Store
// ============================================

export const useTestReportStore = create<TestReportState & TestReportActions>()(
  devtools(
    persist(
      (set, get) => ({
        ...initialState,

        // ============================================
        // Report Management
        // ============================================

        loadReport: (jsonData) => {
          set({ isLoading: true, error: null });

          try {
            const report = TestReportService.parsePlaywrightReport(jsonData);
            const reports = [...get().reports, report];

            set({
              reports,
              selectedReportId: report.id,
              isLoading: false,
            });

            return report;
          } catch (error) {
            set({
              isLoading: false,
              error: `Failed to parse report: ${error}`,
            });
            throw error;
          }
        },

        loadMockReport: () => {
          const report = TestReportService.generateMockReport();
          const reports = [...get().reports, report];

          set({
            reports,
            selectedReportId: report.id,
          });

          return report;
        },

        selectReport: (reportId) => {
          set({
            selectedReportId: reportId,
            currentAnalysis: reportId
              ? get().reports.find(r => r.id === reportId)?.aiAnalysis || null
              : null,
          });
        },

        deleteReport: (reportId) => {
          TestReportService.deleteReport(reportId);
          const { reports, selectedReportId } = get();

          set({
            reports: reports.filter(r => r.id !== reportId),
            selectedReportId: selectedReportId === reportId ? null : selectedReportId,
            currentAnalysis: selectedReportId === reportId ? null : get().currentAnalysis,
          });
        },

        refreshReports: () => {
          const reports = TestReportService.getAllReports();
          set({ reports });
        },

        // ============================================
        // Analysis
        // ============================================

        analyzeReport: async (reportId) => {
          const report = get().reports.find(r => r.id === reportId);
          if (!report) return;

          set({ isAnalyzing: true, error: null });

          try {
            const analysis = await TestReportService.analyzeFailures(report);

            // Update report with analysis
            const reports = get().reports.map(r =>
              r.id === reportId ? { ...r, aiAnalysis: analysis } : r
            );

            set({
              reports,
              currentAnalysis: analysis,
              isAnalyzing: false,
            });
          } catch (error) {
            set({
              isAnalyzing: false,
              error: `Analysis failed: ${error}`,
            });
          }
        },

        clearAnalysis: () => {
          set({ currentAnalysis: null });
        },

        // ============================================
        // Trends
        // ============================================

        loadTrends: (days = 30) => {
          const trends = TestReportService.getTrends(days);
          set({ trends });
        },

        compareBrowsers: (reportId) => {
          const report = get().reports.find(r => r.id === reportId);
          if (!report) return;

          const comparisons = TestReportService.compareBrowsers(report);
          set({ browserComparisons: comparisons });
        },

        // ============================================
        // UI Actions
        // ============================================

        setActiveView: (view) => {
          set({ activeView: view });
        },

        setFilterStatus: (status) => {
          set({ filterStatus: status });
        },

        setSearchQuery: (query) => {
          set({ searchQuery: query });
        },

        clearError: () => {
          set({ error: null });
        },
      }),
      {
        name: 'stickernest-test-reports',
        partialize: (state) => ({
          reports: state.reports.slice(0, 10), // Keep last 10 reports
        }),
      }
    ),
    { name: 'TestReportStore' }
  )
);

// ============================================
// Selectors
// ============================================

export const selectSelectedReport = (state: TestReportState) => {
  if (!state.selectedReportId) return null;
  return state.reports.find(r => r.id === state.selectedReportId) || null;
};

export const selectFilteredTests = (state: TestReportState) => {
  const report = selectSelectedReport(state);
  if (!report) return [];

  const flattenTests = (suites: typeof report.suites): typeof report.suites[0]['tests'] => {
    return suites.flatMap(s => [...s.tests, ...flattenTests(s.suites)]);
  };

  let tests = flattenTests(report.suites);

  // Filter by status
  if (state.filterStatus !== 'all') {
    if (state.filterStatus === 'flaky') {
      tests = tests.filter(t => t.retries > 0 && t.status === 'passed');
    } else {
      tests = tests.filter(t => t.status === state.filterStatus);
    }
  }

  // Filter by search
  if (state.searchQuery) {
    const query = state.searchQuery.toLowerCase();
    tests = tests.filter(t =>
      t.title.toLowerCase().includes(query) ||
      t.file.toLowerCase().includes(query)
    );
  }

  return tests;
};

export default useTestReportStore;
