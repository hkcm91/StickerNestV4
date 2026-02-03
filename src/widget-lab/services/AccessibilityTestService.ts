/**
 * StickerNest Widget Lab - Accessibility Test Service
 *
 * Tests widget accessibility compliance:
 * - WCAG 2.1 criteria
 * - Keyboard navigation
 * - Screen reader compatibility
 * - Color contrast
 * - ARIA attributes
 */

import type { WidgetInstance } from '../../types/domain';
import type {
  AccessibilityLevel,
  AccessibilityIssue,
  AccessibilityTestResult,
} from '../types/testing.types';

// =============================================================================
// CONSTANTS
// =============================================================================

// WCAG 2.1 Criteria checked
const WCAG_CRITERIA = {
  // Level A
  '1.1.1': { level: 'A' as const, name: 'Non-text Content', description: 'All non-text content has text alternatives' },
  '1.3.1': { level: 'A' as const, name: 'Info and Relationships', description: 'Information and structure can be programmatically determined' },
  '2.1.1': { level: 'A' as const, name: 'Keyboard', description: 'All functionality is available from keyboard' },
  '2.1.2': { level: 'A' as const, name: 'No Keyboard Trap', description: 'Keyboard focus is not trapped' },
  '2.4.1': { level: 'A' as const, name: 'Bypass Blocks', description: 'Mechanism to bypass repeated content' },
  '4.1.1': { level: 'A' as const, name: 'Parsing', description: 'No significant HTML errors' },
  '4.1.2': { level: 'A' as const, name: 'Name, Role, Value', description: 'UI components have accessible names and roles' },

  // Level AA
  '1.4.3': { level: 'AA' as const, name: 'Contrast (Minimum)', description: 'Text has 4.5:1 contrast ratio' },
  '1.4.4': { level: 'AA' as const, name: 'Resize Text', description: 'Text can be resized to 200%' },
  '2.4.6': { level: 'AA' as const, name: 'Headings and Labels', description: 'Headings and labels describe topic or purpose' },
  '2.4.7': { level: 'AA' as const, name: 'Focus Visible', description: 'Keyboard focus is visible' },

  // Level AAA
  '1.4.6': { level: 'AAA' as const, name: 'Contrast (Enhanced)', description: 'Text has 7:1 contrast ratio' },
  '2.4.9': { level: 'AAA' as const, name: 'Link Purpose', description: 'Link purpose is clear from link text alone' },
};

// =============================================================================
// SERVICE CLASS
// =============================================================================

export class AccessibilityTestService {
  private results: Map<string, AccessibilityTestResult> = new Map();

  /**
   * Run all accessibility tests on a widget
   */
  async runAllTests(
    widget: WidgetInstance,
    level: AccessibilityLevel = 'AA'
  ): Promise<AccessibilityTestResult> {
    const html = widget.metadata?.generatedContent?.html || '';
    const issues: AccessibilityIssue[] = [];
    const passedCriteria: string[] = [];
    const failedCriteria: string[] = [];

    // Run all checks
    const checks = [
      this.checkAltText(html),
      this.checkARIAAttributes(html),
      this.checkKeyboardAccess(html),
      this.checkFocusManagement(html),
      this.checkColorContrast(html),
      this.checkHeadingStructure(html),
      this.checkFormLabels(html),
      this.checkLinkText(html),
      this.checkTabIndex(html),
      this.checkButtonAccessibility(html),
    ];

    for (const check of checks) {
      if (check.issues.length > 0) {
        issues.push(...check.issues);
        failedCriteria.push(...check.failedCriteria);
      } else {
        passedCriteria.push(...check.passedCriteria);
      }
    }

    // Filter issues by level
    const levelOrder: AccessibilityLevel[] = ['A', 'AA', 'AAA'];
    const maxLevelIndex = levelOrder.indexOf(level);
    const filteredIssues = issues.filter(issue => {
      const issueLevel = issue.level;
      return levelOrder.indexOf(issueLevel) <= maxLevelIndex;
    });

    // Calculate score (0-100)
    const totalChecks = passedCriteria.length + failedCriteria.length;
    const score = totalChecks > 0 ? Math.round((passedCriteria.length / totalChecks) * 100) : 100;

    // Determine status
    const hasErrors = filteredIssues.some(i => i.type === 'error');
    const hasWarnings = filteredIssues.some(i => i.type === 'warning');
    const status: AccessibilityTestResult['status'] = hasErrors ? 'fail' : hasWarnings ? 'warning' : 'pass';

    const result: AccessibilityTestResult = {
      widgetId: widget.id,
      timestamp: Date.now(),
      level,
      status,
      issues: filteredIssues,
      passedCriteria: [...new Set(passedCriteria)],
      failedCriteria: [...new Set(failedCriteria)],
      score,
    };

    this.results.set(widget.id, result);
    return result;
  }

