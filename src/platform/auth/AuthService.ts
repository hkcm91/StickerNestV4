/**
 * StickerNest v5 - Platform Auth Service
 *
 * Unified authentication service that abstracts over Supabase Auth
 * and provides a consistent interface for the application.
 *
 * Features:
 * - Supabase Auth integration
 * - OAuth providers (Google, GitHub, Discord, Apple)
 * - Dev mode authentication
 * - Session management and token refresh
 * - Event-based state subscriptions
 *
 * @module platform/auth
 * @version 5.0.0
 */

import { supabaseClient, isLocalDevMode } from '../../services/supabaseClient';
import { setAccessToken, clearAuthData, cacheUser, getCachedUser } from '../../services/apiClient';
import { IdentityManager } from '../../runtime/IdentityManager';
import { DEV_USER_PROFILE, isDevModeAvailable } from '../../modules/auth/AuthProviders';
import { generateDevSessionToken, isValidDevToken } from '../utils/security';
import { STORAGE_KEYS, AUTH_CONFIG, ERROR_CODES } from '../utils/constants';
import type { User as SupabaseUser } from '@supabase/supabase-js';
import type {
  IAuthService,
  AuthState,
  AuthSession,
  AuthProvider,
  PlatformUser,
  PlatformResult,
  PlatformError,
} from '../types';

// ============================================================================
// Types
// ============================================================================

type AuthStateSubscriber = (state: AuthState) => void;

// ============================================================================
// Helpers
// ============================================================================

/**
 * Convert Supabase user to platform user
 */
function supabaseUserToPlatformUser(user: SupabaseUser): PlatformUser {
  return {
    id: user.id,
    email: user.email || '',
    username: user.user_metadata?.username || user.email?.split('@')[0] || 'user',
    displayName: user.user_metadata?.name,
    avatarUrl: user.user_metadata?.avatar_url,
    role: 'user',
    createdAt: user.created_at,
    metadata: user.user_metadata,
  };
}

/**
 * Create platform error from various error types
 */
function createPlatformError(error: unknown): PlatformError {
  if (error instanceof Error) {
    return {
      code: 'AUTH_ERROR',
      message: error.message,
      recoverable: true,
    };
  }
  return {
    code: 'AUTH_ERROR',
    message: String(error),
    recoverable: true,
  };
}

// ============================================================================
// AuthService Class
// ============================================================================

/**
 * Platform authentication service
 *
 * Provides a unified interface for authentication that abstracts
 * over the underlying auth provider (Supabase).
 */
export class AuthService implements IAuthService {
  private state: AuthState = {
    isAuthenticated: false,
    isLoading: true,
    user: null,
    session: null,
    error: null,
  };

  private subscribers: Set<AuthStateSubscriber> = new Set();
  private unsubscribeSupabase: (() => void) | null = null;
  private initialized = false;
  private initPromise: Promise<void>;
  private initResolve!: () => void;

  constructor() {
    // Create a promise that resolves when initialization is complete
    this.initPromise = new Promise<void>((resolve) => {
      this.initResolve = resolve;
    });
    // Initialize asynchronously
    this.initialize();
  }

  /**
   * Wait for the auth service to be fully initialized.
   * Call this before performing any auth operations to ensure
   * existing sessions are properly restored.
   */
  async ready(): Promise<void> {
    return this.initPromise;
  }

  // ============================================================================
  // Initialization
  // ============================================================================

