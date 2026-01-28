/**
 * StickerNest v2 - Commerce Widgets
 * Complete set of widgets for building white-label storefronts
 *
 * Pipeline Flow Example:
 *
 * [ProductGallery] --onBuyClick--> [CheckoutFlow] --onPurchaseComplete--> [CustomerDashboard]
 *       |                                                                        ^
 *       +--onProductSelect------------------------------------------------------+
 *
 * [CustomerLogin] --onLogin--> [CustomerDashboard]
 *        |
 *        +--onLogin--> [CustomerGate] (unlocks)
 */

import type { BuiltinWidget } from '../types';

// Re-export widget types
export type { BuiltinWidget };

// Import commerce widgets
export { ProductGalleryWidget, ProductGalleryWidgetManifest } from './ProductGalleryWidget';
export { CheckoutFlowWidget, CheckoutFlowWidgetManifest } from './CheckoutFlowWidget';
export { CustomerDashboardWidget, CustomerDashboardWidgetManifest } from './CustomerDashboardWidget';
export { StorefrontLayoutWidget, StorefrontLayoutWidgetManifest } from './StorefrontLayoutWidget';
export { CouponInputWidget, CouponInputWidgetManifest } from './CouponInputWidget';

// Import from parent directory (these were created earlier)
import { ProductCardWidget } from '../ProductCardWidget';
import { LeadCaptureWidget } from '../LeadCaptureWidget';
import { CustomerLoginWidget } from '../CustomerLoginWidget';
import { CustomerGateWidget } from '../CustomerGateWidget';

// Re-export for convenience
export { ProductCardWidget, LeadCaptureWidget, CustomerLoginWidget, CustomerGateWidget };

// Import new widgets
import { ProductGalleryWidget } from './ProductGalleryWidget';
import { CheckoutFlowWidget } from './CheckoutFlowWidget';
import { CustomerDashboardWidget } from './CustomerDashboardWidget';
import { StorefrontLayoutWidget } from './StorefrontLayoutWidget';
import { CouponInputWidget } from './CouponInputWidget';

/**
 * All commerce widgets for registration
 */
export const COMMERCE_WIDGETS: Record<string, BuiltinWidget> = {
  'stickernest.product-card': ProductCardWidget,
  'stickernest.lead-capture': LeadCaptureWidget,
  'stickernest.customer-login': CustomerLoginWidget,
  'stickernest.customer-gate': CustomerGateWidget,
  'stickernest.product-gallery': ProductGalleryWidget,
  'stickernest.checkout-flow': CheckoutFlowWidget,
  'stickernest.customer-dashboard': CustomerDashboardWidget,
  'stickernest.storefront-layout': StorefrontLayoutWidget,
  'stickernest.coupon-input': CouponInputWidget,
};

/**
 * Widget IDs for the commerce pipeline
 */
export const COMMERCE_WIDGET_IDS = [
  'stickernest.product-card',
  'stickernest.lead-capture',
  'stickernest.customer-login',
  'stickernest.customer-gate',
  'stickernest.product-gallery',
  'stickernest.checkout-flow',
  'stickernest.customer-dashboard',
  'stickernest.storefront-layout',
  'stickernest.coupon-input',
] as const;

/**
 * Commerce Pipeline Preset (Unified Format)
 *
 * Full storefront with product browsing, checkout, coupons, and member area.
 * Complete e-commerce flow from product discovery to post-purchase dashboard.
 */
