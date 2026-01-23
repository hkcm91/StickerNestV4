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
// Flaky Test Types
// ============================================

export interface FlakyTestInfo {
  /** Unique identifier combining file and title */
  testKey: string;
  /** Test title */
  title: string;
  /** Test file path */
  file: string;
  /** Flakiness score (0-100, higher = more flaky) */
  flakinessScore: number;
  /** Number of times test flipped state (pass->fail or fail->pass) */
  stateFlips: number;
  /** Total runs across all reports */
  totalRuns: number;
  /** Number of times passed */
  passCount: number;
  /** Number of times failed */
  failCount: number;
  /** Number of runs with retries */
  retriedRuns: number;
  /** Average duration in ms */
  avgDuration: number;
  /** Duration variance (high variance can indicate flakiness) */
  durationVariance: number;
  /** First seen timestamp */
  firstSeen: number;
  /** Last seen timestamp */
  lastSeen: number;
  /** History of recent results */
  recentHistory: Array<{
    reportId: string;
    timestamp: number;
    status: TestResult['status'];
    duration: number;
    retries: number;
  }>;
  /** Suggested action based on analysis */
  suggestedAction: 'quarantine' | 'fix' | 'monitor' | 'ignore';
  /** Confidence level in flakiness assessment */
  confidence: 'low' | 'medium' | 'high';
}

export interface FlakyTestSummary {
  /** Total tests analyzed */
  totalTestsAnalyzed: number;
  /** Number of flaky tests detected */
  flakyTestCount: number;
  /** Tests ordered by flakiness score */
  flakyTests: FlakyTestInfo[];
  /** Flakiness by category */
  byCategory: {
    critical: FlakyTestInfo[];   // 80-100 score
    high: FlakyTestInfo[];       // 60-80 score
    medium: FlakyTestInfo[];     // 40-60 score
    low: FlakyTestInfo[];        // 20-40 score
  };
  /** Overall flakiness rate */
  overallFlakinessRate: number;
  /** Trend (improving/worsening/stable) */
  trend: 'improving' | 'worsening' | 'stable';
  /** Reports analyzed */
  reportsAnalyzed: number;
  /** Time window analyzed */
  timeWindow: {
    from: number;
    to: number;
  };
}

// ============================================
// Coverage Types
// ============================================

/** Coverage data for a single file */
export interface FileCoverage {
  path: string;
  filename: string;
  statements: {
    total: number;
    covered: number;
    percentage: number;
  };
  branches: {
    total: number;
    covered: number;
    percentage: number;
  };
  functions: {
    total: number;
    covered: number;
    percentage: number;
  };
  lines: {
    total: number;
    covered: number;
    percentage: number;
  };
  uncoveredLines: number[];
}

/** Coverage summary for the entire project */
export interface CoverageReport {
  id: string;
  name: string;
  timestamp: number;
  summary: {
    statements: { total: number; covered: number; percentage: number };
    branches: { total: number; covered: number; percentage: number };
    functions: { total: number; covered: number; percentage: number };
    lines: { total: number; covered: number; percentage: number };
  };
  files: FileCoverage[];
  /** Thresholds for pass/fail */
  thresholds: {
    statements: number;
    branches: number;
    functions: number;
    lines: number;
  };
  /** Files sorted by coverage (lowest first) */
  lowCoverageFiles: FileCoverage[];
  /** Files with zero coverage */
  uncoveredFiles: FileCoverage[];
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

  // ============================================
  // Flaky Test Detection
  // ============================================

