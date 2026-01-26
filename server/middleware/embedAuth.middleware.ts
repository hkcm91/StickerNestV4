/**
 * StickerNest v2 - Embed Authentication Middleware
 *
 * Validates widget embed tokens for embedded widget access.
 * Handles token validation, mode verification, and rate limiting.
 *
 * @version 1.0.0
 */

import { Request, Response, NextFunction, RequestHandler } from 'express';
import { getEmbedTokenService, TokenValidation } from '../services/embed-token.service.js';
import { log } from '../utils/logger.js';

// =============================================================================
// Types
// =============================================================================

declare global {
  namespace Express {
    interface Request {
      embedToken?: {
        id: string;
        widgetId: string;
        mode: string;
        purchaserId: string | null;
        creatorId: string | null;
        remainingRequests: number | null;
      };
    }
  }
}

// =============================================================================
// Middleware Functions
// =============================================================================

/**
 * Validate embed token from query parameter or header.
 * Rejects request if token is invalid.
 */
export async function validateEmbedToken(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Get token from query param or header
    const token = (req.query.token as string) ||
                  req.headers['x-embed-token'] as string;

    if (!token) {
      res.status(401).json({
        success: false,
        error: 'Embed token is required',
        code: 'TOKEN_REQUIRED',
      });
      return;
    }

    const origin = req.get('origin') || req.get('referer');
    const embedTokenService = getEmbedTokenService();
    const validation = await embedTokenService.validateToken(token, origin || undefined);

    if (!validation.isValid) {
      const statusCode = validation.rateLimited ? 429 : 401;
      res.status(statusCode).json({
        success: false,
        error: validation.error,
        code: validation.rateLimited ? 'RATE_LIMITED' : 'TOKEN_INVALID',
        remainingRequests: validation.remainingRequests,
      });
      return;
    }

    // Attach token info to request
    req.embedToken = {
      id: validation.tokenId!,
      widgetId: validation.widgetId!,
      mode: validation.mode!,
      purchaserId: validation.purchaserId,
      creatorId: validation.creatorId,
      remainingRequests: validation.remainingRequests,
    };

    // Track usage
    await embedTokenService.trackUsage(validation.tokenId!, 'view', origin || undefined);

    next();
  } catch (error) {
    log.error('[EmbedAuth] Token validation error:', error as Error);
    res.status(500).json({
      success: false,
      error: 'Failed to validate token',
      code: 'VALIDATION_ERROR',
    });
  }
}

/**
 * Optional embed token validation.
 * Continues even if token is not provided, but attaches token info if valid.
 */
export async function optionalEmbedToken(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = (req.query.token as string) ||
                  req.headers['x-embed-token'] as string;

    if (!token) {
      next();
      return;
    }

    const origin = req.get('origin') || req.get('referer');
    const embedTokenService = getEmbedTokenService();
    const validation = await embedTokenService.validateToken(token, origin || undefined);

    if (validation.isValid) {
      req.embedToken = {
        id: validation.tokenId!,
        widgetId: validation.widgetId!,
        mode: validation.mode!,
        purchaserId: validation.purchaserId,
        creatorId: validation.creatorId,
        remainingRequests: validation.remainingRequests,
      };

      await embedTokenService.trackUsage(validation.tokenId!, 'view', origin || undefined);
    }

    next();
  } catch (error) {
    log.error('[EmbedAuth] Optional token validation error:', error as Error);
    // Continue even on error for optional validation
    next();
  }
}

/**
 * Require a specific mode for the embed token.
 * Must be used after validateEmbedToken.
 */
export function requireMode(mode: 'view' | 'interact' | 'full'): RequestHandler {
  const modeHierarchy = { view: 1, interact: 2, full: 3 };

  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.embedToken) {
      res.status(401).json({
        success: false,
        error: 'Embed token is required',
        code: 'TOKEN_REQUIRED',
      });
      return;
    }

    const tokenModeLevel = modeHierarchy[req.embedToken.mode as keyof typeof modeHierarchy] || 0;
    const requiredModeLevel = modeHierarchy[mode];

    if (tokenModeLevel < requiredModeLevel) {
      res.status(403).json({
        success: false,
        error: `This action requires "${mode}" mode, but token has "${req.embedToken.mode}" mode`,
        code: 'INSUFFICIENT_MODE',
        requiredMode: mode,
        tokenMode: req.embedToken.mode,
      });
      return;
    }

    next();
  };
}

/**
 * Rate limiter for embed tokens.
 * Uses the token's configured rate limits.
 */
export async function embedRateLimiter(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!req.embedToken) {
    next();
    return;
  }

  try {
    const embedTokenService = getEmbedTokenService();
    const status = await embedTokenService.checkRateLimit(req.embedToken.id);

    // Set rate limit headers
    res.set('X-RateLimit-Remaining', String(status.remaining));
    res.set('X-RateLimit-Reset', status.resetAt.toISOString());

    if (status.limited) {
      res.status(429).json({
        success: false,
        error: 'Rate limit exceeded',
        code: 'RATE_LIMITED',
        remaining: 0,
        resetAt: status.resetAt.toISOString(),
      });
      return;
    }

    next();
  } catch (error) {
    log.error('[EmbedAuth] Rate limit check error:', error as Error);
    // Continue on error - don't block legitimate requests
    next();
  }
}

/**
 * Track interaction usage for embed tokens.
 * Call this after successful interaction operations.
 */
export async function trackInteraction(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!req.embedToken) {
    next();
    return;
  }

  try {
    const origin = req.get('origin') || req.get('referer');
    const embedTokenService = getEmbedTokenService();
    await embedTokenService.trackUsage(req.embedToken.id, 'interact', origin || undefined);
    next();
  } catch (error) {
    // Non-critical, continue even on error
    next();
  }
}

/**
 * Verify widget ID matches the token.
 * Use this when the widget ID is part of the route.
 */
export function verifyWidgetId(paramName: string = 'widgetId'): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.embedToken) {
      next();
      return;
    }

    const widgetId = req.params[paramName];
    if (widgetId && widgetId !== req.embedToken.widgetId) {
      res.status(403).json({
        success: false,
        error: 'Token is not valid for this widget',
        code: 'WIDGET_MISMATCH',
      });
      return;
    }

    next();
  };
}

// =============================================================================
// Exports
// =============================================================================

export default {
  validateEmbedToken,
  optionalEmbedToken,
  requireMode,
  embedRateLimiter,
  trackInteraction,
  verifyWidgetId,
};
