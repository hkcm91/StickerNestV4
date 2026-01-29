/**
 * StickerNest v2 - Auth Callback Page
 * Handles OAuth redirect callbacks from Supabase Auth
 */

import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabaseClient } from '../services/supabaseClient';
import { useAuth } from '../contexts/AuthContext';
import { SNIcon } from '../shared-ui/SNIcon';

const AuthCallbackPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [status, setStatus] = useState<'processing' | 'success' | 'error'>('processing');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sessionEstablished, setSessionEstablished] = useState(false);

  // Effect to navigate after auth state has propagated
  // This prevents race condition where RequireAuth redirects to login
  // before AuthContext has processed the new session
  useEffect(() => {
    if (sessionEstablished && !authLoading && isAuthenticated) {
      console.log('[AuthCallback] Auth state propagated, navigating to profile...');
      navigate('/profile', { replace: true });
    }
  }, [sessionEstablished, authLoading, isAuthenticated, navigate]);

  // Timeout fallback - if auth state doesn't propagate within 5 seconds, navigate anyway
  // The session is already established in Supabase, so subsequent page loads should work
  useEffect(() => {
    if (sessionEstablished) {
      const timeout = setTimeout(() => {
        console.log('[AuthCallback] Timeout fallback - navigating despite auth state');
        navigate('/profile', { replace: true });
      }, 5000);
      return () => clearTimeout(timeout);
    }
  }, [sessionEstablished, navigate]);

  // Helper to signal parent window and close popup
  const signalSuccessAndClose = (session?: { access_token: string; refresh_token: string }) => {
    // Store session tokens for parent window to use
    // This is necessary because Supabase's in-memory cache in the parent window
    // won't automatically see the session stored in localStorage by the popup
    if (session) {
      localStorage.setItem('stickernest:oauth-session', JSON.stringify({
        access_token: session.access_token,
        refresh_token: session.refresh_token,
      }));
      console.log('[AuthCallback] Stored session tokens for parent window');
    }

    // Set completion flag so parent window knows auth succeeded
    localStorage.setItem('stickernest:oauth-complete', Date.now().toString());
    console.log('[AuthCallback] Set oauth-complete flag, closing popup');
    // Small delay to ensure localStorage is synced before closing
    setTimeout(() => {
      window.close();
    }, 100);
  };

  useEffect(() => {
    const handleCallback = async () => {
      // Check if we're in a popup window (opened by OAuth flow)
      // Note: window.opener is unreliable due to COOP headers from OAuth providers
      // Use localStorage flag set by parent window before opening popup
      const popupFlag = localStorage.getItem('stickernest:oauth-popup');
      // Consider it a popup if flag exists and was set within the last 5 minutes
      const isRecentPopup = popupFlag && (Date.now() - parseInt(popupFlag, 10)) < 5 * 60 * 1000;
      const isPopup = isRecentPopup || window.opener !== null;

      // Clear the flag immediately to prevent issues on page refresh
      if (popupFlag) {
        localStorage.removeItem('stickernest:oauth-popup');
      }

      console.log('[AuthCallback] isPopup:', isPopup, 'popupFlag:', popupFlag, 'window.opener:', !!window.opener);

      // Detect if we were incorrectly redirected to localhost (Supabase misconfiguration)
      if (window.location.hostname === 'localhost' && !import.meta.env.DEV) {
        console.error('[AuthCallback] Detected redirect to localhost in production - Supabase Site URL misconfiguration');
        setStatus('error');
        setErrorMessage(
          'OAuth redirect error: Your Supabase project\'s Site URL is set to localhost. ' +
          'Please update it in Supabase Dashboard > Project Settings > Authentication.'
        );
        return;
      }

      if (!supabaseClient) {
        if (isPopup) {
          window.close();
        } else {
          // No Supabase client - redirect to home (dev mode)
          navigate('/', { replace: true });
        }
        return;
      }

      try {
        // Check for authorization code in URL (PKCE flow)
        const params = new URLSearchParams(window.location.search);
        const code = params.get('code');
        const errorParam = params.get('error');
        const errorDescription = params.get('error_description');

        // Handle OAuth errors
        if (errorParam) {
          console.error('[AuthCallback] OAuth error:', errorParam, errorDescription);
          setStatus('error');
          setErrorMessage(errorDescription || errorParam);
          setTimeout(() => {
            if (isPopup) {
              window.close();
            } else {
              navigate('/login', { replace: true });
            }
          }, 2000);
          return;
        }

        // Exchange auth code for session (PKCE flow)
        if (code) {
          console.log('[AuthCallback] Exchanging auth code for session...');
          const { data, error } = await supabaseClient.auth.exchangeCodeForSession(code);

          if (error) {
            console.error('[AuthCallback] Code exchange error:', error);
            setStatus('error');
            setErrorMessage(error.message);
            setTimeout(() => {
              if (isPopup) {
                window.close();
              } else {
                navigate('/login', { replace: true });
              }
            }, 2000);
            return;
          }

          if (data.session) {
            console.log('[AuthCallback] Session established successfully');
            if (isPopup) {
              // Signal parent window and close popup, passing session tokens
              setStatus('success');
              signalSuccessAndClose(data.session);
            } else {
              // Set flag and wait for auth state to propagate before navigating
              // This prevents race condition with RequireAuth
              setStatus('success');
              setSessionEstablished(true);
            }
            return;
          }
        }

        // Fallback: check for existing session (implicit flow or already authenticated)
        const { data: { session }, error } = await supabaseClient.auth.getSession();

        if (error) {
          console.error('[AuthCallback] Session error:', error);
          setStatus('error');
          setErrorMessage(error.message);
          setTimeout(() => {
            if (isPopup) {
              window.close();
            } else {
              navigate('/login', { replace: true });
            }
          }, 2000);
          return;
        }

        if (session) {
          console.log('[AuthCallback] Session found');
          if (isPopup) {
            setStatus('success');
            signalSuccessAndClose(session);
          } else {
            // Set flag and wait for auth state to propagate before navigating
            setStatus('success');
            setSessionEstablished(true);
          }
        } else {
          // No session and no code - something went wrong
          console.warn('[AuthCallback] No session or code found');
          setTimeout(() => {
            if (isPopup) {
              window.close();
            } else {
              navigate('/login', { replace: true });
            }
          }, 1000);
        }
      } catch (err) {
        console.error('[AuthCallback] Error:', err);
        setStatus('error');
        setErrorMessage(err instanceof Error ? err.message : 'Authentication failed');
        setTimeout(() => {
          if (isPopup) {
            window.close();
          } else {
            navigate('/login', { replace: true });
          }
        }, 2000);
      }
    };

    handleCallback();
  }, [navigate]);

  return (
    <div style={styles.container}>
      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
      <div style={styles.card}>
        {status === 'processing' ? (
          <>
            <div style={styles.spinner} />
            <h2 style={styles.title}>Completing sign in...</h2>
            <p style={styles.subtitle}>Please wait while we authenticate your account</p>
          </>
        ) : status === 'success' ? (
          <>
            <div style={styles.successIcon}>
              <SNIcon name="check" size="xl" />
            </div>
            <h2 style={styles.title}>Signed in!</h2>
            <p style={styles.subtitle}>
              {sessionEstablished ? 'Redirecting to your profile...' : 'Closing this window...'}
            </p>
          </>
        ) : (
          <>
            <div style={styles.errorIcon}>
              <SNIcon name="warning" size="xl" />
            </div>
            <h2 style={styles.title}>Authentication Failed</h2>
            <p style={styles.errorMessage}>{errorMessage}</p>
            <p style={styles.subtitle}>Redirecting to login page...</p>
          </>
        )}
      </div>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'linear-gradient(135deg, #0f0f19 0%, #1a1a2e 50%, #16213e 100%)',
    padding: 20,
  },
  card: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 16,
    padding: 40,
    background: 'rgba(30, 30, 46, 0.8)',
    backdropFilter: 'blur(20px)',
    borderRadius: 16,
    border: '1px solid rgba(139, 92, 246, 0.2)',
    boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
    textAlign: 'center',
    maxWidth: 400,
  },
  spinner: {
    width: 48,
    height: 48,
    border: '3px solid rgba(139, 92, 246, 0.2)',
    borderTopColor: '#8b5cf6',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
  title: {
    fontSize: 20,
    fontWeight: 600,
    color: '#f1f5f9',
    margin: 0,
  },
  subtitle: {
    fontSize: 14,
    color: '#94a3b8',
    margin: 0,
  },
  successIcon: {
    width: 64,
    height: 64,
    background: 'rgba(34, 197, 94, 0.1)',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#22c55e',
  },
  errorIcon: {
    width: 64,
    height: 64,
    background: 'rgba(239, 68, 68, 0.1)',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#f87171',
  },
  errorMessage: {
    fontSize: 14,
    color: '#f87171',
    margin: 0,
    padding: '8px 16px',
    background: 'rgba(239, 68, 68, 0.1)',
    borderRadius: 8,
    border: '1px solid rgba(239, 68, 68, 0.2)',
  },
};

export default AuthCallbackPage;
