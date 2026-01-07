/**
 * Widget Generator 2.0 - Style Gallery Panel
 *
 * Save and organize design inspiration including:
 * - CSS/Tailwind/SCSS styles
 * - Color palettes
 * - Effects & animations
 * - Any code snippets (HTML, JS, etc.)
 * - Live preview window for snippets
 *
 * Sub-components extracted to ./StyleGallery/ for modularity
 */

import { useState, useCallback, useMemo } from 'react';
import type {
  StyleSnippet,
  StyleGallery,
  SnippetType,
  ColorPalette
} from '../../services/enhancedAIGenerator';
import { addStyleSnippet, searchStyleGallery } from '../../services/enhancedAIGenerator';

// Import extracted sub-components
import {
  AddSnippetForm,
  AddPaletteForm,
  PreviewModal,
  SnippetCard,
  SNIPPET_TYPES,
  extractColors
} from './StyleGallery';

interface StyleGalleryPanelProps {
  gallery: StyleGallery;
  onGalleryChange: (gallery: StyleGallery) => void;
  selectedSnippets: StyleSnippet[];
  onSelectionChange: (snippets: StyleSnippet[]) => void;
}

export function StyleGalleryPanel({
  gallery,
  onGalleryChange,
  selectedSnippets,
  onSelectionChange
}: StyleGalleryPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<SnippetType | null>(null);
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [addMode, setAddMode] = useState<'snippet' | 'palette'>('snippet');
  const [editingSnippet, setEditingSnippet] = useState<Partial<StyleSnippet> | null>(null);
  const [editingPalette, setEditingPalette] = useState<Partial<ColorPalette> | null>(null);
  const [previewSnippet, setPreviewSnippet] = useState<StyleSnippet | null>(null);

  // Filter snippets
  const filteredSnippets = useMemo(() => {
    return searchStyleGallery(gallery, searchQuery, {
      type: typeFilter || undefined,
      category: activeCategory || undefined
    });
  }, [gallery, searchQuery, typeFilter, activeCategory]);

  // Toggle snippet selection
  const toggleSelection = useCallback((snippet: StyleSnippet) => {
    const isSelected = selectedSnippets.some(s => s.id === snippet.id);
    if (isSelected) {
      onSelectionChange(selectedSnippets.filter(s => s.id !== snippet.id));
    } else {
      if (selectedSnippets.length < 5) {
        onSelectionChange([...selectedSnippets, snippet]);
      }
    }
  }, [selectedSnippets, onSelectionChange]);

  // Add new snippet
  const handleAddSnippet = useCallback(() => {
    if (!editingSnippet?.name || !editingSnippet?.code) return;

    addStyleSnippet(gallery, {
      name: editingSnippet.name,
      description: editingSnippet.description,
      source: editingSnippet.source,
      type: editingSnippet.type || 'css',
      code: editingSnippet.code,
      tags: editingSnippet.tags || [],
      colors: extractColors(editingSnippet.code),
      colorPalette: editingSnippet.colorPalette,
      effectMeta: editingSnippet.effectMeta,
      previewSettings: editingSnippet.previewSettings
    });

    onGalleryChange({ ...gallery });
    setIsAddingNew(false);
    setEditingSnippet(null);
  }, [editingSnippet, gallery, onGalleryChange]);

  // Add color palette
  const handleAddPalette = useCallback(() => {
    if (!editingPalette?.name || !editingPalette?.colors?.length) return;

    // Create a snippet from the palette
    const cssVars = editingPalette.colors
      .map((c, i) => `  ${c.cssVar || `--color-${i + 1}`}: ${c.hex};`)
      .join('\n');

    addStyleSnippet(gallery, {
      name: editingPalette.name,
      type: 'color-palette',
      code: `:root {\n${cssVars}\n}`,
      tags: ['palette', 'colors', editingPalette.harmony || 'custom'],
      colors: editingPalette.colors.map(c => c.hex),
      colorPalette: editingPalette as ColorPalette
    });

    // Also add to palettes array
    gallery.palettes = [...(gallery.palettes || []), editingPalette as ColorPalette];

    onGalleryChange({ ...gallery });
    setIsAddingNew(false);
    setEditingPalette(null);
  }, [editingPalette, gallery, onGalleryChange]);

  // Delete snippet
  const deleteSnippet = useCallback((snippetId: string) => {
    gallery.snippets = gallery.snippets.filter(s => s.id !== snippetId);
    gallery.categories.forEach(cat => {
      cat.snippetIds = cat.snippetIds.filter(id => id !== snippetId);
    });
    gallery.updatedAt = Date.now();
    onGalleryChange({ ...gallery });
    onSelectionChange(selectedSnippets.filter(s => s.id !== snippetId));
  }, [gallery, onGalleryChange, selectedSnippets, onSelectionChange]);

  return (
    <div className="style-gallery-panel">
      <div className="panel-header">
        <h4>
          <span className="header-icon">Style Gallery</span>
        </h4>
        <div className="header-actions">
          <button
            className="add-btn palette"
            onClick={() => {
              setIsAddingNew(true);
              setAddMode('palette');
              setEditingPalette({ name: '', colors: [{ hex: '#667eea' }], harmony: 'custom' });
            }}
          >
            Add Palette
          </button>
          <button
            className="add-btn"
            onClick={() => {
              setIsAddingNew(true);
              setAddMode('snippet');
              setEditingSnippet({ type: 'css', tags: [] });
            }}
          >
            + Add Snippet
          </button>
        </div>
      </div>

      <p className="panel-description">
        Save colors, effects, CSS snippets, and code blocks. Select up to 5 items to
        guide the AI's generation.
      </p>

      {/* Selection Info */}
      {selectedSnippets.length > 0 && (
        <div className="selection-info">
          <span className="selection-count">
            {selectedSnippets.length}/5 selected for generation
          </span>
          <button
            className="clear-selection"
            onClick={() => onSelectionChange([])}
          >
            Clear
          </button>
        </div>
      )}

      {/* Search and Filters */}
      <div className="filters-bar">
        <input
          type="text"
          placeholder="Search snippets..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="search-input"
        />

        <select
          value={typeFilter || ''}
          onChange={(e) => setTypeFilter(e.target.value as SnippetType || null)}
          className="type-filter"
        >
          <option value="">All Types</option>
          {SNIPPET_TYPES.map(t => (
            <option key={t.value} value={t.value}>{t.icon} {t.label}</option>
          ))}
        </select>
      </div>

      {/* Categories */}
      <div className="categories-bar">
        <button
          className={`category-btn ${activeCategory === null ? 'active' : ''}`}
          onClick={() => setActiveCategory(null)}
        >
          All
        </button>
        {gallery.categories.map(cat => (
          <button
            key={cat.id}
            className={`category-btn ${activeCategory === cat.id ? 'active' : ''}`}
            onClick={() => setActiveCategory(cat.id)}
          >
            {cat.name}
            <span className="cat-count">{cat.snippetIds.length}</span>
          </button>
        ))}
      </div>

      {/* Add New Form */}
      {isAddingNew && addMode === 'snippet' && (
        <AddSnippetForm
          snippet={editingSnippet}
          onSnippetChange={setEditingSnippet}
          onSave={handleAddSnippet}
          onCancel={() => setIsAddingNew(false)}
        />
      )}

      {isAddingNew && addMode === 'palette' && (
        <AddPaletteForm
          palette={editingPalette}
          onPaletteChange={setEditingPalette}
          onSave={handleAddPalette}
          onCancel={() => setIsAddingNew(false)}
        />
      )}

      {/* Preview Modal */}
      {previewSnippet && (
        <PreviewModal
          snippet={previewSnippet}
          onClose={() => setPreviewSnippet(null)}
        />
      )}

      {/* Snippets Grid */}
      {!isAddingNew && (
        <div className="snippets-grid">
          {filteredSnippets.length === 0 ? (
            <div className="empty-state">
              <span className="empty-icon">No snippets</span>
              <p>No snippets found</p>
              <button onClick={() => {
                setIsAddingNew(true);
                setAddMode('snippet');
                setEditingSnippet({ type: 'css', tags: [] });
              }}>Add your first snippet</button>
            </div>
          ) : (
            filteredSnippets.map(snippet => (
              <SnippetCard
                key={snippet.id}
                snippet={snippet}
                isSelected={selectedSnippets.some(s => s.id === snippet.id)}
                onToggleSelect={() => toggleSelection(snippet)}
                onDelete={() => deleteSnippet(snippet.id)}
                onPreview={() => setPreviewSnippet(snippet)}
              />
            ))
          )}
        </div>
      )}

      <style>{`
        .style-gallery-panel {
          padding: 16px;
          background: var(--bg-secondary, #1a1a1a);
          border-radius: 8px;
        }

        .panel-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 8px;
        }

        .panel-header h4 {
          margin: 0;
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 14px;
        }

        .header-actions {
          display: flex;
          gap: 8px;
        }

        .add-btn {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 6px 12px;
          background: var(--accent-color, #667eea);
          border: none;
          border-radius: 6px;
          color: white;
          font-size: 12px;
          cursor: pointer;
        }

        .add-btn.palette {
          background: linear-gradient(135deg, #667eea, #764ba2);
        }

        .panel-description {
          margin: 0 0 12px;
          font-size: 13px;
          color: var(--text-secondary, #888);
        }

        .selection-info {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 8px 12px;
          background: rgba(102, 126, 234, 0.1);
          border-radius: 6px;
          margin-bottom: 12px;
        }

        .selection-count {
          font-size: 13px;
          color: var(--accent-color, #667eea);
        }

        .clear-selection {
          padding: 4px 8px;
          background: transparent;
          border: 1px solid var(--accent-color, #667eea);
          border-radius: 4px;
          color: var(--accent-color, #667eea);
          cursor: pointer;
          font-size: 11px;
        }

        .filters-bar {
          display: flex;
          gap: 8px;
          margin-bottom: 12px;
        }

        .search-input {
          flex: 1;
          padding: 8px 12px;
          background: var(--bg-tertiary, #252525);
          border: 1px solid var(--border-color, #333);
          border-radius: 6px;
          color: var(--text-primary, #fff);
          font-size: 13px;
        }

        .type-filter {
          padding: 8px 12px;
          background: var(--bg-tertiary, #252525);
          border: 1px solid var(--border-color, #333);
          border-radius: 6px;
          color: var(--text-primary, #fff);
          font-size: 13px;
          min-width: 140px;
        }

        .categories-bar {
          display: flex;
          gap: 6px;
          margin-bottom: 16px;
          overflow-x: auto;
          padding-bottom: 4px;
        }

        .category-btn {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 6px 12px;
          background: var(--bg-tertiary, #252525);
          border: none;
          border-radius: 6px;
          color: var(--text-secondary, #888);
          font-size: 12px;
          cursor: pointer;
          white-space: nowrap;
        }

        .category-btn:hover {
          background: var(--bg-hover, #333);
          color: var(--text-primary, #fff);
        }

        .category-btn.active {
          background: var(--accent-color, #667eea);
          color: white;
        }

        .cat-count {
          padding: 1px 5px;
          background: rgba(0, 0, 0, 0.2);
          border-radius: 4px;
          font-size: 10px;
        }

        .snippets-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
          gap: 12px;
        }

        .empty-state {
          grid-column: 1 / -1;
          text-align: center;
          padding: 48px;
          color: var(--text-secondary, #888);
        }

        .empty-icon {
          font-size: 48px;
          display: block;
          margin-bottom: 12px;
        }

        .empty-state button {
          margin-top: 12px;
          padding: 8px 16px;
          background: var(--accent-color, #667eea);
          border: none;
          border-radius: 6px;
          color: white;
          cursor: pointer;
        }
      `}</style>
    </div>
  );
}

export default StyleGalleryPanel;
