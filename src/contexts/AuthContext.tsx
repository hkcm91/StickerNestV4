/**
 * StickerNest v2 - Auth Context
 * Provides authentication state and methods throughout the app
 * Uses Supabase Auth directly (no backend API required)
 * Supports multiple OAuth providers and dev mode sign-in
 */

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { supabaseClient, isLocalDevMode } from '../services/supabaseClient';
import { getAccessToken, setAccessToken, clearAuthData, cacheUser, getCachedUser } from '../services/apiClient';
import { IdentityManager } from '../runtime/IdentityManager';
import { DEV_USER_PROFILE, isDevModeAvailable, isDevAdminEmail } from '../modules/auth/AuthProviders';
import { SupabaseProfileService } from '../services/social/SupabaseProfileService';
import type { User } from '@supabase/supabase-js';

export interface UserProfile {
  id: string;
  email: string;
  username: string;
  role: 'user' | 'admin';
  createdAt: string;
  avatarUrl?: string;
  isDevMode?: boolean;
}

interface AuthState {
  user: UserProfile | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

interface AuthError {
  message: string;
}

interface AuthContextValue extends AuthState {
  /** Alias for user - for component compatibility */
  profile: UserProfile | null;
  signIn: (email: string, password: string) => Promise<{ error: AuthError | null }>;
  signUp: (email: string, password: string, username?: string, inviteCode?: string) => Promise<{ error: AuthError | null }>;
  signOut: () => Promise<void>;
  signInWithOAuth: (provider: 'google' | 'github' | 'discord' | 'apple') => Promise<{ error: AuthError | null }>;
  signInAsDev: () => Promise<{ error: AuthError | null }>;
  refreshUser: () => Promise<void>;
  isLocalDevMode: boolean;
  isDevModeAvailable: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Convert Supabase user to UserProfile
 */
function supabaseUserToProfile(user: User): UserProfile {
  return {
    id: user.id,
    email: user.email || '',
    // Note: Don't use user_metadata.name here - it's the display name (e.g. "Kimber Maddox")
    // and contains spaces that break profile URLs. Use only proper username sources.
    username: user.user_metadata?.username || user.email?.split('@')[0] || 'user',
    role: 'user',
    createdAt: user.created_at,
    avatarUrl: user.user_metadata?.avatar_url,
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AuthState>({
    user: null,
    isLoading: true,
    isAuthenticated: false,
  });

  /**
   * Sync user state with IdentityManager
   */
  const syncIdentity = useCallback((user: UserProfile | null) => {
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
  }, []);

  // Initialize auth state
  useEffect(() => {
    console.log('[Auth] Initializing, isLocalDevMode:', isLocalDevMode);

    // Use Supabase session directly (no backend API needed)
    const initAuth = async () => {
      try {
        // Check if user explicitly signed out
        const wasSignedOut = localStorage.getItem('stickernest:signed_out') === 'true';

        // Check for stored dev user session first
        const isDevMode = localStorage.getItem('stickernest:dev-mode') === 'true';
        const storedDevUser = localStorage.getItem('stickernest:dev-user');

        if (isDevMode && storedDevUser && !wasSignedOut && isDevModeAvailable()) {
          try {
            const devUser = JSON.parse(storedDevUser) as UserProfile;
            console.log('[Auth] Restoring dev user session:', devUser.email);
            setState({
              user: devUser,
              isLoading: false,
              isAuthenticated: true,
            });
            syncIdentity(devUser);
            return;
          } catch (e) {
            console.error('[Auth] Failed to restore dev user:', e);
            localStorage.removeItem('stickernest:dev-mode');
            localStorage.removeItem('stickernest:dev-user');
          }
        }

        if (!supabaseClient) {
          console.log('[Auth] No Supabase client, using local dev mode');
          setState({
            user: null,
            isLoading: false,
            isAuthenticated: false,
          });
          syncIdentity(null);
          return;
        }

        // Get current Supabase session
        const { data: { session }, error } = await supabaseClient.auth.getSession();

        if (error) {
          console.error('[Auth] Error getting session:', error);
          clearAuthData();
          setState({
            user: null,
            isLoading: false,
            isAuthenticated: false,
          });
          syncIdentity(null);
          return;
        }

        if (session?.user && !wasSignedOut) {
          console.log('[Auth] Found existing Supabase session:', session.user.email);
          if (session.access_token) {
            setAccessToken(session.access_token);
          }
          const user = supabaseUserToProfile(session.user);
          setState({
            user,
            isLoading: false,
            isAuthenticated: true,
          });
          syncIdentity(user);

          // Ensure profile exists in database (creates one if missing)
          SupabaseProfileService.ensureProfile().catch(err => {
            console.warn('[Auth] Failed to ensure profile:', err);
          });
          return;
        }

        // No valid session or user signed out
        if (wasSignedOut && session) {
          // User wants to stay signed out, clear Supabase session
          await supabaseClient.auth.signOut({ scope: 'local' });
        }

        clearAuthData();
        setState({
          user: null,
          isLoading: false,
          isAuthenticated: false,
        });
        syncIdentity(null);
      } catch (err) {
        console.error('[Auth] Init error:', err);
        clearAuthData();
        setState({
          user: null,
          isLoading: false,
          isAuthenticated: false,
        });
        syncIdentity(null);
      }
    };

    initAuth();

    // Listen for Supabase auth state changes (for OAuth)
    if (supabaseClient) {
      const { data: { subscription } } = supabaseClient.auth.onAuthStateChange(
        async (event, session) => {
          console.log('[Auth] Supabase state change:', event, session?.user?.email || 'no user');

          // Handle OAuth sign-in events
          if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'INITIAL_SESSION') && session?.user) {
            // For INITIAL_SESSION (page refresh), check if user explicitly signed out
            if (event === 'INITIAL_SESSION') {
              const wasSignedOut = localStorage.getItem('stickernest:signed_out') === 'true';
              if (wasSignedOut) {
                console.log('[Auth] INITIAL_SESSION ignored - user previously signed out');
                // Clear the Supabase session since user wants to stay signed out
                supabaseClient?.auth.signOut({ scope: 'local' });
                return;
              }
            }

            // Set the access token for API client
            if (session.access_token) {
              setAccessToken(session.access_token);
            }

            // Check if we already have this user in state to avoid unnecessary updates
            const currentUser = getCachedUser();
            if (currentUser?.id === session.user.id) {
              console.log('[Auth] User already authenticated, skipping update');
              return;
            }

            console.log('[Auth] Updating state with Supabase user:', session.user.email, 'event:', event);
            // Clear signed out flag since user is now signed in
            localStorage.removeItem('stickernest:signed_out');
            const user = supabaseUserToProfile(session.user);
            setState({
              user,
              isLoading: false,
              isAuthenticated: true,
            });
            syncIdentity(user);

            // Ensure profile exists in database (creates one if missing)
            SupabaseProfileService.ensureProfile().catch(err => {
              console.warn('[Auth] Failed to ensure profile:', err);
            });
          } else if (event === 'SIGNED_OUT') {
            console.log('[Auth] Signed out event received');
            clearAuthData();
            setState({
              user: null,
              isLoading: false,
              isAuthenticated: false,
            });
            syncIdentity(null);
          }
        }
      );

      return () => {
        subscription.unsubscribe();
      };
    }
  }, [syncIdentity]);

