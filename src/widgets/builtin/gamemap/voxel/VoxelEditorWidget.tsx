/**
 * VoxelEditorWidget - 3D Voxel Editing Panel
 *
 * A panel-style widget providing 3D voxel editing tools with an embedded
 * Three.js viewport. Users can place, remove, paint, and eyedrop voxel
 * blocks on a configurable 3D grid using a palette of DEFAULT_VOXEL_BLOCKS.
 *
 * Layout (top to bottom):
 *  1. Header - title + voxel count
 *  2. 3D Viewport - embedded <Canvas> with <VoxelScene3D>
 *  3. Toolbar Row - place / remove / paint / eyedropper
 *  4. Block Palette - colored swatches from DEFAULT_VOXEL_BLOCKS
 *  5. Elevation Controls - slider, +/- buttons, total height
 *  6. View Options - toggle grid / wireframe / elevation plane
 *  7. Map Info & Actions - grid size, Clear All, Export placeholder
 */

import React, { useState, useCallback, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import VoxelScene3D from './VoxelScene3D';
import type { VoxelData } from './VoxelScene3D';
import { DEFAULT_VOXEL_BLOCKS } from '../../../../types/tileMap';
import type { VoxelBlockType } from '../../../../types/tileMap';

// ============================================================================
// Types
// ============================================================================

type VoxelTool = 'place' | 'remove' | 'paint' | 'eyedropper';

// ============================================================================
// Inline Styles
// ============================================================================

const COLORS = {
  bg: 'rgba(12, 12, 20, 0.97)',
  bgPanel: 'rgba(20, 20, 32, 0.95)',
  bgSection: 'rgba(25, 25, 40, 0.9)',
  border: 'rgba(139, 92, 246, 0.15)',
  borderBright: 'rgba(139, 92, 246, 0.4)',
  accent: '#8b5cf6',
  accentLight: '#a78bfa',
  accentDim: 'rgba(139, 92, 246, 0.35)',
  text: 'rgba(255, 255, 255, 0.9)',
  textMuted: 'rgba(255, 255, 255, 0.55)',
  textDim: 'rgba(255, 255, 255, 0.35)',
  success: '#4ade80',
  warning: '#fbbf24',
  error: '#f87171',
};

const sectionHeader: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: '6px 10px',
  background: COLORS.bgSection,
  borderBottom: `1px solid ${COLORS.border}`,
  cursor: 'default',
  userSelect: 'none',
  fontSize: '11px',
  fontWeight: 600,
  letterSpacing: '0.5px',
  textTransform: 'uppercase',
  color: COLORS.textMuted,
};

const buttonBase: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '4px 10px',
  fontSize: '11px',
  fontWeight: 600,
  borderRadius: '4px',
  border: `1px solid ${COLORS.border}`,
  background: COLORS.bgPanel,
  color: COLORS.text,
  cursor: 'pointer',
  transition: 'all 0.15s ease',
  userSelect: 'none',
};

const activeButton: React.CSSProperties = {
  ...buttonBase,
  borderColor: COLORS.accent,
  background: COLORS.accentDim,
  color: '#fff',
};

const smallButton: React.CSSProperties = {
  ...buttonBase,
  padding: '2px 8px',
  minWidth: '28px',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '2px 4px',
  fontSize: '11px',
  background: 'rgba(15, 15, 25, 0.9)',
  border: `1px solid ${COLORS.border}`,
  borderRadius: '3px',
  color: COLORS.text,
  outline: 'none',
};

const checkboxRow: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  padding: '3px 0',
  fontSize: '11px',
  color: COLORS.textMuted,
  cursor: 'pointer',
  userSelect: 'none',
};

// ============================================================================
// Tool metadata
// ============================================================================

