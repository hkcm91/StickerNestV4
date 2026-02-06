/**
 * StickerNest v2 - Widget Wrapper Component
 * Clean, minimal container for widgets with drag, resize, crop support
 *
 * Supports two drag modes:
 * - Pointer drag (default): Internal canvas movement
 * - HTML5 drag (Alt+drag): External drop to other widgets like Storybook
 */

import React, { useRef, useState, useCallback, useEffect, memo } from 'react';
import { TouchHandle, RESIZE_HANDLES, type HandlePosition } from './TouchHandle';
import { WidgetToolbar } from './WidgetToolbar';
import { CropOverlay, type CropValues } from './CropOverlay';
import { WidgetEmbedPopover } from './WidgetEmbedPopover';
import { haptic } from '../../utils/haptics';
import { useTouchDevice } from '../../hooks/useResponsive';
import { useSelectionStore } from '../../state/useSelectionStore';
import { serializeWidgetForDrag, createDragImage } from '../utils/dragSerialize';
import type { WidgetInstance } from '../../types/domain';

/**
 * Custom comparison function to prevent unnecessary re-renders.
 * Compares widget properties that affect rendering, ignoring object reference changes.
 * This fixes flickering in fullscreen/preview mode where applyViewportLayout()
 * creates new widget objects on every render.
 */
function areWidgetPropsEqual(
  prevProps: WidgetWrapperProps,
  nextProps: WidgetWrapperProps
): boolean {
  const prev = prevProps.widget;
  const next = nextProps.widget;

  // Compare widget properties that affect rendering
  const widgetEqual =
    prev.id === next.id &&
    prev.position.x === next.position.x &&
    prev.position.y === next.position.y &&
    prev.width === next.width &&
    prev.height === next.height &&
    prev.rotation === next.rotation &&
    prev.zIndex === next.zIndex &&
    prev.visible === next.visible &&
    prev.locked === next.locked &&
    prev.opacity === next.opacity &&
    prev.flipX === next.flipX &&
    prev.flipY === next.flipY &&
    prev.resizeMode === next.resizeMode &&
    prev.contentSize?.width === next.contentSize?.width &&
    prev.contentSize?.height === next.contentSize?.height &&
    prev.crop?.top === next.crop?.top &&
    prev.crop?.right === next.crop?.right &&
    prev.crop?.bottom === next.crop?.bottom &&
    prev.crop?.left === next.crop?.left;

  // Compare other props
  const otherPropsEqual =
    prevProps.isSelected === nextProps.isSelected &&
    prevProps.isEditMode === nextProps.isEditMode &&
    prevProps.accentColor === nextProps.accentColor;

  // For children, we only trigger re-render if widget props changed
  // The children comparison is handled by React's reconciliation
  return widgetEqual && otherPropsEqual;
}

export interface WidgetWrapperProps {
  widget: WidgetInstance;
  isSelected: boolean;
  isEditMode: boolean;
  accentColor: string;
  canvasSlug?: string;
  onSelect: (id: string, additive: boolean) => void;
  onDragStart: (id: string, e: React.PointerEvent) => void;
  onDragMove: (e: React.PointerEvent) => void;
  onDragEnd: (e: React.PointerEvent) => void;
  onResizeStart: (id: string, handle: string, e: React.PointerEvent) => void;
  onDelete: (id: string) => void;
  onUpdateWidget?: (id: string, updates: Partial<WidgetInstance>) => void;
  onClose?: (id: string) => void;
  onDock?: (id: string) => void;
  children: React.ReactNode;
}

