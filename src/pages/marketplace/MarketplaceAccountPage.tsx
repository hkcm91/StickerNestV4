/**
 * StickerNest v4 - Marketplace Account Page
 *
 * Minimal account settings for marketplace users.
 */

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MarketplaceLayout } from '../../components/marketplace/layout';
import { useAuth } from '../../contexts/AuthContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

// ==================
// Styles
// ==================

const styles: Record<string, React.CSSProperties> = {
  header: {
    marginBottom: 32,
  },
  title: {
    fontSize: 28,
    fontWeight: 700,
    margin: 0,
    marginBottom: 8,
    color: '#fff',
  },
  subtitle: {
    fontSize: 15,
    color: '#64748b',
    margin: 0,
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: '280px 1fr',
    gap: 32,
  },
  sidebar: {
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  navItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '12px 16px',
    background: 'transparent',
    border: 'none',
    borderRadius: 10,
    color: '#64748b',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
    textAlign: 'left',
    transition: 'background 0.2s, color 0.2s',
  },
  navItemActive: {
    background: 'rgba(139, 92, 246, 0.15)',
    color: '#fff',
  },
  navIcon: {
    fontSize: 18,
  },
  content: {
    display: 'flex',
    flexDirection: 'column',
    gap: 24,
  },
  section: {
    background: 'rgba(255, 255, 255, 0.02)',
    border: '1px solid rgba(255, 255, 255, 0.06)',
    borderRadius: 16,
    padding: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 600,
    color: '#fff',
    margin: 0,
    marginBottom: 20,
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: 20,
  },
  fieldRow: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: 16,
  },
  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
  },
  fieldFull: {
    gridColumn: '1 / -1',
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
  },
  inputReadOnly: {
    background: 'rgba(255, 255, 255, 0.02)',
    color: '#64748b',
  },
  saveButton: {
    alignSelf: 'flex-start',
    padding: '12px 24px',
    background: 'linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)',
    border: 'none',
    borderRadius: 10,
    color: '#fff',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
  },
  avatar: {
    display: 'flex',
    alignItems: 'center',
    gap: 20,
    marginBottom: 24,
  },
  avatarImage: {
    width: 80,
    height: 80,
    borderRadius: '50%',
    background: 'linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 32,
    color: '#fff',
    fontWeight: 600,
  },
  avatarActions: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  avatarButton: {
    padding: '8px 16px',
    background: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
    color: '#94a3b8',
    fontSize: 13,
    cursor: 'pointer',
  },
  dangerSection: {
    borderColor: 'rgba(239, 68, 68, 0.2)',
  },
  dangerTitle: {
    color: '#ef4444',
  },
  dangerDescription: {
    fontSize: 13,
    color: '#64748b',
    margin: 0,
    marginBottom: 16,
    lineHeight: 1.6,
  },
  dangerButton: {
    padding: '12px 24px',
    background: 'transparent',
    border: '1px solid rgba(239, 68, 68, 0.4)',
    borderRadius: 10,
    color: '#ef4444',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: 16,
  },
  stat: {
    textAlign: 'center',
    padding: 20,
    background: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 12,
  },
  statValue: {
    fontSize: 28,
    fontWeight: 700,
    color: '#8b5cf6',
    margin: 0,
  },
  statLabel: {
    fontSize: 12,
    color: '#64748b',
    margin: 0,
    marginTop: 4,
  },
  success: {
    padding: 12,
    background: 'rgba(34, 197, 94, 0.1)',
    border: '1px solid rgba(34, 197, 94, 0.2)',
    borderRadius: 8,
    color: '#22c55e',
    fontSize: 13,
    marginBottom: 16,
  },
};

// ==================
// Types
// ==================

type AccountTab = 'profile' | 'billing' | 'security';

// ==================
// Component
// ==================

