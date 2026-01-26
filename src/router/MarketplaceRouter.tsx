/**
 * StickerNest v4 - Standalone Marketplace Router
 *
 * Handles routing for the isolated marketplace experience.
 * When VITE_MARKETPLACE_MODE=true, the full StickerNest app is hidden
 * and only marketplace routes are accessible.
 */

import React, { Suspense } from 'react';
import {
  createBrowserRouter,
  RouterProvider,
  Navigate,
  Outlet,
} from 'react-router-dom';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import { RequireAuth } from '../components/auth';

// ==================
// Feature Flag
// ==================

export const isMarketplaceMode = (): boolean => {
  return import.meta.env.VITE_MARKETPLACE_MODE === 'true';
};

// ==================
// Lazy-loaded Pages
// ==================

// Public marketplace pages
const MarketplaceLandingPage = lazyWithRetry(
  () => import('../pages/marketplace/MarketplaceLandingPage')
);
const MarketplaceBrowsePage = lazyWithRetry(
  () => import('../pages/marketplace/MarketplaceBrowsePage')
);
const PipelineDetailPage = lazyWithRetry(
  () => import('../pages/marketplace/PipelineDetailPage')
);
const DemoCanvasPage = lazyWithRetry(
  () => import('../pages/marketplace/DemoCanvasPage')
);
const CheckoutSuccessPage = lazyWithRetry(
  () => import('../pages/marketplace/CheckoutSuccessPage')
);
const CheckoutCancelPage = lazyWithRetry(
  () => import('../pages/marketplace/CheckoutCancelPage')
);

// Authenticated marketplace pages
const MyLibraryPage = lazyWithRetry(
  () => import('../pages/marketplace/MyLibraryPage')
);
const LibraryItemPage = lazyWithRetry(
  () => import('../pages/marketplace/LibraryItemPage')
);
const MarketplaceAccountPage = lazyWithRetry(
  () => import('../pages/marketplace/MarketplaceAccountPage')
);
const MarketplaceAuthPage = lazyWithRetry(
  () => import('../pages/marketplace/MarketplaceAuthPage')
);

// Shared pages (privacy, terms)
const PrivacyPolicyPage = lazyWithRetry(
  () => import('../pages/public/PrivacyPolicyPage')
);
const TermsOfUsePage = lazyWithRetry(
  () => import('../pages/public/TermsOfUsePage')
);

// ==================
// Loading Component
// ==================

const MarketplaceLoadingSpinner: React.FC = () => (
  <div style={{
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#0a0a0f',
  }}>
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 16,
    }}>
      <div style={{
        width: 48,
        height: 48,
        border: '3px solid rgba(139, 92, 246, 0.2)',
        borderTopColor: '#8b5cf6',
        borderRadius: '50%',
        animation: 'spin 1s linear infinite',
      }} />
      <span style={{ color: '#94a3b8', fontSize: 14 }}>
        Loading...
      </span>
      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  </div>
);

// ==================
// Root Layout
// ==================

const MarketplaceRootLayout: React.FC = () => (
  <Suspense fallback={<MarketplaceLoadingSpinner />}>
    <Outlet />
  </Suspense>
);

// ==================
// Error Page
// ==================

const MarketplaceErrorPage: React.FC = () => (
  <div style={{
    minHeight: '100vh',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    background: '#0a0a0f',
    color: '#fff',
    textAlign: 'center',
    padding: 24,
  }}>
    <div style={{ fontSize: 48, marginBottom: 16 }}>🔧</div>
    <h1 style={{ margin: 0, marginBottom: 8 }}>Something went wrong</h1>
    <p style={{ color: '#94a3b8', marginBottom: 24 }}>
      We couldn't load this page. Please try again.
    </p>
    <a
      href="/store"
      style={{
        padding: '12px 24px',
        background: '#8b5cf6',
        color: '#fff',
        borderRadius: 8,
        textDecoration: 'none',
        fontWeight: 500,
      }}
    >
      Back to Store
    </a>
  </div>
);

