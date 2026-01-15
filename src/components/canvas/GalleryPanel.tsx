/**
 * StickerNest v2 - Gallery Panel
 *
 * Collapsible side panel for browsing and switching between canvases.
 * Features tabs for Public, Private, Favorites, and Multiuser.
 */

import React, { useState, useCallback, useMemo } from 'react';
import { X, Globe, Lock, Star, Users, Plus, RefreshCw, Loader2 } from 'lucide-react';
import { useCanvasManager, type CanvasListItem } from '../../services/canvasManager';
import { useAuth } from '../../contexts/AuthContext';
import { GalleryPanelItem } from './GalleryPanelItem';
import styles from './GalleryPanel.module.css';

// =============================================================================
// Types
// =============================================================================

export type GalleryTab = 'public' | 'private' | 'favorites' | 'multiuser';

export interface GalleryPanelProps {
  /** Panel open state */
  isOpen: boolean;
  /** Close callback */
  onClose: () => void;
  /** Canvas selection callback */
  onSelectCanvas: (canvasId: string) => void;
  /** Currently active canvas ID */
  currentCanvasId: string;
  /** Create new canvas callback */
  onCreateCanvas?: () => void;
}

// =============================================================================
// Component
// =============================================================================

export const GalleryPanel: React.FC<GalleryPanelProps> = ({
  isOpen,
  onClose,
  onSelectCanvas,
  currentCanvasId,
  onCreateCanvas,
}) => {
  const { profile } = useAuth();
  const userId = profile?.id || 'demo-user';

  // Active tab
  const [activeTab, setActiveTab] = useState<GalleryTab>('private');

  // Canvas manager for user's canvases
  const {
    canvases: allCanvases,
    isLoading,
    refreshCanvases,
  } = useCanvasManager(userId);

  // Filter canvases by visibility/favorites/multiuser
  const filteredCanvases = useMemo(() => {
    switch (activeTab) {
      case 'public':
        return allCanvases.filter(c => c.visibility === 'public');
      case 'private':
        return allCanvases.filter(c => c.visibility === 'private' || c.visibility === 'unlisted');
      case 'favorites':
        // For now, show all canvases in favorites tab (would need favorite flag in data)
        // TODO: Filter by isFavorite flag when available
        return allCanvases;
      case 'multiuser':
        // TODO: Filter by hasCollaborators or isShared flag when available
        // For now, show public canvases as they're typically multiuser-ready
        return allCanvases.filter(c => c.visibility === 'public');
      default:
        return allCanvases;
    }
  }, [allCanvases, activeTab]);

  // Refresh handler
  const handleRefresh = useCallback(() => {
    refreshCanvases();
  }, [refreshCanvases]);

  return (
    <div className={`${styles.panel} ${isOpen ? styles.open : ''}`}>
      {/* Header */}
      <header className={styles.header}>
        <h3 className={styles.title}>Canvas Gallery</h3>
        <div className={styles.headerActions}>
          <button
            className={styles.iconButton}
            onClick={handleRefresh}
            title="Refresh"
            disabled={isLoading}
          >
            {isLoading ? <Loader2 size={16} className={styles.spinner} /> : <RefreshCw size={16} />}
          </button>
          <button
            className={styles.iconButton}
            onClick={onClose}
            title="Close panel"
          >
            <X size={18} />
          </button>
        </div>
      </header>

      {/* Tabs */}
      <div className={styles.tabs}>
        <button
          className={`${styles.tab} ${activeTab === 'public' ? styles.activeTab : ''}`}
          onClick={() => setActiveTab('public')}
        >
          <Globe size={14} />
          <span>Public</span>
        </button>
        <button
          className={`${styles.tab} ${activeTab === 'private' ? styles.activeTab : ''}`}
          onClick={() => setActiveTab('private')}
        >
          <Lock size={14} />
          <span>Private</span>
        </button>
        <button
          className={`${styles.tab} ${activeTab === 'favorites' ? styles.activeTab : ''}`}
          onClick={() => setActiveTab('favorites')}
        >
          <Star size={14} />
          <span>Favorites</span>
        </button>
        <button
          className={`${styles.tab} ${activeTab === 'multiuser' ? styles.activeTab : ''}`}
          onClick={() => setActiveTab('multiuser')}
        >
          <Users size={14} />
          <span>Multiuser</span>
        </button>
      </div>

      {/* Canvas List */}
      <div className={styles.content}>
        {/* Create New Button */}
        {onCreateCanvas && (
          <button
            className={styles.createButton}
            onClick={onCreateCanvas}
          >
            <Plus size={16} />
            <span>New Canvas</span>
          </button>
        )}

        {/* Loading State */}
        {isLoading && filteredCanvases.length === 0 && (
          <div className={styles.loadingState}>
            <Loader2 size={24} className={styles.spinner} />
            <span>Loading canvases...</span>
          </div>
        )}

        {/* Empty State */}
        {!isLoading && filteredCanvases.length === 0 && (
          <div className={styles.emptyState}>
            {activeTab === 'public' && (
              <>
                <Globe size={32} strokeWidth={1} />
                <span>No public canvases</span>
                <p className={styles.emptyHint}>
                  Make a canvas public to share it with everyone
                </p>
              </>
            )}
            {activeTab === 'private' && (
              <>
                <Lock size={32} strokeWidth={1} />
                <span>No private canvases</span>
                {onCreateCanvas && (
                  <button
                    className={styles.emptyCreateButton}
                    onClick={onCreateCanvas}
                  >
                    Create your first canvas
                  </button>
                )}
              </>
            )}
            {activeTab === 'favorites' && (
              <>
                <Star size={32} strokeWidth={1} />
                <span>No favorites yet</span>
                <p className={styles.emptyHint}>
                  Star canvases to add them to favorites
                </p>
              </>
            )}
            {activeTab === 'multiuser' && (
              <>
                <Users size={32} strokeWidth={1} />
                <span>No multiuser canvases</span>
                <p className={styles.emptyHint}>
                  Create or join a collaborative canvas session
                </p>
              </>
            )}
          </div>
        )}

        {/* Canvas List */}
        <div className={styles.canvasList}>
          {filteredCanvases.map((canvas) => (
            <GalleryPanelItem
              key={canvas.id}
              canvas={canvas}
              isActive={canvas.id === currentCanvasId}
              onClick={() => onSelectCanvas(canvas.id)}
              showOwner={false}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default GalleryPanel;
