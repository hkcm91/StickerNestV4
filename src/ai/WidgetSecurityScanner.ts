/**
 * StickerNest v2 - Widget Security Scanner
 *
 * AI-powered static analysis for widget bundles before marketplace publishing.
 * Detects potential security vulnerabilities and policy violations.
 *
 * Scans for:
 * - XSS vulnerabilities (innerHTML, eval, document.write)
 * - Suspicious network requests (data exfiltration)
 * - Crypto mining indicators
 * - Excessive permission requests
 * - Obfuscated/minified code (suspicion flag)
 * - Malicious patterns from known attack vectors
 */

// ==================
// Types
// ==================

export type SeverityLevel = 'critical' | 'high' | 'medium' | 'low' | 'info';

export interface SecurityIssue {
  id: string;
  type: SecurityIssueType;
  severity: SeverityLevel;
  title: string;
  description: string;
  line?: number;
  column?: number;
  codeSnippet?: string;
  recommendation?: string;
}

export type SecurityIssueType =
  | 'xss-vulnerability'
  | 'eval-usage'
  | 'dangerous-html'
  | 'network-exfiltration'
  | 'crypto-mining'
  | 'excessive-permissions'
  | 'obfuscated-code'
  | 'external-script-injection'
  | 'sensitive-data-access'
  | 'prototype-pollution'
  | 'storage-abuse'
  | 'infinite-loop-risk'
  | 'redirect-hijack'
  | 'click-hijack';

export interface ScanResult {
  passed: boolean;
  issues: SecurityIssue[];
  score: number; // 0-100, higher is safer
  summary: {
    critical: number;
    high: number;
    medium: number;
    low: number;
    info: number;
  };
  scannedAt: Date;
  scanDurationMs: number;
}

export interface ScanOptions {
  /** Skip certain check types */
  skipChecks?: SecurityIssueType[];
  /** Maximum issues before stopping scan */
  maxIssues?: number;
  /** Include info-level findings */
  includeInfo?: boolean;
  /** Custom patterns to check for */
  customPatterns?: Array<{
    pattern: RegExp;
    type: SecurityIssueType;
    severity: SeverityLevel;
    title: string;
    description: string;
  }>;
}

// ==================
// Patterns
// ==================

interface SecurityPattern {
  pattern: RegExp;
  type: SecurityIssueType;
  severity: SeverityLevel;
  title: string;
  description: string;
  recommendation?: string;
}

