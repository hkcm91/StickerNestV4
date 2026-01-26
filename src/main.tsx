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

ReactDOM.createRoot(document.getElementById('root')!).render(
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
)
