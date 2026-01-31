/**
 * StickerNest Widget Lab - Enhanced Outliner
 *
 * Hierarchical tree view with:
 * - Canvas items (stickers, widgets, groups)
 * - Systems panel (EventBus, DataStore, Runtime)
 * - Search and filter
 * - Status indicators
 */

import React, { useState, useMemo, useCallback } from 'react';
import { SNIcon } from '../../../shared-ui/SNIcon';
import { theme } from '../../theme';
import type { WidgetLabSession, SystemStatus } from '../../../types/widgetLabExtended';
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
}

interface OutlinerNode {
  id: string;
  name: string;
  type: 'widget' | 'group' | 'system';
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
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  // Build hierarchy tree
  const hierarchyTree = useMemo((): OutlinerNode[] => {
    if (!widgetsMap) return [];

    const widgets = Array.from(widgetsMap.values());
    const groups = groupsMap ? Array.from(groupsMap.values()) : [];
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

    const buildWidgetNode = (widget: WidgetInstance, depth: number): OutlinerNode => {
      processedIds.add(widget.id);
      const childIds = transformStore.getChildren(widget.id);
      const children: OutlinerNode[] = [];

      childIds.forEach(childId => {
        const child = widgetsMap.get(childId);
        if (child && !processedIds.has(childId)) {
          children.push(buildWidgetNode(child, depth + 1));
        }
      });

      // Determine what sub-items this widget has
      const hasState = true; // Assume all widgets can have state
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
        const widget = widgetsMap.get(widgetId);
        if (widget && !processedIds.has(widgetId)) {
          children.push(buildWidgetNode(widget, depth + 1));
        }
      });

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

    return roots;
  }, [widgetsMap, groupsMap, transformStore]);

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

  // Get flat node count
  const nodeCount = useMemo(() => {
    let count = 0;
    const countNodes = (nodes: OutlinerNode[]) => {
      nodes.forEach(node => {
        count++;
        countNodes(node.children);
      });
    };
    countNodes(hierarchyTree);
    return count;
  }, [hierarchyTree]);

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
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '8px 12px',
          background: theme.bg.tertiary,
          borderRadius: 8,
          marginBottom: 8,
        }}>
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
            {nodeCount}
          </span>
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
              onSelect={onSelectNode}
              onToggleExpand={onToggleExpand}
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
          status={session.systems.eventBus.status}
        />
        <SystemItem
          name="DataStore"
          icon="database"
          status={session.systems.dataStore.status}
        />
        <SystemItem
          name="Runtime"
          icon="zap"
          status={session.systems.runtime.status}
        />

        {/* Add New Button */}
        <button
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
}

const OutlinerTreeNode: React.FC<OutlinerTreeNodeProps> = ({
  node,
  session,
  onSelect,
  onToggleExpand,
}) => {
  const isExpanded = session.expandedNodeIds.has(node.id);
  const isSelected = session.selectedNodeIds.has(node.id);
  const hasChildren = node.children.length > 0;
  const indent = node.depth * 16;

  // Check if this is a "Sticker" type (has State/Behaviors)
  const isSticker = node.name.toLowerCase().includes('sticker') || node.hasBehaviors;

  return (
    <div>
      <div
        onClick={() => onSelect(node.id)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 8px',
          paddingLeft: 8 + indent,
          background: isSelected ? theme.accentPurpleMuted : 'transparent',
          borderRadius: 6,
          cursor: 'pointer',
          transition: 'background 0.1s',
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
            if (hasChildren || isSticker) onToggleExpand(node.id);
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
            color: (hasChildren || isSticker) ? theme.text.tertiary : 'transparent',
            cursor: (hasChildren || isSticker) ? 'pointer' : 'default',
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
          background: isSelected ? theme.accentPurple + '30' : 'rgba(100, 116, 139, 0.15)',
          color: isSelected ? theme.accentPurple : theme.text.secondary,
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
        }}>
          {isSticker ? `Sticker: ${node.name}` : node.name}
        </span>

        {/* Status Badge */}
        {node.status === 'warning' && (
          <SNIcon name="alertTriangle" size="xs" style={{ color: theme.warning }} />
        )}
        {node.status === 'error' && (
          <SNIcon name="alertCircle" size="xs" style={{ color: theme.error }} />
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

      {/* Child Nodes */}
      {isExpanded && hasChildren && (
        <div>
          {node.children.map(child => (
            <OutlinerTreeNode
              key={child.id}
              node={child}
              session={session}
              onSelect={onSelect}
              onToggleExpand={onToggleExpand}
            />
          ))}
        </div>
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
}

const SystemItem: React.FC<SystemItemProps> = ({ name, icon, status }) => {
  const statusColors: Record<SystemStatus, string> = {
    active: theme.success,
    idle: theme.warning,
    error: theme.error,
    disconnected: theme.text.tertiary,
  };

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '6px 12px',
        borderRadius: 6,
        cursor: 'pointer',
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
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 16,
          height: 16,
          padding: 0,
          background: 'transparent',
          border: 'none',
          color: theme.text.tertiary,
          cursor: 'pointer',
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
  );
};

export default LabOutliner;
