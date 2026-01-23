/**
 * SandboxContentGenerator - Generates iframe HTML content for widgets
 *
 * Extracted from WidgetSandboxHost.ts for modularity.
 * Handles HTML generation for different widget entry types.
 */

import { generateWidgetSDKScript } from './WidgetAPI';

// ============================================================================
// CONTENT SECURITY POLICY
// ============================================================================

/** Standard CSP for widget iframes */
const WIDGET_CSP = `
  default-src 'self' 'unsafe-inline' 'unsafe-eval' blob: data:;
  script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:;
  style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
  img-src 'self' data: blob: https:;
  font-src 'self' data: https://fonts.gstatic.com https://fonts.googleapis.com;
  connect-src 'self' https: wss:;
  frame-src 'none';
  object-src 'none';
  base-uri 'none';
`.trim().replace(/\s+/g, ' ');

/** CSP meta tag for insertion */
const CSP_META_TAG = `<meta http-equiv="Content-Security-Policy" content="${WIDGET_CSP}">`;

// ============================================================================
// BASE STYLES
// ============================================================================

/** Base styles for widget iframes */
const BASE_STYLES = `
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body {
    min-width: 100%;
    min-height: 100%;
  }
`;

/** Widget root styles for JS entry content */
const WIDGET_ROOT_STYLES = `
  #widget-root {
    min-width: 100%;
    min-height: 100%;
  }
`;

// ============================================================================
// CONTENT GENERATOR
// ============================================================================

export interface ContentGeneratorConfig {
  instanceId: string;
  assetBaseUrl: string;
  manifestEntry: string;
  generatedHtml?: string | null;
  localAssets?: Map<string, string> | null;
}

/**
 * Generate iframe content based on widget entry type
 */
export function generateIframeContent(config: ContentGeneratorConfig): string {
  const widgetApiScript = generateWidgetSDKScript(config.instanceId, config.assetBaseUrl);

  // AI-generated HTML content
  if (config.generatedHtml) {
    return generateInlineHtmlContent(widgetApiScript, config.generatedHtml);
  }

  const isHtml = config.manifestEntry.endsWith('.html');
  const entryUrl = resolveAssetUrl(config.manifestEntry, config.assetBaseUrl, config.localAssets);

  if (isHtml) {
    return generateHtmlEntryContent(widgetApiScript, entryUrl);
  } else {
    return generateJsEntryContent(widgetApiScript, entryUrl, config.assetBaseUrl);
  }
}

/**
 * Resolve an asset path to full URL
 */
export function resolveAssetUrl(
  assetPath: string,
  assetBaseUrl: string,
  localAssets?: Map<string, string> | null
): string {
  if (localAssets && localAssets.has(assetPath)) {
    return localAssets.get(assetPath)!;
  }
  return `${assetBaseUrl}/${assetPath}`;
}

/**
 * Generate iframe content for AI-generated widgets with inline HTML
 */
export function generateInlineHtmlContent(widgetApiScript: string, generatedHtml: string): string {
  const widgetApiTag = `<script>\n${widgetApiScript}\n</script>`;

  let modifiedHtml = generatedHtml;

  // Try to inject CSP and WidgetAPI after <head>
  const headRegex = /(<head[^>]*>)/i;
  if (headRegex.test(modifiedHtml)) {
    modifiedHtml = modifiedHtml.replace(headRegex, `$1\n${CSP_META_TAG}\n${widgetApiTag}`);
  }
  // Try to inject after <body>
  else if (modifiedHtml.includes('<body>')) {
    modifiedHtml = modifiedHtml.replace('<body>', `<body>\n${CSP_META_TAG}\n${widgetApiTag}`);
  }
  // Fallback: prepend to the entire HTML
  else {
    modifiedHtml = CSP_META_TAG + '\n' + widgetApiTag + '\n' + modifiedHtml;
  }

  return modifiedHtml;
}

/**
 * Generate iframe content for HTML entry widgets
 */
export function generateHtmlEntryContent(widgetApiScript: string, entryUrl: string): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <!-- SECURITY: Content Security Policy for widget isolation -->
  <meta http-equiv="Content-Security-Policy" content="${WIDGET_CSP}">
  <style>
    ${BASE_STYLES}
  </style>
</head>
<body>
  <script>
    ${widgetApiScript}
  </script>
  <script>
    // Fetch and inject HTML content
    (async function() {
      try {
        const response = await fetch("${entryUrl}");
        if (!response.ok) throw new Error('Failed to load widget HTML: ' + response.status);
        const html = await response.text();

        // Parse and inject body content
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');

        // Copy styles from head
        const styles = doc.querySelectorAll('style, link[rel="stylesheet"]');
        styles.forEach(style => document.head.appendChild(style.cloneNode(true)));

        // Copy body content
        document.body.innerHTML += doc.body.innerHTML;

        // Execute scripts
        const scripts = doc.querySelectorAll('script');
        scripts.forEach(script => {
          const newScript = document.createElement('script');
          if (script.src) {
            newScript.src = script.src;
          } else {
            newScript.textContent = script.textContent;
          }
          if (script.type) newScript.type = script.type;
          document.body.appendChild(newScript);
        });

        window.WidgetAPI.debugLog('Widget HTML loaded successfully');
      } catch (error) {
        window.WidgetAPI.error('Failed to load widget: ' + error.message, { error: error.toString() });
      }
    })();
  </script>
</body>
</html>`;
}

/**
 * Generate iframe content for JS module entry widgets
 */
export function generateJsEntryContent(
  widgetApiScript: string,
  entryUrl: string,
  baseUrl: string
): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <!-- SECURITY: Content Security Policy for widget isolation -->
  <meta http-equiv="Content-Security-Policy" content="
    default-src 'self' 'unsafe-inline' 'unsafe-eval' blob: data:;
    script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:;
    style-src 'self' 'unsafe-inline';
    img-src 'self' data: blob: https:;
    font-src 'self' data: https://fonts.gstatic.com;
    connect-src 'self' https: wss:;
    frame-src 'none';
    object-src 'none';
    base-uri 'self';
  ">
  <base href="${baseUrl}/">
  <style>
    ${BASE_STYLES}
    ${WIDGET_ROOT_STYLES}
  </style>
</head>
<body>
  <div id="widget-root"></div>
  <script>
    ${widgetApiScript}
  </script>
  <script type="module">
    // Load widget entry module
    try {
      const module = await import("${entryUrl}");
      const root = document.getElementById('widget-root');

      if (module.default && typeof module.default === 'function') {
        // Default export is init function
        module.default(root, window.WidgetAPI);
      } else if (module.init && typeof module.init === 'function') {
        // Named init function
        module.init(root, window.WidgetAPI);
      } else if (module.render && typeof module.render === 'function') {
        // Named render function
        module.render(root, window.WidgetAPI);
      } else {
        window.WidgetAPI.warn('No init/render function found in widget module');
      }
    } catch (error) {
      window.WidgetAPI.error('Failed to load widget module: ' + error.message, {
        error: error.toString(),
        stack: error.stack
      });
    }
  </script>
</body>
</html>`;
}
