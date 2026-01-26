/**
 * StickerNest v2 - Embed CORS Middleware
 *
 * Dynamic CORS handling for embedded widgets based on token's allowed origins.
 * Supports wildcard subdomains and origin validation.
 *
 * @version 1.0.0
 */

import { Request, Response, NextFunction, RequestHandler } from 'express';
import { db } from '../db/client.js';
import { log } from '../utils/logger.js';

// =============================================================================
// Types
// =============================================================================

export interface EmbedCorsOptions {
  /** Allow all origins if no token or no restrictions */
  allowAllByDefault?: boolean;
  /** Additional headers to expose */
  exposeHeaders?: string[];
  /** Allow credentials */
  allowCredentials?: boolean;
  /** Max age for preflight cache (seconds) */
  maxAge?: number;
}

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * Check if an origin matches an allowed pattern
 */
function isOriginAllowed(origin: string, allowedOrigins: string[]): boolean {
  if (allowedOrigins.length === 0) return true;

  try {
    const originUrl = new URL(origin);
    const originHost = originUrl.hostname;

    return allowedOrigins.some((allowed) => {
      // Wildcard subdomain: *.example.com
      if (allowed.startsWith('*.')) {
        const domain = allowed.slice(2);
        return originHost === domain || originHost.endsWith(`.${domain}`);
      }

      // Exact host match
      if (!allowed.includes('://')) {
        return originHost === allowed;
      }

      // Full URL match
      try {
        const allowedUrl = new URL(allowed.startsWith('http') ? allowed : `https://${allowed}`);
        return originHost === allowedUrl.hostname;
      } catch {
        return originHost === allowed;
      }
    });
  } catch {
    return false;
  }
}

/**
 * Get allowed origins for a token
 */
async function getAllowedOriginsForToken(token: string): Promise<string[] | null> {
  try {
    const embedToken = await db.widgetEmbedToken.findUnique({
      where: { token },
      select: { allowedOrigins: true, isActive: true },
    });

    if (!embedToken || !embedToken.isActive) {
      return null;
    }

    return embedToken.allowedOrigins;
  } catch (error) {
    log.error('[EmbedCors] Failed to get token origins:', error as Error);
    return null;
  }
}

// =============================================================================
// Middleware Functions
// =============================================================================

/**
 * Dynamic CORS middleware for embed endpoints.
 * Validates origin against token's allowed origins.
 */
export function embedCors(options: EmbedCorsOptions = {}): RequestHandler {
  const {
    allowAllByDefault = false,
    exposeHeaders = ['X-RateLimit-Remaining', 'X-RateLimit-Reset'],
    allowCredentials = false,
    maxAge = 86400, // 24 hours
  } = options;

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const origin = req.get('origin');

    // No origin = same-origin request, allow
    if (!origin) {
      next();
      return;
    }

    try {
      // Get token from query param or header
      const token = (req.query.token as string) ||
                    req.headers['x-embed-token'] as string;

      let allowedOrigins: string[] | null = null;

      if (token) {
        allowedOrigins = await getAllowedOriginsForToken(token);
      }

      // Determine if origin is allowed
      let isAllowed = false;

      if (allowedOrigins === null) {
        // Token not found or invalid
        isAllowed = allowAllByDefault;
      } else if (allowedOrigins.length === 0) {
        // Empty array means all origins allowed
        isAllowed = true;
      } else {
        isAllowed = isOriginAllowed(origin, allowedOrigins);
      }

      if (isAllowed) {
        // Set CORS headers
        res.set('Access-Control-Allow-Origin', origin);
        res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
        res.set('Access-Control-Allow-Headers', 'Content-Type, X-Embed-Token, Authorization');

        if (exposeHeaders.length > 0) {
          res.set('Access-Control-Expose-Headers', exposeHeaders.join(', '));
        }

        if (allowCredentials) {
          res.set('Access-Control-Allow-Credentials', 'true');
        }

        res.set('Access-Control-Max-Age', String(maxAge));

        // Handle preflight
        if (req.method === 'OPTIONS') {
          res.status(204).end();
          return;
        }
      } else {
        // Origin not allowed
        log.warn(`[EmbedCors] Origin rejected: ${origin}`, {
          token: token ? token.substring(0, 10) + '...' : 'none',
          allowedOrigins: allowedOrigins?.length || 0,
        });

        // For preflight, return 403
        if (req.method === 'OPTIONS') {
          res.status(403).json({
            success: false,
            error: 'Origin not allowed',
            code: 'CORS_ORIGIN_NOT_ALLOWED',
          });
          return;
        }

        // For actual requests, continue but don't set CORS headers
        // The browser will block the response
      }

      next();
    } catch (error) {
      log.error('[EmbedCors] Error processing CORS:', error as Error);
      // On error, fall through without CORS headers
      next();
    }
  };
}

/**
 * Simple CORS middleware for public embed endpoints.
 * Allows all origins.
 */
export function publicEmbedCors(options: EmbedCorsOptions = {}): RequestHandler {
  const {
    exposeHeaders = ['X-RateLimit-Remaining', 'X-RateLimit-Reset'],
    allowCredentials = false,
    maxAge = 86400,
  } = options;

  return (req: Request, res: Response, next: NextFunction): void => {
    const origin = req.get('origin');

    if (origin) {
      res.set('Access-Control-Allow-Origin', origin);
      res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.set('Access-Control-Allow-Headers', 'Content-Type, X-Embed-Token, Authorization');

      if (exposeHeaders.length > 0) {
        res.set('Access-Control-Expose-Headers', exposeHeaders.join(', '));
      }

      if (allowCredentials) {
        res.set('Access-Control-Allow-Credentials', 'true');
      }

      res.set('Access-Control-Max-Age', String(maxAge));
    }

    // Handle preflight
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }

    next();
  };
}

/**
 * CORS middleware for iframe embedding.
 * Sets appropriate frame-ancestors and CORS headers.
 */
export function iframeCors(options: EmbedCorsOptions = {}): RequestHandler {
  const corsHandler = embedCors(options);

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    // Allow embedding in iframes
    res.removeHeader('X-Frame-Options');

    // Get token to determine allowed ancestors
    const token = (req.query.token as string) ||
                  req.headers['x-embed-token'] as string;

    try {
      let frameAncestors = "'self'";

      if (token) {
        const allowedOrigins = await getAllowedOriginsForToken(token);

        if (allowedOrigins && allowedOrigins.length > 0) {
          // Build frame-ancestors from allowed origins
          const ancestors = allowedOrigins.map((origin) => {
            if (origin.startsWith('*.')) {
              return origin;
            }
            if (origin.includes('://')) {
              try {
                return new URL(origin).hostname;
              } catch {
                return origin;
              }
            }
            return origin;
          });

          frameAncestors = `'self' ${ancestors.join(' ')}`;
        } else if (allowedOrigins && allowedOrigins.length === 0) {
          // Empty array = allow all
          frameAncestors = '*';
        }
      } else {
        // No token = allow all by default for public embeds
        frameAncestors = '*';
      }

      res.set('Content-Security-Policy', `frame-ancestors ${frameAncestors}`);
    } catch (error) {
      log.error('[EmbedCors] Error setting frame-ancestors:', error as Error);
      // Default to self only on error
      res.set('Content-Security-Policy', "frame-ancestors 'self'");
    }

    // Process CORS
    await corsHandler(req, res, next);
  };
}

// =============================================================================
// Exports
// =============================================================================

export default {
  embedCors,
  publicEmbedCors,
  iframeCors,
};
