/**
 * StickerNest v2 - Database Manager Slideout Container
 *
 * A slide-out panel container for the Database Manager.
 * Handles positioning, animations, and panel state from the store.
 * Similar to LibrarySlideoutContainer but opens from the right side.
 */

import React from 'react';
import { X } from 'lucide-react';
import { useDatabaseManagerStore } from '../../state/useDatabaseManagerStore';
import { DatabaseManager } from './DatabaseManager';

// ============================================
// Constants
// ============================================

const PANEL_WIDTH = 420;

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  overlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0, 0, 0, 0.4)',
    zIndex: 199,
    transition: 'opacity 0.3s ease',
  },

  panel: {
    position: 'fixed',
    top: 0,
    right: 0,
    bottom: 0,
    width: PANEL_WIDTH,
    zIndex: 200,
    display: 'flex',
    flexDirection: 'column',
    background: 'var(--sn-glass-bg-heavy, rgba(15, 15, 25, 0.98))',
    backdropFilter: 'blur(16px)',
    WebkitBackdropFilter: 'blur(16px)',
    borderLeft: '1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.2))',
    boxShadow: '-4px 0 24px rgba(0, 0, 0, 0.4)',
    transition: 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
  },

  header: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '12px 16px',
    borderBottom: '1px solid var(--sn-border-primary, rgba(139, 92, 246, 0.2))',
    background: 'rgba(0, 0, 0, 0.2)',
  },

  title: {
    fontSize: 14,
    fontWeight: 600,
    color: 'rgba(255, 255, 255, 0.9)',
    margin: 0,
  },

  closeButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 28,
    padding: 0,
    background: 'transparent',
    border: 'none',
    borderRadius: 6,
    cursor: 'pointer',
    color: 'rgba(255, 255, 255, 0.5)',
    transition: 'all 150ms ease',
  },

  content: {
    flex: 1,
    overflow: 'hidden',
  },
};

// ============================================
// Component
// ============================================

export const DatabaseManagerSlideout: React.FC = () => {
  const isOpen = useDatabaseManagerStore((s) => s.isOpen);
  const close = useDatabaseManagerStore((s) => s.close);

  // Debug logging
  React.useEffect(() => {
    console.log('[DatabaseManagerSlideout] Component mounted');
  }, []);

  React.useEffect(() => {
    console.log('[DatabaseManagerSlideout] isOpen changed:', isOpen);
  }, [isOpen]);

  // Handle escape key
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        close();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, close]);

  if (!isOpen) {
    return null;
  }

  return (
    <>
      {/* Overlay */}
      <div
        style={{
          ...styles.overlay,
          opacity: isOpen ? 1 : 0,
          pointerEvents: isOpen ? 'auto' : 'none',
        }}
        onClick={close}
        aria-hidden="true"
      />

      {/* Panel */}
      <div
        style={{
          ...styles.panel,
          transform: isOpen ? 'translateX(0)' : 'translateX(100%)',
        }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="database-manager-title"
      >
        {/* Header */}
        <div style={styles.header}>
          <h2 id="database-manager-title" style={styles.title}>
            Data Sources
          </h2>
          <button
            style={styles.closeButton}
            onClick={close}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)';
              e.currentTarget.style.color = 'rgba(255, 255, 255, 0.8)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'transparent';
              e.currentTarget.style.color = 'rgba(255, 255, 255, 0.5)';
            }}
            aria-label="Close panel"
          >
            <X size={16} />
          </button>
        </div>

        {/* Content */}
        <div style={styles.content}>
          <DatabaseManager />
        </div>
      </div>
    </>
  );
};

export default DatabaseManagerSlideout;
