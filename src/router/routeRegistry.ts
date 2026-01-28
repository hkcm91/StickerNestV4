/**
 * StickerNest - Route Registry
 *
 * Centralized registry of all application routes.
 * This is the single source of truth for routing - when you add or remove
 * a page, update this registry and it will automatically update:
 * - The app router
 * - The dev dashboard pages directory
 * - Navigation components
 */

export type RouteCategory =
  | 'public'
  | 'auth'
  | 'canvas'
  | 'social'
  | 'marketplace'
  | 'creator'
  | 'settings'
  | 'dev'
  | 'embed'
  | 'demo'
  | 'legal';

export interface RouteDefinition {
  /** URL path (supports params like :id) */
  path: string;
  /** Human-readable name */
  name: string;
  /** Brief description of the page */
  description: string;
  /** Route category for grouping */
  category: RouteCategory;
  /** Whether authentication is required */
  requiresAuth: boolean;
  /** Whether this is shown in navigation */
  showInNav?: boolean;
  /** Icon for the route (emoji or icon name) */
  icon?: string;
  /** Component import path (relative to pages/) */
  component: string;
  /** Child routes */
  children?: RouteDefinition[];
  /** Whether this is a redirect-only route */
  isRedirect?: boolean;
  /** Redirect target if isRedirect is true */
  redirectTo?: string;
}

/**
 * Main Application Routes
 *
 * ADD NEW ROUTES HERE - they will automatically appear in:
 * - The router (AppRouter.tsx)
 * - Dev Dashboard page directory
 */
