/**
 * StickerNest v2 - App Router
 * Handles URL routing for canvas navigation, sharing, and embedding
 */

import React, { Suspense } from 'react';
import {
  createBrowserRouter,
  RouterProvider,
  Navigate,
  useParams,
  useSearchParams,
  Outlet,
} from 'react-router-dom';
import { CommandPaletteProvider } from '../shared-ui';
import { lazyWithRetry, lazyWithRetryNamed } from '../utils/lazyWithRetry';
import { RequireAuth } from '../components/auth';

// Lazy load pages for code splitting with automatic retry on chunk load failure
const MainApp = lazyWithRetry(() => import('../App'));
const SharedCanvasPage = lazyWithRetry(() => import('../pages/SharedCanvasPage'));
const EmbedCanvasPage = lazyWithRetry(() => import('../pages/EmbedCanvasPage'));
const EmbedWidgetPage = lazyWithRetry(() => import('../pages/EmbedWidgetPage'));
const LoginPage = lazyWithRetry(() => import('../pages/LoginPage'));
const SignupPage = lazyWithRetry(() => import('../pages/SignupPage'));
const UserProfilePage = lazyWithRetry(() => import('../pages/UserProfilePage'));
const FavoritesPage = lazyWithRetry(() => import('../pages/FavoritesPage'));
const ExplorePage = lazyWithRetry(() => import('../pages/ExplorePage'));
const MarketplacePage = lazyWithRetry(() => import('../pages/MarketplacePage'));
const WidgetDetailPage = lazyWithRetry(() => import('../pages/WidgetDetailPage'));
const SettingsPage = lazyWithRetry(() => import('../pages/SettingsPage'));
const LandingPage = lazyWithRetry(() => import('../pages/LandingPage'));
const HomePage = lazyWithRetry(() => import('../pages/HomePage'));
const AuthCallbackPage = lazyWithRetry(() => import('../pages/AuthCallbackPage'));
const BusinessCardDemoPage = lazyWithRetryNamed(() => import('../pages/BusinessCardDemoPage'), 'BusinessCardDemoPage');
const DemoMessagingPage = lazyWithRetry(() => import('../pages/DemoMessagingPage'));
const CommerceDemoPage = lazyWithRetry(() => import('../pages/CommerceDemoPage'));
const StickerLabPage = lazyWithRetry(() => import('../pages/StickerLabPage'));
const WidgetLabV2Page = lazyWithRetry(() => import('../pages/WidgetLabV2Page'));
const InviteAcceptPage = lazyWithRetry(() => import('../pages/InviteAcceptPage'));
const SharedWithMePage = lazyWithRetry(() => import('../pages/SharedWithMePage'));
const MessagesPage = lazyWithRetry(() => import('../pages/MessagesPage'));
const LearningDashboardPage = lazyWithRetry(() => import('../pages/LearningDashboardPage'));
const WorkflowEditorPage = lazyWithRetry(() => import('../pages/WorkflowEditorPage'));
const DevDashboardPage = lazyWithRetry(() => import('../pages/DevDashboardPage'));
const TestReportsPage = lazyWithRetry(() => import('../pages/dev/TestReports'));
const NotionTaskListTestPage = lazyWithRetry(() => import('../pages/NotionTaskListTestPage'));
const TestBook3DPipeline = lazyWithRetry(() => import('../pages/TestBook3DPipeline'));
const Library3DTestPage = lazyWithRetry(() => import('../pages/Library3DTestPage'));
const PrivacyPolicyPage = lazyWithRetry(() => import('../pages/public/PrivacyPolicyPage'));
const TermsOfUsePage = lazyWithRetry(() => import('../pages/public/TermsOfUsePage'));
const EmbedPipelinePage = lazyWithRetry(() => import('../pages/EmbedPipelinePage'));
const PipelinePublisherPage = lazyWithRetry(() => import('../pages/PipelinePublisherPage'));
const CreatorDashboardPage = lazyWithRetry(() => import('../pages/CreatorDashboardPage'));