const SECURITY_PATTERNS: SecurityPattern[] = [
  // XSS Vulnerabilities
  {
    pattern: /\.innerHTML\s*=(?!\s*['"`]<)/g,
    type: 'xss-vulnerability',
    severity: 'high',
    title: 'Potential XSS via innerHTML',
    description: 'Direct assignment to innerHTML with dynamic content can lead to XSS attacks.',
    recommendation: 'Use textContent or a sanitization library like DOMPurify.',
  },
  {
    pattern: /\.outerHTML\s*=/g,
    type: 'xss-vulnerability',
    severity: 'high',
    title: 'Potential XSS via outerHTML',
    description: 'Assignment to outerHTML can introduce XSS vulnerabilities.',
    recommendation: 'Use DOM manipulation methods instead.',
  },
  {
    pattern: /document\.write\s*\(/g,
    type: 'dangerous-html',
    severity: 'high',
    title: 'Use of document.write',
    description: 'document.write can be exploited for XSS and breaks page rendering.',
    recommendation: 'Use DOM manipulation methods like appendChild.',
  },

  // Eval and code execution
  {
    pattern: /\beval\s*\(/g,
    type: 'eval-usage',
    severity: 'critical',
    title: 'Use of eval()',
    description: 'eval() executes arbitrary code and is a major security risk.',
    recommendation: 'Replace eval with safer alternatives like JSON.parse for data.',
  },
  {
    pattern: /new\s+Function\s*\(/g,
    type: 'eval-usage',
    severity: 'critical',
    title: 'Use of new Function()',
    description: 'new Function() is equivalent to eval and can execute arbitrary code.',
    recommendation: 'Avoid dynamic code generation.',
  },
  {
    pattern: /setTimeout\s*\(\s*['"`]/g,
    type: 'eval-usage',
    severity: 'medium',
    title: 'String passed to setTimeout',
    description: 'Passing a string to setTimeout is evaluated like eval().',
    recommendation: 'Pass a function reference instead of a string.',
  },
  {
    pattern: /setInterval\s*\(\s*['"`]/g,
    type: 'eval-usage',
    severity: 'medium',
    title: 'String passed to setInterval',
    description: 'Passing a string to setInterval is evaluated like eval().',
    recommendation: 'Pass a function reference instead of a string.',
  },

  // Network exfiltration
  {
    pattern: /fetch\s*\(\s*['"`]https?:\/\/(?!stickernest\.|localhost)/gi,
    type: 'network-exfiltration',
    severity: 'medium',
    title: 'External network request detected',
    description: 'Widget makes requests to external domains. Could be data exfiltration.',
    recommendation: 'Ensure external requests are necessary and declared in manifest.',
  },
  {
    pattern: /new\s+WebSocket\s*\(\s*['"`]wss?:\/\/(?!stickernest\.|localhost)/gi,
    type: 'network-exfiltration',
    severity: 'medium',
    title: 'External WebSocket connection',
    description: 'Widget opens WebSocket to external domain.',
    recommendation: 'WebSocket connections should be declared and approved.',
  },
  {
    pattern: /navigator\.sendBeacon\s*\(/g,
    type: 'network-exfiltration',
    severity: 'low',
    title: 'Use of sendBeacon',
    description: 'sendBeacon can send data without user awareness.',
    recommendation: 'Ensure beacon usage is legitimate and declared.',
  },

  // Crypto mining
  {
    pattern: /\b(CryptoJS|crypto-js|WebMiner|Coinhive|cryptonight)\b/gi,
    type: 'crypto-mining',
    severity: 'critical',
    title: 'Potential crypto mining code',
    description: 'Widget may contain cryptocurrency mining code.',
    recommendation: 'Crypto mining in widgets is not allowed.',
  },
  {
    pattern: /\b(wasm|WebAssembly).*?instantiate/gi,
    type: 'crypto-mining',
    severity: 'low',
    title: 'WebAssembly instantiation',
    description: 'WebAssembly could be used for crypto mining or other intensive tasks.',
    recommendation: 'Verify WebAssembly usage is legitimate.',
  },

  // External script injection
  {
    pattern: /document\.createElement\s*\(\s*['"`]script['"`]\s*\)/g,
    type: 'external-script-injection',
    severity: 'high',
    title: 'Dynamic script creation',
    description: 'Creating script elements dynamically can inject malicious code.',
    recommendation: 'Avoid dynamic script injection.',
  },
  {
    pattern: /\.src\s*=\s*(?:['"`]https?:|[a-zA-Z_$][\w$]*)/g,
    type: 'external-script-injection',
    severity: 'medium',
    title: 'Script src assignment',
    description: 'Assigning external URLs to script.src can load malicious code.',
    recommendation: 'Only load scripts from trusted sources.',
  },

  // Sensitive data access
  {
    pattern: /document\.cookie/g,
    type: 'sensitive-data-access',
    severity: 'high',
    title: 'Cookie access attempt',
    description: 'Widget attempts to access cookies, which is not allowed.',
    recommendation: 'Widgets should use the provided storage API instead.',
  },
  {
    pattern: /localStorage\s*\.\s*(getItem|setItem|removeItem)/g,
    type: 'storage-abuse',
    severity: 'medium',
    title: 'Direct localStorage access',
    description: 'Widgets should use the sandboxed storage API, not localStorage.',
    recommendation: 'Use the widget storage capability instead.',
  },
  {
    pattern: /sessionStorage\s*\.\s*(getItem|setItem)/g,
    type: 'storage-abuse',
    severity: 'low',
    title: 'SessionStorage access',
    description: 'Widgets should use the sandboxed storage API.',
    recommendation: 'Use the widget storage capability instead.',
  },

  // Prototype pollution
  {
    pattern: /__proto__|Object\.prototype\[\s*[^\]]+\s*\]|constructor\s*\.\s*prototype/g,
    type: 'prototype-pollution',
    severity: 'high',
    title: 'Potential prototype pollution',
    description: 'Code may attempt to pollute object prototypes.',
    recommendation: 'Avoid modifying built-in prototypes.',
  },

  // Redirect hijacking
  {
    pattern: /window\.location\s*=|location\.href\s*=/g,
    type: 'redirect-hijack',
    severity: 'medium',
    title: 'Navigation redirect attempt',
    description: 'Widget attempts to redirect the page.',
    recommendation: 'Navigation should use the widget API, not direct location changes.',
  },
  {
    pattern: /window\.open\s*\(/g,
    type: 'redirect-hijack',
    severity: 'low',
    title: 'Popup window attempt',
    description: 'Widget attempts to open popup windows.',
    recommendation: 'Consider if popup functionality is necessary.',
  },

  // Click hijacking
  {
    pattern: /pointer-events\s*:\s*none/g,
    type: 'click-hijack',
    severity: 'low',
    title: 'Pointer events disabled',
    description: 'Disabling pointer events could be used for click hijacking.',
    recommendation: 'Verify this is not covering interactive elements.',
  },

  // Infinite loop risks
  {
    pattern: /while\s*\(\s*true\s*\)/g,
    type: 'infinite-loop-risk',
    severity: 'medium',
    title: 'Potential infinite loop',
    description: 'while(true) without clear exit condition could freeze the widget.',
    recommendation: 'Ensure there is a break condition.',
  },
  {
    pattern: /for\s*\(\s*;\s*;\s*\)/g,
    type: 'infinite-loop-risk',
    severity: 'medium',
    title: 'Infinite for loop',
    description: 'Empty for loop condition could cause infinite loop.',
    recommendation: 'Add proper loop termination condition.',
  },

  // Obfuscation indicators
  {
    pattern: /\\x[0-9a-fA-F]{2}/g,
    type: 'obfuscated-code',
    severity: 'info',
    title: 'Hex-encoded strings detected',
    description: 'Code contains hex-encoded strings which may indicate obfuscation.',
    recommendation: 'Review obfuscated code sections carefully.',
  },
  {
    pattern: /atob\s*\(|btoa\s*\(/g,
    type: 'obfuscated-code',
    severity: 'info',
    title: 'Base64 encoding/decoding',
    description: 'Base64 operations may hide malicious content.',
    recommendation: 'Verify base64 usage is for legitimate purposes.',
  },
];

// ==================
// Scanner Class
// ==================

export class WidgetSecurityScanner {
  private options: ScanOptions;

  constructor(options: ScanOptions = {}) {
    this.options = {
      maxIssues: 100,
      includeInfo: false,
      ...options,
    };
  }

  /**
   * Scan widget code for security issues
   */
  async scan(code: string): Promise<ScanResult> {
    const startTime = Date.now();
    const issues: SecurityIssue[] = [];

    // Get all patterns to check
    const patterns = [
      ...SECURITY_PATTERNS.filter(
        (p) => !this.options.skipChecks?.includes(p.type)
      ),
      ...(this.options.customPatterns || []),
    ];

    // Run pattern matching
    for (const patternDef of patterns) {
      if (issues.length >= (this.options.maxIssues || 100)) {
        break;
      }

      // Skip info-level if not included
      if (patternDef.severity === 'info' && !this.options.includeInfo) {
        continue;
      }

      // Reset lastIndex for global patterns
      patternDef.pattern.lastIndex = 0;

      let match: RegExpExecArray | null;
      while ((match = patternDef.pattern.exec(code)) !== null) {
        const issue = this.createIssue(patternDef, match, code);
        issues.push(issue);

        if (issues.length >= (this.options.maxIssues || 100)) {
          break;
        }
      }
    }

    // Calculate score and summary
    const summary = this.calculateSummary(issues);
    const score = this.calculateScore(summary);
    const passed = summary.critical === 0 && summary.high === 0;

    return {
      passed,
      issues,
      score,
      summary,
      scannedAt: new Date(),
      scanDurationMs: Date.now() - startTime,
    };
  }

  /**
   * Quick check - just returns pass/fail without full details
   */
  async quickCheck(code: string): Promise<boolean> {
    const criticalPatterns = SECURITY_PATTERNS.filter(
      (p) => p.severity === 'critical' || p.severity === 'high'
    );

    for (const patternDef of criticalPatterns) {
      patternDef.pattern.lastIndex = 0;
      if (patternDef.pattern.test(code)) {
        return false;
      }
    }

    return true;
  }

  /**
   * Scan a manifest for excessive permissions
   */
  scanManifest(manifest: {
    permissions?: string[];
    capabilities?: string[];
  }): SecurityIssue[] {
    const issues: SecurityIssue[] = [];
    const dangerousPermissions = [
      'network:*',
      'storage:*',
      'filesystem:*',
      'native:*',
    ];

    for (const perm of manifest.permissions || []) {
      if (dangerousPermissions.some((dp) => perm.startsWith(dp.replace('*', '')))) {
        issues.push({
          id: `perm-${issues.length}`,
          type: 'excessive-permissions',
          severity: 'medium',
          title: `Broad permission: ${perm}`,
          description: `Widget requests broad permission "${perm}" which may not be necessary.`,
          recommendation: 'Request only the specific permissions needed.',
        });
      }
    }

    return issues;
  }

  private createIssue(
    patternDef: SecurityPattern,
    match: RegExpExecArray,
    code: string
  ): SecurityIssue {
    // Calculate line number
    const beforeMatch = code.substring(0, match.index);
    const line = (beforeMatch.match(/\n/g) || []).length + 1;
    const lastNewline = beforeMatch.lastIndexOf('\n');
    const column = match.index - lastNewline;

    // Extract code snippet (context around match)
    const lines = code.split('\n');
    const snippetStart = Math.max(0, line - 2);
    const snippetEnd = Math.min(lines.length, line + 1);
    const codeSnippet = lines.slice(snippetStart, snippetEnd).join('\n');

    return {
      id: `sec-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type: patternDef.type,
      severity: patternDef.severity,
      title: patternDef.title,
      description: patternDef.description,
      line,
      column,
      codeSnippet,
      recommendation: patternDef.recommendation,
    };
  }

  private calculateSummary(issues: SecurityIssue[]): ScanResult['summary'] {
    return {
      critical: issues.filter((i) => i.severity === 'critical').length,
      high: issues.filter((i) => i.severity === 'high').length,
      medium: issues.filter((i) => i.severity === 'medium').length,
      low: issues.filter((i) => i.severity === 'low').length,
      info: issues.filter((i) => i.severity === 'info').length,
    };
  }

  private calculateScore(summary: ScanResult['summary']): number {
    // Start at 100, deduct points for issues
    let score = 100;
    score -= summary.critical * 25;
    score -= summary.high * 15;
    score -= summary.medium * 5;
    score -= summary.low * 2;
    score -= summary.info * 0.5;
    return Math.max(0, Math.round(score));
  }
}

// ==================
// Singleton Instance
// ==================

let scannerInstance: WidgetSecurityScanner | null = null;

export function getSecurityScanner(options?: ScanOptions): WidgetSecurityScanner {
  if (!scannerInstance) {
    scannerInstance = new WidgetSecurityScanner(options);
  }
  return scannerInstance;
}

/**
 * Convenience function to scan widget code
 */
export async function scanWidgetCode(code: string): Promise<ScanResult> {
  return getSecurityScanner().scan(code);
}

/**
 * Convenience function for quick security check
 */
export async function isWidgetSafe(code: string): Promise<boolean> {
  return getSecurityScanner().quickCheck(code);
}

export default WidgetSecurityScanner;