export const COMMERCE_PIPELINE_PRESET = {
  id: 'commerce-storefront-pipeline',
  name: 'Full Storefront',
  description: 'Complete e-commerce flow with products, checkout, coupons, and member dashboard',
  version: '1.0.0',
  widgets: COMMERCE_WIDGET_IDS,
  connections: [
    // Product Gallery → Checkout (buy button triggers checkout)
    {
      from: { widgetId: 'stickernest.product-gallery', port: 'onBuyClick' },
      to: { widgetId: 'stickernest.checkout-flow', port: 'product' },
    },
    // Checkout → Dashboard (purchase complete updates dashboard)
    {
      from: { widgetId: 'stickernest.checkout-flow', port: 'onPurchaseComplete' },
      to: { widgetId: 'stickernest.customer-dashboard', port: 'onPurchase' },
    },
    // Coupon → Checkout (validated coupons apply discount)
    {
      from: { widgetId: 'stickernest.coupon-input', port: 'onValidated' },
      to: { widgetId: 'stickernest.checkout-flow', port: 'coupon' },
    },
    // Login → Dashboard (logged in users see their purchases)
    {
      from: { widgetId: 'stickernest.customer-login', port: 'onLogin' },
      to: { widgetId: 'stickernest.customer-dashboard', port: 'onLogin' },
    },
    // Login → Gate (authentication unlocks gated content)
    {
      from: { widgetId: 'stickernest.customer-login', port: 'onLogin' },
      to: { widgetId: 'stickernest.customer-gate', port: 'checkAccess' },
    },
    // Lead Capture → Gate (lead form submission unlocks content)
    {
      from: { widgetId: 'stickernest.lead-capture', port: 'onSubmit' },
      to: { widgetId: 'stickernest.customer-gate', port: 'checkAccess' },
    },
    // Product Card → Gallery (card interactions update gallery selection)
    {
      from: { widgetId: 'stickernest.product-card', port: 'onBuyClick' },
      to: { widgetId: 'stickernest.checkout-flow', port: 'product' },
    },
  ],
  layout: {
    positions: [
      // Top row: Storefront layout and gallery
      { widgetId: 'stickernest.storefront-layout', x: 50, y: 50 },
      { widgetId: 'stickernest.product-gallery', x: 400, y: 50 },
      { widgetId: 'stickernest.product-card', x: 800, y: 50 },
      // Middle row: Checkout flow
      { widgetId: 'stickernest.coupon-input', x: 50, y: 350 },
      { widgetId: 'stickernest.checkout-flow', x: 300, y: 350 },
      { widgetId: 'stickernest.lead-capture', x: 650, y: 350 },
      // Bottom row: Member area
      { widgetId: 'stickernest.customer-login', x: 50, y: 650 },
      { widgetId: 'stickernest.customer-gate', x: 350, y: 650 },
      { widgetId: 'stickernest.customer-dashboard', x: 650, y: 650 },
    ],
  },
};

/**
 * Recommended pipeline templates for common storefront patterns
 * @deprecated Use COMMERCE_PIPELINE_PRESET for standard pipeline format
 */
export const COMMERCE_PIPELINE_TEMPLATES = {
  /**
   * Simple Shop: Browse → Buy → Download
   */
  simpleShop: {
    name: 'Simple Shop',
    description: 'Product gallery with checkout flow',
    connections: [
      {
        source: 'stickernest.product-gallery',
        sourcePort: 'onBuyClick',
        target: 'stickernest.checkout-flow',
        targetPort: 'product',
      },
    ],
  },

  /**
   * Member Area: Login → Dashboard with downloads
   */
  memberArea: {
    name: 'Member Area',
    description: 'Customer login with dashboard access',
    connections: [
      {
        source: 'stickernest.customer-login',
        sourcePort: 'onLogin',
        target: 'stickernest.customer-dashboard',
        targetPort: 'onLogin',
      },
      {
        source: 'stickernest.customer-login',
        sourcePort: 'onLogin',
        target: 'stickernest.customer-gate',
        targetPort: 'checkAccess',
      },
    ],
  },

  /**
   * Full Storefront: Complete e-commerce flow
   */
  fullStorefront: {
    name: 'Full Storefront',
    description: 'Complete shop with login and member area',
    connections: [
      {
        source: 'stickernest.product-gallery',
        sourcePort: 'onBuyClick',
        target: 'stickernest.checkout-flow',
        targetPort: 'product',
      },
      {
        source: 'stickernest.checkout-flow',
        sourcePort: 'onPurchaseComplete',
        target: 'stickernest.customer-dashboard',
        targetPort: 'onPurchase',
      },
      {
        source: 'stickernest.customer-login',
        sourcePort: 'onLogin',
        target: 'stickernest.customer-dashboard',
        targetPort: 'onLogin',
      },
    ],
  },

  /**
   * Lead Generation: Capture leads with gated content
   */
  leadGeneration: {
    name: 'Lead Generation',
    description: 'Lead capture with content gating',
    connections: [
      {
        source: 'stickernest.lead-capture',
        sourcePort: 'onSubmit',
        target: 'stickernest.customer-gate',
        targetPort: 'checkAccess',
      },
    ],
  },

  /**
   * Shop with Coupons: Products → Coupon → Checkout
   */
  shopWithCoupons: {
    name: 'Shop with Coupons',
    description: 'Product gallery with discount codes',
    connections: [
      {
        source: 'stickernest.product-gallery',
        sourcePort: 'onBuyClick',
        target: 'stickernest.checkout-flow',
        targetPort: 'product',
      },
      {
        source: 'stickernest.coupon-input',
        sourcePort: 'onValidated',
        target: 'stickernest.checkout-flow',
        targetPort: 'coupon',
      },
    ],
  },
};
