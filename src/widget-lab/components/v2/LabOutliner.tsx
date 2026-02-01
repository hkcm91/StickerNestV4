/**
 * StickerNest Widget Lab - Enhanced Outliner
 *
 * Hierarchical tree view with:
 * - Canvas items (stickers, widgets, groups)
 * - Planned/slot nodes (placeholders for future widgets)
 * - Systems panel (EventBus, DataStore, Runtime)
 * - Context menu with "Add Planned Child"
 * - Search and filter
 * - Status indicators
 */

import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { SNIcon } from '../../../shared-ui/SNIcon';
import { theme } from '../../theme';
import type {
  WidgetLabSession,
  SystemStatus,
  PlannedNode,
  PlannedNodeStatus,
} from '../../../types/widgetLabExtended';
import type { WidgetInstance, WidgetGroup } from '../../../types/domain';

// =============================================================================
// TYPES
// =============================================================================

export interface LabOutlinerProps {
  session: WidgetLabSession;
  widgetsMap: Map<string, WidgetInstance> | null;
  groupsMap: Map<string, WidgetGroup> | null;
  transformStore: {
    getChildren: (id: string) => string[];
  };
  onSelectNode: (nodeId: string) => void;
  onToggleExpand: (nodeId: string) => void;
  // Planned node actions
  onAddPlannedChild: (parentId: string | null) => void;
  onRemovePlannedNode: (nodeId: string) => void;
  onGeneratePlannedNode: (nodeId: string) => void;
  onSelectPlannedNode: (nodeId: string) => void;
  // System status (separate from session to avoid history pollution)
  systemStatus?: WidgetLabSession['systems'];
}

interface OutlinerNode {
  id: string;
  name: string;
  type: 'widget' | 'group' | 'system' | 'planned';
  icon: string;
  depth: number;
  parentId: string | null;
  children: OutlinerNode[];
  status?: 'valid' | 'warning' | 'error';
  systemStatus?: SystemStatus;
  hasState?: boolean;
  hasBehaviors?: boolean;
  hasWidget?: boolean;
  hasData?: boolean;
  // Planned node specific
  plannedStatus?: PlannedNodeStatus;
  plannedNode?: PlannedNode;
}

interface ContextMenuState {
  x: number;
  y: number;
  nodeId: string;
  nodeType: OutlinerNode['type'];
  parentId: string | null;
}

// =============================================================================
// COMPONENT
// =============================================================================

