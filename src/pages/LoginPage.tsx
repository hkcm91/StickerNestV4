/**
 * StickerNest v2 - Login Page
 * Standalone login page with email/password and OAuth options
 * Supports multiple providers and dev mode sign-in
 * Full theme support via CSS variables
 */

import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useThemeStore } from '../state/useThemeStore';
import { SNIcon } from '../shared-ui/SNIcon';
import { SNButton } from '../shared-ui/SNButton';
import { ThemedAppBackground } from '../components/ThemedAppBackground';
import {
  GoogleIcon,
  GitHubIcon,
  DevIcon,
  DEV_USER_EMAIL,
  isDevModeAvailable,
} from '../modules/auth/AuthProviders';

const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { signIn, signInWithOAuth, signInAsDev, isAuthenticated, isLocalDevMode, isLoading } = useAuth();
  const currentTheme = useThemeStore((s) => s.currentTheme);
  const hasParallaxBackground = currentTheme?.appBackground?.type === 'parallax';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showDevMode, setShowDevMode] = useState(false);

  const returnTo = searchParams.get('returnTo') || '/gallery';
  const devModeAvailable = isDevModeAvailable();

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      navigate(returnTo, { replace: true });
    }
  }, [isAuthenticated, isLoading, navigate, returnTo]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { error } = await signIn(email, password);
      if (error) { setError(error.message); } else { navigate(returnTo, { replace: true }); }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally { setLoading(false); }
  };

  const handleOAuthSignIn = async (provider: 'google' | 'github' | 'discord' | 'apple') => {
    setError(null);
    setLoading(true);
    try {
      const { error } = await signInWithOAuth(provider);
      if (error) { setError(error.message); }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally { setLoading(false); }
  };

  const handleDevSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      const { error } = await signInAsDev();
      if (error) {
        setError(error.message);
      } else {
        navigate(returnTo, { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div style={styles.container}>
        {hasParallaxBackground && <ThemedAppBackground />}
        <div style={styles.loadingSpinner} />
      </div>
    );
  }

  return (
    <div style={{ ...styles.container, background: hasParallaxBackground ? 'transparent' : styles.container.background }}>
      {hasParallaxBackground && <ThemedAppBackground />}

      <div style={styles.card}>
        {/* Logo and Header */}
        <div style={styles.header}>
          <Link to="/" style={styles.logoLink}>
            <div style={styles.logoIcon}><SNIcon name="sticker" size="xl" /></div>
            <span style={styles.logoText}>StickerNest</span>
          </Link>
        </div>

        <h1 style={styles.title}>Welcome back</h1>
        <p style={styles.subtitle}>Sign in to your account</p>

        {/* Local dev mode notice */}
        {isLocalDevMode && (
          <div style={styles.devNotice}>
            <SNIcon name="info" size="sm" />
            <span>Local Dev Mode - Authentication simulated</span>
          </div>
        )}

        {/* Dev Mode Toggle */}
        {devModeAvailable && (
          <div style={styles.modeToggle}>
            <button
              onClick={() => setShowDevMode(false)}
              style={{
                ...styles.modeToggleButton,
                ...(showDevMode ? {} : styles.modeToggleButtonActive),
              }}
            >
              <SNIcon name="user" size="xs" />
              User
            </button>
            <button
              onClick={() => setShowDevMode(true)}
              style={{
                ...styles.modeToggleButton,
                ...(showDevMode ? styles.modeToggleButtonActive : {}),
              }}
            >
              <DevIcon size={14} />
              Dev
            </button>
          </div>
        )}

        {/* Dev Mode Sign In */}
        {showDevMode && devModeAvailable && (
          <div style={styles.devModeSection}>
            <div style={styles.devModeInfo}>
              <DevIcon size={20} />
              <div>
                <strong>Developer Sign-In</strong>
                <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--sn-text-secondary)' }}>
                  Sign in as admin: {DEV_USER_EMAIL}
                </p>
              </div>
            </div>
            <SNButton
              variant="primary"
              size="lg"
              onClick={handleDevSignIn}
              disabled={loading}
              style={{ width: '100%', background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)' }}
            >
              {loading ? 'Signing in...' : 'Sign in as Dev Admin'}
            </SNButton>
          </div>
        )}

        {/* OAuth Buttons - Keep brand colors for Google/GitHub */}
        {!isLocalDevMode && !showDevMode && (
          <>
            <div style={styles.oauthButtons}>
              <button onClick={() => handleOAuthSignIn('google')} disabled={loading} style={styles.oauthButton}>
                <GoogleIcon size={18} />
                Continue with Google
              </button>
              <button onClick={() => handleOAuthSignIn('github')} disabled={loading} style={{ ...styles.oauthButton, ...styles.githubButton }}>
                <GitHubIcon size={18} />
                Continue with GitHub
              </button>
            </div>
            <div style={styles.divider}><span>or</span></div>
          </>
        )}

        {/* Email/Password Form */}
        {!showDevMode && <form onSubmit={handleSubmit} style={styles.form}>
          {error && (
            <div style={styles.error}>
              <SNIcon name="warning" size="sm" />
              <span>{error}</span>
            </div>
          )}

          <div style={styles.inputGroup}>
            <label style={styles.label}>Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required disabled={loading} style={styles.input} />
          </div>

          <div style={styles.inputGroup}>
            <div style={styles.labelRow}>
              <label style={styles.label}>Password</label>
              <Link to="/forgot-password" style={styles.forgotLink}>Forgot password?</Link>
            </div>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" required disabled={loading} style={styles.input} />
          </div>

          <SNButton type="submit" variant="primary" size="lg" disabled={loading} style={{ width: '100%', marginTop: 8 }}>
            {loading ? 'Signing in...' : 'Sign in'}
          </SNButton>
        </form>}

        {/* Show error for dev mode */}
        {showDevMode && error && (
          <div style={styles.error}>
            <SNIcon name="warning" size="sm" />
            <span>{error}</span>
          </div>
        )}

        <p style={styles.footer}>
          Don't have an account?{' '}<Link to="/signup" style={styles.link}>Sign up</Link>
        </p>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
};

// ============================================================================
// STYLES - Using CSS Variables
// ============================================================================

const styles: Record<string, React.CSSProperties> = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'var(--sn-bg-gradient)',
    padding: 20,
    position: 'relative',
  },
  card: {
    width: '100%',
    maxWidth: 400,
    background: 'var(--sn-glass-card-bg)',
    backdropFilter: 'blur(var(--sn-glass-blur-lg, 20px))',
    WebkitBackdropFilter: 'blur(var(--sn-glass-blur-lg, 20px))',
    borderRadius: 'var(--sn-radius-xl)',
    border: '1px solid var(--sn-accent-primary-20)',
    padding: 32,
    boxShadow: 'var(--sn-glass-card-shadow)',
    position: 'relative',
    zIndex: 10,
  },
  header: { textAlign: 'center', marginBottom: 24 },
  logoLink: { display: 'inline-flex', alignItems: 'center', gap: 8, textDecoration: 'none', color: 'inherit' },
  logoIcon: {
    width: 40, height: 40,
    background: 'var(--sn-accent-gradient)',
    borderRadius: 'var(--sn-radius-lg)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  logoText: { fontSize: 20, fontWeight: 700, color: 'var(--sn-text-primary)' },
  title: { fontSize: 24, fontWeight: 700, color: 'var(--sn-text-primary)', margin: '0 0 8px', textAlign: 'center' },
  subtitle: { fontSize: 14, color: 'var(--sn-text-secondary)', margin: '0 0 24px', textAlign: 'center' },
  devNotice: {
    display: 'flex', alignItems: 'center', gap: 8,
    padding: '12px 16px',
    background: 'var(--sn-info-bg)',
    borderRadius: 'var(--sn-radius-md)',
    border: '1px solid rgba(59, 130, 246, 0.2)',
    marginBottom: 20, fontSize: 13, color: 'var(--sn-info)',
  },
  modeToggle: {
    display: 'flex',
    background: 'var(--sn-glass-bg)',
    borderRadius: 'var(--sn-radius-md)',
    padding: 4,
    marginBottom: 20,
    border: '1px solid var(--sn-accent-primary-20)',
  },
  modeToggleButton: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: '10px 16px',
    background: 'transparent',
    border: 'none',
    borderRadius: 'var(--sn-radius-sm)',
    color: 'var(--sn-text-secondary)',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  modeToggleButtonActive: {
    background: 'var(--sn-accent-gradient)',
    color: '#fff',
  },
  devModeSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
    padding: 20,
    background: 'rgba(34, 197, 94, 0.05)',
    borderRadius: 'var(--sn-radius-md)',
    border: '1px solid rgba(34, 197, 94, 0.2)',
    marginBottom: 20,
  },
  devModeInfo: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: 12,
    color: '#22c55e',
  },
  oauthButtons: { display: 'flex', flexDirection: 'column', gap: 12 },
  oauthButton: {
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
    width: '100%', padding: '12px 16px',
    background: '#ffffff',
    border: '1px solid var(--sn-glass-border)',
    borderRadius: 'var(--sn-radius-md)',
    color: '#333',
    fontSize: 14, fontWeight: 500, cursor: 'pointer',
    transition: 'var(--sn-transition-fast, all 0.15s ease)',
  },
  githubButton: {
    background: '#24292e',
    color: '#fff',
    border: 'none',
  },
  divider: {
    display: 'flex', alignItems: 'center', gap: 16,
    margin: '24px 0', color: 'var(--sn-text-muted)', fontSize: 13,
  },
  form: { display: 'flex', flexDirection: 'column', gap: 16 },
  inputGroup: { display: 'flex', flexDirection: 'column', gap: 6 },
  labelRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontSize: 13, fontWeight: 500, color: 'var(--sn-text-secondary)' },
  forgotLink: { fontSize: 13, color: 'var(--sn-accent-primary)', textDecoration: 'none' },
  input: {
    width: '100%', padding: '12px 14px',
    background: 'var(--sn-glass-bg)',
    border: '1px solid var(--sn-accent-primary-20)',
    borderRadius: 'var(--sn-radius-md)',
    color: 'var(--sn-text-primary)',
    fontSize: 14, outline: 'none',
    transition: 'border-color 0.2s ease',
    boxSizing: 'border-box',
  },
  error: {
    display: 'flex', alignItems: 'center', gap: 8,
    padding: '12px 16px',
    background: 'var(--sn-error-bg)',
    borderRadius: 'var(--sn-radius-md)',
    border: '1px solid rgba(239, 68, 68, 0.2)',
    fontSize: 13, color: 'var(--sn-error)',
  },
  footer: { marginTop: 24, textAlign: 'center', fontSize: 14, color: 'var(--sn-text-secondary)' },
  link: { color: 'var(--sn-accent-primary)', textDecoration: 'none', fontWeight: 500 },
  loadingSpinner: {
    width: 40, height: 40,
    border: '3px solid var(--sn-accent-primary-20)',
    borderTopColor: 'var(--sn-accent-primary)',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
    position: 'relative',
    zIndex: 10,
  },
};

export default LoginPage;
