/**
 * StickerNest v4 - Embeddable Pipeline Products
 * Types for sellable, embeddable widget pipelines
 */

import type { WidgetInstance, Pipeline, PipelineConnection, PipelineNode } from './domain';

// ============================================
// Pipeline Product - The Sellable Unit
// ============================================

/**
 * Pipeline product definition - the blueprint for a sellable pipeline
 * Contains all widgets, connections, and default state needed to run
 */
export interface PipelineProductDefinition {
  /** Schema version for migrations */
  schemaVersion: string;

  /** Widget templates included in this pipeline */
  widgets: PipelineWidgetTemplate[];

  /** Connections between widgets */
  connections: PipelineConnection[];

  /** Layout configuration */
  layout: PipelineLayout;

  /** Default state for each widget */
  defaultStates: Record<string, Record<string, unknown>>;

  /** Pipeline metadata */
  meta: {
    /** Minimum app version required */
    minAppVersion?: string;
    /** Required capabilities */
    requiredCapabilities?: string[];
    /** External dependencies */
    dependencies?: string[];
  };
}

/**
 * Widget template within a pipeline product
 * Similar to WidgetInstance but without canvas-specific IDs
 */
export interface PipelineWidgetTemplate {
  /** Template ID (used for internal reference) */
  templateId: string;
  /** Widget definition ID */
  widgetDefId: string;
  /** Version of the widget */
  version: string;
  /** Display name */
  name?: string;
  /** Relative position within pipeline */
  position: { x: number; y: number };
  /** Size */
  width: number;
  height: number;
  /** Default state */
  defaultState?: Record<string, unknown>;
  /** Settings schema override */
  settings?: Record<string, unknown>;
  /** Whether this widget is the "hero" (main focus) */
  isHero?: boolean;
  /** Whether state should persist */
  persistState?: boolean;
  /** Input connections this widget accepts */
  inputs?: string[];
  /** Output events this widget emits */
  outputs?: string[];
}

/**
 * Pipeline layout configuration
 */
export interface PipelineLayout {
  /** Layout mode */
  mode: 'free' | 'grid' | 'stack-vertical' | 'stack-horizontal' | 'responsive';
  /** Container dimensions (for responsive scaling) */
  containerWidth: number;
  containerHeight: number;
  /** Minimum dimensions */
  minWidth?: number;
  minHeight?: number;
  /** Maximum dimensions */
  maxWidth?: number;
  maxHeight?: number;
  /** Padding around widgets */
  padding?: number;
  /** Gap between widgets (for grid/stack) */
  gap?: number;
  /** Grid columns (for grid mode) */
  gridColumns?: number;
  /** Background configuration */
  background?: {
    type: 'color' | 'gradient' | 'transparent';
    value?: string;
  };
  /** Border radius for the container */
  borderRadius?: number;
}

// ============================================
// Pipeline Product (Full Entity)
// ============================================

/**
 * Pipeline product - a sellable, embeddable pipeline
 * This is what users purchase and embed
 */
export interface PipelineProduct {
  id: string;
  creatorId: string;

  // Identity
  slug: string;
  name: string;
  tagline?: string;
  description?: string;

  // Definition
  definition: PipelineProductDefinition;

  // Preview assets
  thumbnailUrl?: string;
  previewUrls: string[];
  previewVideo?: string;
  demoUrl?: string;

  // Categorization
  category: string;
  tags: string[];

  // Pricing (in cents)
  isFree: boolean;
  oneTimePrice?: number;

  // Subscription benefits (what extra features subscribers get)
  subscriptionBenefits: string[];

  // Stripe IDs
  stripeProductId?: string;
  stripePriceId?: string;

  // Feature flags
  allowAnonymousUse: boolean;
  persistAnonymousState: boolean;
  requiresPurchase: boolean;

  // Embed settings (defaults)
  defaultTheme: 'light' | 'dark' | 'system';
  allowThemeOverride: boolean;
  showBranding: boolean;
  brandingPosition: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

  // Stats
  viewCount: number;
  purchaseCount: number;
  activeUsers: number;
  rating: number;
  ratingCount: number;

  // Status
  isPublished: boolean;
  isFeatured: boolean;
  isVerified: boolean;

  // Versioning
  currentVersion: string;

  // Timestamps
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
}

// ============================================
// Pipeline Session - User Progress
// ============================================

/**
 * Pipeline session state - all data for a user's session
 */
