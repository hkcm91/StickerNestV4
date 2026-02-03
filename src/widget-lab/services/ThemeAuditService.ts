/**
 * StickerNest Widget Lab - Theme Audit Service
 *
 * Detects hardcoded values that should use theme tokens:
 * - Colors (hex, rgb, hsl)
 * - Font sizes
 * - Spacing values
 * - Border properties
 */

import type { WidgetInstance } from '../../types/domain';
import type {
  ThemeTokenType,
  HardcodedValue,
  ThemeAuditResult,
} from '../types/testing.types';

// =============================================================================
// CONSTANTS
// =============================================================================

const THEME_TOKENS: Record<ThemeTokenType, Record<string, string>> = {
  color: {
    // Primary colors
    '#8b5cf6': 'theme.accentPurple',
    '#7c3aed': 'theme.accentPurple',
    '#6d28d9': 'theme.accentPurpleDark',
    '#a78bfa': 'theme.accentPurpleLight',
    // Status colors
    '#22c55e': 'theme.success',
    '#ef4444': 'theme.error',
    '#f59e0b': 'theme.warning',
    '#3b82f6': 'theme.info',
    // Backgrounds
    '#0a0a0f': 'theme.bg.primary',
    '#141420': 'theme.bg.secondary',
    '#1a1a2e': 'theme.bg.tertiary',
    // Text
    '#ffffff': 'theme.text.primary',
    '#e5e5e5': 'theme.text.secondary',
    '#9ca3af': 'theme.text.tertiary',
    // Borders
    '#2a2a3e': 'theme.border',
    // Common colors to flag
    '#000000': 'theme.bg.primary or theme.text',
    '#fff': 'theme.text.primary',
    '#000': 'theme.bg.primary',
  },
  spacing: {
    '4px': 'theme.spacing.xs',
    '8px': 'theme.spacing.sm',
    '12px': 'theme.spacing.md',
    '16px': 'theme.spacing.lg',
    '24px': 'theme.spacing.xl',
    '32px': 'theme.spacing.xxl',
  },
  typography: {
    '10px': 'theme.fontSize.xs',
    '11px': 'theme.fontSize.sm',
    '12px': 'theme.fontSize.md',
    '13px': 'theme.fontSize.md',
    '14px': 'theme.fontSize.lg',
    '16px': 'theme.fontSize.xl',
    '18px': 'theme.fontSize.xxl',
    '20px': 'theme.fontSize.heading',
    '24px': 'theme.fontSize.title',
  },
  border: {
    '1px': 'theme.borderWidth.thin',
    '2px': 'theme.borderWidth.medium',
    '4px': 'theme.borderWidth.thick',
    '4px': 'theme.borderRadius.sm',
    '6px': 'theme.borderRadius.md',
    '8px': 'theme.borderRadius.lg',
    '12px': 'theme.borderRadius.xl',
  },
  shadow: {
    'box-shadow: 0 1px': 'theme.shadow.sm',
    'box-shadow: 0 4px': 'theme.shadow.md',
    'box-shadow: 0 10px': 'theme.shadow.lg',
  },
  animation: {
    '0.15s': 'theme.transition.fast',
    '0.2s': 'theme.transition.normal',
    '0.3s': 'theme.transition.slow',
    '150ms': 'theme.transition.fast',
    '200ms': 'theme.transition.normal',
    '300ms': 'theme.transition.slow',
  },
};

// Patterns to detect hardcoded values
const PATTERNS: Record<ThemeTokenType, RegExp[]> = {
  color: [
    // Hex colors (3, 4, 6, 8 digits)
    /#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{4}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})\b/g,
    // RGB/RGBA
    /rgba?\s*\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*(?:,\s*[\d.]+\s*)?\)/gi,
    // HSL/HSLA
    /hsla?\s*\(\s*\d+\s*,\s*[\d.]+%\s*,\s*[\d.]+%\s*(?:,\s*[\d.]+\s*)?\)/gi,
    // Named colors (common ones that should be tokens)
    /\b(white|black|red|green|blue|gray|grey|purple|orange|yellow)\b/gi,
  ],
  spacing: [
    // Pixel values in padding/margin contexts
    /(?:padding|margin|gap|top|right|bottom|left)\s*:\s*(\d+)px/gi,
  ],
  typography: [
    // Font size declarations
    /font-size\s*:\s*(\d+)px/gi,
    // Line height
    /line-height\s*:\s*(\d+)px/gi,
  ],
  border: [
    // Border declarations
    /border(?:-width)?\s*:\s*(\d+)px/gi,
    // Border radius
    /border-radius\s*:\s*(\d+)px/gi,
  ],
  shadow: [
    // Box shadow
    /box-shadow\s*:\s*[^;]+/gi,
  ],
  animation: [
    // Transition timing
    /transition[^:]*:\s*[^;]*(\d+(?:\.\d+)?)(s|ms)/gi,
    // Animation duration
    /animation[^:]*:\s*[^;]*(\d+(?:\.\d+)?)(s|ms)/gi,
  ],
};

