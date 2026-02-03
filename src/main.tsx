// CRITICAL: Import WebXR polyfills FIRST, before any other code
// This fixes missing XRWebGLLayer.getNativeFramebufferScaleFactor which causes
// black screen on Quest 2 VR sessions
import './utils/webxrPolyfills';

import React from 'react'
import ReactDOM from 'react-dom/client'
import { AuthProvider } from './contexts/AuthContext'
import { ErrorBoundary } from './components/ErrorBoundary'
import { ToastProvider } from './shared-ui'
import { DevToolbar } from './components/dev'
import AppRouter from './router/AppRouter'
import { MarketplaceRouter, isMarketplaceMode } from './router/MarketplaceRouter'
import './index.css'

// Determine which router to use based on marketplace mode
const ActiveRouter = isMarketplaceMode() ? MarketplaceRouter : AppRouter;

// Initialize VacuumService for bucket widget entity collection
import './services/VacuumService'

// Defer demo canvas initialization to after app render (improves initial load time)
// Uses requestIdleCallback with setTimeout fallback for broader browser support
const initDemoCanvases = () => {
  // Dynamic imports to avoid blocking initial bundle parse
  Promise.all([
    import('./utils/initCommerceCanvas'),
    import('./utils/initStorefrontCanvas'),
    import('./utils/initSpatialCanvas'),
  ]).then(([commerce, storefront, spatial]) => {
    commerce.initCommerceCanvas();    // Individual commerce widgets with pipelines
    storefront.initStorefrontCanvas(); // All-in-one StorefrontLayoutWidget
    spatial.initSpatialCanvas();       // VR/AR spatial platform demo
  });
};

// Schedule demo initialization for when browser is idle
if (typeof requestIdleCallback !== 'undefined') {
  requestIdleCallback(initDemoCanvases, { timeout: 2000 });
} else {
  setTimeout(initDemoCanvases, 100);
}

// Version marker for deployment verification
const BUILD_VERSION = 'c24b0b3-' + new Date().toISOString().split('T')[0];
if (typeof window !== 'undefined') {
  console.log(`%cStickerNest v2 - Build: ${BUILD_VERSION}`, 'color: #8b5cf6; font-size: 14px; font-weight: bold;');
  (window as any).__STICKERNEST_BUILD_VERSION__ = BUILD_VERSION;
}

// Expose stores for testing/debugging (only in dev mode)
if (import.meta.env.DEV) {
  import('./state/useCanvasStore').then(module => {
    (window as any).__STICKERNEST_STORES__ = (window as any).__STICKERNEST_STORES__ || {};
    (window as any).__STICKERNEST_STORES__.canvas = module.useCanvasStore;
  });
  import('./state/useSpatialModeStore').then(module => {
    (window as any).__STICKERNEST_STORES__ = (window as any).__STICKERNEST_STORES__ || {};
    (window as any).__STICKERNEST_STORES__.spatialMode = module.useSpatialModeStore;
  });
}

// Wrap initialization in try-catch to show errors if app fails to load
try {
  const rootElement = document.getElementById('root');

  if (!rootElement) {
    throw new Error('Root element not found');
  }

  ReactDOM.createRoot(rootElement).render(
    <React.StrictMode>
      <ErrorBoundary>
        <AuthProvider>
          <ToastProvider position="bottom-right">
            <ActiveRouter />
            {/* Hide DevToolbar in marketplace mode */}
            {!isMarketplaceMode() && <DevToolbar />}
          </ToastProvider>
        </AuthProvider>
      </ErrorBoundary>
    </React.StrictMode>,
  );

  console.log('[StickerNest] App initialized successfully');
} catch (error) {
  console.error('[StickerNest] Fatal initialization error:', error);

  // Show user-friendly error message
  document.body.innerHTML = `
    <div style="
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 100vh;
      background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
      color: #e2e8f0;
      font-family: system-ui, -apple-system, sans-serif;
      padding: 32px;
      text-align: center;
    ">
      <span style="font-size: 64px; margin-bottom: 24px;">⚠️</span>
      <h1 style="margin: 0 0 16px; font-size: 28px;">Failed to Load Application</h1>
      <p style="margin: 0 0 24px; color: #94a3b8; max-width: 500px;">
        StickerNest encountered an error during initialization. This might be due to missing configuration or network issues.
      </p>
      <pre style="
        background: rgba(239, 68, 68, 0.1);
        border: 1px solid rgba(239, 68, 68, 0.3);
        border-radius: 8px;
        padding: 16px;
        color: #fca5a5;
        text-align: left;
        overflow: auto;
        max-width: 600px;
        font-size: 12px;
      ">${error instanceof Error ? error.message : String(error)}</pre>
      <button
        onclick="window.location.reload()"
        style="
          margin-top: 24px;
          padding: 12px 32px;
          background: #8b5cf6;
          color: white;
          border: none;
          border-radius: 8px;
          font-size: 16px;
          font-weight: 500;
          cursor: pointer;
        "
      >
        Reload Page
      </button>
      <p style="margin-top: 32px; color: #64748b; font-size: 14px;">
        If this issue persists, check the browser console for more details.
      </p>
    </div>
  `;
}
