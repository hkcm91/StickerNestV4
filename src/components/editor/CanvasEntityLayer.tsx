/**
 * StickerNest v2 - Canvas Entity Layer
 *
 * Renders all canvas entities (shapes, text, images) with selection and manipulation.
 * This component is meant to be rendered inside the Canvas transform container.
 */

import React, { useCallback, useState, useEffect, useMemo } from 'react';
import {
  useCanvasEntityStore,
  useCanvasEntitiesMap,
  useSelectedEntityIds,
} from '../../state/useCanvasEntityStore';
import { useToolStore } from '../../state/useToolStore';
import type { CanvasEntity } from '../../types/canvasEntity';
import {
  isCanvasVectorEntity,
  isCanvasTextEntity,
  isCanvasButtonEntity,
  isCanvasImageEntity,
} from '../../types/canvasEntity';
import {
  CanvasEntityWrapper,
  VectorShapeRenderer,
  TextEntityRenderer,
  ButtonEntityRenderer,
  ImageEntityRenderer,
  type ResizeHandle,
} from './entities';

// ============================================================================
// Types
// ============================================================================

interface CanvasEntityLayerProps {
  /** Whether we're in edit mode */
  isEditing: boolean;
  /** Viewport zoom level */
  zoom: number;
  /** Grid snap enabled */
  snapToGrid: boolean;
  /** Grid size in pixels */
  gridSize: number;
  /** Callback when entity drag starts */
  onEntityDragStart?: (entityId: string) => void;
  /** Callback when entity drag ends */
  onEntityDragEnd?: () => void;
}

interface DragState {
  entityId: string;
  startX: number;
  startY: number;
  startEntityX: number;
  startEntityY: number;
  initialPositions: Record<string, { x: number; y: number }>;
}

interface ResizeState {
  entityId: string;
  handle: ResizeHandle;
  startX: number;
  startY: number;
  startWidth: number;
  startHeight: number;
  startEntityX: number;
  startEntityY: number;
}

// ============================================================================
// Constants
// ============================================================================

const MIN_ENTITY_SIZE = 10;

// ============================================================================
// Component
// ============================================================================

