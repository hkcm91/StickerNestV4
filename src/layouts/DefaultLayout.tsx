/**
 * StickerNest v2 - Default Layout
 * Responsive layout with industry-standard mobile experience:
 * - Bottom navigation bar on mobile
 * - Swipe-to-close sidebar drawer
 * - Compact header optimized for touch
 * - Proper dvh viewport handling
 */

import React, { useState, useCallback, useRef, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useViewport, useTouchDevice } from '../hooks/useResponsive';
import { MobileNav, type MobileTab } from '../components/MobileNav';
import { SNIcon, type IconName } from '../shared-ui/SNIcon';
import { SNIconButton } from '../shared-ui/SNIconButton';
import { useThemeStore } from '../state/useThemeStore';
import { ThemedAppBackground } from '../components/ThemedAppBackground';
import { useCanvasManager } from '../services/canvasManager';
import { useAuth } from '../contexts/AuthContext';
import { useCanvasStore } from '../state/useCanvasStore';
import { ProfileButton } from '../components/ProfileButton';

export type AppTab = 'canvas' | 'lab' | 'debug' | 'library' | 'gallery' | 'explore' | 'settings';

interface DefaultLayoutProps {
    children: React.ReactNode;
    activeTab: AppTab;
    onTabChange: (tab: AppTab) => void;
}

// Map app tabs to mobile tabs
const appTabToMobileTab = (tab: AppTab): MobileTab => {
    switch (tab) {
        case 'canvas': return 'canvas';
        case 'library': return 'library';
        case 'debug': return 'debug';
        case 'lab': return 'lab';
        case 'settings': return 'settings';
        default: return 'canvas';
    }
};

const mobileTabToAppTab = (tab: MobileTab): AppTab => {
    switch (tab) {
        case 'canvas': return 'canvas';
        case 'library': return 'library';
        case 'debug': return 'debug';
        case 'settings': return 'settings';
        case 'ai': return 'canvas';
        case 'lab': return 'lab';
        default: return 'canvas';
    }
};

// Navigation item groups for organized sidebar
interface NavItem {
    id: AppTab | 'create';
    label: string;
    icon: IconName;
    description?: string;
    route?: string;
}

interface NavGroup {
    label: string;
    items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
    {
        label: 'Create',
        items: [
            { id: 'library', label: 'Widget Library', icon: 'grid', description: 'Browse widgets' },
        ],
    },
    {
        label: 'Develop',
        items: [
            { id: 'lab', label: 'Widget Lab', icon: 'flask', description: 'Test widgets' },
            { id: 'debug', label: 'Console', icon: 'terminal', description: 'View logs' },
        ],
    },
    {
        label: 'Browse',
        items: [
            { id: 'gallery', label: 'My Canvases', icon: 'layout', description: 'Your canvas gallery', route: '/profile' },
            { id: 'explore', label: 'Discover', icon: 'globe', description: 'Discover canvases', route: '/explore' },
            { id: 'favorites' as AppTab, label: 'Saved', icon: 'bookmark', description: 'Saved canvases', route: '/favorites' },
        ],
    },
];

// Mobile bottom nav height including safe area
const MOBILE_NAV_HEIGHT = 56;
const MOBILE_HEADER_HEIGHT = 44;
const DESKTOP_HEADER_HEIGHT = 50;
const SIDEBAR_WIDTH_MOBILE = 280;
const SIDEBAR_WIDTH_DESKTOP = 220;
const SWIPE_CLOSE_THRESHOLD = 80;

// ==========================================
// Sidebar Navigation Item Component
// ==========================================

interface SidebarNavItemProps {
    item: NavItem;
    isActive: boolean;
    onClick: () => void;
}

