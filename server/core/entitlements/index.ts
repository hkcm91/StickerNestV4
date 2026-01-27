/**
 * StickerNest Core - Entitlements
 *
 * THE source of truth for "Can this user access this item?"
 *
 * This module answers ONE question: does the user have the right to use something?
 *
 * Entitlements come from:
 * - Purchases (one-time or subscription)
 * - Free items (user "purchased" at $0)
 * - Being the creator/owner
 * - Platform subscription tier (pro users get certain items)
 * - Explicit grants (admin gave access)
 *
 * EVERY access check in the app should go through hasEntitlement().
 * Do NOT check purchases directly in route handlers.
 */

export * from './types.js';
export * from './hasEntitlement.js';
export * from './getEntitlements.js';
