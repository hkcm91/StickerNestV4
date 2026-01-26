/**
 * StickerNest v2 - Content Gate Hook
 *
 * Hook for checking if content is gated and whether the user has access.
 *
 * @version 1.0.0
 */

import { useState, useEffect, useCallback } from 'react';
import { supabaseClient } from '../../../services/supabaseClient';
import { useAuth } from '../../../contexts/AuthContext';

// =============================================================================
// Types
// =============================================================================

export interface ContentGate {
  id: string;
  canvasId: string;
  gateType: 'canvas' | 'widget' | 'section';
  targetId: string | null;
  requiresAuth: boolean;
  requiresSubscription: boolean;
  subscriptionProductId: string | null;
  requiresPurchase: boolean;
  purchaseProductId: string | null;
  paywallConfig: PaywallConfig | null;
  blurIntensity: number;
  previewDuration: number;
  ctaText: string;
  ctaDescription: string | null;
}

export interface PaywallConfig {
  title?: string;
  description?: string;
  buttonText?: string;
  showPrice?: boolean;
  showFeatures?: boolean;
  features?: string[];
  theme?: 'light' | 'dark' | 'auto';
}

export interface GateCheckResult {
  isGated: boolean;
  hasAccess: boolean;
  gate: ContentGate | null;
  reason: AccessDenialReason | null;
  product: GateProduct | null;
}

export interface GateProduct {
  id: string;
  name: string;
  slug: string;
  priceAmount: number | null;
  priceType: 'free' | 'one_time' | 'subscription';
  thumbnailUrl: string | null;
}

export type AccessDenialReason =
  | 'requires_auth'
  | 'requires_subscription'
  | 'requires_purchase'
  | 'expired'
  | 'no_token';

// =============================================================================
// Hook
// =============================================================================

export function useContentGate(
  canvasId: string | null,
  targetId?: string,
  gateType: 'canvas' | 'widget' | 'section' = 'canvas'
): {
  isLoading: boolean;
  error: Error | null;
  result: GateCheckResult;
  refresh: () => void;
} {
  const { user, isAuthenticated } = useAuth();
  // Extract userId to avoid infinite loops from user object reference changes
  const userId = user?.id;
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [result, setResult] = useState<GateCheckResult>({
    isGated: false,
    hasAccess: true,
    gate: null,
    reason: null,
    product: null,
  });

  const checkAccess = useCallback(async () => {
    if (!canvasId) {
      setIsLoading(false);
      setResult({
        isGated: false,
        hasAccess: true,
        gate: null,
        reason: null,
        product: null,
      });
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      // Fetch content gate from database
      const { data: gateData, error: gateError } = await supabaseClient!
        .from('content_gates')
        .select('*')
        .eq('canvas_id', canvasId)
        .eq('gate_type', gateType)
        .eq('target_id', targetId || null)
        .maybeSingle();

      if (gateError) throw gateError;

      // No gate found - content is not gated
      if (!gateData) {
        setResult({
          isGated: false,
          hasAccess: true,
          gate: null,
          reason: null,
          product: null,
        });
        setIsLoading(false);
        return;
      }

      const gate: ContentGate = {
        id: gateData.id,
        canvasId: gateData.canvas_id,
        gateType: gateData.gate_type,
        targetId: gateData.target_id,
        requiresAuth: gateData.requires_auth,
        requiresSubscription: gateData.requires_subscription,
        subscriptionProductId: gateData.subscription_product_id,
        requiresPurchase: gateData.requires_purchase,
        purchaseProductId: gateData.purchase_product_id,
        paywallConfig: gateData.paywall_config as PaywallConfig | null,
        blurIntensity: gateData.blur_intensity || 10,
        previewDuration: gateData.preview_duration || 0,
        ctaText: gateData.cta_text || 'Unlock Full Access',
        ctaDescription: gateData.cta_description,
      };

      // Check if gate requires auth and user is not authenticated
      if (gate.requiresAuth && !isAuthenticated) {
        const product = await getProduct(gate.purchaseProductId || gate.subscriptionProductId);
        setResult({
          isGated: true,
          hasAccess: false,
          gate,
          reason: 'requires_auth',
          product,
        });
        setIsLoading(false);
        return;
      }

      // Check if gate requires purchase
      if (gate.requiresPurchase && gate.purchaseProductId && user) {
        const hasPurchase = await checkPurchase(user.id, gate.purchaseProductId);
        if (!hasPurchase) {
          const product = await getProduct(gate.purchaseProductId);
          setResult({
            isGated: true,
            hasAccess: false,
            gate,
            reason: 'requires_purchase',
            product,
          });
          setIsLoading(false);
          return;
        }
      }

      // Check if gate requires subscription
      if (gate.requiresSubscription && gate.subscriptionProductId && user) {
        const hasSubscription = await checkSubscription(user.id, gate.subscriptionProductId);
        if (!hasSubscription) {
          const product = await getProduct(gate.subscriptionProductId);
          setResult({
            isGated: true,
            hasAccess: false,
            gate,
            reason: 'requires_subscription',
            product,
          });
          setIsLoading(false);
          return;
        }
      }

      // User has access
      setResult({
        isGated: true,
        hasAccess: true,
        gate,
        reason: null,
        product: null,
      });
    } catch (err) {
      console.error('Content gate check failed:', err);
      setError(err instanceof Error ? err : new Error('Failed to check content gate'));
      // Default to no access on error
      setResult({
        isGated: false,
        hasAccess: true,
        gate: null,
        reason: null,
        product: null,
      });
    } finally {
      setIsLoading(false);
    }
  }, [canvasId, targetId, gateType, userId, isAuthenticated]);

  useEffect(() => {
    checkAccess();
  }, [checkAccess]);

  return {
    isLoading,
    error,
    result,
    refresh: checkAccess,
  };
}

// =============================================================================
// Helper Functions
// =============================================================================

async function checkPurchase(userId: string, productId: string): Promise<boolean> {
  const { data } = await supabaseClient!
    .from('marketplace_purchases')
    .select('id, status, expires_at')
    .eq('user_id', userId)
    .eq('item_id', productId)
    .eq('status', 'active')
    .maybeSingle();

  if (!data) return false;

  // Check if expired
  if (data.expires_at && new Date(data.expires_at) < new Date()) {
    return false;
  }

  return true;
}

async function checkSubscription(userId: string, productId: string): Promise<boolean> {
  const { data } = await supabaseClient!
    .from('marketplace_purchases')
    .select('id, status, purchase_type, current_period_end')
    .eq('user_id', userId)
    .eq('item_id', productId)
    .eq('status', 'active')
    .eq('purchase_type', 'subscription')
    .maybeSingle();

  if (!data) return false;

  // Check if subscription period has ended
  if (data.current_period_end && new Date(data.current_period_end) < new Date()) {
    return false;
  }

  return true;
}

async function getProduct(productId: string | null): Promise<GateProduct | null> {
  if (!productId) return null;

  const { data } = await supabaseClient!
    .from('marketplace_items')
    .select('id, name, slug, is_free, one_time_price, monthly_price, thumbnail_url')
    .eq('id', productId)
    .maybeSingle();

  if (!data) return null;

  return {
    id: data.id,
    name: data.name,
    slug: data.slug,
    priceAmount: data.is_free ? null : (data.one_time_price || data.monthly_price),
    priceType: data.is_free ? 'free' : (data.monthly_price ? 'subscription' : 'one_time'),
    thumbnailUrl: data.thumbnail_url,
  };
}

export default useContentGate;
