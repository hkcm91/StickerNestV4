/**
 * StickerNest v3 - Canvas Toolbar
 *
 * Horizontal toolbar integrated into the navigation bar.
 * Provides tool selection, clipboard operations (cut/copy/paste), and entity actions.
 * Integrates with both CanvasEntityStore (for shapes/text) and ClipboardStore (for widgets).
 */

import React, { useCallback, useState, useRef, useEffect } from 'react';
import {
  MousePointer2,
  Hand,
  ZoomIn,
  ZoomOut,
  Square,
  Circle,
  Triangle,
  Hexagon,
  Star,
  Minus,
  Type,
  SquareMousePointer,
  Box,
  Trash2,
  Copy,
  Clipboard,
  ClipboardPaste,
  Scissors,
  ArrowUpToLine,
  ArrowDownToLine,
  ChevronDown,
  Lock,
  Unlock,
  LockKeyhole,
  LockKeyholeOpen,
  Eye,
  EyeOff,
  Layers,
  ArrowRight,
  RectangleHorizontal,
  Maximize2,
  Move,
  // Alignment icons
  AlignStartVertical,
  AlignCenterVertical,
  AlignEndVertical,
  AlignStartHorizontal,
  AlignCenterHorizontal,
  AlignEndHorizontal,
  Rows3,
  Columns3,
  RulerIcon,
  GalleryVerticalEnd,
  // Group icons
  Group,
  Ungroup,
  // Clear canvas
  Eraser,
} from 'lucide-react';
import { useToolStore, useActiveTool, useShapeSubmenuOpen } from '../../state/useToolStore';
import { useCanvasEntityStore, useHasSelection, useSelectionCount, useSelectedEntities } from '../../state/useCanvasEntityStore';
import { useCanvasStore } from '../../state/useCanvasStore';
import { useClipboardStore, useHasClipboard, useClipboardCount } from '../../state/useClipboardStore';
import { createPasteCommand } from '../../canvas/history/commands/ClipboardCommand';
import { useStickerStore } from '../../state/useStickerStore';
import type { VectorShapeType } from '../../types/entities';
import type { LucideIcon } from 'lucide-react';
import styles from './CanvasToolbar.module.css';

// =============================================================================
// Shape configurations
// =============================================================================

const shapeConfigs: Array<{
  type: VectorShapeType;
  icon: LucideIcon;
  label: string;
}> = [
  { type: 'rectangle', icon: Square, label: 'Rectangle' },
  { type: 'circle', icon: Circle, label: 'Circle' },
  { type: 'triangle', icon: Triangle, label: 'Triangle' },
  { type: 'polygon', icon: Hexagon, label: 'Polygon' },
  { type: 'star', icon: Star, label: 'Star' },
  { type: 'ellipse', icon: RectangleHorizontal, label: 'Ellipse' },
  { type: 'line', icon: Minus, label: 'Line' },
  { type: 'arrow', icon: ArrowRight, label: 'Arrow' },
];

// =============================================================================
// ToolButton Component
// =============================================================================

interface ToolButtonProps {
  icon: LucideIcon;
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  hasDropdown?: boolean;
  dropdownOpen?: boolean;
}

const ToolButton: React.FC<ToolButtonProps> = ({
  icon: Icon,
  label,
  active = false,
  disabled = false,
  onClick,
  hasDropdown = false,
  dropdownOpen = false,
}) => (
  <button
    className={`${styles.toolButton} ${active ? styles.active : ''} ${disabled ? styles.disabled : ''}`}
    onClick={onClick}
    disabled={disabled}
    title={label}
    aria-label={label}
  >
    <Icon size={16} strokeWidth={1.5} />
    {hasDropdown && (
      <ChevronDown
        size={10}
        className={`${styles.dropdownIndicator} ${dropdownOpen ? styles.open : ''}`}
      />
    )}
  </button>
);

// =============================================================================
// ActionButton Component
// =============================================================================

interface ActionButtonProps {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
  /** Optional badge count to show */
  badge?: number;
  /** Highlight style for active clipboard state */
  highlight?: boolean;
}