export interface PipelineSessionState {
  /** State for each widget (keyed by templateId) */
  widgetStates: Record<string, Record<string, unknown>>;
  /** Session metadata */
  metadata: {
    /** When session was started */
    startedAt: string;
    /** Last interaction time */
    lastInteractionAt: string;
    /** Interaction count */
    interactionCount: number;
    /** Total time spent (seconds) */
    totalTimeSpent: number;
    /** Completed milestones/achievements */
    completedMilestones?: string[];
    /** Custom data from widgets */
    customData?: Record<string, unknown>;
  };
}

/**
 * Pipeline session - represents a user's ongoing use of a pipeline
 */
export interface PipelineSession {
  id: string;
  productId: string;

  // Owner identification
  userId?: string;          // Authenticated user
  anonymousId?: string;     // Browser fingerprint for anonymous
  deviceFingerprint?: string;

  // Session state
  state: PipelineSessionState;

  // Metadata
  lastActiveAt: string;
  totalTimeSpent: number;
  interactionCount: number;

  // Embed context
  embedOrigin?: string;
  embedTokenId?: string;

  // Upgrade tracking
  purchaseId?: string;
  isSubscriber: boolean;

  // Status
  isActive: boolean;

  // Timestamps
  createdAt: string;
  updatedAt: string;
}

// ============================================
// Pipeline Purchase
// ============================================

export type PurchaseType = 'one_time' | 'subscription';
export type PurchaseStatus = 'active' | 'expired' | 'canceled' | 'refunded';

/**
 * Pipeline purchase record
 */
export interface PipelinePurchase {
  id: string;
  productId: string;
  userId: string;

  // Purchase details
  purchaseType: PurchaseType;
  status: PurchaseStatus;
  priceAmount: number; // In cents

  // Stripe IDs
  stripePaymentIntentId?: string;
  stripeCheckoutSessionId?: string;

  // Creator payout tracking
  creatorId: string;
  creatorEarnings: number;
  platformFee: number;
  payoutComplete: boolean;

  // License
  licenseKey?: string;

  // Timestamps
  purchasedAt: string;
  expiresAt?: string;
  updatedAt: string;
}

// ============================================
// Pipeline Embed Token
// ============================================

/**
 * Embed token for pipelines - controls how pipeline can be embedded
 */
export interface PipelineEmbedToken {
  id: string;
  productId: string;

  // Token
  token: string;

  // Embed settings
  allowedOrigins: string[];

  // Customization overrides
  theme?: 'light' | 'dark' | 'system';
  showBranding?: boolean;
  customBranding?: {
    logoUrl?: string;
    logoPosition?: string;
    primaryColor?: string;
    accentColor?: string;
  };

  // Behavior settings
  allowStateSync: boolean;
  allowAnonymous: boolean;
  forceAuth: boolean;

  // Usage tracking
  viewCount: number;
  uniqueUsers: number;
  totalInteractions: number;

  // Status
  isActive: boolean;
  expiresAt?: string;

  // Label
  label?: string;

  // Timestamps
  createdAt: string;
  updatedAt: string;
}

// ============================================
// Embed Configuration
// ============================================

/**
 * Runtime embed configuration passed to the embedded pipeline
 */
export interface PipelineEmbedConfig {
  /** Pipeline product ID */
  productId: string;
  /** Embed token (if using token auth) */
  token?: string;
  /** Theme override */
  theme?: 'light' | 'dark' | 'system';
  /** Show branding */
  showBranding?: boolean;
  /** Custom branding */
  customBranding?: {
    logoUrl?: string;
    primaryColor?: string;
  };
  /** Session ID (for restoring session) */
  sessionId?: string;
  /** Anonymous ID (for anonymous persistence) */
  anonymousId?: string;
  /** Demo mode - skip persistence and purchase requirements */
  demoMode?: boolean;
  /** Callback for state changes */
  onStateChange?: (state: PipelineSessionState) => void;
  /** Callback for events */
  onEvent?: (event: PipelineEmbedEvent) => void;
  /** Callback for purchase prompt */
  onPurchasePrompt?: (product: PipelineProduct) => void;
  /** Callback for upgrade prompt */
  onUpgradePrompt?: (benefits: string[]) => void;
}

/**
 * Events emitted by embedded pipeline
 */