const SidebarNavItem: React.FC<SidebarNavItemProps> = ({ item, isActive, onClick }) => {
    const [isHovered, setIsHovered] = useState(false);
    const [isPressed, setIsPressed] = useState(false);

    return (
        <button
            className="sn-touch-target sn-sidebar-nav-item"
            style={{
                padding: '12px 12px',
                textAlign: 'left',
                background: isActive
                    ? 'rgba(139, 92, 246, 0.12)'
                    : isHovered
                        ? 'rgba(255, 255, 255, 0.04)'
                        : 'transparent',
                color: isActive
                    ? 'var(--sn-accent-primary, #8b5cf6)'
                    : isHovered
                        ? 'var(--sn-text-primary, #e2e8f0)'
                        : 'var(--sn-text-secondary, #94a3b8)',
                border: isActive
                    ? '1px solid rgba(139, 92, 246, 0.25)'
                    : '1px solid transparent',
                borderRadius: 10,
                cursor: 'pointer',
                fontWeight: isActive ? 600 : 450,
                fontSize: 14,
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                transition: 'all 0.15s ease',
                transform: isPressed ? 'scale(0.98)' : 'scale(1)',
                position: 'relative',
                overflow: 'hidden',
                width: '100%',
                minHeight: 44, // touch target
            }}
            onClick={onClick}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => { setIsHovered(false); setIsPressed(false); }}
            onMouseDown={() => setIsPressed(true)}
            onMouseUp={() => setIsPressed(false)}
            onTouchStart={() => setIsPressed(true)}
            onTouchEnd={() => setIsPressed(false)}
            aria-current={isActive ? 'page' : undefined}
            title={item.description}
        >
            <span
                style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 32,
                    height: 32,
                    borderRadius: 8,
                    background: isActive
                        ? 'rgba(139, 92, 246, 0.2)'
                        : 'rgba(255, 255, 255, 0.03)',
                    flexShrink: 0,
                }}
            >
                <SNIcon
                    name={item.icon}
                    size="sm"
                    style={{
                        color: isActive ? 'var(--sn-accent-primary, #8b5cf6)' : 'currentColor',
                    }}
                />
            </span>
            <span style={{ flex: 1, textAlign: 'left' }}>{item.label}</span>
            {isActive && (
                <span
                    style={{
                        width: 6,
                        height: 6,
                        borderRadius: '50%',
                        background: 'var(--sn-accent-primary, #8b5cf6)',
                        boxShadow: '0 0 8px var(--sn-accent-primary, #8b5cf6)',
                        flexShrink: 0,
                    }}
                />
            )}
        </button>
    );
};

// ==========================================
// Sidebar Group Header Component
// ==========================================

interface SidebarGroupProps {
    label: string;
    children: React.ReactNode;
}

const SidebarGroup: React.FC<SidebarGroupProps> = ({ label, children }) => (
    <div style={{ marginBottom: 16 }}>
        <div
            style={{
                padding: '8px 12px 6px',
                fontWeight: 600,
                color: 'var(--sn-text-tertiary, #64748b)',
                fontSize: '0.65rem',
                textTransform: 'uppercase',
                letterSpacing: '0.12em',
                marginBottom: 4,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
            }}
        >
            <span
                style={{
                    width: 16,
                    height: 1,
                    background: 'linear-gradient(90deg, var(--sn-accent-primary, #8b5cf6) 0%, transparent 100%)',
                    opacity: 0.5,
                }}
            />
            {label}
        </div>
        <nav style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {children}
        </nav>
    </div>
);

// ==========================================
// Swipe-to-close hook for sidebar drawer
// ==========================================