const ActionButton: React.FC<ActionButtonProps> = ({
  icon: Icon,
  label,
  onClick,
  disabled = false,
  danger = false,
  badge,
  highlight = false,
}) => (
  <button
    className={`${styles.actionButton} ${danger ? styles.danger : ''} ${disabled ? styles.disabled : ''} ${highlight ? styles.highlight : ''}`}
    onClick={onClick}
    disabled={disabled}
    title={label}
    aria-label={label}
  >
    <Icon size={14} strokeWidth={1.5} />
    {badge !== undefined && badge > 0 && (
      <span className={styles.actionBadge}>{badge > 9 ? '9+' : badge}</span>
    )}
  </button>
);

// =============================================================================
// Divider Component
// =============================================================================

const ToolbarDivider: React.FC = () => <div className={styles.toolbarDivider} />;

// =============================================================================
// ShapeDropdown Component
// =============================================================================

interface ShapeDropdownProps {
  isOpen: boolean;
  currentShape: VectorShapeType;
  onSelect: (shape: VectorShapeType) => void;
  onClose: () => void;
}

const ShapeDropdown: React.FC<ShapeDropdownProps> = ({
  isOpen,
  currentShape,
  onSelect,
  onClose,
}) => {
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    // Delay adding listener to avoid immediate close
    const timer = setTimeout(() => {
      document.addEventListener('mousedown', handleClickOutside);
    }, 0);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div ref={dropdownRef} className={styles.shapeDropdown}>
      {shapeConfigs.map(({ type, icon: Icon, label }) => (
        <button
          key={type}
          className={`${styles.shapeOption} ${currentShape === type ? styles.active : ''}`}
          onClick={() => {
            onSelect(type);
            onClose();
          }}
        >
          <Icon size={16} strokeWidth={1.5} />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
};

// =============================================================================
// AlignmentDropdown Component
// =============================================================================

interface AlignmentDropdownProps {
  isOpen: boolean;
  onClose: () => void;
  selectionCount: number;
  onAlign: (alignment: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => void;
  onDistribute: (direction: 'horizontal' | 'vertical') => void;
  onMatchSize: (dimension: 'width' | 'height' | 'both') => void;
}

const alignmentOptions = [
  { key: 'left', icon: AlignStartVertical, label: 'Align Left' },
  { key: 'center', icon: AlignCenterVertical, label: 'Align Center' },
  { key: 'right', icon: AlignEndVertical, label: 'Align Right' },
  { key: 'top', icon: AlignStartHorizontal, label: 'Align Top' },
  { key: 'middle', icon: AlignCenterHorizontal, label: 'Align Middle' },
  { key: 'bottom', icon: AlignEndHorizontal, label: 'Align Bottom' },
] as const;

const distributeOptions = [
  { key: 'horizontal', icon: Columns3, label: 'Distribute Horizontally' },
  { key: 'vertical', icon: Rows3, label: 'Distribute Vertically' },
] as const;

const matchSizeOptions = [
  { key: 'width', icon: RulerIcon, label: 'Match Width' },
  { key: 'height', icon: GalleryVerticalEnd, label: 'Match Height' },
  { key: 'both', icon: Square, label: 'Match Both' },
] as const;

const AlignmentDropdown: React.FC<AlignmentDropdownProps> = ({
  isOpen,
  onClose,
  selectionCount,
  onAlign,
  onDistribute,
  onMatchSize,
}) => {
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    // Delay adding listener to avoid immediate close
    const timer = setTimeout(() => {
      document.addEventListener('mousedown', handleClickOutside);
    }, 0);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const canAlign = selectionCount >= 2;
  const canDistribute = selectionCount >= 3;
  const canMatchSize = selectionCount >= 2;

  return (
    <div ref={dropdownRef} className={styles.alignmentDropdown}>
      {/* Align Section */}
      <div className={styles.dropdownSection}>
        <span className={styles.dropdownSectionHeader}>Align</span>
        <div className={styles.dropdownSectionGrid}>
          {alignmentOptions.map(({ key, icon: Icon, label }) => (
            <button
              key={key}
              className={`${styles.alignmentOption} ${!canAlign ? styles.disabled : ''}`}
              onClick={() => {
                if (canAlign) {
                  onAlign(key);
                  onClose();
                }
              }}
              disabled={!canAlign}
              title={canAlign ? label : `${label} (select 2+ items)`}
            >
              <Icon size={16} strokeWidth={1.5} />
            </button>
          ))}
        </div>
      </div>

      {/* Distribute Section */}
      <div className={styles.dropdownSection}>
        <span className={styles.dropdownSectionHeader}>Distribute</span>
        <div className={styles.dropdownSectionRow}>
          {distributeOptions.map(({ key, icon: Icon, label }) => (
            <button
              key={key}
              className={`${styles.alignmentOptionWide} ${!canDistribute ? styles.disabled : ''}`}
              onClick={() => {
                if (canDistribute) {
                  onDistribute(key);
                  onClose();
                }
              }}
              disabled={!canDistribute}
              title={canDistribute ? label : `${label} (select 3+ items)`}
            >
              <Icon size={16} strokeWidth={1.5} />
              <span>{key === 'horizontal' ? 'Horizontal' : 'Vertical'}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Match Size Section */}
      <div className={styles.dropdownSection}>
        <span className={styles.dropdownSectionHeader}>Match Size</span>
        <div className={styles.dropdownSectionRow}>
          {matchSizeOptions.map(({ key, icon: Icon, label }) => (
            <button
              key={key}
              className={`${styles.alignmentOptionWide} ${!canMatchSize ? styles.disabled : ''}`}
              onClick={() => {
                if (canMatchSize) {
                  onMatchSize(key);
                  onClose();
                }
              }}
              disabled={!canMatchSize}
              title={canMatchSize ? label : `${label} (select 2+ items)`}
            >
              <Icon size={16} strokeWidth={1.5} />
              <span>{key.charAt(0).toUpperCase() + key.slice(1)}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

// =============================================================================
// Main CanvasToolbar Component
// =============================================================================

export const CanvasToolbar: React.FC = () => {
  // Tool store state
  const activeTool = useActiveTool();
  const shapeSubmenuOpen = useShapeSubmenuOpen();
  const setActiveTool = useToolStore((s) => s.setActiveTool);
  const selectShapeTool = useToolStore((s) => s.selectShapeTool);
  const selectHandTool = useToolStore((s) => s.selectHandTool);
  const selectZoomTool = useToolStore((s) => s.selectZoomTool);
  const toggleShapeSubmenu = useToolStore((s) => s.toggleShapeSubmenu);
  const closeAllSubmenus = useToolStore((s) => s.closeAllSubmenus);
  const isTemporaryTool = useToolStore((s) => s.isTemporaryTool);

  // Entity store state and actions (for canvas shapes/text/images)
  const hasEntitySelection = useHasSelection();
  const entitySelectionCount = useSelectionCount();
  const selectedEntities = useSelectedEntities();
  const entities = useCanvasEntityStore((s) => s.entities);
  const entitySelection = useCanvasEntityStore((s) => s.selection);
  const {
    deleteSelected: deleteSelectedEntities,
    copySelected: copySelectedEntities,
    cutSelected: cutSelectedEntities,
    paste: pasteEntities,
    duplicateSelected,
    bringToFront: bringEntityToFront,
    sendToBack: sendEntityToBack,
    lockSelected: lockSelectedEntities,
    unlockSelected: unlockSelectedEntities,
    hideSelected: hideSelectedEntities,
    showSelected: showSelectedEntities,
    deselectAll: deselectAllEntities,
    alignSelected: alignSelectedEntities,
    distributeSelected: distributeSelectedEntities,
    matchSelectedSize: matchSelectedEntitiesSize,
    groupSelected: groupSelectedEntities,
    ungroupSelected: ungroupSelectedEntities,
  } = useCanvasEntityStore();

  // Widget clipboard store (for widgets and stickers)
  const hasWidgetClipboard = useHasClipboard();
  const widgetClipboardCount = useClipboardCount();
  const copyToWidgetClipboard = useClipboardStore((s) => s.copyToClipboard);
  const cutToWidgetClipboard = useClipboardStore((s) => s.cutToClipboard);
  const pasteFromWidgetClipboard = useClipboardStore((s) => s.pasteFromClipboard);

  // Widget store for getting selected widgets - with defensive checks for store hydration
  const widgetSelection = useCanvasStore((s) => s?.selection ?? { selectedIds: new Set(), primaryId: null, mode: 'single', isSelecting: false, selectionBox: null });
  const getSelectedWidgets = useCanvasStore((s) => s.getSelectedWidgets);
  const addWidget = useCanvasStore((s) => s.addWidget);
  const removeWidget = useCanvasStore((s) => s.removeWidget);
  const recordCommand = useCanvasStore((s) => s.recordCommand);
  const selectMultiple = useCanvasStore((s) => s.selectMultiple);

  // Alignment actions for widgets
  const alignSelectedWidgets = useCanvasStore((s) => s.alignSelectedWidgets);
  const distributeSelectedWidgets = useCanvasStore((s) => s.distributeSelectedWidgets);
  const matchSelectedWidgetsSize = useCanvasStore((s) => s.matchSelectedWidgetsSize);

  // Group actions for widgets
  const groupSelectedWidgets = useCanvasStore((s) => s.groupSelectedWidgets);
  const ungroupSelectedWidgets = useCanvasStore((s) => s.ungroupSelectedWidgets);
  const widgets = useCanvasStore((s) => s.widgets);
  const groups = useCanvasStore((s) => s.groups);

  // Sticker store for sticker operations
  const addSticker = useStickerStore((s) => s.addSticker);
  const removeSticker = useStickerStore((s) => s.removeSticker);
  const selectSticker = useStickerStore((s) => s.selectSticker);

  // Canvas mode and ID - with defensive checks for store hydration
  const mode = useCanvasStore((s) => s?.mode ?? 'edit');
  const canvasId = useCanvasStore((s) => s?.canvasId ?? '');
  const isEditMode = mode === 'edit';

  // Clear canvas action
  const clearCanvas = useCanvasStore((s) => s.clearCanvas);

  // Canvas lock state
  const canvasLock = useCanvasStore((s) => s?.canvasLock);
  const toggleLockAll = useCanvasStore((s) => s.toggleLockAll);
  const isCanvasLocked = canvasLock?.lockAll ?? false;

  // Combined selection state (entities OR widgets)
  const hasWidgetSelection = widgetSelection.selectedIds.size > 0;
  const hasSelection = hasEntitySelection || hasWidgetSelection;
  const selectionCount = entitySelectionCount + widgetSelection.selectedIds.size;

  // Check if any selected entity is in a group
  const hasGroupedEntities = React.useMemo(() => {
    if (entitySelection.selectedIds.size === 0) return false;
    return Array.from(entitySelection.selectedIds).some(id => {
      const entity = entities.get(id);
      return entity?.groupId != null;
    });
  }, [entitySelection.selectedIds, entities]);

  // Check if any selected widget is part of a group (for ungroup button)
  const hasGroupedWidgets = React.useMemo(() => {
    if (!widgets || !groups || widgetSelection.selectedIds.size === 0) return false;
    return Array.from(widgetSelection.selectedIds).some(id => {
      const widget = widgets.get(id);
      if (widget?.groupId != null) return true;
      return groups.has(id);
    });
  }, [widgets, groups, widgetSelection.selectedIds]);

  // Can group: 2+ items selected (widgets OR entities)
  const canGroupWidgets = widgetSelection.selectedIds.size >= 2;
  const canGroupEntities = entitySelectionCount >= 2;
  const canGroup = canGroupWidgets || canGroupEntities;

  // Has grouped items (widgets OR entities)
  const hasGroupedItems = hasGroupedWidgets || hasGroupedEntities;

  // Local state for shape dropdown
  const [showShapeDropdown, setShowShapeDropdown] = useState(false);
  // Local state for alignment dropdown
  const [showAlignmentDropdown, setShowAlignmentDropdown] = useState(false);

  // Get current shape type
  const currentShapeType = activeTool.shapeType || 'rectangle';
  const CurrentShapeIcon = shapeConfigs.find((s) => s.type === currentShapeType)?.icon || Square;

  // Check if all selected entities are locked/hidden
  const allLocked = selectedEntities.length > 0 && selectedEntities.every((e) => e.locked);
  const allHidden = selectedEntities.length > 0 && selectedEntities.every((e) => !e.visible);

  // Tool handlers
  const handleSelectTool = useCallback(() => {
    setActiveTool({ category: 'select' });
    closeAllSubmenus();
    setShowShapeDropdown(false);
  }, [setActiveTool, closeAllSubmenus]);

  const handleHandTool = useCallback(() => {
    selectHandTool();
    closeAllSubmenus();
    setShowShapeDropdown(false);
  }, [selectHandTool, closeAllSubmenus]);

  const handleZoomTool = useCallback(() => {
    // Default to zoom in, Alt+click will zoom out
    selectZoomTool('in');
    closeAllSubmenus();
    setShowShapeDropdown(false);
  }, [selectZoomTool, closeAllSubmenus]);

  const handleCanvasLockToggle = useCallback(() => {
    toggleLockAll();
  }, [toggleLockAll]);

  const handleShapeToolClick = useCallback(() => {
    if (activeTool.category === 'shape') {
      // Toggle dropdown if already on shape tool
      setShowShapeDropdown((prev) => !prev);
    } else {
      // Select shape tool with current shape
      selectShapeTool(currentShapeType);
      setShowShapeDropdown(false);
    }
  }, [activeTool.category, currentShapeType, selectShapeTool]);

  const handleShapeSelect = useCallback(
    (shape: VectorShapeType) => {
      selectShapeTool(shape);
      setShowShapeDropdown(false);
    },
    [selectShapeTool]
  );

  const handleTextTool = useCallback(() => {
    setActiveTool({ category: 'text' });
    closeAllSubmenus();
    setShowShapeDropdown(false);
  }, [setActiveTool, closeAllSubmenus]);

  const handleButtonTool = useCallback(() => {
    setActiveTool({ category: 'button' });
    closeAllSubmenus();
    setShowShapeDropdown(false);
  }, [setActiveTool, closeAllSubmenus]);

  // Entity action handlers
  const handleDelete = useCallback(() => {
    if (hasEntitySelection) {
      deleteSelectedEntities();
    }
    // Widget deletion is handled by keyboard shortcuts - they have their own commands
  }, [hasEntitySelection, deleteSelectedEntities]);

  const handleCopy = useCallback(() => {
    // Copy entities (shapes/text/images)
    if (hasEntitySelection) {
      copySelectedEntities();
    }
    // Copy widgets
    if (hasWidgetSelection) {
      const widgets = getSelectedWidgets();
      if (widgets.length > 0) {
        copyToWidgetClipboard({ widgets, stickers: [] }, canvasId || 'default');
      }
    }
  }, [hasEntitySelection, hasWidgetSelection, copySelectedEntities, getSelectedWidgets, copyToWidgetClipboard, canvasId]);

  const handleCut = useCallback(() => {
    // Cut entities (shapes/text/images)
    if (hasEntitySelection) {
      cutSelectedEntities();
    }
    // Cut widgets
    if (hasWidgetSelection) {
      const widgets = getSelectedWidgets();
      if (widgets.length > 0) {
        cutToWidgetClipboard({ widgets, stickers: [] }, canvasId || 'default');
      }
    }
  }, [hasEntitySelection, hasWidgetSelection, cutSelectedEntities, getSelectedWidgets, cutToWidgetClipboard, canvasId]);

  const handlePaste = useCallback(() => {
    // Paste entities
    pasteEntities({ x: 20, y: 20 });

    // Paste widgets from widget clipboard
    if (hasWidgetClipboard) {
      const targetCanvasId = canvasId || 'default';
      const result = pasteFromWidgetClipboard(targetCanvasId);

      if (result) {
        // Get original cut items for undo restoration
        const cutWidgets = result.wasCut
          ? result.cutSourceIds
              .map((id) => useCanvasStore.getState().getWidget(id))
              .filter(Boolean) as any[]
          : undefined;
        const cutStickers = result.wasCut
          ? result.cutSourceIds
              .map((id) => useStickerStore.getState().getSticker(id))
              .filter(Boolean) as any[]
          : undefined;

        // Create command for undo support
        const command = createPasteCommand(
          {
            widgets: result.widgets,
            stickers: result.stickers,
            wasCut: result.wasCut,
            cutSourceIds: result.cutSourceIds,
            cutWidgets,
            cutStickers,
          },
          addWidget,
          removeWidget,
          addSticker,
          removeSticker
        );

        // Execute the paste via command
        command.execute();
        recordCommand(command);

        // Select the pasted items
        if (result.widgets.length > 0) {
          selectMultiple(result.widgets.map((w) => w.id));
        }
        if (result.stickers.length > 0 && result.stickers[0]) {
          selectSticker(result.stickers[0].id);
        }
      }
    }
  }, [pasteEntities, hasWidgetClipboard, canvasId, pasteFromWidgetClipboard, addWidget, removeWidget, addSticker, removeSticker, recordCommand, selectMultiple, selectSticker]);

  const handleDuplicate = useCallback(() => {
    if (hasSelection) {
      duplicateSelected();
    }
  }, [hasSelection, duplicateSelected]);

  const handleBringToFront = useCallback(() => {
    if (selectedEntities.length === 1) {
      bringEntityToFront(selectedEntities[0].id);
    }
  }, [selectedEntities, bringEntityToFront]);

  const handleSendToBack = useCallback(() => {
    if (selectedEntities.length === 1) {
      sendEntityToBack(selectedEntities[0].id);
    }
  }, [selectedEntities, sendEntityToBack]);

  const handleToggleLock = useCallback(() => {
    if (allLocked) {
      unlockSelectedEntities();
    } else {
      lockSelectedEntities();
    }
  }, [allLocked, lockSelectedEntities, unlockSelectedEntities]);

  const handleToggleVisibility = useCallback(() => {
    if (allHidden) {
      showSelectedEntities();
    } else {
      hideSelectedEntities();
    }
  }, [allHidden, hideSelectedEntities, showSelectedEntities]);

  // Close dropdown when clicking elsewhere
  const handleCloseDropdown = useCallback(() => {
    setShowShapeDropdown(false);
  }, []);

  const handleCloseAlignmentDropdown = useCallback(() => {
    setShowAlignmentDropdown(false);
  }, []);

  // Alignment handlers
  const handleAlignmentClick = useCallback(() => {
    setShowAlignmentDropdown((prev) => !prev);
    setShowShapeDropdown(false);
  }, []);

  const handleAlign = useCallback(
    (alignment: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => {
      // Align widgets if widgets are selected
      if (widgetSelection.selectedIds.size >= 2) {
        alignSelectedWidgets(alignment);
      }
      // Align entities if entities are selected
      if (entitySelectionCount >= 2) {
        alignSelectedEntities(alignment);
      }
    },
    [alignSelectedWidgets, alignSelectedEntities, widgetSelection.selectedIds.size, entitySelectionCount]
  );

  const handleDistribute = useCallback(
    (direction: 'horizontal' | 'vertical') => {
      // Distribute widgets if 3+ widgets are selected
      if (widgetSelection.selectedIds.size >= 3) {
        distributeSelectedWidgets(direction);
      }
      // Distribute entities if 3+ entities are selected
      if (entitySelectionCount >= 3) {
        distributeSelectedEntities(direction);
      }
    },
    [distributeSelectedWidgets, distributeSelectedEntities, widgetSelection.selectedIds.size, entitySelectionCount]
  );

  const handleMatchSize = useCallback(
    (dimension: 'width' | 'height' | 'both') => {
      // Match widgets if 2+ widgets are selected
      if (widgetSelection.selectedIds.size >= 2) {
        matchSelectedWidgetsSize(dimension);
      }
      // Match entities if 2+ entities are selected
      if (entitySelectionCount >= 2) {
        matchSelectedEntitiesSize(dimension);
      }
    },
    [matchSelectedWidgetsSize, matchSelectedEntitiesSize, widgetSelection.selectedIds.size, entitySelectionCount]
  );

  // Group/Ungroup handlers
  const handleGroup = useCallback(() => {
    // Group widgets if 2+ widgets are selected
    if (canGroupWidgets) {
      groupSelectedWidgets();
    }
    // Group entities if 2+ entities are selected
    if (canGroupEntities) {
      groupSelectedEntities();
    }
  }, [canGroupWidgets, canGroupEntities, groupSelectedWidgets, groupSelectedEntities]);

  const handleUngroup = useCallback(() => {
    // Ungroup widgets if any selected widget is grouped
    if (hasGroupedWidgets) {
      ungroupSelectedWidgets();
    }
    // Ungroup entities if any selected entity is grouped
    if (hasGroupedEntities) {
      ungroupSelectedEntities();
    }
  }, [hasGroupedWidgets, hasGroupedEntities, ungroupSelectedWidgets, ungroupSelectedEntities]);

  // Clear canvas handler with confirmation
  const handleClearCanvas = useCallback(() => {
    const widgetCount = widgets?.size ?? 0;
    const entityCount = useCanvasEntityStore.getState().entities.size;
    const totalItems = widgetCount + entityCount;

    if (totalItems === 0) {
      return; // Nothing to clear
    }

    const confirmed = window.confirm(
      `Are you sure you want to clear the canvas?\n\nThis will remove ${totalItems} item${totalItems !== 1 ? 's' : ''} and cannot be undone.`
    );

    if (confirmed) {
      clearCanvas();
      // Also clear entities from the entity store
      useCanvasEntityStore.getState().clearEntities();
    }
  }, [clearCanvas, widgets]);

  return (
    <div className={styles.toolbar}>
      {/* Tool Selection Section */}
      <div className={styles.toolSection}>
        <ToolButton
          icon={MousePointer2}
          label="Select (V)"
          active={activeTool.category === 'select'}
          onClick={handleSelectTool}
        />

        <ToolButton
          icon={Hand}
          label={isTemporaryTool && activeTool.category === 'hand' ? 'Hand (Space held)' : 'Hand (H)'}
          active={activeTool.category === 'hand' || activeTool.category === 'pan'}
          onClick={handleHandTool}
        />

        <ToolButton
          icon={activeTool.category === 'zoom' && activeTool.zoomMode === 'out' ? ZoomOut : ZoomIn}
          label="Zoom (Z) - Alt+Click for Zoom Out"
          active={activeTool.category === 'zoom'}
          onClick={handleZoomTool}
        />

        <ToolButton
          icon={isCanvasLocked ? LockKeyhole : Move}
          label={isCanvasLocked ? 'Unlock Canvas (click to enable pan/zoom)' : 'Lock Canvas (disable pan/zoom)'}
          active={isCanvasLocked}
          onClick={handleCanvasLockToggle}
        />

        <div className={styles.dropdownContainer}>
          <ToolButton
            icon={CurrentShapeIcon}
            label={`Shape: ${shapeConfigs.find((s) => s.type === currentShapeType)?.label || 'Rectangle'}`}
            active={activeTool.category === 'shape'}
            onClick={handleShapeToolClick}
            hasDropdown
            dropdownOpen={showShapeDropdown}
            disabled={!isEditMode}
          />
          <ShapeDropdown
            isOpen={showShapeDropdown}
            currentShape={currentShapeType}
            onSelect={handleShapeSelect}
            onClose={handleCloseDropdown}
          />
        </div>

        <ToolButton
          icon={Type}
          label="Text (T)"
          active={activeTool.category === 'text'}
          onClick={handleTextTool}
          disabled={!isEditMode}
        />

        <ToolButton
          icon={SquareMousePointer}
          label="Button (B)"
          active={activeTool.category === 'button'}
          onClick={handleButtonTool}
          disabled={!isEditMode}
        />
      </div>

      {/* Entity Actions Section - Only visible in edit mode with selection */}
      {isEditMode && (
        <>
          <ToolbarDivider />

          <div className={styles.actionSection}>
            {/* Selection indicator */}
            {hasSelection && (
              <span className={styles.selectionIndicator}>
                <Layers size={12} />
                {selectionCount}
              </span>
            )}

            {/* Cut/Copy/Paste - Full clipboard operations */}
            <ActionButton
              icon={Scissors}
              label="Cut (Ctrl+X)"
              onClick={handleCut}
              disabled={!hasSelection}
            />
            <ActionButton
              icon={Copy}
              label="Copy (Ctrl+C)"
              onClick={handleCopy}
              disabled={!hasSelection}
            />
            <ActionButton
              icon={ClipboardPaste}
              label={hasWidgetClipboard ? `Paste ${widgetClipboardCount} item${widgetClipboardCount > 1 ? 's' : ''} (Ctrl+V)` : 'Paste (Ctrl+V)'}
              onClick={handlePaste}
              disabled={!hasWidgetClipboard}
              badge={widgetClipboardCount}
              highlight={hasWidgetClipboard}
            />

            {/* Z-Order */}
            <ActionButton
              icon={ArrowUpToLine}
              label="Bring to Front"
              onClick={handleBringToFront}
              disabled={selectionCount !== 1}
            />
            <ActionButton
              icon={ArrowDownToLine}
              label="Send to Back"
              onClick={handleSendToBack}
              disabled={selectionCount !== 1}
            />

            {/* Alignment Dropdown */}
            <div className={styles.dropdownContainer}>
              <button
                className={`${styles.actionButton} ${showAlignmentDropdown ? styles.active : ''} ${selectionCount < 2 ? styles.disabled : ''}`}
                onClick={handleAlignmentClick}
                disabled={selectionCount < 2}
                title={selectionCount < 2 ? 'Alignment (select 2+ items)' : 'Alignment'}
                aria-label="Alignment"
              >
                <AlignCenterVertical size={14} strokeWidth={1.5} />
                <ChevronDown
                  size={10}
                  className={`${styles.dropdownIndicator} ${showAlignmentDropdown ? styles.open : ''}`}
                />
              </button>
              <AlignmentDropdown
                isOpen={showAlignmentDropdown}
                onClose={handleCloseAlignmentDropdown}
                selectionCount={selectionCount}
                onAlign={handleAlign}
                onDistribute={handleDistribute}
                onMatchSize={handleMatchSize}
              />
            </div>

            {/* Group/Ungroup */}
            <ActionButton
              icon={Group}
              label={canGroup ? 'Group (Ctrl+G)' : 'Group (select 2+ items)'}
              onClick={handleGroup}
              disabled={!canGroup}
            />
            <ActionButton
              icon={Ungroup}
              label={hasGroupedItems ? 'Ungroup (Ctrl+Shift+G)' : 'Ungroup (select grouped items)'}
              onClick={handleUngroup}
              disabled={!hasGroupedItems}
            />

            {/* Lock/Visibility */}
            <ActionButton
              icon={allLocked ? Unlock : Lock}
              label={allLocked ? 'Unlock' : 'Lock'}
              onClick={handleToggleLock}
              disabled={!hasSelection}
            />
            <ActionButton
              icon={allHidden ? Eye : EyeOff}
              label={allHidden ? 'Show' : 'Hide'}
              onClick={handleToggleVisibility}
              disabled={!hasSelection}
            />

            {/* Delete */}
            <ActionButton
              icon={Trash2}
              label="Delete (Del)"
              onClick={handleDelete}
              disabled={!hasSelection}
              danger
            />

            {/* Clear Canvas */}
            <ActionButton
              icon={Eraser}
              label="Clear Canvas"
              onClick={handleClearCanvas}
              danger
            />
          </div>
        </>
      )}

      {/* Fullscreen Section - Always visible */}
      <ToolbarDivider />
      <div className={styles.toolSection}>
        <ToolButton
          icon={Maximize2}
          label="Fullscreen (F)"
          onClick={() => useCanvasStore.getState().toggleFullscreen()}
        />
      </div>
    </div>
  );
};

export default CanvasToolbar;
