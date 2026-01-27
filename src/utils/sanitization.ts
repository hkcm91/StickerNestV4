/**
 * Sanitization utilities for XSS prevention
 *
 * Use these functions whenever rendering user-provided or external content:
 * - Pipeline inputs (text.set, data.set, etc.)
 * - API responses (product names, user content)
 * - External data sources (OCR, speech recognition)
 */

import DOMPurify from 'dompurify';

// ============================================================================
// HTML Escaping (for plain text display)
// ============================================================================

/**
 * Escape HTML special characters to prevent XSS.
 * Use when displaying user text that should NOT contain any HTML.
 *
 * @example
 * element.textContent = escapeHtml(userInput); // Safe but loses formatting
 * element.innerHTML = escapeHtml(userInput);   // Also safe, treats as text
 */
export function escapeHtml(text: string): string {
  if (typeof text !== 'string') {
    return String(text ?? '');
  }

  const htmlEscapes: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
    '`': '&#96;',
  };

  return text.replace(/[&<>"'`]/g, char => htmlEscapes[char]);
}

// ============================================================================
// HTML Sanitization (for rich text content)
// ============================================================================

/**
 * Sanitize HTML content while preserving safe formatting.
 * Use for contenteditable fields, rich text editors, document content.
 *
 * Allows: Basic formatting (b, i, u, p, br, ul, ol, li, h1-h6, a, span, div)
 * Removes: Scripts, event handlers, dangerous elements
 *
 * @example
 * editor.innerHTML = sanitizeHtml(apiResponse.content);
 */
export function sanitizeHtml(html: string): string {
  if (typeof html !== 'string') {
    return '';
  }

  return DOMPurify.sanitize(html, {
    // Allow common formatting elements
    ALLOWED_TAGS: [
      'p', 'br', 'b', 'i', 'u', 's', 'strong', 'em', 'span', 'div',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'ul', 'ol', 'li',
      'a', 'blockquote', 'pre', 'code',
      'table', 'thead', 'tbody', 'tr', 'th', 'td',
      'img', 'hr',
    ],
    // Allow safe attributes
    ALLOWED_ATTR: [
      'href', 'target', 'rel', 'title', 'alt', 'src',
      'class', 'id', 'style',
      'colspan', 'rowspan',
    ],
    // Force links to open safely
    ADD_ATTR: ['target'],
    // Forbid dangerous event handlers
    FORBID_ATTR: [
      'onerror', 'onload', 'onclick', 'onmouseover', 'onmouseout',
      'onfocus', 'onblur', 'onchange', 'onsubmit', 'onkeydown', 'onkeyup',
    ],
    // Remove script/style entirely
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input'],
    // Sanitize URLs in attributes
    ALLOW_DATA_ATTR: false,
  });
}

/**
 * Strict HTML sanitization - only allows basic text formatting.
 * Use for user bios, comments, short text fields.
 */
export function sanitizeHtmlStrict(html: string): string {
  if (typeof html !== 'string') {
    return '';
  }

  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['b', 'i', 'u', 'strong', 'em', 'br', 'p', 'span'],
    ALLOWED_ATTR: ['class'],
    FORBID_ATTR: ['style'], // No inline styles
  });
}

// ============================================================================
// SVG Sanitization
// ============================================================================

/**
 * Sanitize SVG content to prevent XSS attacks.
 * Uses DOMPurify with SVG-specific configuration.
 *
 * @example
 * svgContainer.innerHTML = sanitizeSvg(userSvgContent);
 */
export function sanitizeSvg(svg: string): string {
  if (typeof svg !== 'string') {
    return '';
  }

  return DOMPurify.sanitize(svg, {
    USE_PROFILES: { svg: true, svgFilters: true },
    // Allow SVG-specific elements
    ADD_TAGS: [
      'use', 'image', 'symbol', 'defs', 'clipPath', 'mask',
      'feGaussianBlur', 'feColorMatrix', 'feComposite', 'feMerge', 'feMergeNode',
      'feBlend', 'feFlood', 'feOffset', 'linearGradient', 'radialGradient', 'stop',
    ],
    // Remove event handlers
    FORBID_ATTR: [
      'onload', 'onerror', 'onclick', 'onmouseover', 'onmouseout',
      'onfocus', 'onblur', 'onbegin', 'onend', 'onrepeat',
    ],
    // Remove script elements
    FORBID_TAGS: ['script', 'style'],
  });
}

// ============================================================================
// URL Sanitization
// ============================================================================

/** Allowed URL protocols */
const SAFE_URL_PROTOCOLS = ['http:', 'https:', 'mailto:', 'tel:', 'data:'];

/** Data URL patterns that are safe */
const SAFE_DATA_URL_PATTERNS = [
  /^data:image\/(png|jpeg|jpg|gif|webp|svg\+xml);base64,/i,
  /^data:text\/plain;/i,
];

