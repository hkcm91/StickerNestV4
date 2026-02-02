/**
 * StickerNest v3 - Hierarchy Panel
 *
 * A full-featured panel for visualizing and managing canvas item hierarchy.
 *
 * Features:
 * - Tree-view of widget parent-child relationships
 * - Drag-and-drop reordering within the hierarchy
 * - Expand/collapse functionality for nested items
 * - Selection sync with the main canvas
 * - Context menu for hierarchy operations (delete, duplicate, group)
 * - Search/filter functionality
 * - Layer visibility and lock controls
 */

import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { useCanvasStore } from '../../state/useCanvasStore';
import { useTransformStore } from '../../state/useTransformStore';
import { SNIcon } from '../../shared-ui/SNIcon';
import { ConnectionIndicator } from './ConnectionIndicator';
import type { WidgetInstance, WidgetGroup } from '../../types/domain';

// ============================================
// Types
// ============================================

export interface HierarchyNode {
  id: string;
  name: string;
  type: 'widget' | 'group';
  depth: number;
  parentId: string | null;
  children: HierarchyNode[];
  locked?: boolean;
  visible?: boolean;
  widgetDefId?: string;
  zIndex: number;
}

export interface HierarchyPanelProps {
  /** External selection sync */
  selectedIds?: Set<string>;
  /** Callback when selection changes */
  onSelectionChange?: (ids: string[]) => void;
  /** Callback when item is double-clicked */
  onItemDoubleClick?: (id: string) => void;
  /** Whether panel is in compact mode */
  compact?: boolean;
  /** Accent color */
  accentColor?: string;
  /** Show header */
  showHeader?: boolean;
  /** Show search bar */
  showSearch?: boolean;
  /** Custom class name */
  className?: string;
  /** Custom styles */
  style?: React.CSSProperties;
}

interface ContextMenuState {
  x: number;
  y: number;
  nodeId: string;
  nodeType: 'widget' | 'group';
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
  const id = widgetDefId.toLowerCase();
  if (id.includes('text')) return 'type';
  if (id.includes('image') || id.includes('photo')) return 'image';
  if (id.includes('shape') || id.includes('rect') || id.includes('circle')) return 'square';
  if (id.includes('container') || id.includes('frame')) return 'layout';
  if (id.includes('3d') || id.includes('three')) return 'box';
  if (id.includes('video')) return 'play';
  if (id.includes('audio')) return 'volume2';
  if (id.includes('button')) return 'pointer';
  if (id.includes('input') || id.includes('form')) return 'edit3';
  if (id.includes('chart') || id.includes('graph')) return 'barChart2';
  return 'widget';
};

// ============================================
// Context Menu Component
// ============================================

interface ContextMenuProps {
  x: number;
  y: number;
  nodeId: string;
  nodeType: 'widget' | 'group';
  onClose: () => void;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
  onGroup: (ids: string[]) => void;
  onUngroup: (id: string) => void;
  onLock: (id: string) => void;
  onHide: (id: string) => void;
  onBringToFront: (id: string) => void;
  onSendToBack: (id: string) => void;
  isLocked: boolean;
  isVisible: boolean;
  selectedIds: Set<string>;
}

