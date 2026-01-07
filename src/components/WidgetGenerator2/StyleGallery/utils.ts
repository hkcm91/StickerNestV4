/**
 * StyleGallery Utilities
 * Extracted from StyleGalleryPanel.tsx for modularity
 */

import type { SnippetType } from '../../../services/enhancedAIGenerator';

/**
 * Extract color values from code string
 */
export function extractColors(code: string): string[] {
  const colors: string[] = [];

  // Extract hex colors
  const hexMatches = code.match(/#[0-9A-Fa-f]{3,8}/g);
  if (hexMatches) colors.push(...hexMatches);

  // Extract rgb/rgba colors
  const rgbMatches = code.match(/rgba?\([^)]+\)/g);
  if (rgbMatches) colors.push(...rgbMatches);

  // Extract hsl/hsla colors
  const hslMatches = code.match(/hsla?\([^)]+\)/g);
  if (hslMatches) colors.push(...hslMatches);

  // Remove duplicates and limit
  return [...new Set(colors)].slice(0, 10);
}

/**
 * Get placeholder code for snippet type
 */
export function getPlaceholderForType(type: SnippetType): string {
  switch (type) {
    case 'css':
      return '.element {\n  background: linear-gradient(135deg, #667eea, #764ba2);\n  border-radius: 8px;\n  box-shadow: 0 4px 15px rgba(0,0,0,0.2);\n}';
    case 'tailwind':
      return 'bg-gradient-to-r from-purple-500 to-pink-500 rounded-lg shadow-xl hover:scale-105 transition-transform';
    case 'animation':
      return '@keyframes fadeIn {\n  from { opacity: 0; transform: translateY(10px); }\n  to { opacity: 1; transform: translateY(0); }\n}\n\n.animated {\n  animation: fadeIn 0.3s ease-out;\n}';
    case 'effect':
      return '.hover-effect {\n  transition: all 0.3s ease;\n}\n\n.hover-effect:hover {\n  transform: translateY(-2px);\n  box-shadow: 0 10px 20px rgba(0,0,0,0.2);\n}';
    case 'gradient':
      return 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)';
    case 'html':
      return '<div class="card">\n  <h2>Title</h2>\n  <p>Content here...</p>\n</div>';
    case 'javascript':
    case 'typescript':
      return 'const animate = (element) => {\n  element.classList.add("active");\n  setTimeout(() => {\n    element.classList.remove("active");\n  }, 300);\n};';
    case 'svg':
      return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor">\n  <circle cx="12" cy="12" r="10" />\n</svg>';
    default:
      return 'Paste your code here...';
  }
}

/**
 * Escape HTML special characters
 */
export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Snippet type configurations
 */
export const SNIPPET_TYPES: { value: SnippetType; label: string; icon: string }[] = [
  { value: 'css', label: 'CSS', icon: '🎨' },
  { value: 'tailwind', label: 'Tailwind', icon: '💨' },
  { value: 'scss', label: 'SCSS', icon: '🎭' },
  { value: 'styled-components', label: 'Styled', icon: '💅' },
  { value: 'color-palette', label: 'Colors', icon: '🌈' },
  { value: 'effect', label: 'Effect', icon: '✨' },
  { value: 'animation', label: 'Animation', icon: '🎬' },
  { value: 'gradient', label: 'Gradient', icon: '🌅' },
  { value: 'html', label: 'HTML', icon: '📄' },
  { value: 'javascript', label: 'JavaScript', icon: '⚡' },
  { value: 'typescript', label: 'TypeScript', icon: '📘' },
  { value: 'svg', label: 'SVG', icon: '🔷' }
];