// ==================
// Route Definitions
// ==================

const marketplaceRoutes = createBrowserRouter([
  {
    path: '/',
    element: <MarketplaceRootLayout />,
    errorElement: <MarketplaceErrorPage />,
    children: [
      // Root redirect to store
      {
        index: true,
        element: <Navigate to="/store" replace />,
      },

      // ==================
      // PUBLIC STORE ROUTES
      // ==================

      // Landing page with hero, featured products, categories
      {
        path: 'store',
        element: <MarketplaceLandingPage />,
      },

      // Full catalog with search and filters
      {
        path: 'store/browse',
        element: <MarketplaceBrowsePage />,
      },

      // Category-filtered browse
      {
        path: 'store/category/:slug',
        element: <MarketplaceBrowsePage />,
      },

      // Product detail page
      {
        path: 'store/pipeline/:slug',
        element: <PipelineDetailPage />,
      },

      // Try-before-buy demo sandbox
      {
        path: 'store/demo/:slug',
        element: <DemoCanvasPage />,
      },

      // Checkout success (post-purchase)
      {
        path: 'store/checkout/success',
        element: <CheckoutSuccessPage />,
      },

      // Checkout cancelled
      {
        path: 'store/checkout/cancel',
        element: <CheckoutCancelPage />,
      },

      // ==================
      // AUTHENTICATED ROUTES
      // ==================

      // User's purchased pipelines
      {
        path: 'store/library',
        element: (
          <RequireAuth>
            <MyLibraryPage />
          </RequireAuth>
        ),
      },

      // Embed code generator for a purchase
      {
        path: 'store/library/:slug',
        element: (
          <RequireAuth>
            <LibraryItemPage />
          </RequireAuth>
        ),
      },

      // Minimal account settings
      {
        path: 'store/account',
        element: (
          <RequireAuth>
            <MarketplaceAccountPage />
          </RequireAuth>
        ),
      },

      // Authentication (marketplace-specific)
      {
        path: 'store/auth/login',
        element: <MarketplaceAuthPage />,
      },
      {
        path: 'store/auth/signup',
        element: <MarketplaceAuthPage />,
      },

      // ==================
      // LEGAL PAGES
      // ==================

      {
        path: 'privacy',
        element: <PrivacyPolicyPage />,
      },
      {
        path: 'terms',
        element: <TermsOfUsePage />,
      },

      // ==================
      // HIDDEN ROUTES (redirect when in marketplace mode)
      // ==================

      // Redirect all app routes to store
      {
        path: 'app',
        element: <Navigate to="/store" replace />,
      },
      {
        path: 'app/*',
        element: <Navigate to="/store" replace />,
      },
      {
        path: 'canvas/*',
        element: <Navigate to="/store" replace />,
      },
      {
        path: 'gallery',
        element: <Navigate to="/store" replace />,
      },
      {
        path: 'gallery/*',
        element: <Navigate to="/store" replace />,
      },
      {
        path: 'profile',
        element: <Navigate to="/store" replace />,
      },
      {
        path: 'profile/*',
        element: <Navigate to="/store" replace />,
      },
      {
        path: 'settings',
        element: <Navigate to="/store" replace />,
      },
      {
        path: 'workflows',
        element: <Navigate to="/store" replace />,
      },
      {
        path: 'workflows/*',
        element: <Navigate to="/store" replace />,
      },
      {
        path: 'lab',
        element: <Navigate to="/store" replace />,
      },
      {
        path: 'create',
        element: <Navigate to="/store" replace />,
      },
      {
        path: 'create/*',
        element: <Navigate to="/store" replace />,
      },

      // ==================
      // FALLBACK
      // ==================

      {
        path: '*',
        element: <Navigate to="/store" replace />,
      },
    ],
  },
]);

// ==================
// Router Component
// ==================

export const MarketplaceRouter: React.FC = () => {
  return <RouterProvider router={marketplaceRoutes} />;
};

export default MarketplaceRouter;