export const LabOutliner: React.FC<LabOutlinerProps> = ({
  session,
  widgetsMap,
  groupsMap,
  transformStore,
  onSelectNode,
  onToggleExpand,
  onAddPlannedChild,
  onRemovePlannedNode,
  onGeneratePlannedNode,
  onSelectPlannedNode,
  systemStatus,
}) => {
  // Use provided systemStatus or fall back to session.systems
  const systems = systemStatus ?? session.systems;
  const [searchQuery, setSearchQuery] = useState('');
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);

  // Get planned nodes from session
  const plannedNodesMap = session.plannedNodes.nodes;

  // Build hierarchy tree including planned nodes
  const hierarchyTree = useMemo((): OutlinerNode[] => {
    const widgets = widgetsMap ? Array.from(widgetsMap.values()) : [];
    const groups = groupsMap ? Array.from(groupsMap.values()) : [];
    const plannedNodes = Array.from(plannedNodesMap.values());
    const processedIds = new Set<string>();

    const getWidgetIcon = (widgetDefId: string): string => {
      const id = widgetDefId.toLowerCase();
      if (id.includes('sticker') || id.includes('image')) return 'image';
      if (id.includes('text')) return 'type';
      if (id.includes('calendar')) return 'calendar';
      if (id.includes('cat') || id.includes('pet')) return 'heart';
      if (id.includes('button')) return 'pointer';
      if (id.includes('input')) return 'edit3';
      return 'widget';
    };

    const getPlannedIcon = (category?: string): string => {
      switch (category) {
        case 'display': return 'monitor';
        case 'input': return 'edit3';
        case 'data': return 'database';
        case 'behavior': return 'zap';
        case 'ai': return 'cpu';
        case 'connector': return 'link';
        case 'container': return 'layout';
        case 'utility': return 'tool';
        default: return 'plus-square';
      }
    };

    // Get planned children for a parent
    const getPlannedChildren = (parentId: string | null, depth: number): OutlinerNode[] => {
      return plannedNodes
        .filter(p => p.parentId === parentId)
        .sort((a, b) => a.order - b.order)
        .map(planned => ({
          id: planned.id,
          name: planned.name,
          type: 'planned' as const,
          icon: getPlannedIcon(planned.suggestedCategory),
          depth,
          parentId: planned.parentId,
          children: getPlannedChildren(planned.id, depth + 1),
          plannedStatus: planned.status,
          plannedNode: planned,
        }));
    };

    const buildWidgetNode = (widget: WidgetInstance, depth: number): OutlinerNode => {
      processedIds.add(widget.id);
      const childIds = transformStore.getChildren(widget.id);
      const children: OutlinerNode[] = [];

      // Add real widget children
      childIds.forEach(childId => {
        const child = widgetsMap?.get(childId);
        if (child && !processedIds.has(childId)) {
          children.push(buildWidgetNode(child, depth + 1));
        }
      });

      // Add planned children for this widget
      children.push(...getPlannedChildren(widget.id, depth + 1));

      const hasState = true;
      const hasBehaviors = widget.widgetDefId?.includes('sticker') ?? false;
      const hasWidget = !widget.widgetDefId?.includes('sticker');
      const hasData = true;

      return {
        id: widget.id,
        name: widget.name || widget.widgetDefId?.split('/').pop() || 'Widget',
        type: 'widget',
        icon: getWidgetIcon(widget.widgetDefId || ''),
        depth,
        parentId: widget.parentId ?? null,
        children,
        hasState,
        hasBehaviors,
        hasWidget,
        hasData,
      };
    };

    const buildGroupNode = (group: WidgetGroup, depth: number): OutlinerNode => {
      processedIds.add(group.id);
      const children: OutlinerNode[] = [];

      group.widgetIds.forEach(widgetId => {
        const widget = widgetsMap?.get(widgetId);
        if (widget && !processedIds.has(widgetId)) {
          children.push(buildWidgetNode(widget, depth + 1));
        }
      });

      // Add planned children for this group
      children.push(...getPlannedChildren(group.id, depth + 1));

      return {
        id: group.id,
        name: group.name,
        type: 'group',
        icon: 'folder',
        depth,
        parentId: group.parentGroupId ?? null,
        children,
      };
    };

    const roots: OutlinerNode[] = [];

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

    // Add root-level planned nodes (no parent)
    roots.push(...getPlannedChildren(null, 0));

    return roots;
  }, [widgetsMap, groupsMap, transformStore, plannedNodesMap]);

  // Filter nodes by search
  const filteredTree = useMemo(() => {
    if (!searchQuery.trim()) return hierarchyTree;

    const query = searchQuery.toLowerCase();
    const filterNode = (node: OutlinerNode): OutlinerNode | null => {
      const matchesSelf = node.name.toLowerCase().includes(query);
      const filteredChildren = node.children
        .map(filterNode)
        .filter((n): n is OutlinerNode => n !== null);

      if (matchesSelf || filteredChildren.length > 0) {
        return { ...node, children: filteredChildren };
      }
      return null;
    };

    return hierarchyTree
      .map(filterNode)
      .filter((n): n is OutlinerNode => n !== null);
  }, [hierarchyTree, searchQuery]);

  // Count nodes (including planned)
  const { realCount, plannedCount } = useMemo(() => {
    let real = 0;
    let planned = 0;
    const countNodes = (nodes: OutlinerNode[]) => {
      nodes.forEach(node => {
        if (node.type === 'planned') {
          planned++;
        } else {
          real++;
        }
        countNodes(node.children);
      });
    };
    countNodes(hierarchyTree);
    return { realCount: real, plannedCount: planned };
  }, [hierarchyTree]);

  // Context menu handler
  const handleContextMenu = useCallback((
    e: React.MouseEvent,
    nodeId: string,
    nodeType: OutlinerNode['type'],
    parentId: string | null
  ) => {
    e.preventDefault();
    setContextMenu({ x: e.clientX, y: e.clientY, nodeId, nodeType, parentId });
  }, []);

  const closeContextMenu = useCallback(() => {
    setContextMenu(null);
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Header */}
      <div style={{
        padding: '12px 16px',
        borderBottom: `1px solid ${theme.border}`,
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 12,
        }}>
          <span style={{
            fontSize: 13,
            fontWeight: 600,
            color: theme.text.primary,
          }}>
            Outliner
          </span>
        </div>

        {/* Search */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '8px 10px',
          background: theme.bg.tertiary,
          borderRadius: 8,
        }}>
          <SNIcon name="search" size="sm" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search..."
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              outline: 'none',
              color: theme.text.primary,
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
                width: 16,
                height: 16,
                padding: 0,
                background: 'rgba(148, 163, 184, 0.2)',
                border: 'none',
                borderRadius: 8,
                color: theme.text.tertiary,
                cursor: 'pointer',
              }}
            >
              <SNIcon name="x" size="xs" />
            </button>
          )}
        </div>
      </div>

      {/* Tree Content */}
      <div style={{ flex: 1, overflow: 'auto', padding: 8 }}>
        {/* Canvas Item */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '8px 12px',
            background: theme.bg.tertiary,
            borderRadius: 8,
            marginBottom: 8,
            cursor: 'pointer',
          }}
          onContextMenu={(e) => handleContextMenu(e, 'canvas-root', 'widget', null)}
        >
          <SNIcon name="layout" size="sm" />
          <span style={{
            flex: 1,
            fontSize: 13,
            fontWeight: 500,
            color: theme.text.primary,
          }}>
            {session.name || 'Canvas'}
          </span>
          <span style={{
            padding: '2px 6px',
            background: theme.accentPurpleMuted,
            borderRadius: 4,
            fontSize: 10,
            color: theme.accentPurple,
          }}>
            {realCount}
          </span>
          {plannedCount > 0 && (
            <span style={{
              padding: '2px 6px',
              background: 'rgba(59, 130, 246, 0.15)',
              borderRadius: 4,
              fontSize: 10,
              color: theme.accent,
            }}>
              +{plannedCount} planned
            </span>
          )}
        </div>

        {/* Hierarchy Items */}
        {filteredTree.length === 0 ? (
          <div style={{
            padding: 24,
            textAlign: 'center',
            color: theme.text.tertiary,
            fontSize: 13,
          }}>
            {searchQuery ? 'No matching items' : 'No items on canvas'}
          </div>
        ) : (
          filteredTree.map(node => (
            <OutlinerTreeNode
              key={node.id}
              node={node}
              session={session}
              onSelect={node.type === 'planned' ? onSelectPlannedNode : onSelectNode}
              onToggleExpand={onToggleExpand}
              onContextMenu={handleContextMenu}
              onAddPlannedChild={onAddPlannedChild}
              onGeneratePlannedNode={onGeneratePlannedNode}
            />
          ))
        )}
      </div>

      {/* Systems Panel */}
      <div style={{
        borderTop: `1px solid ${theme.border}`,
        padding: 8,
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '8px 12px',
          marginBottom: 4,
        }}>
          <SNIcon name="cpu" size="sm" />
          <span style={{
            fontSize: 12,
            fontWeight: 600,
            color: theme.text.secondary,
          }}>
            Systems
          </span>
        </div>

        <SystemItem
          name="EventBus"
          icon="radio"
          status={systems.eventBus.status}
          stats={systems.eventBus.stats}
        />
        <SystemItem
          name="DataStore"
          icon="database"
          status={systems.dataStore.status}
          stats={systems.dataStore.stats}
        />
        <SystemItem
          name="Runtime"
          icon="zap"
          status={systems.runtime.status}
          stats={systems.runtime.stats}
        />

        {/* Add New Button */}
        <button
          onClick={() => onAddPlannedChild(null)}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            width: '100%',
            padding: '10px 12px',
            marginTop: 8,
            background: 'transparent',
            border: `1px dashed ${theme.border}`,
            borderRadius: 8,
            color: theme.text.tertiary,
            fontSize: 12,
            cursor: 'pointer',
            transition: 'all 0.15s',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.borderColor = theme.accentPurple;
            e.currentTarget.style.color = theme.accentPurple;
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.borderColor = theme.border;
            e.currentTarget.style.color = theme.text.tertiary;
          }}
        >
          <SNIcon name="plus" size="sm" />
          Add New
        </button>
      </div>

      {/* Context Menu */}
      {contextMenu && (
        <OutlinerContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          nodeId={contextMenu.nodeId}
          nodeType={contextMenu.nodeType}
          onClose={closeContextMenu}
          onAddPlannedChild={() => {
            onAddPlannedChild(contextMenu.nodeId === 'canvas-root' ? null : contextMenu.nodeId);
            closeContextMenu();
          }}
          onRemovePlannedNode={() => {
            onRemovePlannedNode(contextMenu.nodeId);
            closeContextMenu();
          }}
          onGenerate={() => {
            onGeneratePlannedNode(contextMenu.nodeId);
            closeContextMenu();
          }}
        />
      )}
    </div>
  );
};

