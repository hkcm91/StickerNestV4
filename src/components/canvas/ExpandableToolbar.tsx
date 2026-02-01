/**
 * StickerNest v3 - Expandable Toolbar
 *
 * Collapsible secondary toolbar that slides up/down below the header.
 * All tools displayed on a single scrollable row.
 */

import React, { useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  // Tool icons
  MousePointer2,
  FlaskConical,
  Square,
  Circle,
  Triangle,
  Hexagon,
  Star,
  Minus,
  ArrowRight,
  RectangleHorizontal,
  Type,
  SquareMousePointer,
  Image,
  Box,
  // Transform icons
  Scissors,
  Copy,
  ClipboardPaste,
  ArrowUpToLine,
  ArrowDownToLine,
  ArrowUp,
  ArrowDown,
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
  Database,
  // Alignment and grouping icons
  AlignCenterVertical,
  AlignHorizontalSpaceAround,
  AlignVerticalSpaceAround,
  Group,
  Ungroup,
  // Transform icons
  FlipHorizontal,
  FlipVertical,
  RotateCw,
  RotateCcw,
  CopyPlus,
  RulerIcon,
  // Grid icons
  Grid3X3,
  LayoutGrid,
  Magnet,
  Crosshair,
  Target,
  ZoomIn,
  ZoomOut,
  SlidersHorizontal,
  Eraser,
} from 'lucide-react';
import { useToolStore } from '../../state/useToolStore';
import { useCanvasStore } from '../../state/useCanvasStore';
import { useCanvasEntityStore } from '../../state/useCanvasEntityStore';
import { useClipboardStore } from '../../state/useClipboardStore';
import { useActiveSpatialMode, useSpatialModeStore } from '../../state/useSpatialModeStore';
import { useCanvasAppearanceStore, type GridType } from '../../state/useCanvasAppearanceStore';
import { useCanvasUndoRedo } from '../../hooks/useCanvasUndoRedo';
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
  onOpenDataSources?: () => void;
  isPropertiesOpen?: boolean;
  isDockOpen?: boolean;
  isGalleryOpen?: boolean;
  isPerformanceOpen?: boolean;
  isHierarchyOpen?: boolean;
  isDataSourcesOpen?: boolean;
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
  onOpenDataSources,
  isPropertiesOpen = false,
  isDockOpen = false,
  isGalleryOpen = false,
  isPerformanceOpen = false,
  isHierarchyOpen = false,
  isDataSourcesOpen = false,
}) => {
  const navigate = useNavigate();
  const [showShapeDropdown, setShowShapeDropdown] = React.useState(false);
  const [show3DDropdown, setShow3DDropdown] = React.useState(false);

  // Tool store
  const activeTool = useToolStore((s) => s.activeTool);
  const setActiveTool = useToolStore((s) => s.setActiveTool);
  const selectShapeTool = useToolStore((s) => s.selectShapeTool);

  // Canvas store - with defensive checks for store hydration
  const mode = useCanvasStore((s) => s?.mode ?? 'edit');
  const { undo, redo, canUndo, canRedo } = useCanvasUndoRedo();
  const selection = useCanvasStore((s) => s?.selection ?? { selectedIds: new Set(), primaryId: null, mode: 'single', isSelecting: false, selectionBox: null });
  const widgets = useCanvasStore((s) => s.widgets);
  const groups = useCanvasStore((s) => s.groups);

  // Widget operations from canvas store
  const canvasId = useCanvasStore((s) => s.canvasId);
  const getSelectedWidgets = useCanvasStore((s) => s.getSelectedWidgets);
  const addWidget = useCanvasStore((s) => s.addWidget);
  const removeWidget = useCanvasStore((s) => s.removeWidget);
  const bringWidgetToFront = useCanvasStore((s) => s.bringToFront);
  const sendWidgetToBack = useCanvasStore((s) => s.sendToBack);
  const lockSelectedWidgets = useCanvasStore((s) => s.lockSelectedWidgets);
  const unlockSelectedWidgets = useCanvasStore((s) => s.unlockSelectedWidgets);
  const hideSelectedWidgets = useCanvasStore((s) => s.hideSelectedWidgets);
  const showSelectedWidgets = useCanvasStore((s) => s.showSelectedWidgets);
  const deleteSelectedWidgets = useCanvasStore((s) => s.deleteSelectedWidgets);
  const clearCanvas = useCanvasStore((s) => s.clearCanvas);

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

  // Entity alignment and group actions (select individually to avoid object recreation)
  const alignSelectedEntities = useCanvasEntityStore((s) => s.alignSelected);
  const distributeSelectedEntities = useCanvasEntityStore((s) => s.distributeSelected);
  const matchSelectedEntitiesSize = useCanvasEntityStore((s) => s.matchSelectedSize);
  const groupSelectedEntities = useCanvasEntityStore((s) => s.groupSelected);
  const ungroupSelectedEntities = useCanvasEntityStore((s) => s.ungroupSelected);
  const flipSelectedEntities = useCanvasEntityStore((s) => s.flipSelected);
  const rotateSelectedEntities = useCanvasEntityStore((s) => s.rotateSelected);
  const bringEntityForward = useCanvasEntityStore((s) => s.bringForward);
  const sendEntityBackward = useCanvasEntityStore((s) => s.sendBackward);
  const duplicateSelectedEntities = useCanvasEntityStore((s) => s.duplicateSelected);

  // Widget group/ungroup and transform actions
  const groupSelectedWidgets = useCanvasStore((s) => s.groupSelectedWidgets);
  const ungroupSelectedWidgets = useCanvasStore((s) => s.ungroupSelectedWidgets);
  const alignSelectedWidgets = useCanvasStore((s) => s.alignSelectedWidgets);
  const distributeSelectedWidgets = useCanvasStore((s) => s.distributeSelectedWidgets);
  const matchSelectedWidgetsSize = useCanvasStore((s) => s.matchSelectedWidgetsSize);

  // Check if any selected entity is in a group
  const hasGroupedEntities = useMemo(() => {
    if (entitySelection.selectedIds.size === 0) return false;
    return Array.from(entitySelection.selectedIds).some(id => {
      const entity = entities.get(id);
      return entity?.groupId != null;
    });
  }, [entitySelection.selectedIds, entities]);

  // Check if any selected widget is part of a group
  const hasGroupedWidgets = useMemo(() => {
    if (!widgets || !groups || selection.selectedIds.size === 0) return false;
    return Array.from(selection.selectedIds).some(id => {
      const widget = widgets.get(id);
      if (widget?.groupId != null) return true;
      return groups.has(id);
    });
  }, [selection.selectedIds, widgets, groups]);

  // Clipboard - use items array from store state and actions
  const clipboardItems = useClipboardStore((s) => s.items);
  const copyToClipboard = useClipboardStore((s) => s.copyToClipboard);
  const cutToClipboard = useClipboardStore((s) => s.cutToClipboard);
  const pasteFromClipboard = useClipboardStore((s) => s.pasteFromClipboard);
  const hasClipboard = clipboardItems.length > 0;
  const clipboardCount = clipboardItems.length;

  // Spatial mode
  const spatialMode = useActiveSpatialMode();
  const sessionState = useSpatialModeStore((s) => s.sessionState);
  const setActiveMode = useSpatialModeStore((s) => s.setActiveMode);
  const enterPreviewMode = useSpatialModeStore((s) => s.enterPreviewMode);

  // Grid settings from appearance store
  const gridSettings = useCanvasAppearanceStore((s) => s.grid);
  const toggleGrid = useCanvasAppearanceStore((s) => s.toggleGrid);
  const setGridType = useCanvasAppearanceStore((s) => s.setGridType);
  const toggleSnap = useCanvasAppearanceStore((s) => s.toggleSnap);
  const setGrid = useCanvasAppearanceStore((s) => s.setGrid);
  const gridLineWidth = gridSettings.gridLineWidth ?? 1;

  // Compute selected widgets for lock/visibility state
  const selectedWidgets = useMemo(() =>
    Array.from(selection.selectedIds).map(id => widgets.get(id)).filter(Boolean),
    [selection.selectedIds, widgets]
  );

  // Computed
  const isEditMode = mode === 'edit';
  const hasSelection = selection.selectedIds.size > 0 || entitySelection.selectedIds.size > 0;
  const selectionCount = selection.selectedIds.size + entitySelection.selectedIds.size;

  // Check lock state for both entities and widgets
  const entitiesAllLocked = selectedEntities.length > 0 && selectedEntities.every(e => e?.locked);
  const widgetsAllLocked = selectedWidgets.length > 0 && selectedWidgets.every(w => w?.locked);
  const allLocked = (selectedEntities.length > 0 || selectedWidgets.length > 0) &&
    (selectedEntities.length === 0 || entitiesAllLocked) &&
    (selectedWidgets.length === 0 || widgetsAllLocked);

  // Check visibility state for both entities and widgets
  const entitiesAllHidden = selectedEntities.length > 0 && selectedEntities.every(e => !e?.visible);
  const widgetsAllHidden = selectedWidgets.length > 0 && selectedWidgets.every(w => w?.visible === false);
  const allHidden = (selectedEntities.length > 0 || selectedWidgets.length > 0) &&
    (selectedEntities.length === 0 || entitiesAllHidden) &&
    (selectedWidgets.length === 0 || widgetsAllHidden);

  const showPerformanceTool = import.meta.env.DEV;

  // Can group: 2+ items selected (widgets OR entities)
  const canGroupWidgets = selection.selectedIds.size >= 2;
  const canGroupEntities = entitySelection.selectedIds.size >= 2;
  const canGroup = canGroupWidgets || canGroupEntities;

  // Has grouped items (widgets OR entities)
  const hasGroupedItems = hasGroupedWidgets || hasGroupedEntities;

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

  // Combined handlers for widgets AND entities
  const handleLockUnlock = useCallback(() => {
    if (allLocked) {
      // Unlock both entities and widgets
      unlockSelected();
      unlockSelectedWidgets();
    } else {
      // Lock both entities and widgets
      lockSelected();
      lockSelectedWidgets();
    }
  }, [allLocked, unlockSelected, unlockSelectedWidgets, lockSelected, lockSelectedWidgets]);

  const handleHideShow = useCallback(() => {
    if (allHidden) {
      // Show both entities and widgets
      showSelected();
      showSelectedWidgets();
    } else {
      // Hide both entities and widgets
      hideSelected();
      hideSelectedWidgets();
    }
  }, [allHidden, showSelected, showSelectedWidgets, hideSelected, hideSelectedWidgets]);

  const handleDelete = useCallback(() => {
    // Delete both entities and widgets
    deleteSelected();
    deleteSelectedWidgets();
  }, [deleteSelected, deleteSelectedWidgets]);

  // Clear canvas handler with confirmation
  const handleClearCanvas = useCallback(() => {
    const widgetCount = widgets?.size ?? 0;
    const entityCount = entities.size;
    const totalItems = widgetCount + entityCount;

    if (totalItems === 0) {
      return; // Nothing to clear
    }

    const confirmed = window.confirm(
      `Are you sure you want to clear the canvas?\n\nThis will remove ${totalItems} item${totalItems !== 1 ? 's' : ''} and cannot be undone.`
    );

    if (confirmed) {
      clearCanvas();
      useCanvasEntityStore.getState().clearEntities();
    }
  }, [clearCanvas, widgets, entities]);

  // Clipboard handlers for widgets AND entities
  const handleCopy = useCallback(() => {
    // Copy entities (existing behavior)
    copySelected();
    // Copy widgets to clipboard store
    const widgetsToClip = getSelectedWidgets();
    if (widgetsToClip.length > 0 && canvasId) {
      copyToClipboard({ widgets: widgetsToClip }, canvasId);
    }
  }, [copySelected, getSelectedWidgets, copyToClipboard, canvasId]);

  const handleCut = useCallback(() => {
    // Cut entities (existing behavior)
    cutSelected();
    // Cut widgets to clipboard store
    const widgetsToClip = getSelectedWidgets();
    if (widgetsToClip.length > 0 && canvasId) {
      cutToClipboard({ widgets: widgetsToClip }, canvasId);
      // Remove widgets after cutting (cutToClipboard stores them, we delete originals)
      widgetsToClip.forEach(w => removeWidget(w.id));
    }
  }, [cutSelected, getSelectedWidgets, cutToClipboard, canvasId, removeWidget]);

  const handlePaste = useCallback(() => {
    // Paste entities (existing behavior)
    paste({ x: 20, y: 20 });
    // Paste widgets from clipboard store
    if (canvasId) {
      const pasteResult = pasteFromClipboard(canvasId, undefined, { x: 20, y: 20 });
      if (pasteResult) {
        // Add pasted widgets to canvas
        pasteResult.widgets.forEach(widget => addWidget(widget));
        // If it was a cut operation, the source widgets are already deleted
        // (cutToClipboard clears the clipboard after paste for cut operations)
      }
    }
  }, [paste, canvasId, pasteFromClipboard, addWidget]);

  // Bring to front / send to back for widgets and entities
  const handleBringToFront = useCallback(() => {
    // Handle entities
    if (selectedEntities.length === 1 && selectedEntities[0]) {
      bringToFront(selectedEntities[0].id);
    }
    // Handle widgets
    if (selectedWidgets.length === 1 && selectedWidgets[0]) {
      bringWidgetToFront(selectedWidgets[0].id);
    }
  }, [selectedEntities, bringToFront, selectedWidgets, bringWidgetToFront]);

  const handleSendToBack = useCallback(() => {
    // Handle entities
    if (selectedEntities.length === 1 && selectedEntities[0]) {
      sendToBack(selectedEntities[0].id);
    }
    // Handle widgets
    if (selectedWidgets.length === 1 && selectedWidgets[0]) {
      sendWidgetToBack(selectedWidgets[0].id);
    }
  }, [selectedEntities, sendToBack, selectedWidgets, sendWidgetToBack]);

  // Alignment handler
  const handleAlign = useCallback((alignment: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => {
    // Align widgets if widgets are selected
    if (selection.selectedIds.size >= 2) {
      alignSelectedWidgets(alignment);
    }
    // Align entities if entities are selected
    if (entitySelection.selectedIds.size >= 2) {
      alignSelectedEntities(alignment);
    }
  }, [alignSelectedWidgets, alignSelectedEntities, selection.selectedIds.size, entitySelection.selectedIds.size]);

  // Group handler
  const handleGroup = useCallback(() => {
    if (canGroupWidgets) {
      groupSelectedWidgets();
    }
    if (canGroupEntities) {
      groupSelectedEntities();
    }
  }, [canGroupWidgets, canGroupEntities, groupSelectedWidgets, groupSelectedEntities]);

  // Ungroup handler
  const handleUngroup = useCallback(() => {
    if (hasGroupedWidgets) {
      ungroupSelectedWidgets();
    }
    if (hasGroupedEntities) {
      ungroupSelectedEntities();
    }
  }, [hasGroupedWidgets, hasGroupedEntities, ungroupSelectedWidgets, ungroupSelectedEntities]);

  // Distribute handler
  const handleDistribute = useCallback((direction: 'horizontal' | 'vertical') => {
    if (selection.selectedIds.size >= 3) {
      distributeSelectedWidgets?.(direction);
    }
    if (entitySelection.selectedIds.size >= 3) {
      distributeSelectedEntities(direction);
    }
  }, [selection.selectedIds.size, entitySelection.selectedIds.size, distributeSelectedWidgets, distributeSelectedEntities]);

  // Match size handler
  const handleMatchSize = useCallback((dimension: 'width' | 'height' | 'both') => {
    if (selection.selectedIds.size >= 2) {
      matchSelectedWidgetsSize?.(dimension);
    }
    if (entitySelection.selectedIds.size >= 2) {
      matchSelectedEntitiesSize(dimension);
    }
  }, [selection.selectedIds.size, entitySelection.selectedIds.size, matchSelectedWidgetsSize, matchSelectedEntitiesSize]);

  // Flip handler
  const handleFlip = useCallback((direction: 'horizontal' | 'vertical') => {
    flipSelectedEntities(direction);
  }, [flipSelectedEntities]);

  // Rotate handler
  const handleRotate = useCallback((degrees: number) => {
    rotateSelectedEntities(degrees);
  }, [rotateSelectedEntities]);

  // Forward/Backward handlers
  const handleBringForward = useCallback(() => {
    if (selectedEntities.length === 1 && selectedEntities[0]) {
      bringEntityForward(selectedEntities[0].id);
    }
  }, [selectedEntities, bringEntityForward]);

  const handleSendBackward = useCallback(() => {
    if (selectedEntities.length === 1 && selectedEntities[0]) {
      sendEntityBackward(selectedEntities[0].id);
    }
  }, [selectedEntities, sendEntityBackward]);

  // Duplicate handler
  const handleDuplicate = useCallback(() => {
    duplicateSelectedEntities();
  }, [duplicateSelectedEntities]);

  // Alignment dropdown state
  const [showAlignDropdown, setShowAlignDropdown] = React.useState(false);

  // Grid size dropdown state
  const [showGridSizeDropdown, setShowGridSizeDropdown] = React.useState(false);
  const [showGridTypeDropdown, setShowGridTypeDropdown] = React.useState(false);
  const [showGridStyleDropdown, setShowGridStyleDropdown] = React.useState(false);

  // Grid size presets
  const GRID_SIZE_PRESETS = [
    { label: '10px', value: 10 },
    { label: '16px', value: 16 },
    { label: '20px', value: 20 },
    { label: '24px', value: 24 },
    { label: '32px', value: 32 },
    { label: '40px', value: 40 },
    { label: '50px', value: 50 },
  ];

  const GRID_COLOR_PRESETS = ['#8b5cf6', '#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#e2e8f0'];

  // Grid size handlers
  const handleGridSizeChange = useCallback((size: number) => {
    setGrid({ gridSize: size });
    setShowGridSizeDropdown(false);
  }, [setGrid]);

  const handleGridSizeIncrease = useCallback(() => {
    const newSize = Math.min(100, gridSettings.gridSize + 5);
    setGrid({ gridSize: newSize });
  }, [gridSettings.gridSize, setGrid]);

  const handleGridSizeDecrease = useCallback(() => {
    const newSize = Math.max(5, gridSettings.gridSize - 5);
    setGrid({ gridSize: newSize });
  }, [gridSettings.gridSize, setGrid]);

  const handleToggleCenterGuides = useCallback(() => {
    setGrid({ showCenterGuides: !gridSettings.showCenterGuides });
  }, [gridSettings.showCenterGuides, setGrid]);

  const handleToggleCenterSnap = useCallback(() => {
    setGrid({ snapToCenter: !gridSettings.snapToCenter });
  }, [gridSettings.snapToCenter, setGrid]);

  const handleGridTypeChange = useCallback((type: GridType) => {
    if (!gridSettings.showGrid) {
      toggleGrid();
    }
    setGridType(type);
    setShowGridTypeDropdown(false);
  }, [gridSettings.showGrid, toggleGrid, setGridType]);

  const handleGridColorChange = useCallback((color: string) => {
    setGrid({ gridColor: color });
  }, [setGrid]);

  const handleGridOpacityChange = useCallback((opacity: number) => {
    const clamped = Math.max(0, Math.min(100, opacity));
    setGrid({ gridOpacity: clamped });
  }, [setGrid]);

  const handleGridLineWidthChange = useCallback((width: number) => {
    const clamped = Math.max(0.5, Math.min(6, width));
    setGrid({ gridLineWidth: clamped });
  }, [setGrid]);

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
              icon={SquareMousePointer}
              label="Button"
              active={activeTool.category === 'button'}
              disabled={!isEditMode}
              onClick={() => setActiveTool({ category: 'button' })}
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
              disabled={!canUndo}
              onClick={undo}
            />
            <ToolButton
              icon={Redo2}
              label="Redo"
              disabled={!canRedo}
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
              onClick={handleCut}
            />
            <ToolButton
              icon={Copy}
              label="Copy"
              disabled={!hasSelection}
              onClick={handleCopy}
            />
            <ToolButton
              icon={ClipboardPaste}
              label="Paste"
              disabled={!hasClipboard}
              badge={clipboardCount}
              onClick={handlePaste}
            />
          </div>

          {/* Arrange */}
          <div className={styles.toolGroup}>
            <span className={styles.groupLabel}>Arrange</span>
            {/* Alignment Dropdown */}
            <div className={styles.dropdownWrapper}>
              <ToolButton
                icon={AlignCenterVertical}
                label="Align"
                disabled={selectionCount < 2}
                onClick={() => setShowAlignDropdown(!showAlignDropdown)}
                hasDropdown
              />
              {showAlignDropdown && (
                <div className={styles.dropdown}>
                  <button className={styles.dropdownItem} onClick={() => { handleAlign('left'); setShowAlignDropdown(false); }}>
                    <AlignCenterVertical size={16} style={{ transform: 'rotate(-90deg)' }} />
                    <span>Align Left</span>
                  </button>
                  <button className={styles.dropdownItem} onClick={() => { handleAlign('center'); setShowAlignDropdown(false); }}>
                    <AlignCenterVertical size={16} style={{ transform: 'rotate(-90deg)' }} />
                    <span>Align Center</span>
                  </button>
                  <button className={styles.dropdownItem} onClick={() => { handleAlign('right'); setShowAlignDropdown(false); }}>
                    <AlignCenterVertical size={16} style={{ transform: 'rotate(-90deg)' }} />
                    <span>Align Right</span>
                  </button>
                  <button className={styles.dropdownItem} onClick={() => { handleAlign('top'); setShowAlignDropdown(false); }}>
                    <AlignCenterVertical size={16} />
                    <span>Align Top</span>
                  </button>
                  <button className={styles.dropdownItem} onClick={() => { handleAlign('middle'); setShowAlignDropdown(false); }}>
                    <AlignCenterVertical size={16} />
                    <span>Align Middle</span>
                  </button>
                  <button className={styles.dropdownItem} onClick={() => { handleAlign('bottom'); setShowAlignDropdown(false); }}>
                    <AlignCenterVertical size={16} />
                    <span>Align Bottom</span>
                  </button>
                </div>
              )}
            </div>
            {/* Group / Ungroup */}
            <ToolButton
              icon={Group}
              label="Group"
              disabled={!canGroup}
              onClick={handleGroup}
            />
            <ToolButton
              icon={Ungroup}
              label="Ungroup"
              disabled={!hasGroupedItems}
              onClick={handleUngroup}
            />
            {/* Distribute */}
            <ToolButton
              icon={AlignHorizontalSpaceAround}
              label="Dist H"
              disabled={selectionCount < 3}
              onClick={() => handleDistribute('horizontal')}
            />
            <ToolButton
              icon={AlignVerticalSpaceAround}
              label="Dist V"
              disabled={selectionCount < 3}
              onClick={() => handleDistribute('vertical')}
            />
            {/* Match Size */}
            <ToolButton
              icon={RulerIcon}
              label="Match"
              disabled={selectionCount < 2}
              onClick={() => handleMatchSize('both')}
            />
            {/* Flip */}
            <ToolButton
              icon={FlipHorizontal}
              label="Flip H"
              disabled={!hasSelection}
              onClick={() => handleFlip('horizontal')}
            />
            <ToolButton
              icon={FlipVertical}
              label="Flip V"
              disabled={!hasSelection}
              onClick={() => handleFlip('vertical')}
            />
            {/* Rotate */}
            <ToolButton
              icon={RotateCcw}
              label="Rot -90"
              disabled={!hasSelection}
              onClick={() => handleRotate(-90)}
            />
            <ToolButton
              icon={RotateCw}
              label="Rot +90"
              disabled={!hasSelection}
              onClick={() => handleRotate(90)}
            />
            {/* Z-Order */}
            <ToolButton
              icon={ArrowUpToLine}
              label="Front"
              disabled={selectionCount !== 1}
              onClick={handleBringToFront}
            />
            <ToolButton
              icon={ArrowDownToLine}
              label="Back"
              disabled={selectionCount !== 1}
              onClick={handleSendToBack}
            />
            <ToolButton
              icon={ArrowUp}
              label="Forward"
              disabled={selectionCount !== 1}
              onClick={handleBringForward}
            />
            <ToolButton
              icon={ArrowDown}
              label="Backward"
              disabled={selectionCount !== 1}
              onClick={handleSendBackward}
            />
            {/* Duplicate */}
            <ToolButton
              icon={CopyPlus}
              label="Duplicate"
              disabled={!hasSelection}
              onClick={handleDuplicate}
            />
            <ToolButton
              icon={allLocked ? Unlock : Lock}
              label={allLocked ? 'Unlock' : 'Lock'}
              disabled={!hasSelection}
              onClick={handleLockUnlock}
            />
            <ToolButton
              icon={allHidden ? Eye : EyeOff}
              label={allHidden ? 'Show' : 'Hide'}
              disabled={!hasSelection}
              onClick={handleHideShow}
            />
            <ToolButton
              icon={Trash2}
              label="Delete"
              disabled={!hasSelection}
              onClick={handleDelete}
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

          {/* Grid */}
          <div className={styles.toolGroup}>
            <span className={styles.groupLabel}>Grid</span>
            <div className={styles.subGroup}>
              <span className={styles.subGroupLabel}>Display</span>
              <div className={styles.buttonRow}>
                <ToolButton
                  icon={Grid3X3}
                  label="Grid"
                  active={gridSettings.showGrid}
                  onClick={toggleGrid}
                />
                <div className={styles.dropdownWrapper}>
                  <ToolButton
                    icon={LayoutGrid}
                    label={gridSettings.gridType === 'isometric' ? 'Isometric' : 'Regular'}
                    active={gridSettings.gridType === 'isometric'}
                    onClick={() => setShowGridTypeDropdown(!showGridTypeDropdown)}
                    hasDropdown
                  />
                  {showGridTypeDropdown && (
                    <div className={styles.dropdown}>
                      <button
                        className={`${styles.dropdownItem} ${gridSettings.gridType === 'regular' ? styles.active : ''}`}
                        onClick={() => handleGridTypeChange('regular')}
                      >
                        <span>Regular</span>
                      </button>
                      <button
                        className={`${styles.dropdownItem} ${gridSettings.gridType === 'isometric' ? styles.active : ''}`}
                        onClick={() => handleGridTypeChange('isometric')}
                      >
                        <span>Isometric</span>
                      </button>
                    </div>
                  )}
                </div>
                <div className={styles.dropdownWrapper}>
                  <ToolButton
                    icon={RulerIcon}
                    label={`${gridSettings.gridSize}px`}
                    onClick={() => setShowGridSizeDropdown(!showGridSizeDropdown)}
                    hasDropdown
                  />
                  {showGridSizeDropdown && (
                    <div className={styles.dropdown}>
                      {GRID_SIZE_PRESETS.map(({ label, value }) => (
                        <button
                          key={value}
                          className={`${styles.dropdownItem} ${gridSettings.gridSize === value ? styles.active : ''}`}
                          onClick={() => handleGridSizeChange(value)}
                        >
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <ToolButton
                  icon={ZoomOut}
                  label="-"
                  disabled={gridSettings.gridSize <= 5}
                  onClick={handleGridSizeDecrease}
                />
                <ToolButton
                  icon={ZoomIn}
                  label="+"
                  disabled={gridSettings.gridSize >= 100}
                  onClick={handleGridSizeIncrease}
                />
              </div>
            </div>
            <div className={styles.subGroup}>
              <span className={styles.subGroupLabel}>Snap</span>
              <div className={styles.buttonRow}>
                <ToolButton
                  icon={Magnet}
                  label="Snap"
                  active={gridSettings.snapToGrid}
                  onClick={toggleSnap}
                />
                <ToolButton
                  icon={Target}
                  label="Center Snap"
                  active={gridSettings.snapToCenter}
                  onClick={handleToggleCenterSnap}
                />
                <ToolButton
                  icon={Crosshair}
                  label="Guides"
                  active={gridSettings.showCenterGuides}
                  onClick={handleToggleCenterGuides}
                />
              </div>
            </div>
            <div className={styles.subGroup}>
              <span className={styles.subGroupLabel}>Style</span>
              <div className={styles.buttonRow}>
                <div className={styles.dropdownWrapper}>
                  <ToolButton
                    icon={SlidersHorizontal}
                    label="Style"
                    onClick={() => setShowGridStyleDropdown(!showGridStyleDropdown)}
                    hasDropdown
                  />
                  {showGridStyleDropdown && (
                    <div className={styles.dropdown}>
                      <div className={styles.dropdownSection}>
                        <span className={styles.dropdownLabel}>Color</span>
                        <div className={styles.colorRow}>
                          <input
                            type="color"
                            className={styles.colorInput}
                            value={gridSettings.gridColor.startsWith('rgba') ? '#8b5cf6' : gridSettings.gridColor}
                            onChange={(e) => handleGridColorChange(e.target.value)}
                          />
                          <div className={styles.colorPresets}>
                            {GRID_COLOR_PRESETS.map((color) => (
                              <button
                                key={color}
                                className={`${styles.colorPreset} ${gridSettings.gridColor === color ? styles.colorPresetActive : ''}`}
                                onClick={() => handleGridColorChange(color)}
                                style={{ background: color }}
                              />
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className={styles.dropdownDivider} />
                      <div className={styles.dropdownSection}>
                        <span className={styles.dropdownLabel}>Opacity</span>
                        <div className={styles.sliderRow}>
                          <input
                            type="range"
                            className={styles.slider}
                            min={0}
                            max={100}
                            step={5}
                            value={gridSettings.gridOpacity}
                            onChange={(e) => handleGridOpacityChange(Number(e.target.value))}
                          />
                          <span className={styles.sliderValue}>{gridSettings.gridOpacity}%</span>
                        </div>
                      </div>
                      <div className={styles.dropdownSection}>
                        <span className={styles.dropdownLabel}>Thickness</span>
                        <div className={styles.sliderRow}>
                          <input
                            type="range"
                            className={styles.slider}
                            min={0.5}
                            max={6}
                            step={0.5}
                            value={gridLineWidth}
                            onChange={(e) => handleGridLineWidthChange(Number(e.target.value))}
                          />
                          <span className={styles.sliderValue}>{gridLineWidth.toFixed(1)}px</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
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
            <ToolButton
              icon={Eraser}
              label="Clear"
              onClick={handleClearCanvas}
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
              icon={Database}
              label="Data"
              active={isDataSourcesOpen}
              onClick={() => onOpenDataSources?.()}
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
            <ToolButton
              icon={FlaskConical}
              label="Widget Lab"
              onClick={() => navigate('/widget-lab')}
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
