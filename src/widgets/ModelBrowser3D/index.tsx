/**
 * StickerNest - 3D Model Browser Widget
 *
 * Browse free CC0 3D models from Poly Pizza and Poly Haven.
 * Drag models onto your VR/3D canvas to place, move, scale, rotate, and lock them.
 *
 * Features:
 * - Search across multiple free model sources
 * - Category filtering
 * - Thumbnail previews
 * - Drag-to-canvas placement
 * - Transform controls (move, scale, rotate, lock)
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Search, Box, Loader2, Plus, ChevronDown, Grip, Lock, Unlock,
  Move, RotateCw, Maximize2, X, ExternalLink, Download, RefreshCw,
  Sofa, Car, TreeDeciduous, Utensils, Landmark, Package, Grid3X3
} from 'lucide-react';
import type { Model3D, ModelSource, ModelCategory, ModelSearchResult } from './types';
import {
  searchModelsCached as searchPolyHaven,
  getModelDownloadUrl as getPolyHavenUrl,
  POLY_HAVEN_CATEGORIES,
  type PolyHavenModel,
} from '../../services/polyHavenApi';

// ============================================================================
// Poly Pizza API (Free CC0 Models)
// ============================================================================

const POLY_PIZZA_API = 'https://api.polypizza.xyz/v1';

const POLY_PIZZA_CATEGORIES: ModelCategory[] = [
  { id: 'all', name: 'All', icon: 'grid' },
  { id: 'furniture', name: 'Furniture', icon: 'sofa' },
  { id: 'vehicles', name: 'Vehicles', icon: 'car' },
  { id: 'nature', name: 'Nature', icon: 'tree' },
  { id: 'food', name: 'Food', icon: 'utensils' },
  { id: 'architecture', name: 'Architecture', icon: 'landmark' },
  { id: 'props', name: 'Props', icon: 'package' },
];

// Sample curated models from Poly Pizza (their API is search-based)
const FEATURED_MODELS: Model3D[] = [
  {
    id: 'pp-chair-1',
    name: 'Modern Chair',
    thumbnailUrl: 'https://cdn.polypizza.xyz/previews/chair_preview.png',
    modelUrl: 'https://cdn.polypizza.xyz/models/chair.glb',
    format: 'glb',
    source: 'polypizza',
    category: 'furniture',
    license: 'CC0',
  },
];

async function searchPolyPizza(query: string, category: string): Promise<Model3D[]> {
  // Poly Pizza uses a different approach - we'll use their embed/search
  // For now, return curated models based on search
  try {
    const searchUrl = `https://poly.pizza/api/search?q=${encodeURIComponent(query || category || 'furniture')}&limit=24`;
    const response = await fetch(searchUrl, {
      headers: { 'Accept': 'application/json' }
    });

    if (!response.ok) {
      console.warn('Poly Pizza search failed, using Poly Haven');
      return [];
    }

    const data = await response.json();
    return (data.results || []).map((item: any) => ({
      id: `pp-${item.ID}`,
      name: item.Title || 'Untitled Model',
      thumbnailUrl: item.Thumbnail || '',
      modelUrl: `https://poly.pizza/api/download/${item.ID}`,
      format: 'glb' as const,
      source: 'polypizza' as ModelSource,
      category: category,
      author: item.Creator || 'Unknown',
      license: 'CC0',
    }));
  } catch (error) {
    console.warn('Poly Pizza error:', error);
    return [];
  }
}

// ============================================================================
// Component Props
// ============================================================================

interface ModelBrowser3DProps {
  api?: any;
}

// ============================================================================
// Category Icon Component
// ============================================================================

const CategoryIcon: React.FC<{ category: string; size?: number }> = ({ category, size = 16 }) => {
  switch (category.toLowerCase()) {
    case 'furniture':
    case 'decorations':
      return <Sofa size={size} />;
    case 'vehicles':
      return <Car size={size} />;
    case 'nature':
      return <TreeDeciduous size={size} />;
    case 'food':
      return <Utensils size={size} />;
    case 'architecture':
      return <Landmark size={size} />;
    case 'props':
    case 'industrial':
    case 'appliances':
    case 'electronics':
      return <Package size={size} />;
    default:
      return <Grid3X3 size={size} />;
  }
};

// ============================================================================
// Model Card Component
// ============================================================================

interface ModelCardProps {
  model: Model3D;
  onAdd: (model: Model3D) => void;
  onDragStart: (e: React.DragEvent, model: Model3D) => void;
  loading?: boolean;
}

const ModelCard: React.FC<ModelCardProps> = ({ model, onAdd, onDragStart, loading }) => {
  const [imageError, setImageError] = useState(false);

  return (
    <div
      className="relative group rounded-xl overflow-hidden bg-white/5 aspect-square
                 hover:bg-white/10 hover:ring-2 hover:ring-purple-500/50 transition-all cursor-grab active:cursor-grabbing"
      draggable
      onDragStart={(e) => onDragStart(e, model)}
      onClick={() => onAdd(model)}
    >
      {/* Thumbnail */}
      {!imageError && model.thumbnailUrl ? (
        <img
          src={model.thumbnailUrl}
          alt={model.name}
          className="w-full h-full object-cover"
          loading="lazy"
          onError={() => setImageError(true)}
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-purple-900/30 to-indigo-900/30">
          <Box size={32} className="text-white/30" />
        </div>
      )}

      {/* Hover Overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent
                      opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-end p-3">
        <span className="text-white text-sm font-medium truncate">{model.name}</span>
        <div className="flex items-center gap-2 mt-1">
          <span className="text-[10px] text-white/50 uppercase">{model.format}</span>
          <span className="text-[10px] text-green-400">{model.license}</span>
        </div>
      </div>

      {/* Drag Handle */}
      <div className="absolute top-2 left-2 w-7 h-7 bg-black/60 backdrop-blur-sm rounded-lg
                      flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all">
        <Grip size={14} className="text-white/70" />
      </div>

      {/* Add Button */}
      <button
        className="absolute top-2 right-2 w-8 h-8 bg-purple-600 rounded-lg
                   flex items-center justify-center opacity-0 group-hover:opacity-100
                   hover:bg-purple-500 hover:scale-110 transition-all shadow-lg"
        onClick={(e) => {
          e.stopPropagation();
          onAdd(model);
        }}
        disabled={loading}
      >
        {loading ? (
          <Loader2 size={14} className="text-white animate-spin" />
        ) : (
          <Plus size={16} className="text-white" />
        )}
      </button>

      {/* Source Badge */}
      <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full text-[10px]
                      bg-black/60 backdrop-blur-sm text-white/70 opacity-0 group-hover:opacity-100">
        {model.source === 'polypizza' ? 'Poly Pizza' : 'Poly Haven'}
      </div>
    </div>
  );
};

