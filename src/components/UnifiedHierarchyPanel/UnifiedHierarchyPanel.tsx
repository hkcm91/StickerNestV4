/**
 * StickerNest v4 - Unified Hierarchy Panel
 *
 * Single unified panel that shows ALL canvas items:
 * - Widgets (from useCanvasStore)
 * - Canvas Entities (vectors, text, images, 3D from useCanvasEntityStore)
 * - GameObjects (from useGameObjectStore)
 *
 * Features:
 * - Toggle between "Tree View" (hierarchy) and "Flat View" (z-index layers)
 * - Type filtering (All, Widgets, Shapes, Text, Images, 3D)
 * - Drag-drop reparenting in tree view
 * - Lock/visibility controls
 * - Selection sync with canvas
 */

import React, { useState, useRef, useCallback, useMemo } from 'react';
import { useCanvasStore } from '../../state/useCanvasStore';
import { useCanvasEntityStore } from '../../state/useCanvasEntityStore';
import { useGameObjectStore } from '../../state/useGameObjectStore';
import { useTransformStore } from '../../state/useTransformStore';
import { SNIcon } from '../../shared-ui/SNIcon';
import { SNIconButton } from '../../shared-ui/SNIconButton';
import type { WidgetInstance } from '../../types/domain';
import type { CanvasEntity, CanvasEntityType } from '../../types/canvasEntity';
import type { IGameObject } from '../../types/gameObject';
import { useViewport, useTouchDevice, useSafeArea, useScrollLock } from '../../hooks/useResponsive';

// ============================================================================
// TYPES
// ============================================================================

/** View modes for the hierarchy panel */
export type HierarchyViewMode = 'tree' | 'flat';

/** Type of hierarchy item */
export type HierarchyItemType =
  | 'gameobject'
  | 'widget'
  | 'vector'
  | 'text'
  | 'image'
  | 'object3d'
  | 'lottie'
  | 'gif'
  | 'audio'
  | 'video'
  | 'button'
  | 'group';

/** Filter options */
export type HierarchyFilter = 'all' | HierarchyItemType;

/** Unified hierarchy item */
export interface HierarchyItem {
  id: string;
  type: HierarchyItemType;
  name: string;
  zIndex: number;
  locked: boolean;
  visible: boolean;
  depth: number;
  parentId: string | null;
  children?: HierarchyItem[];
  /** Original data reference */
  data: {
    gameObject?: IGameObject;
    widget?: WidgetInstance;
    entity?: CanvasEntity;
  };
}

export interface UnifiedHierarchyPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

// ============================================================================
// ICON MAPPING
// ============================================================================

const typeIcons: Record<HierarchyItemType, string> = {
  gameobject: 'widget',
  widget: 'sticker',
  vector: 'shapes',
  text: 'text',
  image: 'image',
  object3d: 'package',
  lottie: 'play',
  gif: 'images',
  audio: 'music',
  video: 'video',
  button: 'square',
  group: 'folder',
};

