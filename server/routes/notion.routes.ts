/**
 * StickerNest v2 - Notion Integration Routes
 *
 * Endpoints for retrieving Notion OAuth tokens and workspace info.
 * The OAuth callback itself is handled by a Vercel serverless function
 * at api/auth/notion/callback.ts
 *
 * @version 1.0.0
 */

import { Router, Request, Response, NextFunction } from 'express';
import { authenticate, optionalAuth } from '../middleware/auth.middleware.js';
import { getSupabaseAdmin, getUserIntegration, deleteUserIntegration } from '../lib/supabase.js';
import { log } from '../utils/logger.js';

const router = Router();

// =============================================================================
// Dev Mode Auth Middleware
// =============================================================================

// SECURITY: Dev mode MUST be explicitly enabled and should NEVER be active in production
// This requires both NODE_ENV !== 'production' AND an explicit DEV_MODE flag
const DEV_USER_ID = 'dev-admin-001';
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const DEV_MODE_ENABLED = process.env.ENABLE_DEV_AUTH === 'true';
const IS_DEV = !IS_PRODUCTION && DEV_MODE_ENABLED;

// Log warning if dev mode is enabled
if (IS_DEV) {
  log.warn('⚠️  DEV MODE AUTH ENABLED - Unauthenticated requests will be allowed with dev user fallback');
  log.warn('⚠️  This should NEVER be enabled in production. Set NODE_ENV=production to disable.');
}

// Fail fast if someone tries to enable dev mode in production
if (IS_PRODUCTION && DEV_MODE_ENABLED) {
  const errorMsg = 'SECURITY ERROR: Cannot enable ENABLE_DEV_AUTH in production environment';
  log.error(errorMsg);
  throw new Error(errorMsg);
}

/**
 * Middleware that allows dev mode fallback for testing.
 * In development (with explicit ENABLE_DEV_AUTH=true), if no valid JWT is provided, uses the dev user.
 * In production or without ENABLE_DEV_AUTH, requires valid JWT.
 *
 * SECURITY: This should only be used in local development with ENABLE_DEV_AUTH=true
 */
function authenticateWithDevFallback(req: Request, res: Response, next: NextFunction): void {
  // First try normal auth
  optionalAuth(req, res, (err) => {
    if (err) {
      return next(err);
    }

    // If user is authenticated via JWT, continue
    if (req.user) {
      return next();
    }

    // In dev mode with explicit flag, check for dev user header or use default dev user
    if (IS_DEV) {
      const devUserId = req.headers['x-dev-user-id'] as string || DEV_USER_ID;
      req.user = {
        userId: devUserId,
        username: 'dev-user',
        id: devUserId,
      };
      log.debug(`[Dev Auth] Using dev user: ${devUserId}`);
      return next();
    }

    // In production or without dev mode flag, require auth
    res.status(401).json({
      success: false,
      error: 'Authentication required',
    });
  });
}

// ============================================================================
// TYPES
// ============================================================================

interface NotionSearchResponse {
  results: NotionDatabase[];
  has_more: boolean;
  next_cursor: string | null;
}

interface NotionDatabase {
  id: string;
  title: unknown[];
  icon: unknown;
  url: string;
  created_time: string;
  last_edited_time: string;
  properties?: Record<string, unknown>;
}

interface NotionQueryResponse {
  results: unknown[];
  has_more: boolean;
  next_cursor: string | null;
}

// =============================================================================
// Token Retrieval
// =============================================================================

/**
 * GET /api/notion/token
 *
 * Retrieve the stored Notion OAuth token for the authenticated user.
 * Returns the access token, workspace info, and connection status.
 */