const ContextMenu: React.FC<ContextMenuProps> = ({
  x, y, nodeId, nodeType, onClose,
  onDelete, onDuplicate, onGroup, onUngroup,
  onLock, onHide, onBringToFront, onSendToBack,
  isLocked, isVisible, selectedIds,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);

  // Close on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [onClose]);

  // Adjust position to stay in viewport
  const adjustedPosition = useMemo(() => {
    const menuWidth = 180;
    const menuHeight = 320;
    const padding = 8;
    let adjustedX = x;
    let adjustedY = y;

    if (x + menuWidth > window.innerWidth - padding) {
      adjustedX = window.innerWidth - menuWidth - padding;
    }
    if (y + menuHeight > window.innerHeight - padding) {
      adjustedY = window.innerHeight - menuHeight - padding;
    }
    return { x: adjustedX, y: adjustedY };
  }, [x, y]);

  const menuItemStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    padding: '8px 12px',
    background: 'transparent',
    border: 'none',
    borderRadius: 6,
    color: '#e2e8f0',
    fontSize: 13,
    cursor: 'pointer',
    textAlign: 'left',
    transition: 'background 0.1s ease',
  };

  const MenuItem: React.FC<{
    icon: string;
    label: string;
    onClick: () => void;
    danger?: boolean;
    disabled?: boolean;
  }> = ({ icon, label, onClick, danger, disabled }) => (
    <button
      style={{
        ...menuItemStyle,
        color: danger ? '#ef4444' : disabled ? '#64748b' : '#e2e8f0',
        cursor: disabled ? 'not-allowed' : 'pointer',
        opacity: disabled ? 0.5 : 1,
      }}
      onClick={() => { if (!disabled) { onClick(); onClose(); } }}
      onMouseEnter={(e) => {
        if (!disabled) e.currentTarget.style.background = 'rgba(139, 92, 246, 0.15)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = 'transparent';
      }}
      disabled={disabled}
    >
      <SNIcon name={icon as any} size="sm" />
      <span>{label}</span>
    </button>
  );

  const Divider = () => (
    <div style={{ height: 1, background: 'rgba(148, 163, 184, 0.1)', margin: '4px 8px' }} />
  );

  const canGroup = selectedIds.size > 1;

  return (
    <div
      ref={menuRef}
      style={{
        position: 'fixed',
        left: adjustedPosition.x,
        top: adjustedPosition.y,
        width: 180,
        background: 'rgba(15, 23, 42, 0.95)',
        backdropFilter: 'blur(12px)',
        border: '1px solid rgba(148, 163, 184, 0.15)',
        borderRadius: 12,
        padding: 4,
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
        zIndex: 10000,
      }}
    >
      <MenuItem icon="copy" label="Duplicate" onClick={() => onDuplicate(nodeId)} />
      {nodeType === 'widget' && (
        <MenuItem
          icon="folder"
          label="Group Selected"
          onClick={() => onGroup(Array.from(selectedIds))}
          disabled={!canGroup}
        />
      )}
      {nodeType === 'group' && (
        <MenuItem icon="folderMinus" label="Ungroup" onClick={() => onUngroup(nodeId)} />
      )}
      <Divider />
      <MenuItem
        icon={isLocked ? 'unlock' : 'lock'}
        label={isLocked ? 'Unlock' : 'Lock'}
        onClick={() => onLock(nodeId)}
      />
      <MenuItem
        icon={isVisible ? 'eyeOff' : 'eye'}
        label={isVisible ? 'Hide' : 'Show'}
        onClick={() => onHide(nodeId)}
      />
      <Divider />
      <MenuItem icon="arrowUp" label="Bring to Front" onClick={() => onBringToFront(nodeId)} />
      <MenuItem icon="arrowDown" label="Send to Back" onClick={() => onSendToBack(nodeId)} />
      <Divider />
      <MenuItem icon="trash2" label="Delete" onClick={() => onDelete(nodeId)} danger />
    </div>
  );
};

// ============================================
// Tree Node Component
// ============================================

interface TreeNodeProps {
  node: HierarchyNode;
  expanded: boolean;
  selected: boolean;
  depth: number;
  compact?: boolean;
  onToggle: () => void;
  onSelect: (additive: boolean) => void;
  onDoubleClick: () => void;
  onContextMenu: (e: React.MouseEvent) => void;
  onToggleLock: () => void;
  onToggleVisibility: () => void;
  isDragging: boolean;
  isDropTarget: boolean;
  dropPosition: 'before' | 'inside' | 'after' | null;
  onDragStart: (e: React.DragEvent) => void;
  onDragEnd: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent) => void;
  accentColor: string;
}