  /**
   * Initialize the auth service and restore any existing session
   */
  private async initialize(): Promise<void> {
    if (this.initialized) return;

    console.log('[AuthService] Initializing...');

    try {
      // Check for dev mode session
      const isDevMode = localStorage.getItem(STORAGE_KEYS.DEV_MODE) === 'true';
      const storedDevUser = localStorage.getItem(STORAGE_KEYS.DEV_USER);
      const wasSignedOut = localStorage.getItem(STORAGE_KEYS.SIGNED_OUT) === 'true';

      if (isDevMode && storedDevUser && !wasSignedOut && isDevModeAvailable()) {
        try {
          const devUser = JSON.parse(storedDevUser) as PlatformUser;
          // Retrieve or generate dev token
          let devToken = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
          if (!devToken || !isValidDevToken(devToken)) {
            devToken = generateDevSessionToken();
            localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, devToken);
          }
          console.log('[AuthService] Restoring dev user session');
          this.updateState({
            isAuthenticated: true,
            isLoading: false,
            user: devUser,
            session: {
              user: devUser,
              accessToken: devToken,
              expiresAt: Date.now() + AUTH_CONFIG.DEV_SESSION_EXPIRY_MS,
              provider: 'demo',
            },
            error: null,
          });
          this.syncIdentity(devUser);
          this.initialized = true;
          return;
        } catch {
          localStorage.removeItem(STORAGE_KEYS.DEV_MODE);
          localStorage.removeItem(STORAGE_KEYS.DEV_USER);
        }
      }

      // Check for Supabase session
      if (supabaseClient) {
        const { data: { session }, error } = await supabaseClient.auth.getSession();

        if (error) {
          console.error('[AuthService] Error getting session:', error);
          this.updateState({
            isAuthenticated: false,
            isLoading: false,
            user: null,
            session: null,
            error: createPlatformError(error),
          });
        } else if (session?.user && !wasSignedOut) {
          console.log('[AuthService] Found existing session');
          const user = supabaseUserToPlatformUser(session.user);
          if (session.access_token) {
            setAccessToken(session.access_token);
          }
          this.updateState({
            isAuthenticated: true,
            isLoading: false,
            user,
            session: {
              user,
              accessToken: session.access_token,
              refreshToken: session.refresh_token,
              expiresAt: session.expires_at ? session.expires_at * 1000 : Date.now() + 3600000,
              provider: 'email',
            },
            error: null,
          });
          this.syncIdentity(user);
        } else {
          this.updateState({
            isAuthenticated: false,
            isLoading: false,
            user: null,
            session: null,
            error: null,
          });
        }

        // Subscribe to auth state changes
        this.setupSupabaseListener();
      } else {
        // No Supabase client available
        console.log('[AuthService] No Supabase client, running in local mode');
        this.updateState({
          isAuthenticated: false,
          isLoading: false,
          user: null,
          session: null,
          error: null,
        });
      }
    } catch (error) {
      console.error('[AuthService] Initialization error:', error);
      this.updateState({
        isAuthenticated: false,
        isLoading: false,
        user: null,
        session: null,
        error: createPlatformError(error),
      });
    }

