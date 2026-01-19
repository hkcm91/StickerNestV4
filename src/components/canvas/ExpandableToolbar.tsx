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
  Database,
  // Alignment and grouping icons
  AlignCenterVertical,
  Group,
  Ungroup,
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
    onClick={() => {
      console.log('[ToolButton] clicked:', label);
      onClick();
    }}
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
  // Debug: Log on every render to confirm toolbar is rendering
  console.log('[ExpandableToolbar] 🟢 RENDER - BUILD 2026-01-19-v1 - isExpanded:', isExpanded);
  React.useEffect(() => {
    console.log('[ExpandableToolbar] 🟢 MOUNTED - BUILD 2026-01-19-v1');
  }, []);
  const [showShapeDropdown, setShowShapeDropdown] = React.useState(false);
  const [show3DDropdown, setShow3DDropdown] = React.useState(false);

  // Tool store
  const activeTool = useToolStore((s) => s.activeTool);
  const setActiveTool = useToolStore((s) => s.setActiveTool);
  const selectShapeTool = useToolStore((s) => s.selectShapeTool);

  // Canvas store - with defensive checks for store hydration
  const mode = useCanvasStore((s) => s?.mode ?? 'edit');
  const undo = useCanvasStore((s) => s.undo);
  const redo = useCanvasStore((s) => s.redo);
  const canUndo = useCanvasStore((s) => s.canUndo);
  const canRedo = useCanvasStore((s) => s.canRedo);
  const selection = useCanvasStore((s) => s?.selection ?? { selectedIds: new Set(), primaryId: null, mode: 'single', isSelecting: false, selectionBox: null });
  const widgets = useCanvasStore((s) => s.widgets);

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
  const groupSelectedEntities = useCanvasEntityStore((s) => s.groupSelected);
  const ungroupSelectedEntities = useCanvasEntityStore((s) => s.ungroupSelected);

  // Widget group/ungroup actions
  const groupSelectedWidgets = useCanvasStore((s) => s.groupSelectedWidgets);
  const ungroupSelectedWidgets = useCanvasStore((s) => s.ungroupSelectedWidgets);
  const alignSelectedWidgets = useCanvasStore((s) => s.alignSelectedWidgets);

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
    if (selection.selectedIds.size === 0) return false;
    return Array.from(selection.selectedIds).some(id => {
      const widget = widgets.get(id);
      return widget?.groupId != null;
    });
  }, [selection.selectedIds, widgets]);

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

  // Compute selected widgets for lock/visibility state
  const selectedWidgets = useMemo(() =>
    Array.from(selection.selectedIds).map(id => widgets.get(id)).filter(Boolean),
    [selection.selectedIds, widgets]
  );

  // Computed
  const isEditMode = mode === 'edit';

  // Debug: log mode state
  console.log('[ExpandableToolbar] mode:', mode, 'isEditMode:', isEditMode);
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

  // Debug: log selection state changes
  React.useEffect(() => {
    console.log('[ExpandableToolbar] Selection state:', {
      entitySelectionSize: entitySelection.selectedIds.size,
      widgetSelectionSize: selection.selectedIds.size,
      canGroupEntities,
      canGroupWidgets,
      canGroup,
      hasGroupedEntities,
      hasGroupedWidgets,
      hasGroupedItems,
    });
  }, [entitySelection.selectedIds.size, selection.selectedIds.size, canGroupEntities, canGroupWidgets, canGroup, hasGroupedEntities, hasGroupedWidgets, hasGroupedItems]);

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
    console.log('[ExpandableToolbar] handleGroup called', {
      canGroupWidgets,
      canGroupEntities,
      widgetSelectionSize: selection.selectedIds.size,
      entitySelectionSize: entitySelection.selectedIds.size,
    });
    // Group widgets if 2+ widgets are selected
    if (canGroupWidgets) {
      console.log('[ExpandableToolbar] Grouping widgets...');
      groupSelectedWidgets();
    }
    // Group entities if 2+ entities are selected
    if (canGroupEntities) {
      console.log('[ExpandableToolbar] Grouping entities...');
      const result = groupSelectedEntities();
      console.log('[ExpandableToolbar] Entity group result:', result);
    }
  }, [canGroupWidgets, canGroupEntities, groupSelectedWidgets, groupSelectedEntities, selection.selectedIds.size, entitySelection.selectedIds.size]);

  // Ungroup handler
  const handleUngroup = useCallback(() => {
    console.log('[ExpandableToolbar] handleUngroup called', {
      hasGroupedWidgets,
      hasGroupedEntities,
    });
    // Ungroup widgets if any selected widget is grouped
    if (hasGroupedWidgets) {
      console.log('[ExpandableToolbar] Ungrouping widgets...');
      ungroupSelectedWidgets();
    }
    // Ungroup entities if any selected entity is grouped
    if (hasGroupedEntities) {
      console.log('[ExpandableToolbar] Ungrouping entities...');
      ungroupSelectedEntities();
    }
  }, [hasGroupedWidgets, hasGroupedEntities, ungroupSelectedWidgets, ungroupSelectedEntities]);

  // Alignment dropdown state
  const [showAlignDropdown, setShowAlignDropdown] = React.useState(false);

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
              onClick={() => {
                console.log('[ExpandableToolbar] onOpenHierarchy called, function is:', typeof onOpenHierarchy);
                if (onOpenHierarchy) {
                  onOpenHierarchy();
                } else {
                  console.error('[ExpandableToolbar] onOpenHierarchy is undefined!');
                }
              }}
            />
            <ToolButton
              icon={Database}
              label="Data"
              active={isDataSourcesOpen}
              onClick={() => {
                console.log('[ExpandableToolbar] Data button clicked, onOpenDataSources:', typeof onOpenDataSources);
                onOpenDataSources?.();
              }}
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