// =============================================================================
// SUB-COMPONENTS
// =============================================================================

interface OutlinerTreeNodeProps {
  node: OutlinerNode;
  session: WidgetLabSession;
  onSelect: (nodeId: string) => void;
  onToggleExpand: (nodeId: string) => void;
  onContextMenu: (
    e: React.MouseEvent,
    nodeId: string,
    nodeType: OutlinerNode['type'],
    parentId: string | null
  ) => void;
  onAddPlannedChild: (parentId: string | null) => void;
  onGeneratePlannedNode: (nodeId: string) => void;
}

const OutlinerTreeNode: React.FC<OutlinerTreeNodeProps> = ({
  node,
  session,
  onSelect,
  onToggleExpand,
  onContextMenu,
  onAddPlannedChild,
  onGeneratePlannedNode,
}) => {
  const isExpanded = session.expandedNodeIds.has(node.id);
  const isSelected = node.type === 'planned'
    ? session.plannedNodes.selectedPlannedId === node.id
    : session.selectedNodeIds.has(node.id);
  const hasChildren = node.children.length > 0;
  const indent = node.depth * 16;
  const isPlanned = node.type === 'planned';

  // Check if this is a "Sticker" type (has State/Behaviors)
  const isSticker = node.name.toLowerCase().includes('sticker') || node.hasBehaviors;

  // Planned node status styling
  const getPlannedStatusColor = (status?: PlannedNodeStatus): string => {
    switch (status) {
      case 'empty': return theme.text.tertiary;
      case 'described': return theme.accent;
      case 'generating': return theme.warning;
      case 'generated': return theme.success;
      case 'confirmed': return theme.accentPurple;
      case 'error': return theme.error;
      default: return theme.text.tertiary;
    }
  };

  return (
    <div>
      <div
        onClick={() => onSelect(node.id)}
        onContextMenu={(e) => onContextMenu(e, node.id, node.type, node.parentId)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 8px',
          paddingLeft: 8 + indent,
          background: isSelected
            ? isPlanned
              ? 'rgba(59, 130, 246, 0.15)'
              : theme.accentPurpleMuted
            : 'transparent',
          borderRadius: 6,
          cursor: 'pointer',
          transition: 'background 0.1s',
          // Planned nodes have dashed border
          border: isPlanned ? `1px dashed ${getPlannedStatusColor(node.plannedStatus)}` : '1px solid transparent',
          opacity: isPlanned && node.plannedStatus === 'empty' ? 0.7 : 1,
        }}
        onMouseEnter={(e) => {
          if (!isSelected) e.currentTarget.style.background = 'rgba(148, 163, 184, 0.08)';
        }}
        onMouseLeave={(e) => {
          if (!isSelected) e.currentTarget.style.background = 'transparent';
        }}
      >
        {/* Expand/Collapse */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            if (hasChildren || isSticker || isPlanned) onToggleExpand(node.id);
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 16,
            height: 16,
            padding: 0,
            background: 'transparent',
            border: 'none',
            color: (hasChildren || isSticker || isPlanned) ? theme.text.tertiary : 'transparent',
            cursor: (hasChildren || isSticker || isPlanned) ? 'pointer' : 'default',
            transform: isExpanded ? 'rotate(90deg)' : 'none',
            transition: 'transform 0.15s',
          }}
        >
          <SNIcon name="chevronRight" size="xs" />
        </button>

        {/* Icon */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 20,
          height: 20,
          borderRadius: 4,
          background: isPlanned
            ? `${getPlannedStatusColor(node.plannedStatus)}20`
            : isSelected
              ? theme.accentPurple + '30'
              : 'rgba(100, 116, 139, 0.15)',
          color: isPlanned
            ? getPlannedStatusColor(node.plannedStatus)
            : isSelected
              ? theme.accentPurple
              : theme.text.secondary,
          // Planned nodes have dashed icon border
          border: isPlanned ? `1px dashed ${getPlannedStatusColor(node.plannedStatus)}50` : 'none',
        }}>
          <SNIcon name={node.icon as any} size="xs" />
        </div>

        {/* Name */}
        <span style={{
          flex: 1,
          fontSize: 12,
          color: isSelected ? theme.text.primary : theme.text.secondary,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          fontStyle: isPlanned ? 'italic' : 'normal',
        }}>
          {isPlanned && '[ '}
          {isSticker ? `Sticker: ${node.name}` : node.name}
          {isPlanned && ' ]'}
        </span>

        {/* Planned Status Badge */}
        {isPlanned && node.plannedStatus && (
          <span style={{
            padding: '1px 5px',
            borderRadius: 3,
            fontSize: 9,
            fontWeight: 500,
            background: `${getPlannedStatusColor(node.plannedStatus)}20`,
            color: getPlannedStatusColor(node.plannedStatus),
            textTransform: 'uppercase',
          }}>
            {node.plannedStatus}
          </span>
        )}

        {/* Generate Button for described planned nodes */}
        {isPlanned && (node.plannedStatus === 'described' || node.plannedStatus === 'error') && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onGeneratePlannedNode(node.id);
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 20,
              height: 20,
              padding: 0,
              background: theme.accentPurple,
              border: 'none',
              borderRadius: 4,
              color: 'white',
              cursor: 'pointer',
            }}
            title="Generate Widget"
          >
            <SNIcon name="play" size="xs" />
          </button>
        )}

        {/* Status Badge */}
        {node.status === 'warning' && (
          <SNIcon name="alertTriangle" size="xs" style={{ color: theme.warning }} />
        )}
        {node.status === 'error' && (
          <SNIcon name="alertCircle" size="xs" style={{ color: theme.error }} />
        )}

        {/* Add Child Button (on hover) */}
        {!isPlanned && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onAddPlannedChild(node.id);
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 18,
              height: 18,
              padding: 0,
              background: 'transparent',
              border: `1px dashed ${theme.border}`,
              borderRadius: 4,
              color: theme.text.tertiary,
              cursor: 'pointer',
              opacity: 0.5,
              transition: 'opacity 0.15s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.opacity = '1';
              e.currentTarget.style.borderColor = theme.accent;
              e.currentTarget.style.color = theme.accent;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.opacity = '0.5';
              e.currentTarget.style.borderColor = theme.border;
              e.currentTarget.style.color = theme.text.tertiary;
            }}
            title="Add Planned Child"
          >
            <SNIcon name="plus" size="xs" />
          </button>
        )}
      </div>

      {/* Expanded Sub-items for Stickers */}
      {isExpanded && isSticker && (
        <div style={{ marginLeft: indent + 24 }}>
          {node.hasState && (
            <SubItem icon="database" label="State" />
          )}
          {node.hasBehaviors && (
            <SubItem icon="zap" label="Behaviors" />
          )}
          {node.hasWidget && (
            <SubItem icon="widget" label="Widget" />
          )}
          {node.hasData && (
            <SubItem icon="file-text" label="Data" />
          )}
        </div>
      )}

      {/* Expanded planned node shows description preview */}
      {isExpanded && isPlanned && node.plannedNode && (
        <div style={{
          marginLeft: indent + 24,
          padding: '6px 8px',
          fontSize: 11,
          color: theme.text.tertiary,
          fontStyle: 'italic',
        }}>
          {node.plannedNode.description || 'No description yet...'}
        </div>
      )}

      {/* Child Nodes */}
      {isExpanded && hasChildren && (
        <div>
          {node.children.map(child => (
            <OutlinerTreeNode
              key={child.id}
              node={child}
              session={session}
              onSelect={child.type === 'planned'
                ? (id) => onSelect(id) // Will be handled by parent
                : onSelect}
              onToggleExpand={onToggleExpand}
              onContextMenu={onContextMenu}
              onAddPlannedChild={onAddPlannedChild}
              onGeneratePlannedNode={onGeneratePlannedNode}
            />
          ))}
        </div>
      )}
    </div>
  );
};

