/**
 * StickerNest - useGraphLayout Hook
 * Manages node positions and layout algorithms for the graph view
 */

import { useState, useCallback, useMemo, useEffect } from 'react';

export interface GraphNodePosition {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface GraphLayoutConfig {
  nodeWidth: number;
  nodeHeight: number;
  horizontalSpacing: number;
  verticalSpacing: number;
  padding: number;
}

export interface UseGraphLayoutOptions {
  nodes: Array<{ id: string; parentId?: string | null }>;
  config?: Partial<GraphLayoutConfig>;
}

export interface UseGraphLayoutReturn {
  positions: Map<string, GraphNodePosition>;
  containerSize: { width: number; height: number };
  updateNodePosition: (id: string, x: number, y: number) => void;
  resetLayout: () => void;
  autoLayout: () => void;
}

const DEFAULT_CONFIG: GraphLayoutConfig = {
  nodeWidth: 200,
  nodeHeight: 80,
  horizontalSpacing: 100,
  verticalSpacing: 60,
  padding: 40,
};

/**
 * Calculate hierarchical layout positions for nodes
 */
function calculateHierarchicalLayout(
  nodes: Array<{ id: string; parentId?: string | null }>,
  config: GraphLayoutConfig
): Map<string, GraphNodePosition> {
  const positions = new Map<string, GraphNodePosition>();

  // Build parent-child relationships
  const childrenMap = new Map<string | null, string[]>();

  for (const node of nodes) {
    const parentId = node.parentId ?? null;
    if (!childrenMap.has(parentId)) {
      childrenMap.set(parentId, []);
    }
    childrenMap.get(parentId)!.push(node.id);
  }

  // Calculate levels (depth) for each node
  const levels = new Map<string, number>();
  const nodesAtLevel = new Map<number, string[]>();

  function setLevel(nodeId: string, level: number) {
    levels.set(nodeId, level);
    if (!nodesAtLevel.has(level)) {
      nodesAtLevel.set(level, []);
    }
    nodesAtLevel.get(level)!.push(nodeId);

    const children = childrenMap.get(nodeId) || [];
    for (const childId of children) {
      setLevel(childId, level + 1);
    }
  }

  // Start from root nodes (no parent)
  const rootNodes = childrenMap.get(null) || [];
  for (const rootId of rootNodes) {
    setLevel(rootId, 0);
  }

  // Position nodes level by level
  const maxLevel = Math.max(...Array.from(nodesAtLevel.keys()), 0);

  for (let level = 0; level <= maxLevel; level++) {
    const nodesInLevel = nodesAtLevel.get(level) || [];
    const levelWidth = nodesInLevel.length * (config.nodeWidth + config.horizontalSpacing) - config.horizontalSpacing;
    let startX = config.padding;

    for (let i = 0; i < nodesInLevel.length; i++) {
      const nodeId = nodesInLevel[i];
      positions.set(nodeId, {
        id: nodeId,
        x: startX + i * (config.nodeWidth + config.horizontalSpacing),
        y: config.padding + level * (config.nodeHeight + config.verticalSpacing),
        width: config.nodeWidth,
        height: config.nodeHeight,
      });
    }
  }

  return positions;
}

export function useGraphLayout(options: UseGraphLayoutOptions): UseGraphLayoutReturn {
  const { nodes, config: userConfig } = options;
  const config = useMemo(() => ({ ...DEFAULT_CONFIG, ...userConfig }), [userConfig]);

  const [positions, setPositions] = useState<Map<string, GraphNodePosition>>(() =>
    calculateHierarchicalLayout(nodes, config)
  );

  // Recalculate layout when nodes change
  useEffect(() => {
    setPositions(calculateHierarchicalLayout(nodes, config));
  }, [nodes, config]);

  const containerSize = useMemo(() => {
    let maxX = 0;
    let maxY = 0;

    positions.forEach(pos => {
      maxX = Math.max(maxX, pos.x + pos.width);
      maxY = Math.max(maxY, pos.y + pos.height);
    });

    return {
      width: maxX + config.padding,
      height: maxY + config.padding,
    };
  }, [positions, config.padding]);

  const updateNodePosition = useCallback((id: string, x: number, y: number) => {
    setPositions(prev => {
      const newPositions = new Map(prev);
      const existing = newPositions.get(id);
      if (existing) {
        newPositions.set(id, { ...existing, x, y });
      }
      return newPositions;
    });
  }, []);

  const resetLayout = useCallback(() => {
    setPositions(calculateHierarchicalLayout(nodes, config));
  }, [nodes, config]);

  const autoLayout = useCallback(() => {
    setPositions(calculateHierarchicalLayout(nodes, config));
  }, [nodes, config]);

  return {
    positions,
    containerSize,
    updateNodePosition,
    resetLayout,
    autoLayout,
  };
}

export default useGraphLayout;