function useSidebarSwipe(
    isOpen: boolean,
    onClose: () => void,
    sidebarRef: React.RefObject<HTMLElement | null>,
) {
    const touchStartX = useRef(0);
    const touchCurrentX = useRef(0);
    const isDragging = useRef(false);
    const [dragOffset, setDragOffset] = useState(0);

    useEffect(() => {
        if (!isOpen) {
            setDragOffset(0);
            return;
        }

        const sidebar = sidebarRef.current;
        if (!sidebar) return;

        const handleTouchStart = (e: TouchEvent) => {
            touchStartX.current = e.touches[0].clientX;
            touchCurrentX.current = e.touches[0].clientX;
            isDragging.current = false;
        };

        const handleTouchMove = (e: TouchEvent) => {
            touchCurrentX.current = e.touches[0].clientX;
            const deltaX = touchCurrentX.current - touchStartX.current;

            // Only allow dragging left (to close)
            if (deltaX < -10) {
                isDragging.current = true;
                setDragOffset(Math.min(0, deltaX));
                e.preventDefault();
            }
        };

        const handleTouchEnd = () => {
            if (isDragging.current) {
                const deltaX = touchCurrentX.current - touchStartX.current;
                if (deltaX < -SWIPE_CLOSE_THRESHOLD) {
                    onClose();
                }
                setDragOffset(0);
            }
            isDragging.current = false;
        };

        sidebar.addEventListener('touchstart', handleTouchStart, { passive: true });
        sidebar.addEventListener('touchmove', handleTouchMove, { passive: false });
        sidebar.addEventListener('touchend', handleTouchEnd, { passive: true });

        return () => {
            sidebar.removeEventListener('touchstart', handleTouchStart);
            sidebar.removeEventListener('touchmove', handleTouchMove);
            sidebar.removeEventListener('touchend', handleTouchEnd);
        };
    }, [isOpen, onClose, sidebarRef]);

    return dragOffset;
}

// ==========================================
// Main DefaultLayout Component
// ==========================================

