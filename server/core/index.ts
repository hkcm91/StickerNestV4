/**
 * StickerNest Core
 *
 * This is the stable, boring center of the application.
 *
 * RULES:
 * 1. Core can NOT import from server/services, server/routes, or server/controllers
 * 2. Core can ONLY import from: prisma client, external libs (zod, stripe), and other core modules
 * 3. App code (services, routes, controllers) MUST import from core for these concerns
 * 4. Core changes slowly. App changes fast.
 *
 * WHAT LIVES HERE:
 * - entitlements: "Can this user access this item?" (THE source of truth)
 * - identity: Auth context types, role resolution
 * - embeds: Embed token types and validation contracts
 *
 * WHAT DOES NOT LIVE HERE:
 * - UI components
 * - Express middleware (those live in server/middleware and CALL core)
 * - Business logic that changes frequently
 * - Experimental features
 */

// Entitlements - the single source of truth for "can user access item"
export * from './entitlements/index.js';

// Identity - auth context and types
export * from './identity/index.js';

// Embeds - token types and validation
export * from './embeds/index.js';
