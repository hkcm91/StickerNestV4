import React, { useEffect, useState, useMemo } from 'react';
import { RuntimeContext } from '../../runtime/RuntimeContext';
import { getAllBuiltinManifests, getBuiltinWidget } from '../../widgets/builtin';
import { WidgetManifest } from '../../types/manifest';

// ============================================================================
// Types
// ============================================================================

interface LocalWidget {
  id: string;
  name: string;
  category: string;
}

interface WidgetLibraryImprovedProps {
  runtime: RuntimeContext;
}

type WidgetSource = 'builtin' | 'local';
type ViewMode = 'list' | 'grid';

// ============================================================================
// Main Component
// ============================================================================

export const WidgetLibraryImproved: React.FC<WidgetLibraryImprovedProps> = ({ runtime }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [collapsedCategories, setCollapsedCategories] = useState<Set<string>>(new Set());
  const [selectedWidget, setSelectedWidget] = useState<{ id: string; source: WidgetSource } | null>(null);
  const [manifest, setManifest] = useState<WidgetManifest | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [showOnlyFavorites, setShowOnlyFavorites] = useState(false);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());

  // Get built-in widgets with better categorization
  const builtinWidgets = useMemo(() => {
    return getAllBuiltinManifests().map(m => ({
      id: m.id,
      name: m.name,
      category: m.category || 'productivity',
      tags: m.tags || [],
      description: m.description || ''
    }));
  }, []);

  // Derive categories
  const categories = useMemo(() => {
    const categoryMap = new Map<string, { name: string; count: number; color: string }>();

    builtinWidgets.forEach(w => {
      if (!categoryMap.has(w.category)) {
        categoryMap.set(w.category, {
          name: getCategoryDisplayName(w.category),
          count: 0,
          color: getCategoryColor(w.category)
        });
      }
      const cat = categoryMap.get(w.category)!;
      cat.count++;
    });

    return Array.from(categoryMap.entries())
      .map(([key, value]) => ({ key, ...value }))
      .sort((a, b) => b.count - a.count);
  }, [builtinWidgets]);

  // Filter widgets based on search and favorites
  const filteredWidgets = useMemo(() => {
    let widgets = builtinWidgets;

    if (showOnlyFavorites) {
      widgets = widgets.filter(w => favorites.has(w.id));
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      widgets = widgets.filter(w =>
        w.name.toLowerCase().includes(query) ||
        w.category.toLowerCase().includes(query) ||
        w.tags?.some(t => t.toLowerCase().includes(query)) ||
        w.description.toLowerCase().includes(query)
      );
    }

    return widgets;
  }, [builtinWidgets, searchQuery, showOnlyFavorites, favorites]);

  // Group by category
  const widgetsByCategory = useMemo(() => {
    const grouped: Record<string, typeof filteredWidgets> = {};
    filteredWidgets.forEach(w => {
      if (!grouped[w.category]) grouped[w.category] = [];
      grouped[w.category].push(w);
    });
    return grouped;
  }, [filteredWidgets]);

  const toggleCategory = (category: string) => {
    const newCollapsed = new Set(collapsedCategories);
    if (newCollapsed.has(category)) {
      newCollapsed.delete(category);
    } else {
      newCollapsed.add(category);
    }
    setCollapsedCategories(newCollapsed);
  };

  const toggleFavorite = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const newFavorites = new Set(favorites);
    if (newFavorites.has(id)) {
      newFavorites.delete(id);
    } else {
      newFavorites.add(id);
    }
    setFavorites(newFavorites);
    // Persist to localStorage
    localStorage.setItem('widgetLibraryFavorites', JSON.stringify(Array.from(newFavorites)));
  };

  // Load favorites from localStorage
  useEffect(() => {
    const stored = localStorage.getItem('widgetLibraryFavorites');
    if (stored) {
      try {
        setFavorites(new Set(JSON.parse(stored)));
      } catch (e) {
        console.error('Failed to load favorites', e);
      }
    }
  }, []);

  const handleSelectWidget = async (id: string, source: WidgetSource) => {
    setSelectedWidget({ id, source });
    setManifest(null);

    const widget = getBuiltinWidget(id);
    if (widget) {
      setManifest(widget.manifest);
    }
  };

  const handleAddToCanvas = () => {
    if (!selectedWidget) return;
    runtime.eventBus.emit({
      type: 'widget:add-request',
      scope: 'canvas',
      payload: {
        widgetDefId: selectedWidget.id,
        version: manifest?.version,
        source: selectedWidget.source
      }
    });
  };

  const expandAll = () => setCollapsedCategories(new Set());
  const collapseAll = () => setCollapsedCategories(new Set(categories.map(c => c.key)));

  return (
    <div className="widget-library-improved" style={{ display: 'flex', height: '100%', background: '#1a1a1a', color: '#e0e0e0' }}>
      {/* Sidebar */}
      <div style={{ width: 320, borderRight: '1px solid #333', display: 'flex', flexDirection: 'column' }}>
        {/* Header */}
        <div style={{ padding: '16px', borderBottom: '1px solid #333' }}>
          <h3 style={{ margin: '0 0 12px 0', fontSize: '1.2rem', fontWeight: 600 }}>📦 Widgets</h3>

          {/* Search */}
          <input
            type="text"
            placeholder="Search widgets..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '8px 12px',
              background: '#2a2a2a',
              border: '1px solid #444',
              borderRadius: 6,
              color: '#e0e0e0',
              fontSize: '0.9rem',
              outline: 'none'
            }}
          />

          {/* View Controls */}
          <div style={{ display: 'flex', gap: 8, marginTop: 12, alignItems: 'center' }}>
            {/* View Mode Toggle */}
            <div style={{ display: 'flex', background: '#2a2a2a', borderRadius: 6, padding: 2 }}>
              <button
                onClick={() => setViewMode('list')}
                style={{
                  padding: '6px 12px',
                  background: viewMode === 'list' ? '#4a4a4a' : 'transparent',
                  border: 'none',
                  color: '#e0e0e0',
                  cursor: 'pointer',
                  borderRadius: 4,
                  fontSize: '0.85rem'
                }}
                title="List View"
              >
                ☰
              </button>
              <button
                onClick={() => setViewMode('grid')}
                style={{
                  padding: '6px 12px',
                  background: viewMode === 'grid' ? '#4a4a4a' : 'transparent',
                  border: 'none',
                  color: '#e0e0e0',
                  cursor: 'pointer',
                  borderRadius: 4,
                  fontSize: '0.85rem'
                }}
                title="Grid View"
              >
                ⊞
              </button>
            </div>

            {/* Favorites Toggle */}
            <button
              onClick={() => setShowOnlyFavorites(!showOnlyFavorites)}
              style={{
                padding: '6px 12px',
                background: showOnlyFavorites ? '#fbbf24' : '#2a2a2a',
                border: '1px solid ' + (showOnlyFavorites ? '#f59e0b' : '#444'),
                color: showOnlyFavorites ? '#1a1a1a' : '#e0e0e0',
                cursor: 'pointer',
                borderRadius: 6,
                fontSize: '0.85rem',
                flex: 1
              }}
              title="Show only favorites"
            >
              ⭐ {favorites.size > 0 && `(${favorites.size})`}
            </button>

            {/* Expand/Collapse All */}
            <button
              onClick={collapsedCategories.size === 0 ? collapseAll : expandAll}
              style={{
                padding: '6px 12px',
                background: '#2a2a2a',
                border: '1px solid #444',
                color: '#e0e0e0',
                cursor: 'pointer',
                borderRadius: 6,
                fontSize: '0.85rem'
              }}
              title={collapsedCategories.size === 0 ? "Collapse all" : "Expand all"}
            >
              {collapsedCategories.size === 0 ? '−' : '+'}
            </button>
          </div>

          {/* Results count */}
          <div style={{ marginTop: 12, fontSize: '0.8rem', color: '#888' }}>
            {filteredWidgets.length} widget{filteredWidgets.length !== 1 && 's'}
            {searchQuery && ` matching "${searchQuery}"`}
          </div>
        </div>

        {/* Categories List */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '8px' }}>
          {categories.map(({ key, name, count, color }) => {
            const categoryWidgets = widgetsByCategory[key] || [];
            if (categoryWidgets.length === 0) return null;
            const isCollapsed = collapsedCategories.has(key);

            return (
              <div key={key} style={{ marginBottom: 12 }}>
                {/* Category Header */}
                <button
                  onClick={() => toggleCategory(key)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    background: '#2a2a2a',
                    border: 'none',
                    borderLeft: `3px solid ${color}`,
                    borderRadius: 6,
                    color: '#e0e0e0',
                    cursor: 'pointer',
                    fontSize: '0.9rem',
                    fontWeight: 600
                  }}
                >
                  <span>
                    {isCollapsed ? '▶' : '▼'} {name}
                  </span>
                  <span style={{ fontSize: '0.75rem', color: '#888' }}>
                    {categoryWidgets.length}
                  </span>
                </button>

                {/* Category Widgets */}
                {!isCollapsed && (
                  <div style={{ marginTop: 4 }}>
                    {viewMode === 'list' ? (
                      // List View
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        {categoryWidgets.map(widget => (
                          <button
                            key={widget.id}
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData('text/widget-def-id', widget.id);
                              e.dataTransfer.setData('text/widget-source', 'builtin');
                              e.dataTransfer.effectAllowed = 'copy';
                            }}
                            onClick={() => handleSelectWidget(widget.id, 'builtin')}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              padding: '8px 12px',
                              background: selectedWidget?.id === widget.id ? '#3a3a3a' : 'transparent',
                              border: 'none',
                              borderRadius: 4,
                              color: '#e0e0e0',
                              cursor: 'grab',
                              fontSize: '0.85rem',
                              textAlign: 'left',
                              transition: 'background 0.15s'
                            }}
                            onMouseEnter={(e) => {
                              if (selectedWidget?.id !== widget.id) {
                                e.currentTarget.style.background = '#2a2a2a';
                              }
                            }}
                            onMouseLeave={(e) => {
                              if (selectedWidget?.id !== widget.id) {
                                e.currentTarget.style.background = 'transparent';
                              }
                            }}
                          >
                            <span>{widget.name}</span>
                            <button
                              onClick={(e) => toggleFavorite(widget.id, e)}
                              style={{
                                background: 'none',
                                border: 'none',
                                cursor: 'pointer',
                                fontSize: '1rem',
                                padding: 4
                              }}
                              title={favorites.has(widget.id) ? "Remove from favorites" : "Add to favorites"}
                            >
                              {favorites.has(widget.id) ? '⭐' : '☆'}
                            </button>
                          </button>
                        ))}
                      </div>
                    ) : (
                      // Grid View
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 4, marginTop: 4 }}>
                        {categoryWidgets.map(widget => (
                          <button
                            key={widget.id}
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData('text/widget-def-id', widget.id);
                              e.dataTransfer.setData('text/widget-source', 'builtin');
                              e.dataTransfer.effectAllowed = 'copy';
                            }}
                            onClick={() => handleSelectWidget(widget.id, 'builtin')}
                            style={{
                              position: 'relative',
                              padding: '12px 8px',
                              background: selectedWidget?.id === widget.id ? '#3a3a3a' : '#2a2a2a',
                              border: 'none',
                              borderRadius: 6,
                              color: '#e0e0e0',
                              cursor: 'grab',
                              fontSize: '0.75rem',
                              textAlign: 'center',
                              transition: 'all 0.15s',
                              overflow: 'hidden'
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = '#3a3a3a';
                              e.currentTarget.style.transform = 'translateY(-2px)';
                            }}
                            onMouseLeave={(e) => {
                              if (selectedWidget?.id !== widget.id) {
                                e.currentTarget.style.background = '#2a2a2a';
                              }
                              e.currentTarget.style.transform = 'translateY(0)';
                            }}
                          >
                            {favorites.has(widget.id) && (
                              <span style={{ position: 'absolute', top: 4, right: 4, fontSize: '0.7rem' }}>
                                ⭐
                              </span>
                            )}
                            <div style={{ fontSize: '1.2rem', marginBottom: 4 }}>📦</div>
                            <div style={{ fontSize: '0.75rem', lineHeight: 1.3 }}>
                              {widget.name}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {filteredWidgets.length === 0 && (
            <div style={{ textAlign: 'center', padding: '40px 20px', color: '#666' }}>
              <div style={{ fontSize: '2rem', marginBottom: 8 }}>🔍</div>
              <div>No widgets found</div>
              <div style={{ fontSize: '0.85rem', marginTop: 4 }}>
                {searchQuery ? 'Try a different search term' : showOnlyFavorites ? 'No favorites yet' : 'No widgets available'}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Details Panel */}
      <div style={{ flex: 1, padding: 20, overflowY: 'auto', background: '#0a0a0a' }}>
        {!selectedWidget ? (
          <div style={{ textAlign: 'center', marginTop: 100, color: '#666' }}>
            <div style={{ fontSize: '3rem', marginBottom: 16 }}>📦</div>
            <h3 style={{ color: '#888', marginBottom: 8 }}>Select a widget</h3>
            <p style={{ fontSize: '0.9rem' }}>
              Click on a widget to view details
              <br />
              or drag it directly to the canvas
            </p>
          </div>
        ) : manifest ? (
          <div>
            {/* Widget Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: 24 }}>
              <div>
                <h2 style={{ margin: '0 0 8px 0', color: '#fff' }}>{manifest.name}</h2>
                <p style={{ margin: 0, color: '#888', fontSize: '0.9rem' }}>
                  {manifest.description || 'No description available'}
                </p>
              </div>
              <button
                onClick={handleAddToCanvas}
                style={{
                  padding: '10px 20px',
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  color: 'white',
                  border: 'none',
                  borderRadius: 8,
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  boxShadow: '0 4px 12px rgba(102, 126, 234, 0.4)'
                }}
              >
                + Add to Canvas
              </button>
            </div>

            {/* Metadata */}
            <div style={{
              background: '#1a1a1a',
              padding: 20,
              borderRadius: 12,
              marginBottom: 20,
              border: '1px solid #333'
            }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '12px 20px', fontSize: '0.9rem' }}>
                <strong style={{ color: '#999' }}>Version:</strong>
                <span>{manifest.version}</span>

                <strong style={{ color: '#999' }}>Category:</strong>
                <span style={{
                  display: 'inline-block',
                  padding: '3px 10px',
                  background: getCategoryColor(manifest.category || 'productivity') + '22',
                  border: `1px solid ${getCategoryColor(manifest.category || 'productivity')}`,
                  borderRadius: 12,
                  fontSize: '0.85rem',
                  color: getCategoryColor(manifest.category || 'productivity')
                }}>
                  {getCategoryDisplayName(manifest.category || 'productivity')}
                </span>

                <strong style={{ color: '#999' }}>Capabilities:</strong>
                <span>
                  {[
                    manifest.capabilities?.draggable && '🖐️ Draggable',
                    manifest.capabilities?.resizable && '↔️ Resizable',
                    manifest.capabilities?.rotatable && '🔄 Rotatable'
                  ].filter(Boolean).join(', ') || 'None'}
                </span>

                {manifest.tags && manifest.tags.length > 0 && (
                  <>
                    <strong style={{ color: '#999' }}>Tags:</strong>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {manifest.tags.map(tag => (
                        <span key={tag} style={{
                          padding: '2px 8px',
                          background: '#2a2a2a',
                          border: '1px solid #444',
                          borderRadius: 4,
                          fontSize: '0.75rem',
                          color: '#aaa'
                        }}>
                          {tag}
                        </span>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Inputs/Outputs */}
            {(manifest.inputs && Object.keys(manifest.inputs).length > 0) && (
              <div style={{
                background: '#1a1a1a',
                padding: 20,
                borderRadius: 12,
                marginBottom: 20,
                border: '1px solid #333'
              }}>
                <h4 style={{ margin: '0 0 12px 0', color: '#fff' }}>📥 Inputs</h4>
                <ul style={{ margin: 0, paddingLeft: 20, color: '#ccc' }}>
                  {Object.entries(manifest.inputs).map(([key, schema]) => (
                    <li key={key} style={{ marginBottom: 8 }}>
                      <code style={{ color: '#f59e0b', background: '#2a2a2a', padding: '2px 6px', borderRadius: 3 }}>
                        {key}
                      </code>
                      : {schema.type}
                      {schema.description && (
                        <span style={{ color: '#888', marginLeft: 8 }}>- {schema.description}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {(manifest.outputs && Object.keys(manifest.outputs).length > 0) && (
              <div style={{
                background: '#1a1a1a',
                padding: 20,
                borderRadius: 12,
                marginBottom: 20,
                border: '1px solid #333'
              }}>
                <h4 style={{ margin: '0 0 12px 0', color: '#fff' }}>📤 Outputs</h4>
                <ul style={{ margin: 0, paddingLeft: 20, color: '#ccc' }}>
                  {Object.entries(manifest.outputs).map(([key, schema]) => (
                    <li key={key} style={{ marginBottom: 8 }}>
                      <code style={{ color: '#10b981', background: '#2a2a2a', padding: '2px 6px', borderRadius: 3 }}>
                        {key}
                      </code>
                      : {schema.type}
                      {schema.description && (
                        <span style={{ color: '#888', marginLeft: 8 }}>- {schema.description}</span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <div style={{ textAlign: 'center', marginTop: 100, color: '#666' }}>
            Loading widget details...
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// Utility Functions
// ============================================================================

function getCategoryDisplayName(category: string): string {
  const map: Record<string, string> = {
    'productivity': '📋 Productivity',
    'data': '💾 Data & Storage',
    'ai': '🤖 AI & Automation',
    'design': '🎨 Design Tools',
    'social': '👥 Social',
    'spatial': '🌐 3D & Spatial',
    'media': '🎬 Media',
    'game': '🎮 Games',
    'utility': '🔧 Utilities'
  };
  return map[category] || category.charAt(0).toUpperCase() + category.slice(1);
}

function getCategoryColor(category: string): string {
  const map: Record<string, string> = {
    'productivity': '#3b82f6',
    'data': '#10b981',
    'ai': '#8b5cf6',
    'design': '#ec4899',
    'social': '#f59e0b',
    'spatial': '#06b6d4',
    'media': '#ef4444',
    'game': '#f97316',
    'utility': '#6b7280'
  };
  return map[category] || '#6b7280';
}

export default WidgetLibraryImproved;