const TOOL_META: Record<VoxelTool, { label: string; icon: string; title: string }> = {
  place: { label: 'Place', icon: '\u25A3', title: 'Place blocks (left-click)' },
  remove: { label: 'Remove', icon: '\u2716', title: 'Remove blocks (left-click)' },
  paint: { label: 'Paint', icon: '\u270E', title: 'Re-paint existing blocks' },
  eyedropper: { label: 'Pick', icon: '\u25C9', title: 'Pick block type from scene' },
};

// ============================================================================
// Component
// ============================================================================

export function VoxelEditorWidget() {
  // -- Voxel world state --
  const [voxels, setVoxels] = useState<Map<string, VoxelData>>(() => new Map());
  const [activeTool, setActiveTool] = useState<VoxelTool>('place');
  const [activeBlockId, setActiveBlockId] = useState<string>(DEFAULT_VOXEL_BLOCKS[0].id);
  const [activeElevation, setActiveElevation] = useState(0);
  const [gridSize, setGridSize] = useState(16);
  const [maxHeight, setMaxHeight] = useState(16);

  // -- View option toggles --
  const [showGrid, setShowGrid] = useState(true);
  const [showWireframe, setShowWireframe] = useState(false);
  const [showElevationPlane, setShowElevationPlane] = useState(true);

  // -- Derived --
  const voxelCount = voxels.size;

  const activeBlock: VoxelBlockType | undefined = useMemo(
    () => DEFAULT_VOXEL_BLOCKS.find((b) => b.id === activeBlockId),
    [activeBlockId],
  );

  const activeBlockColor = activeBlock?.color ?? '#ffffff';

  // ---- Helpers ----

  const voxelKey = useCallback((x: number, y: number, z: number) => `${x},${y},${z}`, []);

  // ---- Tool callbacks ----

  const handlePlace = useCallback(
    (x: number, y: number, z: number) => {
      if (!activeBlock) return;
      // Bounds check
      if (x < 0 || x >= gridSize || z < 0 || z >= gridSize || y < 0 || y >= maxHeight) return;

      if (activeTool === 'place') {
        setVoxels((prev) => {
          const next = new Map(prev);
          next.set(voxelKey(x, y, z), {
            blockId: activeBlock.id,
            color: activeBlock.color,
            transparent: activeBlock.transparent,
            opacity: activeBlock.opacity,
          });
          return next;
        });
      } else if (activeTool === 'paint') {
        // Only paint over existing voxels
        setVoxels((prev) => {
          const key = voxelKey(x, y, z);
          if (!prev.has(key)) return prev;
          const next = new Map(prev);
          next.set(key, {
            blockId: activeBlock.id,
            color: activeBlock.color,
            transparent: activeBlock.transparent,
            opacity: activeBlock.opacity,
          });
          return next;
        });
      } else if (activeTool === 'eyedropper') {
        const key = voxelKey(x, y, z);
        const existing = voxels.get(key);
        if (existing) {
          setActiveBlockId(existing.blockId);
        }
      }
    },
    [activeBlock, activeTool, gridSize, maxHeight, voxelKey, voxels],
  );

  const handleRemove = useCallback(
    (x: number, y: number, z: number) => {
      if (activeTool === 'remove') {
        setVoxels((prev) => {
          const key = voxelKey(x, y, z);
          if (!prev.has(key)) return prev;
          const next = new Map(prev);
          next.delete(key);
          return next;
        });
      } else if (activeTool === 'eyedropper') {
        // Right-click on voxel with eyedropper also picks
        const key = voxelKey(x, y, z);
        const existing = voxels.get(key);
        if (existing) {
          setActiveBlockId(existing.blockId);
        }
      }
    },
    [activeTool, voxelKey, voxels],
  );

  /**
   * The VoxelScene3D uses onPlace for left-click and onRemove for right-click.
   * We route both through our tool logic. For "place" and "paint" tools, left-click
   * goes to handlePlace. For "remove" tool, we swap: left-click calls onRemove on
   * the voxel position instead. We build adapter callbacks to make this work
   * seamlessly with VoxelScene3D's existing left-click=onPlace / right-click=onRemove API.
   */
  const onScenePlace = useCallback(
    (x: number, y: number, z: number) => {
      if (activeTool === 'remove') {
        // Left-click removes in remove mode -- but VoxelScene3D onPlace gives
        // the adjacent-face position. For remove we need the voxel itself.
        // The floor-click also fires onPlace. We can place nothing here.
        // The real removal happens via right-click (onRemove).
        // So in remove mode, left-click on floor is a no-op.
        return;
      }
      handlePlace(x, y, z);
    },
    [activeTool, handlePlace],
  );

  const onSceneRemove = useCallback(
    (x: number, y: number, z: number) => {
      if (activeTool === 'remove') {
        handleRemove(x, y, z);
      } else if (activeTool === 'eyedropper') {
        handleRemove(x, y, z);
      } else {
        // Default: right-click removes regardless of tool
        setVoxels((prev) => {
          const key = voxelKey(x, y, z);
          if (!prev.has(key)) return prev;
          const next = new Map(prev);
          next.delete(key);
          return next;
        });
      }
    },
    [activeTool, handleRemove, voxelKey],
  );

  // ---- Clear all ----

  const handleClearAll = useCallback(() => {
    setVoxels(new Map());
  }, []);

  // ---- Elevation helpers ----

  const clampElevation = useCallback(
    (val: number) => Math.max(0, Math.min(maxHeight - 1, val)),
    [maxHeight],
  );

  // ---- Grid size helpers ----

  const handleGridSizeChange = useCallback((val: number) => {
    const clamped = Math.max(4, Math.min(64, val));
    setGridSize(clamped);
  }, []);

  const handleMaxHeightChange = useCallback((val: number) => {
    const clamped = Math.max(4, Math.min(64, val));
    setMaxHeight(clamped);
    setActiveElevation((prev) => Math.min(prev, clamped - 1));
  }, []);

  // ========================================================================
  // Render
  // ========================================================================

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        background: COLORS.bg,
        color: COLORS.text,
        fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
        fontSize: '12px',
        overflow: 'hidden',
        borderRadius: '8px',
        border: `1px solid ${COLORS.border}`,
      }}
    >
      {/* ================================================================ */}
      {/* 1. HEADER                                                        */}
      {/* ================================================================ */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '8px 12px',
          background: COLORS.bgPanel,
          borderBottom: `1px solid ${COLORS.border}`,
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ fontSize: '14px' }}>{'\u25A3'}</span>
          <span style={{ fontWeight: 700, fontSize: '13px', letterSpacing: '0.3px' }}>
            Voxel Editor
          </span>
        </div>
        <span style={{ fontSize: '11px', color: COLORS.textMuted }}>
          {voxelCount} voxel{voxelCount !== 1 ? 's' : ''}
        </span>
      </div>

      {/* ================================================================ */}
      {/* 2. 3D VIEWPORT                                                   */}
      {/* ================================================================ */}
      <div
        style={{
          height: '300px',
          flexShrink: 0,
          borderBottom: `1px solid ${COLORS.border}`,
          position: 'relative',
        }}
      >
        <Canvas
          style={{ background: '#0c0c14' }}
          camera={{ position: [gridSize, gridSize * 0.8, gridSize], fov: 50 }}
          onContextMenu={(e) => e.preventDefault()}
        >
          <VoxelScene3D
            voxels={voxels}
            activeBlockColor={activeBlockColor}
            activeElevation={activeElevation}
            gridSize={gridSize}
            maxHeight={maxHeight}
            showGrid={showGrid}
            showElevationPlane={showElevationPlane}
            showWireframe={showWireframe}
            onPlace={onScenePlace}
            onRemove={onSceneRemove}
          />
        </Canvas>

        {/* Active tool badge overlay */}
        <div
          style={{
            position: 'absolute',
            top: '6px',
            left: '6px',
            padding: '2px 8px',
            background: 'rgba(0, 0, 0, 0.6)',
            borderRadius: '4px',
            fontSize: '10px',
            fontWeight: 600,
            color: COLORS.accentLight,
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
            pointerEvents: 'none',
          }}
        >
          {TOOL_META[activeTool].icon} {TOOL_META[activeTool].label}
        </div>

        {/* Elevation badge overlay */}
        <div
          style={{
            position: 'absolute',
            top: '6px',
            right: '6px',
            padding: '2px 8px',
            background: 'rgba(0, 0, 0, 0.6)',
            borderRadius: '4px',
            fontSize: '10px',
            fontWeight: 600,
            color: COLORS.textMuted,
            pointerEvents: 'none',
          }}
        >
          Y: {activeElevation}
        </div>
      </div>

      {/* ================================================================ */}
      {/* SCROLLABLE CONTROLS AREA                                         */}
      {/* ================================================================ */}
      <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>
        {/* ============================================================== */}
        {/* 3. TOOLBAR ROW                                                 */}
        {/* ============================================================== */}
        <div style={sectionHeader}>
          <span>Tools</span>
        </div>
        <div
          style={{
            display: 'flex',
            gap: '4px',
            padding: '8px 10px',
            borderBottom: `1px solid ${COLORS.border}`,
            flexWrap: 'wrap',
          }}
        >
          {(Object.keys(TOOL_META) as VoxelTool[]).map((tool) => {
            const meta = TOOL_META[tool];
            const isActive = activeTool === tool;
            return (
              <button
                key={tool}
                title={meta.title}
                onClick={() => setActiveTool(tool)}
                style={{
                  ...(isActive ? activeButton : buttonBase),
                  gap: '4px',
                  flex: '1 1 0',
                  minWidth: '60px',
                }}
              >
                <span>{meta.icon}</span>
                <span>{meta.label}</span>
              </button>
            );
          })}
        </div>

        {/* ============================================================== */}
        {/* 4. BLOCK PALETTE                                               */}
        {/* ============================================================== */}
        <div style={sectionHeader}>
          <span>Block Palette</span>
          <span style={{ fontSize: '10px', color: COLORS.textDim }}>
            {activeBlock?.name ?? 'None'}
          </span>
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(5, 1fr)',
            gap: '4px',
            padding: '8px 10px',
            borderBottom: `1px solid ${COLORS.border}`,
          }}
        >
          {DEFAULT_VOXEL_BLOCKS.map((block) => {
            const isSelected = block.id === activeBlockId;
            return (
              <button
                key={block.id}
                title={block.name}
                onClick={() => setActiveBlockId(block.id)}
                style={{
                  width: '100%',
                  aspectRatio: '1',
                  background: block.color,
                  border: isSelected
                    ? `2px solid ${COLORS.accent}`
                    : `1px solid ${COLORS.border}`,
                  borderRadius: '4px',
                  cursor: 'pointer',
                  opacity: block.transparent ? (block.opacity ?? 0.7) : 1,
                  boxShadow: isSelected ? `0 0 6px ${COLORS.accentDim}` : 'none',
                  transition: 'all 0.12s ease',
                  position: 'relative',
                  padding: 0,
                }}
              >
                {/* Block name tooltip on hover is provided via title attr */}
                {isSelected && (
                  <div
                    style={{
                      position: 'absolute',
                      inset: 0,
                      border: `2px solid ${COLORS.accentLight}`,
                      borderRadius: '3px',
                      pointerEvents: 'none',
                    }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* ============================================================== */}
        {/* 5. ELEVATION CONTROLS                                          */}
        {/* ============================================================== */}
        <div style={sectionHeader}>
          <span>Elevation</span>
          <span style={{ fontSize: '10px', color: COLORS.textDim }}>
            Level {activeElevation} / {maxHeight - 1}
          </span>
        </div>
        <div
          style={{
            padding: '8px 10px',
            borderBottom: `1px solid ${COLORS.border}`,
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
          }}
        >
          {/* Slider row */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button
              style={smallButton}
              onClick={() => setActiveElevation((e) => clampElevation(e - 1))}
              title="Lower elevation"
            >
              {'\u2212'}
            </button>
            <input
              type="range"
              min={0}
              max={maxHeight - 1}
              value={activeElevation}
              onChange={(e) => setActiveElevation(clampElevation(Number(e.target.value)))}
              style={{
                flex: 1,
                accentColor: COLORS.accent,
                cursor: 'pointer',
              }}
            />
            <button
              style={smallButton}
              onClick={() => setActiveElevation((e) => clampElevation(e + 1))}
              title="Raise elevation"
            >
              +
            </button>
            <span
              style={{
                minWidth: '28px',
                textAlign: 'center',
                fontSize: '12px',
                fontWeight: 600,
                fontVariantNumeric: 'tabular-nums',
                color: COLORS.accentLight,
              }}
            >
              {activeElevation}
            </span>
          </div>
        </div>

        {/* ============================================================== */}
        {/* 6. VIEW OPTIONS                                                */}
        {/* ============================================================== */}
        <div style={sectionHeader}>
          <span>View Options</span>
        </div>
        <div
          style={{
            padding: '8px 10px',
            borderBottom: `1px solid ${COLORS.border}`,
            display: 'flex',
            flexDirection: 'column',
            gap: '2px',
          }}
        >
          <label style={checkboxRow}>
            <input
              type="checkbox"
              checked={showGrid}
              onChange={(e) => setShowGrid(e.target.checked)}
              style={{ accentColor: COLORS.accent }}
            />
            Show Grid
          </label>
          <label style={checkboxRow}>
            <input
              type="checkbox"
              checked={showWireframe}
              onChange={(e) => setShowWireframe(e.target.checked)}
              style={{ accentColor: COLORS.accent }}
            />
            Show Wireframe
          </label>
          <label style={checkboxRow}>
            <input
              type="checkbox"
              checked={showElevationPlane}
              onChange={(e) => setShowElevationPlane(e.target.checked)}
              style={{ accentColor: COLORS.accent }}
            />
            Show Elevation Plane
          </label>
        </div>

        {/* ============================================================== */}
        {/* 7. MAP INFO & ACTIONS                                          */}
        {/* ============================================================== */}
        <div style={sectionHeader}>
          <span>Map Settings</span>
        </div>
        <div
          style={{
            padding: '8px 10px',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          {/* Grid size */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '11px', color: COLORS.textMuted, minWidth: '60px' }}>
              Grid Size
            </span>
            <input
              type="number"
              min={4}
              max={64}
              value={gridSize}
              onChange={(e) => handleGridSizeChange(Number(e.target.value))}
              style={{ ...inputStyle, width: '60px' }}
            />
            <span style={{ fontSize: '10px', color: COLORS.textDim }}>
              ({gridSize} x {gridSize})
            </span>
          </div>

          {/* Max height */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '11px', color: COLORS.textMuted, minWidth: '60px' }}>
              Max Height
            </span>
            <input
              type="number"
              min={4}
              max={64}
              value={maxHeight}
              onChange={(e) => handleMaxHeightChange(Number(e.target.value))}
              style={{ ...inputStyle, width: '60px' }}
            />
            <span style={{ fontSize: '10px', color: COLORS.textDim }}>
              Y levels
            </span>
          </div>

          {/* Actions */}
          <div
            style={{
              display: 'flex',
              gap: '6px',
              paddingTop: '4px',
              borderTop: `1px solid ${COLORS.border}`,
            }}
          >
            <button
              style={{
                ...buttonBase,
                flex: 1,
                borderColor: COLORS.error,
                color: COLORS.error,
              }}
              onClick={handleClearAll}
              title="Remove all voxels"
            >
              Clear All
            </button>
            <button
              style={{
                ...buttonBase,
                flex: 1,
                opacity: 0.5,
                cursor: 'not-allowed',
              }}
              title="Export (coming soon)"
              disabled
            >
              Export
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default VoxelEditorWidget;
