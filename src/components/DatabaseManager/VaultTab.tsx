/**
 * Vault Tab
 *
 * Content Vault tab for the Database Manager panel.
 * Provides access to the unified content storage system within the data panel.
 */

import React, { useState, useCallback, useEffect } from 'react';
import { Plus, Search, Filter, Grid, List, Lock, Shield, Unlock, ChevronDown, FolderOpen, Clock, Tag } from 'lucide-react';
import { useContentVaultStore } from '../../state/useContentVaultStore';
import { useAuth } from '../../contexts/AuthContext';
import { ContentItemCard } from '../ContentVault/ContentItemCard';
import { CreateContentDialog } from '../ContentVault/CreateContentDialog';
import { ContentEditor } from '../ContentVault/ContentEditor';
import { VersionHistoryPanel } from '../ContentVault/VersionHistoryPanel';
import { ShareManagementPanel } from '../ContentVault/ShareManagementPanel';
import { E2EKeySetupModal } from '../ContentVault/E2EKeySetupModal';
import type { ContentItem, ContentType, SortOption } from '../../types/content-vault';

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
  toolbar: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    padding: '8px 12px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
  },
  searchWrapper: {
    flex: 1,
    position: 'relative',
  },
  searchIcon: {
    position: 'absolute',
    left: 10,
    top: '50%',
    transform: 'translateY(-50%)',
    color: 'rgba(255, 255, 255, 0.4)',
    pointerEvents: 'none',
  },
  searchInput: {
    width: '100%',
    padding: '6px 8px 6px 32px',
    background: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: 6,
    color: 'var(--sn-text-primary)',
    fontSize: 12,
    outline: 'none',
  },
  actionButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    padding: '6px 10px',
    background: 'rgba(139, 92, 246, 0.2)',
    border: '1px solid rgba(139, 92, 246, 0.3)',
    borderRadius: 6,
    color: '#a78bfa',
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 150ms ease',
  },
  iconButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 28,
    padding: 0,
    background: 'transparent',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: 6,
    color: 'rgba(255, 255, 255, 0.5)',
    cursor: 'pointer',
    transition: 'all 150ms ease',
  },
  filterBar: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '6px 12px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
    background: 'rgba(0, 0, 0, 0.1)',
    overflowX: 'auto',
  },
  filterChip: {
    display: 'flex',
    alignItems: 'center',
    gap: 4,
    padding: '4px 8px',
    background: 'rgba(255, 255, 255, 0.05)',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    borderRadius: 999,
    color: 'rgba(255, 255, 255, 0.7)',
    fontSize: 11,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
    transition: 'all 150ms ease',
  },
  filterChipActive: {
    background: 'rgba(139, 92, 246, 0.2)',
    borderColor: 'rgba(139, 92, 246, 0.4)',
    color: '#a78bfa',
  },
  content: {
    flex: 1,
    overflow: 'auto',
    padding: 12,
  },
  itemList: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
  },
  itemGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
    gap: 10,
  },
  emptyState: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    gap: 12,
    color: 'rgba(255, 255, 255, 0.5)',
    textAlign: 'center',
  },
  emptyIcon: {
    width: 48,
    height: 48,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    background: 'rgba(139, 92, 246, 0.1)',
    color: 'rgba(139, 92, 246, 0.5)',
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: 500,
    color: 'rgba(255, 255, 255, 0.7)',
    margin: 0,
  },
  emptyDesc: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.4)',
    margin: 0,
    maxWidth: 280,
  },
  editorOverlay: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0, 0, 0, 0.8)',
    backdropFilter: 'blur(8px)',
    zIndex: 300,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  editorPanel: {
    width: '100%',
    maxWidth: 900,
    height: '80vh',
  },
  sidePanelOverlay: {
    position: 'fixed',
    top: 0,
    right: 0,
    bottom: 0,
    width: 380,
    background: 'rgba(15, 15, 25, 0.98)',
    backdropFilter: 'blur(16px)',
    borderLeft: '1px solid rgba(139, 92, 246, 0.2)',
    zIndex: 301,
    boxShadow: '-8px 0 32px rgba(0, 0, 0, 0.4)',
  },
  loadingSpinner: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    color: 'rgba(255, 255, 255, 0.5)',
  },
};

