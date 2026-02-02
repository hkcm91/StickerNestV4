/**
 * StickerNest v3 - Hierarchy Tree View
 *
 * Reusable component for visualizing widget parent-child hierarchies.
 * Used in both LayerPanel and MoreToolsModule.
 *
 * Features:
 * - Tree visualization with indentation
 * - Expand/collapse for nested nodes
 * - Selection support
 * - Touch-friendly 44px+ targets
 * - Drag-drop reparenting
 */

import React, { useState, useCallback, useMemo } from 'react';
import { useCanvasStore } from '../../state/useCanvasStore';
import { useTransformStore } from '../../state/useTransformStore';
import { SNIcon } from '../../shared-ui/SNIcon';
import type { WidgetInstance } from '../../types/domain';

// ============================================
// Types
// ============================================

export interface HierarchyNode {
  id: string;
  name: string;
  type: 'widget' | 'group';
  depth: number;
  parentId: string | null;
  children?: HierarchyNode[];
  locked?: boolean;
  visible?: boolean;
  widgetDefId?: string;
}

export interface HierarchyTreeViewProps {
  onSelect?: (nodeId: string) => void;
  onReparent?: (nodeId: string, newParentId: string | null) => void;
  selectedIds?: Set<string>;
  compact?: boolean;
}

interface DragState {
  draggedId: string | null;
  dropTargetId: string | null;
  dropPosition: 'before' | 'inside' | 'after' | null;
}

// ============================================
// Helper Functions
// ============================================

const getWidgetDisplayName = (widget: WidgetInstance): string => {
  if (widget.name) return widget.name;
  const parts = widget.widgetDefId.split('/');
  return parts[parts.length - 1] || widget.id.slice(0, 8);
};

const getWidgetIcon = (widgetDefId: string): string => {
  // Map widget types to icons
  if (widgetDefId.includes('text')) return 'text';
  if (widgetDefId.includes('image')) return 'image';
  if (widgetDefId.includes('shape')) return 'square';
  if (widgetDefId.includes('container')) return 'widget';
  if (widgetDefId.includes('3d')) return 'package';
  return 'widget';
};

/**
 * Check if nodeId is an ancestor of potentialDescendantId
 */
const isAncestor = (
  nodeId: string,
  potentialDescendantId: string,
  getChildren: (id: string) => string[]
): boolean => {
  const children = getChildren(nodeId);
  for (const childId of children) {
    if (childId === potentialDescendantId) return true;
    if (isAncestor(childId, potentialDescendantId, getChildren)) return true;
  }
  return false;
};

// ============================================
// Tree Node Component
// ============================================

interface TreeNodeProps {
  node: HierarchyNode;
  expanded: boolean;
  selected: boolean;
  onToggle: () => void;
  onSelect: () => void;
  compact?: boolean;
  // Drag-drop props
  isDragging: boolean;
  isDropTarget: boolean;
  dropPosition: 'before' | 'inside' | 'after' | null;
  onDragStart: (e: React.DragEvent) => void;
  onDragEnd: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent) => void;
}