export const WidgetWrapper = memo(function WidgetWrapper({
  widget,
  isSelected,
  isEditMode,
  accentColor,
  canvasSlug,
  onSelect,
  onDragStart,
  onDragMove,
  onDragEnd,
  onResizeStart,
  onDelete,
  onUpdateWidget,
  onClose,
  children,
}: WidgetWrapperProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isCropMode, setIsCropMode] = useState(false);
  const [isCropping, setIsCropping] = useState(false);
  const [isExternalDragging, setIsExternalDragging] = useState(false);
  const [showEmbedPopover, setShowEmbedPopover] = useState(false);
  const [embedPopoverPosition, setEmbedPopoverPosition] = useState({ x: 0, y: 0 });

  // VR controller detection for enhanced interaction
  const { hasVRController } = useTouchDevice();

  // Active editing state from selection store (double-click enters edit mode)
  const activeEditId = useSelectionStore(state => state.activeEditId);
  const startEditing = useSelectionStore(state => state.startEditing);
  const stopEditing = useSelectionStore(state => state.stopEditing);
  const isActivelyEditing = activeEditId === widget.id;

  // Refs for drag state
  const isDraggingRef = useRef(false);
  const isResizingRef = useRef(false);
  const lastClickTimeRef = useRef(0);
  // Ref to coordinate between pointerDown and mouseDown when entering edit mode
  const enteringEditRef = useRef(false);

  // Crop values (percentages 0-100 from each edge)
  const crop: CropValues = widget.crop || { top: 0, right: 0, bottom: 0, left: 0 };
  const hasCrop = crop.top > 0 || crop.right > 0 || crop.bottom > 0 || crop.left > 0;
  const resizeMode = widget.resizeMode === 'crop' ? 'layout' : widget.resizeMode || 'proportional';
  const isLayoutResize = resizeMode === 'layout';
  const clipPathValue = hasCrop
    ? `inset(${crop.top}% ${crop.right}% ${crop.bottom}% ${crop.left}%)`
    : undefined;

  // Content scaling - use uniform scale to maintain aspect ratio (contain behavior)
  const contentSize = widget.contentSize || { width: widget.width, height: widget.height };
  const scaleX = contentSize.width > 0 ? widget.width / contentSize.width : 1;
  const scaleY = contentSize.height > 0 ? widget.height / contentSize.height : 1;
  const uniformScale = Math.min(scaleX, scaleY);
  const scaleValue = isLayoutResize ? 1 : uniformScale;
  // Calculate centering offsets for letterboxing
  const scaledWidth = contentSize.width * scaleValue;
  const scaledHeight = contentSize.height * scaleValue;
  const offsetX = (widget.width - scaledWidth) / 2;
  const offsetY = (widget.height - scaledHeight) / 2;
  const contentTransform = isLayoutResize
    ? undefined
    : `translate(${offsetX}px, ${offsetY}px) scale(${scaleValue})`;

  // DEBUG: Log widget sizing info when selected
  if (isSelected) {
    console.log(`[WidgetWrapper DEBUG] ${widget.name || widget.widgetDefId}:`, {
      frameSize: { w: widget.width, h: widget.height },
      contentSize: widget.contentSize,
      effectiveContentSize: contentSize,
      uniformScale,
      scaledSize: { w: scaledWidth, h: scaledHeight },
      offset: { x: offsetX, y: offsetY },
      resizeMode,
      isLayoutResize,
    });
  }

  // Crop drag state
  const cropStateRef = useRef<{
    edge: 'top' | 'right' | 'bottom' | 'left';
    startValue: number;
    startMouse: { x: number; y: number };
  } | null>(null);

  // Toolbar handlers
  const handleToggleCropMode = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    haptic('select');
    setIsCropMode(!isCropMode);
  }, [isCropMode]);

  const handleResetCrop = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    haptic('select');
    onUpdateWidget?.(widget.id, { crop: { top: 0, right: 0, bottom: 0, left: 0 } });
    setIsCropMode(false);
  }, [widget.id, onUpdateWidget]);

  const handleRotate90Click = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    haptic('select');
    const newRotation = ((widget.rotation || 0) + 90) % 360;
    onUpdateWidget?.(widget.id, { rotation: newRotation });
  }, [widget.id, widget.rotation, onUpdateWidget]);

  const handleToggleResizeMode = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    haptic('select');
    const nextMode = resizeMode === 'layout' ? 'proportional' : 'layout';
    onUpdateWidget?.(widget.id, { resizeMode: nextMode });
  }, [resizeMode, widget.id, onUpdateWidget]);

  const handleLockToggle = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    haptic('select');
    onUpdateWidget?.(widget.id, { locked: !widget.locked });
  }, [widget.id, widget.locked, onUpdateWidget]);

  const handleDeleteClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    haptic('warning');
    onDelete(widget.id);
  }, [widget.id, onDelete]);

  const handleEmbedClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    haptic('select');
    // Position the popover near the click
    setEmbedPopoverPosition({ x: e.clientX, y: e.clientY });
    setShowEmbedPopover(true);
  }, []);

  const handleCloseEmbedPopover = useCallback(() => {
    setShowEmbedPopover(false);
  }, []);

  // Double-click handler for entering widget edit mode (Figma pattern)
  const handleDoubleClick = useCallback((e: React.MouseEvent) => {
    if (!isEditMode || widget.locked) return;
    const target = e.target as HTMLElement;
    if (target.dataset.resizeHandle || target.dataset.cropHandle || target.tagName === 'BUTTON') return;

    e.preventDefault();
    e.stopPropagation();
    haptic('select');

    // Enter active editing mode - widget content becomes interactive
    startEditing(widget.id);
  }, [isEditMode, widget.id, widget.locked, startEditing]);

  // Mouse/pointer handlers
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (!isEditMode) return;
    const target = e.target as HTMLElement;
    if (target.dataset.resizeHandle || target.dataset.cropHandle || target.tagName === 'BUTTON') return;

    // If actively editing, don't block pointer events - let content handle them
    if (isActivelyEditing) return;

    // If we just entered edit mode via handlePointerDown, skip drag setup
    // to let content handle the mousedown event (e.g., tile painting)
    if (enteringEditRef.current) {
      enteringEditRef.current = false;
      return;
    }

    e.preventDefault();
    e.stopPropagation();
    haptic('select');

    // Only change selection if widget not already selected or modifier keys held
    // This preserves multi-selection when starting a drag
    const hasModifier = e.shiftKey || e.ctrlKey || e.metaKey;
    if (!isSelected || hasModifier) {
      onSelect(widget.id, hasModifier);
    }

    if (!widget.locked) {
      isDraggingRef.current = true;
      setIsDragging(true);
    }
  }, [isEditMode, widget.id, widget.locked, isSelected, onSelect, isActivelyEditing]);

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    if (!isEditMode) return;
    const target = e.target as HTMLElement;
    if (target.dataset.resizeHandle || target.dataset.cropHandle || target.tagName === 'BUTTON') return;

    // If actively editing, allow content to handle the pointer event
    if (isActivelyEditing) {
      // Don't prevent default or stop propagation - let content receive the event
      return;
    }

    // If widget is already selected and not locked, enter edit mode on the next click.
    // This lets content (e.g., TileMapRenderer, canvas editors) receive events
    // immediately without requiring a double-click.
    // Don't preventDefault/stopPropagation so the corresponding mousedown
    // reaches the widget content (e.g., tile painting).
    const hasModifier = e.shiftKey || e.ctrlKey || e.metaKey;
    if (isSelected && !widget.locked && !hasModifier) {
      startEditing(widget.id);
      enteringEditRef.current = true;
      return;
    }

    e.preventDefault();
    e.stopPropagation();
    haptic('select');

    // Only change selection if:
    // 1. Widget is not already selected (need to select it)
    // 2. Or modifier keys are held (adding/removing from selection)
    // This preserves multi-selection when starting a drag on a selected widget
    if (!isSelected || hasModifier) {
      onSelect(widget.id, hasModifier);
    }

    if (!widget.locked) {
      isDraggingRef.current = true;
      setIsDragging(true);
      onDragStart(widget.id, e);
      containerRef.current?.setPointerCapture(e.pointerId);
    }
  }, [isEditMode, widget.id, widget.locked, isSelected, onDragStart, onSelect, isActivelyEditing, startEditing]);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (isDraggingRef.current || isResizingRef.current) {
      onDragMove(e);
    }
  }, [onDragMove]);

  const handlePointerUp = useCallback((e: React.PointerEvent) => {
    if (isDraggingRef.current || isResizingRef.current) {
      onDragEnd(e);
      isDraggingRef.current = false;
      isResizingRef.current = false;
      setIsDragging(false);
      setIsResizing(false);
      containerRef.current?.releasePointerCapture(e.pointerId);
    }
  }, [onDragEnd]);

  const handleResizeStart = useCallback((handle: HandlePosition, e: React.PointerEvent) => {
    if (!isEditMode || widget.locked) return;
    e.preventDefault();
    e.stopPropagation();
    haptic('dragStart');
    onResizeStart(widget.id, handle, e);
    isResizingRef.current = true;
    setIsResizing(true);
  }, [isEditMode, widget.id, widget.locked, onResizeStart]);

  // Crop handlers
  const handleCropStart = useCallback((edge: 'top' | 'right' | 'bottom' | 'left', e: React.PointerEvent) => {
    if (!isEditMode || widget.locked) return;
    e.preventDefault();
    e.stopPropagation();
    haptic('dragStart');
    cropStateRef.current = {
      edge,
      startValue: crop[edge],
      startMouse: { x: e.clientX, y: e.clientY },
    };
    setIsCropping(true);
  }, [isEditMode, widget.locked, crop]);

  // Document-level crop move/end handlers
  useEffect(() => {
    if (!isCropping || !cropStateRef.current) return;

    const handleDocumentMove = (e: PointerEvent) => {
      if (!cropStateRef.current || !containerRef.current) return;
      const { edge, startValue, startMouse } = cropStateRef.current;

      const rect = containerRef.current.getBoundingClientRect();
      const dx = e.clientX - startMouse.x;
      const dy = e.clientY - startMouse.y;

      let deltaPercent = 0;
      switch (edge) {
        case 'top': deltaPercent = (dy / rect.height) * 100; break;
        case 'bottom': deltaPercent = (-dy / rect.height) * 100; break;
        case 'left': deltaPercent = (dx / rect.width) * 100; break;
        case 'right': deltaPercent = (-dx / rect.width) * 100; break;
      }

      const currentCrop = widget.crop || { top: 0, right: 0, bottom: 0, left: 0 };
      const oppositeEdge = edge === 'top' ? 'bottom' : edge === 'bottom' ? 'top' : edge === 'left' ? 'right' : 'left';
      const maxCrop = 90 - currentCrop[oppositeEdge];
      const newValue = Math.max(0, Math.min(maxCrop, startValue + deltaPercent));

      onUpdateWidget?.(widget.id, { crop: { ...currentCrop, [edge]: newValue } });
    };

    const handleDocumentUp = () => {
      cropStateRef.current = null;
      setIsCropping(false);
    };

    document.addEventListener('pointermove', handleDocumentMove);
    document.addEventListener('pointerup', handleDocumentUp);
    document.addEventListener('pointercancel', handleDocumentUp);

    return () => {
      document.removeEventListener('pointermove', handleDocumentMove);
      document.removeEventListener('pointerup', handleDocumentUp);
      document.removeEventListener('pointercancel', handleDocumentUp);
    };
  }, [isCropping, widget.id, widget.crop, onUpdateWidget]);

  const handleCloseClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    haptic('select');
    onClose?.(widget.id);
  }, [widget.id, onClose]);

  // Hover handlers with VR haptic feedback
  const handleHoverEnter = useCallback(() => {
    setIsHovered(true);
    if (hasVRController && isEditMode && !widget.locked) {
      haptic('select');
    }
  }, [hasVRController, isEditMode, widget.locked]);

  const handleHoverLeave = useCallback(() => {
    setIsHovered(false);
  }, []);

  // HTML5 Drag handlers for external drop targets (Alt+drag to use)
  // This enables dragging widgets to other widgets like Storybook
  const handleHtml5DragStart = useCallback((e: React.DragEvent) => {
    if (!isEditMode || widget.locked) {
      e.preventDefault();
      return;
    }

    // Only enable external drag when Alt key is held
    if (!e.altKey) {
      e.preventDefault();
      return;
    }

    e.stopPropagation();
    haptic('dragStart');
    setIsExternalDragging(true);

    // Serialize widget data for external drop targets
    serializeWidgetForDrag(e.dataTransfer, widget);

    // Create and set custom drag image
    const dragImage = createDragImage(widget, 0.4);
    e.dataTransfer.setDragImage(dragImage, dragImage.offsetWidth / 2, dragImage.offsetHeight / 2);
  }, [isEditMode, widget]);

  const handleHtml5DragEnd = useCallback((e: React.DragEvent) => {
    setIsExternalDragging(false);
    haptic('select');
  }, []);

  // Escape key exits active editing mode
  useEffect(() => {
    if (!isActivelyEditing) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        stopEditing();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isActivelyEditing, stopEditing]);

  // Click outside exits active editing mode
  useEffect(() => {
    if (!isActivelyEditing) return;

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      // Check if click is outside this widget
      if (!containerRef.current?.contains(target)) {
        stopEditing();
      }
    };

    // Use capture phase to catch clicks before they propagate
    document.addEventListener('mousedown', handleClickOutside, true);
    return () => document.removeEventListener('mousedown', handleClickOutside, true);
  }, [isActivelyEditing, stopEditing]);

  // Don't render if hidden
  if (widget.visible === false) return null;

  const showHoverState = isHovered && isEditMode && !isSelected && !widget.locked;
  const showSelectedState = isSelected && isEditMode;

  // Styles - use box-shadow instead of outline for selection (clips properly)
  // Enhanced for VR controllers with thicker borders and glow effects
  const getBoxShadow = (): string | undefined => {
    if (showSelectedState) {
      // Selection border + glow + drop shadow (VR gets thicker/glowier)
      return hasVRController
        ? `0 0 0 3px ${accentColor}, 0 0 0 8px ${accentColor}33, 0 0 20px ${accentColor}40, 0 4px 16px rgba(0,0,0,0.3)`
        : `0 0 0 2px ${accentColor}, 0 0 0 6px ${accentColor}22, 0 4px 12px rgba(0,0,0,0.2)`;
    }
    if (showHoverState) {
      // Hover border + drop shadow
      return hasVRController
        ? `0 0 0 3px ${accentColor}88, 0 0 0 6px ${accentColor}22, 0 0 12px ${accentColor}30, 0 4px 12px rgba(0,0,0,0.2)`
        : `0 0 0 2px ${accentColor}66, 0 2px 8px rgba(0,0,0,0.15)`;
    }
    return undefined;
  };

  return (
    <div
      ref={containerRef}
      data-widget-id={widget.id}
      data-interactive="true"
      style={{
        position: 'absolute',
        left: widget.position.x,
        top: widget.position.y,
        width: widget.width,
        height: widget.height,
        transform: [
          widget.rotation ? `rotate(${widget.rotation}deg)` : '',
          widget.flipX ? 'scaleX(-1)' : '',
          widget.flipY ? 'scaleY(-1)' : '',
        ].filter(Boolean).join(' ') || undefined,
        zIndex: isSelected ? (widget.zIndex || 0) + 1000 : widget.zIndex || 0,
        opacity: widget.opacity ?? 1,
        boxShadow: getBoxShadow(),
        borderRadius: 8,
        cursor: isDragging ? 'grabbing' : isResizing ? 'nwse-resize' : isEditMode && !widget.locked ? 'grab' : 'default',
        transition: isDragging || isResizing ? 'none' : 'box-shadow 0.15s ease',
        pointerEvents: 'auto',
        touchAction: 'none',
      }}
      onMouseDown={handleMouseDown}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onMouseEnter={handleHoverEnter}
      onMouseLeave={handleHoverLeave}
      onPointerEnter={handleHoverEnter}
      onPointerLeave={handleHoverLeave}
      onDoubleClick={handleDoubleClick}
      // HTML5 drag for external drop targets (Alt+drag)
      draggable={isEditMode && !widget.locked}
      onDragStart={handleHtml5DragStart}
      onDragEnd={handleHtml5DragEnd}
    >
      {/* Edit mode overlay for drag handling (hidden when actively editing) */}
      {isEditMode && !widget.locked && !isActivelyEditing && (
        <div
          data-edit-overlay="true"
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 1,
            cursor: isDragging ? 'grabbing' : 'grab',
            backgroundColor: showHoverState ? `${accentColor}08` : 'transparent',
            borderRadius: 6,
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Active editing indicator - blue glow when content is interactive */}
      {isActivelyEditing && (
        <div
          style={{
            position: 'absolute',
            inset: -4,
            border: `2px dashed ${accentColor}`,
            borderRadius: 10,
            pointerEvents: 'none',
            animation: 'pulse 2s infinite',
          }}
        />
      )}

      {/* Widget content with crop applied */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          overflow: isLayoutResize ? 'auto' : 'hidden',
          borderRadius: 6,
          // Content is interactive when:
          // 1. Not in edit mode (view mode)
          // 2. Actively editing (entered edit mode)
          // 3. Selected in edit mode (allows click-to-edit for interactive widgets)
          pointerEvents: (!isEditMode || isActivelyEditing || isSelected) ? 'auto' : 'none',
            clipPath: clipPathValue,
            WebkitClipPath: clipPathValue,
          }}
        >
        <div
          style={isLayoutResize
            ? {
                minWidth: '100%',
                minHeight: '100%',
              }
            : {
                width: contentSize.width,
                height: contentSize.height,
                transform: contentTransform,
                transformOrigin: '0 0',
              }}
        >
          {children}
        </div>
      </div>

      {/* Crop handles */}
      {isCropMode && showSelectedState && !widget.locked && (
        <CropOverlay
          crop={crop}
          accentColor={accentColor}
          onCropStart={handleCropStart}
        />
      )}

      {/* Resize handles */}
      {isEditMode && isSelected && !widget.locked && RESIZE_HANDLES.map(handle => (
        <TouchHandle
          key={handle}
          position={handle}
          accentColor={accentColor}
          onDragStart={(e) => handleResizeStart(handle, e)}
          onDragMove={handlePointerMove}
          onDragEnd={handlePointerUp}
        />
      ))}

      {/* Toolbar */}
      {isEditMode && isSelected && (
        <WidgetToolbar
          isLocked={widget.locked || false}
          isCropMode={isCropMode}
          hasCrop={hasCrop}
          hasVRController={hasVRController}
          accentColor={accentColor}
          resizeMode={resizeMode}
          onRotate={handleRotate90Click}
          onToggleResizeMode={handleToggleResizeMode}
          onToggleCrop={handleToggleCropMode}
          onResetCrop={handleResetCrop}
          onToggleLock={handleLockToggle}
          onDelete={handleDeleteClick}
          onEmbed={handleEmbedClick}
        />
      )}

      {/* Embed Popover */}
      {showEmbedPopover && (
        <WidgetEmbedPopover
          widget={widget}
          canvasId={widget.canvasId}
          canvasSlug={canvasSlug}
          position={embedPopoverPosition}
          onClose={handleCloseEmbedPopover}
        />
      )}

      {/* Lock indicator */}
      {widget.locked && (
        <div
          style={{
            position: 'absolute',
            top: 4,
            right: 4,
            fontSize: 12,
            background: 'rgba(0,0,0,0.6)',
            borderRadius: 4,
            padding: '2px 6px',
          }}
        >
          🔒
        </div>
      )}

      {/* Hover tooltip */}
      {isEditMode && showHoverState && (
        <div
          style={{
            position: 'absolute',
            top: -28,
            left: '50%',
            transform: 'translateX(-50%)',
            padding: '4px 10px',
            background: 'rgba(15, 15, 25, 0.95)',
            border: `1px solid ${accentColor}44`,
            borderRadius: 6,
            color: '#e2e8f0',
            fontSize: 11,
            fontWeight: 500,
            whiteSpace: 'nowrap',
            pointerEvents: 'none',
            backdropFilter: 'blur(8px)',
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.3)',
            zIndex: 100,
          }}
        >
          {widget.name || widget.widgetDefId?.split('.').pop() || 'Widget'}
        </div>
      )}

      {/* Close button for view mode */}
      {!isEditMode && onClose && (
        <button
          onClick={handleCloseClick}
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            position: 'absolute',
            top: 8,
            right: 8,
            width: 28,
            height: 28,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: isHovered ? 'rgba(30, 30, 40, 0.9)' : 'transparent',
            border: isHovered ? '1px solid rgba(255, 255, 255, 0.3)' : '1px solid transparent',
            borderRadius: 6,
            color: '#fff',
            fontSize: 18,
            fontWeight: 'bold',
            cursor: 'pointer',
            backdropFilter: isHovered ? 'blur(4px)' : 'none',
            transition: 'all 0.2s ease',
            opacity: isHovered ? 1 : 0,
            zIndex: 10,
          }}
          aria-label="Close widget"
        >
          ×
        </button>
      )}
    </div>
  );
}, areWidgetPropsEqual);

export default WidgetWrapper;