router.get('/token', authenticateWithDevFallback, async (req, res) => {
  try {
    const userId = req.user!.userId;

    const integration = await getUserIntegration(userId, 'notion');

    if (!integration) {
      return res.json({
        success: true,
        connected: false,
        data: null,
      });
    }

    // Extract workspace info from metadata
    const metadata = integration.metadata || {};

    res.json({
      success: true,
      connected: true,
      data: {
        accessToken: integration.access_token,
        workspaceId: metadata.workspaceId || null,
        workspaceName: metadata.workspaceName || null,
        workspaceIcon: metadata.workspaceIcon || null,
        botId: metadata.botId || null,
        tokenExpiresAt: integration.token_expires_at,
        connectedAt: integration.created_at,
        updatedAt: integration.updated_at,
      },
    });
  } catch (error) {
    log.error('Failed to retrieve Notion token', { error });
    res.status(500).json({
      success: false,
      error: 'Failed to retrieve Notion connection',
    });
  }
});

// =============================================================================
// Connection Status
// =============================================================================

/**
 * GET /api/notion/status
 *
 * Check if the user has a valid Notion connection without exposing the token.
 */
router.get('/status', authenticateWithDevFallback, async (req, res) => {
  try {
    const userId = req.user!.userId;

    const integration = await getUserIntegration(userId, 'notion');

    if (!integration) {
      return res.json({
        success: true,
        connected: false,
      });
    }

    // Check if token is expired
    const isExpired = integration.token_expires_at
      ? new Date(integration.token_expires_at) < new Date()
      : false;

    const metadata = integration.metadata || {};

    res.json({
      success: true,
      connected: true,
      expired: isExpired,
      status: integration.status,
      workspaceName: metadata.workspaceName || null,
      workspaceIcon: metadata.workspaceIcon || null,
      connectedAt: integration.created_at,
    });
  } catch (error) {
    log.error('Failed to check Notion status', { error });
    res.status(500).json({
      success: false,
      error: 'Failed to check Notion connection status',
    });
  }
});

// =============================================================================
// Disconnect
// =============================================================================

/**
 * DELETE /api/notion/disconnect
 *
 * Remove the Notion integration for the authenticated user.
 */
router.delete('/disconnect', authenticateWithDevFallback, async (req, res) => {
  try {
    const userId = req.user!.userId;

    const deleted = await deleteUserIntegration(userId, 'notion');

    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'No Notion connection found or failed to disconnect',
      });
    }

    log.info('Notion integration disconnected', { userId });

    res.json({
      success: true,
      message: 'Notion disconnected successfully',
    });
  } catch (error) {
    log.error('Failed to disconnect Notion', { error });
    res.status(500).json({
      success: false,
      error: 'Failed to disconnect Notion',
    });
  }
});

// =============================================================================
// Proxy Endpoints for Notion API
// =============================================================================

/**
 * GET /api/notion/databases
 *
 * List accessible Notion databases for the authenticated user.
 * Proxies to Notion API using stored credentials.
 */
