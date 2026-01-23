/**
 * StickerNest v2 - Test Generator Service
 * AI-powered Playwright test generation from recorded sessions
 */

import { debug } from '../../utils/debug';
import type { RecordingSession, RecordedAction, ActionType } from './TestRecorderService';

// ============================================
// Types
// ============================================

export interface GeneratedTest {
  id: string;
  name: string;
  description: string;
  code: string;
  session: RecordingSession;
  generatedAt: number;
  framework: 'playwright' | 'cypress' | 'jest';
}

export interface TestGenerationOptions {
  framework: 'playwright' | 'cypress' | 'jest';
  includeComments: boolean;
  usePageObjects: boolean;
  addAssertions: boolean;
  groupSimilarActions: boolean;
  timeout: number;
}

export interface AIEnhancementRequest {
  session: RecordingSession;
  instruction: string;
  context?: string;
}

export interface AIEnhancementResponse {
  enhancedCode: string;
  suggestions: string[];
  warnings: string[];
}

// ============================================
// Default Options
// ============================================

const DEFAULT_OPTIONS: TestGenerationOptions = {
  framework: 'playwright',
  includeComments: true,
  usePageObjects: false,
  addAssertions: true,
  groupSimilarActions: true,
  timeout: 30000,
};

// ============================================
// Action to Code Converters
// ============================================

function actionToPlaywright(action: RecordedAction, options: TestGenerationOptions): string {
  const { selector, value, type, metadata } = action;
  const comment = options.includeComments && metadata.text
    ? `  // ${metadata.text.slice(0, 50)}${metadata.text.length > 50 ? '...' : ''}\n`
    : '';

  switch (type) {
    case 'navigate':
      return `${comment}  await page.goto('${selector}');`;

    case 'click':
      return `${comment}  await page.locator('${escapeSelector(selector)}').click();`;

    case 'dblclick':
      return `${comment}  await page.locator('${escapeSelector(selector)}').dblclick();`;

    case 'type':
      return `${comment}  await page.locator('${escapeSelector(selector)}').fill('${escapeString(value || '')}');`;

    case 'fill':
      return `${comment}  await page.locator('${escapeSelector(selector)}').fill('${escapeString(value || '')}');`;

    case 'check':
      return `${comment}  await page.locator('${escapeSelector(selector)}').check();`;

    case 'uncheck':
      return `${comment}  await page.locator('${escapeSelector(selector)}').uncheck();`;

    case 'select':
      return `${comment}  await page.locator('${escapeSelector(selector)}').selectOption('${escapeString(value || '')}');`;

    case 'hover':
      return `${comment}  await page.locator('${escapeSelector(selector)}').hover();`;

    case 'scroll':
      if (action.position) {
        return `${comment}  await page.mouse.wheel(${action.position.x}, ${action.position.y});`;
      }
      return `${comment}  await page.locator('${escapeSelector(selector)}').scrollIntoViewIfNeeded();`;

    case 'wait':
      return `${comment}  await page.waitForTimeout(${parseInt(selector, 10) || 1000});`;

    case 'assertion':
      return generateAssertion(selector, metadata.className, value, options);

    default:
      return `  // Unknown action type: ${type}`;
  }
}

function generateAssertion(
  selector: string,
  assertionType: string,
  expectedValue: string | undefined,
  options: TestGenerationOptions
): string {
  switch (assertionType) {
    case 'visible':
      return `  await expect(page.locator('${escapeSelector(selector)}')).toBeVisible();`;
    case 'hidden':
      return `  await expect(page.locator('${escapeSelector(selector)}')).toBeHidden();`;
    case 'text':
      return `  await expect(page.locator('${escapeSelector(selector)}')).toContainText('${escapeString(expectedValue || '')}');`;
    case 'value':
      return `  await expect(page.locator('${escapeSelector(selector)}')).toHaveValue('${escapeString(expectedValue || '')}');`;
    default:
      return `  await expect(page.locator('${escapeSelector(selector)}')).toBeVisible();`;
  }
}

