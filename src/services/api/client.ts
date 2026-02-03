/**
 * StickerNest v2 - API Client
 * Base HTTP client with JWT token management and automatic refresh
 *
 * REFACTORING NOTE (Dec 2024):
 * Extracted from apiClient.ts (2,059 lines) to improve maintainability.
 * This module handles all HTTP communication and authentication.
 */

import type { ApiResponse, UserProfile } from './types';
import { supabaseClient } from '../supabaseClient';

// =============================================================================
// Configuration
// =============================================================================

export const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

// Check if API URL is configured for production
const isProduction = import.meta.env.PROD;
const isApiUrlConfigured = !!import.meta.env.VITE_API_URL;
const isSupabaseConfigured = !!import.meta.env.VITE_SUPABASE_URL && !!import.meta.env.VITE_SUPABASE_ANON_KEY;

// Supabase-only mode: Supabase configured but no backend API
// In this mode, we suppress backend-related warnings since it's intentional
export const isSupabaseOnlyMode = isSupabaseConfigured && !isApiUrlConfigured;

// Log warning if API URL not configured in production (but not in Supabase-only mode)
if (isProduction && !isApiUrlConfigured && !isSupabaseConfigured) {
  console.warn(
    '[StickerNest] VITE_API_URL is not configured. API calls will use /api which requires a backend server.\n' +
    'To fix 404 errors:\n' +
    '1. Deploy the /server directory to Railway, Render, Fly.io, or similar\n' +
    '2. Set VITE_API_URL in your Vercel project settings to your backend URL (e.g., https://your-backend.railway.app/api)\n' +
    '3. Redeploy the frontend\n' +
    'See .env.example for more details.'
  );
}

// =============================================================================
// Token Management
// =============================================================================

const TOKEN_STORAGE_KEY = 'stickernest:access_token';
const USER_STORAGE_KEY = 'stickernest:current_user';

let accessToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;

/**
 * Store access token in memory and localStorage
 */
export function setAccessToken(token: string | null): void {
  accessToken = token;
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

/**
 * Get current access token
 */
export function getAccessToken(): string | null {
  if (accessToken) return accessToken;
  accessToken = localStorage.getItem(TOKEN_STORAGE_KEY);
  return accessToken;
}

/**
 * Clear all auth data including Supabase session
 */
export function clearAuthData(): void {
  accessToken = null;
  localStorage.removeItem(TOKEN_STORAGE_KEY);
  localStorage.removeItem(USER_STORAGE_KEY);

  // Clear Supabase auth keys from localStorage (but preserve stickernest: keys like signed_out)
  const localKeysToRemove: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && (key.startsWith('sb-') || key.includes('supabase'))) {
      localKeysToRemove.push(key);
    }
  }
  localKeysToRemove.forEach(key => localStorage.removeItem(key));

  // Also clear sessionStorage
  const sessionKeysToRemove: string[] = [];
  for (let i = 0; i < sessionStorage.length; i++) {
    const key = sessionStorage.key(i);
    if (key && (key.startsWith('sb-') || key.includes('supabase'))) {
      sessionKeysToRemove.push(key);
    }
  }
  sessionKeysToRemove.forEach(key => sessionStorage.removeItem(key));

  // Clear Supabase IndexedDB databases
  if (typeof indexedDB !== 'undefined') {
    indexedDB.databases?.().then(databases => {
      databases.forEach(db => {
        if (db.name && (db.name.includes('supabase') || db.name.startsWith('sb-'))) {
          indexedDB.deleteDatabase(db.name);
        }
      });
    }).catch(() => {
      // indexedDB.databases() not supported in all browsers, ignore
    });
  }
}

/**
 * Cache user profile
 */
export function cacheUser(user: UserProfile | null): void {
  if (user) {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  } else {
    localStorage.removeItem(USER_STORAGE_KEY);
  }
}

/**
 * Get cached user profile
 */
export function getCachedUser(): UserProfile | null {
  try {
    const cached = localStorage.getItem(USER_STORAGE_KEY);
    return cached ? JSON.parse(cached) : null;
  } catch {
    return null;
  }
}

// =============================================================================
// Token Utilities
// =============================================================================

/**
 * Check if a JWT token is expired (with 30s buffer)
 */
function isTokenExpired(token: string): boolean {
  if (token === 'stickernest-dev-token-bypass') {
    return false; // Never expires
  }
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return payload.exp * 1000 < Date.now() + 30000; // 30s buffer
  } catch {
    return true;
  }
}

/**
 * Attempt to refresh the access token
 * Uses Supabase refresh if available, falls back to backend API
 */