// Content type icons and colors for compact display
const contentTypeIcons: Record<string, { icon: string; color: string }> = {
  doc: { icon: 'file-text', color: '#3b82f6' },
  note: { icon: 'sticky-note', color: '#f59e0b' },
  recipe: { icon: 'chef-hat', color: '#ef4444' },
  character: { icon: 'user', color: '#8b5cf6' },
  setting: { icon: 'map', color: '#10b981' },
  book: { icon: 'book-open', color: '#6366f1' },
  music: { icon: 'music', color: '#ec4899' },
  sheet: { icon: 'table', color: '#14b8a6' },
  todo: { icon: 'check-square', color: '#22c55e' },
  finding: { icon: 'flask-conical', color: '#f97316' },
};

// ============================================
// Component
// ============================================

export const VaultTab: React.FC = () => {
  const { user } = useAuth();

  // Store state
  const items = useContentVaultStore((s) => s.items);
  const contentTypes = useContentVaultStore((s) => s.contentTypes);
  const tags = useContentVaultStore((s) => s.tags);
  const isLoading = useContentVaultStore((s) => s.isLoading);
  const searchQuery = useContentVaultStore((s) => s.searchQuery);
  const selectedType = useContentVaultStore((s) => s.selectedType);
  const sortBy = useContentVaultStore((s) => s.sortBy);

  // Store actions
  const fetchItems = useContentVaultStore((s) => s.fetchItems);
  const fetchContentTypes = useContentVaultStore((s) => s.fetchContentTypes);
  const fetchTags = useContentVaultStore((s) => s.fetchTags);
  const setSearchQuery = useContentVaultStore((s) => s.setSearchQuery);
  const setSelectedType = useContentVaultStore((s) => s.setSelectedType);
  const setSortBy = useContentVaultStore((s) => s.setSortBy);
  const deleteItem = useContentVaultStore((s) => s.deleteItem);
  const loadShares = useContentVaultStore((s) => s.loadShares);
  const activeItemShares = useContentVaultStore((s) => s.activeItemShares);

  // Local state
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showE2ESetup, setShowE2ESetup] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ContentItem | null>(null);
  const [showVersionHistory, setShowVersionHistory] = useState(false);
  const [showSharePanel, setShowSharePanel] = useState(false);

  // Initialize data - only run once when user becomes available
  useEffect(() => {
    if (user?.id) {
      fetchItems();
      fetchContentTypes();
      fetchTags();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Handle item selection for editing
  const handleOpenItem = useCallback((item: ContentItem) => {
    setSelectedItem(item);
    loadShares(item.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle item creation callback
  const handleItemCreated = useCallback((_contentId: string) => {
    fetchItems();
    // Note: Can't reliably find the newly created item here since fetchItems is async
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle delete
  const handleDelete = useCallback(async (item: ContentItem) => {
    if (confirm(`Delete "${item.title}"? This cannot be undone.`)) {
      await deleteItem(item.id);
      setSelectedItem((prev) => prev?.id === item.id ? null : prev);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Filter chips data
  const encryptionFilters = [
    { id: 'all', label: 'All', icon: null },
    { id: 'e2e', label: 'E2E', icon: <Lock size={10} /> },
    { id: 'server', label: 'Server', icon: <Shield size={10} /> },
    { id: 'none', label: 'None', icon: <Unlock size={10} /> },
  ];

  return (
    <div style={styles.container}>
      {/* Toolbar */}
      <div style={styles.toolbar}>
        <div style={styles.searchWrapper}>
          <Search size={14} style={styles.searchIcon as React.CSSProperties} />
          <input
            type="text"
            placeholder="Search vault..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={styles.searchInput}
          />
        </div>

        <button
          style={styles.actionButton}
          onClick={() => setShowCreateDialog(true)}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(139, 92, 246, 0.3)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'rgba(139, 92, 246, 0.2)';
          }}
        >
          <Plus size={14} />
          New
        </button>

        <button
          style={{
            ...styles.iconButton,
            ...(viewMode === 'list' ? { background: 'rgba(139, 92, 246, 0.2)', color: '#a78bfa' } : {}),
          }}
          onClick={() => setViewMode('list')}
          title="List view"
        >
          <List size={14} />
        </button>

        <button
          style={{
            ...styles.iconButton,
            ...(viewMode === 'grid' ? { background: 'rgba(139, 92, 246, 0.2)', color: '#a78bfa' } : {}),
          }}
          onClick={() => setViewMode('grid')}
          title="Grid view"
        >
          <Grid size={14} />
        </button>
      </div>

      {/* Filter Bar */}
      <div style={styles.filterBar}>
        {/* Type filters */}
        <button
          style={{
            ...styles.filterChip,
            ...(selectedType === null ? styles.filterChipActive : {}),
          }}
          onClick={() => setSelectedType(null)}
        >
          All types
        </button>
        {contentTypes.slice(0, 6).map((type) => (
          <button
            key={type.slug}
            style={{
              ...styles.filterChip,
              ...(selectedType === type.slug ? styles.filterChipActive : {}),
            }}
            onClick={() => setSelectedType(selectedType === type.slug ? null : type.slug)}
          >
            {type.displayName}
          </button>
        ))}

        <div style={{ width: 1, height: 16, background: 'rgba(255, 255, 255, 0.1)', margin: '0 4px' }} />

        {/* Sort dropdown */}
        <button style={styles.filterChip}>
          <Clock size={10} />
          {sortBy === 'updatedAt' ? 'Recent' : sortBy === 'title' ? 'A-Z' : 'Created'}
          <ChevronDown size={10} />
        </button>
      </div>

      {/* Content */}
      <div style={styles.content}>
        {isLoading ? (
          <div style={styles.loadingSpinner}>Loading...</div>
        ) : items.length === 0 ? (
          <div style={styles.emptyState}>
            <div style={styles.emptyIcon}>
              <FolderOpen size={24} />
            </div>
            <h3 style={styles.emptyTitle}>Your vault is empty</h3>
            <p style={styles.emptyDesc}>
              Create your first content item to start organizing your documents, notes, recipes, and more.
            </p>
            <button
              style={{
                ...styles.actionButton,
                marginTop: 8,
              }}
              onClick={() => setShowCreateDialog(true)}
            >
              <Plus size={14} />
              Create Content
            </button>
          </div>
        ) : (
          <div style={viewMode === 'list' ? styles.itemList : styles.itemGrid}>
            {items.map((item) => (
              <ContentItemCard
                key={item.id}
                item={item}
                viewMode={viewMode}
                onClick={() => handleOpenItem(item)}
                onDelete={() => handleDelete(item)}
                onShare={() => {
                  setSelectedItem(item);
                  loadShares(item.id);
                  setShowSharePanel(true);
                }}
                onVersionHistory={() => {
                  setSelectedItem(item);
                  setShowVersionHistory(true);
                }}
              />
            ))}
          </div>
        )}
      </div>

      {/* Create Dialog */}
      <CreateContentDialog
        isOpen={showCreateDialog}
        onClose={() => setShowCreateDialog(false)}
        onCreate={handleItemCreated}
        availableTags={tags}
      />

      {/* E2E Key Setup */}
      <E2EKeySetupModal
        isOpen={showE2ESetup}
        onClose={() => setShowE2ESetup(false)}
        onComplete={() => {
          setShowE2ESetup(false);
          fetchItems();
        }}
      />

      {/* Editor Overlay */}
      {selectedItem && !showVersionHistory && !showSharePanel && (
        <div
          style={styles.editorOverlay}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedItem(null);
            }
          }}
        >
          <div style={styles.editorPanel}>
            <ContentEditor
              item={selectedItem}
              onClose={() => setSelectedItem(null)}
              onSave={() => fetchItems()}
              availableTags={tags}
            />
          </div>
        </div>
      )}

      {/* Version History Side Panel */}
      {selectedItem && showVersionHistory && (
        <div style={styles.sidePanelOverlay}>
          <VersionHistoryPanel
            item={selectedItem}
            isOpen={showVersionHistory}
            onClose={() => setShowVersionHistory(false)}
            onRestore={() => {
              fetchItems();
              setShowVersionHistory(false);
            }}
          />
        </div>
      )}

      {/* Share Management Side Panel */}
      {selectedItem && showSharePanel && (
        <div style={styles.sidePanelOverlay}>
          <ShareManagementPanel
            item={selectedItem}
            shares={activeItemShares}
            isOpen={showSharePanel}
            onClose={() => setShowSharePanel(false)}
            onShareChange={() => loadShares(selectedItem.id)}
          />
        </div>
      )}
    </div>
  );
};

export default VaultTab;
