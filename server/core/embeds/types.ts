/**
 * Embed Types
 *
 * These define the contracts for embedded widget access.
 * Embeds allow widgets to be displayed on external sites.
 */

/**
 * Embed access modes - what can the embedded widget do?
 */
export type EmbedMode = 'view' | 'interact' | 'full';

/**
 * Embed token data attached to requests by middleware
 */
export interface EmbedTokenContext {
  /** Token ID */
  id: string;

  /** Widget this token grants access to */
  widgetId: string;

  /** Access mode */
  mode: EmbedMode;

  /** User who purchased the widget (if applicable) */
  purchaserId: string | null;

  /** Creator who made the widget */
  creatorId: string | null;

  /** Remaining requests in rate limit window */
  remainingRequests: number | null;
}

/**
 * Embed token validation result
 */
export interface EmbedTokenValidation {
  /** Is the token valid? */
  isValid: boolean;

  /** Token ID if valid */
  tokenId?: string;

  /** Widget ID if valid */
  widgetId?: string;

  /** Access mode if valid */
  mode?: EmbedMode;

  /** Purchaser ID if applicable */
  purchaserId?: string | null;

  /** Creator ID if applicable */
  creatorId?: string | null;

  /** Remaining rate limit */
  remainingRequests?: number | null;

  /** Error message if invalid */
  error?: string;

  /** Was it rate limited? */
  rateLimited?: boolean;
}

/**
 * Embed token configuration for creation
 */
export interface EmbedTokenConfig {
  /** Origins allowed to use this token */
  allowedOrigins: string[];

  /** Access mode */
  mode: EmbedMode;

  /** Expiration time in seconds (null = never) */
  expiresInSeconds?: number | null;

  /** Show StickerNest branding? */
  showBranding?: boolean;

  /** Theme override */
  theme?: 'light' | 'dark' | 'system';

  /** Rate limit: requests per window */
  rateLimit?: number;

  /** Rate limit window in seconds */
  rateLimitWindow?: number;
}

/**
 * Embed token record (from database)
 */
export interface EmbedToken {
  id: string;
  token: string;
  canvasId: string;
  allowedOrigins: string[];
  mode: string;
  showBranding: boolean;
  theme: string;
  viewCount: number;
  isActive: boolean;
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Pipeline embed token (different table, similar concept)
 */
export interface PipelineEmbedToken {
  id: string;
  productId: string;
  token: string;
  allowedOrigins: string[];
  theme: string | null;
  showBranding: boolean | null;
  allowStateSync: boolean;
  allowAnonymous: boolean;
  forceAuth: boolean;
  customBranding: Record<string, unknown> | null;
  viewCount: number;
  uniqueUsers: number;
  totalInteractions: number;
  isActive: boolean;
  expiresAt: Date | null;
  label: string | null;
  createdAt: Date;
}

/**
 * Rate limit status
 */
export interface RateLimitStatus {
  /** Is the request allowed? */
  allowed: boolean;

  /** Remaining requests in window */
  remaining: number;

  /** When the limit resets */
  resetAt: Date;

  /** Is currently rate limited? */
  limited: boolean;
}