  /**
   * Analyze test history across all reports to detect flaky tests
   * @param days Number of days to analyze (default 30)
   * @param minRuns Minimum runs required to consider a test (default 3)
   */
  detectFlakyTests(days: number = 30, minRuns: number = 3): FlakyTestSummary {
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    const reportsInRange = Array.from(this.reports.values())
      .filter(r => r.timestamp > cutoff)
      .sort((a, b) => a.timestamp - b.timestamp);

    if (reportsInRange.length === 0) {
      return {
        totalTestsAnalyzed: 0,
        flakyTestCount: 0,
        flakyTests: [],
        byCategory: { critical: [], high: [], medium: [], low: [] },
        overallFlakinessRate: 0,
        trend: 'stable',
        reportsAnalyzed: 0,
        timeWindow: { from: cutoff, to: Date.now() },
      };
    }

    // Build test history map
    const testHistory = new Map<string, {
      title: string;
      file: string;
      runs: Array<{
        reportId: string;
        timestamp: number;
        status: TestResult['status'];
        duration: number;
        retries: number;
      }>;
    }>();

    for (const report of reportsInRange) {
      const tests = this.flattenTests(report.suites);

      for (const test of tests) {
        const key = `${test.file}::${test.title}`;

        if (!testHistory.has(key)) {
          testHistory.set(key, {
            title: test.title,
            file: test.file,
            runs: [],
          });
        }

        testHistory.get(key)!.runs.push({
          reportId: report.id,
          timestamp: report.timestamp,
          status: test.status,
          duration: test.duration,
          retries: test.retries,
        });
      }
    }

    // Analyze each test for flakiness
    const flakyTests: FlakyTestInfo[] = [];

    for (const [testKey, history] of testHistory) {
      if (history.runs.length < minRuns) continue;

      const analysis = this.analyzeTestFlakiness(testKey, history);
      if (analysis.flakinessScore > 0) {
        flakyTests.push(analysis);
      }
    }

    // Sort by flakiness score
    flakyTests.sort((a, b) => b.flakinessScore - a.flakinessScore);

    // Categorize
    const critical = flakyTests.filter(t => t.flakinessScore >= 80);
    const high = flakyTests.filter(t => t.flakinessScore >= 60 && t.flakinessScore < 80);
    const medium = flakyTests.filter(t => t.flakinessScore >= 40 && t.flakinessScore < 60);
    const low = flakyTests.filter(t => t.flakinessScore >= 20 && t.flakinessScore < 40);

    // Calculate trend
    const trend = this.calculateFlakinessTrend(reportsInRange);

    return {
      totalTestsAnalyzed: testHistory.size,
      flakyTestCount: flakyTests.length,
      flakyTests,
      byCategory: { critical, high, medium, low },
      overallFlakinessRate: testHistory.size > 0
        ? Math.round((flakyTests.length / testHistory.size) * 100)
        : 0,
      trend,
      reportsAnalyzed: reportsInRange.length,
      timeWindow: {
        from: reportsInRange[0]?.timestamp || cutoff,
        to: reportsInRange[reportsInRange.length - 1]?.timestamp || Date.now(),
      },
    };
  }