// Marketplace / Store pages
const MarketplaceLandingPage = lazyWithRetry(() => import('../pages/marketplace/MarketplaceLandingPage'));
const MarketplaceBrowsePage = lazyWithRetry(() => import('../pages/marketplace/MarketplaceBrowsePage'));
const PipelineDetailPage = lazyWithRetry(() => import('../pages/marketplace/PipelineDetailPage'));
const DemoCanvasPage = lazyWithRetry(() => import('../pages/marketplace/DemoCanvasPage'));
const MyLibraryPage = lazyWithRetry(() => import('../pages/marketplace/MyLibraryPage'));
const LibraryItemPage = lazyWithRetry(() => import('../pages/marketplace/LibraryItemPage'));

// Loading component
const LoadingSpinner: React.FC = () => (
  <div style={{
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'var(--sn-bg-primary, #0f0f19)',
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
        borderTopColor: 'var(--sn-accent-primary, #8b5cf6)',
        borderRadius: '50%',
        animation: 'spin 1s linear infinite',
      }} />
      <span style={{ color: 'var(--sn-text-secondary, #94a3b8)', fontSize: 14 }}>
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

// Root layout wrapper
const RootLayout: React.FC = () => (
  <CommandPaletteProvider>
    <Suspense fallback={<LoadingSpinner />}>
      <Outlet />
    </Suspense>
  </CommandPaletteProvider>
);

import { RouteErrorPage } from '../pages/RouteErrorPage';

// ... (existing imports)

// Route definitions
const router = createBrowserRouter([
  {
    path: '/',
    element: <RootLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      // Landing page with waitlist and demo canvas
      {
        index: true,
        element: <LandingPage />,
      },
      // Canvas 2.0 demo home page (alternative)
      {
        path: 'home',
        element: <HomePage />,
      },
      // Authentication pages
      {
        path: 'login',
        element: <LoginPage />,
      },
      {
        path: 'signup',
        element: <SignupPage />,
      },
      // OAuth callback handler
      {
        path: 'auth/callback',
        element: <AuthCallbackPage />,
      },
      // User Profile - combined gallery and profile at /@username or /u/username
      {
        path: 'u/:username',
        element: <UserProfilePage />,
      },
      // Own profile (no username = current user) - requires auth
      {
        path: 'profile',
        element: (
          <RequireAuth>
            <UserProfilePage />
          </RequireAuth>
        ),
      },
      // Legacy gallery routes - redirect to profile
      {
        path: 'gallery',
        element: <Navigate to="/profile" replace />,
      },
      // Legacy gallery with username - use same component (will redirect in UI)
      {
        path: 'gallery/:username',
        element: <UserProfilePage />,
      },
      // Legacy profile with username
      {
        path: 'profile/:username',
        element: <UserProfilePage />,
      },
      // Favorites - saved canvases (requires auth)
      {
        path: 'favorites',
        element: (
          <RequireAuth>
            <FavoritesPage />
          </RequireAuth>
        ),
      },
      // Shared with me - canvases shared by others (requires auth)
      {
        path: 'shared',
        element: (
          <RequireAuth>
            <SharedWithMePage />
          </RequireAuth>
        ),
      },
      // Invite acceptance page
      {
        path: 'invite/:token',
        element: <InviteAcceptPage />,
      },
      // Redirect old dashboard route to app
      {
        path: 'dashboard',
        element: <Navigate to="/app" replace />,
      },
      // Main app (canvas workspace) - requires auth
      {
        path: 'app',
        element: (
          <RequireAuth>
            <MainApp />
          </RequireAuth>
        ),
      },
      // Explore / Discover public canvases
      {
        path: 'explore',
        element: <ExplorePage />,
      },
      // Marketplace
      {
        path: 'marketplace',
        element: <MarketplacePage />,
      },
      // Widget detail page
      {
        path: 'marketplace/:id',
        element: <WidgetDetailPage />,
      },
      // Store / Marketplace Landing
      {
        path: 'store',
        element: <MarketplaceLandingPage />,
      },
      // Store Browse with search and filters
      {
        path: 'store/browse',
        element: <MarketplaceBrowsePage />,
      },
      // Store Category browse
      {
        path: 'store/category/:slug',
        element: <MarketplaceBrowsePage />,
      },
      // Store Pipeline detail
      {
        path: 'store/pipeline/:slug',
        element: <PipelineDetailPage />,
      },
      // Store Demo sandbox
      {
        path: 'store/demo/:slug',
        element: <DemoCanvasPage />,
      },
      // My Library - purchased pipelines (requires auth)
      {
        path: 'store/library',
        element: (
          <RequireAuth>
            <MyLibraryPage />
          </RequireAuth>
        ),
      },
      // Library item detail (requires auth)
      {
        path: 'store/library/:slug',
        element: (
          <RequireAuth>
            <LibraryItemPage />
          </RequireAuth>
        ),
      },
      // Settings (authenticated)
      {
        path: 'settings',
        element: (
          <RequireAuth>
            <SettingsPage />
          </RequireAuth>
        ),
      },
      // Pipeline Publisher (authenticated) - Multi-step form for publishing pipelines
      {
        path: 'publish/pipeline',
        element: (
          <RequireAuth>
            <PipelinePublisherPage />
          </RequireAuth>
        ),
      },
      // Creator Dashboard (authenticated) - Full-featured creator management
      {
        path: 'creator',
        element: (
          <RequireAuth>
            <CreatorDashboardPage />
          </RequireAuth>
        ),
      },
      // Messages (authenticated)
      {
        path: 'messages',
        element: (
          <RequireAuth>
            <MessagesPage />
          </RequireAuth>
        ),
      },
      // AI Learning Dashboard (authenticated)
      {
        path: 'learning',
        element: <LearningDashboardPage />,
      },
      // Workflow Editor - Visual automation builder (n8n/Zapier style)
      {
        path: 'workflows',
        element: <WorkflowEditorPage />,
      },
      // Workflow Editor - Edit specific workflow
      {
        path: 'workflows/:workflowId',
        element: <WorkflowEditorPage />,
      },
      // Workflow Editor - Canvas-linked workflows
      {
        path: 'canvas/:canvasId/workflows',
        element: <WorkflowEditorPage />,
      },
      // Canvas Editor - Create new canvas (uses LandingPage as editor)
      {
        path: 'create',
        element: <LandingPage />,
      },
      // Canvas Editor - Edit existing canvas (uses LandingPage as editor)
      {
        path: 'create/:canvasId',
        element: <LandingPage />,
      },
      // Canvas by ID (for authenticated users) - Main canvas editing entry point
      {
        path: 'canvas/:canvasId',
        element: (
          <RequireAuth>
            <MainApp />
          </RequireAuth>
        ),
      },
      // Shared canvas by slug (public access)
      {
        path: 'c/:slug',
        element: <SharedCanvasPage />,
      },
      // Embed canvas (for iframe embedding)
      {
        path: 'embed/:slug',
        element: <EmbedCanvasPage />,
      },
      // Embed pipeline product (for iframe embedding)
      {
        path: 'embed/pipeline/:slug',
        element: <EmbedPipelinePage />,
      },
      // Embed individual widget - builtin widget by definition ID
      {
        path: 'embed/widget/builtin/:widgetDefId',
        element: <EmbedWidgetPage />,
      },
      // Embed individual widget - widget instance from canvas
      {
        path: 'embed/widget/:canvasId/:widgetId',
        element: <EmbedWidgetPage />,
      },
      // Business Card Demo
      {
        path: 'demo/business-card',
        element: <BusinessCardDemoPage />,
      },
      // Cross-Canvas Messaging Demo
      {
        path: 'demo/messaging',
        element: <DemoMessagingPage />,
      },
      // Commerce Demo - Test checkout flow
      {
        path: 'demo/commerce',
        element: <CommerceDemoPage />,
      },
      // Sticker Lab 3.0 - Widget development environment
      {
        path: 'lab',
        element: <StickerLabPage />,
      },
      // Widget Lab V2 - Enhanced widget development with node graph
      {
        path: 'widget-lab',
        element: <WidgetLabV2Page />,
      },
      // Dev Dashboard - Developer tools for feature tracking and system health
      {
        path: 'dev',
        element: <DevDashboardPage />,
      },
      // Dev Test Reports - Playwright test analysis dashboard
      {
        path: 'dev/reports',
        element: <TestReportsPage />,
      },
      // Notion Task List Test - Test Notion widget integration
      {
        path: 'dev/notion-task-list',
        element: <NotionTaskListTestPage />,
      },
      // Book3D Pipeline Test - Validate GLB loading and data binding
      {
        path: 'dev/book3d',
        element: <TestBook3DPipeline />,
      },
      // 3D Library View - Display books from database in 3D
      {
        path: 'dev/library-3d',
        element: <Library3DTestPage />,
      },
      // Privacy Policy - Required for public integrations (Notion, etc.)
      {
        path: 'privacy',
        element: <PrivacyPolicyPage />,
      },
      // Terms of Use - Required for public integrations (Notion, etc.)
      {
        path: 'terms',
        element: <TermsOfUsePage />,
      },
      // Fallback redirect
      {
        path: '*',
        element: <Navigate to="/" replace />,
      },
    ],
  },
]);

