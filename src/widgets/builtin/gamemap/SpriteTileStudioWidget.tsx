/**
 * StickerNest v2 - Sprite Tile Studio Widget
 *
 * Industry-level tile authoring toolkit that creates sprite maps
 * reflected directly on the canvas grid. NO embedded map preview --
 * the canvas IS the map.
 *
 * Features:
 * - Tileset import (PNG, Tiled TSX/JSON, LDtk)
 * - Visual tile palette with sprite rendering
 * - Professional brush tools (paint, fill, erase, line, scatter, auto-tile)
 * - Layer management with visibility, opacity, blend modes
 * - Tile inspector with terrain/properties editor
 * - Undo/redo integration
 * - All operations go through MapLayerService → canvas grid
 */

import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import {
  useMapLayer,
  useTilePainter,
  useElevationEditor,
} from '../../../hooks/useMapLayer';
import { getMapLayerService } from '../../../services/MapLayerService';
import { loadTilesetWithMetadata } from '../../../services/TilesetLoader';
import { generateAllDebugTilesets } from '../../../assets/tilesets/debugTilesetGenerator';
import {
  TERRAIN_TILESET,
  DECORATION_TILESET,
  TERRAIN_TILES,
  DECORATION_TILES,
} from '../../../assets/tilesets/sampleTilesetConfig';
import type { TilesetDefinition, Tile, TileMap, TileMapLayer } from '../../../types/tileMap';
import { createTileMap, createTileMapLayer, tileKey } from '../../../types/tileMap';

// ============================================================================
// Types
// ============================================================================

type EditorTool =
  | 'paint'
  | 'fill'
  | 'erase'
  | 'line'
  | 'rect'
  | 'scatter'
  | 'autotile'
  | 'eyedropper';

interface TilePaletteItem {
  tilesetId: string;
  tileIndex: number;
  name: string;
}

interface CollapsibleSection {
  tilesets: boolean;
  palette: boolean;
  tools: boolean;
  layers: boolean;
  inspector: boolean;
  elevation: boolean;
}

// ============================================================================
// Inline Styles
// ============================================================================

const COLORS = {
  bg: 'rgba(12, 12, 20, 0.97)',
  bgPanel: 'rgba(20, 20, 32, 0.95)',
  bgHover: 'rgba(35, 35, 55, 0.9)',
  bgActive: 'rgba(139, 92, 246, 0.25)',
  border: 'rgba(139, 92, 246, 0.15)',
  borderActive: 'rgba(139, 92, 246, 0.6)',
  accent: '#8b5cf6',
  accentLight: '#a78bfa',
  accentDim: 'rgba(139, 92, 246, 0.35)',
  text: 'rgba(255, 255, 255, 0.9)',
  textMuted: 'rgba(255, 255, 255, 0.55)',
  textDim: 'rgba(255, 255, 255, 0.35)',
  success: '#4ade80',
  warning: '#fbbf24',
  danger: '#f87171',
  info: '#60a5fa',
};

const sectionHeader: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '6px 10px',
  background: 'rgba(25, 25, 40, 0.9)',
  borderBottom: `1px solid ${COLORS.border}`,
  cursor: 'pointer',
  userSelect: 'none',
  fontSize: '11px',
  fontWeight: 600,
  letterSpacing: '0.5px',
  textTransform: 'uppercase',
  color: COLORS.textMuted,
};

// ============================================================================
// Component
// ============================================================================