  private analyzeTestFlakiness(
    testKey: string,
    history: {
      title: string;
      file: string;
      runs: Array<{
        reportId: string;
        timestamp: number;
        status: TestResult['status'];
        duration: number;
        retries: number;
      }>;
    }
  ): FlakyTestInfo {
    const { title, file, runs } = history;

    // Count results
    const passCount = runs.filter(r => r.status === 'passed').length;
    const failCount = runs.filter(r => r.status === 'failed' || r.status === 'timedOut').length;
    const retriedRuns = runs.filter(r => r.retries > 0).length;
    const totalRuns = runs.length;

    // Count state flips (pass->fail or fail->pass)
    let stateFlips = 0;
    for (let i = 1; i < runs.length; i++) {
      const prevStatus = runs[i - 1].status === 'passed' ? 'pass' : 'fail';
      const currStatus = runs[i].status === 'passed' ? 'pass' : 'fail';
      if (prevStatus !== currStatus) {
        stateFlips++;
      }
    }

    // Calculate duration variance
    const durations = runs.map(r => r.duration);
    const avgDuration = durations.reduce((a, b) => a + b, 0) / durations.length;
    const variance = durations.reduce((sum, d) => sum + Math.pow(d - avgDuration, 2), 0) / durations.length;
    const durationVariance = Math.sqrt(variance);

    // Calculate flakiness score (0-100)
    let flakinessScore = 0;

    // Score based on state flips (most important indicator)
    // Max 40 points
    const flipRate = stateFlips / (totalRuns - 1);
    flakinessScore += Math.min(flipRate * 100, 40);

    // Score based on pass/fail ratio being close to 50/50
    // Max 25 points
    const passRate = passCount / totalRuns;
    const ratioScore = 1 - Math.abs(passRate - 0.5) * 2; // 1 at 50%, 0 at 0% or 100%
    flakinessScore += ratioScore * 25;

    // Score based on retries
    // Max 20 points
    const retryRate = retriedRuns / totalRuns;
    flakinessScore += retryRate * 20;

    // Score based on duration variance (normalized)
    // Max 15 points
    const cvDuration = avgDuration > 0 ? durationVariance / avgDuration : 0;
    flakinessScore += Math.min(cvDuration * 30, 15);

    // Round to whole number
    flakinessScore = Math.round(flakinessScore);

    // Determine suggested action
    let suggestedAction: FlakyTestInfo['suggestedAction'];
    if (flakinessScore >= 80) {
      suggestedAction = 'quarantine';
    } else if (flakinessScore >= 60) {
      suggestedAction = 'fix';
    } else if (flakinessScore >= 30) {
      suggestedAction = 'monitor';
    } else {
      suggestedAction = 'ignore';
    }

    // Determine confidence
    let confidence: FlakyTestInfo['confidence'];
    if (totalRuns >= 10) {
      confidence = 'high';
    } else if (totalRuns >= 5) {
      confidence = 'medium';
    } else {
      confidence = 'low';
    }

    return {
      testKey,
      title,
      file,
      flakinessScore,
      stateFlips,
      totalRuns,
      passCount,
      failCount,
      retriedRuns,
      avgDuration,
      durationVariance,
      firstSeen: runs[0]?.timestamp || 0,
      lastSeen: runs[runs.length - 1]?.timestamp || 0,
      recentHistory: runs.slice(-10), // Keep last 10 runs
      suggestedAction,
      confidence,
    };
  }

  private calculateFlakinessTrend(
    reports: TestReport[]
  ): 'improving' | 'worsening' | 'stable' {
    if (reports.length < 2) return 'stable';

    // Compare first half vs second half
    const midpoint = Math.floor(reports.length / 2);
    const firstHalf = reports.slice(0, midpoint);
    const secondHalf = reports.slice(midpoint);

    const firstHalfFlaky = firstHalf.reduce((sum, r) => sum + r.stats.flaky, 0) / firstHalf.length;
    const secondHalfFlaky = secondHalf.reduce((sum, r) => sum + r.stats.flaky, 0) / secondHalf.length;

    const diff = secondHalfFlaky - firstHalfFlaky;
    const threshold = 0.5; // Need at least 0.5 change to be considered significant

    if (diff < -threshold) return 'improving';
    if (diff > threshold) return 'worsening';
    return 'stable';
  }