export function CanvasEntityLayer({
  isEditing,
  zoom,
  snapToGrid,
  gridSize,
  onEntityDragStart,
  onEntityDragEnd,
}: CanvasEntityLayerProps) {
  const entitiesMap = useCanvasEntitiesMap();
  const selectedIds = useSelectedEntityIds();

  // Debug log entities on change
  useEffect(() => {
    console.log('[CanvasEntityLayer] Entities updated:', {
      count: entitiesMap.size,
      entityIds: Array.from(entitiesMap.keys()),
      isEditing,
    });
  }, [entitiesMap, isEditing]);

  // Derive sorted entities array with stable reference
  const entities = useMemo(
    () => Array.from(entitiesMap.values()).sort((a, b) => a.zIndex - b.zIndex),
    [entitiesMap]
  );
  const hoveredId = useCanvasEntityStore((s) => s.selection.hoveredId);

  const selectEntity = useCanvasEntityStore((s) => s.selectEntity);
  const deselectAll = useCanvasEntityStore((s) => s.deselectAll);
  const toggleSelection = useCanvasEntityStore((s) => s.toggleSelection);
  const updateEntity = useCanvasEntityStore((s) => s.updateEntity);
  const updateEntities = useCanvasEntityStore((s) => s.updateEntities);
  const setHoveredEntity = useCanvasEntityStore((s) => s.setHoveredEntity);

  const activeTool = useToolStore((s) => s.activeTool);

  const [dragState, setDragState] = useState<DragState | null>(null);
  const [resizeState, setResizeState] = useState<ResizeState | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);

  // Snap value to grid
  const snap = useCallback(
    (value: number) => {
      if (!snapToGrid) return value;
      return Math.round(value / gridSize) * gridSize;
    },
    [snapToGrid, gridSize]
  );

  // Get selected entities
  const selectedEntities = useMemo(
    () => entities.filter((e) => selectedIds.has(e.id)),
    [entities, selectedIds]
  );

  // ============================================================================
  // Entity Pointer Down Handler
  // ============================================================================

  const handleEntityPointerDown = useCallback(
    (e: React.PointerEvent, entity: CanvasEntity) => {
      console.log('[CanvasEntityLayer] Entity pointer down:', { entityId: entity.id, type: entity.type, isEditing, activeTool: activeTool.category });

      if (!isEditing) {
        console.log('[CanvasEntityLayer] ⚠️ Not in edit mode, ignoring click');
        return;
      }

      const isAlreadySelected = selectedIds.has(entity.id);

      // Allow dragging already-selected entities regardless of active tool
      // This lets users move their selection even when another tool is active
      // Only require select tool when clicking on an unselected entity
      if (!isAlreadySelected && activeTool.category !== 'select') {
        console.log('[CanvasEntityLayer] ⚠️ Entity not selected and tool is not "select", ignoring');
        return;
      }

      e.stopPropagation();
      e.preventDefault();

      // Capture pointer for reliable tracking across element boundaries
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);

      // Determine which entities will be dragged BEFORE changing selection
      // This ensures we drag the correct set of entities
      let targetIds: Set<string>;

      if (e.ctrlKey || e.metaKey) {
        // Ctrl/Cmd+click: toggle selection
        // If toggling off, don't include in drag; if toggling on, drag with existing selection
        toggleSelection(entity.id);
        if (selectedIds.has(entity.id)) {
          // Was selected, now deselected - don't start drag
          return;
        }
        // Was not selected, now selected - drag this plus existing selection
        targetIds = new Set(selectedIds);
        targetIds.add(entity.id);
      } else if (e.shiftKey) {
        // Shift+click: additive selection - drag all selected plus this one
        selectEntity(entity.id, true);
        targetIds = new Set(selectedIds);
        targetIds.add(entity.id);
      } else if (!isAlreadySelected) {
        // Normal click on unselected: replace selection - only drag this entity
        selectEntity(entity.id, false);
        targetIds = new Set([entity.id]);
      } else {
        // Already selected without modifier keys - drag all selected entities
        targetIds = new Set(selectedIds);
      }

      // Start drag
      const startX = e.clientX / zoom;
      const startY = e.clientY / zoom;

      // Build initial positions for all target entities
      const initialPositions: Record<string, { x: number; y: number }> = {};
      entities.forEach((ent) => {
        if (targetIds.has(ent.id) && !ent.locked) {
          initialPositions[ent.id] = { x: ent.x, y: ent.y };
        }
      });

      setDragState({
        entityId: entity.id,
        startX,
        startY,
        startEntityX: entity.x,
        startEntityY: entity.y,
        initialPositions,
      });

      onEntityDragStart?.(entity.id);
    },
    [isEditing, activeTool, selectEntity, toggleSelection, selectedIds, entities, zoom, onEntityDragStart]
  );

  // ============================================================================
  // Resize Pointer Down Handler
  // ============================================================================

  const handleResizePointerDown = useCallback(
    (e: React.PointerEvent, entity: CanvasEntity, handle: ResizeHandle) => {
      if (!isEditing) return;

      e.stopPropagation();
      e.preventDefault();

      // Capture pointer for reliable tracking
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);

      const startX = e.clientX / zoom;
      const startY = e.clientY / zoom;

      setResizeState({
        entityId: entity.id,
        handle,
        startX,
        startY,
        startWidth: entity.width,
        startHeight: entity.height,
        startEntityX: entity.x,
        startEntityY: entity.y,
      });
    },
    [isEditing, zoom]
  );

  // ============================================================================
  // Double Click Handler (for text editing)
  // ============================================================================

  const handleEntityDoubleClick = useCallback(
    (e: React.MouseEvent, entity: CanvasEntity) => {
      if (!isEditing) return;
      if (isCanvasTextEntity(entity)) {
        setEditingTextId(entity.id);
      }
    },
    [isEditing]
  );

  // ============================================================================
  // Pointer Move/Up Handler
  // ============================================================================

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const currentX = e.clientX / zoom;
      const currentY = e.clientY / zoom;

      // Handle dragging
      if (dragState) {
        const dx = currentX - dragState.startX;
        const dy = currentY - dragState.startY;

        // Build updates for all entities being dragged
        // Use initialPositions directly since it contains correct IDs
        const updates = Object.entries(dragState.initialPositions).map(([id, initialPos]) => {
          return {
            id,
            updates: {
              x: snap(initialPos.x + dx),
              y: snap(initialPos.y + dy),
            },
          };
        });

        if (updates.length > 0) {
          updateEntities(updates);
        }
        return;
      }

      // Handle resizing
      if (resizeState) {
        const dx = currentX - resizeState.startX;
        const dy = currentY - resizeState.startY;

        let newWidth = resizeState.startWidth;
        let newHeight = resizeState.startHeight;
        let newX = resizeState.startEntityX;
        let newY = resizeState.startEntityY;

        const handle = resizeState.handle;

        // Apply resize based on handle
        if (handle.includes('e')) {
          newWidth = Math.max(MIN_ENTITY_SIZE, resizeState.startWidth + dx);
        }
        if (handle.includes('w')) {
          const widthChange = Math.min(dx, resizeState.startWidth - MIN_ENTITY_SIZE);
          newWidth = resizeState.startWidth - widthChange;
          newX = resizeState.startEntityX + widthChange;
        }
        if (handle.includes('s')) {
          newHeight = Math.max(MIN_ENTITY_SIZE, resizeState.startHeight + dy);
        }
        if (handle.includes('n')) {
          const heightChange = Math.min(dy, resizeState.startHeight - MIN_ENTITY_SIZE);
          newHeight = resizeState.startHeight - heightChange;
          newY = resizeState.startEntityY + heightChange;
        }

        // Snap to grid
        newWidth = snap(newWidth);
        newHeight = snap(newHeight);
        newX = snap(newX);
        newY = snap(newY);

        updateEntity(resizeState.entityId, {
          width: newWidth,
          height: newHeight,
          x: newX,
          y: newY,
        });
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      // Release pointer capture if set
      if (e.target instanceof HTMLElement) {
        try {
          e.target.releasePointerCapture?.(e.pointerId);
        } catch {
          // Ignore - pointer capture may not have been set
        }
      }

      if (dragState) {
        onEntityDragEnd?.();
      }
      setDragState(null);
      setResizeState(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [
    dragState,
    resizeState,
    zoom,
    snap,
    updateEntity,
    updateEntities,
    onEntityDragEnd,
  ]);

  // ============================================================================
  // Render Entity Content
  // ============================================================================

  const renderEntityContent = useCallback(
    (entity: CanvasEntity) => {
      if (isCanvasVectorEntity(entity)) {
        return <VectorShapeRenderer entity={entity} />;
      }

      if (isCanvasTextEntity(entity)) {
        return (
          <TextEntityRenderer
            entity={entity}
            isEditing={editingTextId === entity.id}
            onStartEditing={() => setEditingTextId(entity.id)}
            onStopEditing={() => setEditingTextId(null)}
          />
        );
      }

      if (isCanvasImageEntity(entity)) {
        return <ImageEntityRenderer entity={entity} />;
      }

      if (isCanvasButtonEntity(entity)) {
        return <ButtonEntityRenderer entity={entity} isEditing={isEditing} />;
      }

      // Fallback for unknown types
      return (
        <div
          style={{
            width: '100%',
            height: '100%',
            background: 'var(--sn-bg-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--sn-text-muted)',
            fontSize: 12,
          }}
        >
          {entity.type}
        </div>
      );
    },
    [editingTextId]
  );

  // ============================================================================
  // Render
  // ============================================================================

  return (
    <div
      className="canvas-entity-layer"
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
      }}
    >
      {entities.map((entity) => (
        <CanvasEntityWrapper
          key={entity.id}
          entity={entity}
          isSelected={selectedIds.has(entity.id)}
          isHovered={hoveredId === entity.id}
          isEditing={isEditing}
          onPointerDown={handleEntityPointerDown}
          onResizePointerDown={handleResizePointerDown}
          onDoubleClick={handleEntityDoubleClick}
          onMouseEnter={(e) => setHoveredEntity(e.id)}
          onMouseLeave={() => setHoveredEntity(null)}
        >
          {renderEntityContent(entity)}
        </CanvasEntityWrapper>
      ))}
    </div>
  );
}

export default CanvasEntityLayer;
