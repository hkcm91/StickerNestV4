/**
 * StickerNest v2 - Supabase Admin Client
 *
 * Server-side Supabase client with service role key for admin operations.
 * Used for accessing tables not in Prisma schema (like user_integrations).
 *
 * @version 1.0.0
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { log } from '../utils/logger.js';

// =============================================================================
// Configuration
// =============================================================================

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

// =============================================================================
// Client Singleton
// =============================================================================

let _supabaseAdmin: SupabaseClient | null = null;

/**
 * Get the Supabase admin client singleton.
 * Uses service role key for full database access.
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  if (_supabaseAdmin) {
    return _supabaseAdmin;
  }

  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
    log.warn('Supabase admin client not configured - missing URL or service key');
    return null;
  }

  try {
    _supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    log.info('Supabase admin client initialized');
    return _supabaseAdmin;
  } catch (error) {
    log.error('Failed to create Supabase admin client', { error });
    return null;
  }
}

// =============================================================================
// Type Definitions for user_integrations table
// =============================================================================

export interface UserIntegration {
  id: string;
  user_id: string;
  provider: string;
  access_token: string;
  refresh_token?: string;
  token_expires_at?: string;
  metadata: Record<string, unknown>;
  status: 'active' | 'error' | 'revoked';
  last_sync_at?: string;
  error_message?: string;
  created_at: string;
  updated_at: string;
}

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * Get a user integration by provider
 */
export async function getUserIntegration(
  userId: string,
  provider: string
): Promise<UserIntegration | null> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return null;
  }

  const { data, error } = await supabase
    .from('user_integrations')
    .select('*')
    .eq('user_id', userId)
    .eq('provider', provider)
    .single();

  if (error) {
    if (error.code !== 'PGRST116') { // Not found is not an error
      log.error('Failed to get user integration', { userId, provider, error });
    }
    return null;
  }

  return data as UserIntegration;
}

/**
 * Delete a user integration
 */
export async function deleteUserIntegration(
  userId: string,
  provider: string
): Promise<boolean> {
  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return false;
  }

  const { error } = await supabase
    .from('user_integrations')
    .delete()
    .eq('user_id', userId)
    .eq('provider', provider);

  if (error) {
    log.error('Failed to delete user integration', { userId, provider, error });
    return false;
  }

  return true;
}

export default getSupabaseAdmin;