export const appRoutes: RouteDefinition[] = [
  // ==================
  // PUBLIC ROUTES
  // ==================
  {
    path: '/',
    name: 'Landing Page',
    description: 'Main landing page with waitlist and demo canvas',
    category: 'public',
    requiresAuth: false,
    showInNav: false,
    icon: '🏠',
    component: 'LandingPage',
  },
  {
    path: '/home',
    name: 'Home',
    description: 'Canvas 2.0 demo home page',
    category: 'public',
    requiresAuth: false,
    showInNav: true,
    icon: '🏡',
    component: 'HomePage',
  },
  {
    path: '/explore',
    name: 'Explore',
    description: 'Discover public canvases',
    category: 'social',
    requiresAuth: false,
    showInNav: true,
    icon: '🔍',
    component: 'ExplorePage',
  },

  // ==================
  // AUTHENTICATION
  // ==================
  {
    path: '/login',
    name: 'Login',
    description: 'User login page',
    category: 'auth',
    requiresAuth: false,
    showInNav: false,
    icon: '🔑',
    component: 'LoginPage',
  },
  {
    path: '/signup',
    name: 'Sign Up',
    description: 'New user registration',
    category: 'auth',
    requiresAuth: false,
    showInNav: false,
    icon: '📝',
    component: 'SignupPage',
  },
  {
    path: '/auth/callback',
    name: 'Auth Callback',
    description: 'OAuth callback handler',
    category: 'auth',
    requiresAuth: false,
    showInNav: false,
    icon: '🔄',
    component: 'AuthCallbackPage',
  },

  // ==================
  // CANVAS & APP
  // ==================
  {
    path: '/app',
    name: 'Canvas Workspace',
    description: 'Main canvas editing workspace',
    category: 'canvas',
    requiresAuth: true,
    showInNav: true,
    icon: '🎨',
    component: 'App',
  },
  {
    path: '/canvas/:canvasId',
    name: 'Canvas Editor',
    description: 'Edit a specific canvas',
    category: 'canvas',
    requiresAuth: true,
    showInNav: false,
    icon: '🖼️',
    component: 'App',
  },
  {
    path: '/create',
    name: 'Create Canvas',
    description: 'Create a new canvas',
    category: 'canvas',
    requiresAuth: false,
    showInNav: true,
    icon: '✨',
    component: 'LandingPage',
  },
  {
    path: '/create/:canvasId',
    name: 'Edit Canvas',
    description: 'Edit existing canvas in landing editor',
    category: 'canvas',
    requiresAuth: false,
    showInNav: false,
    icon: '✏️',
    component: 'LandingPage',
  },
  {
    path: '/c/:slug',
    name: 'Shared Canvas',
    description: 'View a publicly shared canvas',
    category: 'canvas',
    requiresAuth: false,
    showInNav: false,
    icon: '🔗',
    component: 'SharedCanvasPage',
  },

  // ==================
  // USER & PROFILE
  // ==================
  {
    path: '/profile',
    name: 'My Profile',
    description: 'Current user profile and gallery',
    category: 'social',
    requiresAuth: true,
    showInNav: true,
    icon: '👤',
    component: 'UserProfilePage',
  },
  {
    path: '/u/:username',
    name: 'User Profile',
    description: 'View another user\'s profile',
    category: 'social',
    requiresAuth: false,
    showInNav: false,
    icon: '👥',
    component: 'UserProfilePage',
  },
  {
    path: '/favorites',
    name: 'Favorites',
    description: 'Saved/favorited canvases',
    category: 'social',
    requiresAuth: true,
    showInNav: true,
    icon: '⭐',
    component: 'FavoritesPage',
  },
  {
    path: '/shared',
    name: 'Shared With Me',
    description: 'Canvases shared by others',
    category: 'social',
    requiresAuth: true,
    showInNav: true,
    icon: '📨',
    component: 'SharedWithMePage',
  },
  {
    path: '/messages',
    name: 'Messages',
    description: 'Direct messages and notifications',
    category: 'social',
    requiresAuth: true,
    showInNav: true,
    icon: '💬',
    component: 'MessagesPage',
  },
  {
    path: '/invite/:token',
    name: 'Accept Invite',
    description: 'Accept a canvas collaboration invite',
    category: 'social',
    requiresAuth: false,
    showInNav: false,
    icon: '📩',
    component: 'InviteAcceptPage',
  },

  // ==================
  // MARKETPLACE
  // ==================
  {
    path: '/marketplace',
    name: 'Marketplace',
    description: 'Browse widgets and pipelines',
    category: 'marketplace',
    requiresAuth: false,
    showInNav: true,
    icon: '🛒',
    component: 'MarketplacePage',
  },
  {
    path: '/marketplace/:id',
    name: 'Widget Details',
    description: 'View widget/pipeline details',
    category: 'marketplace',
    requiresAuth: false,
    showInNav: false,
    icon: '📦',
    component: 'WidgetDetailPage',
  },
  {
    path: '/store',
    name: 'Store Landing',
    description: 'Pipeline store landing page',
    category: 'marketplace',
    requiresAuth: false,
    showInNav: false,
    icon: '🏪',
    component: 'marketplace/MarketplaceLandingPage',
  },
  {
    path: '/store/browse',
    name: 'Browse Store',
    description: 'Browse all store products',
    category: 'marketplace',
    requiresAuth: false,
    showInNav: false,
    icon: '🔎',
    component: 'marketplace/MarketplaceBrowsePage',
  },
  {
    path: '/store/category/:slug',
    name: 'Store Category',
    description: 'Browse products by category',
    category: 'marketplace',
    requiresAuth: false,
    showInNav: false,
    icon: '📂',
    component: 'marketplace/MarketplaceBrowsePage',
  },
  {
    path: '/store/pipeline/:slug',
    name: 'Pipeline Details',
    description: 'View pipeline product details',
    category: 'marketplace',
    requiresAuth: false,
    showInNav: false,
    icon: '🔧',
    component: 'marketplace/PipelineDetailPage',
  },
  {
    path: '/store/demo/:slug',
    name: 'Pipeline Demo',
    description: 'Try pipeline before purchasing',
    category: 'marketplace',
    requiresAuth: false,
    showInNav: false,
    icon: '🎮',
    component: 'marketplace/DemoCanvasPage',
  },
  {
    path: '/store/library',
    name: 'My Library',
    description: 'Your purchased pipelines',
    category: 'marketplace',
    requiresAuth: true,
    showInNav: true,
    icon: '📚',
    component: 'marketplace/MyLibraryPage',
  },
  {
    path: '/store/library/:slug',
    name: 'Library Item',
    description: 'View purchased item details',
    category: 'marketplace',
    requiresAuth: true,
    showInNav: false,
    icon: '📖',
    component: 'marketplace/LibraryItemPage',
  },
  {
    path: '/store/account',
    name: 'Store Account',
    description: 'Marketplace account settings',
    category: 'marketplace',
    requiresAuth: true,
    showInNav: false,
    icon: '⚙️',
    component: 'marketplace/MarketplaceAccountPage',
  },
  {
    path: '/store/auth/login',
    name: 'Store Login',
    description: 'Marketplace login',
    category: 'marketplace',
    requiresAuth: false,
    showInNav: false,
    icon: '🔐',
    component: 'marketplace/MarketplaceAuthPage',
  },
  {
    path: '/store/checkout/success',
    name: 'Checkout Success',
    description: 'Purchase confirmation page',
    category: 'marketplace',
    requiresAuth: false,
    showInNav: false,
    icon: '✅',
    component: 'marketplace/CheckoutSuccessPage',
  },
  {
    path: '/store/checkout/cancel',
    name: 'Checkout Cancelled',
    description: 'Purchase cancelled page',
    category: 'marketplace',
    requiresAuth: false,
    showInNav: false,
    icon: '❌',
    component: 'marketplace/CheckoutCancelPage',
  },

  // ==================
  // CREATOR
  // ==================
  {
    path: '/creator',
    name: 'Creator Dashboard',
    description: 'Manage your published content and earnings',
    category: 'creator',
    requiresAuth: true,
    showInNav: true,
    icon: '💰',
    component: 'CreatorDashboardPage',
  },
  {
    path: '/publish/pipeline',
    name: 'Publish Pipeline',
    description: 'Publish a new pipeline to the store',
    category: 'creator',
    requiresAuth: true,
    showInNav: true,
    icon: '🚀',
    component: 'PipelinePublisherPage',
  },

  // ==================
  // WORKFLOWS
  // ==================
  {
    path: '/workflows',
    name: 'Workflows',
    description: 'Visual automation builder',
    category: 'canvas',
    requiresAuth: false,
    showInNav: true,
    icon: '⚡',
    component: 'WorkflowEditorPage',
  },
  {
    path: '/workflows/:workflowId',
    name: 'Edit Workflow',
    description: 'Edit a specific workflow',
    category: 'canvas',
    requiresAuth: false,
    showInNav: false,
    icon: '🔀',
    component: 'WorkflowEditorPage',
  },
  {
    path: '/canvas/:canvasId/workflows',
    name: 'Canvas Workflows',
    description: 'Workflows linked to a canvas',
    category: 'canvas',
    requiresAuth: false,
    showInNav: false,
    icon: '🔗',
    component: 'WorkflowEditorPage',
  },

  // ==================
  // SETTINGS
  // ==================
  {
    path: '/settings',
    name: 'Settings',
    description: 'Account and app settings',
    category: 'settings',
    requiresAuth: true,
    showInNav: true,
    icon: '⚙️',
    component: 'SettingsPage',
  },

  // ==================
  // LEARNING & AI
  // ==================
  {
    path: '/learning',
    name: 'Learning Dashboard',
    description: 'AI-powered learning assistant',
    category: 'canvas',
    requiresAuth: false,
    showInNav: true,
    icon: '🧠',
    component: 'LearningDashboardPage',
  },

  // ==================
  // LAB & TOOLS
  // ==================
  {
    path: '/lab',
    name: 'Sticker Lab',
    description: 'Widget development environment',
    category: 'dev',
    requiresAuth: false,
    showInNav: true,
    icon: '🧪',
    component: 'StickerLabPage',
  },

  // ==================
  // DEV TOOLS
  // ==================
  {
    path: '/dev',
    name: 'Dev Dashboard',
    description: 'Developer tools and system health',
    category: 'dev',
    requiresAuth: false,
    showInNav: true,
    icon: '🛠️',
    component: 'DevDashboardPage',
  },
  {
    path: '/dev/reports',
    name: 'Test Reports',
    description: 'Playwright test analysis',
    category: 'dev',
    requiresAuth: false,
    showInNav: false,
    icon: '📊',
    component: 'dev/TestReports',
  },
  {
    path: '/dev/notion-task-list',
    name: 'Notion Task List Test',
    description: 'Test Notion widget integration',
    category: 'dev',
    requiresAuth: false,
    showInNav: true,
    icon: '📝',
    component: 'NotionTaskListTestPage',
  },

  // ==================
  // DEMOS
  // ==================
  {
    path: '/demo/business-card',
    name: 'Business Card Demo',
    description: 'Business card pipeline demo',
    category: 'demo',
    requiresAuth: false,
    showInNav: false,
    icon: '💼',
    component: 'BusinessCardDemoPage',
  },
  {
    path: '/demo/messaging',
    name: 'Messaging Demo',
    description: 'Cross-canvas messaging demo',
    category: 'demo',
    requiresAuth: false,
    showInNav: false,
    icon: '📧',
    component: 'DemoMessagingPage',
  },
  {
    path: '/demo/commerce',
    name: 'Commerce Demo',
    description: 'Test checkout flow',
    category: 'demo',
    requiresAuth: false,
    showInNav: false,
    icon: '🛍️',
    component: 'CommerceDemoPage',
  },

  // ==================
  // EMBEDS
  // ==================
  {
    path: '/embed/:slug',
    name: 'Embed Canvas',
    description: 'Embeddable canvas viewer',
    category: 'embed',
    requiresAuth: false,
    showInNav: false,
    icon: '🖼️',
    component: 'EmbedCanvasPage',
  },
  {
    path: '/embed/pipeline/:slug',
    name: 'Embed Pipeline',
    description: 'Embeddable pipeline widget',
    category: 'embed',
    requiresAuth: false,
    showInNav: false,
    icon: '🔌',
    component: 'EmbedPipelinePage',
  },
  {
    path: '/embed/widget/builtin/:widgetDefId',
    name: 'Embed Builtin Widget',
    description: 'Embed a builtin widget',
    category: 'embed',
    requiresAuth: false,
    showInNav: false,
    icon: '📦',
    component: 'EmbedWidgetPage',
  },
  {
    path: '/embed/widget/:canvasId/:widgetId',
    name: 'Embed Widget Instance',
    description: 'Embed a widget from a canvas',
    category: 'embed',
    requiresAuth: false,
    showInNav: false,
    icon: '🧩',
    component: 'EmbedWidgetPage',
  },

  // ==================
  // LEGAL
  // ==================
  {
    path: '/privacy',
    name: 'Privacy Policy',
    description: 'Privacy policy page',
    category: 'legal',
    requiresAuth: false,
    showInNav: false,
    icon: '🔒',
    component: 'public/PrivacyPolicyPage',
  },
  {
    path: '/terms',
    name: 'Terms of Use',
    description: 'Terms of service page',
    category: 'legal',
    requiresAuth: false,
    showInNav: false,
    icon: '📜',
    component: 'public/TermsOfUsePage',
  },

  // ==================
  // PUBLIC PROFILES (additional routes)
  // ==================
  {
    path: '/gallery',
    name: 'Gallery (Legacy)',
    description: 'Legacy gallery redirect',
    category: 'social',
    requiresAuth: false,
    showInNav: false,
    isRedirect: true,
    redirectTo: '/profile',
    icon: '🖼️',
    component: '',
  },
  {
    path: '/gallery/:username',
    name: 'User Gallery (Legacy)',
    description: 'Legacy user gallery',
    category: 'social',
    requiresAuth: false,
    showInNav: false,
    icon: '🖼️',
    component: 'UserProfilePage',
  },
  {
    path: '/profile/:username',
    name: 'Profile by Username',
    description: 'View profile by username',
    category: 'social',
    requiresAuth: false,
    showInNav: false,
    icon: '👤',
    component: 'UserProfilePage',
  },
  {
    path: '/dashboard',
    name: 'Dashboard (Legacy)',
    description: 'Legacy dashboard redirect',
    category: 'canvas',
    requiresAuth: false,
    showInNav: false,
    isRedirect: true,
    redirectTo: '/app',
    icon: '📊',
    component: '',
  },
];

