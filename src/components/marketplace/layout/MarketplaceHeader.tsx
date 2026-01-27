/**
 * StickerNest v4 - Marketplace Header
 *
 * Minimal navigation header for the marketplace:
 * - Logo
 * - Browse link
 * - Library link (authenticated)
 * - Account/Login
 */

import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../contexts/AuthContext';

interface MarketplaceHeaderProps {
  /** Use minimal variant (for demo pages) */
  minimal?: boolean;
  /** Product name (for minimal header) */
  productName?: string;
  /** Show purchase CTA (for demo pages) */
  showPurchaseCTA?: boolean;
  /** Purchase click handler */
  onPurchaseClick?: () => void;
}

const styles: Record<string, React.CSSProperties> = {
  header: {
    position: 'sticky',
    top: 0,
    zIndex: 100,
    background: 'rgba(10, 10, 15, 0.9)',
    backdropFilter: 'blur(12px)',
    borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
  },
  container: {
    maxWidth: 1200,
    margin: '0 auto',
    padding: '12px 16px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  containerMinimal: {
    maxWidth: '100%',
    margin: '0 auto',
    padding: '12px 24px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  logoSection: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
  },
  logo: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    textDecoration: 'none',
    color: '#fff',
    fontWeight: 600,
    fontSize: 18,
  },
  logoIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    background: 'linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 16,
  },
  nav: {
    display: 'flex',
    alignItems: 'center',
    gap: 24,
  },
  navLink: {
    color: '#94a3b8',
    textDecoration: 'none',
    fontSize: 14,
    fontWeight: 500,
    transition: 'color 0.2s',
  },
  navLinkActive: {
    color: '#fff',
  },
  actions: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
  },
  loginButton: {
    padding: '8px 16px',
    background: 'transparent',
    border: '1px solid rgba(255, 255, 255, 0.2)',
    borderRadius: 8,
    color: '#fff',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
    textDecoration: 'none',
    transition: 'background 0.2s, border-color 0.2s',
  },
  primaryButton: {
    padding: '8px 16px',
    background: '#8b5cf6',
    border: 'none',
    borderRadius: 8,
    color: '#fff',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
    textDecoration: 'none',
    transition: 'background 0.2s',
  },
  userMenu: {
    position: 'relative' as const,
  },
  userAvatar: {
    width: 36,
    height: 36,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    border: '2px solid transparent',
    transition: 'border-color 0.2s',
    fontSize: 14,
    fontWeight: 600,
    color: '#fff',
  },
  dropdown: {
    position: 'absolute' as const,
    top: '100%',
    right: 0,
    marginTop: 8,
    background: '#1a1a24',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    padding: 8,
    minWidth: 180,
    boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
  },
  dropdownItem: {
    display: 'block',
    padding: '10px 12px',
    color: '#94a3b8',
    textDecoration: 'none',
    borderRadius: 8,
    fontSize: 14,
    cursor: 'pointer',
    transition: 'background 0.2s, color 0.2s',
    border: 'none',
    background: 'transparent',
    width: '100%',
    textAlign: 'left' as const,
  },
  divider: {
    height: 1,
    background: 'rgba(255, 255, 255, 0.1)',
    margin: '8px 0',
  },
  productName: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 500,
  },
  demoTag: {
    padding: '4px 8px',
    background: 'rgba(251, 191, 36, 0.2)',
    color: '#fbbf24',
    borderRadius: 4,
    fontSize: 11,
    fontWeight: 600,
    textTransform: 'uppercase' as const,
    letterSpacing: '0.5px',
  },
};

export const MarketplaceHeader: React.FC<MarketplaceHeaderProps> = ({
  minimal = false,
  productName,
  showPurchaseCTA = false,
  onPurchaseClick,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, isAuthenticated, signOut } = useAuth();
  const [showDropdown, setShowDropdown] = useState(false);

  const isActive = (path: string) => {
    return location.pathname === path || location.pathname.startsWith(path + '/');
  };

  const handleLogout = async () => {
    await signOut();
    setShowDropdown(false);
    navigate('/store');
  };

  const getInitials = () => {
    if (!user) return '?';
    const name = user.displayName || user.email || '';
    return name.charAt(0).toUpperCase();
  };

  // Minimal header for demo pages
  if (minimal) {
    return (
      <header style={styles.header}>
        <div style={styles.containerMinimal}>
          <div style={styles.logoSection}>
            <Link to="/store" style={styles.logo}>
              <div style={styles.logoIcon}>🎨</div>
            </Link>
            {productName && (
              <>
                <span style={{ color: '#4b5563' }}>/</span>
                <span style={styles.productName}>{productName}</span>
                <span style={styles.demoTag}>Demo</span>
              </>
            )}
          </div>

          {showPurchaseCTA && (
            <div style={styles.actions}>
              <button
                style={styles.primaryButton}
                onClick={onPurchaseClick}
              >
                Purchase
              </button>
            </div>
          )}
        </div>
      </header>
    );
  }

  // Full header
  return (
    <header style={styles.header}>
      <div style={styles.container}>
        {/* Logo */}
        <Link to="/store" style={styles.logo}>
          <div style={styles.logoIcon}>🎨</div>
          <span>StickerNest</span>
        </Link>

        {/* Navigation */}
        <nav style={styles.nav}>
          <Link
            to="/store/browse"
            style={{
              ...styles.navLink,
              ...(isActive('/store/browse') || isActive('/store/category') ? styles.navLinkActive : {}),
            }}
          >
            Browse
          </Link>
          {isAuthenticated && (
            <Link
              to="/store/library"
              style={{
                ...styles.navLink,
                ...(isActive('/store/library') ? styles.navLinkActive : {}),
              }}
            >
              My Library
            </Link>
          )}
        </nav>

        {/* Actions */}
        <div style={styles.actions}>
          {isAuthenticated ? (
            <div style={styles.userMenu}>
              <div
                style={styles.userAvatar}
                onClick={() => setShowDropdown(!showDropdown)}
                role="button"
                tabIndex={0}
              >
                {user?.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt=""
                    style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }}
                  />
                ) : (
                  getInitials()
                )}
              </div>

              {showDropdown && (
                <>
                  <div
                    style={{
                      position: 'fixed',
                      inset: 0,
                      zIndex: 99,
                    }}
                    onClick={() => setShowDropdown(false)}
                  />
                  <div style={styles.dropdown}>
                    <Link
                      to="/store/library"
                      style={styles.dropdownItem}
                      onClick={() => setShowDropdown(false)}
                    >
                      My Library
                    </Link>
                    <Link
                      to="/creator"
                      style={styles.dropdownItem}
                      onClick={() => setShowDropdown(false)}
                    >
                      Creator Dashboard
                    </Link>
                    <Link
                      to="/store/account"
                      style={styles.dropdownItem}
                      onClick={() => setShowDropdown(false)}
                    >
                      Account Settings
                    </Link>
                    <div style={styles.divider} />
                    <button
                      style={styles.dropdownItem}
                      onClick={handleLogout}
                    >
                      Sign Out
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <>
              <Link to="/store/auth/login" style={styles.loginButton}>
                Sign In
              </Link>
              <Link to="/store/auth/signup" style={styles.primaryButton}>
                Get Started
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
};

export default MarketplaceHeader;
