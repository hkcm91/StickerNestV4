/**
 * StickerNest v3 - Mobile Canvas Toolbar
 *
 * Swipeable 4-page toolbar matching desktop functionality in a mobile-friendly format.
 * Pages: Create, Transform, Edit, View
 */

import React, { useCallback, useState, useMemo } from 'react';
import {
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Square,
} from 'lucide-react';
import { useSwipeNavigation } from './useSwipeNavigation';
import { ToolButton } from './components/ToolButton';
import { PageIndicator } from './components/PageIndicator';
import { SelectionActionsBar } from './components/SelectionActionsBar';
import {
  TOOLBAR_PAGES,
  SHAPE_CONFIGS,
  CREATE_TOOLS,
  TRANSFORM_TOOLS,
  EDIT_TOOLS,
  VIEW_TOOLS,
} from './constants';
import { useToolStore } from '../../../state/useToolStore';
import { useCanvasStore } from '../../../state/useCanvasStore';
import { useCanvasEntityStore } from '../../../state/useCanvasEntityStore';
import { useClipboardStore } from '../../../state/useClipboardStore';
import { shallow } from 'zustand/shallow';
import { useStickerStore } from '../../../state/useStickerStore';
import type { VectorShapeType } from '../../../types/entities';
import type { CanvasMode } from '../../../types/runtime';
import styles from './MobileCanvasToolbar.module.css';

export interface MobileCanvasToolbarProps {
  mode: CanvasMode;
  onModeChange?: (mode: CanvasMode) => void;
  onOpenWidgetLibrary?: () => void;
  onOpenLayers?: () => void;
}

