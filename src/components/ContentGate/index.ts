/**
 * StickerNest v2 - Content Gate Components
 *
 * Components for gating content behind authentication, purchases, or subscriptions.
 *
 * @version 1.0.0
 */

// Main Components
export { ContentGateOverlay } from './ContentGateOverlay';
export type { ContentGateOverlayProps } from './ContentGateOverlay';

export { GatedWidgetWrapper } from './GatedWidgetWrapper';
export type { GatedWidgetWrapperProps } from './GatedWidgetWrapper';

export { PaywallCard } from './PaywallCard';
export type { PaywallCardProps } from './PaywallCard';

export { BlurredContent } from './BlurredContent';
export type { BlurredContentProps } from './BlurredContent';

export { PreviewTimer } from './PreviewTimer';
export type { PreviewTimerProps } from './PreviewTimer';

// Hooks
export { useContentGate } from './hooks/useContentGate';
export type {
  ContentGate,
  PaywallConfig,
  GateCheckResult,
  GateProduct,
  AccessDenialReason,
} from './hooks/useContentGate';

export { useGatedAccess, formatPreviewTime } from './hooks/useGatedAccess';
export type {
  GatedAccessState,
  GatedAccessActions,
} from './hooks/useGatedAccess';