    this.initialized = true;
    this.initResolve();
  }

  /**
   * Set up Supabase auth state change listener
   */
  private setupSupabaseListener(): void {
    if (!supabaseClient) return;

    const { data: { subscription } } = supabaseClient.auth.onAuthStateChange(
      async (event, session) => {
        console.log('[AuthService] Auth state change:', event);

        if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION') && session?.user) {
          const wasSignedOut = localStorage.getItem(STORAGE_KEYS.SIGNED_OUT) === 'true';
          if (wasSignedOut && event === 'INITIAL_SESSION') {
            return;
          }

          localStorage.removeItem(STORAGE_KEYS.SIGNED_OUT);
          const user = supabaseUserToPlatformUser(session.user);
          if (session.access_token) {
            setAccessToken(session.access_token);
          }
          this.updateState({
            isAuthenticated: true,
            isLoading: false,
            user,
            session: {
              user,
              accessToken: session.access_token,
              refreshToken: session.refresh_token,
              expiresAt: session.expires_at ? session.expires_at * 1000 : Date.now() + 3600000,
              provider: 'email',
            },
            error: null,
          });
          this.syncIdentity(user);
        } else if (event === 'SIGNED_OUT') {
          clearAuthData();
          this.updateState({
            isAuthenticated: false,
            isLoading: false,
            user: null,
            session: null,
            error: null,
          });
          this.syncIdentity(null);
        }
      }
    );

    this.unsubscribeSupabase = () => subscription.unsubscribe();
  }

  // ============================================================================
  // State Management
  // ============================================================================

  /**
   * Update internal state and notify subscribers
   */
  private updateState(newState: Partial<AuthState>): void {
    this.state = { ...this.state, ...newState };
    this.notifySubscribers();
  }

  /**
   * Notify all subscribers of state change
   */
  private notifySubscribers(): void {
    this.subscribers.forEach(callback => {
      try {
        callback(this.state);
      } catch (error) {
        console.error('[AuthService] Subscriber error:', error);
      }
    });
  }

  /**
   * Sync user identity with IdentityManager
   */
  private syncIdentity(user: PlatformUser | null): void {
    if (user) {
      IdentityManager.setUserId(user.id);
      cacheUser({
        id: user.id,
        email: user.email,
        username: user.username,
        role: user.role,
        createdAt: user.createdAt,
        avatarUrl: user.avatarUrl,
      });
    } else {
      IdentityManager.setUserId(undefined);
    }
  }

  // ============================================================================
  // Public API - State
  // ============================================================================

  getState(): AuthState {
    return { ...this.state };
  }

  subscribe(callback: AuthStateSubscriber): () => void {
    this.subscribers.add(callback);
    // Immediately call with current state
    callback(this.state);
    return () => {
      this.subscribers.delete(callback);
    };
  }

  // ============================================================================
  // Public API - Authentication
  // ============================================================================

  async signIn(email: string, password: string): Promise<PlatformResult<AuthSession>> {
    localStorage.removeItem(STORAGE_KEYS.SIGNED_OUT);

    if (!supabaseClient) {
      return {
        success: false,
        error: {
          code: 'NO_AUTH_CLIENT',
          message: 'Authentication not available - Supabase not configured',
          recoverable: false,
        },
      };
    }

    try {
      const { data, error } = await supabaseClient.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        return {
          success: false,
          error: createPlatformError(error),
        };
      }

      if (!data.user || !data.session) {
        return {
          success: false,
          error: {
            code: 'NO_USER',
            message: 'Login failed - no user returned',
            recoverable: true,
          },
        };
      }

      const user = supabaseUserToPlatformUser(data.user);
      const session: AuthSession = {
        user,
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
        expiresAt: data.session.expires_at ? data.session.expires_at * 1000 : Date.now() + 3600000,
        provider: 'email',
      };

      if (data.session.access_token) {
        setAccessToken(data.session.access_token);
      }

      this.updateState({
        isAuthenticated: true,
        isLoading: false,
        user,
        session,
        error: null,
      });
      this.syncIdentity(user);

      return { success: true, data: session };
    } catch (error) {
      return {
        success: false,
        error: createPlatformError(error),
      };
    }
  }

  async signUp(email: string, password: string, username: string): Promise<PlatformResult<AuthSession>> {
    localStorage.removeItem(STORAGE_KEYS.SIGNED_OUT);

    if (!supabaseClient) {
      return {
        success: false,
        error: {
          code: 'NO_AUTH_CLIENT',
          message: 'Authentication not available - Supabase not configured',
          recoverable: false,
        },
      };
    }

    try {
      const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: {
          data: {
            username: username || email.split('@')[0],
          },
        },
      });

      if (error) {
        return {
          success: false,
          error: createPlatformError(error),
        };
      }

      if (!data.user) {
        return {
          success: false,
          error: {
            code: 'NO_USER',
            message: 'Registration failed - no user returned',
            recoverable: true,
          },
        };
      }

      const user = supabaseUserToPlatformUser(data.user);

      // Session may not exist if email confirmation is required
      if (data.session) {
        const session: AuthSession = {
          user,
          accessToken: data.session.access_token,
          refreshToken: data.session.refresh_token,
          expiresAt: data.session.expires_at ? data.session.expires_at * 1000 : Date.now() + 3600000,
          provider: 'email',
        };

        if (data.session.access_token) {
          setAccessToken(data.session.access_token);
        }

        this.updateState({
          isAuthenticated: true,
          isLoading: false,
          user,
          session,
          error: null,
        });
        this.syncIdentity(user);

        return { success: true, data: session };
      }

      // Email confirmation required
      return {
        success: true,
        data: {
          user,
          accessToken: '',
          expiresAt: 0,
          provider: 'email',
        },
      };
    } catch (error) {
      return {
        success: false,
        error: createPlatformError(error),
      };
    }
  }

  async signOut(): Promise<PlatformResult<void>> {
    console.log('[AuthService] Signing out...');

    localStorage.setItem(STORAGE_KEYS.SIGNED_OUT, 'true');
    localStorage.removeItem(STORAGE_KEYS.DEV_MODE);
    localStorage.removeItem(STORAGE_KEYS.DEV_USER);

    clearAuthData();
    this.syncIdentity(null);

    this.updateState({
      isAuthenticated: false,
      isLoading: false,
      user: null,
      session: null,
      error: null,
    });

    if (supabaseClient) {
      try {
        await supabaseClient.auth.signOut({ scope: 'local' });
      } catch (error) {
        console.error('[AuthService] Supabase sign out error:', error);
      }
    }

    return { success: true };
  }

  async signInWithOAuth(provider: AuthProvider): Promise<PlatformResult<AuthSession>> {
    if (provider === 'demo') {
      return this.signInDevMode();
    }

    if (provider !== 'google' && provider !== 'github' && provider !== 'discord' && provider !== 'apple') {
      return {
        success: false,
        error: {
          code: 'INVALID_PROVIDER',
          message: `OAuth provider '${provider}' is not supported`,
          recoverable: false,
        },
      };
    }

    localStorage.removeItem(STORAGE_KEYS.SIGNED_OUT);

    if (!supabaseClient) {
      return {
        success: false,
        error: {
          code: 'NO_AUTH_CLIENT',
          message: 'OAuth not available - Supabase not configured',
          recoverable: false,
        },
      };
    }

    try {
      const appUrl = import.meta.env.VITE_APP_URL || window.location.origin;
      const redirectTo = `${appUrl}/auth/callback`;

      const { data, error } = await supabaseClient.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo,
          queryParams: provider === 'google' ? {
            prompt: 'select_account',
            access_type: 'offline',
          } : undefined,
        },
      });

      if (error) {
        return {
          success: false,
          error: createPlatformError(error),
        };
      }

      // OAuth flow initiated - actual session will come through listener
      // Return success with undefined data to indicate flow is pending
      // Callers should subscribe to auth state changes to get the session
      return { success: true, data: undefined };
    } catch (error) {
      return {
        success: false,
        error: createPlatformError(error),
      };
    }
  }

  // ============================================================================
  // Public API - Session Management
  // ============================================================================

  async refreshSession(): Promise<PlatformResult<AuthSession>> {
    if (!supabaseClient) {
      return {
        success: false,
        error: {
          code: 'NO_AUTH_CLIENT',
          message: 'Cannot refresh session - Supabase not configured',
          recoverable: false,
        },
      };
    }

    try {
      const { data, error } = await supabaseClient.auth.refreshSession();

      if (error) {
        return {
          success: false,
          error: createPlatformError(error),
        };
      }

      if (!data.session || !data.user) {
        return {
          success: false,
          error: {
            code: 'NO_SESSION',
            message: 'No session to refresh',
            recoverable: false,
          },
        };
      }

      const user = supabaseUserToPlatformUser(data.user);
      const session: AuthSession = {
        user,
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
        expiresAt: data.session.expires_at ? data.session.expires_at * 1000 : Date.now() + 3600000,
        provider: 'email',
      };

      if (data.session.access_token) {
        setAccessToken(data.session.access_token);
      }

      this.updateState({
        session,
        user,
      });
      this.syncIdentity(user);

      return { success: true, data: session };
    } catch (error) {
      return {
        success: false,
        error: createPlatformError(error),
      };
    }
  }

  getSession(): AuthSession | null {
    return this.state.session;
  }

  isSessionValid(): boolean {
    if (!this.state.session) return false;
    return this.state.session.expiresAt > Date.now();
  }

  getAccessToken(): string | null {
    return this.state.session?.accessToken || null;
  }

  // ============================================================================
  // Public API - Dev Mode
  // ============================================================================

  isDevModeAvailable(): boolean {
    return isDevModeAvailable();
  }

  async signInDevMode(): Promise<PlatformResult<AuthSession>> {
    if (!isDevModeAvailable()) {
      return {
        success: false,
        error: {
          code: 'DEV_MODE_UNAVAILABLE',
          message: 'Dev mode is not available in this environment',
          recoverable: false,
        },
      };
    }

    try {
      localStorage.removeItem(STORAGE_KEYS.SIGNED_OUT);

      const devUser: PlatformUser = {
        id: DEV_USER_PROFILE.id,
        email: DEV_USER_PROFILE.email,
        username: DEV_USER_PROFILE.username,
        role: DEV_USER_PROFILE.role,
        createdAt: new Date().toISOString(),
        avatarUrl: DEV_USER_PROFILE.avatarUrl,
        metadata: { isDevMode: true },
      };

      // Generate a secure session token for dev mode
      const devToken = generateDevSessionToken();

      const session: AuthSession = {
        user: devUser,
        accessToken: devToken,
        expiresAt: Date.now() + AUTH_CONFIG.DEV_SESSION_EXPIRY_MS,
        provider: 'demo',
      };

      localStorage.setItem(STORAGE_KEYS.DEV_MODE, 'true');
      localStorage.setItem(STORAGE_KEYS.DEV_USER, JSON.stringify(devUser));
      localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, devToken);
      setAccessToken(session.accessToken);

      this.updateState({
        isAuthenticated: true,
        isLoading: false,
        user: devUser,
        session,
        error: null,
      });
      this.syncIdentity(devUser);

      return { success: true, data: session };
    } catch (error) {
      return {
        success: false,
        error: createPlatformError(error),
      };
    }
  }

  // ============================================================================
  // Cleanup
  // ============================================================================

  /**
   * Clean up subscriptions and resources
   */
  dispose(): void {
    if (this.unsubscribeSupabase) {
      this.unsubscribeSupabase();
      this.unsubscribeSupabase = null;
    }
    this.subscribers.clear();
  }
}

// ============================================================================
// Singleton Export
// ============================================================================

let authServiceInstance: AuthService | null = null;

/**
 * Get the singleton AuthService instance
 */
export function getAuthService(): AuthService {
  if (!authServiceInstance) {
    authServiceInstance = new AuthService();
  }
  return authServiceInstance;
}

/**
 * Reset the auth service (primarily for testing)
 */
export function resetAuthService(): void {
  if (authServiceInstance) {
    authServiceInstance.dispose();
    authServiceInstance = null;
  }
}