const TreeNode: React.FC<TreeNodeProps> = ({
  node,
  expanded,
  selected,
  onToggle,
  onSelect,
  compact = false,
  isDragging,
  isDropTarget,
  dropPosition,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragLeave,
  onDrop,
}) => {
  const hasChildren = node.children && node.children.length > 0;
  const indent = node.depth * (compact ? 16 : 20);

  // Drop indicator styles
  const getDropIndicatorStyle = (): React.CSSProperties => {
    if (!isDropTarget || !dropPosition) return {};

    if (dropPosition === 'inside') {
      return {
        background: 'rgba(139, 92, 246, 0.2)',
        boxShadow: 'inset 0 0 0 2px rgba(139, 92, 246, 0.5)',
      };
    }

    return {};
  };

  const showTopIndicator = isDropTarget && dropPosition === 'before';
  const showBottomIndicator = isDropTarget && dropPosition === 'after';

  return (
    <div style={{ position: 'relative' }}>
      {/* Top drop indicator */}
      {showTopIndicator && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 12 + indent,
            right: 12,
            height: 2,
            background: '#8b5cf6',
            borderRadius: 1,
            zIndex: 10,
          }}
        />
      )}

      <div
        draggable={!node.locked}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onClick={onSelect}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          width: '100%',
          minHeight: compact ? 36 : 44,
          padding: `8px 12px 8px ${12 + indent}px`,
          background: selected
            ? 'rgba(139, 92, 246, 0.15)'
            : 'transparent',
          border: 'none',
          borderRadius: 8,
          color: selected ? '#a78bfa' : '#f1f5f9',
          fontSize: compact ? 13 : 14,
          textAlign: 'left',
          cursor: node.locked ? 'not-allowed' : 'grab',
          transition: 'background 0.1s ease, opacity 0.1s ease',
          opacity: isDragging ? 0.5 : node.visible === false ? 0.5 : 1,
          ...getDropIndicatorStyle(),
        }}
      >
        {/* Expand/Collapse Toggle */}
        {hasChildren ? (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggle();
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 20,
              height: 20,
              padding: 0,
              background: 'transparent',
              border: 'none',
              color: 'inherit',
              cursor: 'pointer',
              transform: expanded ? 'rotate(90deg)' : 'none',
              transition: 'transform 0.15s ease',
            }}
          >
            <SNIcon name="chevronRight" size="xs" />
          </button>
        ) : (
          <div style={{ width: 20 }} />
        )}

        {/* Node Icon */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 24,
            height: 24,
            borderRadius: 6,
            background: selected
              ? 'rgba(139, 92, 246, 0.2)'
              : 'rgba(139, 92, 246, 0.1)',
            color: selected ? '#a78bfa' : '#8b5cf6',
            flexShrink: 0,
          }}
        >
          <SNIcon
            name={node.type === 'group' ? 'folder' : getWidgetIcon(node.widgetDefId || '') as any}
            size="xs"
          />
        </div>

        {/* Node Name */}
        <span
          style={{
            flex: 1,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {node.name}
        </span>

        {/* Status Indicators */}
        <div style={{ display: 'flex', gap: 4, opacity: 0.6 }}>
          {node.locked && <SNIcon name="lock" size="xs" />}
          {node.visible === false && <SNIcon name="eyeOff" size="xs" />}
        </div>
      </div>

      {/* Bottom drop indicator */}
      {showBottomIndicator && (
        <div
          style={{
            position: 'absolute',
            bottom: 0,
            left: 12 + indent,
            right: 12,
            height: 2,
            background: '#8b5cf6',
            borderRadius: 1,
            zIndex: 10,
          }}
        />
      )}
    </div>
  );
};

// ============================================
// Root Drop Zone Component
// ============================================

interface RootDropZoneProps {
  isActive: boolean;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent) => void;
}

const RootDropZone: React.FC<RootDropZoneProps> = ({
  isActive,
  onDragOver,
  onDragLeave,
  onDrop,
}) => (
  <div
    onDragOver={onDragOver}
    onDragLeave={onDragLeave}
    onDrop={onDrop}
    style={{
      padding: '12px 16px',
      marginTop: 8,
      borderRadius: 8,
      border: `2px dashed ${isActive ? '#8b5cf6' : 'rgba(139, 92, 246, 0.2)'}`,
      background: isActive ? 'rgba(139, 92, 246, 0.1)' : 'transparent',
      color: isActive ? '#a78bfa' : '#64748b',
      fontSize: 12,
      textAlign: 'center',
      transition: 'all 0.15s ease',
    }}
  >
    <SNIcon name="upload" size="xs" />
    <span style={{ marginLeft: 8 }}>Drop here to move to root level</span>
  </div>
);

// ============================================
// Main Component
// ============================================

