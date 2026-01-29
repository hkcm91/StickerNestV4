/**
 * StickerNest - Notion Token Retrieval Endpoint
 *
 * Securely retrieves the user's Notion access token for API calls.
 * This endpoint ensures tokens are only returned to authenticated users
 * who own the integration.
 *
 * Security:
 * - Requires Supabase auth header (Bearer token)
 * - Only returns token to the owning user
 * - Logs access for audit purposes
 * - Never exposes token in error messages
 */

import { createClient } from '@supabase/supabase-js';

// ============================================
// Configuration
// ============================================

// Server-side environment variables (no VITE_ prefix)
// Fallback to VITE_ prefixed versions for local dev compatibility
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

// ============================================
// Types
// ============================================

interface TokenResponse {
  access_token: string;
  workspace_id: string;
  workspace_name: string;
}

interface IntegrationRow {
  id: string;
  user_id: string;
  provider: string;
  access_token: string | null;
  metadata: {
    workspaceId?: string;
    workspaceName?: string;
    botId?: string;
    [key: string]: unknown;
  };
  status: string;
}

// ============================================
// Handler
// ============================================

export default async function handler(req: any, res: any) {
  // Only allow GET requests
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // ============================================
  // Validate Configuration
  // ============================================

  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
    console.error('[Notion Token] Missing Supabase credentials');
    return res.status(500).json({
      error: 'Server configuration error',
      code: 'CONFIG_ERROR',
    });
  }

  // ============================================
  // Authenticate User
  // ============================================

  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      error: 'Authentication required',
      code: 'UNAUTHORIZED',
      hint: 'Include Authorization header with Bearer token',
    });
  }

  const accessToken = authHeader.replace('Bearer ', '');

  // Create admin client for database operations
  const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
    auth: { persistSession: false },
  });

  // Verify the user's JWT and get their ID
  let userId: string;

  try {
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(accessToken);

    if (authError || !user) {
      console.warn('[Notion Token] Invalid auth token:', authError?.message);
      return res.status(401).json({
        error: 'Invalid or expired token',
        code: 'INVALID_TOKEN',
      });
    }

    userId = user.id;
  } catch (err) {
    console.error('[Notion Token] Auth verification failed:', err);
    return res.status(401).json({
      error: 'Authentication failed',
      code: 'AUTH_FAILED',
    });
  }

  // ============================================
  // Retrieve Notion Integration
  // ============================================

  try {
    const { data, error: dbError } = await supabaseAdmin
      .from('user_integrations')
      .select('id, user_id, provider, access_token, metadata, status')
      .eq('user_id', userId)
      .eq('provider', 'notion')
      .single();

    if (dbError) {
      // Handle "not found" differently from other errors
      if (dbError.code === 'PGRST116') {
        return res.status(404).json({
          error: 'Notion integration not found',
          code: 'NOT_CONNECTED',
          hint: 'Connect to Notion first via OAuth',
        });
      }

      console.error('[Notion Token] Database error:', dbError);
      return res.status(500).json({
        error: 'Failed to retrieve integration',
        code: 'DATABASE_ERROR',
      });
    }

    const integration = data as IntegrationRow;

    // ============================================
    // Validate Integration Status
    // ============================================

    if (integration.status !== 'active') {
      return res.status(403).json({
        error: 'Notion integration is not active',
        code: 'INTEGRATION_INACTIVE',
        status: integration.status,
        hint: integration.status === 'expired'
          ? 'Re-authorize your Notion connection'
          : 'Check your Notion integration settings',
      });
    }

    if (!integration.access_token) {
      console.error(`[Notion Token] Integration ${integration.id} has no access token`);
      return res.status(500).json({
        error: 'Access token not available',
        code: 'TOKEN_MISSING',
        hint: 'Re-authorize your Notion connection',
      });
    }

    // ============================================
    // Return Token
    // ============================================

    console.log(`[Notion Token] Token retrieved for user ${userId}, workspace ${integration.metadata.workspaceName || 'unknown'}`);

    const response: TokenResponse = {
      access_token: integration.access_token,
      workspace_id: integration.metadata.workspaceId || '',
      workspace_name: integration.metadata.workspaceName || 'Unknown Workspace',
    };

    return res.status(200).json(response);
  } catch (err) {
    console.error('[Notion Token] Unexpected error:', err);
    return res.status(500).json({
      error: 'Failed to retrieve token',
      code: 'UNEXPECTED_ERROR',
    });
  }
}