const TreeNode: React.FC<TreeNodeProps> = ({
  node, expanded, selected, depth, compact,
  onToggle, onSelect, onDoubleClick, onContextMenu,
  onToggleLock, onToggleVisibility,
  isDragging, isDropTarget, dropPosition,
  onDragStart, onDragEnd, onDragOver, onDragLeave, onDrop,
  accentColor,
}) => {
  const hasChildren = node.children.length > 0;
  const indent = depth * (compact ? 16 : 20);

  const getDropIndicatorStyle = (): React.CSSProperties => {
    if (!isDropTarget || !dropPosition) return {};
    if (dropPosition === 'inside') {
      return {
        background: `${accentColor}15`,
        boxShadow: `inset 0 0 0 2px ${accentColor}50`,
      };
    }
    return {};
  };

  return (
    <div style={{ position: 'relative' }}>
      {/* Top drop indicator */}
      {isDropTarget && dropPosition === 'before' && (
        <div style={{
          position: 'absolute', top: 0, left: 12 + indent, right: 12,
          height: 2, background: accentColor, borderRadius: 1, zIndex: 10,
        }} />
      )}

      <div
        draggable={!node.locked}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        onClick={(e) => onSelect(e.shiftKey || e.metaKey || e.ctrlKey)}
        onDoubleClick={onDoubleClick}
        onContextMenu={onContextMenu}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          width: '100%',
          minHeight: compact ? 32 : 40,
          padding: `6px 8px 6px ${8 + indent}px`,
          background: selected ? `${accentColor}20` : 'transparent',
          border: 'none',
          borderRadius: 8,
          color: selected ? '#e2e8f0' : '#cbd5e1',
          fontSize: compact ? 12 : 13,
          cursor: node.locked ? 'default' : 'grab',
          transition: 'background 0.1s ease, opacity 0.1s ease',
          opacity: isDragging ? 0.4 : node.visible === false ? 0.4 : 1,
          ...getDropIndicatorStyle(),
        }}
        onMouseEnter={(e) => {
          if (!selected) e.currentTarget.style.background = 'rgba(148, 163, 184, 0.08)';
        }}
        onMouseLeave={(e) => {
          if (!selected) e.currentTarget.style.background = 'transparent';
        }}
      >
        {/* Expand/Collapse */}
        <button
          onClick={(e) => { e.stopPropagation(); if (hasChildren) onToggle(); }}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 18,
            height: 18,
            padding: 0,
            background: 'transparent',
            border: 'none',
            color: hasChildren ? '#94a3b8' : 'transparent',
            cursor: hasChildren ? 'pointer' : 'default',
            transform: expanded ? 'rotate(90deg)' : 'none',
            transition: 'transform 0.15s ease',
            flexShrink: 0,
          }}
        >
          <SNIcon name="chevronRight" size="xs" />
        </button>

        {/* Connection Status Indicator */}
        {node.type === 'widget' && (
          <ConnectionIndicator
            widgetId={node.id}
            size={10}
          />
        )}

        {/* Icon */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 22,
          height: 22,
          borderRadius: 5,
          background: selected ? `${accentColor}30` : 'rgba(100, 116, 139, 0.15)',
          color: selected ? accentColor : '#8b5cf6',
          flexShrink: 0,
        }}>
          <SNIcon
            name={node.type === 'group' ? 'folder' : getWidgetIcon(node.widgetDefId || '') as any}
            size="xs"
          />
        </div>

        {/* Name */}
        <span style={{
          flex: 1,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          fontWeight: selected ? 500 : 400,
        }}>
          {node.name}
        </span>

        {/* Status icons */}
        <div style={{ display: 'flex', gap: 2, opacity: 0.6 }}>
          {node.locked && (
            <button
              onClick={(e) => { e.stopPropagation(); onToggleLock(); }}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 20,
                height: 20,
                padding: 0,
                background: 'transparent',
                border: 'none',
                color: '#94a3b8',
                cursor: 'pointer',
              }}
              title="Unlock"
            >
              <SNIcon name="lock" size="xs" />
            </button>
          )}
          {node.visible === false && (
            <button
              onClick={(e) => { e.stopPropagation(); onToggleVisibility(); }}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 20,
                height: 20,
                padding: 0,
                background: 'transparent',
                border: 'none',
                color: '#94a3b8',
                cursor: 'pointer',
              }}
              title="Show"
            >
              <SNIcon name="eyeOff" size="xs" />
            </button>
          )}
        </div>
      </div>

      {/* Bottom drop indicator */}
      {isDropTarget && dropPosition === 'after' && (
        <div style={{
          position: 'absolute', bottom: 0, left: 12 + indent, right: 12,
          height: 2, background: accentColor, borderRadius: 1, zIndex: 10,
        }} />
      )}
    </div>
  );
};