function escapeSelector(selector: string): string {
  return selector.replace(/'/g, "\\'");
}

function escapeString(str: string): string {
  return str.replace(/'/g, "\\'").replace(/\n/g, '\\n');
}

// ============================================
// Test Template Generators
// ============================================

function generatePlaywrightTest(
  session: RecordingSession,
  options: TestGenerationOptions
): string {
  const testName = sanitizeTestName(session.name);
  const actions = options.groupSimilarActions
    ? groupConsecutiveActions(session.actions)
    : session.actions;

  const actionCode = actions
    .map((action) => actionToPlaywright(action, options))
    .join('\n');

  const description = session.description
    ? `\n * ${session.description}`
    : '';

  return `/**
 * Test: ${session.name}${description}
 * Generated: ${new Date().toISOString()}
 * Duration: ${session.endTime ? ((session.endTime - session.startTime) / 1000).toFixed(1) + 's' : 'N/A'}
 * Actions: ${session.actions.length}
 */

import { test, expect } from '@playwright/test';

test.describe('${testName}', () => {
  test.beforeEach(async ({ page }) => {
    // Setup: Navigate to base URL
    await page.goto('${session.baseUrl}');
  });

  test('should ${testName.toLowerCase()}', async ({ page }) => {
    // Set default timeout
    test.setTimeout(${options.timeout});

${actionCode}
  });
});
`;
}

function generatePlaywrightTestWithPageObject(
  session: RecordingSession,
  options: TestGenerationOptions
): string {
  const testName = sanitizeTestName(session.name);
  const className = toPascalCase(testName) + 'Page';
  const actions = options.groupSimilarActions
    ? groupConsecutiveActions(session.actions)
    : session.actions;

  // Extract unique selectors for page object
  const uniqueSelectors = new Map<string, string>();
  actions.forEach((action) => {
    if (action.selector && !action.selector.startsWith('/')) {
      const name = generateElementName(action);
      if (!uniqueSelectors.has(action.selector)) {
        uniqueSelectors.set(action.selector, name);
      }
    }
  });

  // Generate page object class
  const pageObjectSelectors = Array.from(uniqueSelectors.entries())
    .map(([selector, name]) => `  readonly ${name} = this.page.locator('${escapeSelector(selector)}');`)
    .join('\n');

  // Generate test actions using page object
  const actionCode = actions
    .map((action) => {
      const elementName = uniqueSelectors.get(action.selector);
      if (elementName && action.type !== 'navigate' && action.type !== 'wait') {
        return actionToPlaywrightWithPageObject(action, elementName, options);
      }
      return actionToPlaywright(action, options);
    })
    .join('\n');

  return `/**
 * Test: ${session.name}
 * Generated: ${new Date().toISOString()}
 * Using Page Object Pattern
 */

import { test, expect, Page } from '@playwright/test';

class ${className} {
  readonly page: Page;

${pageObjectSelectors}

  constructor(page: Page) {
    this.page = page;
  }

  async goto() {
    await this.page.goto('${session.baseUrl}');
  }
}

test.describe('${testName}', () => {
  let pageObject: ${className};

  test.beforeEach(async ({ page }) => {
    pageObject = new ${className}(page);
    await pageObject.goto();
  });

  test('should ${testName.toLowerCase()}', async ({ page }) => {
    test.setTimeout(${options.timeout});

${actionCode}
  });
});
`;
}

function actionToPlaywrightWithPageObject(
  action: RecordedAction,
  elementName: string,
  options: TestGenerationOptions
): string {
  const comment = options.includeComments && action.metadata.text
    ? `  // ${action.metadata.text.slice(0, 50)}\n`
    : '';

  switch (action.type) {
    case 'click':
      return `${comment}  await pageObject.${elementName}.click();`;
    case 'fill':
    case 'type':
      return `${comment}  await pageObject.${elementName}.fill('${escapeString(action.value || '')}');`;
    case 'check':
      return `${comment}  await pageObject.${elementName}.check();`;
    case 'uncheck':
      return `${comment}  await pageObject.${elementName}.uncheck();`;
    case 'select':
      return `${comment}  await pageObject.${elementName}.selectOption('${escapeString(action.value || '')}');`;
    default:
      return actionToPlaywright(action, options);
  }
}

// ============================================
// Helper Functions
// ============================================

function sanitizeTestName(name: string): string {
  return name
    .replace(/[^a-zA-Z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function toPascalCase(str: string): string {
  return str
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join('');
}

function toCamelCase(str: string): string {
  const pascal = toPascalCase(str);
  return pascal.charAt(0).toLowerCase() + pascal.slice(1);
}

function generateElementName(action: RecordedAction): string {
  const { metadata, type } = action;

  // Try to generate a meaningful name
  if (metadata.testId) {
    return toCamelCase(metadata.testId);
  }
  if (metadata.id) {
    return toCamelCase(metadata.id);
  }
  if (metadata.text) {
    return toCamelCase(metadata.text.slice(0, 20)) + 'Element';
  }
  if (metadata.role) {
    return metadata.role + 'Element';
  }

  return `${metadata.tagName}${type.charAt(0).toUpperCase() + type.slice(1)}Element`;
}

function groupConsecutiveActions(actions: RecordedAction[]): RecordedAction[] {
  // Group consecutive type actions on the same element
  const grouped: RecordedAction[] = [];
  let lastTypeAction: RecordedAction | null = null;

  for (const action of actions) {
    if (action.type === 'type') {
      if (
        lastTypeAction &&
        lastTypeAction.selector === action.selector &&
        action.timestamp - lastTypeAction.timestamp < 2000
      ) {
        // Update the last type action with the new value
        lastTypeAction.value = action.value;
        lastTypeAction.timestamp = action.timestamp;
        continue;
      }
      lastTypeAction = { ...action };
      grouped.push(lastTypeAction);
    } else {
      lastTypeAction = null;
      grouped.push(action);
    }
  }

  return grouped;
}

// ============================================
// Test Generator Service
// ============================================

class TestGeneratorServiceClass {
  private generatedTests: Map<string, GeneratedTest> = new Map();

  constructor() {
    if (typeof window !== 'undefined' && import.meta.env.DEV) {
      debug.info('TestGeneratorService initialized');
    }
  }

  // ============================================
  // Test Generation
  // ============================================

  generateTest(
    session: RecordingSession,
    partialOptions?: Partial<TestGenerationOptions>
  ): GeneratedTest {
    const options = { ...DEFAULT_OPTIONS, ...partialOptions };

    let code: string;

    switch (options.framework) {
      case 'playwright':
        code = options.usePageObjects
          ? generatePlaywrightTestWithPageObject(session, options)
          : generatePlaywrightTest(session, options);
        break;
      case 'cypress':
        code = this.generateCypressTest(session, options);
        break;
      case 'jest':
        code = this.generateJestTest(session, options);
        break;
      default:
        code = generatePlaywrightTest(session, options);
    }

    const test: GeneratedTest = {
      id: `test_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      name: session.name,
      description: session.description || '',
      code,
      session,
      generatedAt: Date.now(),
      framework: options.framework,
    };

    this.generatedTests.set(test.id, test);
    debug.success('Test generated:', test.name);

    return test;
  }

  private generateCypressTest(
    session: RecordingSession,
    options: TestGenerationOptions
  ): string {
    const testName = sanitizeTestName(session.name);
    const actions = options.groupSimilarActions
      ? groupConsecutiveActions(session.actions)
      : session.actions;

    const actionCode = actions
      .map((action) => this.actionToCypress(action, options))
      .join('\n');

    return `/**
 * Test: ${session.name}
 * Generated: ${new Date().toISOString()}
 * Framework: Cypress
 */

describe('${testName}', () => {
  beforeEach(() => {
    cy.visit('${session.baseUrl}');
  });

  it('should ${testName.toLowerCase()}', () => {
${actionCode}
  });
});
`;
  }

  private actionToCypress(action: RecordedAction, options: TestGenerationOptions): string {
    const { selector, value, type, metadata } = action;
    const comment = options.includeComments && metadata.text
      ? `    // ${metadata.text.slice(0, 50)}\n`
      : '';

    switch (type) {
      case 'navigate':
        return `${comment}    cy.visit('${selector}');`;
      case 'click':
        return `${comment}    cy.get('${escapeSelector(selector)}').click();`;
      case 'type':
      case 'fill':
        return `${comment}    cy.get('${escapeSelector(selector)}').clear().type('${escapeString(value || '')}');`;
      case 'check':
        return `${comment}    cy.get('${escapeSelector(selector)}').check();`;
      case 'uncheck':
        return `${comment}    cy.get('${escapeSelector(selector)}').uncheck();`;
      case 'select':
        return `${comment}    cy.get('${escapeSelector(selector)}').select('${escapeString(value || '')}');`;
      case 'wait':
        return `${comment}    cy.wait(${parseInt(selector, 10) || 1000});`;
      case 'assertion':
        return this.cypressAssertion(selector, metadata.className, value);
      default:
        return `    // Unknown action: ${type}`;
    }
  }

  private cypressAssertion(selector: string, type: string, value?: string): string {
    switch (type) {
      case 'visible':
        return `    cy.get('${escapeSelector(selector)}').should('be.visible');`;
      case 'hidden':
        return `    cy.get('${escapeSelector(selector)}').should('not.be.visible');`;
      case 'text':
        return `    cy.get('${escapeSelector(selector)}').should('contain', '${escapeString(value || '')}');`;
      case 'value':
        return `    cy.get('${escapeSelector(selector)}').should('have.value', '${escapeString(value || '')}');`;
      default:
        return `    cy.get('${escapeSelector(selector)}').should('exist');`;
    }
  }

  private generateJestTest(
    session: RecordingSession,
    options: TestGenerationOptions
  ): string {
    const testName = sanitizeTestName(session.name);

    return `/**
 * Test: ${session.name}
 * Generated: ${new Date().toISOString()}
 * Framework: Jest + Testing Library
 * Note: This is a basic structure - customize for your testing setup
 */

import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

describe('${testName}', () => {
  beforeEach(() => {
    // Setup your component render here
    // render(<YourComponent />);
  });

  it('should ${testName.toLowerCase()}', async () => {
    const user = userEvent.setup();

    // TODO: Add your Jest/Testing Library assertions here
    // This is a placeholder - recorded browser interactions
    // need to be adapted for component testing

${session.actions.map((action) => this.actionToJestComment(action)).join('\n')}
  });
});
`;
  }

  private actionToJestComment(action: RecordedAction): string {
    return `    // ${action.type}: ${action.selector}${action.value ? ` = "${action.value}"` : ''}`;
  }

  // ============================================
  // AI Enhancement
  // ============================================

  async enhanceWithAI(request: AIEnhancementRequest): Promise<AIEnhancementResponse> {
    const { session, instruction, context } = request;

    // Generate base test first
    const baseTest = this.generateTest(session);

    // Prepare AI prompt
    const prompt = `You are an expert test automation engineer. Enhance the following Playwright test based on the user's instruction.

## Current Test Code:
\`\`\`typescript
${baseTest.code}
\`\`\`

## Recording Session Info:
- Name: ${session.name}
- Actions recorded: ${session.actions.length}
- Duration: ${session.endTime ? ((session.endTime - session.startTime) / 1000).toFixed(1) + 's' : 'N/A'}

${context ? `## Additional Context:\n${context}\n` : ''}

## User Instruction:
${instruction}

## Requirements:
1. Return ONLY the enhanced test code, no explanations
2. Maintain Playwright best practices
3. Use meaningful assertions
4. Handle edge cases and timeouts properly
5. Use data-testid selectors when available

Enhanced test code:`;

    try {
      const response = await fetch('/api/anthropic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'claude-sonnet-4-20250514',
          max_tokens: 4096,
          messages: [{ role: 'user', content: prompt }],
        }),
      });

      if (!response.ok) {
        throw new Error(`AI request failed: ${response.status}`);
      }

      const data = await response.json();
      const enhancedCode = data.content?.[0]?.text || baseTest.code;

      // Extract code from markdown if present
      const codeMatch = enhancedCode.match(/```(?:typescript|ts)?\n?([\s\S]*?)```/);
      const finalCode = codeMatch ? codeMatch[1].trim() : enhancedCode;

      return {
        enhancedCode: finalCode,
        suggestions: this.extractSuggestions(finalCode, baseTest.code),
        warnings: this.extractWarnings(finalCode),
      };
    } catch (error) {
      debug.error('AI enhancement failed:', error);
      return {
        enhancedCode: baseTest.code,
        suggestions: [],
        warnings: ['AI enhancement failed - using base generated code'],
      };
    }
  }

  private extractSuggestions(enhancedCode: string, originalCode: string): string[] {
    const suggestions: string[] = [];

    // Check for improvements
    if (enhancedCode.includes('waitFor') && !originalCode.includes('waitFor')) {
      suggestions.push('Added explicit waits for better reliability');
    }
    if (enhancedCode.includes('data-testid') && !originalCode.includes('data-testid')) {
      suggestions.push('Improved selectors using data-testid attributes');
    }
    if (enhancedCode.includes('expect') && enhancedCode.split('expect').length > originalCode.split('expect').length) {
      suggestions.push('Added additional assertions for better coverage');
    }
    if (enhancedCode.includes('beforeAll') || enhancedCode.includes('afterAll')) {
      suggestions.push('Added setup/teardown hooks');
    }

    return suggestions;
  }

  private extractWarnings(code: string): string[] {
    const warnings: string[] = [];

    // Check for potential issues
    if (code.includes('waitForTimeout')) {
      warnings.push('Using fixed timeouts - consider using waitFor with conditions instead');
    }
    if (code.match(/\.click\(\)[\s\S]{0,50}\.click\(\)/)) {
      warnings.push('Multiple consecutive clicks detected - may indicate flaky behavior');
    }
    if (!code.includes('expect')) {
      warnings.push('No assertions found - add expect statements for verification');
    }

    return warnings;
  }

  // ============================================
  // Test Analysis
  // ============================================

  analyzeSession(session: RecordingSession): {
    complexity: 'simple' | 'medium' | 'complex';
    estimatedTestTime: number;
    actionBreakdown: Record<ActionType, number>;
    recommendations: string[];
  } {
    const actionBreakdown = {} as Record<ActionType, number>;

    session.actions.forEach((action) => {
      actionBreakdown[action.type] = (actionBreakdown[action.type] || 0) + 1;
    });

    const totalActions = session.actions.length;
    const complexity =
      totalActions < 5 ? 'simple' : totalActions < 15 ? 'medium' : 'complex';

    const estimatedTestTime = totalActions * 500 + 2000; // 500ms per action + 2s buffer

    const recommendations: string[] = [];

    if (!session.actions.some((a) => a.type === 'assertion')) {
      recommendations.push('Consider adding explicit assertions to verify expected outcomes');
    }
    if (session.actions.filter((a) => a.type === 'click').length > 10) {
      recommendations.push('High number of clicks - consider grouping related actions');
    }
    if (!session.actions.some((a) => a.metadata.testId)) {
      recommendations.push('No data-testid attributes found - consider adding them for stable selectors');
    }

    return {
      complexity,
      estimatedTestTime,
      actionBreakdown,
      recommendations,
    };
  }

  // ============================================
  // Test Management
  // ============================================

  getGeneratedTest(id: string): GeneratedTest | undefined {
    return this.generatedTests.get(id);
  }

  getAllGeneratedTests(): GeneratedTest[] {
    return Array.from(this.generatedTests.values());
  }

  deleteGeneratedTest(id: string): boolean {
    return this.generatedTests.delete(id);
  }

  exportToFile(test: GeneratedTest): string {
    const filename = sanitizeTestName(test.name)
      .toLowerCase()
      .replace(/\s+/g, '-');
    return `${filename}.spec.ts`;
  }
}

// Export singleton
export const TestGeneratorService = new TestGeneratorServiceClass();
export default TestGeneratorService;
