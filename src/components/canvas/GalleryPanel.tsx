/**
 * StickerNest v2 - Gallery Panel
 *
 * Collapsible side panel for browsing and switching between canvases.
 * Features tabs for My Canvases, Shared, and Explore.
 */

import React, { useState, useEffect, useCallback } from 'react';
import { X, FolderOpen, Users, Globe, Plus, RefreshCw, Loader2 } from 'lucide-react';
import { useCanvasManager, type CanvasListItem } from '../../services/canvasManager';
import { useExploreStore } from '../../state/useExploreStore';
import { useAuth } from '../../contexts/AuthContext';
import { GalleryPanelItem } from './GalleryPanelItem';
import type { CanvasPreview } from '../../types/profile';
import styles from './GalleryPanel.module.css';

// =============================================================================
// Types
// =============================================================================

export type GalleryTab = 'my' | 'shared' | 'explore';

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
  const { profile, isAuthenticated } = useAuth();
  const userId = profile?.id || 'demo-user';

  // Active tab
  const [activeTab, setActiveTab] = useState<GalleryTab>('my');

  // Canvas manager for user's canvases
  const {
    canvases: myCanvases,
    isLoading: isLoadingMy,
    refreshCanvases,
  } = useCanvasManager(userId);

  // Explore store for public canvases
  const {
    canvases: exploreCanvases,
    isLoading: isLoadingExplore,
    fetchCanvases: loadExploreCanvases,
  } = useExploreStore();

  // Shared canvases state (mocked for now - would come from API)
  const [sharedCanvases, setSharedCanvases] = useState<CanvasPreview[]>([]);
  const [isLoadingShared, setIsLoadingShared] = useState(false);

  // Load explore canvases when tab changes
  useEffect(() => {
    if (activeTab === 'explore' && exploreCanvases.length === 0) {
      loadExploreCanvases();
    }
  }, [activeTab, exploreCanvases.length, loadExploreCanvases]);

  // Refresh handler
  const handleRefresh = useCallback(() => {
    switch (activeTab) {
      case 'my':
        refreshCanvases();
        break;
      case 'explore':
        loadExploreCanvases();
        break;
      case 'shared':
        // Would refresh shared canvases
        break;
    }
  }, [activeTab, refreshCanvases, loadExploreCanvases]);

  // Get current loading state
  const isLoading = activeTab === 'my' ? isLoadingMy :
                    activeTab === 'explore' ? isLoadingExplore :
                    isLoadingShared;

  // Get current canvas list
  const getCurrentCanvases = () => {
    switch (activeTab) {
      case 'my':
        return myCanvases;
      case 'shared':
        return sharedCanvases;
      case 'explore':
        return exploreCanvases;
      default:
        return [];
    }
  };

  const canvases = getCurrentCanvases();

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
          className={`${styles.tab} ${activeTab === 'my' ? styles.activeTab : ''}`}
          onClick={() => setActiveTab('my')}
        >
          <FolderOpen size={14} />
          <span>My Canvases</span>
        </button>
        <button
          className={`${styles.tab} ${activeTab === 'shared' ? styles.activeTab : ''}`}
          onClick={() => setActiveTab('shared')}
        >
          <Users size={14} />
          <span>Shared</span>
        </button>
        <button
          className={`${styles.tab} ${activeTab === 'explore' ? styles.activeTab : ''}`}
          onClick={() => setActiveTab('explore')}
        >
          <Globe size={14} />
          <span>Explore</span>
        </button>
      </div>

      {/* Canvas List */}
      <div className={styles.content}>
        {/* Create New Button (My Canvases tab only) */}
        {activeTab === 'my' && onCreateCanvas && (
          <button
            className={styles.createButton}
            onClick={onCreateCanvas}
          >
            <Plus size={16} />
            <span>New Canvas</span>
          </button>
        )}

        {/* Loading State */}
        {isLoading && canvases.length === 0 && (
          <div className={styles.loadingState}>
            <Loader2 size={24} className={styles.spinner} />
            <span>Loading canvases...</span>
          </div>
        )}

        {/* Empty State */}
        {!isLoading && canvases.length === 0 && (
          <div className={styles.emptyState}>
            {activeTab === 'my' && (
              <>
                <FolderOpen size={32} strokeWidth={1} />
                <span>No canvases yet</span>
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
            {activeTab === 'shared' && (
              <>
                <Users size={32} strokeWidth={1} />
                <span>No shared canvases</span>
                <p className={styles.emptyHint}>
                  Canvases shared with you will appear here
                </p>
              </>
            )}
            {activeTab === 'explore' && (
              <>
                <Globe size={32} strokeWidth={1} />
                <span>No public canvases found</span>
              </>
            )}
          </div>
        )}

        {/* Canvas List */}
        <div className={styles.canvasList}>
          {canvases.map((canvas) => (
            <GalleryPanelItem
              key={canvas.id}
              canvas={canvas}
              isActive={canvas.id === currentCanvasId}
              onClick={() => onSelectCanvas(canvas.id)}
              showOwner={activeTab !== 'my'}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default GalleryPanel;
