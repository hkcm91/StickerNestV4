/**
 * StickerNest v2 - Content Gate Overlay Component
 *
 * Main overlay component that displays over gated content.
 * Shows blurred content with a paywall card.
 *
 * @version 1.0.0
 */

import React from 'react';
import { useNavigate } from 'react-router-dom';
import { BlurredContent } from './BlurredContent';
import { PaywallCard } from './PaywallCard';
import { PreviewTimer } from './PreviewTimer';
import { useGatedAccess } from './hooks/useGatedAccess';
import type { ContentGate, GateProduct, AccessDenialReason } from './hooks/useContentGate';

export interface ContentGateOverlayProps {
  /** Content to gate */
  children: React.ReactNode;
  /** The content gate configuration */
  gate: ContentGate | null;
  /** Whether the user has access (from useContentGate) */
  hasAccess: boolean;
  /** The reason access was denied */
  reason: AccessDenialReason | null;
  /** Product info for purchase */
  product: GateProduct | null;
  /** Called when purchase is initiated */
  onPurchaseClick?: (product: GateProduct) => void;
  /** Called when access is granted */
  onAccessGranted?: () => void;
  /** Custom login redirect path */
  loginPath?: string;
  /** Optional className for overlay */
  className?: string;
}

export const ContentGateOverlay: React.FC<ContentGateOverlayProps> = ({
  children,
  gate,
  hasAccess,
  reason,
  product,
  onPurchaseClick,
  onAccessGranted,
  loginPath = '/login',
  className = '',
}) => {
  const navigate = useNavigate();

  // Use gated access state management
  const [state, actions] = useGatedAccess(gate, hasAccess, undefined, product);

  // Handle unlock (e.g., after purchase completes)
  React.useEffect(() => {
    if (state.isUnlocked && onAccessGranted) {
      onAccessGranted();
    }
  }, [state.isUnlocked, onAccessGranted]);

  // If no gate or user has access, just render children
  if (!gate || state.isUnlocked) {
    return <>{children}</>;
  }

  const handlePurchaseClick = () => {
    if (product && onPurchaseClick) {
      onPurchaseClick(product);
    } else if (product) {
      // Default: navigate to marketplace item page
      navigate(`/marketplace/${product.slug}`);
    }
  };

  const handleLoginClick = () => {
    // Save current URL for redirect after login
    const returnUrl = window.location.pathname + window.location.search;
    navigate(`${loginPath}?returnUrl=${encodeURIComponent(returnUrl)}`);
  };

  // Check if preview is available
  const hasPreview =
    gate.previewDuration > 0 &&
    !state.previewExpired &&
    !state.isPreviewActive;

  // Show content during active preview
  const showContent = state.isPreviewActive;

  return (
    <div className={`relative w-full h-full ${className}`}>
      {/* Blurred content layer */}
      <BlurredContent
        isBlurred={!showContent}
        intensity={gate.blurIntensity}
        className="w-full h-full"
      >
        {children}
      </BlurredContent>

      {/* Preview timer banner */}
      {state.isPreviewActive && (
        <div className="absolute top-0 left-0 right-0 z-10">
          <PreviewTimer
            timeRemaining={state.previewTimeRemaining}
            isActive={state.isPreviewActive}
            onExpire={() => actions.stopPreview()}
            variant="banner"
          />
        </div>
      )}

      {/* Overlay with paywall */}
      {!showContent && (
        <div className="absolute inset-0 flex items-center justify-center bg-background/30 backdrop-blur-sm z-20">
          <PaywallCard
            gate={gate}
            product={product}
            reason={reason}
            onPurchaseClick={handlePurchaseClick}
            onLoginClick={handleLoginClick}
            onStartPreview={actions.startPreview}
            hasPreview={hasPreview}
            previewExpired={state.previewExpired}
          />
        </div>
      )}

      {/* Floating unlock button during preview */}
      {state.isPreviewActive && (
        <div className="absolute bottom-4 right-4 z-10">
          <button
            onClick={handlePurchaseClick}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-full shadow-lg hover:bg-primary/90 transition-colors flex items-center gap-2"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 11V7a4 4 0 118 0m-4 8v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2z"
              />
            </svg>
            Unlock Full Access
          </button>
        </div>
      )}
    </div>
  );
};

export default ContentGateOverlay;
