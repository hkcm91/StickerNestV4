/**
 * StickerNest v2 - Payment Types (Server-side copy)
 *
 * Local copy of payment types for server use to avoid cross-boundary imports.
 */

// Subscription tiers
export type SubscriptionTier = 'free' | 'starter' | 'pro' | 'enterprise';
export type BillingInterval = 'monthly' | 'yearly';

export interface TierConfig {
  name: SubscriptionTier;
  displayName: string;
  description: string;
  monthlyPrice: number;
  yearlyPrice: number;
  stripePriceIdMonthly: string;
  stripePriceIdYearly: string;
  limits: TierLimits;
  features: string[];
  recommended?: boolean;
}

export interface TierLimits {
  maxCanvases: number;
  maxWidgetsPerCanvas: number;
  maxTotalWidgets: number;
  aiCreditsPerMonth: number;
  maxStorageBytes: number;
  maxCollaborators: number;
  canPublishWidgets: boolean;
  canUsePremiumWidgets: boolean;
  hasAPIAccess: boolean;
  hasPrioritySupport: boolean;
  hasCustomBranding: boolean;
}

// API response types
export interface CheckoutSessionResponse {
  sessionId: string;
  url: string;
}

export interface PortalSessionResponse {
  url: string;
}

export interface ConnectOnboardingResponse {
  url: string;
}
