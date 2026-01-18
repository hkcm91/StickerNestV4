/**
 * StickerNest v2 - Library Tab Bar
 *
 * Tab navigation for the library panel.
 * Features:
 * - Icon + label tabs
 * - Active tab indicator with animation
 * - Badge counts for each tab
 * - Extensible tab configuration
 */

import React, { useCallback } from 'react';
import { Puzzle, Image, Upload, Sparkles, ShoppingBag, Workflow, Star, Heart } from 'lucide-react';
import { useLibraryStore, type LibraryTab } from '../../state/useLibraryStore';

// ============================================
// Types
// ============================================

interface TabConfig {
  id: LibraryTab;
  label: string;
  icon: React.ReactNode;
  badgeCount?: number;
}

interface LibraryTabBarProps {
  /** Optional callback when tab changes */
  onTabChange?: (tab: LibraryTab) => void;
  /** Optional badge counts for each tab */
  badgeCounts?: Partial<Record<LibraryTab, number>>;
}

// ============================================
// Constants
// ============================================

const DEFAULT_TABS: TabConfig[] = [
  { id: 'marketplace', label: 'Browse', icon: <ShoppingBag size={14} /> },
  { id: 'widgets', label: 'Widgets', icon: <Puzzle size={14} /> },
  { id: 'stickers', label: 'Stickers', icon: <Image size={14} /> },
  { id: 'pipelines', label: 'Pipes', icon: <Workflow size={14} /> },
  { id: 'saved', label: 'Saved', icon: <Heart size={14} /> },
];

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    gap: 2,
    padding: '4px 8px',
    height: 36,
    background: 'var(--lib-tab-bg, rgba(0, 0, 0, 0.15))',
    borderBottom: '1px solid var(--lib-border-secondary, rgba(255, 255, 255, 0.04))',
  },

  tab: {
    flex: 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    padding: '4px 6px',
    background: 'transparent',
    border: 'none',
    borderRadius: 6,
    cursor: 'pointer',
    transition: 'all 120ms ease',
    position: 'relative',
    minWidth: 0,
  },

  tabActive: {
    background: 'var(--lib-tab-active-bg, rgba(139, 92, 246, 0.15))',
  },

  tabHover: {
    background: 'var(--lib-tab-hover-bg, rgba(255, 255, 255, 0.05))',
  },

  tabIcon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: 'inherit',
    flexShrink: 0,
  },

  tabLabel: {
    fontSize: 11,
    fontWeight: 500,
    color: 'inherit',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },

  badge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 14,
    height: 14,
    padding: '0 3px',
    borderRadius: 7,
    fontSize: 8,
    fontWeight: 600,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'var(--lib-tab-badge-bg, linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%))',
    color: 'var(--lib-tab-badge-color, #fff)',
  },

  activeIndicator: {
    position: 'absolute',
    bottom: 0,
    left: '50%',
    transform: 'translateX(-50%)',
    width: 24,
    height: 2,
    borderRadius: '2px 2px 0 0',
    background: 'var(--lib-tab-indicator-bg, linear-gradient(90deg, #8b5cf6 0%, #a78bfa 100%))',
  },
};

// ============================================
// Component
// ============================================

export const LibraryTabBar: React.FC<LibraryTabBarProps> = ({
  onTabChange,
  badgeCounts = {},
}) => {
  const activeTab = useLibraryStore((s) => s.activeTab);
  const setActiveTab = useLibraryStore((s) => s.setActiveTab);

  const [hoveredTab, setHoveredTab] = React.useState<LibraryTab | null>(null);

  const handleTabClick = useCallback(
    (tabId: LibraryTab) => {
      setActiveTab(tabId);
      onTabChange?.(tabId);
    },
    [setActiveTab, onTabChange]
  );

  return (
    <div style={styles.container}>
      {DEFAULT_TABS.map((tab) => {
        const isActive = activeTab === tab.id;
        const isHovered = hoveredTab === tab.id && !isActive;
        const badgeCount = badgeCounts[tab.id] || tab.badgeCount;

        return (
          <button
            key={tab.id}
            style={{
              ...styles.tab,
              ...(isActive ? styles.tabActive : {}),
              ...(isHovered ? styles.tabHover : {}),
              color: isActive ? 'var(--lib-tab-active-color, #a78bfa)' : 'var(--lib-tab-inactive-color, rgba(255, 255, 255, 0.5))',
            }}
            onClick={() => handleTabClick(tab.id)}
            onMouseEnter={() => setHoveredTab(tab.id)}
            onMouseLeave={() => setHoveredTab(null)}
            title={tab.label}
          >
            <span style={styles.tabIcon}>{tab.icon}</span>
            <span style={styles.tabLabel}>{tab.label}</span>

            {badgeCount !== undefined && badgeCount > 0 && (
              <span style={styles.badge}>{badgeCount > 99 ? '99+' : badgeCount}</span>
            )}

            {isActive && <div style={styles.activeIndicator} />}
          </button>
        );
      })}
    </div>
  );
};

export default LibraryTabBar;
