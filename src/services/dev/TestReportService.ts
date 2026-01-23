/**
 * StickerNest v2 - Test Report Service
 * Analyzes Playwright test results with AI-powered failure insights
 */

import { debug } from '../../utils/debug';

// ============================================
// Types
// ============================================

export interface TestResult {
  id: string;
  title: string;
  fullTitle: string;
  file: string;
  line: number;
  status: 'passed' | 'failed' | 'skipped' | 'timedOut' | 'interrupted';
  duration: number;
  retries: number;
  error?: TestError;
  steps: TestStep[];
  attachments: TestAttachment[];
  annotations: TestAnnotation[];
  browserName: string;
  projectName: string;
}

export interface TestError {
  message: string;
  stack?: string;
  location?: {
    file: string;
    line: number;
    column: number;
  };
  snippet?: string;
}

export interface TestStep {
  title: string;
  category: 'hook' | 'fixture' | 'test' | 'expect' | 'attach';
  duration: number;
  error?: TestError;
  steps?: TestStep[];
}

export interface TestAttachment {
  name: string;
  contentType: string;
  path?: string;
  body?: string;
}

export interface TestAnnotation {
  type: 'skip' | 'fixme' | 'slow' | 'fail' | 'issue';
  description?: string;
}

export interface TestSuite {
  id: string;
  title: string;
  file: string;
  tests: TestResult[];
  suites: TestSuite[];
}

export interface TestReport {
  id: string;
  name: string;
  timestamp: number;
  duration: number;
  suites: TestSuite[];
  stats: TestStats;
  config: TestConfig;
  aiAnalysis?: AITestAnalysis;
}

export interface TestStats {
  total: number;
  passed: number;
  failed: number;
  skipped: number;
  timedOut: number;
  flaky: number;
  passRate: number;
}

export interface TestConfig {
  workers: number;
  retries: number;
  timeout: number;
  projects: string[];
}

export interface AITestAnalysis {
  summary: string;
  failurePatterns: FailurePattern[];
  recommendations: string[];
  riskAssessment: 'low' | 'medium' | 'high' | 'critical';
  estimatedFixTime: string;
}

export interface FailurePattern {
  pattern: string;
  count: number;
  affectedTests: string[];
  severity: 'minor' | 'major' | 'critical';
  suggestedFix: string;
  category: 'selector' | 'timing' | 'network' | 'assertion' | 'setup' | 'unknown';
}

export interface TestTrend {
  date: string;
  timestamp: number;
  stats: TestStats;
  reportId: string;
}

export interface BrowserComparison {
  browser: string;
  stats: TestStats;
  uniqueFailures: string[];
}

// ============================================
// Test Report Service
// ============================================

class TestReportServiceClass {
  private reports: Map<string, TestReport> = new Map();
  private trends: TestTrend[] = [];

  constructor() {
    if (typeof window !== 'undefined' && import.meta.env.DEV) {
      debug.info('TestReportService initialized');
    }
  }

  // ============================================
  // Report Parsing
  // ============================================