/**
 * Sanitize a URL to prevent javascript: and other dangerous protocols.
 * Returns empty string for invalid/dangerous URLs.
 *
 * @example
 * img.src = sanitizeUrl(userProvidedUrl);
 * a.href = sanitizeUrl(linkUrl);
 */
export function sanitizeUrl(url: string): string {
  if (typeof url !== 'string' || !url.trim()) {
    return '';
  }

  const trimmed = url.trim();

  // Block javascript: and other dangerous protocols
  const lowerUrl = trimmed.toLowerCase();
  if (lowerUrl.startsWith('javascript:') ||
      lowerUrl.startsWith('vbscript:') ||
      lowerUrl.startsWith('data:text/html')) {
    console.warn('[sanitizeUrl] Blocked dangerous URL protocol:', url.substring(0, 50));
    return '';
  }

  try {
    // Try to parse as URL
    const parsed = new URL(trimmed, window.location.origin);

    // Check if protocol is allowed
    if (SAFE_URL_PROTOCOLS.includes(parsed.protocol)) {
      // Special handling for data: URLs
      if (parsed.protocol === 'data:') {
        const isSafeDataUrl = SAFE_DATA_URL_PATTERNS.some(pattern => pattern.test(trimmed));
        if (!isSafeDataUrl) {
          console.warn('[sanitizeUrl] Blocked unsafe data URL');
          return '';
        }
      }
      return trimmed;
    }

    // Block unknown protocols
    console.warn('[sanitizeUrl] Blocked unknown protocol:', parsed.protocol);
    return '';
  } catch {
    // If URL parsing fails, it might be a relative URL - allow it
    // But check for obvious attacks first
    if (lowerUrl.includes('javascript:') || lowerUrl.includes('vbscript:')) {
      return '';
    }
    return trimmed;
  }
}

/**
 * Sanitize image source URL.
 * Only allows http, https, data:image, and blob URLs.
 *
 * @example
 * img.src = sanitizeImageSrc(product.imageUrl);
 */
export function sanitizeImageSrc(src: string): string {
  if (typeof src !== 'string' || !src.trim()) {
    return '';
  }

  const trimmed = src.trim();
  const lowerSrc = trimmed.toLowerCase();

  // Allow blob URLs (for canvas exports, etc.)
  if (lowerSrc.startsWith('blob:')) {
    return trimmed;
  }

  // Allow data:image URLs
  if (lowerSrc.startsWith('data:image/')) {
    return trimmed;
  }

  // For other URLs, use general sanitization
  return sanitizeUrl(trimmed);
}

// ============================================================================
// Template Helpers
// ============================================================================

/**
 * Create an HTML string from a template with escaped values.
 * Use instead of template literals when building HTML from user data.
 *
 * @example
 * // Instead of: `<div class="product">${product.name}</div>`
 * // Use: htmlTemplate`<div class="product">${product.name}</div>`
 *
 * grid.innerHTML = products.map(p =>
 *   htmlTemplate`<div class="product-card">
 *     <img src="${sanitizeImageSrc(p.imageUrl)}" alt="${p.name}">
 *     <h3>${p.name}</h3>
 *     <p>${p.description}</p>
 *   </div>`
 * ).join('');
 */
export function htmlTemplate(strings: TemplateStringsArray, ...values: unknown[]): string {
  return strings.reduce((result, str, i) => {
    const value = values[i - 1];
    const escaped = typeof value === 'string' ? escapeHtml(value) : String(value ?? '');
    return result + escaped + str;
  });
}

/**
 * Safely set innerHTML with sanitized content.
 * Convenience wrapper that sanitizes before assignment.
 *
 * @example
 * safeInnerHTML(element, userContent);
 * safeInnerHTML(element, apiResponse.html, { strict: true });
 */
export function safeInnerHTML(
  element: HTMLElement,
  html: string,
  options: { strict?: boolean; svg?: boolean } = {}
): void {
  if (!element) return;

  let sanitized: string;
  if (options.svg) {
    sanitized = sanitizeSvg(html);
  } else if (options.strict) {
    sanitized = sanitizeHtmlStrict(html);
  } else {
    sanitized = sanitizeHtml(html);
  }

  element.innerHTML = sanitized;
}

/**
 * Append sanitized HTML content to an element.
 *
 * @example
 * safeAppendHTML(editor, newParagraph);
 */
export function safeAppendHTML(
  element: HTMLElement,
  html: string,
  options: { strict?: boolean } = {}
): void {
  if (!element) return;

  const sanitized = options.strict ? sanitizeHtmlStrict(html) : sanitizeHtml(html);
  element.insertAdjacentHTML('beforeend', sanitized);
}

// ============================================================================
// Type exports for external use
// ============================================================================

export interface SanitizationOptions {
  strict?: boolean;
  svg?: boolean;
}