router.get('/databases', authenticateWithDevFallback, async (req, res) => {
  try {
    const userId = req.user!.userId;

    const integration = await getUserIntegration(userId, 'notion');

    if (!integration) {
      return res.status(401).json({
        success: false,
        error: 'Notion not connected',
      });
    }

    // Call Notion API to search for databases
    const response = await fetch('https://api.notion.com/v1/search', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${integration.access_token}`,
        'Notion-Version': '2022-06-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        filter: {
          property: 'object',
          value: 'database',
        },
        page_size: 100,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      log.error('Notion API error', { status: response.status, error: errorData });

      if (response.status === 401) {
        return res.status(401).json({
          success: false,
          error: 'Notion token expired or revoked',
          code: 'TOKEN_EXPIRED',
        });
      }

      return res.status(response.status).json({
        success: false,
        error: 'Failed to fetch Notion databases',
      });
    }

    const data = await response.json() as NotionSearchResponse;

    // Transform to simpler format
    const databases = data.results.map((db) => ({
      id: db.id,
      title: extractNotionTitle(db.title),
      icon: db.icon,
      url: db.url,
      createdTime: db.created_time,
      lastEditedTime: db.last_edited_time,
    }));

    res.json({
      success: true,
      databases,
      hasMore: data.has_more,
      nextCursor: data.next_cursor,
    });
  } catch (error) {
    log.error('Failed to fetch Notion databases', { error });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch Notion databases',
    });
  }
});

/**
 * GET /api/notion/databases/:databaseId
 *
 * Get a specific database schema and sample data.
 */
router.get('/databases/:databaseId', authenticateWithDevFallback, async (req, res) => {
  try {
    const userId = req.user!.userId;
    const { databaseId } = req.params;

    const integration = await getUserIntegration(userId, 'notion');

    if (!integration) {
      return res.status(401).json({
        success: false,
        error: 'Notion not connected',
      });
    }

    // Fetch database schema
    const schemaResponse = await fetch(`https://api.notion.com/v1/databases/${databaseId}`, {
      headers: {
        'Authorization': `Bearer ${integration.access_token}`,
        'Notion-Version': '2022-06-28',
      },
    });

    if (!schemaResponse.ok) {
      if (schemaResponse.status === 404) {
        return res.status(404).json({
          success: false,
          error: 'Database not found or not accessible',
        });
      }
      return res.status(schemaResponse.status).json({
        success: false,
        error: 'Failed to fetch database',
      });
    }

    const schema = await schemaResponse.json() as NotionDatabase;

    // Fetch sample rows
    const queryResponse = await fetch(`https://api.notion.com/v1/databases/${databaseId}/query`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${integration.access_token}`,
        'Notion-Version': '2022-06-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        page_size: 10,
      }),
    });

    let sampleRows: unknown[] = [];
    if (queryResponse.ok) {
      const queryData = await queryResponse.json() as NotionQueryResponse;
      sampleRows = queryData.results;
    }

    res.json({
      success: true,
      database: {
        id: schema.id,
        title: extractNotionTitle(schema.title),
        icon: schema.icon,
        properties: schema.properties,
        url: schema.url,
      },
      sampleRows,
    });
  } catch (error) {
    log.error('Failed to fetch Notion database', { error });
    res.status(500).json({
      success: false,
      error: 'Failed to fetch Notion database',
    });
  }
});

/**
 * POST /api/notion/databases/:databaseId/query
 *
 * Query a Notion database with filters and sorting.
 */
router.post('/databases/:databaseId/query', authenticateWithDevFallback, async (req, res) => {
  try {
    const userId = req.user!.userId;
    const { databaseId } = req.params;
    const { filter, sorts, start_cursor, page_size = 100 } = req.body;

    const integration = await getUserIntegration(userId, 'notion');

    if (!integration) {
      return res.status(401).json({
        success: false,
        error: 'Notion not connected',
      });
    }

    const response = await fetch(`https://api.notion.com/v1/databases/${databaseId}/query`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${integration.access_token}`,
        'Notion-Version': '2022-06-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        filter,
        sorts,
        start_cursor,
        page_size: Math.min(page_size, 100),
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return res.status(response.status).json({
        success: false,
        error: 'Failed to query database',
        details: errorData,
      });
    }

    const data = await response.json() as NotionQueryResponse;

    res.json({
      success: true,
      results: data.results,
      hasMore: data.has_more,
      nextCursor: data.next_cursor,
    });
  } catch (error) {
    log.error('Failed to query Notion database', { error });
    res.status(500).json({
      success: false,
      error: 'Failed to query Notion database',
    });
  }
});

// =============================================================================
// Helpers
// =============================================================================

/**
 * Extract plain text title from Notion rich text array
 */
function extractNotionTitle(titleArray: unknown[]): string {
  if (!Array.isArray(titleArray)) return 'Untitled';

  return titleArray
    .map((item: unknown) => {
      const textItem = item as { plain_text?: string };
      return textItem.plain_text || '';
    })
    .join('');
}

export default router;
