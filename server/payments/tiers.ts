/**
 * StickerNest v2 - Subscription Tiers (Server-side copy)
 *
 * Local copy for server use to avoid cross-boundary imports.
 */

import type { TierConfig, SubscriptionTier, TierLimits } from './types.js';

export const SUBSCRIPTION_TIERS: Record<SubscriptionTier, TierConfig> = {
  free: {
    name: 'free',
    displayName: 'Free',
    description: 'Get started with basic features',
    monthlyPrice: 0,
    yearlyPrice: 0,
    stripePriceIdMonthly: '',
    stripePriceIdYearly: '',
    limits: {
      maxCanvases: 3,
      maxWidgetsPerCanvas: 10,
      maxTotalWidgets: 25,
      aiCreditsPerMonth: 50,
      maxStorageBytes: 50 * 1024 * 1024,
      maxCollaborators: 0,
      canPublishWidgets: false,
      canUsePremiumWidgets: false,
      hasAPIAccess: false,
      hasPrioritySupport: false,
      hasCustomBranding: false,
    },
    features: ['3 canvases', '25 widgets total', '50 AI credits/month', '50MB storage', 'Basic widgets', 'Community support'],
  },
  starter: {
    name: 'starter',
    displayName: 'Starter',
    description: 'Perfect for personal projects',
    monthlyPrice: 999,
    yearlyPrice: 9990,
    stripePriceIdMonthly: 'price_starter_monthly',
    stripePriceIdYearly: 'price_starter_yearly',
    limits: {
      maxCanvases: 10,
      maxWidgetsPerCanvas: 30,
      maxTotalWidgets: 100,
      aiCreditsPerMonth: 300,
      maxStorageBytes: 500 * 1024 * 1024,
      maxCollaborators: 2,
      canPublishWidgets: true,
      canUsePremiumWidgets: true,
      hasAPIAccess: false,
      hasPrioritySupport: false,
      hasCustomBranding: false,
    },
    features: ['10 canvases', '100 widgets total', '300 AI credits/month', '500MB storage', 'All widgets', 'Publish to marketplace', '2 collaborators', 'Email support'],
    recommended: true,
  },
  pro: {
    name: 'pro',
    displayName: 'Pro',
    description: 'For power users and small teams',
    monthlyPrice: 2999,
    yearlyPrice: 29990,
    stripePriceIdMonthly: 'price_pro_monthly',
    stripePriceIdYearly: 'price_pro_yearly',
    limits: {
      maxCanvases: 50,
      maxWidgetsPerCanvas: 100,
      maxTotalWidgets: 500,
      aiCreditsPerMonth: 1000,
      maxStorageBytes: 5 * 1024 * 1024 * 1024,
      maxCollaborators: 10,
      canPublishWidgets: true,
      canUsePremiumWidgets: true,
      hasAPIAccess: true,
      hasPrioritySupport: true,
      hasCustomBranding: false,
    },
    features: ['50 canvases', '500 widgets total', '1,000 AI credits/month', '5GB storage', 'All widgets', 'Publish to marketplace', '10 collaborators', 'API access', 'Priority support'],
  },
  enterprise: {
    name: 'enterprise',
    displayName: 'Enterprise',
    description: 'For large teams with advanced needs',
    monthlyPrice: 9999,
    yearlyPrice: 99990,
    stripePriceIdMonthly: 'price_enterprise_monthly',
    stripePriceIdYearly: 'price_enterprise_yearly',
    limits: {
      maxCanvases: -1,
      maxWidgetsPerCanvas: -1,
      maxTotalWidgets: -1,
      aiCreditsPerMonth: 10000,
      maxStorageBytes: 100 * 1024 * 1024 * 1024,
      maxCollaborators: -1,
      canPublishWidgets: true,
      canUsePremiumWidgets: true,
      hasAPIAccess: true,
      hasPrioritySupport: true,
      hasCustomBranding: true,
    },
    features: ['Unlimited canvases', 'Unlimited widgets', '10,000 AI credits/month', '100GB storage', 'All widgets', 'Publish to marketplace', 'Unlimited collaborators', 'API access', 'Priority support', 'Custom branding', 'SSO/SAML', 'Dedicated success manager'],
  },
};

export function getTierConfig(tier: SubscriptionTier): TierConfig {
  return SUBSCRIPTION_TIERS[tier];
}

export function getTierLimits(tier: SubscriptionTier): TierLimits {
  return SUBSCRIPTION_TIERS[tier].limits;
}

export function getAllTiers(): SubscriptionTier[] {
  return Object.keys(SUBSCRIPTION_TIERS) as SubscriptionTier[];
}

export const DEFAULT_PLATFORM_FEE_PERCENT = 15;