  /**
   * Get flaky test info for a specific test
   */
  getFlakyTestInfo(testKey: string): FlakyTestInfo | null {
    const summary = this.detectFlakyTests();
    return summary.flakyTests.find(t => t.testKey === testKey) || null;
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
  // Coverage Parsing
  // ============================================

  private coverageReports: Map<string, CoverageReport> = new Map();

  /**
   * Parse a V8 or Istanbul coverage JSON report
   * Supports both vitest and jest coverage formats
   */
  parseCoverageReport(
    jsonData: unknown,
    name?: string,
    thresholds?: Partial<CoverageReport['thresholds']>
  ): CoverageReport {
    const data = jsonData as Record<string, unknown>;

    // Default thresholds
    const defaultThresholds: CoverageReport['thresholds'] = {
      statements: 80,
      branches: 70,
      functions: 80,
      lines: 80,
      ...thresholds,
    };

    // Detect format and parse accordingly
    const files: FileCoverage[] = [];

    // V8 / Vitest format
    if (Array.isArray(data) || (data.result && Array.isArray(data.result))) {
      const results = Array.isArray(data) ? data : (data.result as unknown[]);
      for (const item of results) {
        const fileCov = this.parseV8FileCoverage(item as Record<string, unknown>);
        if (fileCov) files.push(fileCov);
      }
    }
    // Istanbul format (coverage-final.json)
    else if (typeof data === 'object' && !Array.isArray(data)) {
      for (const [path, coverage] of Object.entries(data)) {
        const fileCov = this.parseIstanbulFileCoverage(path, coverage as Record<string, unknown>);
        if (fileCov) files.push(fileCov);
      }
    }

    // Calculate summary
    const summary = this.calculateCoverageSummary(files);

    // Find low coverage and uncovered files
    const lowCoverageFiles = files
      .filter(f => f.lines.percentage < defaultThresholds.lines && f.lines.percentage > 0)
      .sort((a, b) => a.lines.percentage - b.lines.percentage);

    const uncoveredFiles = files
      .filter(f => f.lines.percentage === 0)
      .sort((a, b) => a.path.localeCompare(b.path));

    const report: CoverageReport = {
      id: `coverage_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      name: name || `Coverage ${new Date().toLocaleString()}`,
      timestamp: Date.now(),
      summary,
      files: files.sort((a, b) => a.path.localeCompare(b.path)),
      thresholds: defaultThresholds,
      lowCoverageFiles,
      uncoveredFiles,
    };

    this.coverageReports.set(report.id, report);
    return report;
  }

  private parseV8FileCoverage(data: Record<string, unknown>): FileCoverage | null {
    const url = data.url as string || data.scriptId as string || '';
    if (!url || url.includes('node_modules')) return null;

    // Extract path from URL
    const path = url.replace(/^file:\/\//, '').replace(/\\/g, '/');
    const filename = path.split('/').pop() || path;

    // V8 coverage uses ranges for functions and blocks
    const functions = data.functions as Array<{ functionName: string; ranges: Array<{ count: number }> }> || [];

    let totalStatements = 0;
    let coveredStatements = 0;
    let totalFunctions = functions.length;
    let coveredFunctions = 0;
    const uncoveredLines: number[] = [];

    for (const fn of functions) {
      if (fn.ranges?.[0]?.count > 0) {
        coveredFunctions++;
      }
      for (const range of fn.ranges || []) {
        totalStatements++;
        if (range.count > 0) {
          coveredStatements++;
        }
      }
    }

    // Calculate percentages
    const stmtPct = totalStatements > 0 ? Math.round((coveredStatements / totalStatements) * 100) : 0;
    const fnPct = totalFunctions > 0 ? Math.round((coveredFunctions / totalFunctions) * 100) : 0;

    return {
      path,
      filename,
      statements: { total: totalStatements, covered: coveredStatements, percentage: stmtPct },
      branches: { total: 0, covered: 0, percentage: 0 }, // V8 doesn't track branches the same way
      functions: { total: totalFunctions, covered: coveredFunctions, percentage: fnPct },
      lines: { total: totalStatements, covered: coveredStatements, percentage: stmtPct }, // Approximate
      uncoveredLines,
    };
  }

  private parseIstanbulFileCoverage(path: string, data: Record<string, unknown>): FileCoverage | null {
    if (path.includes('node_modules')) return null;

    const filename = path.split('/').pop() || path;

    // Istanbul format has statementMap, fnMap, branchMap, s, f, b
    const statementMap = data.statementMap as Record<string, unknown> || {};
    const fnMap = data.fnMap as Record<string, unknown> || {};
    const branchMap = data.branchMap as Record<string, unknown> || {};
    const s = data.s as Record<string, number> || {};
    const f = data.f as Record<string, number> || {};
    const b = data.b as Record<string, number[]> || {};

    // Calculate statement coverage
    const stmtKeys = Object.keys(s);
    const totalStatements = stmtKeys.length;
    const coveredStatements = stmtKeys.filter(k => s[k] > 0).length;

    // Calculate function coverage
    const fnKeys = Object.keys(f);
    const totalFunctions = fnKeys.length;
    const coveredFunctions = fnKeys.filter(k => f[k] > 0).length;

    // Calculate branch coverage
    const branchKeys = Object.keys(b);
    let totalBranches = 0;
    let coveredBranches = 0;
    for (const key of branchKeys) {
      const branches = b[key];
      totalBranches += branches.length;
      coveredBranches += branches.filter(c => c > 0).length;
    }

    // Find uncovered lines
    const uncoveredLines: number[] = [];
    for (const [key, count] of Object.entries(s)) {
      if (count === 0) {
        const stmt = statementMap[key] as { start?: { line: number } } | undefined;
        if (stmt?.start?.line) {
          uncoveredLines.push(stmt.start.line);
        }
      }
    }

    // Calculate line coverage (using statements as proxy)
    const lineMap = data.lineMap as Record<string, number> | undefined;
    let totalLines = totalStatements;
    let coveredLines = coveredStatements;

    if (lineMap) {
      const lineKeys = Object.keys(lineMap);
      totalLines = lineKeys.length;
      coveredLines = lineKeys.filter(k => lineMap[k] > 0).length;
    }

    const stmtPct = totalStatements > 0 ? Math.round((coveredStatements / totalStatements) * 100) : 0;
    const fnPct = totalFunctions > 0 ? Math.round((coveredFunctions / totalFunctions) * 100) : 0;
    const branchPct = totalBranches > 0 ? Math.round((coveredBranches / totalBranches) * 100) : 0;
    const linePct = totalLines > 0 ? Math.round((coveredLines / totalLines) * 100) : 0;

    return {
      path,
      filename,
      statements: { total: totalStatements, covered: coveredStatements, percentage: stmtPct },
      branches: { total: totalBranches, covered: coveredBranches, percentage: branchPct },
      functions: { total: totalFunctions, covered: coveredFunctions, percentage: fnPct },
      lines: { total: totalLines, covered: coveredLines, percentage: linePct },
      uncoveredLines: [...new Set(uncoveredLines)].sort((a, b) => a - b),
    };
  }

  private calculateCoverageSummary(
    files: FileCoverage[]
  ): CoverageReport['summary'] {
    const totals = {
      statements: { total: 0, covered: 0 },
      branches: { total: 0, covered: 0 },
      functions: { total: 0, covered: 0 },
      lines: { total: 0, covered: 0 },
    };

    for (const file of files) {
      totals.statements.total += file.statements.total;
      totals.statements.covered += file.statements.covered;
      totals.branches.total += file.branches.total;
      totals.branches.covered += file.branches.covered;
      totals.functions.total += file.functions.total;
      totals.functions.covered += file.functions.covered;
      totals.lines.total += file.lines.total;
      totals.lines.covered += file.lines.covered;
    }

    return {
      statements: {
        total: totals.statements.total,
        covered: totals.statements.covered,
        percentage: totals.statements.total > 0
          ? Math.round((totals.statements.covered / totals.statements.total) * 100)
          : 0,
      },
      branches: {
        total: totals.branches.total,
        covered: totals.branches.covered,
        percentage: totals.branches.total > 0
          ? Math.round((totals.branches.covered / totals.branches.total) * 100)
          : 0,
      },
      functions: {
        total: totals.functions.total,
        covered: totals.functions.covered,
        percentage: totals.functions.total > 0
          ? Math.round((totals.functions.covered / totals.functions.total) * 100)
          : 0,
      },
      lines: {
        total: totals.lines.total,
        covered: totals.lines.covered,
        percentage: totals.lines.total > 0
          ? Math.round((totals.lines.covered / totals.lines.total) * 100)
          : 0,
      },
    };
  }

  /**
   * Generate a mock coverage report for demo purposes
   */
  generateMockCoverageReport(): CoverageReport {
    const mockFiles: FileCoverage[] = [
      {
        path: 'src/components/Canvas.tsx',
        filename: 'Canvas.tsx',
        statements: { total: 150, covered: 135, percentage: 90 },
        branches: { total: 40, covered: 32, percentage: 80 },
        functions: { total: 25, covered: 23, percentage: 92 },
        lines: { total: 140, covered: 126, percentage: 90 },
        uncoveredLines: [45, 78, 102, 145, 180, 210, 215, 220, 225, 230, 235, 240, 245, 250],
      },
      {
        path: 'src/components/Widget.tsx',
        filename: 'Widget.tsx',
        statements: { total: 80, covered: 72, percentage: 90 },
        branches: { total: 20, covered: 16, percentage: 80 },
        functions: { total: 12, covered: 11, percentage: 92 },
        lines: { total: 75, covered: 68, percentage: 91 },
        uncoveredLines: [34, 67, 89, 112, 145, 167, 189],
      },
      {
        path: 'src/services/auth/AuthService.ts',
        filename: 'AuthService.ts',
        statements: { total: 60, covered: 42, percentage: 70 },
        branches: { total: 15, covered: 9, percentage: 60 },
        functions: { total: 10, covered: 7, percentage: 70 },
        lines: { total: 55, covered: 39, percentage: 71 },
        uncoveredLines: [23, 45, 67, 89, 102, 115, 127, 139, 151, 163, 175, 187, 199, 211, 223, 235],
      },
      {
        path: 'src/utils/helpers.ts',
        filename: 'helpers.ts',
        statements: { total: 40, covered: 38, percentage: 95 },
        branches: { total: 8, covered: 7, percentage: 88 },
        functions: { total: 8, covered: 8, percentage: 100 },
        lines: { total: 38, covered: 36, percentage: 95 },
        uncoveredLines: [12, 78],
      },
      {
        path: 'src/stores/canvasStore.ts',
        filename: 'canvasStore.ts',
        statements: { total: 100, covered: 85, percentage: 85 },
        branches: { total: 25, covered: 20, percentage: 80 },
        functions: { total: 15, covered: 13, percentage: 87 },
        lines: { total: 95, covered: 81, percentage: 85 },
        uncoveredLines: [34, 56, 78, 100, 122, 144, 166, 188, 210, 232, 254, 276, 298, 320],
      },
      {
        path: 'src/services/api/ApiClient.ts',
        filename: 'ApiClient.ts',
        statements: { total: 50, covered: 20, percentage: 40 },
        branches: { total: 12, covered: 4, percentage: 33 },
        functions: { total: 8, covered: 3, percentage: 38 },
        lines: { total: 48, covered: 19, percentage: 40 },
        uncoveredLines: [10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 100, 105, 110, 115, 120, 125, 130, 135, 140, 145, 150],
      },
      {
        path: 'src/legacy/OldComponent.ts',
        filename: 'OldComponent.ts',
        statements: { total: 30, covered: 0, percentage: 0 },
        branches: { total: 8, covered: 0, percentage: 0 },
        functions: { total: 5, covered: 0, percentage: 0 },
        lines: { total: 28, covered: 0, percentage: 0 },
        uncoveredLines: Array.from({ length: 28 }, (_, i) => i + 1),
      },
    ];

    const summary = this.calculateCoverageSummary(mockFiles);
    const thresholds = { statements: 80, branches: 70, functions: 80, lines: 80 };

    const report: CoverageReport = {
      id: `coverage_${Date.now()}`,
      name: 'Mock Coverage Report',
      timestamp: Date.now(),
      summary,
      files: mockFiles,
      thresholds,
      lowCoverageFiles: mockFiles.filter(f => f.lines.percentage < thresholds.lines && f.lines.percentage > 0),
      uncoveredFiles: mockFiles.filter(f => f.lines.percentage === 0),
    };

    this.coverageReports.set(report.id, report);
    return report;
  }

  /**
   * Get a coverage report by ID
   */
  getCoverageReport(id: string): CoverageReport | undefined {
    return this.coverageReports.get(id);
  }

  /**
   * Get all coverage reports
   */
  getAllCoverageReports(): CoverageReport[] {
    return Array.from(this.coverageReports.values())
      .sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * Delete a coverage report
   */
  deleteCoverageReport(id: string): boolean {
    return this.coverageReports.delete(id);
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