export const AppRouter: React.FC = () => {
  return <RouterProvider router={router} />;
};

export default AppRouter;

// ==================
// Route Hooks
// ==================

/**
 * Hook to get current canvas route params
 */
export function useCanvasParams() {
  const { canvasId, slug } = useParams<{ canvasId?: string; slug?: string }>();
  const [searchParams] = useSearchParams();

  return {
    canvasId,
    slug,
    isShared: !!slug,
    isEmbed: window.location.pathname.startsWith('/embed/'),
    password: searchParams.get('p') || undefined,
  };
}

/**
 * Generate shareable URL for a canvas
 */
export function generateShareUrl(slug: string, options?: { embed?: boolean; password?: string }): string {
  const baseUrl = window.location.origin;
  const path = options?.embed ? `/embed/${slug}` : `/c/${slug}`;
  let url = `${baseUrl}${path}`;

  if (options?.password) {
    url += `?p=${encodeURIComponent(options.password)}`;
  }

  return url;
}

/**
 * Generate embed code for a canvas
 */
export function generateEmbedCode(slug: string, width = 800, height = 600): string {
  const embedUrl = generateShareUrl(slug, { embed: true });
  return `<iframe src="${embedUrl}" width="${width}" height="${height}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
}

// ==================
// Widget Embed Helpers
// ==================

export interface WidgetEmbedOptions {
  width?: number;
  height?: number;
  theme?: 'dark' | 'light';
  showBranding?: boolean;
  initialState?: Record<string, any>;
}

/**
 * Generate embed URL for a builtin widget
 */
export function generateBuiltinWidgetEmbedUrl(
  widgetDefId: string,
  options?: WidgetEmbedOptions
): string {
  const baseUrl = window.location.origin;
  const encodedDefId = encodeURIComponent(widgetDefId);
  let url = `${baseUrl}/embed/widget/builtin/${encodedDefId}`;

  const params = new URLSearchParams();
  if (options?.width) params.set('width', String(options.width));
  if (options?.height) params.set('height', String(options.height));
  if (options?.theme) params.set('theme', options.theme);
  if (options?.showBranding === false) params.set('branding', 'hide');
  if (options?.initialState) {
    params.set('state', btoa(JSON.stringify(options.initialState)));
  }

  const queryString = params.toString();
  if (queryString) {
    url += `?${queryString}`;
  }

  return url;
}

/**
 * Generate embed URL for a widget instance from a canvas
 */
export function generateWidgetInstanceEmbedUrl(
  canvasIdOrSlug: string,
  widgetId: string,
  options?: WidgetEmbedOptions
): string {
  const baseUrl = window.location.origin;
  let url = `${baseUrl}/embed/widget/${encodeURIComponent(canvasIdOrSlug)}/${encodeURIComponent(widgetId)}`;

  const params = new URLSearchParams();
  if (options?.width) params.set('width', String(options.width));
  if (options?.height) params.set('height', String(options.height));
  if (options?.theme) params.set('theme', options.theme);
  if (options?.showBranding === false) params.set('branding', 'hide');

  const queryString = params.toString();
  if (queryString) {
    url += `?${queryString}`;
  }

  return url;
}

/**
 * Generate embed code for a builtin widget
 */
export function generateBuiltinWidgetEmbedCode(
  widgetDefId: string,
  options?: WidgetEmbedOptions
): string {
  const embedUrl = generateBuiltinWidgetEmbedUrl(widgetDefId, options);
  const width = options?.width || 400;
  const height = options?.height || 300;
  return `<iframe src="${embedUrl}" width="${width}" height="${height}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media" style="border-radius: 8px;"></iframe>`;
}

/**
 * Generate embed code for a widget instance
 */
export function generateWidgetInstanceEmbedCode(
  canvasIdOrSlug: string,
  widgetId: string,
  options?: WidgetEmbedOptions
): string {
  const embedUrl = generateWidgetInstanceEmbedUrl(canvasIdOrSlug, widgetId, options);
  const width = options?.width || 400;
  const height = options?.height || 300;
  return `<iframe src="${embedUrl}" width="${width}" height="${height}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media" style="border-radius: 8px;"></iframe>`;
}

/**
 * Generate embed code for a canvas with extended options
 */
export function generateCanvasEmbedCode(
  slug: string,
  options?: {
    width?: number;
    height?: number;
    responsive?: boolean;
  }
): string {
  const embedUrl = generateShareUrl(slug, { embed: true });
  const width = options?.width || 800;
  const height = options?.height || 600;

  if (options?.responsive) {
    return `<div style="position: relative; padding-bottom: ${(height / width) * 100}%; height: 0; overflow: hidden;">
  <iframe src="${embedUrl}" style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; border: none; border-radius: 8px;" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
</div>`;
  }

  return `<iframe src="${embedUrl}" width="${width}" height="${height}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen style="border-radius: 8px;"></iframe>`;
}

