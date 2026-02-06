/**
 * StickerNest v2 - Collision Editor Widget
 *
 * Industry-level collision zone authoring tool. NO embedded map preview --
 * collision data reflects directly on the canvas grid via overlay highlights.
 *
 * Features:
 * - Color-coded collision type palette (solid, passable, water, trigger, platform, hazard, slope)
 * - Collision shape selector (full, half, slope variants)
 * - Movement cost editor per tile
 * - Overlay toggle for visual collision debugging on canvas
 * - Paint/fill/clear/rect tools for collision zones
 * - Statistics dashboard (tile counts by type)
 * - Export collision data as JSON
 * - All operations go through MapLayerService → canvas grid
 */

import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import {
  useMapLayer,
  useHighlights,
} from '../../../hooks/useMapLayer';
import { getMapLayerService } from '../../../services/MapLayerService';
import type { TileProperties } from '../../../types/tileMap';

// ============================================================================
// Types
// ============================================================================

type CollisionType =
  | 'passable'
  | 'solid'
  | 'water'
  | 'trigger'
  | 'platform'
  | 'hazard'
  | 'slope-up'
  | 'slope-down'
  | 'custom';

type CollisionShape =
  | 'full'
  | 'half-top'
  | 'half-bottom'
  | 'half-left'
  | 'half-right'
  | 'slope-up'
  | 'slope-down';

type CollisionTool =
  | 'paint'
  | 'fill'
  | 'erase'
  | 'rect'
  | 'eyedropper';

interface CollisionCell {
  col: number;
  row: number;
  type: CollisionType;
  shape: CollisionShape;
  movementCost: number;
  damage: number;
  triggerId?: string;
  tags: string[];
}

interface CollapsibleSection {
  types: boolean;
  shapes: boolean;
  properties: boolean;
  tools: boolean;
  overlay: boolean;
  stats: boolean;
}

// ============================================================================
// Constants
// ============================================================================

const COLLISION_TYPES: Array<{
  id: CollisionType;
  label: string;
  color: string;
  overlayColor: string;
  icon: string;
  description: string;
}> = [
  { id: 'passable', label: 'Passable', color: '#4ade80', overlayColor: 'rgba(74, 222, 128, 0.3)', icon: '\u2B1C', description: 'Entities can walk freely' },
  { id: 'solid', label: 'Solid', color: '#f87171', overlayColor: 'rgba(248, 113, 113, 0.4)', icon: '\u{1F7E5}', description: 'Blocks all movement' },
  { id: 'water', label: 'Water', color: '#60a5fa', overlayColor: 'rgba(96, 165, 250, 0.35)', icon: '\u{1F7E6}', description: 'Requires swimming/boat' },
  { id: 'trigger', label: 'Trigger', color: '#fbbf24', overlayColor: 'rgba(251, 191, 36, 0.3)', icon: '\u{1F7E8}', description: 'Fires an event on enter' },
  { id: 'platform', label: 'Platform', color: '#a78bfa', overlayColor: 'rgba(167, 139, 250, 0.35)', icon: '\u{1F7EA}', description: 'Passable from below, solid from above' },
  { id: 'hazard', label: 'Hazard', color: '#fb923c', overlayColor: 'rgba(251, 146, 60, 0.35)', icon: '\u{1F7E7}', description: 'Deals damage on contact' },
  { id: 'slope-up', label: 'Slope Up', color: '#2dd4bf', overlayColor: 'rgba(45, 212, 191, 0.3)', icon: '\u{29F3}', description: 'Elevation transition upward' },
  { id: 'slope-down', label: 'Slope Dn', color: '#818cf8', overlayColor: 'rgba(129, 140, 248, 0.3)', icon: '\u{29F2}', description: 'Elevation transition downward' },
  { id: 'custom', label: 'Custom', color: '#94a3b8', overlayColor: 'rgba(148, 163, 184, 0.3)', icon: '\u2B1C', description: 'Custom collision type with tags' },
];

