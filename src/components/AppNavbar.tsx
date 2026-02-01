import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { SNIcon, type IconName } from '../shared-ui/SNIcon';
import { SNIconButton } from '../shared-ui/SNIconButton';
import { NotificationCenter } from './social/NotificationCenter';
import { FriendsListPanel } from './social/FriendsListPanel';
import { PendingInvitationsPanel } from './social/PendingInvitationsPanel';
import { useTotalUnread } from '../state/useDirectMessageStore';
import './AppNavbar.css';

interface NavItem {
  id: string;
  label: string;
  icon: IconName;
  route: string;
  description?: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'profile', label: 'Profile', icon: 'user', route: '/profile', description: 'Your profile and canvases' },
  { id: 'favorites', label: 'Favorites', icon: 'heart', route: '/favorites', description: 'Saved canvases' },
  { id: 'explore', label: 'Explore', icon: 'compass', route: '/explore', description: 'Discover canvases' },
  { id: 'app', label: 'Editor', icon: 'palette', route: '/app', description: 'Canvas editor' },
  { id: 'widget-lab', label: 'Widget Lab', icon: 'flask', route: '/widget-lab', description: 'Build and test widgets' },
  { id: 'store', label: 'Store', icon: 'store', route: '/store', description: 'Widget marketplace' },
  { id: 'library', label: 'My Library', icon: 'grid', route: '/store/library', description: 'Your purchased widgets' },
  { id: 'creator', label: 'Creator Dashboard', icon: 'star', route: '/creator', description: 'Manage your published items' },
  { id: 'settings', label: 'Settings', icon: 'settings', route: '/settings', description: 'Account settings' },
];

interface AppNavbarProps {
  /** Current page title to show in header */
  pageTitle?: string;
  /** Show the create canvas button */
  showCreateButton?: boolean;
  /** Additional actions for the right side */
  actions?: React.ReactNode;
  /** Use transparent/glass style (defaulting to true now) */
  transparent?: boolean;
}