export const MarketplaceAccountPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  useDocumentTitle('Account Settings');

  const [activeTab, setActiveTab] = useState<AccountTab>('profile');
  const [name, setName] = useState(user?.displayName || '');
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const handleSave = async () => {
    setIsSaving(true);
    // Save would happen here
    await new Promise((resolve) => setTimeout(resolve, 1000));
    setIsSaving(false);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/store');
  };

  const getInitials = () => {
    if (!user?.displayName) return '?';
    return user.displayName
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <MarketplaceLayout>
      {/* Header */}
      <header style={styles.header}>
        <h1 style={styles.title}>Account Settings</h1>
        <p style={styles.subtitle}>
          Manage your profile and preferences
        </p>
      </header>

      <div style={styles.grid}>
        {/* Sidebar */}
        <nav style={styles.sidebar}>
          <button
            style={{
              ...styles.navItem,
              ...(activeTab === 'profile' ? styles.navItemActive : {}),
            }}
            onClick={() => setActiveTab('profile')}
          >
            <span style={styles.navIcon}>👤</span>
            Profile
          </button>
          <button
            style={{
              ...styles.navItem,
              ...(activeTab === 'billing' ? styles.navItemActive : {}),
            }}
            onClick={() => setActiveTab('billing')}
          >
            <span style={styles.navIcon}>💳</span>
            Billing
          </button>
          <button
            style={{
              ...styles.navItem,
              ...(activeTab === 'security' ? styles.navItemActive : {}),
            }}
            onClick={() => setActiveTab('security')}
          >
            <span style={styles.navIcon}>🔒</span>
            Security
          </button>
          <div style={{ height: 16 }} />
          <button
            style={styles.navItem}
            onClick={handleSignOut}
          >
            <span style={styles.navIcon}>🚪</span>
            Sign Out
          </button>
        </nav>

        {/* Content */}
        <div style={styles.content}>
          {/* Profile Tab */}
          {activeTab === 'profile' && (
            <>
              <section style={styles.section}>
                <h2 style={styles.sectionTitle}>Profile Information</h2>

                {saveSuccess && (
                  <div style={styles.success}>
                    Changes saved successfully!
                  </div>
                )}

                {/* Avatar */}
                <div style={styles.avatar}>
                  <div style={styles.avatarImage}>
                    {getInitials()}
                  </div>
                  <div style={styles.avatarActions}>
                    <button style={styles.avatarButton}>
                      Upload Photo
                    </button>
                    <button style={styles.avatarButton}>
                      Remove
                    </button>
                  </div>
                </div>

                <form style={styles.form} onSubmit={(e) => { e.preventDefault(); handleSave(); }}>
                  <div style={styles.fieldRow}>
                    <div style={styles.field}>
                      <label style={styles.label}>Display Name</label>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        style={styles.input}
                      />
                    </div>
                    <div style={styles.field}>
                      <label style={styles.label}>Email</label>
                      <input
                        type="email"
                        value={user?.email || ''}
                        readOnly
                        style={{ ...styles.input, ...styles.inputReadOnly }}
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    style={styles.saveButton}
                    disabled={isSaving}
                  >
                    {isSaving ? 'Saving...' : 'Save Changes'}
                  </button>
                </form>
              </section>

              {/* Stats */}
              <section style={styles.section}>
                <h2 style={styles.sectionTitle}>Your Activity</h2>
                <div style={styles.statsGrid}>
                  <div style={styles.stat}>
                    <p style={styles.statValue}>0</p>
                    <p style={styles.statLabel}>Widgets Purchased</p>
                  </div>
                  <div style={styles.stat}>
                    <p style={styles.statValue}>0</p>
                    <p style={styles.statLabel}>Active Embeds</p>
                  </div>
                  <div style={styles.stat}>
                    <p style={styles.statValue}>0</p>
                    <p style={styles.statLabel}>Total Views</p>
                  </div>
                </div>
              </section>
            </>
          )}

          {/* Billing Tab */}
          {activeTab === 'billing' && (
            <>
              <section style={styles.section}>
                <h2 style={styles.sectionTitle}>Payment Method</h2>
                <p style={{ color: '#64748b', fontSize: 14, margin: 0 }}>
                  No payment method on file. Payment info is collected at checkout.
                </p>
              </section>

              <section style={styles.section}>
                <h2 style={styles.sectionTitle}>Purchase History</h2>
                <p style={{ color: '#64748b', fontSize: 14, margin: 0 }}>
                  No purchases yet.{' '}
                  <Link to="/store/browse" style={{ color: '#8b5cf6', textDecoration: 'none' }}>
                    Browse widgets →
                  </Link>
                </p>
              </section>
            </>
          )}

          {/* Security Tab */}
          {activeTab === 'security' && (
            <>
              <section style={styles.section}>
                <h2 style={styles.sectionTitle}>Change Password</h2>
                <form style={styles.form}>
                  <div style={styles.field}>
                    <label style={styles.label}>Current Password</label>
                    <input
                      type="password"
                      placeholder="••••••••"
                      style={styles.input}
                    />
                  </div>
                  <div style={styles.fieldRow}>
                    <div style={styles.field}>
                      <label style={styles.label}>New Password</label>
                      <input
                        type="password"
                        placeholder="••••••••"
                        style={styles.input}
                      />
                    </div>
                    <div style={styles.field}>
                      <label style={styles.label}>Confirm Password</label>
                      <input
                        type="password"
                        placeholder="••••••••"
                        style={styles.input}
                      />
                    </div>
                  </div>
                  <button type="submit" style={styles.saveButton}>
                    Update Password
                  </button>
                </form>
              </section>

              <section style={{ ...styles.section, ...styles.dangerSection }}>
                <h2 style={{ ...styles.sectionTitle, ...styles.dangerTitle }}>
                  Danger Zone
                </h2>
                <p style={styles.dangerDescription}>
                  Once you delete your account, there is no going back.
                  All your purchases and embed tokens will be permanently removed.
                </p>
                <button style={styles.dangerButton}>
                  Delete Account
                </button>
              </section>
            </>
          )}
        </div>
      </div>
    </MarketplaceLayout>
  );
};

export default MarketplaceAccountPage;
