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
 * - Reparenting via drag-drop (future)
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
}

const TreeNode: React.FC<TreeNodeProps> = ({
  node,
  expanded,
  selected,
  onToggle,
  onSelect,
  compact = false,
}) => {
  const hasChildren = node.children && node.children.length > 0;
  const indent = node.depth * (compact ? 16 : 20);

  return (
    <button
      onClick={onSelect}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        width: '100%',
        minHeight: compact ? 36 : 44, // Touch-friendly target
        padding: `8px 12px 8px ${12 + indent}px`,
        background: selected
          ? 'rgba(139, 92, 246, 0.15)'
          : 'transparent',
        border: 'none',
        borderRadius: 8,
        color: selected ? '#a78bfa' : '#f1f5f9',
        fontSize: compact ? 13 : 14,
        textAlign: 'left',
        cursor: 'pointer',
        transition: 'background 0.1s ease',
        opacity: node.visible === false ? 0.5 : 1,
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
    </button>
  );
};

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

  // Get widget data from stores
  const widgetCount = useCanvasStore(state => state?.widgets?.size ?? 0);
  const transformStore = useTransformStore();
  const transformVersion = transformStore.version;

  // Build hierarchy tree
  const hierarchyTree = useMemo((): HierarchyNode[] => {
    const storeState = useCanvasStore.getState();
    if (!storeState?.widgets) return [];

    const widgets = Array.from(storeState.widgets.values());
    const widgetsMap = storeState.widgets;
    const processedIds = new Set<string>();

    const getChildren = (widgetId: string): string[] => {
      return transformStore.getChildren(widgetId);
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
  }, [widgetCount, transformVersion, transformStore]);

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
    // Also select in canvas store
    useCanvasStore.getState().select(nodeId);
  }, [onSelect]);

  // Render tree recursively
  const renderNodes = useCallback((nodes: HierarchyNode[]): React.ReactNode => {
    return nodes.map(node => {
      const isExpanded = expandedNodes.has(node.id);
      const isSelected = selectedIds.has(node.id);

      return (
        <div key={node.id}>
          <TreeNode
            node={node}
            expanded={isExpanded}
            selected={isSelected}
            onToggle={() => toggleExpanded(node.id)}
            onSelect={() => handleSelect(node.id)}
            compact={compact}
          />
          {isExpanded && node.children && (
            <div style={{ marginLeft: 0 }}>
              {renderNodes(node.children)}
            </div>
          )}
        </div>
      );
    });
  }, [expandedNodes, selectedIds, toggleExpanded, handleSelect, compact]);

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
