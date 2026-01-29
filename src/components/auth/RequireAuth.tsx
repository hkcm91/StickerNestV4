/**
 * RequireAuth - Route guard component for protected routes
 *
 * Redirects unauthenticated users to the login page.
 * Preserves the intended destination so users can be redirected back after login.
 */

import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

interface RequireAuthProps {
  children: React.ReactNode;
  /** If true, allows dev mode users to bypass auth (default: true) */
  allowDevMode?: boolean;
  /** Custom redirect path (default: /login) */
  redirectTo?: string;
}

export const RequireAuth: React.FC<RequireAuthProps> = ({
  children,
  allowDevMode = true,
  redirectTo = '/login',
}) => {
  const { isAuthenticated, isLoading, isLocalDevMode, user } = useAuth();
  const location = useLocation();

  // Debug logging for auth state
  console.log('[RequireAuth] Auth state:', {
    isLoading,
    isAuthenticated,
    isLocalDevMode,
    hasUser: !!user,
    path: location.pathname,
  });

  // Show nothing while checking auth state
  if (isLoading) {
    return (
      <div style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--sn-bg-primary, #0f0f19)',
      }}>
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 16,
        }}>
          <div style={{
            width: 48,
            height: 48,
            border: '3px solid rgba(139, 92, 246, 0.2)',
            borderTopColor: 'var(--sn-accent-primary, #8b5cf6)',
            borderRadius: '50%',
            animation: 'spin 1s linear infinite',
          }} />
          <span style={{ color: 'var(--sn-text-secondary, #94a3b8)', fontSize: 14 }}>
            Checking authentication...
          </span>
          <style>{`
            @keyframes spin {
              to { transform: rotate(360deg); }
            }
          `}</style>
        </div>
      </div>
    );
  }

  // Allow dev mode users if enabled
  if (allowDevMode && isLocalDevMode) {
    return <>{children}</>;
  }

  // Redirect to login if not authenticated
  if (!isAuthenticated) {
    // Save the intended destination
    const from = location.pathname + location.search;
    console.log('[RequireAuth] User not authenticated, redirecting to login. Intended path:', from);

    return (
      <Navigate
        to={redirectTo}
        state={{ from }}
        replace
      />
    );
  }

  // User is authenticated, render children
  return <>{children}</>;
};

export default RequireAuth;