export const MobileCanvasToolbar: React.FC<MobileCanvasToolbarProps> = ({
  mode,
  onModeChange,
  onOpenWidgetLibrary,
  onOpenLayers,
}) => {
  // Swipe navigation
  const {
    currentPage,
    offset,
    isDragging,
    handlers,
    goToPage,
  } = useSwipeNavigation({
    pageCount: TOOLBAR_PAGES.length,
    initialPage: 0,
  });

  // Shape submenu state
  const [showShapeSubmenu, setShowShapeSubmenu] = useState(false);
  const [submenuPosition, setSubmenuPosition] = useState({ x: 0, y: 0 });

  // Tool store
  const activeTool = useToolStore((s) => s.activeTool);
  const setActiveTool = useToolStore((s) => s.setActiveTool);
  const selectShapeTool = useToolStore((s) => s.selectShapeTool);

  // Canvas store - with defensive checks for store hydration
  const canvasId = useCanvasStore((s) => s?.canvasId ?? '');
  const selection = useCanvasStore((s) => s?.selection ?? { selectedIds: new Set(), primaryId: null, mode: 'single', isSelecting: false, selectionBox: null });
  const undo = useCanvasStore((s) => s.undo);
  const redo = useCanvasStore((s) => s.redo);
  const canUndo = useCanvasStore((s) => s.canUndo);
  const canRedo = useCanvasStore((s) => s.canRedo);
  const toggleFullscreen = useCanvasStore((s) => s.toggleFullscreen);
  const fitToView = useCanvasStore((s) => s.fitToView);
  const zoomIn = useCanvasStore((s) => s.zoomIn);
  const zoomOut = useCanvasStore((s) => s.zoomOut);
  const deselectAll = useCanvasStore((s) => s.deselectAll);

  // Entity store (shapes, text, images)
  const entitySelection = useCanvasEntityStore((s) => s.selection);
  const selectedEntityIds = useCanvasEntityStore((s) => s.selection.selectedIds);
  const entities = useCanvasEntityStore((s) => s.entities);
  const selectedEntities = useMemo(() => {
    if (selectedEntityIds.size === 0) return [];
    return Array.from(selectedEntityIds).map(id => entities.get(id)).filter(Boolean);
  }, [selectedEntityIds, entities]);
  const deleteSelectedEntities = useCanvasEntityStore((s) => s.deleteSelected);
  const copySelectedEntities = useCanvasEntityStore((s) => s.copySelected);
  const cutSelectedEntities = useCanvasEntityStore((s) => s.cutSelected);
  const pasteEntities = useCanvasEntityStore((s) => s.paste);
  const bringToFront = useCanvasEntityStore((s) => s.bringToFront);
  const sendToBack = useCanvasEntityStore((s) => s.sendToBack);
  const lockSelectedEntities = useCanvasEntityStore((s) => s.lockSelected);
  const unlockSelectedEntities = useCanvasEntityStore((s) => s.unlockSelected);
  const hideSelectedEntities = useCanvasEntityStore((s) => s.hideSelected);
  const showSelectedEntities = useCanvasEntityStore((s) => s.showSelected);
  const deselectAllEntities = useCanvasEntityStore((s) => s.deselectAll);

  // Clipboard store (for widgets)
  const clipboard = useClipboardStore((s) => s.clipboard);
  // Defensive check for undefined clipboard
  const hasClipboard = clipboard != null && clipboard.widgets?.length > 0;
  const clipboardCount = clipboard?.widgets?.length || 0;
  const copyToClipboard = useClipboardStore((s) => s.copyToClipboard);
  const cutToClipboard = useClipboardStore((s) => s.cutToClipboard);
  const pasteFromClipboard = useClipboardStore((s) => s.pasteFromClipboard);

  // Sticker store
  const selectedStickerId = useStickerStore((s) => s.selectedStickerId);

  // Computed state
  const isEditMode = mode === 'edit';
  const hasWidgetSelection = selection.selectedIds.size > 0;
  const hasEntitySelection = entitySelection.selectedIds.size > 0;
  const hasSelection = hasWidgetSelection || hasEntitySelection || !!selectedStickerId;
  const selectionCount = selection.selectedIds.size + entitySelection.selectedIds.size + (selectedStickerId ? 1 : 0);
  const hasMultiSelection = selectionCount >= 2;

  // Check if entities are locked/hidden
  const allLocked = selectedEntities.length > 0 && selectedEntities.every((e) => e?.locked);
  const allHidden = selectedEntities.length > 0 && selectedEntities.every((e) => !e?.visible);

  // Get current shape type for icon display
  const currentShapeType = activeTool.shapeType || 'rectangle';
  const CurrentShapeIcon = SHAPE_CONFIGS.find((s) => s.type === currentShapeType)?.icon || Square;

  // Tool handlers
  const handleToolAction = useCallback((toolId: string, e?: React.MouseEvent | React.TouchEvent) => {
    switch (toolId) {
      case 'select':
        setActiveTool({ category: 'select' });
        break;
      case 'shape':
        if (activeTool.category === 'shape') {
          // Show shape submenu
          if (e) {
            const target = e.currentTarget as HTMLElement;
            const rect = target.getBoundingClientRect();
            setSubmenuPosition({ x: rect.left, y: rect.top - 200 });
          }
          setShowShapeSubmenu(true);
        } else {
          selectShapeTool(currentShapeType);
        }
        break;
      case 'text':
        setActiveTool({ category: 'text' });
        break;
      case 'button':
        setActiveTool({ category: 'button' });
        break;
      case 'image':
        setActiveTool({ category: 'image' });
        break;
      case 'cut':
        if (hasEntitySelection) cutSelectedEntities();
        if (hasWidgetSelection) {
          const widgets = useCanvasStore.getState().getSelectedWidgets();
          if (widgets.length > 0) {
            cutToClipboard({ widgets, stickers: [] }, canvasId || 'default');
          }
        }
        break;
      case 'copy':
        if (hasEntitySelection) copySelectedEntities();
        if (hasWidgetSelection) {
          const widgets = useCanvasStore.getState().getSelectedWidgets();
          if (widgets.length > 0) {
            copyToClipboard({ widgets, stickers: [] }, canvasId || 'default');
          }
        }
        break;
      case 'paste':
        pasteEntities({ x: 20, y: 20 });
        if (hasClipboard) {
          pasteFromClipboard(canvasId || 'default');
        }
        break;
      case 'delete':
        if (hasEntitySelection) deleteSelectedEntities();
        if (hasWidgetSelection) {
          // Widget deletion is handled via commands
          const ids = Array.from(selection.selectedIds);
          ids.forEach(id => useCanvasStore.getState().removeWidget(id));
        }
        break;
      case 'undo':
        undo();
        break;
      case 'redo':
        redo();
        break;
      case 'bringFront':
        if (selectedEntities.length === 1 && selectedEntities[0]) {
          bringToFront(selectedEntities[0].id);
        }
        break;
      case 'sendBack':
        if (selectedEntities.length === 1 && selectedEntities[0]) {
          sendToBack(selectedEntities[0].id);
        }
        break;
      case 'lock':
        if (allLocked) {
          unlockSelectedEntities();
        } else {
          lockSelectedEntities();
        }
        break;
      case 'visibility':
        if (allHidden) {
          showSelectedEntities();
        } else {
          hideSelectedEntities();
        }
        break;
      case 'fitView':
        fitToView();
        break;
      case 'zoomIn':
        zoomIn();
        break;
      case 'zoomOut':
        zoomOut();
        break;
      case 'fullscreen':
        toggleFullscreen();
        break;
      case 'layers':
        onOpenLayers?.();
        break;
      case 'align':
        // TODO: Show alignment submenu
        break;
    }
  }, [
    activeTool.category, currentShapeType, hasEntitySelection, hasWidgetSelection,
    hasClipboard, canvasId, selectedEntities, allLocked, allHidden, selection.selectedIds,
    setActiveTool, selectShapeTool, cutSelectedEntities, copySelectedEntities,
    pasteEntities, deleteSelectedEntities, undo, redo, bringToFront, sendToBack,
    lockSelectedEntities, unlockSelectedEntities, hideSelectedEntities, showSelectedEntities,
    fitToView, zoomIn, zoomOut, toggleFullscreen, onOpenLayers, copyToClipboard,
    cutToClipboard, pasteFromClipboard,
  ]);

  const handleShapeSelect = useCallback((shapeType: VectorShapeType) => {
    selectShapeTool(shapeType);
    setShowShapeSubmenu(false);
  }, [selectShapeTool]);

  const handleDeselect = useCallback(() => {
    deselectAll();
    deselectAllEntities();
  }, [deselectAll, deselectAllEntities]);

  // Get tool state for each tool
  const getToolState = useCallback((toolId: string) => {
    const isActive = (() => {
      switch (toolId) {
        case 'select': return activeTool.category === 'select';
        case 'shape': return activeTool.category === 'shape';
        case 'text': return activeTool.category === 'text';
        case 'button': return activeTool.category === 'button';
        case 'image': return activeTool.category === 'image';
        default: return false;
      }
    })();

    const isDisabled = (() => {
      const tool = [...CREATE_TOOLS, ...TRANSFORM_TOOLS, ...EDIT_TOOLS, ...VIEW_TOOLS]
        .find(t => t.id === toolId);
      if (!tool) return false;

      if (tool.requiresEditMode && !isEditMode) return true;
      if (tool.requiresSelection && !hasSelection) return true;
      if (tool.requiresMultiSelection && !hasMultiSelection) return true;
      if (toolId === 'undo' && !canUndo()) return true;
      if (toolId === 'redo' && !canRedo()) return true;
      if (toolId === 'paste' && !hasClipboard) return true;
      return false;
    })();

    return { isActive, isDisabled };
  }, [activeTool.category, isEditMode, hasSelection, hasMultiSelection, hasClipboard, canUndo, canRedo]);

  // Render tool pages
  const renderToolPage = useCallback((pageId: string, tools: typeof CREATE_TOOLS) => {
    return (
      <div className={styles.page} key={pageId}>
        {tools.map((tool) => {
          const { isActive, isDisabled } = getToolState(tool.id);

          // Special handling for shape icon
          const Icon = tool.id === 'shape' ? CurrentShapeIcon : tool.icon;

          // Special handling for lock/visibility icons
          const getIcon = () => {
            if (tool.id === 'lock') return allLocked ? Unlock : Lock;
            if (tool.id === 'visibility') return allHidden ? Eye : EyeOff;
            return Icon;
          };

          return (
            <ToolButton
              key={tool.id}
              icon={getIcon()}
              label={tool.label}
              active={isActive}
              disabled={isDisabled}
              hasSubmenu={tool.hasSubmenu}
              danger={tool.danger}
              badge={tool.id === 'paste' && hasClipboard ? clipboardCount : undefined}
              onTap={() => handleToolAction(tool.id)}
              onLongPress={tool.hasSubmenu ? () => handleToolAction(tool.id) : undefined}
            />
          );
        })}
      </div>
    );
  }, [getToolState, CurrentShapeIcon, allLocked, allHidden, hasClipboard, clipboardCount, handleToolAction]);

  // Calculate transform for swipe animation
  const pagesTransform = useMemo(() => {
    const baseOffset = -currentPage * 100;
    const dragOffset = isDragging ? (offset / (window.innerWidth || 375)) * 100 : 0;
    return `translateX(calc(${baseOffset}% + ${dragOffset}%))`;
  }, [currentPage, offset, isDragging]);

  return (
    <div className={styles.toolbar}>
      {/* Selection Actions Bar - shown when items selected */}
      {hasSelection && selectionCount > 0 && (
        <SelectionActionsBar
          selectionCount={selectionCount}
          onCut={() => handleToolAction('cut')}
          onCopy={() => handleToolAction('copy')}
          onDelete={() => handleToolAction('delete')}
          onDeselect={handleDeselect}
        />
      )}

      {/* Page Indicator */}
      <PageIndicator
        pageCount={TOOLBAR_PAGES.length}
        currentPage={currentPage}
        onPageSelect={goToPage}
      />

      {/* Swipeable Pages Container */}
      <div
        className={styles.pagesContainer}
        {...handlers}
      >
        <div
          className={styles.pagesWrapper}
          style={{
            transform: pagesTransform,
            transition: isDragging ? 'none' : 'transform 200ms ease-out',
          }}
        >
          {renderToolPage('create', CREATE_TOOLS)}
          {renderToolPage('transform', TRANSFORM_TOOLS)}
          {renderToolPage('edit', EDIT_TOOLS)}
          {renderToolPage('view', VIEW_TOOLS)}
        </div>
      </div>

      {/* Shape Submenu */}
      {showShapeSubmenu && (
        <>
          <div
            className={styles.submenuOverlay}
            onClick={() => setShowShapeSubmenu(false)}
          />
          <div
            className={styles.shapeSubmenu}
            style={{
              left: Math.max(16, Math.min(submenuPosition.x, window.innerWidth - 200)),
            }}
          >
            <div className={styles.submenuHeader}>Select Shape</div>
            <div className={styles.submenuGrid}>
              {SHAPE_CONFIGS.map(({ type, icon: Icon, label }) => (
                <button
                  key={type}
                  className={`${styles.submenuItem} ${currentShapeType === type ? styles.active : ''}`}
                  onClick={() => handleShapeSelect(type)}
                >
                  <Icon size={20} strokeWidth={1.5} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default MobileCanvasToolbar;
