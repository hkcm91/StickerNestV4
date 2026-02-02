/**
 * StickerNest Widget Lab - Data Packet Renderer
 *
 * Renders animated "packets" traveling along connections to visualize
 * data flow between nodes in the graph.
 */

import React, { useMemo } from 'react';
import { theme } from '../../../theme';
import type { GraphNode, GraphConnection } from './types';
import type { DataPacket } from '../../../hooks/useActivityStore';
import { getDataTypeColor } from './RippleEffect';

// =============================================================================
// TYPES
// =============================================================================

export interface DataPacketRendererProps {
  /** Array of active data packets */
  packets: DataPacket[];
  /** All connections in the graph */
  connections: GraphConnection[];
  /** All nodes in the graph */
  nodes: GraphNode[];
}

interface PathInfo {
  pathD: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  controlX1: number;
  controlX2: number;
}

// =============================================================================
// UTILITIES
// =============================================================================

/**
 * Calculate the path between two nodes (matches ConnectionRenderer logic)
 */
const calculatePath = (fromNode: GraphNode, toNode: GraphNode): PathInfo => {
  const startX = fromNode.x + fromNode.width;
  const startY = fromNode.y + fromNode.height / 2;
  const endX = toNode.x;
  const endY = toNode.y + 30;

  const controlX1 = startX + 50;
  const controlX2 = endX - 50;

  const pathD = `M ${startX} ${startY} C ${controlX1} ${startY}, ${controlX2} ${endY}, ${endX} ${endY}`;

  return { pathD, startX, startY, endX, endY, controlX1, controlX2 };
};

/**
 * Get a point along a cubic bezier curve at parameter t (0-1)
 */
const getPointOnBezier = (
  t: number,
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  p3: { x: number; y: number }
): { x: number; y: number } => {
  const oneMinusT = 1 - t;
  const oneMinusT2 = oneMinusT * oneMinusT;
  const oneMinusT3 = oneMinusT2 * oneMinusT;
  const t2 = t * t;
  const t3 = t2 * t;

  return {
    x:
      oneMinusT3 * p0.x +
      3 * oneMinusT2 * t * p1.x +
      3 * oneMinusT * t2 * p2.x +
      t3 * p3.x,
    y:
      oneMinusT3 * p0.y +
      3 * oneMinusT2 * t * p1.y +
      3 * oneMinusT * t2 * p2.y +
      t3 * p3.y,
  };
};

/**
 * Get packet size in pixels based on size category
 */
const getPacketSize = (size: 'small' | 'medium' | 'large'): number => {
  switch (size) {
    case 'small':
      return 4;
    case 'medium':
      return 6;
    case 'large':
      return 8;
    default:
      return 6;
  }
};

// =============================================================================
// INDIVIDUAL PACKET COMPONENT
// =============================================================================

interface DataPacketProps {
  packet: DataPacket;
  pathInfo: PathInfo;
}

const DataPacketCircle: React.FC<DataPacketProps> = ({ packet, pathInfo }) => {
  // Calculate position along the bezier curve
  const position = useMemo(() => {
    return getPointOnBezier(
      packet.progress,
      { x: pathInfo.startX, y: pathInfo.startY },
      { x: pathInfo.controlX1, y: pathInfo.startY },
      { x: pathInfo.controlX2, y: pathInfo.endY },
      { x: pathInfo.endX, y: pathInfo.endY }
    );
  }, [packet.progress, pathInfo]);

  const size = getPacketSize(packet.size);
  const color = getDataTypeColor(packet.dataType);

  // Calculate opacity - fade in at start, fade out at end
  const opacity = useMemo(() => {
    if (packet.progress < 0.1) {
      return packet.progress * 10; // Fade in over first 10%
    }
    if (packet.progress > 0.9) {
      return (1 - packet.progress) * 10; // Fade out over last 10%
    }
    return 1;
  }, [packet.progress]);

  return (
    <g className="sn-data-packet">
      {/* Glow effect */}
      <circle
        cx={position.x}
        cy={position.y}
        r={size * 2}
        fill={color}
        opacity={opacity * 0.3}
        style={{ filter: 'blur(2px)' }}
      />
      {/* Main packet circle */}
      <circle
        cx={position.x}
        cy={position.y}
        r={size}
        fill={color}
        opacity={opacity}
        style={{
          filter: `drop-shadow(0 0 ${size / 2}px ${color})`,
        }}
      />
      {/* Inner highlight */}
      <circle
        cx={position.x - size / 4}
        cy={position.y - size / 4}
        r={size / 3}
        fill="white"
        opacity={opacity * 0.6}
      />
    </g>
  );
};

// =============================================================================
// MAIN RENDERER
// =============================================================================

export const DataPacketRenderer: React.FC<DataPacketRendererProps> = ({
  packets,
  connections,
  nodes,
}) => {
  // Pre-calculate paths for all connections with active packets
  const connectionPaths = useMemo(() => {
    const paths = new Map<string, PathInfo>();

    packets.forEach((packet) => {
      if (!paths.has(packet.connectionId)) {
        const connection = connections.find((c) => c.id === packet.connectionId);
        if (!connection) return;

        const fromNode = nodes.find((n) => n.id === connection.from.nodeId);
        const toNode = nodes.find((n) => n.id === connection.to.nodeId);
        if (!fromNode || !toNode) return;

        paths.set(packet.connectionId, calculatePath(fromNode, toNode));
      }
    });

    return paths;
  }, [packets, connections, nodes]);

  if (packets.length === 0) return null;

  return (
    <g className="sn-data-packet-layer">
      {packets.map((packet) => {
        const pathInfo = connectionPaths.get(packet.connectionId);
        if (!pathInfo) return null;

        return (
          <DataPacketCircle key={packet.id} packet={packet} pathInfo={pathInfo} />
        );
      })}
    </g>
  );
};

// =============================================================================
// PACKET TRAIL EFFECT (Optional enhancement)
// =============================================================================

export interface PacketTrailProps {
  packet: DataPacket;
  pathInfo: PathInfo;
  /** Number of trail dots */
  trailLength?: number;
}

/**
 * Renders a trailing effect behind a data packet.
 * Creates a comet-like tail following the packet.
 */
export const PacketTrail: React.FC<PacketTrailProps> = ({
  packet,
  pathInfo,
  trailLength = 5,
}) => {
  const size = getPacketSize(packet.size);
  const color = getDataTypeColor(packet.dataType);

  const trailDots = useMemo(() => {
    const dots: Array<{ x: number; y: number; opacity: number; size: number }> = [];

    for (let i = 1; i <= trailLength; i++) {
      const trailProgress = Math.max(0, packet.progress - i * 0.02);
      if (trailProgress <= 0) continue;

      const pos = getPointOnBezier(
        trailProgress,
        { x: pathInfo.startX, y: pathInfo.startY },
        { x: pathInfo.controlX1, y: pathInfo.startY },
        { x: pathInfo.controlX2, y: pathInfo.endY },
        { x: pathInfo.endX, y: pathInfo.endY }
      );

      dots.push({
        x: pos.x,
        y: pos.y,
        opacity: 1 - i / (trailLength + 1),
        size: size * (1 - i / (trailLength + 2)),
      });
    }

    return dots;
  }, [packet.progress, pathInfo, trailLength, size]);

  return (
    <g className="sn-packet-trail">
      {trailDots.map((dot, index) => (
        <circle
          key={`trail-${index}`}
          cx={dot.x}
          cy={dot.y}
          r={dot.size}
          fill={color}
          opacity={dot.opacity * 0.5}
        />
      ))}
    </g>
  );
};

export default DataPacketRenderer;