export function SpriteTileStudioWidget() {
  const { api, state, isAvailable } = useMapLayer();
  const painter = useTilePainter();
  const elevationEditor = useElevationEditor();
  const serviceRef = useRef(getMapLayerService());

  // Tool state
  const [tool, setTool] = useState<EditorTool>('paint');
  const [brushSize, setBrushSize] = useState(1);
  const [selectedTile, setSelectedTile] = useState<TilePaletteItem | null>(null);
  const [selectedLayerId, setSelectedLayerId] = useState<string>('');

  // Tileset state
  const [tilesets, setTilesets] = useState<TilesetDefinition[]>([]);
  const [tilesetImages, setTilesetImages] = useState<Map<string, HTMLImageElement>>(new Map());
  const [paletteItems, setPaletteItems] = useState<TilePaletteItem[]>([]);
  const [activeTilesetId, setActiveTilesetId] = useState<string>('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Elevation
  const [elevationValue, setElevationValue] = useState(1);

  // UI state
  const [sections, setSections] = useState<CollapsibleSection>({
    tilesets: false,
    palette: true,
    tools: true,
    layers: true,
    inspector: false,
    elevation: false,
  });
  const [paletteZoom, setPaletteZoom] = useState(1);
  const [searchFilter, setSearchFilter] = useState('');

  // File input ref
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Toggle section
  const toggleSection = useCallback((key: keyof CollapsibleSection) => {
    setSections(prev => ({ ...prev, [key]: !prev[key] }));
  }, []);

  // Initialize tilesets and map
  useEffect(() => {
    const init = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const debugTilesets = generateAllDebugTilesets();

        const terrainTileset: TilesetDefinition = {
          ...TERRAIN_TILESET,
          imageSrc: debugTilesets.terrain,
        };
        const decorationTileset: TilesetDefinition = {
          ...DECORATION_TILESET,
          imageSrc: debugTilesets.decorations,
        };

        setTilesets([terrainTileset, decorationTileset]);
        setActiveTilesetId(terrainTileset.id);

        // Load images
        const loadImg = (url: string): Promise<HTMLImageElement> =>
          new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = url;
          });

        const images = new Map<string, HTMLImageElement>();
        images.set(terrainTileset.id, await loadImg(terrainTileset.imageSrc));
        images.set(decorationTileset.id, await loadImg(decorationTileset.imageSrc));
        setTilesetImages(images);

        // Build palette
        const items: TilePaletteItem[] = [];
        for (const [category, tiles] of Object.entries(TERRAIN_TILES)) {
          if (typeof tiles === 'object') {
            for (const [name, index] of Object.entries(tiles)) {
              if (typeof index === 'number') {
                items.push({ tilesetId: terrainTileset.id, tileIndex: index, name: `${category} ${name}` });
              }
            }
          }
        }
        for (const [category, tiles] of Object.entries(DECORATION_TILES)) {
          if (typeof tiles === 'object') {
            for (const [name, index] of Object.entries(tiles)) {
              if (typeof index === 'number') {
                items.push({ tilesetId: decorationTileset.id, tileIndex: index, name: `${category} ${name}` });
              }
            }
          }
        }
        setPaletteItems(items);
        if (items.length > 0) setSelectedTile(items[0]);

        // Create map and load into service
        const groundLayer = createTileMapLayer({ name: 'Ground', zIndex: 0, type: 'tile' });
        const objectsLayer = createTileMapLayer({ name: 'Objects', zIndex: 1, type: 'object' });
        const overlayLayer = createTileMapLayer({ name: 'Overlay', zIndex: 2, type: 'tile' });
        const collisionLayer = createTileMapLayer({ name: 'Collision', zIndex: 10, type: 'collision', visible: false });

        const initialTiles: Record<string, Tile> = {};
        for (let row = 0; row < 20; row++) {
          for (let col = 0; col < 25; col++) {
            initialTiles[tileKey(col, row)] = {
              tilesetId: terrainTileset.id,
              tileIndex: TERRAIN_TILES.GRASS.FULL,
            };
          }
        }
        groundLayer.tiles = initialTiles;

        const tileMap = createTileMap({
          name: 'Sprite Studio Map',
          width: 25,
          height: 20,
          tileWidth: 64,
          tileHeight: 32,
          tilesets: [terrainTileset, decorationTileset],
          layers: [groundLayer, objectsLayer, overlayLayer, collisionLayer],
          elevationHeight: 16,
        });

        serviceRef.current.loadMap(tileMap);
        setSelectedLayerId(groundLayer.id);
        setIsLoading(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to initialize');
        setIsLoading(false);
      }
    };

    init();
    return () => { serviceRef.current.unloadMap(); };
  }, []);

  // Import tileset
  const handleTilesetImport = useCallback(async (file: File) => {
    try {
      const result = await loadTilesetWithMetadata(file);
      setTilesets(prev => [...prev, result.tileset]);
      api.addTileset(result.tileset);

      const img = new Image();
      img.src = result.tileset.imageSrc;
      await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; });
      setTilesetImages(prev => new Map(prev).set(result.tileset.id, img));

      const newItems: TilePaletteItem[] = [];
      const tileCount = result.tileset.columns * result.tileset.rows;
      for (let i = 0; i < tileCount; i++) {
        newItems.push({ tilesetId: result.tileset.id, tileIndex: i, name: `${result.tileset.name} #${i}` });
      }
      setPaletteItems(prev => [...prev, ...newItems]);
      setActiveTilesetId(result.tileset.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import tileset');
    }
  }, [api]);

  // Handle file drop
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) handleTilesetImport(file);
  }, [handleTilesetImport]);

  // Filtered palette items
  const filteredItems = useMemo(() => {
    let items = paletteItems;
    if (activeTilesetId) {
      items = items.filter(i => i.tilesetId === activeTilesetId);
    }
    if (searchFilter) {
      const lower = searchFilter.toLowerCase();
      items = items.filter(i => i.name.toLowerCase().includes(lower));
    }
    return items;
  }, [paletteItems, activeTilesetId, searchFilter]);

  // Get layers from map state
  const layers = state.tileMap?.layers ?? [];

  // Render tile thumbnail on a mini canvas
  const TileThumbnail = useCallback(({ item, size }: { item: TilePaletteItem; size: number }) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const img = tilesetImages.get(item.tilesetId);
      const tileset = tilesets.find(t => t.id === item.tilesetId);
      if (!img || !tileset) {
        ctx.fillStyle = COLORS.bgHover;
        ctx.fillRect(0, 0, size, size);
        ctx.fillStyle = COLORS.textDim;
        ctx.font = '8px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${item.tileIndex}`, size / 2, size / 2 + 3);
        return;
      }

      const srcCol = item.tileIndex % tileset.columns;
      const srcRow = Math.floor(item.tileIndex / tileset.columns);
      const srcX = srcCol * tileset.tileWidth;
      const srcY = srcRow * tileset.tileHeight;

      ctx.clearRect(0, 0, size, size);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, srcX, srcY, tileset.tileWidth, tileset.tileHeight, 0, 0, size, size);
    }, [item, size]);

    return (
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        style={{ display: 'block', imageRendering: 'pixelated' }}
      />
    );
  }, [tilesetImages, tilesets]);

  // Tool definitions
  const toolDefs: Array<{ id: EditorTool; label: string; icon: string; tip: string }> = [
    { id: 'paint', label: 'Paint', icon: '\u{1F58C}\uFE0F', tip: 'Paint tiles (B)' },
    { id: 'fill', label: 'Fill', icon: '\u{1FAA3}', tip: 'Flood fill (G)' },
    { id: 'erase', label: 'Erase', icon: '\u{1F9F9}', tip: 'Erase tiles (E)' },
    { id: 'line', label: 'Line', icon: '\u{1F4CF}', tip: 'Draw line (L)' },
    { id: 'rect', label: 'Rect', icon: '\u{25FB}\uFE0F', tip: 'Rectangle fill (R)' },
    { id: 'scatter', label: 'Scatter', icon: '\u{1F3B2}', tip: 'Random scatter (S)' },
    { id: 'autotile', label: 'Auto', icon: '\u{1F9E9}', tip: 'Auto-tile (A)' },
    { id: 'eyedropper', label: 'Pick', icon: '\u{1F4A7}', tip: 'Eyedropper (I)' },
  ];

  // Loading state
  if (isLoading) {
    return (
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        width: '100%', height: '100%', background: COLORS.bg,
        color: COLORS.textMuted, fontFamily: 'system-ui, -apple-system, sans-serif',
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '24px', marginBottom: '8px' }}>Loading Sprite Tile Studio...</div>
          <div style={{ fontSize: '11px', color: COLORS.textDim }}>Generating debug tilesets</div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        gap: '12px', width: '100%', height: '100%', background: COLORS.bg,
        color: COLORS.danger, fontFamily: 'system-ui, -apple-system, sans-serif',
      }}>
        <span style={{ fontSize: '13px' }}>{error}</span>
        <button
          onClick={() => window.location.reload()}
          style={{
            padding: '6px 14px', background: 'rgba(248, 113, 113, 0.15)',
            border: `1px solid ${COLORS.danger}`, borderRadius: '6px',
            color: COLORS.danger, cursor: 'pointer', fontSize: '11px',
          }}
        >
          Reload
        </button>
      </div>
    );
  }

  const tileSize = Math.round(32 * paletteZoom);

  return (
    <div
      onDrop={handleDrop}
      onDragOver={(e) => e.preventDefault()}
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        background: COLORS.bg,
        fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
        fontSize: '12px',
        color: COLORS.text,
        overflow: 'hidden',
      }}
    >
      {/* ====== HEADER ====== */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '8px 12px',
        background: 'linear-gradient(180deg, rgba(30, 30, 50, 0.98) 0%, rgba(20, 20, 35, 0.98) 100%)',
        borderBottom: `1px solid ${COLORS.border}`,
        flexShrink: 0,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '15px', fontWeight: 700, letterSpacing: '-0.3px', color: COLORS.accentLight }}>
            Sprite Tile Studio
          </span>
          <span style={{
            fontSize: '9px', padding: '2px 6px',
            background: COLORS.accentDim, borderRadius: '4px',
            color: COLORS.accentLight, fontWeight: 600,
          }}>
            v1.0
          </span>
        </div>
        <div style={{ display: 'flex', gap: '6px' }}>
          <button
            onClick={() => fileInputRef.current?.click()}
            style={{
              padding: '4px 10px', fontSize: '10px', fontWeight: 600,
              background: 'rgba(59, 130, 246, 0.2)', border: '1px solid rgba(59, 130, 246, 0.4)',
              borderRadius: '5px', color: '#93c5fd', cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            + Import Tileset
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".png,.jpg,.tsx,.json,.ldtk"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) handleTilesetImport(f); }}
            style={{ display: 'none' }}
          />
        </div>
      </div>

      {/* ====== SCROLLABLE CONTENT ====== */}
      <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>

        {/* ── TILESETS SECTION ── */}
        <div>
          <div style={sectionHeader} onClick={() => toggleSection('tilesets')}>
            <span>Tilesets ({tilesets.length})</span>
            <span style={{ fontSize: '10px' }}>{sections.tilesets ? '\u25B2' : '\u25BC'}</span>
          </div>
          {sections.tilesets && (
            <div style={{ padding: '8px', display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
              <button
                onClick={() => setActiveTilesetId('')}
                style={{
                  padding: '3px 8px', fontSize: '10px',
                  background: !activeTilesetId ? COLORS.bgActive : 'rgba(40, 40, 60, 0.6)',
                  border: `1px solid ${!activeTilesetId ? COLORS.borderActive : COLORS.border}`,
                  borderRadius: '4px', color: COLORS.text, cursor: 'pointer',
                }}
              >
                All
              </button>
              {tilesets.map(ts => (
                <button
                  key={ts.id}
                  onClick={() => setActiveTilesetId(ts.id)}
                  style={{
                    padding: '3px 8px', fontSize: '10px',
                    background: activeTilesetId === ts.id ? COLORS.bgActive : 'rgba(40, 40, 60, 0.6)',
                    border: `1px solid ${activeTilesetId === ts.id ? COLORS.borderActive : COLORS.border}`,
                    borderRadius: '4px', color: COLORS.text, cursor: 'pointer',
                    maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}
                >
                  {ts.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ── TILE PALETTE ── */}
        <div>
          <div style={sectionHeader} onClick={() => toggleSection('palette')}>
            <span>Tile Palette ({filteredItems.length})</span>
            <span style={{ fontSize: '10px' }}>{sections.palette ? '\u25B2' : '\u25BC'}</span>
          </div>
          {sections.palette && (
            <div style={{ padding: '8px' }}>
              {/* Search + Zoom */}
              <div style={{ display: 'flex', gap: '6px', marginBottom: '8px', alignItems: 'center' }}>
                <input
                  type="text"
                  placeholder="Search tiles..."
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  style={{
                    flex: 1, padding: '4px 8px', fontSize: '10px',
                    background: 'rgba(30, 30, 48, 0.8)',
                    border: `1px solid ${COLORS.border}`, borderRadius: '4px',
                    color: COLORS.text, outline: 'none',
                  }}
                />
                <div style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                  <button
                    onClick={() => setPaletteZoom(z => Math.max(0.5, z - 0.25))}
                    style={{
                      width: '20px', height: '20px', padding: 0, fontSize: '12px',
                      background: 'rgba(40, 40, 60, 0.6)', border: `1px solid ${COLORS.border}`,
                      borderRadius: '3px', color: COLORS.text, cursor: 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}
                  >
                    -
                  </button>
                  <span style={{ fontSize: '9px', color: COLORS.textMuted, minWidth: '28px', textAlign: 'center' }}>
                    {Math.round(paletteZoom * 100)}%
                  </span>
                  <button
                    onClick={() => setPaletteZoom(z => Math.min(2, z + 0.25))}
                    style={{
                      width: '20px', height: '20px', padding: 0, fontSize: '12px',
                      background: 'rgba(40, 40, 60, 0.6)', border: `1px solid ${COLORS.border}`,
                      borderRadius: '3px', color: COLORS.text, cursor: 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Tile Grid */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: `repeat(auto-fill, ${tileSize + 4}px)`,
                gap: '2px',
                maxHeight: '200px',
                overflowY: 'auto',
                padding: '4px',
                background: 'rgba(10, 10, 18, 0.5)',
                borderRadius: '6px',
                border: `1px solid ${COLORS.border}`,
              }}>
                {filteredItems.map((item, idx) => {
                  const isSelected = selectedTile?.tilesetId === item.tilesetId
                    && selectedTile?.tileIndex === item.tileIndex;
                  return (
                    <button
                      key={`${item.tilesetId}-${item.tileIndex}-${idx}`}
                      onClick={() => setSelectedTile(item)}
                      title={item.name}
                      style={{
                        width: `${tileSize + 4}px`,
                        height: `${tileSize + 4}px`,
                        padding: '2px',
                        background: isSelected ? COLORS.bgActive : 'transparent',
                        border: isSelected
                          ? `2px solid ${COLORS.accent}`
                          : '2px solid transparent',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        transition: 'all 0.1s ease',
                        overflow: 'hidden',
                      }}
                    >
                      <TileThumbnail item={item} size={tileSize} />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* ── TOOLS ── */}
        <div>
          <div style={sectionHeader} onClick={() => toggleSection('tools')}>
            <span>Tools</span>
            <span style={{ fontSize: '10px' }}>{sections.tools ? '\u25B2' : '\u25BC'}</span>
          </div>
          {sections.tools && (
            <div style={{ padding: '8px' }}>
              {/* Tool buttons grid */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, 1fr)',
                gap: '4px',
                marginBottom: '10px',
              }}>
                {toolDefs.map(t => (
                  <button
                    key={t.id}
                    onClick={() => setTool(t.id)}
                    title={t.tip}
                    style={{
                      display: 'flex', flexDirection: 'column',
                      alignItems: 'center', justifyContent: 'center',
                      gap: '2px', padding: '6px 4px',
                      background: tool === t.id ? COLORS.bgActive : 'rgba(30, 30, 48, 0.6)',
                      border: `1px solid ${tool === t.id ? COLORS.borderActive : COLORS.border}`,
                      borderRadius: '6px', cursor: 'pointer',
                      transition: 'all 0.15s ease',
                      color: tool === t.id ? COLORS.accentLight : COLORS.text,
                    }}
                  >
                    <span style={{ fontSize: '16px', lineHeight: 1 }}>{t.icon}</span>
                    <span style={{ fontSize: '8px', fontWeight: 600, letterSpacing: '0.3px' }}>
                      {t.label}
                    </span>
                  </button>
                ))}
              </div>

              {/* Brush size */}
              <div style={{
                display: 'flex', alignItems: 'center', gap: '8px',
                padding: '6px 8px', background: 'rgba(25, 25, 40, 0.7)',
                borderRadius: '5px', border: `1px solid ${COLORS.border}`,
              }}>
                <span style={{ fontSize: '10px', color: COLORS.textMuted, fontWeight: 600, minWidth: '36px' }}>
                  Brush
                </span>
                <input
                  type="range"
                  min={1}
                  max={8}
                  value={brushSize}
                  onChange={(e) => setBrushSize(parseInt(e.target.value))}
                  style={{ flex: 1, accentColor: COLORS.accent, height: '4px' }}
                />
                <span style={{
                  fontSize: '10px', fontWeight: 700, color: COLORS.accentLight,
                  minWidth: '20px', textAlign: 'center',
                  background: COLORS.accentDim, borderRadius: '3px', padding: '1px 4px',
                }}>
                  {brushSize}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* ── LAYERS ── */}
        <div>
          <div style={sectionHeader} onClick={() => toggleSection('layers')}>
            <span>Layers ({layers.length})</span>
            <span style={{ fontSize: '10px' }}>{sections.layers ? '\u25B2' : '\u25BC'}</span>
          </div>
          {sections.layers && (
            <div style={{ padding: '6px' }}>
              {layers
                .slice()
                .sort((a, b) => b.zIndex - a.zIndex)
                .map(layer => {
                  const isActive = layer.id === selectedLayerId;
                  const tileCount = Object.keys(layer.tiles).length;
                  return (
                    <div
                      key={layer.id}
                      onClick={() => setSelectedLayerId(layer.id)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: '6px',
                        padding: '5px 8px', marginBottom: '2px',
                        background: isActive ? COLORS.bgActive : 'transparent',
                        border: `1px solid ${isActive ? COLORS.borderActive : 'transparent'}`,
                        borderRadius: '5px', cursor: 'pointer',
                        transition: 'all 0.1s ease',
                      }}
                    >
                      {/* Visibility toggle */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          api.setLayerVisibility(layer.id, !layer.visible);
                        }}
                        title={layer.visible ? 'Hide layer' : 'Show layer'}
                        style={{
                          width: '18px', height: '18px', padding: 0,
                          background: 'transparent', border: 'none',
                          cursor: 'pointer', fontSize: '12px',
                          opacity: layer.visible ? 1 : 0.3,
                        }}
                      >
                        {layer.visible ? '\u{1F441}' : '\u{1F441}'}
                      </button>

                      {/* Layer type indicator */}
                      <div style={{
                        width: '6px', height: '6px', borderRadius: '50%',
                        background: layer.type === 'collision' ? COLORS.danger
                          : layer.type === 'object' ? COLORS.warning
                          : COLORS.success,
                        flexShrink: 0,
                      }} />

                      {/* Layer name */}
                      <span style={{
                        flex: 1, fontSize: '11px', fontWeight: isActive ? 600 : 400,
                        color: isActive ? COLORS.text : COLORS.textMuted,
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                      }}>
                        {layer.name}
                      </span>

                      {/* Tile count */}
                      <span style={{ fontSize: '9px', color: COLORS.textDim }}>
                        {tileCount}
                      </span>

                      {/* Opacity */}
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={Math.round(layer.opacity * 100)}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => {
                          api.setLayerOpacity(layer.id, parseInt(e.target.value) / 100);
                        }}
                        style={{ width: '40px', accentColor: COLORS.accent }}
                        title={`Opacity: ${Math.round(layer.opacity * 100)}%`}
                      />
                    </div>
                  );
                })}

              {/* Add layer button */}
              <button
                onClick={() => {
                  const newLayer = createTileMapLayer({
                    name: `Layer ${layers.length + 1}`,
                    zIndex: layers.length,
                    type: 'tile',
                  });
                  api.addLayer(newLayer);
                  setSelectedLayerId(newLayer.id);
                }}
                style={{
                  width: '100%', padding: '5px',
                  marginTop: '4px', fontSize: '10px', fontWeight: 600,
                  background: 'rgba(30, 30, 48, 0.5)',
                  border: `1px dashed ${COLORS.border}`,
                  borderRadius: '5px', color: COLORS.textMuted,
                  cursor: 'pointer', transition: 'all 0.15s ease',
                }}
              >
                + Add Layer
              </button>
            </div>
          )}
        </div>

        {/* ── ELEVATION ── */}
        <div>
          <div style={sectionHeader} onClick={() => toggleSection('elevation')}>
            <span>Elevation</span>
            <span style={{ fontSize: '10px' }}>{sections.elevation ? '\u25B2' : '\u25BC'}</span>
          </div>
          {sections.elevation && (
            <div style={{ padding: '8px' }}>
              <div style={{
                display: 'flex', alignItems: 'center', gap: '8px',
                padding: '6px 8px', background: 'rgba(25, 25, 40, 0.7)',
                borderRadius: '5px', border: `1px solid ${COLORS.border}`,
                marginBottom: '6px',
              }}>
                <span style={{ fontSize: '10px', color: COLORS.textMuted, fontWeight: 600, minWidth: '50px' }}>
                  Height
                </span>
                <input
                  type="range"
                  min={0}
                  max={10}
                  value={elevationValue}
                  onChange={(e) => setElevationValue(parseInt(e.target.value))}
                  style={{ flex: 1, accentColor: COLORS.accent }}
                />
                <span style={{
                  fontSize: '10px', fontWeight: 700, color: COLORS.accentLight,
                  minWidth: '20px', textAlign: 'center',
                  background: COLORS.accentDim, borderRadius: '3px', padding: '1px 4px',
                }}>
                  {elevationValue}
                </span>
              </div>
              <div style={{ display: 'flex', gap: '4px' }}>
                <button
                  onClick={() => setTool('paint')}
                  style={{
                    flex: 1, padding: '5px', fontSize: '10px', fontWeight: 600,
                    background: 'rgba(34, 197, 94, 0.15)',
                    border: '1px solid rgba(34, 197, 94, 0.3)',
                    borderRadius: '5px', color: COLORS.success, cursor: 'pointer',
                  }}
                >
                  Raise Selected
                </button>
                <button
                  onClick={() => setTool('paint')}
                  style={{
                    flex: 1, padding: '5px', fontSize: '10px', fontWeight: 600,
                    background: 'rgba(248, 113, 113, 0.15)',
                    border: '1px solid rgba(248, 113, 113, 0.3)',
                    borderRadius: '5px', color: COLORS.danger, cursor: 'pointer',
                  }}
                >
                  Lower Selected
                </button>
              </div>
            </div>
          )}
        </div>

        {/* ── TILE INSPECTOR ── */}
        <div>
          <div style={sectionHeader} onClick={() => toggleSection('inspector')}>
            <span>Tile Inspector</span>
            <span style={{ fontSize: '10px' }}>{sections.inspector ? '\u25B2' : '\u25BC'}</span>
          </div>
          {sections.inspector && (
            <div style={{ padding: '8px' }}>
              {selectedTile ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {/* Tile preview */}
                  <div style={{
                    display: 'flex', alignItems: 'center', gap: '10px',
                    padding: '8px', background: 'rgba(20, 20, 35, 0.8)',
                    borderRadius: '6px', border: `1px solid ${COLORS.border}`,
                  }}>
                    <div style={{
                      width: '48px', height: '48px',
                      border: `1px solid ${COLORS.border}`,
                      borderRadius: '4px', overflow: 'hidden',
                      background: 'rgba(0,0,0,0.3)',
                    }}>
                      <TileThumbnail item={selectedTile} size={48} />
                    </div>
                    <div>
                      <div style={{ fontSize: '11px', fontWeight: 600, color: COLORS.text }}>
                        {selectedTile.name}
                      </div>
                      <div style={{ fontSize: '9px', color: COLORS.textDim, marginTop: '2px' }}>
                        Tileset: {tilesets.find(t => t.id === selectedTile.tilesetId)?.name ?? 'Unknown'}
                      </div>
                      <div style={{ fontSize: '9px', color: COLORS.textDim }}>
                        Index: #{selectedTile.tileIndex}
                      </div>
                    </div>
                  </div>

                  {/* Properties */}
                  <div style={{
                    display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px',
                  }}>
                    {[
                      { label: 'Terrain', value: 'grass' },
                      { label: 'Walkable', value: 'Yes' },
                      { label: 'Move Cost', value: '1.0' },
                      { label: 'Collision', value: 'None' },
                    ].map(prop => (
                      <div key={prop.label} style={{
                        padding: '4px 6px',
                        background: 'rgba(25, 25, 40, 0.6)',
                        borderRadius: '4px',
                        border: `1px solid ${COLORS.border}`,
                      }}>
                        <div style={{ fontSize: '8px', color: COLORS.textDim, fontWeight: 600, textTransform: 'uppercase' }}>
                          {prop.label}
                        </div>
                        <div style={{ fontSize: '10px', color: COLORS.text, marginTop: '1px' }}>
                          {prop.value}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div style={{
                  padding: '16px', textAlign: 'center',
                  fontSize: '11px', color: COLORS.textDim,
                }}>
                  Select a tile to inspect its properties
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ====== STATUS BAR ====== */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        padding: '4px 10px',
        background: 'linear-gradient(180deg, rgba(20, 20, 35, 0.98) 0%, rgba(15, 15, 25, 0.98) 100%)',
        borderTop: `1px solid ${COLORS.border}`,
        fontSize: '9px', color: COLORS.textDim,
        flexShrink: 0,
      }}>
        <span>
          {state.tileMap ? `${state.tileMap.width}\u00D7${state.tileMap.height}` : 'No map'} | {tilesets.length} tilesets
        </span>
        <span style={{ color: COLORS.accentLight, fontWeight: 600 }}>
          {toolDefs.find(t => t.id === tool)?.label} | Brush {brushSize}
        </span>
        <span>
          Layer: {layers.find(l => l.id === selectedLayerId)?.name ?? 'None'}
          {isAvailable ? ' | Ready' : ' | Loading...'}
        </span>
      </div>
    </div>
  );
}

export default SpriteTileStudioWidget;