export const DefaultLayout: React.FC<DefaultLayoutProps> = ({ children, activeTab, onTabChange }) => {
    const { isMobile, isTablet } = useViewport();
    const { hasTouch } = useTouchDevice();
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const navigate = useNavigate();
    const location = useLocation();
    const sidebarRef = useRef<HTMLElement>(null);

    // Get canvas data for navbar display
    const { canvasId: urlCanvasId } = useParams<{ canvasId?: string }>();
    const { profile } = useAuth();
    const userId = profile?.id || 'demo-user-123';
    const { canvases, currentCanvasId, isLoading: canvasLoading } = useCanvasManager(userId);
    const storeCanvasId = useCanvasStore(state => state?.canvasId ?? '');
    const activeCanvasId = urlCanvasId || currentCanvasId || storeCanvasId || 'canvas-1';
    const currentCanvas = canvases.find(c => c.id === activeCanvasId);

    // Theme state for parallax background
    const currentTheme = useThemeStore((s) => s.currentTheme);
    const hasParallaxBackground = currentTheme?.appBackground?.type === 'parallax';

    const showCompactSidebar = isMobile || isTablet;
    const headerHeight = isMobile ? MOBILE_HEADER_HEIGHT : DESKTOP_HEADER_HEIGHT;

    // Close sidebar when navigating on mobile
    useEffect(() => {
        if (showCompactSidebar) {
            setIsSidebarOpen(false);
        }
    }, [location.pathname, showCompactSidebar]);

    // Prevent body scroll when sidebar is open on mobile
    useEffect(() => {
        if (showCompactSidebar && isSidebarOpen) {
            document.body.style.overflow = 'hidden';
            return () => { document.body.style.overflow = ''; };
        }
    }, [showCompactSidebar, isSidebarOpen]);

    const closeSidebar = useCallback(() => setIsSidebarOpen(false), []);
    const dragOffset = useSidebarSwipe(
        showCompactSidebar && isSidebarOpen,
        closeSidebar,
        sidebarRef,
    );

    // Handle navigation item click
    const handleNavItemClick = useCallback((item: NavItem) => {
        if (item.route) {
            navigate(item.route);
        } else if (item.id !== 'create') {
            onTabChange(item.id as AppTab);
        }
        if (showCompactSidebar) setIsSidebarOpen(false);
    }, [navigate, onTabChange, showCompactSidebar]);

    const isNavItemActive = useCallback((item: NavItem): boolean => {
        if (item.route) {
            return location.pathname === item.route || location.pathname.startsWith(item.route + '/');
        }
        return activeTab === item.id;
    }, [activeTab, location.pathname]);

    const handleMobileTabChange = useCallback((tab: MobileTab) => {
        if (tab === 'ai') {
            window.dispatchEvent(new CustomEvent('sn:toggle-ai-sidebar'));
            return;
        }
        onTabChange(mobileTabToAppTab(tab));
    }, [onTabChange]);

    // Sidebar transform for mobile drawer
    const sidebarTransform = showCompactSidebar
        ? isSidebarOpen
            ? `translateX(${dragOffset}px)`
            : 'translateX(-100%)'
        : 'none';

    return (
        <div
            className="sn-default-layout"
            style={{
                display: 'flex',
                flexDirection: 'column',
                height: '100dvh',
                fontFamily: 'system-ui, -apple-system, sans-serif',
                background: hasParallaxBackground ? 'transparent' : 'var(--sn-bg-primary)',
                position: 'relative',
                overflow: 'hidden',
            }}
        >
            {hasParallaxBackground && <ThemedAppBackground />}

            {/* ====== HEADER ====== */}
            <header
                style={{
                    padding: isMobile ? '0 12px' : '0 20px',
                    height: headerHeight,
                    minHeight: headerHeight,
                    background: hasParallaxBackground
                        ? 'var(--sn-glass-bg)'
                        : 'var(--sn-bg-secondary, #1a1a2e)',
                    backdropFilter: hasParallaxBackground
                        ? 'blur(var(--sn-glass-blur-lg, 20px))'
                        : undefined,
                    WebkitBackdropFilter: hasParallaxBackground
                        ? 'blur(var(--sn-glass-blur-lg, 20px))'
                        : undefined,
                    color: 'var(--sn-text-primary, #e2e8f0)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    borderBottom: '1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.3))',
                    flexShrink: 0,
                    position: 'relative',
                    zIndex: 100,
                }}
            >
                {/* Left section */}
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: isMobile ? 6 : 10,
                    minWidth: 0,
                    flex: 1,
                    overflow: 'hidden',
                }}>
                    {/* Hamburger for tablet/mobile */}
                    {showCompactSidebar && (
                        <SNIconButton
                            icon="menu"
                            variant="ghost"
                            size="md"
                            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                            tooltip="Menu"
                            aria-label="Open menu"
                            style={{ flexShrink: 0 }}
                        />
                    )}
                    <h1 style={{
                        margin: 0,
                        fontSize: isMobile ? '1rem' : '1.2rem',
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                    }}>
                        StickerNest
                    </h1>
                    {!isMobile && (
                        <span
                            style={{
                                fontSize: '0.7rem',
                                color: 'var(--sn-accent-tertiary)',
                                background: 'var(--sn-accent-primary-10)',
                                padding: '2px 6px',
                                borderRadius: 4,
                                flexShrink: 0,
                            }}
                        >
                            Alpha
                        </span>
                    )}

                    {/* Canvas info - desktop/tablet only */}
                    {activeTab === 'canvas' && !isMobile && currentCanvas && (
                        <>
                            <div style={{
                                width: 1,
                                height: 20,
                                background: 'var(--sn-border-primary, rgba(139, 92, 246, 0.2))',
                                margin: '0 8px',
                                flexShrink: 0,
                            }} />
                            <h2 style={{
                                margin: 0,
                                fontSize: '0.9rem',
                                fontWeight: 600,
                                color: 'var(--sn-text-primary, #e2e8f0)',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                maxWidth: 200,
                            }}>
                                {currentCanvas.name}
                            </h2>
                        </>
                    )}
                </div>

                {/* Right section - actions */}
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: isMobile ? 4 : 8,
                    flexShrink: 0,
                }}>
                    {/* Quick nav icons - desktop only */}
                    {!isMobile && !isTablet && (
                        <>
                            <SNIconButton
                                icon="user"
                                variant="ghost"
                                size="sm"
                                onClick={() => navigate('/profile')}
                                tooltip="My Profile"
                                aria-label="My Profile"
                            />
                            <SNIconButton
                                icon="compass"
                                variant="ghost"
                                size="sm"
                                onClick={() => navigate('/explore')}
                                tooltip="Explore"
                                aria-label="Explore"
                            />
                            <SNIconButton
                                icon="heart"
                                variant="ghost"
                                size="sm"
                                onClick={() => navigate('/favorites')}
                                tooltip="Favorites"
                                aria-label="Favorites"
                            />
                            <div style={{
                                width: 1,
                                height: 20,
                                background: 'var(--sn-border-primary)',
                                margin: '0 4px',
                            }} />
                        </>
                    )}
                    {/* Widgets+ button on mobile (quick add) */}
                    {isMobile && activeTab === 'canvas' && (
                        <button
                            onClick={() => onTabChange('library')}
                            style={{
                                padding: '6px 10px',
                                background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.8), rgba(139, 92, 246, 0.8))',
                                color: 'white',
                                border: 'none',
                                borderRadius: 8,
                                fontSize: 12,
                                fontWeight: 600,
                                cursor: 'pointer',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 4,
                                minHeight: 32,
                            }}
                        >
                            <SNIcon name="add" size="xs" />
                            Widgets
                        </button>
                    )}
                    <ProfileButton size="sm" />
                </div>
            </header>

            {/* ====== MAIN AREA (sidebar + content) ====== */}
            <div style={{ display: 'flex', flex: 1, overflow: 'hidden', position: 'relative' }}>

                {/* ====== SIDEBAR BACKDROP (mobile/tablet) ====== */}
                {showCompactSidebar && (
                    <div
                        className="sn-layout-backdrop"
                        onClick={closeSidebar}
                        style={{
                            position: 'fixed',
                            inset: 0,
                            background: 'rgba(0, 0, 0, 0.5)',
                            backdropFilter: 'blur(4px)',
                            WebkitBackdropFilter: 'blur(4px)',
                            zIndex: 199,
                            opacity: isSidebarOpen ? 1 : 0,
                            pointerEvents: isSidebarOpen ? 'auto' : 'none',
                            transition: 'opacity 0.25s ease',
                        }}
                        aria-hidden="true"
                    />
                )}

                {/* ====== SIDEBAR ====== */}
                <aside
                    ref={sidebarRef}
                    className="sn-layout-sidebar"
                    style={{
                        width: showCompactSidebar ? SIDEBAR_WIDTH_MOBILE : SIDEBAR_WIDTH_DESKTOP,
                        background: 'linear-gradient(180deg, rgba(15, 15, 36, 0.95) 0%, rgba(15, 15, 36, 0.98) 100%)',
                        borderRight: '1px solid rgba(139, 92, 246, 0.15)',
                        display: 'flex',
                        flexDirection: 'column',
                        position: showCompactSidebar ? 'fixed' : 'relative',
                        top: showCompactSidebar ? 0 : 0,
                        left: 0,
                        bottom: 0,
                        zIndex: showCompactSidebar ? 200 : 1,
                        backdropFilter: 'blur(24px) saturate(1.2)',
                        WebkitBackdropFilter: 'blur(24px) saturate(1.2)',
                        boxShadow: showCompactSidebar
                            ? '4px 0 32px rgba(0, 0, 0, 0.5)'
                            : '4px 0 32px rgba(0, 0, 0, 0.3), inset 1px 0 0 rgba(255, 255, 255, 0.03)',
                        transform: sidebarTransform,
                        transition: dragOffset !== 0
                            ? 'none'
                            : 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                        willChange: 'transform',
                        flexShrink: 0,
                        overflowY: 'auto',
                        overflowX: 'hidden',
                        WebkitOverflowScrolling: 'touch',
                    }}
                    role="navigation"
                    aria-label="Main navigation"
                >
                    {/* Close button at top for mobile drawer */}
                    {showCompactSidebar && (
                        <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '12px 12px 8px',
                            borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
                        }}>
                            <span style={{
                                fontSize: 15,
                                fontWeight: 600,
                                color: 'var(--sn-text-primary, #e2e8f0)',
                            }}>
                                StickerNest
                            </span>
                            <SNIconButton
                                icon="close"
                                variant="ghost"
                                size="md"
                                onClick={closeSidebar}
                                tooltip="Close menu"
                                aria-label="Close menu"
                            />
                        </div>
                    )}

                    {/* Create Canvas Button */}
                    <div style={{ padding: '12px 12px 8px' }}>
                        <button
                            onClick={() => { navigate('/create'); closeSidebar(); }}
                            style={{
                                width: '100%',
                                padding: '12px 16px',
                                background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.9), rgba(139, 92, 246, 0.9), rgba(168, 85, 247, 0.9))',
                                color: 'white',
                                border: '1px solid rgba(255, 255, 255, 0.2)',
                                borderRadius: 12,
                                cursor: 'pointer',
                                fontWeight: 600,
                                fontSize: 14,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 8,
                                minHeight: 44,
                                boxShadow: '0 4px 20px rgba(139, 92, 246, 0.35)',
                            }}
                        >
                            <SNIcon name="sparkles" size="sm" />
                            New Canvas
                        </button>
                    </div>

                    {/* Quick Actions */}
                    <div style={{ padding: '0 12px 8px', display: 'flex', gap: 6 }}>
                        <button
                            onClick={() => { navigate('/settings'); closeSidebar(); }}
                            style={{
                                flex: 1,
                                padding: '8px 10px',
                                background: 'rgba(255, 255, 255, 0.04)',
                                color: 'var(--sn-text-secondary, #94a3b8)',
                                border: '1px solid rgba(255, 255, 255, 0.06)',
                                borderRadius: 8,
                                cursor: 'pointer',
                                fontSize: 12,
                                fontWeight: 500,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 5,
                                minHeight: 36,
                            }}
                            title="Settings"
                        >
                            <SNIcon name="sliders" size="xs" />
                            Settings
                        </button>
                        <button
                            onClick={() => {
                                window.dispatchEvent(new CustomEvent('sn:toggle-ai-sidebar'));
                                closeSidebar();
                            }}
                            style={{
                                flex: 1,
                                padding: '8px 10px',
                                background: 'rgba(139, 92, 246, 0.08)',
                                color: 'var(--sn-accent-primary, #8b5cf6)',
                                border: '1px solid rgba(139, 92, 246, 0.15)',
                                borderRadius: 8,
                                cursor: 'pointer',
                                fontSize: 12,
                                fontWeight: 500,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 5,
                                minHeight: 36,
                            }}
                            title="AI Assistant"
                        >
                            <SNIcon name="ai" size="xs" />
                            AI
                        </button>
                    </div>

                    {/* Divider */}
                    <div style={{
                        margin: '4px 16px 8px',
                        height: 1,
                        background: 'linear-gradient(90deg, transparent 0%, rgba(139, 92, 246, 0.2) 50%, transparent 100%)',
                    }} />

                    {/* Grouped Navigation */}
                    <div style={{ flex: 1, overflowY: 'auto', padding: '4px 8px 0' }}>
                        {NAV_GROUPS.map((group) => (
                            <SidebarGroup key={group.label} label={group.label}>
                                {group.items.map((item) => (
                                    <SidebarNavItem
                                        key={item.id}
                                        item={item}
                                        isActive={isNavItemActive(item)}
                                        onClick={() => handleNavItemClick(item)}
                                    />
                                ))}
                            </SidebarGroup>
                        ))}
                    </div>

                    {/* User Profile Section at bottom */}
                    <div
                        style={{
                            padding: '12px',
                            margin: '8px',
                            marginTop: 'auto',
                            background: 'rgba(255, 255, 255, 0.03)',
                            border: '1px solid rgba(255, 255, 255, 0.05)',
                            borderRadius: 12,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 10,
                        }}
                    >
                        <ProfileButton size="sm" showDropdown={true} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{
                                fontSize: 12,
                                fontWeight: 600,
                                color: 'var(--sn-text-primary, #e2e8f0)',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                            }}>
                                {profile?.username || 'Guest'}
                            </div>
                            <div style={{
                                fontSize: 10,
                                color: 'var(--sn-text-tertiary, #64748b)',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 4,
                            }}>
                                <span style={{
                                    width: 5,
                                    height: 5,
                                    borderRadius: '50%',
                                    background: '#22c55e',
                                    boxShadow: '0 0 6px #22c55e',
                                }} />
                                Online
                            </div>
                        </div>
                    </div>
                </aside>

                {/* ====== MAIN CONTENT ====== */}
                <main
                    style={{
                        flex: 1,
                        position: 'relative',
                        overflow: 'hidden',
                        display: 'flex',
                        flexDirection: 'column',
                        minWidth: 0,
                    }}
                >
                    {children}
                </main>
            </div>

            {/* ====== MOBILE BOTTOM NAV ====== */}
            {isMobile && (
                <nav
                    style={{
                        height: MOBILE_NAV_HEIGHT,
                        minHeight: MOBILE_NAV_HEIGHT,
                        background: hasParallaxBackground
                            ? 'var(--sn-glass-bg-heavy, rgba(15, 15, 36, 0.95))'
                            : 'var(--sn-bg-secondary, #1a1a2e)',
                        borderTop: '1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.3))',
                        backdropFilter: 'blur(20px)',
                        WebkitBackdropFilter: 'blur(20px)',
                        flexShrink: 0,
                        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
                        zIndex: 100,
                    }}
                >
                    <MobileNav
                        activeTab={appTabToMobileTab(activeTab)}
                        onTabChange={handleMobileTabChange}
                        debugEnabled={false}
                    />
                </nav>
            )}
        </div>
    );
};

