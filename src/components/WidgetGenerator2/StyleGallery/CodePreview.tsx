/**
 * StyleGallery - CodePreview Component
 * Renders live preview of style snippets in an iframe
 */

import { useRef, useEffect } from 'react';
import type { SnippetType } from '../../../services/enhancedAIGenerator';
import { escapeHtml } from './utils';

export interface CodePreviewProps {
  code: string;
  type: SnippetType;
}

export function CodePreview({ code, type }: CodePreviewProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!iframeRef.current) return;

    const doc = iframeRef.current.contentDocument;
    if (!doc) return;

    let html = '';

    if (type === 'css' || type === 'scss' || type === 'styled-components') {
      html = `
        <html>
          <head>
            <style>
              body { margin: 0; padding: 20px; background: #1a1a1a; display: flex; align-items: center; justify-content: center; min-height: 100vh; box-sizing: border-box; }
              .preview-element { padding: 16px 32px; background: #667eea; color: white; border-radius: 8px; font-family: sans-serif; }
              ${code}
            </style>
          </head>
          <body>
            <div class="preview-element">Preview Element</div>
          </body>
        </html>
      `;
    } else if (type === 'html' || type === 'svg') {
      html = `
        <html>
          <head>
            <style>
              body { margin: 0; padding: 20px; background: #1a1a1a; color: white; font-family: sans-serif; }
            </style>
          </head>
          <body>${code}</body>
        </html>
      `;
    } else if (type === 'gradient') {
      html = `
        <html>
          <head>
            <style>
              body { margin: 0; width: 100%; height: 100vh; background: ${code}; }
            </style>
          </head>
          <body></body>
        </html>
      `;
    } else if (type === 'animation' || type === 'effect') {
      html = `
        <html>
          <head>
            <style>
              body { margin: 0; padding: 20px; background: #1a1a1a; display: flex; align-items: center; justify-content: center; min-height: 100vh; }
              .animated { padding: 20px 40px; background: #667eea; color: white; border-radius: 8px; font-family: sans-serif; }
              ${code}
            </style>
          </head>
          <body>
            <div class="animated">Animated Element</div>
          </body>
        </html>
      `;
    } else if (type === 'color-palette') {
      // Extract colors from CSS variables
      const colorMatches = code.match(/#[0-9A-Fa-f]{3,8}/g) || [];
      const colorDivs = colorMatches.map(c => `<div style="flex:1;background:${c}"></div>`).join('');
      html = `
        <html>
          <head>
            <style>
              body { margin: 0; height: 100vh; display: flex; }
            </style>
          </head>
          <body>${colorDivs}</body>
        </html>
      `;
    } else {
      html = `
        <html>
          <head>
            <style>
              body { margin: 0; padding: 20px; background: #1a1a1a; color: #888; font-family: monospace; white-space: pre-wrap; }
            </style>
          </head>
          <body>${escapeHtml(code)}</body>
        </html>
      `;
    }

    doc.open();
    doc.write(html);
    doc.close();
  }, [code, type]);

  return (
    <div className="code-preview-container">
      <iframe
        ref={iframeRef}
        title="Code Preview"
        sandbox="allow-same-origin"
      />
      <style>{`
        .code-preview-container {
          border-radius: 6px;
          overflow: hidden;
          background: #1a1a1a;
        }

        .code-preview-container iframe {
          width: 100%;
          height: 200px;
          border: none;
        }
      `}</style>
    </div>
  );
}

export default CodePreview;
