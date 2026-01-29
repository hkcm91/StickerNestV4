/**
 * StickerNest - Notion OAuth Callback Handler
 *
 * Handles the OAuth redirect from Notion after user authorization.
 * Exchanges the authorization code for access token and stores it securely.
 *
 * Flow:
 * 1. User clicks "Connect Notion" in app
 * 2. App redirects to Notion OAuth page
 * 3. User authorizes, Notion redirects here with code & state
 * 4. This handler exchanges code for token with Notion API
 * 5. Token is stored in user_integrations table
 * 6. User is redirected back to app with success/error status
 */

import { createClient } from '@supabase/supabase-js';

// ============================================
// Types
// ============================================

interface NotionTokenResponse {
  access_token: string;
  token_type: 'bearer';
  bot_id: string;
  workspace_id: string;
  workspace_name?: string;
  workspace_icon?: string;
  owner: {
    type: 'user' | 'workspace';
    user?: {
      id: string;
      name?: string;
      avatar_url?: string;
      type?: string;
      person?: { email?: string };
    };
  };
  duplicated_template_id?: string;
  request_id: string;
}

interface NotionErrorResponse {
  error: string;
  error_description?: string;
}

// ============================================
// Configuration
// ============================================

// Server-side environment variables (no VITE_ prefix)
// Fallback to VITE_ prefixed versions for local dev compatibility
const NOTION_CLIENT_ID = process.env.NOTION_CLIENT_ID || process.env.VITE_NOTION_CLIENT_ID || '';
const NOTION_CLIENT_SECRET = process.env.NOTION_CLIENT_SECRET || '';
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

// App URL for redirects (falls back to origin from request)
const APP_URL = process.env.APP_URL || process.env.VITE_APP_URL || '';

// ============================================
// Handler
// ============================================

