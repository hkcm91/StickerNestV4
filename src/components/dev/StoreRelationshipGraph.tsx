/**
 * StickerNest v2 - Store Relationship Graph
 * Visual graph of Zustand store dependencies and data flow
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';

// ============================================
// Types
// ============================================

interface StoreNode {
  id: string;
  name: string;
  category: 'core' | 'ui' | 'social' | 'ai' | 'spatial' | 'other';
  x: number;
  y: number;
  size: number;
  connections: string[];
  stateKeys: number;
  lastActivity: number;
}

interface GraphConnection {
  from: string;
  to: string;
  strength: 'weak' | 'medium' | 'strong';
  type: 'reads' | 'writes' | 'subscribes';
}

// ============================================
// Store Definitions (based on actual codebase analysis)
// ============================================

const STORE_DEFINITIONS: Omit<StoreNode, 'x' | 'y' | 'lastActivity'>[] = [
  // Core stores
  { id: 'canvas', name: 'Canvas', category: 'core', size: 40, connections: ['selection', 'layer', 'sticker', 'tool'], stateKeys: 15 },
  { id: 'canvasEntity', name: 'CanvasEntity', category: 'core', size: 35, connections: ['canvas', 'selection'], stateKeys: 12 },
  { id: 'sticker', name: 'Sticker', category: 'core', size: 35, connections: ['canvas', 'selection', 'layer'], stateKeys: 10 },
  { id: 'selection', name: 'Selection', category: 'core', size: 30, connections: ['canvas', 'transform'], stateKeys: 8 },
  { id: 'layer', name: 'Layer', category: 'core', size: 28, connections: ['canvas', 'sticker'], stateKeys: 6 },
  { id: 'tool', name: 'Tool', category: 'core', size: 25, connections: ['canvas'], stateKeys: 5 },
  { id: 'transform', name: 'Transform', category: 'core', size: 25, connections: ['selection', 'canvas'], stateKeys: 7 },
  { id: 'undoRedo', name: 'UndoRedo', category: 'core', size: 26, connections: ['canvas', 'sticker'], stateKeys: 4 },
  { id: 'clipboard', name: 'Clipboard', category: 'core', size: 22, connections: ['selection', 'sticker'], stateKeys: 3 },

  // UI stores
  { id: 'theme', name: 'Theme', category: 'ui', size: 28, connections: ['skin'], stateKeys: 8 },
  { id: 'panels', name: 'Panels', category: 'ui', size: 26, connections: [], stateKeys: 6 },
  { id: 'skin', name: 'Skin', category: 'ui', size: 24, connections: ['theme'], stateKeys: 5 },
  { id: 'notification', name: 'Notification', category: 'ui', size: 24, connections: [], stateKeys: 4 },
  { id: 'tabs', name: 'Tabs', category: 'ui', size: 22, connections: ['canvas'], stateKeys: 4 },

  // Social stores
  { id: 'social', name: 'Social', category: 'social', size: 32, connections: ['feed', 'follow', 'presence'], stateKeys: 10 },
  { id: 'feed', name: 'Feed', category: 'social', size: 28, connections: ['social'], stateKeys: 8 },
  { id: 'follow', name: 'Follow', category: 'social', size: 24, connections: ['social'], stateKeys: 5 },
  { id: 'presence', name: 'Presence', category: 'social', size: 26, connections: ['social', 'collaboration'], stateKeys: 6 },
  { id: 'collaboration', name: 'Collaboration', category: 'social', size: 28, connections: ['canvas', 'presence'], stateKeys: 7 },

  // AI stores
  { id: 'aiMemory', name: 'AIMemory', category: 'ai', size: 26, connections: ['aiReflection'], stateKeys: 6 },
  { id: 'aiReflection', name: 'AIReflection', category: 'ai', size: 24, connections: ['aiMemory'], stateKeys: 5 },
  { id: 'aiDebug', name: 'AIDebug', category: 'ai', size: 24, connections: [], stateKeys: 6 },

  // Spatial stores
  { id: 'spatialMode', name: 'SpatialMode', category: 'spatial', size: 30, connections: ['canvas', 'spatialSticker'], stateKeys: 8 },
  { id: 'spatialSticker', name: 'SpatialSticker', category: 'spatial', size: 28, connections: ['sticker', 'spatialMode'], stateKeys: 7 },
  { id: 'collision', name: 'Collision', category: 'spatial', size: 24, connections: ['spatialMode'], stateKeys: 5 },
];

// ============================================
// Category Colors
// ============================================

const CATEGORY_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  core: { bg: 'rgba(139, 92, 246, 0.3)', border: '#8b5cf6', text: '#c4b5fd' },
  ui: { bg: 'rgba(34, 197, 94, 0.3)', border: '#22c55e', text: '#86efac' },
  social: { bg: 'rgba(59, 130, 246, 0.3)', border: '#3b82f6', text: '#93c5fd' },
  ai: { bg: 'rgba(251, 191, 36, 0.3)', border: '#fbbf24', text: '#fde68a' },
  spatial: { bg: 'rgba(236, 72, 153, 0.3)', border: '#ec4899', text: '#f9a8d4' },
  other: { bg: 'rgba(100, 116, 139, 0.3)', border: '#64748b', text: '#94a3b8' },
};

// ============================================
// Styles
// ============================================

const styles = {
  container: {
    width: '100%',
    height: '100%',
    background: 'rgba(15, 15, 25, 0.98)',
    position: 'relative' as const,
    overflow: 'hidden',
  },
  canvas: {
    width: '100%',
    height: '100%',
  },
  legend: {
    position: 'absolute' as const,
    bottom: 16,
    left: 16,
    background: 'rgba(30, 30, 50, 0.9)',
    border: '1px solid rgba(139, 92, 246, 0.2)',
    borderRadius: 8,
    padding: 12,
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 8,
  },
  legendTitle: {
    fontSize: 10,
    color: '#64748b',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.5px',
    marginBottom: 4,
  },
  legendItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    fontSize: 11,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: '50%',
  },
  controls: {
    position: 'absolute' as const,
    top: 16,
    right: 16,
    display: 'flex',
    gap: 8,
  },
  button: {
    padding: '6px 12px',
    background: 'rgba(139, 92, 246, 0.2)',
    border: '1px solid rgba(139, 92, 246, 0.3)',
    borderRadius: 6,
    color: '#a78bfa',
    cursor: 'pointer',
    fontSize: 11,
  },
  tooltip: {
    position: 'absolute' as const,
    background: 'rgba(30, 30, 50, 0.95)',
    border: '1px solid rgba(139, 92, 246, 0.4)',
    borderRadius: 8,
    padding: 12,
    maxWidth: 200,
    zIndex: 100,
    pointerEvents: 'none' as const,
  },
  tooltipTitle: {
    color: '#e2e8f0',
    fontWeight: 600,
    fontSize: 13,
    marginBottom: 8,
  },
  tooltipItem: {
    color: '#94a3b8',
    fontSize: 11,
    marginBottom: 4,
  },
};

// ============================================
// Main Component
// ============================================

interface StoreRelationshipGraphProps {
  width?: number;
  height?: number;
}

export const StoreRelationshipGraph: React.FC<StoreRelationshipGraphProps> = ({
  width = 800,
  height = 600,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoveredNode, setHoveredNode] = useState<StoreNode | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const animationRef = useRef<number>();

  // Calculate node positions in a force-directed layout
  const nodes = useMemo(() => {
    const centerX = width / 2;
    const centerY = height / 2;

    // Group nodes by category in a circular layout
    const categories = ['core', 'ui', 'social', 'ai', 'spatial'];
    const categoryAngles: Record<string, number> = {};
    categories.forEach((cat, i) => {
      categoryAngles[cat] = (i / categories.length) * Math.PI * 2 - Math.PI / 2;
    });

    return STORE_DEFINITIONS.map((def, i) => {
      const categoryNodes = STORE_DEFINITIONS.filter(d => d.category === def.category);
      const categoryIndex = categoryNodes.findIndex(d => d.id === def.id);
      const categoryCount = categoryNodes.length;

      // Base position in category cluster
      const baseAngle = categoryAngles[def.category] || 0;
      const radius = 180;
      const spread = 0.6; // How spread out within category

      // Position within category
      const nodeAngle = baseAngle + (categoryIndex - categoryCount / 2) * spread / categoryCount;
      const nodeRadius = radius + (categoryIndex % 2 === 0 ? 0 : 40);

      return {
        ...def,
        x: centerX + Math.cos(nodeAngle) * nodeRadius,
        y: centerY + Math.sin(nodeAngle) * nodeRadius,
        lastActivity: Date.now() - Math.random() * 10000,
      } as StoreNode;
    });
  }, [width, height]);

  // Draw the graph
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      // Clear
      ctx.fillStyle = 'rgba(15, 15, 25, 1)';
      ctx.fillRect(0, 0, width, height);

      ctx.save();
      ctx.translate(pan.x, pan.y);
      ctx.scale(zoom, zoom);

      // Draw connections
      nodes.forEach(node => {
        node.connections.forEach(targetId => {
          const target = nodes.find(n => n.id === targetId);
          if (!target) return;

          // Skip if filtering by category
          if (selectedCategory && node.category !== selectedCategory && target.category !== selectedCategory) {
            return;
          }

          const opacity = selectedCategory
            ? (node.category === selectedCategory || target.category === selectedCategory ? 0.6 : 0.1)
            : 0.3;

          ctx.beginPath();
          ctx.moveTo(node.x, node.y);
          ctx.lineTo(target.x, target.y);
          ctx.strokeStyle = `rgba(139, 92, 246, ${opacity})`;
          ctx.lineWidth = 1;
          ctx.stroke();

          // Draw arrow
          const angle = Math.atan2(target.y - node.y, target.x - node.x);
          const arrowX = target.x - Math.cos(angle) * (target.size + 5);
          const arrowY = target.y - Math.sin(angle) * (target.size + 5);

          ctx.beginPath();
          ctx.moveTo(arrowX, arrowY);
          ctx.lineTo(
            arrowX - Math.cos(angle - 0.3) * 8,
            arrowY - Math.sin(angle - 0.3) * 8
          );
          ctx.lineTo(
            arrowX - Math.cos(angle + 0.3) * 8,
            arrowY - Math.sin(angle + 0.3) * 8
          );
          ctx.closePath();
          ctx.fillStyle = `rgba(139, 92, 246, ${opacity})`;
          ctx.fill();
        });
      });

      // Draw nodes
      nodes.forEach(node => {
        const colors = CATEGORY_COLORS[node.category];
        const isHighlighted = hoveredNode?.id === node.id;
        const isFiltered = selectedCategory && node.category !== selectedCategory;

        // Node circle
        ctx.beginPath();
        ctx.arc(node.x, node.y, node.size, 0, Math.PI * 2);
        ctx.fillStyle = isFiltered ? 'rgba(50, 50, 70, 0.3)' : colors.bg;
        ctx.fill();
        ctx.strokeStyle = isHighlighted ? '#fff' : (isFiltered ? 'rgba(100, 100, 120, 0.3)' : colors.border);
        ctx.lineWidth = isHighlighted ? 3 : 2;
        ctx.stroke();

        // Activity pulse
        if (!isFiltered) {
          const timeSinceActivity = Date.now() - node.lastActivity;
          if (timeSinceActivity < 5000) {
            const pulseAlpha = 0.3 * (1 - timeSinceActivity / 5000);
            ctx.beginPath();
            ctx.arc(node.x, node.y, node.size + 10, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(34, 197, 94, ${pulseAlpha})`;
            ctx.lineWidth = 2;
            ctx.stroke();
          }
        }

        // Node label
        ctx.fillStyle = isFiltered ? 'rgba(100, 100, 120, 0.5)' : colors.text;
        ctx.font = `${isHighlighted ? 'bold ' : ''}11px ui-monospace, monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(node.name, node.x, node.y);
      });

      ctx.restore();

      animationRef.current = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [nodes, zoom, pan, hoveredNode, selectedCategory, width, height]);

  // Mouse interaction
  const handleMouseMove = (e: React.MouseEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;

    const x = (e.clientX - rect.left - pan.x) / zoom;
    const y = (e.clientY - rect.top - pan.y) / zoom;

    setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });

    // Find hovered node
    const hovered = nodes.find(node => {
      const dx = node.x - x;
      const dy = node.y - y;
      return Math.sqrt(dx * dx + dy * dy) <= node.size;
    });

    setHoveredNode(hovered || null);
  };

  // Zoom controls
  const handleZoom = (delta: number) => {
    setZoom(z => Math.max(0.5, Math.min(2, z + delta)));
  };

  // Reset view
  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setSelectedCategory(null);
  };

  return (
    <div ref={containerRef} style={styles.container}>
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        style={styles.canvas}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoveredNode(null)}
      />

      {/* Controls */}
      <div style={styles.controls}>
        <button style={styles.button} onClick={() => handleZoom(0.1)}>+</button>
        <button style={styles.button} onClick={() => handleZoom(-0.1)}>-</button>
        <button style={styles.button} onClick={resetView}>Reset</button>
      </div>

      {/* Legend */}
      <div style={styles.legend}>
        <div style={styles.legendTitle}>Store Categories</div>
        {Object.entries(CATEGORY_COLORS).map(([cat, colors]) => (
          <div
            key={cat}
            style={{
              ...styles.legendItem,
              cursor: 'pointer',
              opacity: selectedCategory && selectedCategory !== cat ? 0.4 : 1,
            }}
            onClick={() => setSelectedCategory(selectedCategory === cat ? null : cat)}
          >
            <div style={{ ...styles.legendDot, background: colors.border }} />
            <span style={{ color: colors.text, textTransform: 'capitalize' }}>{cat}</span>
            <span style={{ color: '#64748b', fontSize: 9 }}>
              ({STORE_DEFINITIONS.filter(d => d.category === cat).length})
            </span>
          </div>
        ))}
      </div>

      {/* Tooltip */}
      {hoveredNode && (
        <div
          style={{
            ...styles.tooltip,
            left: mousePos.x + 15,
            top: mousePos.y + 15,
          }}
        >
          <div style={styles.tooltipTitle}>{hoveredNode.name}Store</div>
          <div style={styles.tooltipItem}>
            Category: <span style={{ color: CATEGORY_COLORS[hoveredNode.category].text }}>{hoveredNode.category}</span>
          </div>
          <div style={styles.tooltipItem}>State keys: {hoveredNode.stateKeys}</div>
          <div style={styles.tooltipItem}>
            Connections: {hoveredNode.connections.length}
            {hoveredNode.connections.length > 0 && (
              <span style={{ color: '#64748b', fontSize: 9, display: 'block', marginTop: 2 }}>
                {hoveredNode.connections.join(', ')}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default StoreRelationshipGraph;
