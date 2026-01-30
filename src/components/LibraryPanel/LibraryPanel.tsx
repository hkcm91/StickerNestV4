/**
 * StickerNest v2 - Library Panel
 *
 * Main library panel composition that brings together all library components.
 * Features:
 * - Slide-out container with animations
 * - Tab navigation (Marketplace, Widgets, Stickers, Pipelines, Saved)
 * - Widget grid with compact cards
 * - Sticker browser
 * - Pipeline manager
 * - Saved items (favorites + recents)
 *
 * Tab Structure (v3):
 * 1. Marketplace (default) - Browse/install widgets
 * 2. My Widgets - All widgets: builtin + installed + uploaded
 * 3. Stickers - Enhanced with uploads, APIs, 3D
 * 4. Pipelines - Existing pipeline management
 * 5. Saved - Favorites + Recents
 */

import React, { useCallback, useMemo, useState } from 'react';
import { LibrarySlideoutContainer } from './LibrarySlideoutContainer';
import { LibraryTabBar } from './LibraryTabBar';
import { LibraryWidgetGrid } from './LibraryWidgetGrid';
import { LibraryStickerGrid } from './LibraryStickerGrid';
import { LibraryPipelinesTab } from './LibraryPipelinesTab';
import { LibrarySavedTab } from './LibrarySavedTab';
import { LibraryMarketplaceTab } from './LibraryMarketplaceTab';
import { WidgetUploadModal } from './WidgetUploadModal';
import { useLibraryStore } from '../../state/useLibraryStore';
import type { WidgetManifest } from '../../types/manifest';
import type { StickerInstance } from '../../types/domain';
import './LibraryTheme.css';

// ============================================
// Types
// ============================================

interface LibraryPanelProps {
  /** Widget manifests map */
  widgetManifests: Map<string, WidgetManifest>;
  /** Handler when widget is added to canvas */
  onAddWidget?: (widgetId: string) => void;
  /** Handler when multiple widgets are added at once (for pipelines) */
  onAddMultipleWidgets?: (widgetIds: string[]) => void;
  /** Handler when widget details are requested */
  onShowWidgetDetails?: (widgetId: string) => void;
  /** Handler when sticker is added to canvas */
  onAddSticker?: (sticker: StickerInstance) => void;
  /** Current canvas ID */
  canvasId?: string;
  /** Panel position */
  position?: 'left' | 'right';
}

// ============================================
// Styles
// ============================================

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
    overflow: 'hidden',
  },

  tabContent: {
    flex: 1,
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
  },

  placeholder: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    textAlign: 'center',
    color: 'rgba(255, 255, 255, 0.4)',
  },

  placeholderIcon: {
    marginBottom: 16,
    opacity: 0.5,
    color: 'var(--lib-tab-active-color, #a78bfa)',
  },

  placeholderTitle: {
    fontSize: 16,
    fontWeight: 500,
    color: 'rgba(255, 255, 255, 0.6)',
    marginBottom: 8,
  },

  placeholderText: {
    fontSize: 13,
    lineHeight: 1.5,
    maxWidth: 280,
    color: 'rgba(255, 255, 255, 0.4)',
  },
};

// ============================================
// Component
// ============================================

export const LibraryPanel: React.FC<LibraryPanelProps> = ({
  widgetManifests,
  onAddWidget,
  onAddMultipleWidgets,
  onShowWidgetDetails,
  onAddSticker,
  canvasId = 'sandbox',
  position = 'left',
}) => {
  const activeTab = useLibraryStore((s) => s.activeTab);
  const setActiveTab = useLibraryStore((s) => s.setActiveTab);
  const trackItemAccess = useLibraryStore((s) => s.trackItemAccess);

  // Upload modal state
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);

  // Open/close upload modal
  const handleOpenUpload = useCallback(() => setIsUploadModalOpen(true), []);
  const handleCloseUpload = useCallback(() => setIsUploadModalOpen(false), []);

  // Handle widget add with tracking
  const handleAddWidget = useCallback(
    (widgetId: string) => {
      trackItemAccess(widgetId, 'widget');
      onAddWidget?.(widgetId);
    },
    [trackItemAccess, onAddWidget]
  );

  // Handle widget install (switch to widgets tab)
  const handleWidgetInstalled = useCallback((widgetId: string) => {
    setActiveTab('widgets');
    // Force refresh of installed manifests if needed, but the hook should handle it
    // You might also want to scroll to it or highlight it, but switching tab is a good start
    handleAddWidget(widgetId);
  }, [handleAddWidget, setActiveTab]);

  // Handle sticker add (by ID for saved tab)
  const handleAddStickerById = useCallback(
    (stickerId: string) => {
      // This would need to look up the sticker data and create an instance
      // For now, just track the access
      trackItemAccess(stickerId, 'sticker');
    },
    [trackItemAccess]
  );

  // Render tab content
  const renderTabContent = () => {
    switch (activeTab) {
      case 'marketplace':
        return <LibraryMarketplaceTab onAddWidget={handleAddWidget} />;

      case 'widgets':
        return (
          <LibraryWidgetGrid
            widgets={widgetManifests}
            onAddWidget={handleAddWidget}
            onShowDetails={onShowWidgetDetails}
            onOpenUpload={handleOpenUpload}
          />
        );

      case 'stickers':
        return (
          <LibraryStickerGrid
            canvasId={canvasId}
            onAddSticker={onAddSticker}
          />
        );

      case 'pipelines':
        return (
          <LibraryPipelinesTab
            widgetManifests={widgetManifests}
            onAddWidget={handleAddWidget}
            onAddMultipleWidgets={onAddMultipleWidgets}
          />
        );

      case 'saved':
        return (
          <LibrarySavedTab
            widgetManifests={widgetManifests}
            onAddWidget={handleAddWidget}
            onAddSticker={handleAddStickerById}
          />
        );

      default:
        return null;
    }
  };

  return (
    <>
      <LibrarySlideoutContainer position={position}>
        <div style={styles.container}>
          {/* Tab Bar - Compact 36px */}
          <LibraryTabBar />



          {/* Tab Content - No QuickAccess header anymore */}
          <div style={styles.tabContent}>{renderTabContent()}</div>
        </div>
      </LibrarySlideoutContainer>

      {/* Widget Upload Modal */}
      <WidgetUploadModal
        isOpen={isUploadModalOpen}
        onClose={handleCloseUpload}
        onWidgetInstalled={handleWidgetInstalled}
      />
    </>
  );
};

export default LibraryPanel;