interface OutlinerContextMenuProps {
  x: number;
  y: number;
  nodeId: string;
  nodeType: OutlinerNode['type'];
  onClose: () => void;
  onAddPlannedChild: () => void;
  onRemovePlannedNode: () => void;
  onGenerate: () => void;
}

const OutlinerContextMenu: React.FC<OutlinerContextMenuProps> = ({
  x,
  y,
  nodeId,
  nodeType,
  onClose,
  onAddPlannedChild,
  onRemovePlannedNode,
  onGenerate,
}) => {
  const menuRef = useRef<HTMLDivElement>(null);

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

  const MenuItem: React.FC<{
    icon: string;
    label: string;
    onClick: () => void;
    danger?: boolean;
    accent?: boolean;
  }> = ({ icon, label, onClick, danger, accent }) => (
    <button
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        width: '100%',
        padding: '8px 12px',
        background: 'transparent',
        border: 'none',
        borderRadius: 4,
        color: danger ? theme.error : accent ? theme.accent : theme.text.primary,
        fontSize: 12,
        cursor: 'pointer',
        textAlign: 'left',
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.background = 'rgba(148, 163, 184, 0.1)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.background = 'transparent';
      }}
    >
      <SNIcon name={icon as any} size="sm" />
      {label}
    </button>
  );

  return (
    <div
      ref={menuRef}
      style={{
        position: 'fixed',
        left: x,
        top: y,
        minWidth: 180,
        background: theme.bg.secondary,
        border: `1px solid ${theme.border}`,
        borderRadius: 8,
        padding: 4,
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
        zIndex: 10000,
      }}
    >
      <MenuItem
        icon="plus-square"
        label="Add Planned Child"
        onClick={onAddPlannedChild}
        accent
      />
      {nodeType === 'planned' && (
        <>
          <MenuItem
            icon="play"
            label="Generate Widget"
            onClick={onGenerate}
          />
          <div style={{
            height: 1,
            background: theme.border,
            margin: '4px 8px',
          }} />
          <MenuItem
            icon="trash2"
            label="Remove Planned"
            onClick={onRemovePlannedNode}
            danger
          />
        </>
      )}
    </div>
  );
};