export const HierarchyTreeView: React.FC<HierarchyTreeViewProps> = ({
  onSelect,
  onReparent,
  selectedIds = new Set(),
  compact = false,
}) => {
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set());
  const [dragState, setDragState] = useState<DragState>({
    draggedId: null,
    dropTargetId: null,
    dropPosition: null,
  });

  // Get widget data from stores
  const widgetCount = useCanvasStore(state => state?.widgets?.size ?? 0);
  // Use selectors to avoid re-renders on every store state change
  const transformVersion = useTransformStore(state => state.version);
  const setParent = useTransformStore(state => state.setParent);
  const getChildrenFromStore = useTransformStore(state => state.getChildren);

  // Build hierarchy tree
  const hierarchyTree = useMemo((): HierarchyNode[] => {
    const storeState = useCanvasStore.getState();
    if (!storeState?.widgets) return [];

    const widgets = Array.from(storeState.widgets.values());
    const widgetsMap = storeState.widgets;
    const processedIds = new Set<string>();

    const getChildren = (widgetId: string): string[] => {
      return getChildrenFromStore(widgetId);
    };

    const buildNode = (widget: WidgetInstance, depth: number): HierarchyNode => {
      processedIds.add(widget.id);
      const childIds = getChildren(widget.id);
      const childNodes: HierarchyNode[] = [];

      childIds.forEach(childId => {
        const childWidget = widgetsMap.get(childId);
        if (childWidget && !processedIds.has(childId)) {
          childNodes.push(buildNode(childWidget, depth + 1));
        }
      });

      // Sort children by name
      childNodes.sort((a, b) => a.name.localeCompare(b.name));

      return {
        id: widget.id,
        name: getWidgetDisplayName(widget),
        type: 'widget',
        depth,
        parentId: widget.parentId ?? null,
        children: childNodes.length > 0 ? childNodes : undefined,
        locked: widget.locked,
        visible: widget.visible,
        widgetDefId: widget.widgetDefId,
      };
    };

    // Build from root widgets (no parent)
    const roots = widgets
      .filter(w => !w.parentId && !processedIds.has(w.id))
      .map(w => buildNode(w, 0));

    // Sort roots by name
    roots.sort((a, b) => a.name.localeCompare(b.name));

    return roots;
  }, [widgetCount, transformVersion, getChildrenFromStore]);

  // Flatten tree to check ancestry
  const flatNodeMap = useMemo(() => {
    const map = new Map<string, HierarchyNode>();
    const flatten = (nodes: HierarchyNode[]) => {
      nodes.forEach(node => {
        map.set(node.id, node);
        if (node.children) flatten(node.children);
      });
    };
    flatten(hierarchyTree);
    return map;
  }, [hierarchyTree]);

  // Check if target is valid drop target (not self or descendant)
  const isValidDropTarget = useCallback((draggedId: string, targetId: string): boolean => {
    if (draggedId === targetId) return false;

    // Check if target is a descendant of dragged
    const getChildren = (id: string) => getChildrenFromStore(id);
    if (isAncestor(draggedId, targetId, getChildren)) return false;

    return true;
  }, [transformStore]);

  // Toggle node expansion
  const toggleExpanded = useCallback((nodeId: string) => {
    setExpandedNodes(prev => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  }, []);

  // Handle node selection
  const handleSelect = useCallback((nodeId: string) => {
    onSelect?.(nodeId);
    useCanvasStore.getState().select(nodeId);
  }, [onSelect]);

  // Drag handlers
  const handleDragStart = useCallback((nodeId: string) => (e: React.DragEvent) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', nodeId);
    setDragState(prev => ({ ...prev, draggedId: nodeId }));
  }, []);

  const handleDragEnd = useCallback(() => {
    setDragState({ draggedId: null, dropTargetId: null, dropPosition: null });
  }, []);

  const handleDragOver = useCallback((nodeId: string) => (e: React.DragEvent) => {
    e.preventDefault();
    const { draggedId } = dragState;
    if (!draggedId || !isValidDropTarget(draggedId, nodeId)) {
      e.dataTransfer.dropEffect = 'none';
      return;
    }

    e.dataTransfer.dropEffect = 'move';

    // Determine drop position based on mouse Y position within the element
    const rect = e.currentTarget.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const height = rect.height;

    let position: 'before' | 'inside' | 'after';
    if (y < height * 0.25) {
      position = 'before';
    } else if (y > height * 0.75) {
      position = 'after';
    } else {
      position = 'inside';
    }

    setDragState(prev => ({
      ...prev,
      dropTargetId: nodeId,
      dropPosition: position,
    }));
  }, [dragState.draggedId, isValidDropTarget]);

  const handleDragLeave = useCallback(() => {
    setDragState(prev => ({
      ...prev,
      dropTargetId: null,
      dropPosition: null,
    }));
  }, []);

  const handleDrop = useCallback((targetNodeId: string) => (e: React.DragEvent) => {
    e.preventDefault();
    const { draggedId, dropPosition } = dragState;
    if (!draggedId || !isValidDropTarget(draggedId, targetNodeId)) return;

    const targetNode = flatNodeMap.get(targetNodeId);
    if (!targetNode) return;

    let newParentId: string | null;

    if (dropPosition === 'inside') {
      // Make target the new parent
      newParentId = targetNodeId;
      // Auto-expand the new parent
      setExpandedNodes(prev => new Set([...prev, targetNodeId]));
    } else {
      // 'before' or 'after' - use same parent as target
      newParentId = targetNode.parentId;
    }

    // Perform reparenting
    setParent(draggedId, newParentId);
    onReparent?.(draggedId, newParentId);

    // Also update the widget's parentId in canvas store
    useCanvasStore.getState().updateWidget(draggedId, { parentId: newParentId ?? undefined });

    handleDragEnd();
  }, [dragState, flatNodeMap, isValidDropTarget, setParent, onReparent, handleDragEnd]);

  // Root drop zone handlers
  const handleRootDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    if (dragState.draggedId) {
      e.dataTransfer.dropEffect = 'move';
      setDragState(prev => ({
        ...prev,
        dropTargetId: '__root__',
        dropPosition: 'inside',
      }));
    }
  }, [dragState.draggedId]);

  const handleRootDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const { draggedId } = dragState;
    if (!draggedId) return;

    // Move to root (no parent)
    setParent(draggedId, null);
    onReparent?.(draggedId, null);
    useCanvasStore.getState().updateWidget(draggedId, { parentId: undefined });

    handleDragEnd();
  }, [dragState.draggedId, setParent, onReparent, handleDragEnd]);

  // Render tree recursively
  const renderNodes = useCallback((nodes: HierarchyNode[]): React.ReactNode => {
    return nodes.map(node => {
      const isExpanded = expandedNodes.has(node.id);
      const isSelected = selectedIds.has(node.id);
      const isDragging = dragState.draggedId === node.id;
      const isDropTarget = dragState.dropTargetId === node.id;

      return (
        <div key={node.id}>
          <TreeNode
            node={node}
            expanded={isExpanded}
            selected={isSelected}
            onToggle={() => toggleExpanded(node.id)}
            onSelect={() => handleSelect(node.id)}
            compact={compact}
            isDragging={isDragging}
            isDropTarget={isDropTarget}
            dropPosition={isDropTarget ? dragState.dropPosition : null}
            onDragStart={handleDragStart(node.id)}
            onDragEnd={handleDragEnd}
            onDragOver={handleDragOver(node.id)}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop(node.id)}
          />
          {isExpanded && node.children && (
            <div style={{ marginLeft: 0 }}>
              {renderNodes(node.children)}
            </div>
          )}
        </div>
      );
    });
  }, [
    expandedNodes, selectedIds, compact, dragState,
    toggleExpanded, handleSelect, handleDragStart, handleDragEnd,
    handleDragOver, handleDragLeave, handleDrop,
  ]);

  // Empty state
  if (hierarchyTree.length === 0) {
    return (
      <div style={emptyStyles}>
        <SNIcon name="layers" size="lg" />
        <p style={{ margin: '8px 0 0', color: '#94a3b8' }}>
          No widgets on canvas
        </p>
        <p style={{ margin: '4px 0 0', fontSize: 12, color: '#64748b' }}>
          Add widgets to see the hierarchy
        </p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {renderNodes(hierarchyTree)}

      {/* Root drop zone - only visible when dragging */}
      {dragState.draggedId && (
        <RootDropZone
          isActive={dragState.dropTargetId === '__root__'}
          onDragOver={handleRootDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleRootDrop}
        />
      )}
    </div>
  );
};

// ============================================
// Styles
// ============================================

const emptyStyles: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 32,
  color: '#64748b',
  textAlign: 'center',
};

export default HierarchyTreeView;