export const AppNavbar: React.FC<AppNavbarProps> = ({
  pageTitle,
  showCreateButton = true,
  actions,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, profile, signOut, isLocalDevMode, user } = useAuth();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showFriendsPanel, setShowFriendsPanel] = useState(false);
  const [showInvitationsPanel, setShowInvitationsPanel] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // Close menus when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSignOut = async () => {
    setShowUserMenu(false);
    await signOut();
    navigate('/');
  };

  return (
    <>
      <div className="app-navbar-container">
        <nav className="glass-navbar">
          {/* Left: Logo + Insert */}
          <div className="nav-left">
            <Link to="/" className="nav-logo">
              <div className="logo-icon">
                {/* Improved Logo Icon */}
                <div style={{
                  width: 32,
                  height: 32,
                  borderRadius: 10,
                  background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 2px 10px rgba(99, 102, 241, 0.3)'
                }}>
                  <SNIcon name="sticker" size="sm" color="white" />
                </div>
              </div>
              <span className="logo-text">StickerNest</span>
            </Link>

            {/* Insert Button */}
            {showCreateButton && (
              <button className="insert-btn" onClick={() => navigate('/create')}>
                <div className="insert-icon-circle">
                  <SNIcon name="add" size="xs" color="white" />
                </div>
                <span>Insert</span>
              </button>
            )}
          </div>

          {/* Center: Search / Selector */}
          <div className="nav-center">
            <div className="canvas-selector" onClick={() => navigate('/explore')}>
              <SNIcon name="search" size="sm" />
              <span>{pageTitle || 'Search Canvas...'}</span>
              <SNIcon name="chevronDown" size="xs" style={{ marginLeft: 'auto', opacity: 0.5 }} />
            </div>
          </div>

          {/* Right: Actions */}
          <div className="nav-right">
            {/* Friends / Users */}
            {isAuthenticated && (
              <button
                className="nav-action-btn"
                onClick={() => setShowFriendsPanel(true)}
                title="Friends"
              >
                <SNIcon name="users" size="sm" />
              </button>
            )}

            {/* Notifications / Chat */}
            {isAuthenticated && (
              <div className="nav-action-btn" title="Notifications">
                <NotificationCenter
                  userId={user?.id}
                  userEmail={user?.email}
                  onNotificationClick={(notification) => {
                    if (notification.actionUrl) navigate(notification.actionUrl);
                  }}
                  onOpenFriends={() => setShowFriendsPanel(true)}
                  onOpenInvitations={() => setShowInvitationsPanel(true)}
                  simpleIcon={true} // Assumes NotificationCenter can handle a simpler render mode or we wrap it
                />
              </div>
            )}

            {/* User Profile */}
            <div ref={userMenuRef} style={{ position: 'relative' }}>
              <button
                className="profile-btn"
                onClick={() => isAuthenticated ? setShowUserMenu(!showUserMenu) : navigate('/login')}
              >
                {isAuthenticated && profile?.avatarUrl ? (
                  <img src={profile.avatarUrl} alt="Avatar" className="profile-avatar" />
                ) : (
                  <div style={{ width: '100%', height: '100%', background: 'linear-gradient(135deg, #4f46e5, #9333ea)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <SNIcon name="user" size="sm" color="white" />
                  </div>
                )}
              </button>

              {/* User Dropdown */}
              {showUserMenu && isAuthenticated && (
                <div
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 12px)',
                    right: 0,
                    minWidth: 240,
                    background: 'rgba(20, 20, 35, 0.95)',
                    backdropFilter: 'blur(24px)',
                    borderRadius: 16,
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                    boxShadow: '0 10px 40px -10px rgba(0, 0, 0, 0.5)',
                    overflow: 'hidden',
                    zIndex: 200,
                    animation: 'fadeIn 0.2s ease'
                  }}
                >
                  <div style={{ padding: 16, borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                    <div style={{ fontSize: 15, fontWeight: 600, color: '#f8fafc' }}>
                      {profile?.username || 'User'}
                    </div>
                    <div style={{ fontSize: 13, color: '#94a3b8' }}>
                      {profile?.email || ''}
                    </div>
                  </div>

                  <div style={{ padding: 8 }}>
                    {NAV_ITEMS.map(item => (
                      <MenuLink
                        key={item.id}
                        to={item.route}
                        icon={item.icon}
                        label={item.label}
                        onClick={() => setShowUserMenu(false)}
                      />
                    ))}
                  </div>

                  <div style={{ padding: 8, borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                    <button
                      onClick={handleSignOut}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 12, width: '100%',
                        padding: '10px 12px', borderRadius: 8, background: 'transparent',
                        border: 'none', color: '#f87171', fontSize: 14, cursor: 'pointer', textAlign: 'left'
                      }}
                    >
                      <SNIcon name="logout" size="sm" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </nav>
      </div>

      {/* Friends Panel */}
      <FriendsListPanel
        isOpen={showFriendsPanel}
        onClose={() => setShowFriendsPanel(false)}
        userId={user?.id}
        onMessage={(friend) => {
          setShowFriendsPanel(false);
          navigate('/messages');
        }}
      />

      {/* Pending Invitations Panel */}
      <PendingInvitationsPanel
        isOpen={showInvitationsPanel}
        onClose={() => setShowInvitationsPanel(false)}
        userId={user?.id}
        userEmail={user?.email}
        onViewCanvas={(canvasId) => {
          setShowInvitationsPanel(false);
          navigate(`/create/${canvasId}`);
        }}
      />

      {/* Keyframes for animations */}
      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(-10px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </>
  );
};

// Helper component for messages button with unread badge
const MessagesButton: React.FC = () => {
  const navigate = useNavigate();
  const totalUnread = useTotalUnread();

  return (
    <button
      onClick={() => navigate('/messages')}
      style={{
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 40,
        height: 40,
        background: 'rgba(15, 15, 25, 0.6)',
        border: '1px solid rgba(139, 92, 246, 0.2)',
        borderRadius: 10,
        cursor: 'pointer',
        transition: 'all 0.15s',
      }}
      aria-label={`Messages${totalUnread > 0 ? ` (${totalUnread} unread)` : ''}`}
      title="Messages"
    >
      <SNIcon name="message" size={20} color="#94a3b8" />
      {totalUnread > 0 && (
        <span
          style={{
            position: 'absolute',
            top: -4,
            right: -4,
            minWidth: 18,
            height: 18,
            padding: '0 5px',
            background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
            borderRadius: 9,
            fontSize: 10,
            fontWeight: 700,
            color: '#fff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '2px solid rgba(30, 30, 46, 0.98)',
          }}
        >
          {totalUnread > 99 ? '99+' : totalUnread}
        </span>
      )}
    </button>
  );
};

// Helper component for menu links
const MenuLink: React.FC<{
  to: string;
  icon: IconName;
  label: string;
  onClick?: () => void;
  accent?: boolean;
}> = ({ to, icon, label, onClick, accent }) => (
  <Link
    to={to}
    onClick={onClick}
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      padding: '10px 12px',
      borderRadius: 10,
      color: accent ? '#a78bfa' : '#cbd5e1',
      textDecoration: 'none',
      fontSize: 14,
      transition: 'all 0.15s ease',
    }}
    onMouseEnter={(e) => {
      e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)';
      e.currentTarget.style.color = '#fff';
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.background = 'transparent';
      e.currentTarget.style.color = accent ? '#a78bfa' : '#cbd5e1';
    }}
  >
    <SNIcon name={icon} size="sm" />
    {label}
  </Link>
);

export default AppNavbar;