interface SubItemProps {
  icon: string;
  label: string;
}

const SubItem: React.FC<SubItemProps> = ({ icon, label }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      padding: '4px 8px',
      fontSize: 11,
      color: theme.text.tertiary,
    }}
  >
    <SNIcon name={icon as any} size="xs" />
    <span>{label}</span>
  </div>
);

interface SystemItemProps {
  name: string;
  icon: string;
  status: SystemStatus;
  stats?: Record<string, number | string>;
}

const SystemItem: React.FC<SystemItemProps> = ({ name, icon, status, stats }) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const statusColors: Record<SystemStatus, string> = {
    active: theme.success,
    idle: theme.warning,
    error: theme.error,
    disconnected: theme.text.tertiary,
  };

  const hasStats = stats && Object.keys(stats).length > 0;

  return (
    <div>
      <div
        onClick={() => hasStats && setIsExpanded(!isExpanded)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '6px 12px',
          borderRadius: 6,
          cursor: hasStats ? 'pointer' : 'default',
          transition: 'background 0.1s',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = 'rgba(148, 163, 184, 0.08)';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'transparent';
        }}
      >
        <button
          onClick={(e) => {
            e.stopPropagation();
            if (hasStats) setIsExpanded(!isExpanded);
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 16,
            height: 16,
            padding: 0,
            background: 'transparent',
            border: 'none',
            color: hasStats ? theme.text.tertiary : 'transparent',
            cursor: hasStats ? 'pointer' : 'default',
            transform: isExpanded ? 'rotate(90deg)' : 'none',
            transition: 'transform 0.15s',
          }}
        >
          <SNIcon name="chevronRight" size="xs" />
        </button>
        <SNIcon name={icon as any} size="sm" />
        <span style={{
          flex: 1,
          fontSize: 12,
          color: theme.text.secondary,
        }}>
          {name}
        </span>
        <span
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: statusColors[status],
          }}
        />
      </div>

      {/* Expanded Stats */}
      {isExpanded && hasStats && (
        <div style={{ marginLeft: 36, paddingBottom: 4 }}>
          {Object.entries(stats).map(([key, value]) => (
            <div
              key={key}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '3px 8px',
                fontSize: 11,
                color: theme.text.tertiary,
              }}
            >
              <span>{formatStatKey(key)}</span>
              <span style={{ color: theme.text.secondary, fontFamily: 'monospace' }}>
                {value}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// Helper to format stat keys for display
function formatStatKey(key: string): string {
  // Convert camelCase to Title Case
  return key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
}

export default LabOutliner;