export default async function handler(req: any, res: any) {
  // Only allow GET requests (OAuth callback comes as GET)
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Extract query parameters
  const { code, state, error, error_description } = req.query;

  // Determine base URL for redirects
  const origin = APP_URL || `${req.headers['x-forwarded-proto'] || 'https'}://${req.headers.host}`;
  const redirectBase = `${origin}/settings/integrations`;

  // ============================================
  // Handle OAuth Errors from Notion
  // ============================================

  if (error) {
    console.error('[Notion OAuth] Error from Notion:', error, error_description);
    const errorUrl = new URL(redirectBase);
    errorUrl.searchParams.set('notion_error', error);
    if (error_description) {
      errorUrl.searchParams.set('notion_error_description', error_description);
    }
    return res.redirect(302, errorUrl.toString());
  }

  // ============================================
  // Validate Required Parameters
  // ============================================

  if (!code || typeof code !== 'string') {
    const errorUrl = new URL(redirectBase);
    errorUrl.searchParams.set('notion_error', 'missing_code');
    errorUrl.searchParams.set('notion_error_description', 'Authorization code not received');
    return res.redirect(302, errorUrl.toString());
  }

  if (!state || typeof state !== 'string') {
    const errorUrl = new URL(redirectBase);
    errorUrl.searchParams.set('notion_error', 'missing_state');
    errorUrl.searchParams.set('notion_error_description', 'State parameter not received');
    return res.redirect(302, errorUrl.toString());
  }

  // ============================================
  // Validate Configuration
  // ============================================

  if (!NOTION_CLIENT_ID || !NOTION_CLIENT_SECRET) {
    console.error('[Notion OAuth] Missing Notion credentials');
    const errorUrl = new URL(redirectBase);
    errorUrl.searchParams.set('notion_error', 'server_configuration');
    errorUrl.searchParams.set('notion_error_description', 'Notion OAuth not configured');
    return res.redirect(302, errorUrl.toString());
  }

  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
    console.error('[Notion OAuth] Missing Supabase credentials');
    const errorUrl = new URL(redirectBase);
    errorUrl.searchParams.set('notion_error', 'server_configuration');
    errorUrl.searchParams.set('notion_error_description', 'Database not configured');
    return res.redirect(302, errorUrl.toString());
  }

  // ============================================
  // Get User from Supabase Auth
  // ============================================

  // Extract user's session from cookie or header
  const authHeader = req.headers.authorization;
  const accessToken = authHeader?.replace('Bearer ', '') || req.cookies?.['sb-access-token'];

  // Create admin Supabase client for database operations
  const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
    auth: { persistSession: false },
  });

  let userId: string | null = null;

  // Try to get user from session
  if (accessToken) {
    try {
      const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(accessToken);
      if (!authError && user) {
        userId = user.id;
      }
    } catch (err) {
      console.warn('[Notion OAuth] Could not verify session:', err);
    }
  }

  // Alternative: Extract user ID from state parameter
  // State format: "randomState:userId" (set during OAuth initiation)
  if (!userId && state.includes(':')) {
    const [, stateUserId] = state.split(':');
    if (stateUserId && stateUserId.match(/^[0-9a-f-]{36}$/i)) {
      userId = stateUserId;
    }
  }

  if (!userId) {
    console.error('[Notion OAuth] Could not determine user ID');
    const errorUrl = new URL(redirectBase);
    errorUrl.searchParams.set('notion_error', 'authentication');
    errorUrl.searchParams.set('notion_error_description', 'User not authenticated');
    return res.redirect(302, errorUrl.toString());
  }

  // ============================================
  // Exchange Code for Token
  // ============================================

  const redirectUri = `${origin}/api/auth/notion/callback`;

  try {
    const tokenResponse = await fetch('https://api.notion.com/v1/oauth/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${Buffer.from(`${NOTION_CLIENT_ID}:${NOTION_CLIENT_SECRET}`).toString('base64')}`,
      },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        code,
        redirect_uri: redirectUri,
      }),
    });

    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok) {
      const errorData = tokenData as NotionErrorResponse;
      console.error('[Notion OAuth] Token exchange failed:', errorData);
      const errorUrl = new URL(redirectBase);
      errorUrl.searchParams.set('notion_error', errorData.error || 'token_exchange');
      errorUrl.searchParams.set(
        'notion_error_description',
        errorData.error_description || 'Failed to exchange authorization code'
      );
      return res.redirect(302, errorUrl.toString());
    }

    const notionToken = tokenData as NotionTokenResponse;

    // ============================================
    // Store Token in Database
    // ============================================

    // Prepare metadata (non-sensitive workspace info)
    const metadata = {
      workspaceId: notionToken.workspace_id,
      workspaceName: notionToken.workspace_name || 'Unnamed Workspace',
      workspaceIcon: notionToken.workspace_icon,
      botId: notionToken.bot_id,
      ownerType: notionToken.owner.type,
      ownerName: notionToken.owner.user?.name,
      ownerEmail: notionToken.owner.user?.person?.email,
      connectedAt: new Date().toISOString(),
    };

    // Upsert integration record
    const { error: dbError } = await supabaseAdmin
      .from('user_integrations')
      .upsert(
        {
          user_id: userId,
          provider: 'notion',
          access_token: notionToken.access_token,
          metadata,
          status: 'active',
          last_sync_at: new Date().toISOString(),
          error_message: null,
        },
        {
          onConflict: 'user_id,provider',
        }
      );

    if (dbError) {
      console.error('[Notion OAuth] Database error:', dbError);
      const errorUrl = new URL(redirectBase);
      errorUrl.searchParams.set('notion_error', 'database');
      errorUrl.searchParams.set('notion_error_description', 'Failed to save integration');
      return res.redirect(302, errorUrl.toString());
    }

    // ============================================
    // Success - Redirect to App
    // ============================================

    console.log(`[Notion OAuth] Successfully connected workspace "${metadata.workspaceName}" for user ${userId}`);

    const successUrl = new URL(redirectBase);
    successUrl.searchParams.set('notion_connected', 'true');
    successUrl.searchParams.set('workspace_name', metadata.workspaceName);

    return res.redirect(302, successUrl.toString());
  } catch (err) {
    console.error('[Notion OAuth] Unexpected error:', err);
    const errorUrl = new URL(redirectBase);
    errorUrl.searchParams.set('notion_error', 'unexpected');
    errorUrl.searchParams.set(
      'notion_error_description',
      err instanceof Error ? err.message : 'An unexpected error occurred'
    );
    return res.redirect(302, errorUrl.toString());
  }
}
