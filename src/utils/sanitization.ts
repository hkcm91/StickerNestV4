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

// ============================================================================
// Type exports for external use
// ============================================================================

export interface SanitizationOptions {
  strict?: boolean;
  svg?: boolean;
}
