/**
 * StickerNest v4 - Marketplace Auth Page
 *
 * Marketplace-specific login/signup for accessing library.
 */

import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { MarketplaceLayout } from '../../components/marketplace/layout';
import { useAuth } from '../../contexts/AuthContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

// ==================
// Styles
// ==================

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '60vh',
    padding: '40px 20px',
  },
  card: {
    width: '100%',
    maxWidth: 420,
    background: 'rgba(255, 255, 255, 0.03)',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: 20,
    padding: 40,
  },
  header: {
    textAlign: 'center',
    marginBottom: 32,
  },
  logo: {
    fontSize: 40,
    marginBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 700,
    color: '#fff',
    margin: 0,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748b',
    margin: 0,
  },
  tabs: {
    display: 'flex',
    gap: 4,
    marginBottom: 24,
    background: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 10,
    padding: 4,
  },
  tab: {
    flex: 1,
    padding: '10px 16px',
    background: 'transparent',
    border: 'none',
    borderRadius: 8,
    color: '#64748b',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'background 0.2s, color 0.2s',
  },
  tabActive: {
    background: 'rgba(139, 92, 246, 0.2)',
    color: '#fff',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: 500,
    color: '#94a3b8',
  },
  input: {
    padding: '12px 14px',
    background: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: 10,
    color: '#fff',
    fontSize: 14,
    outline: 'none',
    transition: 'border-color 0.2s',
  },
  submitButton: {
    marginTop: 8,
    padding: '14px 20px',
    background: 'linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)',
    border: 'none',
    borderRadius: 10,
    color: '#fff',
    fontSize: 15,
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'transform 0.2s, box-shadow 0.2s',
  },
  submitButtonDisabled: {
    opacity: 0.6,
    cursor: 'not-allowed',
  },
  divider: {
    display: 'flex',
    alignItems: 'center',
    gap: 16,
    margin: '24px 0',
    color: '#64748b',
    fontSize: 13,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    background: 'rgba(255, 255, 255, 0.1)',
  },
  socialButtons: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
  },
  socialButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: '12px 20px',
    background: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: 10,
    color: '#fff',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'background 0.2s',
  },
  socialIcon: {
    fontSize: 18,
  },
  footer: {
    marginTop: 24,
    textAlign: 'center',
    fontSize: 13,
    color: '#64748b',
  },
  footerLink: {
    color: '#8b5cf6',
    textDecoration: 'none',
    fontWeight: 500,
  },
  error: {
    padding: 12,
    background: 'rgba(239, 68, 68, 0.1)',
    border: '1px solid rgba(239, 68, 68, 0.2)',
    borderRadius: 8,
    color: '#ef4444',
    fontSize: 13,
    textAlign: 'center',
  },
  terms: {
    marginTop: 16,
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 1.6,
  },
  termsLink: {
    color: '#94a3b8',
    textDecoration: 'underline',
  },
};

// ==================
// Component
// ==================

type AuthMode = 'login' | 'signup';

export const MarketplaceAuthPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn, signUp } = useAuth();

  const [mode, setMode] = useState<AuthMode>(
    location.pathname.includes('signup') ? 'signup' : 'login'
  );

  // SEO - dynamic title based on mode
  useDocumentTitle(mode === 'login' ? 'Sign In' : 'Sign Up');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const returnTo = new URLSearchParams(location.search).get('returnTo') || '/store/library';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      if (mode === 'login') {
        const { error } = await signIn(email, password);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await signUp(email, password, name);
        if (error) throw new Error(error.message);
      }
      navigate(returnTo);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSocialLogin = async (provider: 'google' | 'github') => {
    setError(null);
    // Social auth would be implemented here
    console.log('Social login with:', provider);
  };

  return (
    <MarketplaceLayout>
      <div style={styles.container}>
        <div style={styles.card}>
          {/* Header */}
          <div style={styles.header}>
            <div style={styles.logo}>🧩</div>
            <h1 style={styles.title}>
              {mode === 'login' ? 'Welcome back' : 'Create account'}
            </h1>
            <p style={styles.subtitle}>
              {mode === 'login'
                ? 'Sign in to access your widget library'
                : 'Get started with StickerNest widgets'}
            </p>
          </div>

          {/* Mode Tabs */}
          <div style={styles.tabs}>
            <button
              style={{
                ...styles.tab,
                ...(mode === 'login' ? styles.tabActive : {}),
              }}
              onClick={() => setMode('login')}
            >
              Sign In
            </button>
            <button
              style={{
                ...styles.tab,
                ...(mode === 'signup' ? styles.tabActive : {}),
              }}
              onClick={() => setMode('signup')}
            >
              Sign Up
            </button>
          </div>

          {/* Error */}
          {error && <div style={styles.error}>{error}</div>}

          {/* Form */}
          <form style={styles.form} onSubmit={handleSubmit}>
            {mode === 'signup' && (
              <div style={styles.field}>
                <label style={styles.label}>Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  style={styles.input}
                  required
                />
              </div>
            )}

            <div style={styles.field}>
              <label style={styles.label}>Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                style={styles.input}
                required
              />
            </div>

            <div style={styles.field}>
              <label style={styles.label}>Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                style={styles.input}
                minLength={8}
                required
              />
            </div>

            <button
              type="submit"
              style={{
                ...styles.submitButton,
                ...(isLoading ? styles.submitButtonDisabled : {}),
              }}
              disabled={isLoading}
            >
              {isLoading
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
            </button>
          </form>

          {/* Divider */}
          <div style={styles.divider}>
            <div style={styles.dividerLine} />
            <span>or continue with</span>
            <div style={styles.dividerLine} />
          </div>

          {/* Social Buttons */}
          <div style={styles.socialButtons}>
            <button
              style={styles.socialButton}
              onClick={() => handleSocialLogin('google')}
            >
              <span style={styles.socialIcon}>🔵</span>
              Continue with Google
            </button>
            <button
              style={styles.socialButton}
              onClick={() => handleSocialLogin('github')}
            >
              <span style={styles.socialIcon}>⚫</span>
              Continue with GitHub
            </button>
          </div>

          {/* Terms (signup only) */}
          {mode === 'signup' && (
            <p style={styles.terms}>
              By creating an account, you agree to our{' '}
              <a href="/terms" style={styles.termsLink}>Terms of Service</a>
              {' '}and{' '}
              <a href="/privacy" style={styles.termsLink}>Privacy Policy</a>.
            </p>
          )}

          {/* Footer */}
          <div style={styles.footer}>
            {mode === 'login' ? (
              <>
                Don't have an account?{' '}
                <button
                  onClick={() => setMode('signup')}
                  style={{ ...styles.footerLink, background: 'none', border: 'none', cursor: 'pointer' }}
                >
                  Sign up
                </button>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <button
                  onClick={() => setMode('login')}
                  style={{ ...styles.footerLink, background: 'none', border: 'none', cursor: 'pointer' }}
                >
                  Sign in
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </MarketplaceLayout>
  );
};

export default MarketplaceAuthPage;
