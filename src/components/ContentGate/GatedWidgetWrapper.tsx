/**
 * StickerNest v2 - Gated Widget Wrapper
 *
 * HOC for wrapping widgets with content gating.
 * Integrates with useContentGate for automatic access checking.
 *
 * @version 1.0.0
 */

import React from 'react';
import { useContentGate } from './hooks/useContentGate';
import { ContentGateOverlay } from './ContentGateOverlay';
import type { ContentGate, GateProduct } from './hooks/useContentGate';

export interface GatedWidgetWrapperProps {
  /** Widget ID for gate checking */
  widgetId: string;
  /** Canvas ID the widget belongs to */
  canvasId: string;
  /** Widget content */
  children: React.ReactNode;
  /** Optional explicit gate config (overrides automatic lookup) */
  gate?: ContentGate;
  /** Blur intensity override */
  blurIntensity?: number;
  /** Whether to show preview */
  showPreview?: boolean;
  /** Preview duration override (seconds) */
  previewDuration?: number;
  /** Called when access is granted */
  onAccessGranted?: () => void;
  /** Called when purchase is clicked */
  onPurchaseClick?: (productId: string) => void;
  /** Custom login path */
  loginPath?: string;
  /** Optional className */
  className?: string;
  /** Loading component */
  loadingComponent?: React.ReactNode;
  /** Error component */
  errorComponent?: React.ReactNode;
}

export const GatedWidgetWrapper: React.FC<GatedWidgetWrapperProps> = ({
  widgetId,
  canvasId,
  children,
  gate: explicitGate,
  blurIntensity,
  showPreview,
  previewDuration,
  onAccessGranted,
  onPurchaseClick,
  loginPath,
  className = '',
  loadingComponent,
  errorComponent,
}) => {
  // Use content gate hook for automatic access checking
  const { isLoading, error, result } = useContentGate(
    canvasId,
    widgetId,
    'widget'
  );

  // Use explicit gate if provided, otherwise use from hook
  const gate = explicitGate || result.gate;
  const hasAccess = explicitGate ? false : result.hasAccess;
  const reason = explicitGate ? 'requires_purchase' : result.reason;
  const product = result.product;

  // Apply overrides to gate
  const effectiveGate = gate
    ? {
        ...gate,
        blurIntensity: blurIntensity ?? gate.blurIntensity,
        previewDuration:
          showPreview === false
            ? 0
            : (previewDuration ?? gate.previewDuration),
      }
    : null;

  // Handle loading state
  if (isLoading) {
    if (loadingComponent) {
      return <>{loadingComponent}</>;
    }
    return (
      <div className={`animate-pulse bg-muted rounded-lg ${className}`}>
        {children}
      </div>
    );
  }

  // Handle error state
  if (error) {
    if (errorComponent) {
      return <>{errorComponent}</>;
    }
    // Default: show content on error (fail open for better UX)
    console.warn('GatedWidgetWrapper: Error checking gate, showing content', error);
    return <>{children}</>;
  }

  // Not gated - render children directly
  if (!effectiveGate || result.hasAccess) {
    return <>{children}</>;
  }

  // Handle purchase click
  const handlePurchaseClick = (purchaseProduct: GateProduct) => {
    if (onPurchaseClick) {
      onPurchaseClick(purchaseProduct.id);
    }
  };

  return (
    <ContentGateOverlay
      gate={effectiveGate}
      hasAccess={hasAccess}
      reason={reason}
      product={product}
      onPurchaseClick={handlePurchaseClick}
      onAccessGranted={onAccessGranted}
      loginPath={loginPath}
      className={className}
    >
      {children}
    </ContentGateOverlay>
  );
};

export default GatedWidgetWrapper;