// ==================
// Pipeline Embed Helpers
// ==================

export interface PipelineEmbedOptions {
  width?: number | string;
  height?: number;
  token?: string;
  theme?: 'dark' | 'light' | 'system';
  showBranding?: boolean;
  sessionId?: string;
}

/**
 * Generate embed URL for a pipeline product
 */
export function generatePipelineEmbedUrl(
  slug: string,
  options?: PipelineEmbedOptions
): string {
  const baseUrl = window.location.origin;
  let url = `${baseUrl}/embed/pipeline/${encodeURIComponent(slug)}`;

  const params = new URLSearchParams();
  if (options?.token) params.set('token', options.token);
  if (options?.theme) params.set('theme', options.theme);
  if (options?.showBranding === false) params.set('branding', 'hide');
  if (options?.sessionId) params.set('session', options.sessionId);

  const queryString = params.toString();
  if (queryString) {
    url += `?${queryString}`;
  }

  return url;
}

/**
 * Generate embed code for a pipeline product
 */
export function generatePipelineEmbedCode(
  slug: string,
  options?: PipelineEmbedOptions
): string {
  const embedUrl = generatePipelineEmbedUrl(slug, options);
  const width = options?.width ?? '100%';
  const height = options?.height ?? 600;

  return `<iframe src="${embedUrl}" width="${width}" height="${height}" frameborder="0" allow="clipboard-write" style="border-radius: 8px;"></iframe>`;
}

/**
 * Generate responsive embed code for a pipeline product
 */
export function generatePipelineResponsiveEmbedCode(
  slug: string,
  options?: PipelineEmbedOptions & { aspectRatio?: number }
): string {
  const embedUrl = generatePipelineEmbedUrl(slug, options);
  const aspectRatio = options?.aspectRatio ?? 56.25; // 16:9 default

  return `<div style="position: relative; padding-bottom: ${aspectRatio}%; height: 0; overflow: hidden;">
  <iframe src="${embedUrl}" style="position: absolute; top: 0; left: 0; width: 100%; height: 100%; border: none; border-radius: 8px;" allow="clipboard-write"></iframe>
</div>`;
}