  parsePlaywrightReport(jsonReport: unknown): TestReport {
    const data = jsonReport as Record<string, unknown>;

    const suites = this.parseSuites(data.suites as unknown[] || []);
    const allTests = this.flattenTests(suites);

    const stats = this.calculateStats(allTests);

    const config: TestConfig = {
      workers: (data.config as Record<string, unknown>)?.workers as number || 1,
      retries: (data.config as Record<string, unknown>)?.retries as number || 0,
      timeout: (data.config as Record<string, unknown>)?.timeout as number || 30000,
      projects: ((data.config as Record<string, unknown>)?.projects as unknown[] || [])
        .map((p: unknown) => (p as Record<string, unknown>)?.name as string || 'default'),
    };

    const report: TestReport = {
      id: `report_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      name: `Test Run ${new Date().toLocaleString()}`,
      timestamp: Date.now(),
      duration: allTests.reduce((sum, t) => sum + t.duration, 0),
      suites,
      stats,
      config,
    };

    this.reports.set(report.id, report);
    this.addTrend(report);

    return report;
  }

  private parseSuites(suitesData: unknown[]): TestSuite[] {
    return suitesData.map((suite: unknown) => {
      const s = suite as Record<string, unknown>;
      return {
        id: `suite_${Math.random().toString(36).slice(2, 8)}`,
        title: s.title as string || 'Unnamed Suite',
        file: s.file as string || '',
        tests: this.parseTests(s.specs as unknown[] || []),
        suites: this.parseSuites(s.suites as unknown[] || []),
      };
    });
  }

  private parseTests(specsData: unknown[]): TestResult[] {
    const tests: TestResult[] = [];

    for (const spec of specsData) {
      const s = spec as Record<string, unknown>;
      const results = s.tests as unknown[] || [];

      for (const result of results) {
        const r = result as Record<string, unknown>;
        const resultData = (r.results as unknown[])?.[0] as Record<string, unknown> || {};

        tests.push({
          id: `test_${Math.random().toString(36).slice(2, 8)}`,
          title: s.title as string || 'Unnamed Test',
          fullTitle: s.title as string || '',
          file: s.file as string || '',
          line: s.line as number || 0,
          status: resultData.status as TestResult['status'] || 'passed',
          duration: resultData.duration as number || 0,
          retries: resultData.retry as number || 0,
          error: this.parseError(resultData.error as Record<string, unknown>),
          steps: this.parseSteps(resultData.steps as unknown[] || []),
          attachments: this.parseAttachments(resultData.attachments as unknown[] || []),
          annotations: this.parseAnnotations(s.annotations as unknown[] || []),
          browserName: (r.projectName as string || '').toLowerCase().includes('chromium')
            ? 'chromium'
            : (r.projectName as string || '').toLowerCase().includes('firefox')
              ? 'firefox'
              : 'webkit',
          projectName: r.projectName as string || 'default',
        });
      }
    }

    return tests;
  }

  private parseError(errorData?: Record<string, unknown>): TestError | undefined {
    if (!errorData) return undefined;

    return {
      message: errorData.message as string || 'Unknown error',
      stack: errorData.stack as string,
      location: errorData.location as TestError['location'],
      snippet: errorData.snippet as string,
    };
  }

  private parseSteps(stepsData: unknown[]): TestStep[] {
    return stepsData.map((step: unknown) => {
      const s = step as Record<string, unknown>;
      return {
        title: s.title as string || '',
        category: s.category as TestStep['category'] || 'test',
        duration: s.duration as number || 0,
        error: this.parseError(s.error as Record<string, unknown>),
        steps: this.parseSteps(s.steps as unknown[] || []),
      };
    });
  }

  private parseAttachments(attachmentsData: unknown[]): TestAttachment[] {
    return attachmentsData.map((attachment: unknown) => {
      const a = attachment as Record<string, unknown>;
      return {
        name: a.name as string || '',
        contentType: a.contentType as string || 'application/octet-stream',
        path: a.path as string,
        body: a.body as string,
      };
    });
  }

  private parseAnnotations(annotationsData: unknown[]): TestAnnotation[] {
    return annotationsData.map((annotation: unknown) => {
      const a = annotation as Record<string, unknown>;
      return {
        type: a.type as TestAnnotation['type'] || 'issue',
        description: a.description as string,
      };
    });
  }

  // ============================================
  // Statistics
  // ============================================

  private flattenTests(suites: TestSuite[]): TestResult[] {
    const tests: TestResult[] = [];

    for (const suite of suites) {
      tests.push(...suite.tests);
      tests.push(...this.flattenTests(suite.suites));
    }

    return tests;
  }

  private calculateStats(tests: TestResult[]): TestStats {
    const total = tests.length;
    const passed = tests.filter(t => t.status === 'passed').length;
    const failed = tests.filter(t => t.status === 'failed').length;
    const skipped = tests.filter(t => t.status === 'skipped').length;
    const timedOut = tests.filter(t => t.status === 'timedOut').length;
    const flaky = tests.filter(t => t.retries > 0 && t.status === 'passed').length;

    return {
      total,
      passed,
      failed,
      skipped,
      timedOut,
      flaky,
      passRate: total > 0 ? Math.round((passed / total) * 100) : 0,
    };
  }

  // ============================================
  // AI Analysis
  // ============================================

  async analyzeFailures(report: TestReport): Promise<AITestAnalysis> {
    const failedTests = this.flattenTests(report.suites)
      .filter(t => t.status === 'failed' || t.status === 'timedOut');

    if (failedTests.length === 0) {
      return {
        summary: 'All tests passed successfully!',
        failurePatterns: [],
        recommendations: ['Consider adding more edge case tests'],
        riskAssessment: 'low',
        estimatedFixTime: '0 minutes',
      };
    }

    // Build analysis prompt
    const failureDetails = failedTests.map(test => ({
      title: test.fullTitle,
      error: test.error?.message,
      stack: test.error?.stack?.slice(0, 500),
      file: test.file,
    }));

    const prompt = `Analyze these Playwright test failures and provide insights:

## Failed Tests (${failedTests.length} of ${report.stats.total})

${failureDetails.map(f => `
### ${f.title}
- File: ${f.file}
- Error: ${f.error}
${f.stack ? `- Stack: ${f.stack}` : ''}
`).join('\n')}

## Analysis Required:
1. Identify common failure patterns
2. Categorize failures (selector, timing, network, assertion, setup)
3. Suggest fixes for each pattern
4. Assess overall risk level
5. Estimate time to fix

Respond in JSON format:
{
  "summary": "Brief summary of failures",
  "failurePatterns": [
    {
      "pattern": "Description of pattern",
      "count": number,
      "affectedTests": ["test names"],
      "severity": "minor|major|critical",
      "suggestedFix": "How to fix",
      "category": "selector|timing|network|assertion|setup|unknown"
    }
  ],
  "recommendations": ["actionable recommendations"],
  "riskAssessment": "low|medium|high|critical",
  "estimatedFixTime": "time estimate"
}`;

    try {
      const response = await fetch('/api/anthropic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'claude-sonnet-4-20250514',
          max_tokens: 2048,
          messages: [{ role: 'user', content: prompt }],
        }),
      });

      if (!response.ok) {
        throw new Error(`AI request failed: ${response.status}`);
      }

      const data = await response.json();
      const content = data.content?.[0]?.text || '';

      // Extract JSON from response
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const analysis = JSON.parse(jsonMatch[0]) as AITestAnalysis;

        // Update report with analysis
        report.aiAnalysis = analysis;
        this.reports.set(report.id, report);

        return analysis;
      }

      throw new Error('Could not parse AI response');
    } catch (error) {
      debug.error('AI analysis failed:', error);

      // Return fallback analysis
      return this.generateFallbackAnalysis(failedTests);
    }
  }

  private generateFallbackAnalysis(failedTests: TestResult[]): AITestAnalysis {
    const patterns: FailurePattern[] = [];

    // Categorize by error type
    const errorCategories = new Map<string, TestResult[]>();

    for (const test of failedTests) {
      const errorMsg = test.error?.message || 'Unknown error';
      const category = this.categorizeError(errorMsg);

      if (!errorCategories.has(category)) {
        errorCategories.set(category, []);
      }
      errorCategories.get(category)!.push(test);
    }

    for (const [category, tests] of errorCategories) {
      patterns.push({
        pattern: `${category} related failures`,
        count: tests.length,
        affectedTests: tests.map(t => t.title),
        severity: tests.length > 3 ? 'critical' : tests.length > 1 ? 'major' : 'minor',
        suggestedFix: this.getSuggestedFix(category),
        category: category as FailurePattern['category'],
      });
    }

    return {
      summary: `${failedTests.length} test(s) failed across ${patterns.length} failure pattern(s)`,
      failurePatterns: patterns,
      recommendations: [
        'Review and fix the identified failure patterns',
        'Add retry logic for flaky tests',
        'Improve selector stability with data-testid attributes',
      ],
      riskAssessment: failedTests.length > 5 ? 'high' : failedTests.length > 2 ? 'medium' : 'low',
      estimatedFixTime: `${failedTests.length * 15} minutes`,
    };
  }

  private categorizeError(errorMsg: string): string {
    const msg = errorMsg.toLowerCase();

    if (msg.includes('timeout') || msg.includes('exceeded')) return 'timing';
    if (msg.includes('selector') || msg.includes('locator') || msg.includes('element')) return 'selector';
    if (msg.includes('network') || msg.includes('fetch') || msg.includes('request')) return 'network';
    if (msg.includes('expect') || msg.includes('assert') || msg.includes('equal')) return 'assertion';
    if (msg.includes('beforeall') || msg.includes('beforeeach') || msg.includes('setup')) return 'setup';

    return 'unknown';
  }

  private getSuggestedFix(category: string): string {
    const fixes: Record<string, string> = {
      timing: 'Add explicit waits or increase timeout values',
      selector: 'Use more stable selectors like data-testid or aria-label',
      network: 'Mock network requests or add retry logic',
      assertion: 'Review expected values and add better error messages',
      setup: 'Check test fixtures and beforeAll/beforeEach hooks',
      unknown: 'Review error logs and add more detailed assertions',
    };

    return fixes[category] || fixes.unknown;
  }

  // ============================================
  // Trends & Comparison
  // ============================================

  private addTrend(report: TestReport): void {
    this.trends.push({
      date: new Date(report.timestamp).toISOString().split('T')[0],
      timestamp: report.timestamp,
      stats: report.stats,
      reportId: report.id,
    });

    // Keep last 30 days
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    this.trends = this.trends.filter(t => t.timestamp > thirtyDaysAgo);
  }

  getTrends(days: number = 30): TestTrend[] {
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    return this.trends
      .filter(t => t.timestamp > cutoff)
      .sort((a, b) => a.timestamp - b.timestamp);
  }

  compareBrowsers(report: TestReport): BrowserComparison[] {
    const tests = this.flattenTests(report.suites);
    const browserMap = new Map<string, TestResult[]>();

    for (const test of tests) {
      const browser = test.browserName;
      if (!browserMap.has(browser)) {
        browserMap.set(browser, []);
      }
      browserMap.get(browser)!.push(test);
    }

    const comparisons: BrowserComparison[] = [];

    for (const [browser, browserTests] of browserMap) {
      const stats = this.calculateStats(browserTests);
      const failedTitles = browserTests
        .filter(t => t.status === 'failed')
        .map(t => t.title);

      // Find unique failures (not in other browsers)
      const uniqueFailures = failedTitles.filter(title => {
        for (const [otherBrowser, otherTests] of browserMap) {
          if (otherBrowser === browser) continue;
          const otherFailed = otherTests
            .filter(t => t.status === 'failed')
            .map(t => t.title);
          if (otherFailed.includes(title)) return false;
        }
        return true;
      });

      comparisons.push({
        browser,
        stats,
        uniqueFailures,
      });
    }

    return comparisons;
  }

  // ============================================
  // Report Management
  // ============================================

  getReport(id: string): TestReport | undefined {
    return this.reports.get(id);
  }

  getAllReports(): TestReport[] {
    return Array.from(this.reports.values())
      .sort((a, b) => b.timestamp - a.timestamp);
  }

  deleteReport(id: string): boolean {
    return this.reports.delete(id);
  }

  exportReport(report: TestReport): string {
    return JSON.stringify(report, null, 2);
  }

  // ============================================
  // Mock Report Generator (for demo)
  // ============================================

  generateMockReport(): TestReport {
    const mockTests: TestResult[] = [
      {
        id: 'test_1',
        title: 'should display canvas correctly',
        fullTitle: 'Canvas › should display canvas correctly',
        file: 'tests/canvas.spec.ts',
        line: 10,
        status: 'passed',
        duration: 1234,
        retries: 0,
        steps: [],
        attachments: [],
        annotations: [],
        browserName: 'chromium',
        projectName: 'chromium',
      },
      {
        id: 'test_2',
        title: 'should add widget to canvas',
        fullTitle: 'Canvas › should add widget to canvas',
        file: 'tests/canvas.spec.ts',
        line: 25,
        status: 'passed',
        duration: 2345,
        retries: 0,
        steps: [],
        attachments: [],
        annotations: [],
        browserName: 'chromium',
        projectName: 'chromium',
      },
      {
        id: 'test_3',
        title: 'should drag widget to new position',
        fullTitle: 'Canvas › should drag widget to new position',
        file: 'tests/canvas.spec.ts',
        line: 40,
        status: 'failed',
        duration: 5000,
        retries: 1,
        error: {
          message: 'Timeout waiting for locator(".widget-container")',
          stack: 'Error: Timeout waiting for locator\n    at Canvas.spec.ts:45:10',
        },
        steps: [],
        attachments: [
          { name: 'screenshot', contentType: 'image/png', path: '/screenshots/test_3.png' },
        ],
        annotations: [],
        browserName: 'chromium',
        projectName: 'chromium',
      },
      {
        id: 'test_4',
        title: 'should resize widget',
        fullTitle: 'Canvas › should resize widget',
        file: 'tests/canvas.spec.ts',
        line: 55,
        status: 'passed',
        duration: 1800,
        retries: 1,
        steps: [],
        attachments: [],
        annotations: [],
        browserName: 'chromium',
        projectName: 'chromium',
      },
      {
        id: 'test_5',
        title: 'should login successfully',
        fullTitle: 'Auth › should login successfully',
        file: 'tests/auth.spec.ts',
        line: 10,
        status: 'passed',
        duration: 3200,
        retries: 0,
        steps: [],
        attachments: [],
        annotations: [],
        browserName: 'chromium',
        projectName: 'chromium',
      },
    ];

    const suite: TestSuite = {
      id: 'suite_1',
      title: 'Test Suite',
      file: 'tests/',
      tests: mockTests,
      suites: [],
    };

    const stats = this.calculateStats(mockTests);

    const report: TestReport = {
      id: `report_${Date.now()}`,
      name: 'Mock Test Report',
      timestamp: Date.now(),
      duration: mockTests.reduce((sum, t) => sum + t.duration, 0),
      suites: [suite],
      stats,
      config: {
        workers: 4,
        retries: 1,
        timeout: 30000,
        projects: ['chromium', 'firefox', 'webkit'],
      },
    };

    this.reports.set(report.id, report);
    this.addTrend(report);

    return report;
  }
}

// Export singleton
export const TestReportService = new TestReportServiceClass();
export default TestReportService;