// Values to ignore (CSS variables, theme references, calc expressions)
const IGNORE_PATTERNS = [
  /var\s*\(/i,
  /theme\./i,
  /calc\s*\(/i,
  /inherit/i,
  /initial/i,
  /unset/i,
  /currentColor/i,
  /transparent/i,
];

// =============================================================================
// SERVICE CLASS
// =============================================================================

export class ThemeAuditService {
  private results: Map<string, ThemeAuditResult> = new Map();

  /**
   * Run theme audit on a widget
   */
  async auditWidget(
    widget: WidgetInstance,
    code?: string
  ): Promise<ThemeAuditResult> {
    const html = code || widget.metadata?.generatedContent?.html || '';
    const hardcodedValues: HardcodedValue[] = [];
    const tokenUsage: ThemeAuditResult['tokenUsage'] = {
      total: 0,
      byType: {
        color: 0,
        spacing: 0,
        typography: 0,
        border: 0,
        shadow: 0,
        animation: 0,
      },
    };

    // Split into lines for location tracking
    const lines = html.split('\n');

    // Audit each token type
    for (const tokenType of Object.keys(PATTERNS) as ThemeTokenType[]) {
      const typeResults = this.auditTokenType(lines, tokenType);
      hardcodedValues.push(...typeResults);
    }

    // Count token usage
    const themeVarMatches = html.match(/theme\.\w+/g) || [];
    tokenUsage.total = themeVarMatches.length;

    // Estimate by type based on context
    const colorVars = themeVarMatches.filter(v =>
      v.includes('accent') || v.includes('text') || v.includes('bg') ||
      v.includes('success') || v.includes('error') || v.includes('warning')
    ).length;
    tokenUsage.byType.color = colorVars;

    const spacingVars = themeVarMatches.filter(v =>
      v.includes('spacing') || v.includes('gap')
    ).length;
    tokenUsage.byType.spacing = spacingVars;

    const typographyVars = themeVarMatches.filter(v =>
      v.includes('font') || v.includes('text')
    ).length;
    tokenUsage.byType.typography = typographyVars;

    const borderVars = themeVarMatches.filter(v =>
      v.includes('border') || v.includes('radius')
    ).length;
    tokenUsage.byType.border = borderVars;

    // Generate suggestions
    const suggestions = this.generateSuggestions(hardcodedValues);

    const result: ThemeAuditResult = {
      widgetId: widget.id,
      timestamp: Date.now(),
      status: hardcodedValues.length === 0 ? 'pass' :
        hardcodedValues.filter(v => v.type === 'color').length > 3 ? 'fail' : 'warning',
      hardcodedValues,
      tokenUsage,
      suggestions,
    };

    this.results.set(widget.id, result);
    return result;
  }

  /**
   * Audit for a specific token type
   */
  auditTokenType(lines: string[], tokenType: ThemeTokenType): HardcodedValue[] {
    const hardcoded: HardcodedValue[] = [];
    const patterns = PATTERNS[tokenType];

    lines.forEach((line, lineIndex) => {
      // Skip lines that use theme variables
      if (IGNORE_PATTERNS.some(p => p.test(line))) {
        return;
      }

      for (const pattern of patterns) {
        // Reset pattern for each line
        pattern.lastIndex = 0;

        let match;
        while ((match = pattern.exec(line)) !== null) {
          const value = match[0];
          const column = match.index;

          // Skip if it's part of a theme reference
          const contextStart = Math.max(0, column - 10);
          const contextEnd = Math.min(line.length, column + value.length + 10);
          const context = line.slice(contextStart, contextEnd);

          if (IGNORE_PATTERNS.some(p => p.test(context))) {
            continue;
          }

          // Find suggested token
          const suggestedToken = this.findSuggestedToken(value, tokenType);

          hardcoded.push({
            type: tokenType,
            value,
            location: {
              line: lineIndex + 1,
              column: column + 1,
              context: line.trim().slice(0, 80),
            },
            suggestedToken,
          });
        }
      }
    });

    return hardcoded;
  }

  /**
   * Find suggested token for a value
   */
  findSuggestedToken(value: string, type: ThemeTokenType): string | undefined {
    const tokens = THEME_TOKENS[type];
    const normalizedValue = value.toLowerCase().replace(/\s+/g, '');

    // Exact match
    for (const [token, suggestion] of Object.entries(tokens)) {
      if (token.toLowerCase().replace(/\s+/g, '') === normalizedValue) {
        return suggestion;
      }
    }

    // For colors, try to find closest match
    if (type === 'color' && value.startsWith('#')) {
      return this.findClosestColorToken(value);
    }

    return undefined;
  }

  /**
   * Find closest color token for a hex value
   */
  findClosestColorToken(hexColor: string): string | undefined {
    // Normalize to 6-digit hex
    let normalized = hexColor.replace('#', '');
    if (normalized.length === 3) {
      normalized = normalized.split('').map(c => c + c).join('');
    }
    if (normalized.length !== 6) return undefined;

    const r = parseInt(normalized.slice(0, 2), 16);
    const g = parseInt(normalized.slice(2, 4), 16);
    const b = parseInt(normalized.slice(4, 6), 16);

    let closestToken: string | undefined;
    let closestDistance = Infinity;

    for (const [token, suggestion] of Object.entries(THEME_TOKENS.color)) {
      if (!token.startsWith('#')) continue;

      let tokenNormalized = token.replace('#', '');
      if (tokenNormalized.length === 3) {
        tokenNormalized = tokenNormalized.split('').map(c => c + c).join('');
      }
      if (tokenNormalized.length !== 6) continue;

      const tr = parseInt(tokenNormalized.slice(0, 2), 16);
      const tg = parseInt(tokenNormalized.slice(2, 4), 16);
      const tb = parseInt(tokenNormalized.slice(4, 6), 16);

      // Calculate color distance (simple Euclidean)
      const distance = Math.sqrt(
        Math.pow(r - tr, 2) +
        Math.pow(g - tg, 2) +
        Math.pow(b - tb, 2)
      );

      if (distance < closestDistance && distance < 50) {
        closestDistance = distance;
        closestToken = suggestion;
      }
    }

    return closestToken;
  }

  /**
   * Generate suggestions for fixing hardcoded values
   */
  generateSuggestions(hardcoded: HardcodedValue[]): ThemeAuditResult['suggestions'] {
    const suggestions: ThemeAuditResult['suggestions'] = [];
    const seen = new Set<string>();

    for (const value of hardcoded) {
      if (value.suggestedToken && !seen.has(value.value)) {
        suggestions.push({
          original: value.value,
          suggested: value.suggestedToken,
          type: value.type,
        });
        seen.add(value.value);
      }
    }

    return suggestions;
  }

  /**
   * Get formatted report
   */
  getReport(result: ThemeAuditResult): string {
    const lines: string[] = [
      '[THEME AUDIT REPORT]',
      '━'.repeat(40),
      `Status: ${result.status.toUpperCase()}`,
      `Hardcoded values found: ${result.hardcodedValues.length}`,
      `Theme tokens used: ${result.tokenUsage.total}`,
      '',
    ];

    if (result.hardcodedValues.length > 0) {
      lines.push('Hardcoded Values:');
      const byType: Record<string, HardcodedValue[]> = {};

      for (const value of result.hardcodedValues) {
        if (!byType[value.type]) byType[value.type] = [];
        byType[value.type].push(value);
      }

      for (const [type, values] of Object.entries(byType)) {
        lines.push(`  ${type}: ${values.length} issues`);
        for (const value of values.slice(0, 5)) {
          lines.push(`    Line ${value.location.line}: ${value.value}`);
          if (value.suggestedToken) {
            lines.push(`      → Use: ${value.suggestedToken}`);
          }
        }
        if (values.length > 5) {
          lines.push(`    ... and ${values.length - 5} more`);
        }
      }
    }

    if (result.suggestions.length > 0) {
      lines.push('');
      lines.push('Suggestions:');
      for (const suggestion of result.suggestions.slice(0, 10)) {
        lines.push(`  ${suggestion.original} → ${suggestion.suggested}`);
      }
    }

    return lines.join('\n');
  }

  /**
   * Get cached result for a widget
   */
  getResult(widgetId: string): ThemeAuditResult | undefined {
    return this.results.get(widgetId);
  }

  /**
   * Clear cached results
   */
  clearResults(): void {
    this.results.clear();
  }
}

// =============================================================================
// SINGLETON
// =============================================================================

let instance: ThemeAuditService | null = null;

export function getThemeAuditService(): ThemeAuditService {
  if (!instance) {
    instance = new ThemeAuditService();
  }
  return instance;
}
