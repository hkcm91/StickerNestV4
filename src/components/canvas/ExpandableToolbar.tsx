/**
 * StickerNest v3 - Expandable Toolbar
 *
 * Collapsible secondary toolbar that slides up/down below the header.
 * All tools displayed on a single scrollable row.
 */

import React, { useCallback, useMemo } from 'react';
import {
  // Tool icons
  MousePointer2,
  Square,
  Circle,
  Triangle,
  Hexagon,
  Star,
  Minus,
  ArrowRight,
  RectangleHorizontal,
  Type,
  Image,
  Box,
  // Transform icons
  Scissors,
  Copy,
  ClipboardPaste,
  ArrowUpToLine,
  ArrowDownToLine,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Trash2,
  Undo2,
  Redo2,
  // Canvas icons
  Monitor,
  Smartphone,
  Glasses,
  // More icons
  Maximize2,
  Settings,
  Palette,
  PanelRight,
  Layers,
  Activity,
  ChevronDown,
  ChevronUp,
  FolderOpen,
  GitBranch,
} from 'lucide-react';
import { useToolStore } from '../../state/useToolStore';
import { useCanvasStore } from '../../state/useCanvasStore';
import { useCanvasEntityStore } from '../../state/useCanvasEntityStore';
import { useClipboardStore } from '../../state/useClipboardStore';
import { useActiveSpatialMode, useSpatialModeStore } from '../../state/useSpatialModeStore';
import type { VectorShapeType } from '../../types/entities';
import styles from './ExpandableToolbar.module.css';

// =============================================================================
// Types
// =============================================================================

interface ToolButtonProps {
  icon: React.ElementType;
  label: string;
  active?: boolean;
  disabled?: boolean;
  badge?: number;
  onClick: () => void;
  hasDropdown?: boolean;
}

// =============================================================================
// Tool Button Component
// =============================================================================

const ToolButton: React.FC<ToolButtonProps> = ({
  icon: Icon,
  label,
  active = false,
  disabled = false,
  badge,
  onClick,
  hasDropdown = false,
}) => (
  <button
    className={`${styles.toolButton} ${active ? styles.active : ''} ${disabled ? styles.disabled : ''}`}
    onClick={onClick}
    disabled={disabled}
    title={label}
  >
    <Icon size={18} strokeWidth={1.5} />
    <span className={styles.toolLabel}>{label}</span>
    {badge !== undefined && badge > 0 && (
      <span className={styles.badge}>{badge > 9 ? '9+' : badge}</span>
    )}
    {hasDropdown && <ChevronDown size={12} className={styles.dropdownIcon} />}
  </button>
);

// =============================================================================
// Shape Configurations
// =============================================================================

const SHAPES: Array<{ type: VectorShapeType; icon: React.ElementType; label: string }> = [
  { type: 'rectangle', icon: Square, label: 'Rectangle' },
  { type: 'circle', icon: Circle, label: 'Circle' },
  { type: 'triangle', icon: Triangle, label: 'Triangle' },
  { type: 'polygon', icon: Hexagon, label: 'Polygon' },
  { type: 'star', icon: Star, label: 'Star' },
  { type: 'ellipse', icon: RectangleHorizontal, label: 'Ellipse' },
  { type: 'line', icon: Minus, label: 'Line' },
  { type: 'arrow', icon: ArrowRight, label: 'Arrow' },
];

const OBJECTS_3D = [
  { type: 'cube', icon: Box, label: 'Cube' },
  { type: 'sphere', icon: Circle, label: 'Sphere' },
  { type: 'cylinder', icon: Square, label: 'Cylinder' },
  { type: 'cone', icon: Triangle, label: 'Cone' },
  { type: 'torus', icon: Circle, label: 'Torus' },
  { type: 'plane', icon: Square, label: 'Plane' },
];


// =============================================================================
// Main Component
// =============================================================================

