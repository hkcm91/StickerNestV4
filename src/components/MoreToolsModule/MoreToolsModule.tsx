/**
 * StickerNest v3 - More Tools Module
 *
 * Mobile-friendly popup/bottom sheet containing advanced canvas tools.
 * Triggered from the "More Tools" button in the toolbar.
 *
 * Scalable architecture:
 * - Tab-based navigation for multiple tool categories
 * - Easy to add new tool tabs (Transform, Debug, etc.)
 * - Responsive: bottom sheet on mobile, side panel on desktop
 *
 * Current Tools:
 * - Hierarchy: Widget parent-child tree visualization
 * - Transform: Widget position/rotation/scale controls (future)
 * - Debug: Development tools and state inspection (future)
 */

import React, { useState, useCallback, useEffect } from 'react';
import { useViewport, useSafeArea, useScrollLock } from '../../hooks/useResponsive';
import { useToolStore, useActiveTool } from '../../state/useToolStore';
import { useCanvasStore } from '../../state/useCanvasStore';
import { SNIcon, type IconName } from '../../shared-ui/SNIcon';
import { HierarchyTreeView } from './HierarchyTreeView';

// ============================================
// Types
// ============================================

type ToolTab = 'hierarchy' | 'transform' | 'debug';

interface TabConfig {
  id: ToolTab;
  label: string;
  icon: IconName;
  enabled: boolean;
}

// ============================================
// Tab Configuration
// ============================================

const TABS: TabConfig[] = [
  { id: 'hierarchy', label: 'Hierarchy', icon: 'layers', enabled: true },
  { id: 'transform', label: 'Transform', icon: 'move', enabled: false },
  { id: 'debug', label: 'Debug', icon: 'bug', enabled: false },
];

// ============================================
// Tab Button Component
// ============================================

interface TabButtonProps {
  tab: TabConfig;
  active: boolean;
  onClick: () => void;
}

const TabButton: React.FC<TabButtonProps> = ({ tab, active, onClick }) => (
  <button
    onClick={onClick}
    disabled={!tab.enabled}
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '10px 16px',
      minHeight: 44, // Touch-friendly
      background: active
        ? 'rgba(139, 92, 246, 0.15)'
        : 'transparent',
      border: 'none',
      borderRadius: 8,
      color: active ? '#a78bfa' : tab.enabled ? '#94a3b8' : '#4b5563',
      fontSize: 14,
      fontWeight: active ? 600 : 400,
      cursor: tab.enabled ? 'pointer' : 'not-allowed',
      transition: 'all 0.15s ease',
      opacity: tab.enabled ? 1 : 0.5,
    }}
  >
    <SNIcon name={tab.icon} size="sm" />
    <span>{tab.label}</span>
    {!tab.enabled && (
      <span style={{ fontSize: 10, color: '#64748b' }}>Soon</span>
    )}
  </button>
);

// ============================================
// Main Component
// ============================================