// ============================================================================
// Preview Modal Component
// ============================================================================

interface PreviewModalProps {
  model: Model3D | null;
  onClose: () => void;
  onAdd: (model: Model3D) => void;
}

const PreviewModal: React.FC<PreviewModalProps> = ({ model, onClose, onAdd }) => {
  if (!model) return null;

  return (
    <div
      className="absolute inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#1a1a2e] rounded-2xl w-full max-w-md overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Preview Image */}
        <div className="aspect-video bg-gradient-to-br from-purple-900/30 to-indigo-900/30 relative">
          {model.thumbnailUrl ? (
            <img
              src={model.previewUrl || model.thumbnailUrl}
              alt={model.name}
              className="w-full h-full object-contain"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <Box size={64} className="text-white/20" />
            </div>
          )}
          <button
            onClick={onClose}
            className="absolute top-3 right-3 w-8 h-8 bg-black/60 rounded-full flex items-center justify-center
                       hover:bg-black/80 transition-colors"
          >
            <X size={16} className="text-white" />
          </button>
        </div>

        {/* Details */}
        <div className="p-5">
          <h3 className="text-xl font-semibold text-white">{model.name}</h3>
          <div className="flex items-center gap-3 mt-2 text-sm text-white/60">
            <span className="uppercase">{model.format}</span>
            <span className="text-green-400">{model.license}</span>
            {model.author && <span>by {model.author}</span>}
          </div>

          {/* Transform Info */}
          <div className="mt-4 p-3 bg-white/5 rounded-lg">
            <p className="text-xs text-white/50 mb-2">After placing, you can:</p>
            <div className="grid grid-cols-2 gap-2 text-xs text-white/70">
              <div className="flex items-center gap-2">
                <Move size={12} className="text-purple-400" /> Move position
              </div>
              <div className="flex items-center gap-2">
                <Maximize2 size={12} className="text-purple-400" /> Rescale size
              </div>
              <div className="flex items-center gap-2">
                <RotateCw size={12} className="text-purple-400" /> Rotate freely
              </div>
              <div className="flex items-center gap-2">
                <Lock size={12} className="text-purple-400" /> Lock in place
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 mt-4">
            <button
              onClick={() => onAdd(model)}
              className="flex-1 h-11 bg-purple-600 hover:bg-purple-500 rounded-xl text-white font-medium
                         flex items-center justify-center gap-2 transition-colors"
            >
              <Plus size={18} />
              Add to Canvas
            </button>
            <a
              href={model.modelUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="h-11 px-4 bg-white/10 hover:bg-white/20 rounded-xl text-white
                         flex items-center justify-center gap-2 transition-colors"
            >
              <Download size={16} />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Main Component
// ============================================================================

export const ModelBrowser3DWidget: React.FC<ModelBrowser3DProps> = ({ api: propApi }) => {
  const API = propApi || (window as any).WidgetAPI || {
    emitOutput: console.log,
    setState: console.log,
    onInput: () => () => {},
    onStateChange: () => () => {},
    onMount: (cb: any) => cb({ state: {} }),
    log: console.log,
  };

  // State
  const [source, setSource] = useState<ModelSource>('polyhaven');
  const [category, setCategory] = useState('all');
  const [query, setQuery] = useState('');
  const [models, setModels] = useState<Model3D[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingModel, setLoadingModel] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [previewModel, setPreviewModel] = useState<Model3D | null>(null);
  const [addedCount, setAddedCount] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);

  // Categories based on source
  const categories = source === 'polypizza'
    ? POLY_PIZZA_CATEGORIES
    : POLY_HAVEN_CATEGORIES.map(c => ({
        id: c,
        name: c.charAt(0).toUpperCase() + c.slice(1),
      }));

  // Search models
  const searchModels = useCallback(async (resetPage = true) => {
    setLoading(true);
    const currentPage = resetPage ? 1 : page;

    try {
      if (source === 'polyhaven') {
        const result = await searchPolyHaven({
          query,
          categories: category === 'all' ? [] : [category],
          page: currentPage,
          limit: 12,
        });

        const converted: Model3D[] = result.models.map((m: PolyHavenModel) => ({
          id: `ph-${m.id}`,
          name: m.name,
          thumbnailUrl: m.thumbnailUrl,
          previewUrl: m.previewUrl,
          modelUrl: '', // Will be fetched on demand
          format: 'glb' as const,
          source: 'polyhaven' as ModelSource,
          category: m.categories[0] || 'props',
          author: m.authors.join(', '),
          license: 'CC0',
          downloadCount: m.downloadCount,
        }));

        setModels(resetPage ? converted : [...models, ...converted]);
        setHasMore(result.hasMore);
      } else {
        const results = await searchPolyPizza(query, category);
        setModels(resetPage ? results : [...models, ...results]);
        setHasMore(results.length >= 24);
      }

      if (resetPage) setPage(1);
    } catch (error) {
      API.log('Search error: ' + (error as Error).message);
    } finally {
      setLoading(false);
    }
  }, [source, query, category, page, models, API]);

  // Initial load
  useEffect(() => {
    searchModels(true);
  }, [source, category]);

  // Setup API handlers
  useEffect(() => {
    API.onMount((context: any) => {
      if (context.state?.source) setSource(context.state.source);
      if (context.state?.category) setCategory(context.state.category);
      if (context.state?.query) setQuery(context.state.query);
      API.log('ModelBrowser3D mounted');
    });

    API.onInput('search.set', (q: string) => {
      setQuery(q);
      searchModels(true);
    });

    API.onInput('category.set', (cat: string) => {
      setCategory(cat);
    });

    API.onInput('source.set', (src: ModelSource) => {
      setSource(src);
    });

    return () => {
      API.log('ModelBrowser3D unmounted');
    };
  }, []);

  // Handle adding a model
  const handleAddModel = async (model: Model3D) => {
    setLoadingModel(model.id);

    try {
      let modelUrl = model.modelUrl;

      // Fetch actual URL for Poly Haven models
      if (model.source === 'polyhaven' && !modelUrl) {
        const phId = model.id.replace('ph-', '');
        const url = await getPolyHavenUrl(phId);
        if (url) modelUrl = url;
      }

      if (!modelUrl) {
        API.log('Could not get model URL for: ' + model.name);
        return;
      }

      // Emit model selected event
      API.emitOutput('model.selected', {
        id: model.id,
        name: model.name,
        url: modelUrl,
        format: model.format,
        source: model.source,
        thumbnail: model.thumbnailUrl,
        transform: {
          position: { x: 0, y: 0, z: 0 },
          rotation: { x: 0, y: 0, z: 0 },
          scale: { x: 1, y: 1, z: 1 },
          locked: false,
        },
      });

      setAddedCount(c => c + 1);
      setPreviewModel(null);
      API.log('Added model: ' + model.name);

      // Save state
      API.setState({ source, category, query, lastAdded: model.id });
    } catch (error) {
      API.log('Error adding model: ' + (error as Error).message);
    } finally {
      setLoadingModel(null);
    }
  };

  // Handle drag start
  const handleDragStart = async (e: React.DragEvent, model: Model3D) => {
    let modelUrl = model.modelUrl;

    // Pre-fetch URL for Poly Haven
    if (model.source === 'polyhaven' && !modelUrl) {
      const phId = model.id.replace('ph-', '');
      const url = await getPolyHavenUrl(phId);
      if (url) modelUrl = url;
    }

    const dragData = {
      type: '3d-model',
      id: model.id,
      name: model.name,
      url: modelUrl,
      format: model.format,
      source: model.source,
      thumbnail: model.thumbnailUrl,
    };

    e.dataTransfer.setData('application/json', JSON.stringify(dragData));
    e.dataTransfer.setData('text/plain', model.name);
    e.dataTransfer.effectAllowed = 'copy';

    // Set drag image
    const dragImage = document.createElement('div');
    dragImage.className = 'w-16 h-16 bg-purple-600 rounded-lg flex items-center justify-center';
    dragImage.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="white"><path d="M21 16.5c0 .38-.21.71-.53.88l-7.9 4.44c-.16.12-.36.18-.57.18-.21 0-.41-.06-.57-.18l-7.9-4.44A.991.991 0 013 16.5v-9c0-.38.21-.71.53-.88l7.9-4.44c.16-.12.36-.18.57-.18.21 0 .41.06.57.18l7.9 4.44c.32.17.53.5.53.88v9z"/></svg>';
    document.body.appendChild(dragImage);
    e.dataTransfer.setDragImage(dragImage, 32, 32);
    setTimeout(() => document.body.removeChild(dragImage), 0);

    API.emitOutput('model.dragstart', dragData);
    API.log('Dragging: ' + model.name);
  };

  return (
    <div
      ref={containerRef}
      className="w-full h-full bg-[#0f0f19] text-white flex flex-col overflow-hidden font-sans"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
        <div className="flex items-center gap-2">
          <Box size={20} className="text-purple-400" />
          <span className="font-semibold">3D Models</span>
        </div>
        {addedCount > 0 && (
          <div className="flex items-center gap-1 px-2 py-1 bg-green-500/20 rounded-full text-green-400 text-xs">
            <Plus size={10} />
            {addedCount} added
          </div>
        )}
      </div>

      {/* Source Tabs */}
      <div className="flex border-b border-white/10">
        <button
          onClick={() => setSource('polyhaven')}
          className={`flex-1 py-2.5 text-sm transition-colors
                     ${source === 'polyhaven'
                       ? 'text-purple-400 border-b-2 border-purple-500 bg-purple-500/5'
                       : 'text-white/50 hover:text-white/80'
                     }`}
        >
          Poly Haven
        </button>
        <button
          onClick={() => setSource('polypizza')}
          className={`flex-1 py-2.5 text-sm transition-colors
                     ${source === 'polypizza'
                       ? 'text-purple-400 border-b-2 border-purple-500 bg-purple-500/5'
                       : 'text-white/50 hover:text-white/80'
                     }`}
        >
          Poly Pizza
        </button>
      </div>

      {/* Search */}
      <div className="px-3 py-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" size={16} />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && searchModels(true)}
            placeholder="Search 3D models..."
            className="w-full h-10 pl-10 pr-10 bg-white/5 border border-white/10 rounded-xl
                       text-white placeholder-white/40 text-sm focus:outline-none focus:border-purple-500
                       focus:ring-1 focus:ring-purple-500/30 transition-all"
          />
          {query && (
            <button
              onClick={() => { setQuery(''); searchModels(true); }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Categories */}
      <div className="flex gap-1 px-3 pb-3 overflow-x-auto scrollbar-hide">
        {categories.slice(0, 8).map((cat) => (
          <button
            key={cat.id}
            onClick={() => setCategory(cat.id)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs whitespace-nowrap transition-all
                       ${category === cat.id
                         ? 'bg-purple-600 text-white shadow-lg shadow-purple-500/25'
                         : 'bg-white/5 text-white/60 hover:bg-white/10 hover:text-white'
                       }`}
          >
            <CategoryIcon category={cat.id} size={12} />
            {cat.name}
          </button>
        ))}
      </div>

      {/* Model Grid */}
      <div className="flex-1 overflow-y-auto px-3 pb-3">
        {loading && models.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full">
            <Loader2 size={32} className="animate-spin text-purple-500" />
            <p className="mt-3 text-sm text-white/50">Loading models...</p>
          </div>
        ) : models.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-white/40">
            <Box size={48} />
            <p className="mt-3 text-sm">No models found</p>
            <p className="text-xs mt-1">Try a different search or category</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2">
              {models.map((model) => (
                <ModelCard
                  key={model.id}
                  model={model}
                  onAdd={handleAddModel}
                  onDragStart={handleDragStart}
                  loading={loadingModel === model.id}
                />
              ))}
            </div>

            {/* Load More */}
            {hasMore && (
              <button
                onClick={() => {
                  setPage(p => p + 1);
                  searchModels(false);
                }}
                disabled={loading}
                className="w-full mt-3 py-2.5 bg-white/5 hover:bg-white/10 rounded-xl
                           text-white/60 hover:text-white text-sm transition-all
                           disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <RefreshCw size={14} />
                )}
                Load more
              </button>
            )}
          </>
        )}
      </div>

      {/* Help Hint */}
      <div className="px-3 py-2 border-t border-white/10 bg-white/5">
        <p className="text-[10px] text-white/40 text-center">
          <Grip size={10} className="inline mr-1" />
          Drag models to canvas or click + to add
        </p>
      </div>

      {/* Preview Modal */}
      <PreviewModal
        model={previewModel}
        onClose={() => setPreviewModel(null)}
        onAdd={handleAddModel}
      />
    </div>
  );
};

export default ModelBrowser3DWidget;