async function refreshAccessToken(): Promise<string | null> {
  // Prevent multiple simultaneous refresh attempts
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    try {
      // Try Supabase refresh first (primary auth method)
      if (supabaseClient) {
        const { data, error } = await supabaseClient.auth.refreshSession();
        if (!error && data.session?.access_token) {
          setAccessToken(data.session.access_token);
          return data.session.access_token;
        }
        // Supabase refresh failed - user may not be logged in via Supabase
        // Don't clear auth data yet, try backend API
      }

      // Fall back to backend API refresh (for non-Supabase sessions)
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include', // Include HTTP-only refresh token cookie
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        // Both methods failed - clear auth
        clearAuthData();
        return null;
      }

      const data = await response.json();
      if (data.success && data.accessToken) {
        setAccessToken(data.accessToken);
        return data.accessToken;
      }

      clearAuthData();
      return null;
    } catch {
      clearAuthData();
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

// =============================================================================
// HTTP Client
// =============================================================================

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  requiresAuth?: boolean;
  skipRefresh?: boolean;
}

/**
 * Make an authenticated API request
 */
export async function request<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<ApiResponse<T>> {
  const { body, requiresAuth = false, skipRefresh = false, ...fetchOptions } = options;

  // Build headers
  const headers = new Headers(fetchOptions.headers);
  if (body && !(body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  // Handle authentication
  if (requiresAuth) {
    let token = getAccessToken();

    // Check if token needs refresh
    if (token && isTokenExpired(token) && !skipRefresh) {
      token = await refreshAccessToken();
    }

    if (!token) {
      return {
        success: false,
        error: {
          code: 'AUTHENTICATION_ERROR',
          message: 'Not authenticated',
        },
      };
    }

    headers.set('Authorization', `Bearer ${token}`);
  }

  // Make request
  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...fetchOptions,
      credentials: 'include', // Always include cookies for refresh token
      headers,
      body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
    });

    // Handle 401 - attempt token refresh once
    if (response.status === 401 && requiresAuth && !skipRefresh) {
      const newToken = await refreshAccessToken();
      if (newToken) {
        // Retry with new token
        headers.set('Authorization', `Bearer ${newToken}`);
        const retryResponse = await fetch(`${API_BASE_URL}${endpoint}`, {
          ...fetchOptions,
          credentials: 'include',
          headers,
          body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
        });
        return retryResponse.json();
      }
    }

    // Handle 404 - API endpoint not found (likely backend not configured)
    if (response.status === 404) {
      const isDefaultApiUrl = API_BASE_URL === '/api';
      return {
        success: false,
        error: {
          code: 'API_NOT_FOUND',
          message: isSupabaseOnlyMode
            ? 'Feature requires backend server (optional)'
            : isDefaultApiUrl && isProduction
              ? 'API endpoint not found. Deploy the backend server and set VITE_API_URL in Vercel project settings.'
              : `API endpoint not found: ${endpoint}`,
          silent: isSupabaseOnlyMode, // Flag to suppress UI display
        },
      };
    }

    // Check if response is JSON before parsing
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      // Non-JSON response - likely HTML error page or backend not running
      const text = await response.text();
      const isHtml = text.trim().startsWith('<!') || text.trim().startsWith('<html');
      const isDefaultApiUrl = API_BASE_URL === '/api';

      return {
        success: false,
        error: {
          code: 'INVALID_RESPONSE',
          message: isSupabaseOnlyMode
            ? 'Feature requires backend server (optional)'
            : isHtml
              ? isProduction && isDefaultApiUrl
                ? 'Backend server not configured. Deploy the /server directory and set VITE_API_URL in Vercel.'
                : 'Backend server is not running or unreachable. Please ensure the backend is started on port 3010.'
              : `Server returned non-JSON response (${response.status})`,
          silent: isSupabaseOnlyMode, // Flag to suppress UI display
        },
      };
    }

    const data = await response.json();
    return data;
  } catch (error) {
    // Handle JSON parse errors specifically
    if (error instanceof SyntaxError && error.message.includes('JSON')) {
      return {
        success: false,
        error: {
          code: 'INVALID_RESPONSE',
          message: 'Backend server returned an invalid response. Please ensure the backend is running.',
        },
      };
    }

    // Network errors
    return {
      success: false,
      error: {
        code: 'NETWORK_ERROR',
        message: error instanceof Error ? error.message : 'Network request failed',
      },
    };
  }
}

// =============================================================================
// Health Check
// =============================================================================

interface HealthCheckResult {
  healthy: boolean;
  apiUrl: string;
  isConfigured: boolean;
  error?: string;
}

/**
 * Check if the API backend is reachable and healthy.
 * Useful for debugging connection issues.
 */
export async function checkApiHealth(): Promise<HealthCheckResult> {
  const result: HealthCheckResult = {
    healthy: false,
    apiUrl: API_BASE_URL,
    isConfigured: isApiUrlConfigured,
  };

  try {
    const response = await fetch(`${API_BASE_URL}/health`, {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
    });

    if (response.ok) {
      result.healthy = true;
    } else if (response.status === 404) {
      result.error = 'Health endpoint not found. Backend may not be deployed or configured.';
    } else {
      result.error = `Backend returned status ${response.status}`;
    }
  } catch (error) {
    result.error = error instanceof Error ? error.message : 'Failed to reach backend';
  }

  return result;
}

// Export configuration for debugging
export const apiConfig = {
  baseUrl: API_BASE_URL,
  isProduction,
  isConfigured: isApiUrlConfigured,
};