export interface ExpandableToolbarProps {
  isExpanded: boolean;
  onToggle: () => void;
  onCollapseControls?: () => void;
  onOpenStickers?: () => void;
  onOpenDock?: () => void;
  onOpenSettings?: () => void;
  onOpenProperties?: () => void;
  onOpenLayers?: () => void;
  onEnterFullscreen?: () => void;
  onOpenCanvasSize?: () => void;
  onOpenGallery?: () => void;
  onOpenPerformance?: () => void;
  onOpenHierarchy?: () => void;
  isPropertiesOpen?: boolean;
  isDockOpen?: boolean;
  isGalleryOpen?: boolean;
  isPerformanceOpen?: boolean;
  isHierarchyOpen?: boolean;
}

export const ExpandableToolbar: React.FC<ExpandableToolbarProps> = ({
  isExpanded,
  onToggle,
  onCollapseControls,
  onOpenStickers,
  onOpenDock,
  onOpenSettings,
  onOpenProperties,
  onOpenLayers,
  onEnterFullscreen,
  onOpenCanvasSize,
  onOpenGallery,
  onOpenPerformance,
  onOpenHierarchy,
  isPropertiesOpen = false,
  isDockOpen = false,
  isGalleryOpen = false,
  isPerformanceOpen = false,
  isHierarchyOpen = false,
}) => {
  const [showShapeDropdown, setShowShapeDropdown] = React.useState(false);
  const [show3DDropdown, setShow3DDropdown] = React.useState(false);

  // Tool store
  const activeTool = useToolStore((s) => s.activeTool);
  const setActiveTool = useToolStore((s) => s.setActiveTool);
  const selectShapeTool = useToolStore((s) => s.selectShapeTool);

  // Canvas store - with defensive checks for store hydration
  const mode = useCanvasStore((s) => s?.mode ?? 'view');
  const undo = useCanvasStore((s) => s.undo);
  const redo = useCanvasStore((s) => s.redo);
  const canUndo = useCanvasStore((s) => s.canUndo);
  const canRedo = useCanvasStore((s) => s.canRedo);
  const selection = useCanvasStore((s) => s?.selection ?? { selectedIds: new Set(), primaryId: null, mode: 'single', isSelecting: false, selectionBox: null });

  // Entity store
  const entitySelection = useCanvasEntityStore((s) => s.selection);
  const entities = useCanvasEntityStore((s) => s.entities);
  const deleteSelected = useCanvasEntityStore((s) => s.deleteSelected);
  const copySelected = useCanvasEntityStore((s) => s.copySelected);
  const cutSelected = useCanvasEntityStore((s) => s.cutSelected);
  const paste = useCanvasEntityStore((s) => s.paste);
  const bringToFront = useCanvasEntityStore((s) => s.bringToFront);
  const sendToBack = useCanvasEntityStore((s) => s.sendToBack);
  const lockSelected = useCanvasEntityStore((s) => s.lockSelected);
  const unlockSelected = useCanvasEntityStore((s) => s.unlockSelected);
  const hideSelected = useCanvasEntityStore((s) => s.hideSelected);
  const showSelected = useCanvasEntityStore((s) => s.showSelected);

  // Compute selected entities outside selector to avoid creating new arrays in selector
  const selectedEntities = useMemo(() =>
    Array.from(entitySelection.selectedIds).map(id => entities.get(id)).filter(Boolean),
    [entitySelection.selectedIds, entities]
  );

  // Clipboard - use items array from store state
  const clipboardItems = useClipboardStore((s) => s.items);
  const hasClipboard = clipboardItems.length > 0;
  const clipboardCount = clipboardItems.length;

  // Spatial mode
  const spatialMode = useActiveSpatialMode();
  const sessionState = useSpatialModeStore((s) => s.sessionState);
  const setActiveMode = useSpatialModeStore((s) => s.setActiveMode);
  const enterPreviewMode = useSpatialModeStore((s) => s.enterPreviewMode);

  // Computed
  const isEditMode = mode === 'edit';
  const hasSelection = selection.selectedIds.size > 0 || entitySelection.selectedIds.size > 0;
  const selectionCount = selection.selectedIds.size + entitySelection.selectedIds.size;
  const allLocked = selectedEntities.length > 0 && selectedEntities.every(e => e?.locked);
  const allHidden = selectedEntities.length > 0 && selectedEntities.every(e => !e?.visible);
  const showPerformanceTool = import.meta.env.DEV;

  // Current shape
  const currentShapeType = activeTool.shapeType || 'rectangle';
  const CurrentShapeIcon = SHAPES.find(s => s.type === currentShapeType)?.icon || Square;

  // Handlers
  const handleShapeSelect = useCallback((type: VectorShapeType) => {
    selectShapeTool(type);
    setShowShapeDropdown(false);
  }, [selectShapeTool]);

  const handle3DSelect = useCallback((type: string) => {
    // TODO: Implement 3D object creation
    setShow3DDropdown(false);
  }, []);


  // =============================================================================
  // Render
  // =============================================================================

  return (
    <div className={`${styles.container} ${isExpanded ? styles.expanded : styles.collapsed}`}>
      {/* Toggle Button */}
      <button
        className={styles.toggleButton}
        onClick={onToggle}
        title={isExpanded ? 'Collapse toolbar' : 'Expand toolbar'}
      >
        {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        <span>{isExpanded ? 'Less' : 'More Tools'}</span>
      </button>

      {/* Expandable Content - All tools on single page */}
      <div className={styles.expandableContent}>
        <div className={styles.allToolsWrapper}>
          {/* Selection */}
          <div className={styles.toolGroup}>
            <span className={styles.groupLabel}>Selection</span>
            <ToolButton
              icon={MousePointer2}
              label="Select"
              active={activeTool.category === 'select'}
              onClick={() => setActiveTool({ category: 'select' })}
            />
          </div>

          {/* Create */}
          <div className={styles.toolGroup}>
            <span className={styles.groupLabel}>Create</span>
            <div className={styles.dropdownWrapper}>
              <ToolButton
                icon={CurrentShapeIcon}
                label="Shape"
                active={activeTool.category === 'shape'}
                disabled={!isEditMode}
                onClick={() => {
                  if (activeTool.category === 'shape') {
                    setShowShapeDropdown(!showShapeDropdown);
                  } else {
                    selectShapeTool(currentShapeType);
                  }
                }}
                hasDropdown
              />
              {showShapeDropdown && (
                <div className={styles.dropdown}>
                  {SHAPES.map(({ type, icon: Icon, label }) => (
                    <button
                      key={type}
                      className={`${styles.dropdownItem} ${currentShapeType === type ? styles.active : ''}`}
                      onClick={() => handleShapeSelect(type)}
                    >
                      <Icon size={16} />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <ToolButton
              icon={Type}
              label="Text"
              active={activeTool.category === 'text'}
              disabled={!isEditMode}
              onClick={() => setActiveTool({ category: 'text' })}
            />
            <ToolButton
              icon={Image}
              label="Image"
              active={activeTool.category === 'image'}
              disabled={!isEditMode}
              onClick={() => setActiveTool({ category: 'image' })}
            />
            <div className={styles.dropdownWrapper}>
              <ToolButton
                icon={Box}
                label="3D"
                disabled={!isEditMode || spatialMode === 'desktop'}
                onClick={() => setShow3DDropdown(!show3DDropdown)}
                hasDropdown
              />
              {show3DDropdown && (
                <div className={styles.dropdown}>
                  {OBJECTS_3D.map(({ type, icon: Icon, label }) => (
                    <button
                      key={type}
                      className={styles.dropdownItem}
                      onClick={() => handle3DSelect(type)}
                    >
                      <Icon size={16} />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* History */}
          <div className={styles.toolGroup}>
            <span className={styles.groupLabel}>History</span>
            <ToolButton
              icon={Undo2}
              label="Undo"
              disabled={!canUndo()}
              onClick={undo}
            />
            <ToolButton
              icon={Redo2}
              label="Redo"
              disabled={!canRedo()}
              onClick={redo}
            />
          </div>

          {/* Clipboard */}
          <div className={styles.toolGroup}>
            <span className={styles.groupLabel}>Clipboard</span>
            <ToolButton
              icon={Scissors}
              label="Cut"
              disabled={!hasSelection}
              onClick={cutSelected}
            />
            <ToolButton
              icon={Copy}
              label="Copy"
              disabled={!hasSelection}
              onClick={copySelected}
            />
            <ToolButton
              icon={ClipboardPaste}
              label="Paste"
              disabled={!hasClipboard}
              badge={clipboardCount}
              onClick={() => paste({ x: 20, y: 20 })}
            />
          </div>

          {/* Arrange */}
          <div className={styles.toolGroup}>
            <span className={styles.groupLabel}>Arrange</span>
            <ToolButton
              icon={ArrowUpToLine}
              label="Front"
              disabled={selectionCount !== 1}
              onClick={() => {
                if (selectedEntities.length === 1 && selectedEntities[0]) {
                  bringToFront(selectedEntities[0].id);
                }
              }}
            />
            <ToolButton
              icon={ArrowDownToLine}
              label="Back"
              disabled={selectionCount !== 1}
              onClick={() => {
                if (selectedEntities.length === 1 && selectedEntities[0]) {
                  sendToBack(selectedEntities[0].id);
                }
              }}
            />
            <ToolButton
              icon={allLocked ? Unlock : Lock}
              label={allLocked ? 'Unlock' : 'Lock'}
              disabled={!hasSelection}
              onClick={() => allLocked ? unlockSelected() : lockSelected()}
            />
            <ToolButton
              icon={allHidden ? Eye : EyeOff}
              label={allHidden ? 'Show' : 'Hide'}
              disabled={!hasSelection}
              onClick={() => allHidden ? showSelected() : hideSelected()}
            />
            <ToolButton
              icon={Trash2}
              label="Delete"
              disabled={!hasSelection}
              onClick={deleteSelected}
            />
          </div>

          {/* Spatial Mode */}
          <div className={styles.toolGroup}>
            <span className={styles.groupLabel}>Spatial Mode</span>
            <ToolButton
              icon={Monitor}
              label="2D"
              active={spatialMode === 'desktop'}
              onClick={() => setActiveMode('desktop')}
            />
            <ToolButton
              icon={Box}
              label="3D"
              active={spatialMode === 'vr' && sessionState === 'none'}
              onClick={() => enterPreviewMode('vr')}
            />
            <ToolButton
              icon={Glasses}
              label="VR"
              active={spatialMode === 'vr' && sessionState === 'active'}
              onClick={() => setActiveMode('vr')}
            />
            <ToolButton
              icon={Smartphone}
              label="AR"
              active={spatialMode === 'ar'}
              onClick={() => setActiveMode('ar')}
            />
          </div>

          {/* Canvas */}
          <div className={styles.toolGroup}>
            <span className={styles.groupLabel}>Canvas</span>
            <ToolButton
              icon={Maximize2}
              label="Size"
              onClick={() => onOpenCanvasSize?.()}
            />
            <ToolButton
              icon={Settings}
              label="Settings"
              onClick={() => onOpenSettings?.()}
            />
          </div>

          {/* Panels */}
          <div className={styles.toolGroup}>
            <span className={styles.groupLabel}>Panels</span>
            <ToolButton
              icon={FolderOpen}
              label="Gallery"
              active={isGalleryOpen}
              onClick={() => onOpenGallery?.()}
            />
            <ToolButton
              icon={Palette}
              label="Stickers"
              onClick={() => onOpenStickers?.()}
            />
            <ToolButton
              icon={PanelRight}
              label="Dock"
              active={isDockOpen}
              onClick={() => onOpenDock?.()}
            />
            <ToolButton
              icon={Layers}
              label="Layers"
              onClick={() => onOpenLayers?.()}
            />
            <ToolButton
              icon={GitBranch}
              label="Hierarchy"
              active={isHierarchyOpen}
              onClick={() => onOpenHierarchy?.()}
            />
            <ToolButton
              icon={Settings}
              label="Properties"
              active={isPropertiesOpen}
              onClick={() => onOpenProperties?.()}
            />
            <ToolButton
              icon={Maximize2}
              label="Fullscreen"
              onClick={() => onEnterFullscreen?.()}
            />
          </div>

          {showPerformanceTool && (
            <div className={styles.toolGroup}>
              <span className={styles.groupLabel}>Tools</span>
              <ToolButton
                icon={Activity}
                label="Performance"
                active={isPerformanceOpen}
                onClick={() => onOpenPerformance?.()}
              />
            </div>
          )}
        </div>
        {onCollapseControls && (
          <button
            className={styles.collapseControlsButton}
            onClick={onCollapseControls}
            title="Hide controls"
          >
            <ChevronUp size={16} />
            <span>Hide Controls</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default ExpandableToolbar;