// ==================
// Helper Functions
// ==================

/**
 * Get all routes (flat list)
 */
export function getAllRoutes(): RouteDefinition[] {
  return appRoutes;
}

/**
 * Get routes by category
 */
export function getRoutesByCategory(category: RouteCategory): RouteDefinition[] {
  return appRoutes.filter(route => route.category === category);
}

/**
 * Get routes that should appear in navigation
 */
export function getNavRoutes(): RouteDefinition[] {
  return appRoutes.filter(route => route.showInNav);
}

/**
 * Get routes that require authentication
 */
export function getAuthRequiredRoutes(): RouteDefinition[] {
  return appRoutes.filter(route => route.requiresAuth);
}

/**
 * Get routes grouped by category
 */
export function getRoutesGroupedByCategory(): Record<RouteCategory, RouteDefinition[]> {
  const grouped: Record<RouteCategory, RouteDefinition[]> = {
    public: [],
    auth: [],
    canvas: [],
    social: [],
    marketplace: [],
    creator: [],
    settings: [],
    dev: [],
    embed: [],
    demo: [],
    legal: [],
  };

  for (const route of appRoutes) {
    grouped[route.category].push(route);
  }

  return grouped;
}

/**
 * Get route count statistics
 */
export function getRouteStats(): {
  total: number;
  byCategory: Record<RouteCategory, number>;
  requiresAuth: number;
  public: number;
} {
  const grouped = getRoutesGroupedByCategory();
  const byCategory = {} as Record<RouteCategory, number>;

  for (const [category, routes] of Object.entries(grouped)) {
    byCategory[category as RouteCategory] = routes.length;
  }

  return {
    total: appRoutes.length,
    byCategory,
    requiresAuth: appRoutes.filter(r => r.requiresAuth).length,
    public: appRoutes.filter(r => !r.requiresAuth).length,
  };
}

/**
 * Find route by path
 */
export function findRouteByPath(path: string): RouteDefinition | undefined {
  return appRoutes.find(route => route.path === path);
}

/**
 * Category display names and colors
 */
export const categoryMeta: Record<RouteCategory, { label: string; color: string }> = {
  public: { label: 'Public', color: '#22c55e' },
  auth: { label: 'Authentication', color: '#f59e0b' },
  canvas: { label: 'Canvas', color: '#8b5cf6' },
  social: { label: 'Social', color: '#3b82f6' },
  marketplace: { label: 'Marketplace', color: '#ec4899' },
  creator: { label: 'Creator', color: '#14b8a6' },
  settings: { label: 'Settings', color: '#64748b' },
  dev: { label: 'Development', color: '#ef4444' },
  embed: { label: 'Embeds', color: '#6366f1' },
  demo: { label: 'Demos', color: '#f97316' },
  legal: { label: 'Legal', color: '#78716c' },
};