  // Sign in with email/password using Supabase
  const signIn = useCallback(async (email: string, password: string) => {
    // Clear signed out flag
    localStorage.removeItem('stickernest:signed_out');

    if (!supabaseClient) {
      return { error: { message: 'Authentication not available - Supabase not configured' } };
    }

    try {
      const { data, error } = await supabaseClient.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        return { error: { message: error.message } };
      }

      if (!data.user) {
        return { error: { message: 'Login failed - no user returned' } };
      }

      if (data.session?.access_token) {
        setAccessToken(data.session.access_token);
      }

      const user = supabaseUserToProfile(data.user);
      setState({
        user,
        isLoading: false,
        isAuthenticated: true,
      });
      syncIdentity(user);

      return { error: null };
    } catch (err) {
      return { error: { message: err instanceof Error ? err.message : 'Login failed' } };
    }
  }, [syncIdentity]);

  // Sign up with email/password using Supabase
  const signUp = useCallback(async (
    email: string,
    password: string,
    username?: string,
    _inviteCode?: string // Not used with Supabase-only auth
  ) => {
    // Clear signed out flag
    localStorage.removeItem('stickernest:signed_out');

    if (!supabaseClient) {
      return { error: { message: 'Authentication not available - Supabase not configured' } };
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
        return { error: { message: error.message } };
      }

      if (!data.user) {
        return { error: { message: 'Registration failed - no user returned' } };
      }

      // Note: Supabase may require email confirmation before session is created
      if (data.session?.access_token) {
        setAccessToken(data.session.access_token);
        const user = supabaseUserToProfile(data.user);
        setState({
          user,
          isLoading: false,
          isAuthenticated: true,
        });
        syncIdentity(user);
      } else {
        // Email confirmation required - user is created but not authenticated yet
        console.log('[Auth] Sign up successful, email confirmation may be required');
      }

      return { error: null };
    } catch (err) {
      return { error: { message: err instanceof Error ? err.message : 'Registration failed' } };
    }
  }, [syncIdentity]);

  // Sign in with OAuth provider (Google, GitHub) using popup on desktop, redirect on mobile
  const signInWithOAuth = useCallback(async (provider: 'google' | 'github') => {
    console.log('[Auth] signInWithOAuth called for:', provider);
    console.log('[Auth] supabaseClient value:', supabaseClient);
    console.log('[Auth] isLocalDevMode:', isLocalDevMode);

    // Clear signed out flag
    localStorage.removeItem('stickernest:signed_out');

    if (!supabaseClient) {
      console.error('[Auth] supabaseClient is null - OAuth not available');
      console.error('[Auth] This should not happen if isLocalDevMode is false');
      return { error: { message: 'OAuth not available - Supabase not configured' } };
    }

    // Detect if user is on mobile device - mobile browsers have issues with OAuth popups
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
      (window.matchMedia && window.matchMedia('(max-width: 768px)').matches && 'ontouchstart' in window);

    console.log('[Auth] Starting OAuth flow for:', provider, 'isMobile:', isMobile);

    // Use VITE_APP_URL if set (for production), otherwise use current origin
    const appUrl = import.meta.env.VITE_APP_URL || window.location.origin;
    const redirectTo = `${appUrl}/auth/callback`;
    console.log('[Auth] OAuth redirectTo:', redirectTo);

    // On mobile, use redirect flow directly (popups don't work reliably)
    if (isMobile) {
      console.log('[Auth] Mobile detected, using redirect flow');
      const { data, error } = await supabaseClient.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo,
          skipBrowserRedirect: false, // Let Supabase handle the redirect
          queryParams: provider === 'google' ? {
            prompt: 'select_account',
            access_type: 'offline',
          } : undefined,
        },
      });

      if (error) {
        console.error('[Auth] OAuth error:', error);
        return { error: { message: error.message } };
      }

      // Supabase will handle the redirect, so we don't need to do anything else
      return { error: null };
    }

    // Desktop: Use popup flow for better UX (bypasses cached sessions)
    // Get the OAuth URL without redirecting
    const { data, error } = await supabaseClient.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo,
        skipBrowserRedirect: true,
        queryParams: provider === 'google' ? {
          prompt: 'select_account',
          access_type: 'offline',
        } : undefined,
      },
    });

    if (error) {
      console.error('[Auth] OAuth error:', error);
      return { error: { message: error.message } };
    }

    if (data?.url) {
      console.log('[Auth] Opening OAuth popup...');
      // Open in popup window - this bypasses cached Google sessions better
      const width = 500;
      const height = 600;
      const left = window.screenX + (window.outerWidth - width) / 2;
      const top = window.screenY + (window.outerHeight - height) / 2;

      // Set flag before opening popup - callback page will check this
      // (window.opener is unreliable due to COOP headers from OAuth providers)
      // Using localStorage since sessionStorage isn't shared between windows
      localStorage.setItem('stickernest:oauth-popup', Date.now().toString());

      const popup = window.open(
        data.url,
        'oauth-popup',
        `width=${width},height=${height},left=${left},top=${top},popup=yes`
      );

      // Check if popup was blocked
      if (!popup || popup.closed || typeof popup.closed === 'undefined') {
        console.warn('[Auth] Popup was blocked, falling back to redirect');
        // Clear popup flag since we're using redirect flow instead
        localStorage.removeItem('stickernest:oauth-popup');
        // Fallback to redirect flow silently (no alert)
        window.location.href = data.url;
        return { error: null };
      }

      console.log('[Auth] Popup opened, polling for completion...');

      // Poll for OAuth completion flag (set by popup) or popup.closed
      // Note: popup.closed may be blocked by COOP, so we also check localStorage
      let attempts = 0;
      const maxAttempts = 600; // 5 minutes max
      const pollTimer = setInterval(async () => {
        attempts++;
        if (attempts > maxAttempts) {
          console.warn('[Auth] Popup polling timeout');
          clearInterval(pollTimer);
          localStorage.removeItem('stickernest:oauth-complete');
          return;
        }

        // Check for completion flag (more reliable than popup.closed due to COOP)
        const completionFlag = localStorage.getItem('stickernest:oauth-complete');
        const isComplete = completionFlag && (Date.now() - parseInt(completionFlag, 10)) < 60000;

        // Debug logging every 10 attempts
        if (attempts % 10 === 0) {
          console.log('[Auth] Polling status:', { attempts, completionFlag, isComplete });
        }


        if (isComplete) {
          clearInterval(pollTimer);
          localStorage.removeItem('stickernest:oauth-complete');
          console.log('[Auth] OAuth complete detected, checking for session...');

          if (!supabaseClient) return;

          // First, check for session tokens passed from the popup
          const storedSession = localStorage.getItem('stickernest:oauth-session');
          if (storedSession) {
            try {
              const { access_token, refresh_token } = JSON.parse(storedSession);
              localStorage.removeItem('stickernest:oauth-session');
              console.log('[Auth] Found stored session tokens, setting session...');

              // Use setSession to establish the session in this window's Supabase client
              const { data, error } = await supabaseClient.auth.setSession({
                access_token,
                refresh_token,
              });

              if (data?.session?.user && !error) {
                console.log('[Auth] Session established via stored tokens!', data.session.user.email);
                if (data.session.access_token) {
                  setAccessToken(data.session.access_token);
                }
                const user = supabaseUserToProfile(data.session.user);
                setState({
                  user,
                  isLoading: false,
                  isAuthenticated: true,
                });
                syncIdentity(user);
                return;
              } else if (error) {
                console.error('[Auth] Failed to set session from stored tokens:', error);
              }
            } catch (e) {
              console.error('[Auth] Failed to parse stored session:', e);
              localStorage.removeItem('stickernest:oauth-session');
            }
          }

          // Fallback: Try to get session from localStorage (may work if timing is right)
          const { data: sessionData } = await supabaseClient.auth.getSession();
          if (sessionData?.session?.user) {
            console.log('[Auth] Session found via getSession!', sessionData.session.user.email);
            if (sessionData.session.access_token) {
              setAccessToken(sessionData.session.access_token);
            }
            const user = supabaseUserToProfile(sessionData.session.user);
            setState({
              user,
              isLoading: false,
              isAuthenticated: true,
            });
            syncIdentity(user);
            return;
          }

          console.warn('[Auth] No session found after OAuth completion');
        }
      }, 500);
    }

    return { error: null };
  }, [syncIdentity]);

  // Sign out using Supabase
  const signOut = useCallback(async () => {
    console.log('[Auth] Starting sign out...');

    // Set signed out flag to prevent auto-login on INITIAL_SESSION
    localStorage.setItem('stickernest:signed_out', 'true');

    // Clear dev mode data
    localStorage.removeItem('stickernest:dev-mode');
    localStorage.removeItem('stickernest:dev-user');

    // Clear auth data FIRST to prevent any race conditions
    clearAuthData();
    syncIdentity(null);

    // Update state immediately
    setState({
      user: null,
      isLoading: false,
      isAuthenticated: false,
    });

    // Sign out of Supabase
    if (supabaseClient) {
      try {
        await supabaseClient.auth.signOut({ scope: 'local' });
        console.log('[Auth] Supabase sign out complete');
      } catch (err) {
        console.error('[Auth] Supabase logout error:', err);
      }
    }

    // Clear auth data again to be safe
    clearAuthData();
    console.log('[Auth] Sign out complete');
  }, [syncIdentity]);

  // Refresh user data from Supabase session
  const refreshUser = useCallback(async () => {
    if (!supabaseClient) return;

    try {
      const { data: { session }, error } = await supabaseClient.auth.getSession();

      if (error) {
        console.error('[Auth] Refresh user error:', error);
        return;
      }

      if (session?.user) {
        if (session.access_token) {
          setAccessToken(session.access_token);
        }
        const user = supabaseUserToProfile(session.user);
        setState(prev => ({
          ...prev,
          user,
        }));
        syncIdentity(user);
      }
    } catch (err) {
      console.error('[Auth] Refresh user error:', err);
    }
  }, [syncIdentity]);

  // Sign in as dev/admin user (bypasses Supabase auth)
  const signInAsDev = useCallback(async () => {
    console.log('[Auth] signInAsDev called');

    if (!isDevModeAvailable()) {
      console.warn('[Auth] Dev mode sign-in is not available in this environment');
      return { error: { message: 'Dev mode is not available' } };
    }

    try {
      // Clear signed out flag
      localStorage.removeItem('stickernest:signed_out');

      // Create dev user profile
      const devUser: UserProfile = {
        id: DEV_USER_PROFILE.id,
        email: DEV_USER_PROFILE.email,
        username: DEV_USER_PROFILE.username,
        role: DEV_USER_PROFILE.role,
        createdAt: new Date().toISOString(),
        avatarUrl: DEV_USER_PROFILE.avatarUrl,
        isDevMode: true,
      };

      console.log('[Auth] Signing in as dev user:', devUser.email);

      // Store dev mode flag
      localStorage.setItem('stickernest:dev-mode', 'true');
      localStorage.setItem('stickernest:dev-user', JSON.stringify(devUser));

      // Update state
      setState({
        user: devUser,
        isLoading: false,
        isAuthenticated: true,
      });
      setAccessToken('stickernest-dev-token-bypass');
      syncIdentity(devUser);

      return { error: null };
    } catch (err) {
      console.error('[Auth] Dev sign-in error:', err);
      return { error: { message: err instanceof Error ? err.message : 'Dev sign-in failed' } };
    }
  }, [syncIdentity]);

  const value: AuthContextValue = useMemo(() => ({
    ...state,
    profile: state.user, // Alias for compatibility
    signIn,
    signUp,
    signOut,
    signInWithOAuth,
    signInAsDev,
    refreshUser,
    isLocalDevMode,
    isDevModeAvailable: isDevModeAvailable(),
  }), [state, signIn, signUp, signOut, signInWithOAuth, signInAsDev, refreshUser, isLocalDevMode]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

// Alias for useAuth - used by ContentVault components
export const useAuthContext = useAuth;

// Legacy compatibility - getCurrentUser function for existing code
export const getCurrentUser = (): UserProfile | null => {
  // Try to get from localStorage cache
  try {
    const cached = localStorage.getItem('stickernest:current-user');
    if (cached) {
      return JSON.parse(cached);
    }
  } catch {
    // Ignore parse errors
  }
  return null;
};