export type PipelineEmbedEvent =
  | { type: 'ready'; payload: { productId: string; sessionId: string } }
  | { type: 'state-change'; payload: { widgetId: string; state: Record<string, unknown> } }
  | { type: 'interaction'; payload: { widgetId: string; action: string } }
  | { type: 'milestone'; payload: { milestone: string } }
  | { type: 'error'; payload: { code: string; message: string } }
  | { type: 'purchase-required'; payload: { productId: string } }
  | { type: 'upgrade-suggested'; payload: { benefits: string[] } };

// ============================================
// API Request/Response Types
// ============================================

/**
 * Create pipeline product request
 */
export interface CreatePipelineProductRequest {
  name: string;
  slug: string;
  tagline?: string;
  description?: string;
  definition: PipelineProductDefinition;
  category?: string;
  tags?: string[];
  isFree?: boolean;
  oneTimePrice?: number;
  allowAnonymousUse?: boolean;
  persistAnonymousState?: boolean;
  requiresPurchase?: boolean;
}

/**
 * Update pipeline product request
 */
export interface UpdatePipelineProductRequest {
  name?: string;
  tagline?: string;
  description?: string;
  definition?: PipelineProductDefinition;
  category?: string;
  tags?: string[];
  isFree?: boolean;
  oneTimePrice?: number;
  allowAnonymousUse?: boolean;
  persistAnonymousState?: boolean;
  requiresPurchase?: boolean;
  isPublished?: boolean;
  defaultTheme?: 'light' | 'dark' | 'system';
  showBranding?: boolean;
}

/**
 * Pipeline embed response (what the embed endpoint returns)
 */
export interface PipelineEmbedResponse {
  product: PipelineProduct;
  session: PipelineSession;
  embedConfig: {
    theme: 'light' | 'dark' | 'system';
    showBranding: boolean;
    branding?: {
      logoUrl?: string;
      primaryColor?: string;
    };
    allowStateSync: boolean;
  };
  purchase?: PipelinePurchase;
  isOwner: boolean;
  canUse: boolean;
  requiresPurchase: boolean;
}

/**
 * Save session state request
 */
export interface SaveSessionStateRequest {
  sessionId: string;
  widgetStates: Record<string, Record<string, unknown>>;
  metadata?: {
    interactionCount?: number;
    totalTimeSpent?: number;
    completedMilestones?: string[];
    customData?: Record<string, unknown>;
  };
}

/**
 * Pipeline checkout request
 */
export interface PipelineCheckoutRequest {
  productId: string;
  successUrl: string;
  cancelUrl: string;
  sessionId?: string; // To link purchase to existing session
}

/**
 * Pipeline checkout response
 */
export interface PipelineCheckoutResponse {
  checkoutUrl: string;
  sessionId: string;
}

// ============================================
// Embed URL Helpers
// ============================================

/**
 * Generate embed URL for a pipeline product
 */
export function generatePipelineEmbedUrl(
  baseUrl: string,
  slug: string,
  options?: {
    token?: string;
    theme?: string;
    anonymousId?: string;
    sessionId?: string;
  }
): string {
  const url = new URL(`${baseUrl}/embed/pipeline/${slug}`);

  if (options?.token) {
    url.searchParams.set('token', options.token);
  }
  if (options?.theme) {
    url.searchParams.set('theme', options.theme);
  }
  if (options?.anonymousId) {
    url.searchParams.set('anonId', options.anonymousId);
  }
  if (options?.sessionId) {
    url.searchParams.set('session', options.sessionId);
  }

  return url.toString();
}

/**
 * Generate iframe embed code
 */
export function generatePipelineEmbedCode(
  baseUrl: string,
  slug: string,
  options?: {
    width?: string | number;
    height?: string | number;
    token?: string;
    theme?: string;
  }
): string {
  const width = options?.width ?? '100%';
  const height = options?.height ?? 600;
  const src = generatePipelineEmbedUrl(baseUrl, slug, { token: options?.token, theme: options?.theme });

  return `<iframe src="${src}" width="${width}" height="${height}" frameborder="0" allow="clipboard-write" style="border-radius: 8px;"></iframe>`;
}

/**
 * Generate anonymous ID for session persistence
 * Uses a combination of random ID and stored localStorage ID
 */
export function generateAnonymousId(): string {
  if (typeof window === 'undefined') {
    return `anon_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
  }

  const storageKey = 'stickernest_anon_id';
  let anonId = localStorage.getItem(storageKey);

  if (!anonId) {
    anonId = `anon_${Date.now()}_${Math.random().toString(36).substring(2, 15)}`;
    localStorage.setItem(storageKey, anonId);
  }

  return anonId;
}