const typeColors: Record<HierarchyItemType, string> = {
  gameobject: 'var(--sn-accent-primary)',
  widget: 'var(--sn-rainbow-blue)',
  vector: 'var(--sn-rainbow-purple)',
  text: 'var(--sn-rainbow-cyan)',
  image: 'var(--sn-rainbow-green)',
  object3d: 'var(--sn-rainbow-orange)',
  lottie: 'var(--sn-rainbow-pink)',
  gif: 'var(--sn-rainbow-yellow)',
  audio: 'var(--sn-rainbow-violet)',
  video: 'var(--sn-rainbow-red)',
  button: 'var(--sn-accent-secondary)',
  group: 'var(--sn-rainbow-orange)',
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

const getWidgetDisplayName = (widget: WidgetInstance): string => {
  if (widget.name) return widget.name;
  const parts = widget.widgetDefId.split('/');
  return parts[parts.length - 1] || widget.id.slice(0, 8);
};

const getEntityHierarchyType = (entity: CanvasEntity): HierarchyItemType => {
  switch (entity.type) {
    case 'vector':
      return 'vector';
    case 'text':
      return 'text';
    case 'image':
      return 'image';
    case 'button':
      return 'button';
    case 'object3d':
      return 'object3d';
    default:
      return 'widget';
  }
};

// ============================================================================
// COMPONENT
// ============================================================================

export const UnifiedHierarchyPanel: React.FC<UnifiedHierarchyPanelProps> = ({
  isOpen,
  onClose,
}) => {
  // View mode state
  const [viewMode, setViewMode] = useState<HierarchyViewMode>('tree');
  const [filter, setFilter] = useState<HierarchyFilter>('all');
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  const [editingName, setEditingName] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [draggedItem, setDraggedItem] = useState<string | null>(null);
  const [dragOverItem, setDragOverItem] = useState<string | null>(null);
  const [dropPosition, setDropPosition] = useState<'before' | 'inside' | 'after' | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Responsive hooks
  const { isMobile, isTablet } = useViewport();
  const touch = useTouchDevice();
  const safeArea = useSafeArea();
  const useMobileLayout = isMobile || isTablet;

  useScrollLock(isOpen && useMobileLayout);

  // === STORE ACCESS ===

  // Widgets
  const widgetCount = useCanvasStore((s) => s?.widgets?.size ?? 0);
  const widgetSelection = useCanvasStore((s) => s?.selection);
  const {
    toggleLock: toggleWidgetLock,
    toggleVisibility: toggleWidgetVisibility,
    select: selectWidget,
    selectMultiple: selectMultipleWidgets,
    updateWidget,
    removeWidget,
    bringToFront,
    sendToBack,
  } = useCanvasStore();

  // Canvas entities
  const entityCount = useCanvasEntityStore((s) => s?.entities?.size ?? 0);
  const entitySelection = useCanvasEntityStore((s) => s?.selection?.selectedIds);
  const {
    select: selectEntity,
    selectMultiple: selectMultipleEntities,
    updateEntity,
    deleteEntity,
    toggleLocked: toggleEntityLocked,
    toggleVisible: toggleEntityVisible,
    bringToFront: bringEntityToFront,
    sendToBack: sendEntityToBack,
  } = useCanvasEntityStore();

  // GameObjects
  const gameObjectIds = useGameObjectStore((s) => s.gameObjectIds);
  const gameObjectSelection = useGameObjectStore((s) => s.selectedIds);
  const {
    get: getGameObject,
    destroy: destroyGameObject,
    select: selectGameObject,
  } = useGameObjectStore();

  // Transform hierarchy - use selectors to avoid re-renders on every store state change
  const transformVersion = useTransformStore(state => state.version);
  const setParent = useTransformStore(state => state.setParent);
  const getChildrenFromStore = useTransformStore(state => state.getChildren);

  // === BUILD HIERARCHY ===

  const buildHierarchy = useCallback((): HierarchyItem[] => {
    const items: HierarchyItem[] = [];
    const processedIds = new Set<string>();

    // Get data from stores
    const widgetsMap = useCanvasStore.getState()?.widgets ?? new Map();
    const entitiesMap = useCanvasEntityStore.getState()?.entities ?? new Map();
    const gameObjectStore = useGameObjectStore.getState();

    // Debug log
    console.log('[UnifiedHierarchyPanel] Building hierarchy:', {
      widgetCount: widgetsMap.size,
      entityCount: entitiesMap.size,
      gameObjectCount: gameObjectStore.getAll().length,
    });

    // Helper to get children from TransformService
    const getChildren = (id: string): string[] => {
      return getChildrenFromStore(id);
    };

    // === BUILD WIDGETS ===
    const buildWidgetItem = (widget: WidgetInstance, depth: number): HierarchyItem => {
      processedIds.add(widget.id);
      const childIds = getChildren(widget.id);
      const childItems: HierarchyItem[] = [];

      childIds.forEach((childId) => {
        const childWidget = widgetsMap.get(childId);
        if (childWidget && !processedIds.has(childId)) {
          childItems.push(buildWidgetItem(childWidget, depth + 1));
        }
      });

      childItems.sort((a, b) => b.zIndex - a.zIndex);

      return {
        id: widget.id,
        type: 'widget',
        name: widget.name || getWidgetDisplayName(widget),
        zIndex: widget.zIndex,
        locked: widget.locked ?? false,
        visible: widget.visible !== false,
        depth,
        parentId: widget.parentId ?? null,
        children: childItems.length > 0 ? childItems : undefined,
        data: { widget },
      };
    };

    // === BUILD GAMEOBJECTS ===
    const buildGameObjectItem = (go: IGameObject, depth: number): HierarchyItem => {
      processedIds.add(go.id);
      const childItems: HierarchyItem[] = [];

      go.childIds.forEach((childId) => {
        const child = gameObjectStore.get(childId);
        if (child && !processedIds.has(childId)) {
          childItems.push(buildGameObjectItem(child, depth + 1));
        }
      });

      childItems.sort((a, b) => (b.data.gameObject?.layer ?? 0) - (a.data.gameObject?.layer ?? 0));

      // Determine type based on components
      let itemType: HierarchyItemType = 'gameobject';
      const components = go.components;
      if (components.some((c) => c.type === 'vector')) itemType = 'vector';
      else if (components.some((c) => c.type === 'text-entity')) itemType = 'text';
      else if (components.some((c) => c.type === 'image')) itemType = 'image';
      else if (components.some((c) => c.type === 'object3d')) itemType = 'object3d';
      else if (components.some((c) => c.type === 'lottie')) itemType = 'lottie';
      else if (components.some((c) => c.type === 'audio')) itemType = 'audio';
      else if (components.some((c) => c.type === 'video')) itemType = 'video';
      else if (components.some((c) => c.type === 'button')) itemType = 'button';
      else if (components.some((c) => c.type === 'widget')) itemType = 'widget';

      return {
        id: go.id,
        type: itemType,
        name: go.name,
        zIndex: go.layer,
        locked: false,
        visible: go.enabled,
        depth,
        parentId: go.parentId,
        children: childItems.length > 0 ? childItems : undefined,
        data: { gameObject: go },
      };
    };

    // Process GameObjects (with hierarchy)
    const gameObjects = gameObjectStore.getAll();
    const rootGameObjects = gameObjects.filter((go) => go.parentId === null);
    rootGameObjects.forEach((go) => {
      if (!processedIds.has(go.id)) {
        items.push(buildGameObjectItem(go, 0));
      }
    });

    // Process Widgets (with hierarchy via TransformService)
    const widgets = Array.from(widgetsMap.values());
    widgets
      .filter((w) => !processedIds.has(w.id) && !w.parentId)
      .forEach((w) => {
        items.push(buildWidgetItem(w, 0));
      });

    // Process Canvas Entities (flat - no hierarchy support yet, but we include them!)
    const entities = Array.from(entitiesMap.values());
    entities.forEach((entity) => {
      if (!processedIds.has(entity.id)) {
        items.push({
          id: entity.id,
          type: getEntityHierarchyType(entity),
          name: entity.name,
          zIndex: entity.zIndex,
          locked: entity.locked,
          visible: entity.visible,
          depth: 0,
          parentId: null,
          data: { entity },
        });
      }
    });

    // Sort by zIndex (highest first)
    items.sort((a, b) => b.zIndex - a.zIndex);

    return items;
  }, [widgetCount, entityCount, gameObjectIds.length, transformVersion, getChildrenFromStore]);

  const allItems = useMemo(() => buildHierarchy(), [buildHierarchy]);

  // Flatten items for flat view
  const flattenItems = useCallback((items: HierarchyItem[]): HierarchyItem[] => {
    const flat: HierarchyItem[] = [];
    const flatten = (nodes: HierarchyItem[]) => {
      nodes.forEach((node) => {
        flat.push({ ...node, depth: 0, children: undefined });
        if (node.children) flatten(node.children);
      });
    };
    flatten(items);
    flat.sort((a, b) => b.zIndex - a.zIndex);
    return flat;
  }, []);

  // Get display items based on view mode
  const displayItems = useMemo(() => {
    const items = viewMode === 'tree' ? allItems : flattenItems(allItems);
    if (filter === 'all') return items;
    return items.filter((item) => item.type === filter);
  }, [allItems, viewMode, filter, flattenItems]);

  // === EVENT HANDLERS ===

  const isItemSelected = (item: HierarchyItem): boolean => {
    if (item.data.gameObject) {
      return gameObjectSelection.has(item.id);
    }
    if (item.data.widget) {
      return widgetSelection?.selectedIds?.has(item.id) ?? false;
    }
    if (item.data.entity) {
      return entitySelection?.has(item.id) ?? false;
    }
    return false;
  };

  const handleItemClick = (item: HierarchyItem, e: React.MouseEvent) => {
    if (item.locked) return;

    const isMultiSelect = e.shiftKey || e.ctrlKey || e.metaKey;

    if (item.data.gameObject) {
      selectGameObject(item.id, isMultiSelect);
    } else if (item.data.widget) {
      if (isMultiSelect) {
        const currentIds = Array.from(widgetSelection?.selectedIds ?? []);
        if (!currentIds.includes(item.id)) {
          selectMultipleWidgets([...currentIds, item.id]);
        }
      } else {
        selectWidget(item.id);
      }
    } else if (item.data.entity) {
      if (isMultiSelect) {
        const currentIds = Array.from(entitySelection ?? []);
        if (!currentIds.includes(item.id)) {
          selectMultipleEntities([...currentIds, item.id]);
        }
      } else {
        selectEntity(item.id);
      }
    }
  };

  const handleToggleExpanded = (itemId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedItems((prev) => {
      const next = new Set(prev);
      if (next.has(itemId)) {
        next.delete(itemId);
      } else {
        next.add(itemId);
      }
      return next;
    });
  };

  const handleToggleLock = (item: HierarchyItem, e: React.MouseEvent) => {
    e.stopPropagation();
    if (item.data.widget) {
      toggleWidgetLock(item.id);
    } else if (item.data.entity) {
      toggleEntityLocked(item.id);
    }
  };

  const handleToggleVisibility = (item: HierarchyItem, e: React.MouseEvent) => {
    e.stopPropagation();
    if (item.data.widget) {
      toggleWidgetVisibility(item.id);
    } else if (item.data.entity) {
      toggleEntityVisible(item.id);
    }
  };

  const handleDelete = (item: HierarchyItem) => {
    if (item.data.gameObject) {
      destroyGameObject(item.id);
    } else if (item.data.widget) {
      removeWidget(item.id);
    } else if (item.data.entity) {
      deleteEntity(item.id);
    }
  };

  const handleDoubleClick = (item: HierarchyItem) => {
    setEditingName(item.id);
    setEditName(item.name);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const handleNameChange = (item: HierarchyItem) => {
    if (editName.trim()) {
      if (item.data.widget) {
        updateWidget(item.id, { name: editName.trim() });
      } else if (item.data.entity) {
        updateEntity(item.id, { name: editName.trim() });
      }
    }
    setEditingName(null);
    setEditName('');
  };

  const handleKeyDown = (e: React.KeyboardEvent, item: HierarchyItem) => {
    if (e.key === 'Enter') {
      handleNameChange(item);
    } else if (e.key === 'Escape') {
      setEditingName(null);
      setEditName('');
    }
  };

  // Drag handlers for tree view
  const handleDragStart = (e: React.DragEvent, itemId: string) => {
    if (viewMode !== 'tree') return;
    setDraggedItem(itemId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', itemId);
  };

  const handleDragOver = (e: React.DragEvent, itemId: string) => {
    if (viewMode !== 'tree') return;
    e.preventDefault();
    if (draggedItem && draggedItem !== itemId) {
      setDragOverItem(itemId);

      // Determine drop position
      const rect = e.currentTarget.getBoundingClientRect();
      const y = e.clientY - rect.top;
      const height = rect.height;

      if (y < height * 0.25) {
        setDropPosition('before');
      } else if (y > height * 0.75) {
        setDropPosition('after');
      } else {
        setDropPosition('inside');
      }
    }
  };

  const handleDragLeave = () => {
    setDragOverItem(null);
    setDropPosition(null);
  };

  const handleDrop = (e: React.DragEvent, targetId: string) => {
    if (viewMode !== 'tree') return;
    e.preventDefault();
    if (!draggedItem || draggedItem === targetId) {
      handleDragEnd();
      return;
    }

    // Find target item
    const findItem = (items: HierarchyItem[], id: string): HierarchyItem | null => {
      for (const item of items) {
        if (item.id === id) return item;
        if (item.children) {
          const found = findItem(item.children, id);
          if (found) return found;
        }
      }
      return null;
    };

    const targetItem = findItem(allItems, targetId);
    if (!targetItem) {
      handleDragEnd();
      return;
    }

    let newParentId: string | null = null;

    if (dropPosition === 'inside') {
      newParentId = targetId;
      // Auto-expand
      setExpandedItems((prev) => new Set([...prev, targetId]));
    } else {
      newParentId = targetItem.parentId;
    }

    // Only widgets support reparenting via TransformService
    const draggedItemData = findItem(allItems, draggedItem);
    if (draggedItemData?.data.widget) {
      setParent(draggedItem, newParentId);
      updateWidget(draggedItem, { parentId: newParentId ?? undefined });
    }

    handleDragEnd();
  };

  const handleDragEnd = () => {
    setDraggedItem(null);
    setDragOverItem(null);
    setDropPosition(null);
  };

  // === RENDER ITEM ===

  const renderItem = (item: HierarchyItem): React.ReactNode => {
    const isSelected = isItemSelected(item);
    const isDragging = draggedItem === item.id;
    const isDragOver = dragOverItem === item.id;
    const isExpanded = expandedItems.has(item.id);
    const isEditing = editingName === item.id;
    const hasChildren = item.children && item.children.length > 0;

    const getDropIndicatorStyle = (): React.CSSProperties => {
      if (!isDragOver || !dropPosition || dropPosition !== 'inside') return {};
      return {
        background: 'rgba(139, 92, 246, 0.2)',
        boxShadow: 'inset 0 0 0 2px rgba(139, 92, 246, 0.5)',
      };
    };

    return (
      <div key={item.id}>
        {/* Top drop indicator */}
        {isDragOver && dropPosition === 'before' && viewMode === 'tree' && (
          <div
            style={{
              height: 2,
              background: '#8b5cf6',
              borderRadius: 1,
              marginLeft: 12 + (viewMode === 'tree' ? item.depth * 16 : 0),
              marginRight: 12,
            }}
          />
        )}

        <div
          className="sn-hierarchy-item"
          draggable={!item.locked && !isEditing && viewMode === 'tree'}
          onDragStart={(e) => handleDragStart(e, item.id)}
          onDragOver={(e) => handleDragOver(e, item.id)}
          onDragLeave={handleDragLeave}
          onDrop={(e) => handleDrop(e, item.id)}
          onDragEnd={handleDragEnd}
          onClick={(e) => handleItemClick(item, e)}
          onDoubleClick={() => handleDoubleClick(item)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '6px 12px',
            paddingLeft: 12 + (viewMode === 'tree' ? item.depth * 16 : 0),
            backgroundColor: isSelected
              ? 'var(--sn-accent-primary-20)'
              : 'transparent',
            borderBottom: '1px solid var(--sn-border-secondary)',
            borderLeft: isSelected
              ? `3px solid ${typeColors[item.type]}`
              : '3px solid transparent',
            cursor: item.locked ? 'not-allowed' : 'pointer',
            opacity: isDragging ? 0.5 : item.visible ? 1 : 0.4,
            transition: 'background-color 0.15s, border-color 0.15s',
            ...getDropIndicatorStyle(),
          }}
        >
          {/* Expand/collapse toggle - only in tree view */}
          {viewMode === 'tree' && hasChildren ? (
            <button
              onClick={(e) => handleToggleExpanded(item.id, e)}
              style={{
                background: 'none',
                border: 'none',
                color: typeColors[item.type],
                cursor: 'pointer',
                padding: 0,
                width: 14,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'transform 0.15s ease',
                transform: isExpanded ? 'rotate(90deg)' : 'rotate(0deg)',
              }}
            >
              <SNIcon name="chevronRight" size="xs" />
            </button>
          ) : viewMode === 'tree' ? (
            <span style={{ width: 14 }} />
          ) : null}

          {/* Drag handle - only in tree view */}
          {viewMode === 'tree' && (
            <span
              style={{
                color: 'var(--sn-text-tertiary)',
                cursor: item.locked ? 'not-allowed' : 'grab',
                opacity: item.locked ? 0.3 : 0.5,
              }}
            >
              <SNIcon name="grip" size="xs" />
            </span>
          )}

          {/* Type icon */}
          <span style={{ color: typeColors[item.type] }}>
            <SNIcon name={typeIcons[item.type]} size="sm" />
          </span>

          {/* Name */}
          {isEditing ? (
            <input
              ref={inputRef}
              className="sn-input-animated"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              onBlur={() => handleNameChange(item)}
              onKeyDown={(e) => handleKeyDown(e, item)}
              onClick={(e) => e.stopPropagation()}
              style={{
                flex: 1,
                background: 'var(--sn-bg-primary)',
                border: '1px solid var(--sn-accent-primary)',
                borderRadius: 'var(--sn-radius-sm)',
                padding: '2px 6px',
                color: 'var(--sn-text-primary)',
                fontSize: 11,
                outline: 'none',
              }}
            />
          ) : (
            <span
              style={{
                flex: 1,
                fontSize: 11,
                color: isSelected
                  ? 'var(--sn-text-primary)'
                  : 'var(--sn-text-secondary)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {item.name}
              {hasChildren && viewMode === 'tree' && (
                <span
                  style={{
                    color: 'var(--sn-text-tertiary)',
                    marginLeft: 4,
                    fontSize: 9,
                  }}
                >
                  ({item.children?.length})
                </span>
              )}
            </span>
          )}

          {/* Z-index badge in flat view */}
          {viewMode === 'flat' && (
            <span
              style={{
                fontSize: 9,
                color: 'var(--sn-text-tertiary)',
                background: 'var(--sn-bg-secondary)',
                padding: '2px 4px',
                borderRadius: 4,
              }}
            >
              z:{item.zIndex}
            </span>
          )}

          {/* Controls */}
          <SNIconButton
            icon={item.visible ? 'visible' : 'hidden'}
            variant="ghost"
            size="sm"
            tooltip={item.visible ? 'Hide' : 'Show'}
            active={!item.visible}
            onClick={(e) => handleToggleVisibility(item, e)}
          />
          <SNIconButton
            icon={item.locked ? 'lock' : 'unlock'}
            variant="ghost"
            size="sm"
            tooltip={item.locked ? 'Unlock' : 'Lock'}
            active={item.locked}
            onClick={(e) => handleToggleLock(item, e)}
          />
        </div>

        {/* Bottom drop indicator */}
        {isDragOver && dropPosition === 'after' && viewMode === 'tree' && (
          <div
            style={{
              height: 2,
              background: '#8b5cf6',
              borderRadius: 1,
              marginLeft: 12 + (viewMode === 'tree' ? item.depth * 16 : 0),
              marginRight: 12,
            }}
          />
        )}

        {/* Children - only in tree view and when expanded */}
        {viewMode === 'tree' && isExpanded && hasChildren && (
          <div
            style={{
              background: 'rgba(139, 92, 246, 0.02)',
              borderLeft: `1px solid ${typeColors[item.type]}20`,
              marginLeft: 12 + item.depth * 16,
            }}
          >
            {item.children?.map((child) => renderItem(child))}
          </div>
        )}
      </div>
    );
  };

  if (!isOpen) return null;

  // Count stats
  const widgetSelectedCount = widgetSelection?.selectedIds?.size ?? 0;
  const entitySelectedCount = entitySelection?.size ?? 0;
  const gameObjectSelectedCount = gameObjectSelection.size;
  const totalSelected = widgetSelectedCount + entitySelectedCount + gameObjectSelectedCount;

  // Panel styles
  const panelStyle: React.CSSProperties = useMobileLayout
    ? {
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        maxHeight: '70vh',
        width: '100%',
        backgroundColor: 'var(--sn-glass-bg-heavy)',
        borderRadius: '16px 16px 0 0',
        boxShadow: 'var(--sn-shadow-lg)',
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        backdropFilter: 'blur(var(--sn-glass-blur-lg))',
        WebkitBackdropFilter: 'blur(var(--sn-glass-blur-lg))',
        border: '1px solid var(--sn-glass-border)',
        borderBottom: 'none',
        paddingBottom: safeArea.bottom || 0,
      }
    : {
        position: 'fixed',
        top: 80,
        right: 16,
        width: 320,
        maxHeight: 'calc(100vh - 160px)',
        backgroundColor: 'var(--sn-glass-bg)',
        borderRadius: 'var(--sn-radius-xl)',
        boxShadow: 'var(--sn-shadow-lg)',
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        backdropFilter: 'blur(var(--sn-glass-blur))',
        WebkitBackdropFilter: 'blur(var(--sn-glass-blur))',
        border: '1px solid var(--sn-glass-border)',
      };

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          background: useMobileLayout ? 'var(--sn-bg-overlay)' : 'rgba(0, 0, 0, 0.3)',
          zIndex: 9998,
        }}
      />

      <div
        className={useMobileLayout ? 'sn-panel-enter-up' : 'sn-panel-enter-fade'}
        style={panelStyle}
      >
        {/* Mobile drag handle */}
        {useMobileLayout && (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '8px 0 4px' }}>
            <div
              style={{
                width: 36,
                height: 4,
                background: 'var(--sn-border-primary)',
                borderRadius: 2,
              }}
            />
          </div>
        )}

        {/* Header */}
        <div
          style={{
            padding: '10px 14px',
            borderBottom: '1px solid var(--sn-border-primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            background: 'var(--sn-glass-bg-light)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <SNIcon name="layers" size="sm" />
            <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--sn-text-primary)' }}>
              Hierarchy
            </span>
          </div>

          {/* View Mode Toggle */}
          <div style={{ display: 'flex', gap: 4 }}>
            <SNIconButton
              icon="gitBranch"
              variant={viewMode === 'tree' ? 'primary' : 'ghost'}
              size="sm"
              tooltip="Tree View (Parent-Child)"
              onClick={() => setViewMode('tree')}
            />
            <SNIconButton
              icon="layers"
              variant={viewMode === 'flat' ? 'primary' : 'ghost'}
              size="sm"
              tooltip="Flat View (Z-Index)"
              onClick={() => setViewMode('flat')}
            />
            <SNIconButton
              icon="close"
              variant="ghost"
              size="sm"
              tooltip="Close"
              onClick={onClose}
            />
          </div>
        </div>

        {/* Filter bar */}
        <div
          style={{
            padding: '8px 10px',
            borderBottom: '1px solid var(--sn-border-secondary)',
            display: 'flex',
            gap: 4,
            overflowX: 'auto',
            flexWrap: 'nowrap',
          }}
        >
          <FilterChip label="All" active={filter === 'all'} onClick={() => setFilter('all')} />
          <FilterChip
            label="Widgets"
            icon="sticker"
            active={filter === 'widget'}
            onClick={() => setFilter('widget')}
            color={typeColors.widget}
          />
          <FilterChip
            label="Shapes"
            icon="shapes"
            active={filter === 'vector'}
            onClick={() => setFilter('vector')}
            color={typeColors.vector}
          />
          <FilterChip
            label="Text"
            icon="text"
            active={filter === 'text'}
            onClick={() => setFilter('text')}
            color={typeColors.text}
          />
          <FilterChip
            label="Images"
            icon="image"
            active={filter === 'image'}
            onClick={() => setFilter('image')}
            color={typeColors.image}
          />
          <FilterChip
            label="3D"
            icon="package"
            active={filter === 'object3d'}
            onClick={() => setFilter('object3d')}
            color={typeColors.object3d}
          />
        </div>

        {/* Item list */}
        <div style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden' }}>
          {displayItems.length === 0 ? (
            <div
              style={{
                padding: 32,
                textAlign: 'center',
                color: 'var(--sn-text-tertiary)',
                fontSize: 12,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <SNIcon name="layers" size="xl" />
              <span>No items on canvas</span>
              <span style={{ fontSize: 10, opacity: 0.7 }}>
                Add widgets, shapes, text, or images to see them here
              </span>
            </div>
          ) : (
            displayItems.map((item) => renderItem(item))
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '8px 14px',
            borderTop: '1px solid var(--sn-border-primary)',
            fontSize: 10,
            color: 'var(--sn-text-tertiary)',
            textAlign: 'center',
            background: 'var(--sn-glass-bg-light)',
            display: 'flex',
            justifyContent: 'space-between',
          }}
        >
          <span>
            {allItems.length} item{allItems.length !== 1 ? 's' : ''} ({widgetCount} widgets, {entityCount} entities)
          </span>
          <span>{totalSelected} selected</span>
        </div>
      </div>
    </>
  );
};

// ============================================================================
// FILTER CHIP COMPONENT
// ============================================================================

interface FilterChipProps {
  label: string;
  icon?: string;
  active: boolean;
  onClick: () => void;
  color?: string;
}

const FilterChip: React.FC<FilterChipProps> = ({ label, icon, active, onClick, color }) => (
  <button
    onClick={onClick}
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: 4,
      padding: '4px 8px',
      fontSize: 10,
      fontWeight: 500,
      color: active ? 'var(--sn-text-primary)' : 'var(--sn-text-secondary)',
      background: active ? (color ? `${color}20` : 'var(--sn-accent-primary-20)') : 'transparent',
      border: `1px solid ${active ? (color ?? 'var(--sn-accent-primary)') : 'var(--sn-border-secondary)'}`,
      borderRadius: 'var(--sn-radius-full)',
      cursor: 'pointer',
      whiteSpace: 'nowrap',
      transition: 'all 0.15s',
    }}
  >
    {icon && (
      <span style={{ color: color ?? 'inherit' }}>
        <SNIcon name={icon} size="xs" />
      </span>
    )}
    {label}
  </button>
);

export default UnifiedHierarchyPanel;
