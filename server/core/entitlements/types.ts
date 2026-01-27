/**
 * Entitlement Types
 *
 * These types define WHAT a user can access and WHY.
 */

/**
 * The types of items that can be entitled
 */
export type EntitlementItemType =
  | 'marketplace_item'   // MarketplaceItem (widgets, sticker packs, themes, templates)
  | 'widget_package'     // Legacy WidgetPackage
  | 'pipeline_product'   // PipelineProduct
  | 'canvas'             // Canvas (for collaboration/viewing)

/**
 * How the user got the entitlement
 */
export type EntitlementSource =
  | 'purchase'           // Bought it (one-time)
  | 'subscription'       // Subscribed to it
  | 'free_claim'         // Claimed a free item
  | 'creator'            // User created/owns it
  | 'subscription_tier'  // Included in their platform subscription (pro, enterprise)
  | 'grant'              // Admin or system granted access

/**
 * Result of checking an entitlement
 */
export interface EntitlementCheckResult {
  /** Does the user have access? */
  hasAccess: boolean;

  /** Why do they have access (or why not)? */
  source: EntitlementSource | null;

  /** Details about the entitlement */
  details: {
    /** For subscriptions: when does it expire? */
    expiresAt?: Date | null;
    /** For subscriptions: is it in a grace period? */
    inGracePeriod?: boolean;
    /** The purchase ID if applicable */
    purchaseId?: string;
    /** Status of the purchase/subscription */
    status?: string;
  } | null;

  /** If no access, why? */
  reason?: 'not_purchased' | 'expired' | 'canceled' | 'refunded' | 'not_found';
}

/**
 * An entitlement record (what the user has access to)
 */
export interface Entitlement {
  id: string;
  userId: string;
  itemId: string;
  itemType: EntitlementItemType;
  source: EntitlementSource;
  status: 'active' | 'expired' | 'canceled' | 'refunded';
  expiresAt: Date | null;
  createdAt: Date;

  /** Item details for display */
  item?: {
    name: string;
    slug?: string;
    thumbnailUrl?: string | null;
  };
}

/**
 * Options for checking entitlements
 */
export interface EntitlementCheckOptions {
  /** Include expired subscriptions in grace period? Default: true */
  includeGracePeriod?: boolean;

  /** Grace period duration in days. Default: 3 */
  gracePeriodDays?: number;
}