  /**
   * Check for alt text on images
   */
  checkAltText(html: string): {
    issues: AccessibilityIssue[];
    passedCriteria: string[];
    failedCriteria: string[];
  } {
    const issues: AccessibilityIssue[] = [];
    const passedCriteria: string[] = [];
    const failedCriteria: string[] = [];

    // Find images without alt text
    const imgWithoutAlt = /<img(?![^>]*alt\s*=)[^>]*>/gi;
    const matches = html.match(imgWithoutAlt) || [];

    if (matches.length > 0) {
      issues.push({
        id: 'img-no-alt',
        type: 'error',
        wcagCriteria: '1.1.1',
        level: 'A',
        message: `${matches.length} image(s) missing alt attribute`,
        suggestion: 'Add alt attribute to all <img> elements. Use alt="" for decorative images.',
      });
      failedCriteria.push('1.1.1');
    } else {
      passedCriteria.push('1.1.1');
    }

    // Check for empty alt on important images
    const emptyAlt = /<img[^>]*alt\s*=\s*["']\s*["'][^>]*>/gi;
    const emptyMatches = html.match(emptyAlt) || [];

    if (emptyMatches.length > 3) {
      issues.push({
        id: 'img-empty-alt',
        type: 'warning',
        wcagCriteria: '1.1.1',
        level: 'A',
        message: `${emptyMatches.length} image(s) have empty alt text`,
        suggestion: 'Ensure alt="" is only used for decorative images',
      });
    }

    return { issues, passedCriteria, failedCriteria };
  }

  /**
   * Check ARIA attributes
   */
  checkARIAAttributes(html: string): {
    issues: AccessibilityIssue[];
    passedCriteria: string[];
    failedCriteria: string[];
  } {
    const issues: AccessibilityIssue[] = [];
    const passedCriteria: string[] = [];
    const failedCriteria: string[] = [];

    // Check for interactive elements without roles
    const interactiveWithoutRole = /<div[^>]*(?:onClick|onKeyDown)[^>]*(?!role\s*=)[^>]*>/gi;
    const matches = html.match(interactiveWithoutRole) || [];

    if (matches.length > 0) {
      issues.push({
        id: 'div-interactive-no-role',
        type: 'error',
        wcagCriteria: '4.1.2',
        level: 'A',
        message: `${matches.length} interactive div(s) missing role attribute`,
        suggestion: 'Add role="button" or appropriate role to interactive div elements',
      });
      failedCriteria.push('4.1.2');
    }

    // Check for aria-label on icon-only buttons
    const iconButtons = /<button[^>]*>[^<]*<(?:svg|i|span)[^>]*class[^>]*icon[^>]*>[^<]*<\/(?:svg|i|span)>[^<]*<\/button>/gi;
    const iconButtonsWithoutLabel = html.match(iconButtons)?.filter(
      btn => !btn.includes('aria-label')
    ) || [];

    if (iconButtonsWithoutLabel.length > 0) {
      issues.push({
        id: 'button-no-label',
        type: 'error',
        wcagCriteria: '4.1.2',
        level: 'A',
        message: `${iconButtonsWithoutLabel.length} icon-only button(s) missing aria-label`,
        suggestion: 'Add aria-label to buttons that only contain icons',
      });
      failedCriteria.push('4.1.2');
    }

    // Check for valid ARIA roles
    const hasRole = /role\s*=\s*["'][^"']+["']/i.test(html);
    if (hasRole) {
      passedCriteria.push('4.1.2');
    }

    return { issues, passedCriteria, failedCriteria };
  }

  /**
   * Check keyboard accessibility
   */
  checkKeyboardAccess(html: string): {
    issues: AccessibilityIssue[];
    passedCriteria: string[];
    failedCriteria: string[];
  } {
    const issues: AccessibilityIssue[] = [];
    const passedCriteria: string[] = [];
    const failedCriteria: string[] = [];

    // Check for mouse-only handlers without keyboard equivalents
    const mouseOnlyPatterns = [
      { pattern: /onMouseDown(?![^>]*onKeyDown)/gi, handler: 'onMouseDown' },
      { pattern: /onMouseUp(?![^>]*onKeyUp)/gi, handler: 'onMouseUp' },
      { pattern: /onDoubleClick(?![^>]*onKeyDown)/gi, handler: 'onDoubleClick' },
    ];

    for (const { pattern, handler } of mouseOnlyPatterns) {
      const matches = html.match(pattern) || [];
      if (matches.length > 0) {
        issues.push({
          id: `keyboard-${handler.toLowerCase()}`,
          type: 'warning',
          wcagCriteria: '2.1.1',
          level: 'A',
          message: `${handler} used without keyboard equivalent`,
          suggestion: `Add corresponding keyboard handler (e.g., onKeyDown) for ${handler}`,
        });
        failedCriteria.push('2.1.1');
      }
    }

    // Check for tabindex > 0 (bad practice)
    const badTabindex = /tabindex\s*=\s*["']([2-9]|\d{2,})["']/gi;
    const tabMatches = html.match(badTabindex) || [];

    if (tabMatches.length > 0) {
      issues.push({
        id: 'tabindex-positive',
        type: 'warning',
        wcagCriteria: '2.4.3',
        level: 'A',
        message: 'Using positive tabindex values disrupts natural tab order',
        suggestion: 'Use tabindex="0" or "-1" instead of positive values',
      });
    }

    if (!failedCriteria.includes('2.1.1')) {
      passedCriteria.push('2.1.1');
    }

    return { issues, passedCriteria, failedCriteria };
  }

  /**
   * Check focus management
   */
  checkFocusManagement(html: string): {
    issues: AccessibilityIssue[];
    passedCriteria: string[];
    failedCriteria: string[];
  } {
    const issues: AccessibilityIssue[] = [];
    const passedCriteria: string[] = [];
    const failedCriteria: string[] = [];

    // Check for outline: none without alternative focus style
    const outlineNone = /outline\s*:\s*none|outline\s*:\s*0/gi;
    const focusVisible = /:focus-visible|:focus\s*{[^}]*(?:outline|border|box-shadow)/gi;

    const hasOutlineNone = outlineNone.test(html);
    const hasFocusStyle = focusVisible.test(html);

    if (hasOutlineNone && !hasFocusStyle) {
      issues.push({
        id: 'focus-not-visible',
        type: 'error',
        wcagCriteria: '2.4.7',
        level: 'AA',
        message: 'Focus outline removed without alternative focus indicator',
        suggestion: 'Provide a visible focus indicator using :focus or :focus-visible',
      });
      failedCriteria.push('2.4.7');
    } else {
      passedCriteria.push('2.4.7');
    }

    return { issues, passedCriteria, failedCriteria };
  }

  /**
   * Check color contrast (basic check)
   */
  checkColorContrast(html: string): {
    issues: AccessibilityIssue[];
    passedCriteria: string[];
    failedCriteria: string[];
  } {
    const issues: AccessibilityIssue[] = [];
    const passedCriteria: string[] = [];
    const failedCriteria: string[] = [];

    // Check for potentially low contrast combinations
    const lowContrastPatterns = [
      { fg: '#999', bg: '#ccc', name: 'light gray on gray' },
      { fg: '#666', bg: '#888', name: 'gray on gray' },
      { fg: 'yellow', bg: 'white', name: 'yellow on white' },
      { fg: '#fff', bg: '#ff0', name: 'white on yellow' },
    ];

    for (const { fg, bg, name } of lowContrastPatterns) {
      if (html.includes(fg) && html.includes(bg)) {
        issues.push({
          id: 'low-contrast-detected',
          type: 'warning',
          wcagCriteria: '1.4.3',
          level: 'AA',
          message: `Potential low contrast: ${name}`,
          suggestion: 'Ensure text has at least 4.5:1 contrast ratio',
        });
        failedCriteria.push('1.4.3');
      }
    }

    // Check for theme token usage (good practice)
    const usesThemeTokens = /theme\.(text|bg|accent)/i.test(html);
    if (usesThemeTokens) {
      passedCriteria.push('1.4.3'); // Assume theme tokens have proper contrast
    }

    return { issues, passedCriteria, failedCriteria };
  }

  /**
   * Check heading structure
   */
  checkHeadingStructure(html: string): {
    issues: AccessibilityIssue[];
    passedCriteria: string[];
    failedCriteria: string[];
  } {
    const issues: AccessibilityIssue[] = [];
    const passedCriteria: string[] = [];
    const failedCriteria: string[] = [];

    // Check for skipped heading levels
    const headings = html.match(/<h([1-6])[^>]*>/gi) || [];
    const levels = headings.map(h => parseInt(h.match(/<h([1-6])/i)?.[1] || '0'));

    if (levels.length > 0) {
      for (let i = 1; i < levels.length; i++) {
        if (levels[i] - levels[i - 1] > 1) {
          issues.push({
            id: 'heading-skip',
            type: 'warning',
            wcagCriteria: '1.3.1',
            level: 'A',
            message: `Heading level skipped from h${levels[i - 1]} to h${levels[i]}`,
            suggestion: 'Use sequential heading levels without skipping',
          });
          failedCriteria.push('1.3.1');
          break;
        }
      }
    }

    if (!failedCriteria.includes('1.3.1')) {
      passedCriteria.push('1.3.1');
    }

    return { issues, passedCriteria, failedCriteria };
  }

  /**
   * Check form labels
   */
  checkFormLabels(html: string): {
    issues: AccessibilityIssue[];
    passedCriteria: string[];
    failedCriteria: string[];
  } {
    const issues: AccessibilityIssue[] = [];
    const passedCriteria: string[] = [];
    const failedCriteria: string[] = [];

    // Find inputs without labels or aria-label
    const inputsWithoutLabel = /<input(?![^>]*(?:aria-label|aria-labelledby|id\s*=\s*["'][^"']+["'][^>]*<label[^>]*for))[^>]*>/gi;
    const matches = html.match(inputsWithoutLabel) || [];

    // Filter out hidden and submit inputs
    const filteredMatches = matches.filter(
      m => !m.includes('type="hidden"') && !m.includes('type="submit"') && !m.includes('type="button"')
    );

    if (filteredMatches.length > 0) {
      issues.push({
        id: 'input-no-label',
        type: 'error',
        wcagCriteria: '1.3.1',
        level: 'A',
        message: `${filteredMatches.length} form input(s) missing label`,
        suggestion: 'Add <label for="..."> or aria-label to form inputs',
      });
      failedCriteria.push('1.3.1');
    } else {
      passedCriteria.push('1.3.1');
    }

    return { issues, passedCriteria, failedCriteria };
  }

  /**
   * Check link text
   */
  checkLinkText(html: string): {
    issues: AccessibilityIssue[];
    passedCriteria: string[];
    failedCriteria: string[];
  } {
    const issues: AccessibilityIssue[] = [];
    const passedCriteria: string[] = [];
    const failedCriteria: string[] = [];

    // Check for generic link text
    const genericLinkTexts = ['click here', 'here', 'read more', 'more', 'link'];
    const linkPattern = /<a[^>]*>([^<]+)<\/a>/gi;
    let match;

    while ((match = linkPattern.exec(html)) !== null) {
      const linkText = match[1].toLowerCase().trim();
      if (genericLinkTexts.includes(linkText)) {
        issues.push({
          id: 'link-generic-text',
          type: 'warning',
          wcagCriteria: '2.4.9',
          level: 'AAA',
          message: `Generic link text found: "${match[1]}"`,
          suggestion: 'Use descriptive link text that explains the destination',
        });
        failedCriteria.push('2.4.9');
      }
    }

    if (!failedCriteria.includes('2.4.9')) {
      passedCriteria.push('2.4.9');
    }

    return { issues, passedCriteria, failedCriteria };
  }

  /**
   * Check tab index usage
   */
  checkTabIndex(html: string): {
    issues: AccessibilityIssue[];
    passedCriteria: string[];
    failedCriteria: string[];
  } {
    const issues: AccessibilityIssue[] = [];
    const passedCriteria: string[] = [];
    const failedCriteria: string[] = [];

    // Check for tabindex="-1" on focusable elements that should be reachable
    const negativeTabindex = /tabindex\s*=\s*["']-1["']/gi;
    const positiveTabindex = /tabindex\s*=\s*["'][1-9]/gi;

    const negativeCount = (html.match(negativeTabindex) || []).length;
    const positiveCount = (html.match(positiveTabindex) || []).length;

    if (positiveCount > 0) {
      issues.push({
        id: 'tabindex-positive',
        type: 'warning',
        wcagCriteria: '2.4.3',
        level: 'A',
        message: `${positiveCount} element(s) with positive tabindex`,
        suggestion: 'Avoid positive tabindex values; reorder DOM instead',
      });
    }

    if (negativeCount > 5) {
      issues.push({
        id: 'tabindex-many-negative',
        type: 'info',
        wcagCriteria: '2.1.1',
        level: 'A',
        message: `${negativeCount} elements removed from tab order`,
        suggestion: 'Ensure all interactive elements remain keyboard accessible',
      });
    }

    passedCriteria.push('2.4.3');
    return { issues, passedCriteria, failedCriteria };
  }

  /**
   * Check button accessibility
   */
  checkButtonAccessibility(html: string): {
    issues: AccessibilityIssue[];
    passedCriteria: string[];
    failedCriteria: string[];
  } {
    const issues: AccessibilityIssue[] = [];
    const passedCriteria: string[] = [];
    const failedCriteria: string[] = [];

    // Check for div/span used as buttons without proper semantics
    const fakeButtons = /<(?:div|span)[^>]*onClick[^>]*(?!role\s*=\s*["']button["'])/gi;
    const matches = html.match(fakeButtons) || [];

    if (matches.length > 0) {
      issues.push({
        id: 'fake-button',
        type: 'error',
        wcagCriteria: '4.1.2',
        level: 'A',
        message: `${matches.length} clickable element(s) should be <button> or have role="button"`,
        suggestion: 'Use <button> element or add role="button" and keyboard handling',
      });
      failedCriteria.push('4.1.2');
    }

    // Check for buttons without type
    const buttonWithoutType = /<button(?![^>]*type\s*=)[^>]*>/gi;
    const typeMatches = html.match(buttonWithoutType) || [];

    if (typeMatches.length > 0) {
      issues.push({
        id: 'button-no-type',
        type: 'info',
        wcagCriteria: '4.1.1',
        level: 'A',
        message: `${typeMatches.length} button(s) missing type attribute`,
        suggestion: 'Add type="button" to prevent form submission',
      });
    }

    if (!failedCriteria.includes('4.1.2')) {
      passedCriteria.push('4.1.2');
    }

    return { issues, passedCriteria, failedCriteria };
  }

  /**
   * Get cached result for a widget
   */
  getResult(widgetId: string): AccessibilityTestResult | undefined {
    return this.results.get(widgetId);
  }

  /**
   * Clear cached results
   */
  clearResults(): void {
    this.results.clear();
  }

  /**
   * Get summary report
   */
  getSummary(result: AccessibilityTestResult): string {
    const lines: string[] = [
      `[ACCESSIBILITY REPORT]`,
      '━'.repeat(40),
      `Level: ${result.level}`,
      `Status: ${result.status.toUpperCase()}`,
      `Score: ${result.score}/100`,
      '',
    ];

    if (result.issues.length > 0) {
      lines.push('Issues:');
      for (const issue of result.issues) {
        const icon = issue.type === 'error' ? '✗' : issue.type === 'warning' ? '⚠' : 'ℹ';
        lines.push(`  ${icon} [${issue.wcagCriteria}] ${issue.message}`);
      }
    } else {
      lines.push('No issues found!');
    }

    return lines.join('\n');
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let instance: AccessibilityTestService | null = null;

export function getAccessibilityTestService(): AccessibilityTestService {
  if (!instance) {
    instance = new AccessibilityTestService();
  }
  return instance;
}
