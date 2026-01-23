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
  FlakyTestSummary,
  CoverageReport,
} from '../services/dev/TestReportService';

// ============================================
// Types
// ============================================

export interface ReportComparison {
  baseReportId: string;
  compareReportId: string;
  baseReport: TestReport;
  compareReport: TestReport;
  summary: {
    totalDelta: number;
    passedDelta: number;
    failedDelta: number;
    newTests: string[];
    removedTests: string[];
    fixedTests: string[];
    brokenTests: string[];
    flakyTests: string[];
    durationDelta: number;
  };
}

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

  // Comparison
  compareReportId: string | null;
  currentComparison: ReportComparison | null;

  // Flaky Tests
  flakyTestSummary: FlakyTestSummary | null;
  isLoadingFlaky: boolean;

  // Coverage
  coverageReports: CoverageReport[];
  selectedCoverageId: string | null;
  isLoadingCoverage: boolean;

  // UI State
  activeView: 'overview' | 'failures' | 'trends' | 'browsers' | 'compare' | 'flaky' | 'coverage';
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

  // Comparison
  setCompareReport: (reportId: string | null) => void;
  compareReports: (baseId: string, compareId: string) => void;
  clearComparison: () => void;

  // Flaky Tests
  detectFlakyTests: (days?: number, minRuns?: number) => void;
  clearFlakyTests: () => void;

  // Coverage
  loadCoverageReport: (jsonData: unknown, name?: string) => CoverageReport;
  loadMockCoverageReport: () => CoverageReport;
  selectCoverageReport: (reportId: string | null) => void;
  deleteCoverageReport: (reportId: string) => void;
  refreshCoverageReports: () => void;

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
  compareReportId: null,
  currentComparison: null,
  flakyTestSummary: null,
  isLoadingFlaky: false,
  coverageReports: [],
  selectedCoverageId: null,
  isLoadingCoverage: false,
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
        // Comparison
        // ============================================

        setCompareReport: (reportId) => {
          set({ compareReportId: reportId });
        },

        compareReports: (baseId, compareId) => {
          const { reports } = get();
          const baseReport = reports.find(r => r.id === baseId);
          const compareReport = reports.find(r => r.id === compareId);

          if (!baseReport || !compareReport) {
            set({ error: 'Could not find one or both reports for comparison' });
            return;
          }

          // Flatten tests from both reports
          const flattenTests = (suites: typeof baseReport.suites): Map<string, typeof baseReport.suites[0]['tests'][0]> => {
            const map = new Map<string, typeof baseReport.suites[0]['tests'][0]>();
            const processTests = (s: typeof baseReport.suites) => {
              s.forEach(suite => {
                suite.tests.forEach(test => {
                  // Use title + file as unique key
                  const key = `${test.file}::${test.title}`;
                  map.set(key, test);
                });
                processTests(suite.suites);
              });
            };
            processTests(suites);
            return map;
          };

          const baseTests = flattenTests(baseReport.suites);
          const compareTests = flattenTests(compareReport.suites);

          // Find differences
          const newTests: string[] = [];
          const removedTests: string[] = [];
          const fixedTests: string[] = [];
          const brokenTests: string[] = [];
          const flakyTests: string[] = [];

          // Check for new and changed tests
          compareTests.forEach((test, key) => {
            const baseTest = baseTests.get(key);
            if (!baseTest) {
              newTests.push(test.title);
            } else {
              // Check for status changes
              if (baseTest.status === 'failed' && test.status === 'passed') {
                fixedTests.push(test.title);
              } else if (baseTest.status === 'passed' && test.status === 'failed') {
                brokenTests.push(test.title);
              }
              // Check for flaky tests (retries increased)
              if (test.retries > baseTest.retries) {
                flakyTests.push(test.title);
              }
            }
          });

          // Check for removed tests
          baseTests.forEach((test, key) => {
            if (!compareTests.has(key)) {
              removedTests.push(test.title);
            }
          });

          const comparison: ReportComparison = {
            baseReportId: baseId,
            compareReportId: compareId,
            baseReport,
            compareReport,
            summary: {
              totalDelta: compareReport.stats.total - baseReport.stats.total,
              passedDelta: compareReport.stats.passed - baseReport.stats.passed,
              failedDelta: compareReport.stats.failed - baseReport.stats.failed,
              newTests,
              removedTests,
              fixedTests,
              brokenTests,
              flakyTests,
              durationDelta: compareReport.duration - baseReport.duration,
            },
          };

          set({
            currentComparison: comparison,
            activeView: 'compare',
          });
        },

        clearComparison: () => {
          set({
            compareReportId: null,
            currentComparison: null,
          });
        },

        // ============================================
        // Flaky Tests
        // ============================================

        detectFlakyTests: (days = 30, minRuns = 3) => {
          set({ isLoadingFlaky: true, error: null });

          try {
            const summary = TestReportService.detectFlakyTests(days, minRuns);
            set({
              flakyTestSummary: summary,
              isLoadingFlaky: false,
            });
          } catch (error) {
            set({
              isLoadingFlaky: false,
              error: `Failed to detect flaky tests: ${error}`,
            });
          }
        },

        clearFlakyTests: () => {
          set({ flakyTestSummary: null });
        },

        // ============================================
        // Coverage
        // ============================================

        loadCoverageReport: (jsonData, name) => {
          set({ isLoadingCoverage: true, error: null });

          try {
            const report = TestReportService.parseCoverageReport(jsonData, name);
            const coverageReports = [...get().coverageReports, report];

            set({
              coverageReports,
              selectedCoverageId: report.id,
              isLoadingCoverage: false,
            });

            return report;
          } catch (error) {
            set({
              isLoadingCoverage: false,
              error: `Failed to parse coverage report: ${error}`,
            });
            throw error;
          }
        },

        loadMockCoverageReport: () => {
          const report = TestReportService.generateMockCoverageReport();
          const coverageReports = [...get().coverageReports, report];

          set({
            coverageReports,
            selectedCoverageId: report.id,
          });

          return report;
        },

        selectCoverageReport: (reportId) => {
          set({ selectedCoverageId: reportId });
        },

        deleteCoverageReport: (reportId) => {
          TestReportService.deleteCoverageReport(reportId);
          const { coverageReports, selectedCoverageId } = get();

          set({
            coverageReports: coverageReports.filter(r => r.id !== reportId),
            selectedCoverageId: selectedCoverageId === reportId ? null : selectedCoverageId,
          });
        },

        refreshCoverageReports: () => {
          const coverageReports = TestReportService.getAllCoverageReports();
          set({ coverageReports });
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