// ==========================================
// Helper Functions
// ==========================================

function getTabTitle(tab: AppTab): string {
    switch (tab) {
        case 'canvas': return 'Canvas';
        case 'library': return 'Widget Library';
        case 'lab': return 'Widget Lab';
        case 'debug': return 'Debug Panel';
        case 'gallery': return 'My Canvases';
        case 'explore': return 'Explore';
        case 'settings': return 'Settings';
        default: return tab;
    }
}

function getTabIcon(tab: AppTab): IconName {
    switch (tab) {
        case 'canvas': return 'palette';
        case 'library': return 'library';
        case 'lab': return 'flask';
        case 'debug': return 'bug';
        case 'gallery': return 'images';
        case 'explore': return 'compass';
        case 'settings': return 'settings';
        default: return 'file';
    }
}

// ==========================================
// Global Focus & Animation Styles
// ==========================================

if (typeof document !== 'undefined') {
    const styleId = 'sn-layout-focus-styles';
    if (!document.getElementById(styleId)) {
        const style = document.createElement('style');
        style.id = styleId;
        style.textContent = `
            /* Focus visible styles for keyboard navigation */
            .sn-touch-target:focus-visible,
            .sn-sidebar-nav-item:focus-visible,
            .sn-desktop-tab:focus-visible {
                outline: 2px solid var(--sn-accent-primary);
                outline-offset: 2px;
                box-shadow: 0 0 0 4px var(--sn-accent-primary-20);
            }

            /* Remove default focus outline when using mouse */
            .sn-touch-target:focus:not(:focus-visible),
            .sn-sidebar-nav-item:focus:not(:focus-visible),
            .sn-desktop-tab:focus:not(:focus-visible) {
                outline: none;
            }

            /* Backdrop fade animation */
            .sn-layout-backdrop {
                will-change: opacity;
            }

            /* Reduced motion preference */
            @media (prefers-reduced-motion: reduce) {
                .sn-touch-target,
                .sn-sidebar-nav-item,
                .sn-desktop-tab,
                .sn-layout-sidebar,
                .sn-layout-backdrop {
                    animation: none !important;
                    transition-duration: 0.01ms !important;
                }
            }

            /* Prevent overscroll on mobile */
            .sn-default-layout {
                overscroll-behavior: none;
                -webkit-overflow-scrolling: touch;
            }

            /* Mobile-specific: prevent pull-to-refresh interfering */
            @media (max-width: 768px) {
                .sn-default-layout {
                    touch-action: manipulation;
                }
            }
        `;
        document.head.appendChild(style);
    }
}

export default DefaultLayout;