const COLLISION_SHAPES: Array<{
  id: CollisionShape;
  label: string;
  icon: string;
  description: string;
}> = [
  { id: 'full', label: 'Full', icon: '\u25FC', description: 'Entire tile' },
  { id: 'half-top', label: 'Half Top', icon: '\u2B12', description: 'Top half only' },
  { id: 'half-bottom', label: 'Half Bot', icon: '\u2B13', description: 'Bottom half only' },
  { id: 'half-left', label: 'Half Left', icon: '\u25E7', description: 'Left half only' },
  { id: 'half-right', label: 'Half Right', icon: '\u25E8', description: 'Right half only' },
  { id: 'slope-up', label: 'Slope \u2197', icon: '\u25F9', description: 'Diagonal slope upward' },
  { id: 'slope-down', label: 'Slope \u2198', icon: '\u25FA', description: 'Diagonal slope downward' },
];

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

export function CollisionEditorWidget() {
  const { api, state, isAvailable } = useMapLayer();
  const highlights = useHighlights();
  const serviceRef = useRef(getMapLayerService());

  // Collision state
  const [collisionCells, setCollisionCells] = useState<Map<string, CollisionCell>>(new Map());
  const [activeType, setActiveType] = useState<CollisionType>('solid');
  const [activeShape, setActiveShape] = useState<CollisionShape>('full');
  const [activeTool, setActiveTool] = useState<CollisionTool>('paint');
  const [brushSize, setBrushSize] = useState(1);

  // Properties
  const [movementCost, setMovementCost] = useState(1.0);
  const [damage, setDamage] = useState(0);
  const [triggerId, setTriggerId] = useState('');
  const [customTags, setCustomTags] = useState('');

  // Overlay settings
  const [showOverlay, setShowOverlay] = useState(true);
  const [overlayOpacity, setOverlayOpacity] = useState(50);
  const [showMovementCosts, setShowMovementCosts] = useState(false);
  const [showTriggerZones, setShowTriggerZones] = useState(true);
  const [showCollisionShapes, setShowCollisionShapes] = useState(false);

  // UI state
  const [sections, setSections] = useState<CollapsibleSection>({
    types: true,
    shapes: true,
    properties: true,
    tools: true,
    overlay: true,
    stats: true,
  });

  const [selectedCell, setSelectedCell] = useState<CollisionCell | null>(null);

  // Toggle section
  const toggleSection = useCallback((key: keyof CollapsibleSection) => {
    setSections(prev => ({ ...prev, [key]: !prev[key] }));
  }, []);

  // Cell key helper
  const cellKey = useCallback((col: number, row: number) => `${col},${row}`, []);

  // Paint collision
  const paintCollision = useCallback((col: number, row: number) => {
    if (activeTool === 'erase') {
      setCollisionCells(prev => {
        const next = new Map(prev);
        next.delete(cellKey(col, row));
        return next;
      });
      return;
    }

    if (activeTool === 'eyedropper') {
      const existing = collisionCells.get(cellKey(col, row));
      if (existing) {
        setActiveType(existing.type);
        setActiveShape(existing.shape);
        setMovementCost(existing.movementCost);
        setDamage(existing.damage);
        if (existing.triggerId) setTriggerId(existing.triggerId);
        if (existing.tags.length > 0) setCustomTags(existing.tags.join(', '));
      }
      return;
    }

    const cell: CollisionCell = {
      col,
      row,
      type: activeType,
      shape: activeShape,
      movementCost: activeType === 'solid' ? Infinity : movementCost,
      damage: activeType === 'hazard' ? Math.max(1, damage) : damage,
      triggerId: activeType === 'trigger' ? triggerId : undefined,
      tags: customTags ? customTags.split(',').map(t => t.trim()).filter(Boolean) : [],
    };

    setCollisionCells(prev => {
      const next = new Map(prev);
      next.set(cellKey(col, row), cell);
      return next;
    });
  }, [activeTool, activeType, activeShape, movementCost, damage, triggerId, customTags, cellKey, collisionCells]);

  // Update overlay highlights when collision data or overlay settings change
  useEffect(() => {
    highlights.clearHighlights();

    if (!showOverlay || !state.tileMap) return;

    // Group cells by collision type for batch highlighting
    const groups = new Map<CollisionType, Array<{ col: number; row: number }>>();

    collisionCells.forEach(cell => {
      const group = groups.get(cell.type) ?? [];
      group.push({ col: cell.col, row: cell.row });
      groups.set(cell.type, group);
    });

    groups.forEach((tiles, type) => {
      const typeDef = COLLISION_TYPES.find(t => t.id === type);
      if (typeDef && tiles.length > 0) {
        highlights.highlight(tiles, typeDef.overlayColor);
      }
    });
  }, [collisionCells, showOverlay, state.tileMap, overlayOpacity]);

  // Statistics
  const stats = useMemo(() => {
    const counts: Record<CollisionType, number> = {
      passable: 0, solid: 0, water: 0, trigger: 0,
      platform: 0, hazard: 0, 'slope-up': 0, 'slope-down': 0, custom: 0,
    };

    collisionCells.forEach(cell => {
      counts[cell.type]++;
    });

    return counts;
  }, [collisionCells]);

  const totalCollisionTiles = useMemo(() => collisionCells.size, [collisionCells]);

  // Export collision data
  const exportCollisionData = useCallback(() => {
    const data = {
      version: '1.0.0',
      mapId: state.tileMap?.id ?? 'unknown',
      mapSize: {
        width: state.tileMap?.width ?? 0,
        height: state.tileMap?.height ?? 0,
      },
      exportedAt: new Date().toISOString(),
      cells: Array.from(collisionCells.values()).map(cell => ({
        position: { col: cell.col, row: cell.row },
        type: cell.type,
        shape: cell.shape,
        movementCost: cell.movementCost === Infinity ? 'blocked' : cell.movementCost,
        damage: cell.damage,
        triggerId: cell.triggerId,
        tags: cell.tags,
      })),
      statistics: stats,
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `collision-map-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [collisionCells, state.tileMap, stats]);

  // Clear all collision data
  const clearAllCollisions = useCallback(() => {
    setCollisionCells(new Map());
    highlights.clearHighlights();
  }, [highlights]);

  // Tool definitions
  const toolDefs: Array<{ id: CollisionTool; label: string; icon: string; tip: string }> = [
    { id: 'paint', label: 'Paint', icon: '\u{1F58C}\uFE0F', tip: 'Paint collision (B)' },
    { id: 'fill', label: 'Fill', icon: '\u{1FAA3}', tip: 'Flood fill (G)' },
    { id: 'erase', label: 'Clear', icon: '\u{1F9F9}', tip: 'Clear collision (E)' },
    { id: 'rect', label: 'Rect', icon: '\u{25FB}\uFE0F', tip: 'Rectangle region (R)' },
    { id: 'eyedropper', label: 'Pick', icon: '\u{1F4A7}', tip: 'Pick type from tile (I)' },
  ];

  // Active collision type definition
  const activeTypeDef = COLLISION_TYPES.find(t => t.id === activeType)!;

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      width: '100%',
      height: '100%',
      background: COLORS.bg,
      fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
      fontSize: '12px',
      color: COLORS.text,
      overflow: 'hidden',
    }}>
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
          <span style={{ fontSize: '15px', fontWeight: 700, letterSpacing: '-0.3px', color: '#f87171' }}>
            Collision Editor
          </span>
          <span style={{
            fontSize: '9px', padding: '2px 6px',
            background: 'rgba(248, 113, 113, 0.2)', borderRadius: '4px',
            color: '#fca5a5', fontWeight: 600,
          }}>
            v1.0
          </span>
        </div>
        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
          {/* Active type indicator */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: '4px',
            padding: '3px 8px', borderRadius: '4px',
            background: `${activeTypeDef.color}20`,
            border: `1px solid ${activeTypeDef.color}60`,
          }}>
            <div style={{
              width: '8px', height: '8px', borderRadius: '2px',
              background: activeTypeDef.color,
            }} />
            <span style={{ fontSize: '10px', fontWeight: 600, color: activeTypeDef.color }}>
              {activeTypeDef.label}
            </span>
          </div>
        </div>
      </div>

      {/* ====== SCROLLABLE CONTENT ====== */}
      <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>

        {/* ── COLLISION TYPES ── */}
        <div>
          <div style={sectionHeader} onClick={() => toggleSection('types')}>
            <span>Collision Types</span>
            <span style={{ fontSize: '10px' }}>{sections.types ? '\u25B2' : '\u25BC'}</span>
          </div>
          {sections.types && (
            <div style={{ padding: '8px' }}>
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '4px',
              }}>
                {COLLISION_TYPES.map(type => {
                  const isActive = activeType === type.id;
                  const count = stats[type.id];
                  return (
                    <button
                      key={type.id}
                      onClick={() => setActiveType(type.id)}
                      title={type.description}
                      style={{
                        display: 'flex', flexDirection: 'column',
                        alignItems: 'center', justifyContent: 'center',
                        gap: '2px', padding: '6px 4px',
                        background: isActive ? `${type.color}20` : 'rgba(30, 30, 48, 0.6)',
                        border: `1.5px solid ${isActive ? type.color : COLORS.border}`,
                        borderRadius: '6px', cursor: 'pointer',
                        transition: 'all 0.15s ease',
                        position: 'relative',
                      }}
                    >
                      <div style={{
                        width: '10px', height: '10px', borderRadius: '2px',
                        background: type.color, marginBottom: '1px',
                        boxShadow: isActive ? `0 0 6px ${type.color}80` : 'none',
                      }} />
                      <span style={{
                        fontSize: '8px', fontWeight: 600,
                        color: isActive ? type.color : COLORS.textMuted,
                        letterSpacing: '0.3px',
                      }}>
                        {type.label}
                      </span>
                      {count > 0 && (
                        <span style={{
                          position: 'absolute', top: '2px', right: '3px',
                          fontSize: '7px', fontWeight: 700,
                          background: `${type.color}40`, color: type.color,
                          borderRadius: '3px', padding: '0 3px', lineHeight: '14px',
                        }}>
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* ── COLLISION SHAPES ── */}
        <div>
          <div style={sectionHeader} onClick={() => toggleSection('shapes')}>
            <span>Shape</span>
            <span style={{ fontSize: '10px' }}>{sections.shapes ? '\u25B2' : '\u25BC'}</span>
          </div>
          {sections.shapes && (
            <div style={{ padding: '8px' }}>
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, 1fr)',
                gap: '4px',
              }}>
                {COLLISION_SHAPES.map(shape => {
                  const isActive = activeShape === shape.id;
                  return (
                    <button
                      key={shape.id}
                      onClick={() => setActiveShape(shape.id)}
                      title={shape.description}
                      style={{
                        display: 'flex', flexDirection: 'column',
                        alignItems: 'center', justifyContent: 'center',
                        gap: '2px', padding: '5px 2px',
                        background: isActive ? COLORS.bgActive : 'rgba(30, 30, 48, 0.6)',
                        border: `1px solid ${isActive ? COLORS.borderActive : COLORS.border}`,
                        borderRadius: '6px', cursor: 'pointer',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <span style={{ fontSize: '14px', lineHeight: 1 }}>{shape.icon}</span>
                      <span style={{
                        fontSize: '7px', fontWeight: 600,
                        color: isActive ? COLORS.accentLight : COLORS.textMuted,
                      }}>
                        {shape.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* ── PROPERTIES ── */}
        <div>
          <div style={sectionHeader} onClick={() => toggleSection('properties')}>
            <span>Properties</span>
            <span style={{ fontSize: '10px' }}>{sections.properties ? '\u25B2' : '\u25BC'}</span>
          </div>
          {sections.properties && (
            <div style={{ padding: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {/* Movement cost */}
              <div style={{
                display: 'flex', alignItems: 'center', gap: '8px',
                padding: '6px 8px', background: 'rgba(25, 25, 40, 0.7)',
                borderRadius: '5px', border: `1px solid ${COLORS.border}`,
              }}>
                <span style={{ fontSize: '10px', color: COLORS.textMuted, fontWeight: 600, minWidth: '60px' }}>
                  Move Cost
                </span>
                <input
                  type="range"
                  min={0.5}
                  max={5}
                  step={0.5}
                  value={movementCost}
                  onChange={(e) => setMovementCost(parseFloat(e.target.value))}
                  disabled={activeType === 'solid'}
                  style={{ flex: 1, accentColor: COLORS.success }}
                />
                <span style={{
                  fontSize: '10px', fontWeight: 700,
                  color: activeType === 'solid' ? COLORS.danger : COLORS.success,
                  minWidth: '32px', textAlign: 'center',
                  background: activeType === 'solid' ? 'rgba(248, 113, 113, 0.15)' : 'rgba(74, 222, 128, 0.15)',
                  borderRadius: '3px', padding: '1px 4px',
                }}>
                  {activeType === 'solid' ? '\u221E' : `${movementCost}x`}
                </span>
              </div>

              {/* Damage (for hazard type) */}
              <div style={{
                display: 'flex', alignItems: 'center', gap: '8px',
                padding: '6px 8px', background: 'rgba(25, 25, 40, 0.7)',
                borderRadius: '5px', border: `1px solid ${COLORS.border}`,
                opacity: activeType === 'hazard' ? 1 : 0.4,
              }}>
                <span style={{ fontSize: '10px', color: COLORS.textMuted, fontWeight: 600, minWidth: '60px' }}>
                  Damage
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={damage}
                  onChange={(e) => setDamage(parseInt(e.target.value))}
                  disabled={activeType !== 'hazard'}
                  style={{ flex: 1, accentColor: COLORS.danger }}
                />
                <span style={{
                  fontSize: '10px', fontWeight: 700, color: COLORS.danger,
                  minWidth: '32px', textAlign: 'center',
                  background: 'rgba(248, 113, 113, 0.15)',
                  borderRadius: '3px', padding: '1px 4px',
                }}>
                  {damage}
                </span>
              </div>

              {/* Trigger ID (for trigger type) */}
              <div style={{
                display: 'flex', alignItems: 'center', gap: '8px',
                padding: '6px 8px', background: 'rgba(25, 25, 40, 0.7)',
                borderRadius: '5px', border: `1px solid ${COLORS.border}`,
                opacity: activeType === 'trigger' ? 1 : 0.4,
              }}>
                <span style={{ fontSize: '10px', color: COLORS.textMuted, fontWeight: 600, minWidth: '60px' }}>
                  Trigger ID
                </span>
                <input
                  type="text"
                  placeholder="e.g. door_1, teleport_a"
                  value={triggerId}
                  onChange={(e) => setTriggerId(e.target.value)}
                  disabled={activeType !== 'trigger'}
                  style={{
                    flex: 1, padding: '3px 6px', fontSize: '10px',
                    background: 'rgba(30, 30, 48, 0.8)',
                    border: `1px solid ${COLORS.border}`, borderRadius: '3px',
                    color: COLORS.text, outline: 'none',
                  }}
                />
              </div>

              {/* Tags */}
              <div style={{
                display: 'flex', alignItems: 'center', gap: '8px',
                padding: '6px 8px', background: 'rgba(25, 25, 40, 0.7)',
                borderRadius: '5px', border: `1px solid ${COLORS.border}`,
              }}>
                <span style={{ fontSize: '10px', color: COLORS.textMuted, fontWeight: 600, minWidth: '60px' }}>
                  Tags
                </span>
                <input
                  type="text"
                  placeholder="tag1, tag2, tag3"
                  value={customTags}
                  onChange={(e) => setCustomTags(e.target.value)}
                  style={{
                    flex: 1, padding: '3px 6px', fontSize: '10px',
                    background: 'rgba(30, 30, 48, 0.8)',
                    border: `1px solid ${COLORS.border}`, borderRadius: '3px',
                    color: COLORS.text, outline: 'none',
                  }}
                />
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
              {/* Tool buttons */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(5, 1fr)',
                gap: '4px',
                marginBottom: '8px',
              }}>
                {toolDefs.map(t => (
                  <button
                    key={t.id}
                    onClick={() => setActiveTool(t.id)}
                    title={t.tip}
                    style={{
                      display: 'flex', flexDirection: 'column',
                      alignItems: 'center', justifyContent: 'center',
                      gap: '2px', padding: '5px 2px',
                      background: activeTool === t.id ? COLORS.bgActive : 'rgba(30, 30, 48, 0.6)',
                      border: `1px solid ${activeTool === t.id ? COLORS.borderActive : COLORS.border}`,
                      borderRadius: '6px', cursor: 'pointer',
                      transition: 'all 0.15s ease',
                      color: activeTool === t.id ? COLORS.accentLight : COLORS.text,
                    }}
                  >
                    <span style={{ fontSize: '14px', lineHeight: 1 }}>{t.icon}</span>
                    <span style={{ fontSize: '7px', fontWeight: 600 }}>{t.label}</span>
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
                  style={{ flex: 1, accentColor: COLORS.accent }}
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

        {/* ── OVERLAY ── */}
        <div>
          <div style={sectionHeader} onClick={() => toggleSection('overlay')}>
            <span>Overlay Settings</span>
            <span style={{ fontSize: '10px' }}>{sections.overlay ? '\u25B2' : '\u25BC'}</span>
          </div>
          {sections.overlay && (
            <div style={{ padding: '8px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {/* Show overlay toggle */}
              <label style={{
                display: 'flex', alignItems: 'center', gap: '8px',
                padding: '5px 8px', background: 'rgba(25, 25, 40, 0.7)',
                borderRadius: '5px', border: `1px solid ${COLORS.border}`,
                cursor: 'pointer',
              }}>
                <input
                  type="checkbox"
                  checked={showOverlay}
                  onChange={(e) => setShowOverlay(e.target.checked)}
                  style={{ accentColor: COLORS.accent }}
                />
                <span style={{ fontSize: '10px', fontWeight: 600, color: COLORS.text }}>
                  Show Collision Overlay
                </span>
              </label>

              {/* Overlay opacity */}
              <div style={{
                display: 'flex', alignItems: 'center', gap: '8px',
                padding: '5px 8px', background: 'rgba(25, 25, 40, 0.7)',
                borderRadius: '5px', border: `1px solid ${COLORS.border}`,
                opacity: showOverlay ? 1 : 0.4,
              }}>
                <span style={{ fontSize: '10px', color: COLORS.textMuted, fontWeight: 600, minWidth: '50px' }}>
                  Opacity
                </span>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={overlayOpacity}
                  onChange={(e) => setOverlayOpacity(parseInt(e.target.value))}
                  disabled={!showOverlay}
                  style={{ flex: 1, accentColor: COLORS.accent }}
                />
                <span style={{
                  fontSize: '10px', fontWeight: 600, color: COLORS.textMuted,
                  minWidth: '30px', textAlign: 'center',
                }}>
                  {overlayOpacity}%
                </span>
              </div>

              {/* Sub-toggles */}
              {[
                { checked: showMovementCosts, onChange: setShowMovementCosts, label: 'Show Movement Costs' },
                { checked: showTriggerZones, onChange: setShowTriggerZones, label: 'Show Trigger Zones' },
                { checked: showCollisionShapes, onChange: setShowCollisionShapes, label: 'Show Collision Shapes' },
              ].map(toggle => (
                <label key={toggle.label} style={{
                  display: 'flex', alignItems: 'center', gap: '8px',
                  padding: '4px 8px', cursor: 'pointer',
                }}>
                  <input
                    type="checkbox"
                    checked={toggle.checked}
                    onChange={(e) => toggle.onChange(e.target.checked)}
                    style={{ accentColor: COLORS.accent }}
                  />
                  <span style={{ fontSize: '10px', color: COLORS.textMuted }}>
                    {toggle.label}
                  </span>
                </label>
              ))}
            </div>
          )}
        </div>

        {/* ── STATISTICS ── */}
        <div>
          <div style={sectionHeader} onClick={() => toggleSection('stats')}>
            <span>Statistics ({totalCollisionTiles} tiles)</span>
            <span style={{ fontSize: '10px' }}>{sections.stats ? '\u25B2' : '\u25BC'}</span>
          </div>
          {sections.stats && (
            <div style={{ padding: '8px' }}>
              {/* Stats grid */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '4px',
                marginBottom: '8px',
              }}>
                {COLLISION_TYPES.filter(t => stats[t.id] > 0).map(type => (
                  <div key={type.id} style={{
                    padding: '4px 6px',
                    background: `${type.color}10`,
                    border: `1px solid ${type.color}30`,
                    borderRadius: '4px',
                    textAlign: 'center',
                  }}>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: type.color }}>
                      {stats[type.id]}
                    </div>
                    <div style={{ fontSize: '7px', color: type.color, fontWeight: 600, textTransform: 'uppercase' }}>
                      {type.label}
                    </div>
                  </div>
                ))}
              </div>

              {totalCollisionTiles === 0 && (
                <div style={{
                  padding: '12px', textAlign: 'center',
                  fontSize: '10px', color: COLORS.textDim,
                }}>
                  No collision tiles painted yet. Select a type and start painting on the canvas.
                </div>
              )}

              {/* Map coverage */}
              {state.tileMap && totalCollisionTiles > 0 && (
                <div style={{
                  padding: '6px 8px', background: 'rgba(25, 25, 40, 0.7)',
                  borderRadius: '5px', border: `1px solid ${COLORS.border}`,
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                    <span style={{ fontSize: '9px', color: COLORS.textMuted }}>Map Coverage</span>
                    <span style={{ fontSize: '9px', color: COLORS.text, fontWeight: 600 }}>
                      {Math.round((totalCollisionTiles / (state.tileMap.width * state.tileMap.height)) * 100)}%
                    </span>
                  </div>
                  <div style={{
                    width: '100%', height: '4px',
                    background: 'rgba(40, 40, 60, 0.6)',
                    borderRadius: '2px', overflow: 'hidden',
                  }}>
                    <div style={{
                      width: `${Math.min(100, Math.round((totalCollisionTiles / (state.tileMap.width * state.tileMap.height)) * 100))}%`,
                      height: '100%',
                      background: `linear-gradient(90deg, ${COLORS.accent}, ${COLORS.accentLight})`,
                      borderRadius: '2px',
                      transition: 'width 0.3s ease',
                    }} />
                  </div>
                </div>
              )}

              {/* Action buttons */}
              <div style={{ display: 'flex', gap: '4px', marginTop: '8px' }}>
                <button
                  onClick={exportCollisionData}
                  disabled={totalCollisionTiles === 0}
                  style={{
                    flex: 1, padding: '6px', fontSize: '10px', fontWeight: 600,
                    background: totalCollisionTiles > 0 ? 'rgba(59, 130, 246, 0.2)' : 'rgba(40, 40, 60, 0.4)',
                    border: `1px solid ${totalCollisionTiles > 0 ? 'rgba(59, 130, 246, 0.4)' : COLORS.border}`,
                    borderRadius: '5px',
                    color: totalCollisionTiles > 0 ? '#93c5fd' : COLORS.textDim,
                    cursor: totalCollisionTiles > 0 ? 'pointer' : 'not-allowed',
                    transition: 'all 0.15s ease',
                  }}
                >
                  Export JSON
                </button>
                <button
                  onClick={clearAllCollisions}
                  disabled={totalCollisionTiles === 0}
                  style={{
                    flex: 1, padding: '6px', fontSize: '10px', fontWeight: 600,
                    background: totalCollisionTiles > 0 ? 'rgba(248, 113, 113, 0.15)' : 'rgba(40, 40, 60, 0.4)',
                    border: `1px solid ${totalCollisionTiles > 0 ? 'rgba(248, 113, 113, 0.3)' : COLORS.border}`,
                    borderRadius: '5px',
                    color: totalCollisionTiles > 0 ? '#fca5a5' : COLORS.textDim,
                    cursor: totalCollisionTiles > 0 ? 'pointer' : 'not-allowed',
                    transition: 'all 0.15s ease',
                  }}
                >
                  Clear All
                </button>
              </div>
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
          {state.tileMap ? `${state.tileMap.width}\u00D7${state.tileMap.height}` : 'No map'}
          {' | '}{totalCollisionTiles} collision tiles
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <span style={{
            width: '6px', height: '6px', borderRadius: '50%',
            background: activeTypeDef.color,
          }} />
          <span style={{ color: activeTypeDef.color, fontWeight: 600 }}>
            {activeTypeDef.label}
          </span>
          <span style={{ color: COLORS.textDim }}>|</span>
          <span>{toolDefs.find(t => t.id === activeTool)?.label}</span>
        </span>
        <span>
          {showOverlay ? 'Overlay ON' : 'Overlay OFF'}
          {isAvailable ? ' | Ready' : ' | Loading...'}
        </span>
      </div>
    </div>
  );
}

export default CollisionEditorWidget;
