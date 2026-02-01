/**
 * LandingControlsBar
 * Top controls bar for landing page canvas
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Image as ImageIcon,
  ImagePlus,
  Eye,
  PenLine,
  Maximize2,
  Boxes,
  Library,
  Undo2,
  Redo2,
  Plus,
  User,
  Settings,
  LogOut,
  ChevronDown,
  Heart,
  UserPlus,
  Store,
  Grid,
  FlaskConical,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import type { CanvasMode } from '../../canvas/MainCanvas';
import { landingStyles as styles } from '../LandingPage.styles';
import { CanvasSettingsDropdown } from '../../components/CanvasSettingsDropdown';
import { useCanvasEntityStore } from '../../state/useCanvasEntityStore';
import { haptic } from '../../utils/haptics';
import { ViewportModeToggle } from '../../components/ViewportModeToggle';
import { SpatialModeToggle } from '../../components/SpatialModeToggle';
import {
  GoogleIcon,
  GitHubIcon,
  DevIcon,
  DEV_USER_EMAIL,
  isDevModeAvailable,
} from '../../modules/auth/AuthProviders';
import { DevModeOverlay } from '../../components/DevModeOverlay';

export interface LandingControlsBarProps {
  activeAccentColor: string;
  mode: CanvasMode;
  onModeChange: (mode: CanvasMode) => void;
  onFullscreenToggle: () => void;
  dockerVisible: boolean;
  onDockerToggle: () => void;
  isPanelOpen: boolean;
  onPanelToggle: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onCreateTab: () => void;
  onInvite?: () => void;
  currentTheme: { id: string; colors: { accent: { primary: string } }; description?: string } | null;
  onThemeChange: (themeId: string) => void;
  showAdvancedUI: boolean;
  isMobile: boolean;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  canvasName?: string;
  onSizeChange?: (width: number, height: number) => void;
}

export const LandingControlsBar: React.FC<LandingControlsBarProps> = ({
  activeAccentColor,
  mode,
  onModeChange,
  onFullscreenToggle,
  dockerVisible,
  onDockerToggle,
  isPanelOpen,
  onPanelToggle,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onCreateTab,
  onInvite,
  currentTheme,
  onThemeChange,
  showAdvancedUI,
  isMobile,
  isCollapsed = false,
  onToggleCollapse,
  canvasName,
  onSizeChange,
}) => {
  const navigate = useNavigate();
  const { isAuthenticated, profile, signInWithOAuth, signInAsDev, signOut } = useAuth();
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isSignInMenuOpen, setIsSignInMenuOpen] = useState(false);
  const [signInDropdownPos, setSignInDropdownPos] = useState<{ top: number; right: number } | null>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const signInMenuRef = useRef<HTMLDivElement>(null);
  const signInButtonRef = useRef<HTMLButtonElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const createImage = useCanvasEntityStore((state) => state.createImage);
  const [isHoveringNavBar, setIsHoveringNavBar] = useState(false);
  const [isDevOverlayOpen, setIsDevOverlayOpen] = useState(false);
  const devModeAvailable = isDevModeAvailable();
  const isDevUser = profile?.isDevMode || profile?.email === DEV_USER_EMAIL;

  // Handle image upload to canvas
  const handleImageUpload = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      console.warn('Invalid file type:', file.type);
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      if (!dataUrl) return;

      // Load image to get natural dimensions
      const img = new Image();
      img.onload = () => {
        // Calculate size (max 400px, maintain aspect ratio)
        const maxSize = 400;
        let width = img.naturalWidth;
        let height = img.naturalHeight;

        if (width > maxSize || height > maxSize) {
          const ratio = Math.min(maxSize / width, maxSize / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        // Add image to canvas at center-ish position
        createImage(dataUrl, {
          x: 100 + Math.random() * 200,
          y: 100 + Math.random() * 200,
          width,
          height,
          naturalWidth: img.naturalWidth,
          naturalHeight: img.naturalHeight,
        });

        haptic('light');
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);

    // Reset input so same file can be selected again
    event.target.value = '';
  }, [createImage]);

  // Close profile menu when clicking/touching outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (profileMenuRef.current && !profileMenuRef.current.contains(target)) {
        setIsProfileMenuOpen(false);
      }
      if (signInMenuRef.current && !signInMenuRef.current.contains(target)) {
        setIsSignInMenuOpen(false);
      }
    };
    if (isProfileMenuOpen || isSignInMenuOpen) {
      // Use mousedown for desktop, touchstart for mobile
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('touchstart', handleClickOutside, { passive: true });
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, [isProfileMenuOpen, isSignInMenuOpen]);

  const handleSignOut = async () => {
    setIsProfileMenuOpen(false);
    await signOut();
  };

  // Calculate dropdown position based on button location
  const openSignInMenu = useCallback(() => {
    if (signInButtonRef.current) {
      const rect = signInButtonRef.current.getBoundingClientRect();
      setSignInDropdownPos({
        top: rect.bottom + 8,
        right: window.innerWidth - rect.right,
      });
    }
    setIsSignInMenuOpen(true);
  }, []);

  const toggleSignInMenu = useCallback(() => {
    if (isSignInMenuOpen) {
      setIsSignInMenuOpen(false);
    } else {
      openSignInMenu();
    }
  }, [isSignInMenuOpen, openSignInMenu]);

  return (
    <>
      <header
        onMouseEnter={() => setIsHoveringNavBar(true)}
        onMouseLeave={() => setIsHoveringNavBar(false)}
        style={{
          transform: isCollapsed ? 'translateY(-100%)' : 'translateY(0)',
          transition: 'transform 0.3s ease-in-out',
        }}
        className="sn-controls-bar sn-glass-toolbar sn-glass-navbar"
      >
        {/* Left side - Canvas Name */}
        <div style={styles.controlsLeft}>
          {canvasName && (
            <h2 style={{ 
              margin: 0, 
              fontSize: '0.875rem', 
              fontWeight: 600,
              color: 'var(--sn-text-primary, #e2e8f0)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              maxWidth: isMobile ? '120px' : '200px',
            }}>
              {canvasName}
            </h2>
          )}
        </div>

      {/* Right side controls */}
      <div style={{ ...styles.controlsRight, ...(isMobile ? { width: '100%', justifyContent: 'space-between' } : {}) }}>
        {/* Canvas Settings Dropdown */}
        {showAdvancedUI && (
          <CanvasSettingsDropdown enabled={true} onCanvasSizeChange={onSizeChange} />
        )}

        {/* Viewport Mode Toggle (Mobile vs Web) */}
        {showAdvancedUI && (
          <ViewportModeToggle
            accentColor={activeAccentColor}
            compact={isMobile}
          />
        )}

        {/* Spatial Mode Toggle (2D/VR/AR) */}
        {showAdvancedUI && (
          <SpatialModeToggle
            accentColor={activeAccentColor}
            compact={isMobile}
          />
        )}

        {/* Divider */}
        {showAdvancedUI && <div className="sn-toolbar-divider" />}

        {/* Fullscreen Button - Desktop only */}
        {showAdvancedUI && (
          <button
            onClick={onFullscreenToggle}
            className="sn-icon-btn sn-icon-blue"
            aria-label="Enter fullscreen preview"
            title="Fullscreen"
          >
            <Maximize2 size={16} />
          </button>
        )}

        {/* Docker button */}
        <button
          className={`sn-icon-btn sn-icon-purple sn-docker-toggle ${dockerVisible ? 'active' : ''}`}
          onClick={onDockerToggle}
          aria-label="Docker"
          title="Docker"
        >
          <Boxes size={16} />
        </button>

        {/* Widget Library button */}
        <button
          className={`sn-icon-btn sn-icon-purple sn-tray-toggle ${isPanelOpen ? 'active' : ''}`}
          onClick={onPanelToggle}
          aria-label="Sticker Library"
          title="Sticker Library"
        >
          <Library size={16} />
        </button>

        {/* Upload Image button */}
        <button
          onClick={() => fileInputRef.current?.click()}
          className="sn-icon-btn sn-icon-pink"
          aria-label="Upload image to canvas"
          title="Upload Image"
        >
          <ImagePlus size={16} />
        </button>

        {/* Undo button */}
        <button
          onClick={onUndo}
          disabled={!canUndo}
          className="sn-icon-btn sn-icon-purple"
          style={{ opacity: canUndo ? 1 : 0.5, cursor: canUndo ? 'pointer' : 'not-allowed' }}
          aria-label="Undo"
          title="Undo (Ctrl+Z)"
        >
          <Undo2 size={16} />
        </button>

        {/* Redo button */}
        <button
          onClick={onRedo}
          disabled={!canRedo}
          className="sn-icon-btn sn-icon-purple"
          style={{ opacity: canRedo ? 1 : 0.5, cursor: canRedo ? 'pointer' : 'not-allowed' }}
          aria-label="Redo"
          title="Redo (Ctrl+Shift+Z)"
        >
          <Redo2 size={16} />
        </button>

        {/* Create new tab button */}
        <button
          onClick={onCreateTab}
          className="sn-icon-btn sn-icon-blue"
          aria-label="Create new tab"
          title="Create new tab"
        >
          <Plus size={16} />
        </button>

        {/* Invite button */}
        {onInvite && (
          <button
            onClick={onInvite}
            className="sn-icon-btn sn-icon-blue"
            aria-label="Invite collaborators"
            title="Invite"
          >
            <UserPlus size={16} />
          </button>
        )}

        {/* Widget Lab button */}
        <button
          onClick={() => navigate('/widget-lab')}
          className="sn-icon-btn sn-icon-green"
          aria-label="Widget Lab"
          title="Widget Lab"
        >
          <FlaskConical size={16} />
        </button>

        {/* Dev Tools button - only for dev users */}
        {isAuthenticated && isDevUser && (
          <button
            onClick={() => setIsDevOverlayOpen(true)}
            className="sn-icon-btn"
            style={{
              background: 'rgba(34, 197, 94, 0.1)',
              border: '1px solid rgba(34, 197, 94, 0.3)',
              color: '#22c55e',
            }}
            aria-label="Open Dev Tools"
            title="Dev Tools"
          >
            <DevIcon size={16} />
          </button>
        )}

        {/* Divider */}
        <div className="sn-toolbar-divider" />

        {/* Mode toggle */}
        <div className="sn-mode-switcher">
          <button
            onClick={() => onModeChange('view')}
            className={mode === 'view' ? 'active' : ''}
            aria-label="Preview mode"
            title="Preview"
          >
            <Eye size={14} />
            <span>View</span>
          </button>
          <button
            onClick={() => onModeChange('edit')}
            className={mode === 'edit' ? 'active' : ''}
            aria-label="Edit mode"
            title="Edit"
          >
            <PenLine size={14} />
            <span>Edit</span>
          </button>
        </div>

        {/* Profile / Sign In */}
        {!isAuthenticated ? (
          <div ref={signInMenuRef} style={{ position: 'relative' }}>
            <button
              ref={signInButtonRef}
              onClick={toggleSignInMenu}
              onTouchEnd={(e) => {
                // Prevent ghost click on mobile
                e.preventDefault();
                toggleSignInMenu();
              }}
              style={{
                ...styles.iconButton,
                background: 'rgba(255, 255, 255, 0.06)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                // Mobile-friendly touch target (minimum 44x44)
                minWidth: 44,
                minHeight: 44,
              }}
              className="sn-sign-in"
              aria-label="Sign in options"
              title="Sign in"
            >
              <User size={18} />
            </button>

            {/* Sign In Dropdown - positioned to avoid overflow clipping on mobile */}
            {isSignInMenuOpen && signInDropdownPos && (
              <div
                style={{
                  position: 'fixed',
                  top: signInDropdownPos.top,
                  right: signInDropdownPos.right,
                  minWidth: 220,
                  maxWidth: 'calc(100vw - 32px)',
                  background: 'linear-gradient(180deg, rgba(15, 15, 36, 0.95) 0%, rgba(15, 15, 36, 0.98) 100%)',
                  backdropFilter: 'blur(24px) saturate(1.2)',
                  WebkitBackdropFilter: 'blur(24px) saturate(1.2)',
                  borderRadius: 14,
                  border: '1px solid rgba(139, 92, 246, 0.2)',
                  boxShadow: '0 12px 40px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.05)',
                  zIndex: 9999,
                  overflow: 'hidden',
                  padding: 8,
                }}
              >
                <div style={{
                  padding: '8px 12px 12px',
                  fontSize: 13,
                  fontWeight: 600,
                  color: '#f1f5f9',
                  borderBottom: '1px solid rgba(139, 92, 246, 0.1)',
                  marginBottom: 8,
                }}>
                  Sign in to StickerNest
                </div>

                {/* Google Sign In */}
                <button
                  onClick={() => { signInWithOAuth('google'); setIsSignInMenuOpen(false); }}
                  onTouchEnd={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    signInWithOAuth('google');
                    setIsSignInMenuOpen(false);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    width: '100%',
                    padding: '12px 14px',
                    minHeight: 48,
                    borderRadius: 10,
                    background: '#ffffff',
                    border: 'none',
                    color: '#333',
                    fontSize: 14,
                    fontWeight: 500,
                    cursor: 'pointer',
                    marginBottom: 8,
                    touchAction: 'manipulation',
                    WebkitTapHighlightColor: 'transparent',
                  }}
                >
                  <GoogleIcon size={20} />
                  Continue with Google
                </button>

                {/* GitHub Sign In */}
                <button
                  onClick={() => { signInWithOAuth('github'); setIsSignInMenuOpen(false); }}
                  onTouchEnd={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    signInWithOAuth('github');
                    setIsSignInMenuOpen(false);
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    width: '100%',
                    padding: '12px 14px',
                    minHeight: 48,
                    borderRadius: 10,
                    background: '#24292e',
                    border: 'none',
                    color: '#fff',
                    fontSize: 14,
                    fontWeight: 500,
                    cursor: 'pointer',
                    marginBottom: 8,
                    touchAction: 'manipulation',
                    WebkitTapHighlightColor: 'transparent',
                  }}
                >
                  <GitHubIcon size={20} />
                  Continue with GitHub
                </button>

                {/* Dev Mode Sign In */}
                {devModeAvailable && (
                  <>
                    <div style={{
                      height: 1,
                      background: 'rgba(34, 197, 94, 0.2)',
                      margin: '8px 0',
                    }} />
                    <button
                      onClick={async () => {
                        await signInAsDev();
                        setIsSignInMenuOpen(false);
                      }}
                      onTouchEnd={async (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        await signInAsDev();
                        setIsSignInMenuOpen(false);
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        width: '100%',
                        padding: '12px 14px',
                        minHeight: 48,
                        borderRadius: 10,
                        background: 'rgba(34, 197, 94, 0.1)',
                        border: '1px solid rgba(34, 197, 94, 0.3)',
                        color: '#22c55e',
                        fontSize: 14,
                        fontWeight: 500,
                        cursor: 'pointer',
                        touchAction: 'manipulation',
                        WebkitTapHighlightColor: 'transparent',
                      }}
                    >
                      <DevIcon size={20} />
                      <div style={{ textAlign: 'left' }}>
                        <div>Dev Mode</div>
                        <div style={{ fontSize: 10, opacity: 0.8 }}>{DEV_USER_EMAIL}</div>
                      </div>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        ) : (
          <div ref={profileMenuRef} style={{ position: 'relative' }}>
            <button
              onClick={() => setIsProfileMenuOpen(!isProfileMenuOpen)}
              style={{
                width: 32,
                height: 32,
                borderRadius: '50%',
                border: '2px solid var(--sn-accent-primary, #8b5cf6)',
                background: profile?.avatarUrl
                  ? `url(${profile.avatarUrl}) center/cover`
                  : 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 0,
                transition: 'all 0.2s ease',
              }}
              aria-label="Profile menu"
              title={profile?.username || 'Profile'}
            >
              {!profile?.avatarUrl && (
                <span style={{ color: 'white', fontSize: 12, fontWeight: 600 }}>
                  {profile?.username?.[0]?.toUpperCase() || 'U'}
                </span>
              )}
            </button>

            {/* Profile Dropdown - Glass Morphism */}
            {isProfileMenuOpen && (
              <div
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 8px)',
                  right: 0,
                  minWidth: 220,
                  background: 'linear-gradient(180deg, rgba(15, 15, 36, 0.92) 0%, rgba(15, 15, 36, 0.98) 100%)',
                  backdropFilter: 'blur(24px) saturate(1.2)',
                  WebkitBackdropFilter: 'blur(24px) saturate(1.2)',
                  borderRadius: 14,
                  border: '1px solid rgba(139, 92, 246, 0.2)',
                  boxShadow: '0 12px 40px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.05)',
                  zIndex: 100,
                  overflow: 'hidden',
                }}
              >
                {/* User Info */}
                <div style={{
                  padding: '14px 16px',
                  background: 'rgba(139, 92, 246, 0.06)',
                  borderBottom: '1px solid rgba(139, 92, 246, 0.1)',
                }}>
                  <div style={{ fontSize: 14, fontWeight: 600, color: '#f1f5f9' }}>
                    {profile?.username || 'User'}
                  </div>
                  <div style={{
                    fontSize: 12,
                    color: '#64748b',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    marginTop: 2,
                  }}>
                    <span style={{
                      width: 6,
                      height: 6,
                      borderRadius: '50%',
                      background: '#22c55e',
                      boxShadow: '0 0 8px #22c55e',
                    }} />
                    {profile?.email || 'Online'}
                  </div>
                </div>

                {/* Menu Items */}
                <div style={{ padding: 8 }}>
                  {/* Group Label */}
                  <div style={{
                    padding: '6px 12px 4px',
                    fontSize: '0.65rem',
                    fontWeight: 600,
                    color: '#64748b',
                    textTransform: 'uppercase',
                    letterSpacing: '0.12em',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                  }}>
                    <span style={{
                      width: 12,
                      height: 1,
                      background: 'linear-gradient(90deg, rgba(139, 92, 246, 0.5) 0%, transparent 100%)',
                    }} />
                    Browse
                  </div>
                  <Link
                    to={`/u/${profile?.username || 'me'}`}
                    onClick={() => setIsProfileMenuOpen(false)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 10,
                      color: '#94a3b8',
                      textDecoration: 'none',
                      fontSize: 13,
                      fontWeight: 450,
                      border: '1px solid transparent',
                      transition: 'all 0.2s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'rgba(255, 255, 255, 0.04)';
                      e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.06)';
                      e.currentTarget.style.color = '#e2e8f0';
                      e.currentTarget.style.transform = 'translateX(3px)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                      e.currentTarget.style.borderColor = 'transparent';
                      e.currentTarget.style.color = '#94a3b8';
                      e.currentTarget.style.transform = 'translateX(0)';
                    }}
                  >
                    <span style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: 28,
                      height: 28,
                      borderRadius: 7,
                      background: 'rgba(255, 255, 255, 0.03)',
                    }}>
                      <User size={14} />
                    </span>
                    My Profile
                  </Link>
                  <Link
                    to="/gallery"
                    onClick={() => setIsProfileMenuOpen(false)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 10,
                      color: '#94a3b8',
                      textDecoration: 'none',
                      fontSize: 13,
                      fontWeight: 450,
                      border: '1px solid transparent',
                      transition: 'all 0.2s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'rgba(255, 255, 255, 0.04)';
                      e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.06)';
                      e.currentTarget.style.color = '#e2e8f0';
                      e.currentTarget.style.transform = 'translateX(3px)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                      e.currentTarget.style.borderColor = 'transparent';
                      e.currentTarget.style.color = '#94a3b8';
                      e.currentTarget.style.transform = 'translateX(0)';
                    }}
                  >
                    <span style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: 28,
                      height: 28,
                      borderRadius: 7,
                      background: 'rgba(255, 255, 255, 0.03)',
                    }}>
                      <ImageIcon size={14} />
                    </span>
                    My Canvases
                  </Link>
                  <Link
                    to="/favorites"
                    onClick={() => setIsProfileMenuOpen(false)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 10,
                      color: '#94a3b8',
                      textDecoration: 'none',
                      fontSize: 13,
                      fontWeight: 450,
                      border: '1px solid transparent',
                      transition: 'all 0.2s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'rgba(255, 255, 255, 0.04)';
                      e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.06)';
                      e.currentTarget.style.color = '#e2e8f0';
                      e.currentTarget.style.transform = 'translateX(3px)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                      e.currentTarget.style.borderColor = 'transparent';
                      e.currentTarget.style.color = '#94a3b8';
                      e.currentTarget.style.transform = 'translateX(0)';
                    }}
                  >
                    <span style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: 28,
                      height: 28,
                      borderRadius: 7,
                      background: 'rgba(255, 255, 255, 0.03)',
                    }}>
                      <Heart size={14} />
                    </span>
                    Saved
                  </Link>
                  <Link
                    to="/store"
                    onClick={() => setIsProfileMenuOpen(false)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 10,
                      color: '#94a3b8',
                      textDecoration: 'none',
                      fontSize: 13,
                      fontWeight: 450,
                      border: '1px solid transparent',
                      transition: 'all 0.2s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'rgba(255, 255, 255, 0.04)';
                      e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.06)';
                      e.currentTarget.style.color = '#e2e8f0';
                      e.currentTarget.style.transform = 'translateX(3px)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                      e.currentTarget.style.borderColor = 'transparent';
                      e.currentTarget.style.color = '#94a3b8';
                      e.currentTarget.style.transform = 'translateX(0)';
                    }}
                  >
                    <span style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: 28,
                      height: 28,
                      borderRadius: 7,
                      background: 'rgba(255, 255, 255, 0.03)',
                    }}>
                      <Store size={14} />
                    </span>
                    Store
                  </Link>
                  <Link
                    to="/store/library"
                    onClick={() => setIsProfileMenuOpen(false)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 10,
                      color: '#94a3b8',
                      textDecoration: 'none',
                      fontSize: 13,
                      fontWeight: 450,
                      border: '1px solid transparent',
                      transition: 'all 0.2s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'rgba(255, 255, 255, 0.04)';
                      e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.06)';
                      e.currentTarget.style.color = '#e2e8f0';
                      e.currentTarget.style.transform = 'translateX(3px)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                      e.currentTarget.style.borderColor = 'transparent';
                      e.currentTarget.style.color = '#94a3b8';
                      e.currentTarget.style.transform = 'translateX(0)';
                    }}
                  >
                    <span style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: 28,
                      height: 28,
                      borderRadius: 7,
                      background: 'rgba(255, 255, 255, 0.03)',
                    }}>
                      <Grid size={14} />
                    </span>
                    My Library
                  </Link>
                  <Link
                    to="/settings"
                    onClick={() => setIsProfileMenuOpen(false)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 10,
                      color: '#94a3b8',
                      textDecoration: 'none',
                      fontSize: 13,
                      fontWeight: 450,
                      border: '1px solid transparent',
                      transition: 'all 0.2s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'rgba(255, 255, 255, 0.04)';
                      e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.06)';
                      e.currentTarget.style.color = '#e2e8f0';
                      e.currentTarget.style.transform = 'translateX(3px)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                      e.currentTarget.style.borderColor = 'transparent';
                      e.currentTarget.style.color = '#94a3b8';
                      e.currentTarget.style.transform = 'translateX(0)';
                    }}
                  >
                    <span style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: 28,
                      height: 28,
                      borderRadius: 7,
                      background: 'rgba(255, 255, 255, 0.03)',
                    }}>
                      <Settings size={14} />
                    </span>
                    Settings
                  </Link>
                </div>

                {/* Sign Out - Divider */}
                <div style={{
                  margin: '4px 12px 8px',
                  height: 1,
                  background: 'linear-gradient(90deg, transparent 0%, rgba(239, 68, 68, 0.2) 50%, transparent 100%)',
                }} />
                <div style={{ padding: '0 8px 8px' }}>
                  <button
                    onClick={handleSignOut}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      width: '100%',
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: 'rgba(239, 68, 68, 0.08)',
                      border: '1px solid rgba(239, 68, 68, 0.15)',
                      color: '#ef4444',
                      fontSize: 13,
                      fontWeight: 500,
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'all 0.2s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'rgba(239, 68, 68, 0.15)';
                      e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.25)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'rgba(239, 68, 68, 0.08)';
                      e.currentTarget.style.borderColor = 'rgba(239, 68, 68, 0.15)';
                    }}
                  >
                    <span style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: 28,
                      height: 28,
                      borderRadius: 7,
                      background: 'rgba(239, 68, 68, 0.1)',
                    }}>
                      <LogOut size={14} />
                    </span>
                    Sign Out
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Hidden file input for image upload */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageUpload}
        style={{ display: 'none' }}
      />

      {/* Dev Mode Overlay */}
      <DevModeOverlay
        isOpen={isDevOverlayOpen}
        onClose={() => setIsDevOverlayOpen(false)}
      />
    </header>

    {/* Floating toggle button when collapsed - only visible on hover */}
    {isCollapsed && onToggleCollapse && (
      <div
        onMouseEnter={() => setIsHoveringNavBar(true)}
        onMouseLeave={() => setIsHoveringNavBar(false)}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 40,
          zIndex: 11,
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'center',
          pointerEvents: isHoveringNavBar ? 'auto' : 'none',
        }}
      >
        <button
          onClick={() => {
            onToggleCollapse();
            haptic('light');
          }}
          style={{
            position: 'absolute',
            top: 0,
            left: '50%',
            transform: 'translateX(-50%)',
            width: 40,
            height: 24,
            borderRadius: '0 0 8px 8px',
            background: 'rgba(255, 255, 255, 0.05)',
            backdropFilter: 'blur(20px) saturate(180%)',
            WebkitBackdropFilter: 'blur(20px) saturate(180%)',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            borderTop: 'none',
            boxShadow: '0 2px 12px rgba(0, 0, 0, 0.15), inset 0 1px 0 rgba(255, 255, 255, 0.1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            color: 'rgba(148, 163, 184, 0.7)',
            opacity: isHoveringNavBar ? 0.8 : 0,
            transition: 'opacity 0.2s ease, background 0.2s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)';
            e.currentTarget.style.color = 'rgba(241, 245, 249, 0.9)';
            e.currentTarget.style.opacity = '1';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
            e.currentTarget.style.color = 'rgba(148, 163, 184, 0.7)';
            e.currentTarget.style.opacity = '0.8';
          }}
          aria-label="Show controls"
          title="Show controls"
        >
          <ChevronDown size={16} />
        </button>
      </div>
    )}
    </>
  );
};