// ============================================
// Main Panel Component
// ============================================

export const HierarchyPanel: React.FC<HierarchyPanelProps> = ({
  selectedIds: externalSelectedIds,
  onSelectionChange,
  onItemDoubleClick,
  compact = false,
  accentColor = '#8b5cf6',
  showHeader = true,
  showSearch = true,
  className = '',
  style,
}) => {
  // Local state
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [dragState, setDragState] = useState<DragState>({
    draggedId: null,
    dropTargetId: null,
    dropPosition: null,
  });

  // Store selectors
  const widgetsMap = useCanvasStore(state => state.widgets);
  const groupsMap = useCanvasStore(state => state.groups);
  const internalSelectedIds = useCanvasStore(state => state.selection?.selectedIds);
  const select = useCanvasStore(state => state.select);
  const selectMultiple = useCanvasStore(state => state.selectMultiple);
  const removeWidget = useCanvasStore(state => state.removeWidget);
  const duplicateSelectedWidgets = useCanvasStore(state => state.duplicateSelectedWidgets);
  const createGroup = useCanvasStore(state => state.createGroup);
  const ungroup = useCanvasStore(state => state.ungroup);
  const toggleLock = useCanvasStore(state => state.toggleLock);
  const toggleVisibility = useCanvasStore(state => state.toggleVisibility);
  const bringToFront = useCanvasStore(state => state.bringToFront);
  const sendToBack = useCanvasStore(state => state.sendToBack);
  const updateWidget = useCanvasStore(state => state.updateWidget);

  // Use selectors to avoid re-renders on every store state change
  const setParent = useTransformStore(state => state.setParent);
  const getChildren = useTransformStore(state => state.getChildren);

  // Use external or internal selection
  const selectedIds = externalSelectedIds ?? internalSelectedIds ?? new Set<string>();

  // Build hierarchy tree
  const hierarchyTree = useMemo((): HierarchyNode[] => {
    if (!widgetsMap) return [];

    const widgets = Array.from(widgetsMap.values());
    const groups = groupsMap ? Array.from(groupsMap.values()) : [];
    const processedIds = new Set<string>();

    const buildWidgetNode = (widget: WidgetInstance, depth: number): HierarchyNode => {
      processedIds.add(widget.id);
      const childIds = getChildren(widget.id);
      const children: HierarchyNode[] = [];

      childIds.forEach(childId => {
        const child = widgetsMap.get(childId);
        if (child && !processedIds.has(childId)) {
          children.push(buildWidgetNode(child, depth + 1));
        }
      });

      children.sort((a, b) => b.zIndex - a.zIndex);

      return {
        id: widget.id,
        name: getWidgetDisplayName(widget),
        type: 'widget',
        depth,
        parentId: widget.parentId ?? null,
        children,
        locked: widget.locked,
        visible: widget.visible,
        widgetDefId: widget.widgetDefId,
        zIndex: widget.zIndex,
      };
    };

    const buildGroupNode = (group: WidgetGroup, depth: number): HierarchyNode => {
      processedIds.add(group.id);
      const children: HierarchyNode[] = [];

      group.widgetIds.forEach(widgetId => {
        const widget = widgetsMap.get(widgetId);
        if (widget && !processedIds.has(widgetId)) {
          children.push(buildWidgetNode(widget, depth + 1));
        }
      });

      children.sort((a, b) => b.zIndex - a.zIndex);

      return {
        id: group.id,
        name: group.name,
        type: 'group',
        depth,
        parentId: group.parentGroupId ?? null,
        children,
        locked: group.locked,
        visible: group.visible,
        zIndex: group.zIndex,
      };
    };

    const roots: HierarchyNode[] = [];

    // Add groups first
    groups.forEach(group => {
      if (!group.parentGroupId && !processedIds.has(group.id)) {
        roots.push(buildGroupNode(group, 0));
      }
    });

    // Add ungrouped root widgets
    widgets
      .filter(w => !w.parentId && !w.groupId && !processedIds.has(w.id))
      .forEach(w => roots.push(buildWidgetNode(w, 0)));

    // Sort by z-index (higher first)
    roots.sort((a, b) => b.zIndex - a.zIndex);

    return roots;
  }, [widgetsMap, groupsMap, getChildren]);

  // Filter nodes by search
  const filteredTree = useMemo(() => {
    if (!searchQuery.trim()) return hierarchyTree;

    const query = searchQuery.toLowerCase();
    const filterNode = (node: HierarchyNode): HierarchyNode | null => {
      const matchesSelf = node.name.toLowerCase().includes(query);
      const filteredChildren = node.children
        .map(filterNode)
        .filter((n): n is HierarchyNode => n !== null);

      if (matchesSelf || filteredChildren.length > 0) {
        return { ...node, children: filteredChildren };
      }
      return null;
    };

    return hierarchyTree
      .map(filterNode)
      .filter((n): n is HierarchyNode => n !== null);
  }, [hierarchyTree, searchQuery]);

  // Flatten tree for ancestry checks
  const flatNodeMap = useMemo(() => {
    const map = new Map<string, HierarchyNode>();
    const flatten = (nodes: HierarchyNode[]) => {
      nodes.forEach(node => {
        map.set(node.id, node);
        flatten(node.children);
      });
    };
    flatten(hierarchyTree);
    return map;
  }, [hierarchyTree]);

  // Handlers
  const toggleExpanded = useCallback((nodeId: string) => {
    setExpandedNodes(prev => {
      const next = new Set(prev);
      next.has(nodeId) ? next.delete(nodeId) : next.add(nodeId);
      return next;
    });
  }, []);

  const handleSelect = useCallback((nodeId: string, additive: boolean) => {
    if (additive) {
      const newSelection = new Set(selectedIds);
      newSelection.has(nodeId) ? newSelection.delete(nodeId) : newSelection.add(nodeId);
      selectMultiple(Array.from(newSelection));
      onSelectionChange?.(Array.from(newSelection));
    } else {
      select(nodeId);
      onSelectionChange?.([nodeId]);
    }
  }, [selectedIds, select, selectMultiple, onSelectionChange]);

  const handleDoubleClick = useCallback((nodeId: string) => {
    onItemDoubleClick?.(nodeId);
  }, [onItemDoubleClick]);

  const handleContextMenu = useCallback((e: React.MouseEvent, nodeId: string, nodeType: 'widget' | 'group') => {
    e.preventDefault();
    // Ensure the item is selected
    if (!selectedIds.has(nodeId)) {
      select(nodeId);
    }
    setContextMenu({ x: e.clientX, y: e.clientY, nodeId, nodeType });
  }, [selectedIds, select]);

  const handleDelete = useCallback((id: string) => {
    removeWidget(id);
  }, [removeWidget]);

  const handleDuplicate = useCallback((id: string) => {
    if (selectedIds.has(id)) {
      duplicateSelectedWidgets();
    }
  }, [selectedIds, duplicateSelectedWidgets]);

  const handleGroup = useCallback((ids: string[]) => {
    if (ids.length >= 2) {
      createGroup(ids);
    }
  }, [createGroup]);

  const handleUngroup = useCallback((groupId: string) => {
    ungroup(groupId);
  }, [ungroup]);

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
    if (!draggedId || draggedId === nodeId) {
      e.dataTransfer.dropEffect = 'none';
      return;
    }

    // Check if target is descendant of dragged
    const isDescendant = (parentId: string, childId: string): boolean => {
      const children = getChildren(parentId);
      for (const id of children) {
        if (id === childId) return true;
        if (isDescendant(id, childId)) return true;
      }
      return false;
    };

    if (isDescendant(draggedId, nodeId)) {
      e.dataTransfer.dropEffect = 'none';
      return;
    }

    e.dataTransfer.dropEffect = 'move';

    const rect = e.currentTarget.getBoundingClientRect();
    const y = e.clientY - rect.top;
    const height = rect.height;

    let position: 'before' | 'inside' | 'after';
    if (y < height * 0.25) position = 'before';
    else if (y > height * 0.75) position = 'after';
    else position = 'inside';

    setDragState(prev => ({ ...prev, dropTargetId: nodeId, dropPosition: position }));
  }, [dragState.draggedId, getChildren]);

  const handleDragLeave = useCallback(() => {
    setDragState(prev => ({ ...prev, dropTargetId: null, dropPosition: null }));
  }, []);

  const handleDrop = useCallback((targetNodeId: string) => (e: React.DragEvent) => {
    e.preventDefault();
    const { draggedId, dropPosition } = dragState;
    if (!draggedId) return;

    const targetNode = flatNodeMap.get(targetNodeId);
    if (!targetNode) return;

    let newParentId: string | null;
    if (dropPosition === 'inside') {
      newParentId = targetNodeId;
      setExpandedNodes(prev => new Set([...prev, targetNodeId]));
    } else {
      newParentId = targetNode.parentId;
    }

    setParent(draggedId, newParentId);
    updateWidget(draggedId, { parentId: newParentId ?? undefined });
    handleDragEnd();
  }, [dragState, flatNodeMap, setParent, updateWidget, handleDragEnd]);

  // Render tree recursively
  const renderNodes = useCallback((nodes: HierarchyNode[], depth: number = 0): React.ReactNode => {
    return nodes.map(node => {
      const isExpanded = expandedNodes.has(node.id);
      const isSelected = selectedIds.has(node.id);
      const isDragging = dragState.draggedId === node.id;
      const isDropTarget = dragState.dropTargetId === node.id;
      const widget = widgetsMap?.get(node.id);
      const group = groupsMap?.get(node.id);

      return (
        <div key={node.id}>
          <TreeNode
            node={node}
            expanded={isExpanded}
            selected={isSelected}
            depth={depth}
            compact={compact}
            onToggle={() => toggleExpanded(node.id)}
            onSelect={(additive) => handleSelect(node.id, additive)}
            onDoubleClick={() => handleDoubleClick(node.id)}
            onContextMenu={(e) => handleContextMenu(e, node.id, node.type)}
            onToggleLock={() => toggleLock(node.id)}
            onToggleVisibility={() => toggleVisibility(node.id)}
            isDragging={isDragging}
            isDropTarget={isDropTarget}
            dropPosition={isDropTarget ? dragState.dropPosition : null}
            onDragStart={handleDragStart(node.id)}
            onDragEnd={handleDragEnd}
            onDragOver={handleDragOver(node.id)}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop(node.id)}
            accentColor={accentColor}
          />
          {isExpanded && node.children.length > 0 && (
            <div>{renderNodes(node.children, depth + 1)}</div>
          )}
        </div>
      );
    });
  }, [
    expandedNodes, selectedIds, dragState, widgetsMap, groupsMap, compact,
    toggleExpanded, handleSelect, handleDoubleClick, handleContextMenu,
    toggleLock, toggleVisibility, handleDragStart, handleDragEnd,
    handleDragOver, handleDragLeave, handleDrop, accentColor,
  ]);

  return (
    <div
      className={`sn-hierarchy-panel ${className}`}
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        background: 'rgba(15, 23, 42, 0.6)',
        backdropFilter: 'blur(12px)',
        borderRadius: 12,
        overflow: 'hidden',
        ...style,
      }}
    >
      {/* Header */}
      {showHeader && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 16px',
          borderBottom: '1px solid rgba(148, 163, 184, 0.1)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <SNIcon name="layers" size="sm" />
            <span style={{ fontSize: 14, fontWeight: 600, color: '#f1f5f9' }}>
              Hierarchy
            </span>
            <span style={{
              padding: '2px 6px',
              borderRadius: 4,
              background: 'rgba(139, 92, 246, 0.2)',
              color: '#a78bfa',
              fontSize: 11,
              fontWeight: 500,
            }}>
              {flatNodeMap.size}
            </span>
          </div>
          <button
            onClick={() => setExpandedNodes(new Set())}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 28,
              height: 28,
              padding: 0,
              background: 'transparent',
              border: 'none',
              borderRadius: 6,
              color: '#94a3b8',
              cursor: 'pointer',
            }}
            title="Collapse all"
          >
            <SNIcon name="minimize2" size="sm" />
          </button>
        </div>
      )}

      {/* Search */}
      {showSearch && (
        <div style={{ padding: '8px 12px', borderBottom: '1px solid rgba(148, 163, 184, 0.05)' }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '6px 10px',
            background: 'rgba(30, 41, 59, 0.6)',
            borderRadius: 8,
          }}>
            <SNIcon name="search" size="sm" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search items..."
              style={{
                flex: 1,
                background: 'transparent',
                border: 'none',
                outline: 'none',
                color: '#e2e8f0',
                fontSize: 13,
              }}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  width: 18,
                  height: 18,
                  padding: 0,
                  background: 'rgba(148, 163, 184, 0.2)',
                  border: 'none',
                  borderRadius: 9,
                  color: '#94a3b8',
                  cursor: 'pointer',
                }}
              >
                <SNIcon name="x" size="xs" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Tree content */}
      <div style={{
        flex: 1,
        overflow: 'auto',
        padding: 8,
      }}>
        {filteredTree.length === 0 ? (
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 32,
            color: '#64748b',
            textAlign: 'center',
          }}>
            <SNIcon name="layers" size="lg" />
            <p style={{ margin: '12px 0 0', color: '#94a3b8', fontSize: 14 }}>
              {searchQuery ? 'No matching items' : 'No items on canvas'}
            </p>
            <p style={{ margin: '4px 0 0', fontSize: 12 }}>
              {searchQuery ? 'Try a different search term' : 'Add widgets to see them here'}
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {renderNodes(filteredTree)}
          </div>
        )}
      </div>

      {/* Context Menu */}
      {contextMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          nodeId={contextMenu.nodeId}
          nodeType={contextMenu.nodeType}
          onClose={() => setContextMenu(null)}
          onDelete={handleDelete}
          onDuplicate={handleDuplicate}
          onGroup={handleGroup}
          onUngroup={handleUngroup}
          onLock={toggleLock}
          onHide={toggleVisibility}
          onBringToFront={bringToFront}
          onSendToBack={sendToBack}
          isLocked={flatNodeMap.get(contextMenu.nodeId)?.locked ?? false}
          isVisible={flatNodeMap.get(contextMenu.nodeId)?.visible !== false}
          selectedIds={selectedIds}
        />
      )}
    </div>
  );
};

export default HierarchyPanel;