export interface MoreToolsModuleProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MoreToolsModule: React.FC<MoreToolsModuleProps> = ({
  isOpen,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<ToolTab>('hierarchy');
  const [isDragging, setIsDragging] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [startY, setStartY] = useState(0);

  // Responsive hooks
  const { isMobile, isTablet } = useViewport();
  const safeArea = useSafeArea();
  const useMobileLayout = isMobile || isTablet;

  // Lock scroll when open on mobile
  useScrollLock(isOpen && useMobileLayout);

  // Selection state from canvas store
  const selectedIds = useCanvasStore(state => state?.selection?.selectedIds ?? new Set());

  // Close on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Handle selection from hierarchy
  const handleSelect = useCallback((nodeId: string) => {
    // Selection is handled in HierarchyTreeView
  }, []);

  if (!isOpen) return null;

  // Render tab content
  const renderTabContent = () => {
    switch (activeTab) {
      case 'hierarchy':
        return (
          <HierarchyTreeView
            onSelect={handleSelect}
            selectedIds={selectedIds}
            compact={useMobileLayout}
          />
        );
      case 'transform':
        return (
          <div style={placeholderStyles}>
            <SNIcon name="move" size="lg" />
            <p>Transform controls coming soon</p>
            <p style={{ fontSize: 12, color: '#64748b' }}>
              Adjust position, rotation, and scale
            </p>
          </div>
        );
      case 'debug':
        return (
          <div style={placeholderStyles}>
            <SNIcon name="bug" size="lg" />
            <p>Debug tools coming soon</p>
            <p style={{ fontSize: 12, color: '#64748b' }}>
              Inspect state and performance
            </p>
          </div>
        );
      default:
        return null;
    }
  };

  // Mobile Bottom Sheet Layout
  if (useMobileLayout) {
    return (
      <>
        {/* Backdrop */}
        <div
          onClick={onClose}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.5)',
            backdropFilter: 'blur(4px)',
            WebkitBackdropFilter: 'blur(4px)',
            zIndex: 999,
            animation: 'sn-fade-in 0.2s ease',
          }}
        />

        {/* Sheet */}
        <div
          style={{
            position: 'fixed',
            bottom: 0,
            left: 0,
            right: 0,
            height: '70vh',
            maxHeight: `calc(100vh - ${safeArea.top}px - 20px)`,
            background: 'var(--sn-bg-secondary, #12122a)',
            borderRadius: '20px 20px 0 0',
            zIndex: 1000,
            paddingBottom: `${safeArea.bottom}px`,
            animation: 'sn-slide-up 0.3s ease',
            transform: isDragging ? `translateY(${Math.max(0, dragY)}px)` : 'none',
            transition: isDragging ? 'none' : 'transform 0.2s ease',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Drag Handle */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              padding: '12px 0 8px',
              cursor: 'grab',
              touchAction: 'none',
            }}
            onTouchStart={(e) => {
              setIsDragging(true);
              setStartY(e.touches[0].clientY);
              setDragY(0);
            }}
            onTouchMove={(e) => {
              if (isDragging) {
                const deltaY = e.touches[0].clientY - startY;
                setDragY(Math.max(0, deltaY));
              }
            }}
            onTouchEnd={() => {
              setIsDragging(false);
              if (dragY > 100) {
                onClose();
              }
              setDragY(0);
            }}
          >
            <div
              style={{
                width: 36,
                height: 4,
                background: '#64748b',
                borderRadius: 9999,
              }}
            />
          </div>

          {/* Header */}
          <div style={headerStyles}>
            <h2 style={titleStyles}>Tools</h2>
            <button onClick={onClose} style={closeButtonStyles}>
              <SNIcon name="x" size="sm" />
            </button>
          </div>

          {/* Tabs */}
          <div style={tabsContainerStyles}>
            {TABS.map(tab => (
              <TabButton
                key={tab.id}
                tab={tab}
                active={activeTab === tab.id}
                onClick={() => tab.enabled && setActiveTab(tab.id)}
              />
            ))}
          </div>

          {/* Content */}
          <div style={contentStyles}>
            {renderTabContent()}
          </div>
        </div>
      </>
    );
  }

  // Desktop Side Panel Layout
  return (
    <>
      {/* Backdrop (lighter on desktop) */}
      <div
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0, 0, 0, 0.3)',
          zIndex: 999,
        }}
      />

      {/* Panel */}
      <div
        style={{
          position: 'fixed',
          top: 80, // Below header
          right: 16,
          width: 320,
          maxHeight: 'calc(100vh - 100px)',
          background: 'var(--sn-bg-secondary, #12122a)',
          borderRadius: 16,
          border: '1px solid rgba(139, 92, 246, 0.15)',
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
          zIndex: 1000,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div style={headerStyles}>
          <h2 style={titleStyles}>Tools</h2>
          <button onClick={onClose} style={closeButtonStyles}>
            <SNIcon name="x" size="sm" />
          </button>
        </div>

        {/* Tabs */}
        <div style={tabsContainerStyles}>
          {TABS.map(tab => (
            <TabButton
              key={tab.id}
              tab={tab}
              active={activeTab === tab.id}
              onClick={() => tab.enabled && setActiveTab(tab.id)}
            />
          ))}
        </div>

        {/* Content */}
        <div style={contentStyles}>
          {renderTabContent()}
        </div>
      </div>
    </>
  );
};

// ============================================
// Styles
// ============================================

const headerStyles: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '8px 16px 12px',
  borderBottom: '1px solid rgba(139, 92, 246, 0.1)',
};

const titleStyles: React.CSSProperties = {
  fontSize: 16,
  fontWeight: 600,
  color: '#f1f5f9',
  margin: 0,
};

const closeButtonStyles: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: 32,
  height: 32,
  padding: 0,
  background: 'transparent',
  border: 'none',
  borderRadius: 8,
  color: '#94a3b8',
  cursor: 'pointer',
};

const tabsContainerStyles: React.CSSProperties = {
  display: 'flex',
  gap: 4,
  padding: '8px 12px',
  borderBottom: '1px solid rgba(139, 92, 246, 0.1)',
  overflowX: 'auto',
};

const contentStyles: React.CSSProperties = {
  flex: 1,
  padding: 12,
  overflowY: 'auto',
};

const placeholderStyles: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 32,
  color: '#64748b',
  textAlign: 'center',
};

export default MoreToolsModule;
