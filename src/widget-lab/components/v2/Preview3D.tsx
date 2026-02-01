/**
 * StickerNest Widget Lab - 3D Preview Component
 *
 * A 3D visualization mode for previewing widget hierarchies
 * using React Three Fiber. Renders widgets as 3D panels in space.
 */

import React, { useRef, useMemo, Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, PerspectiveCamera, Text, Html } from '@react-three/drei';
import * as THREE from 'three';
import { theme } from '../../theme';
import type { WidgetLabSession, PlannedNode } from '../../../types/widgetLabExtended';
import type { WidgetInstance } from '../../../types/domain';

// =============================================================================
// TYPES
// =============================================================================

export interface Preview3DProps {
  session: WidgetLabSession;
  widgetsMap: Map<string, WidgetInstance> | null;
  debugMode?: boolean;
  onSelectWidget?: (widgetId: string) => void;
  onSelectPlanned?: (nodeId: string) => void;
}

interface WidgetNode {
  id: string;
  name: string;
  type: 'widget' | 'planned';
  parentId?: string | null;
  status?: string;
  position: THREE.Vector3;
  color: string;
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export const Preview3D: React.FC<Preview3DProps> = ({
  session,
  widgetsMap,
  debugMode = false,
  onSelectWidget,
  onSelectPlanned,
}) => {
  // Build 3D node positions
  const nodes = useMemo(() => {
    const result: WidgetNode[] = [];

    // Add real widgets
    if (widgetsMap) {
      const widgets = Array.from(widgetsMap.values());
      const rootWidgets = widgets.filter(w => !w.parentId);

      rootWidgets.forEach((widget, index) => {
        const position = new THREE.Vector3(
          (index - rootWidgets.length / 2) * 2,
          0,
          0
        );
        result.push({
          id: widget.id,
          name: widget.name || widget.widgetDefId?.split('/').pop() || 'Widget',
          type: 'widget',
          parentId: widget.parentId,
          position,
          color: theme.accentPurple,
        });

        // Add children
        addChildren(widgets, widget.id, result, position, 1);
      });
    }

    // Add planned nodes
    const plannedNodes = Array.from(session.plannedNodes.nodes.values());
    const rootPlanned = plannedNodes.filter(p => !p.parentId);

    rootPlanned.forEach((planned, index) => {
      const position = new THREE.Vector3(
        (index - rootPlanned.length / 2) * 2 + (widgetsMap?.size || 0) * 2,
        0,
        0
      );
      result.push({
        id: planned.id,
        name: planned.name,
        type: 'planned',
        parentId: planned.parentId,
        status: planned.status,
        position,
        color: getPlannedColor(planned.status),
      });

      // Add planned children
      addPlannedChildren(plannedNodes, planned.id, result, position, 1);
    });

    return result;
  }, [widgetsMap, session.plannedNodes.nodes]);

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <Canvas shadows>
        <Suspense fallback={null}>
          <SceneSetup />

          {/* Render widget nodes */}
          {nodes.map(node => (
            <WidgetNode3D
              key={node.id}
              node={node}
              selected={
                session.selectedNodeIds.has(node.id) ||
                session.plannedNodes.selectedPlannedId === node.id
              }
              debugMode={debugMode}
              onClick={() => {
                if (node.type === 'widget') {
                  onSelectWidget?.(node.id);
                } else {
                  onSelectPlanned?.(node.id);
                }
              }}
            />
          ))}

          {/* Render connections */}
          {nodes.map(node => {
            if (!node.parentId) return null;
            const parent = nodes.find(n => n.id === node.parentId);
            if (!parent) return null;
            return (
              <Connection3D
                key={`${node.parentId}-${node.id}`}
                from={parent.position}
                to={node.position}
                color={node.color}
              />
            );
          })}

          <OrbitControls
            enableDamping
            dampingFactor={0.05}
            minDistance={2}
            maxDistance={20}
          />
        </Suspense>
      </Canvas>

      {/* Mode indicator */}
      <div
        style={{
          position: 'absolute',
          top: 12,
          left: 12,
          padding: '6px 12px',
          background: 'rgba(15, 23, 42, 0.8)',
          backdropFilter: 'blur(8px)',
          borderRadius: 6,
          fontSize: 12,
          color: theme.text.secondary,
        }}
      >
        3D Preview
      </div>

      {/* Legend */}
      <div
        style={{
          position: 'absolute',
          bottom: 12,
          right: 12,
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
          padding: '8px 12px',
          background: 'rgba(15, 23, 42, 0.8)',
          backdropFilter: 'blur(8px)',
          borderRadius: 6,
          fontSize: 11,
        }}
      >
        <LegendItem color={theme.accentPurple} label="Active Widget" />
        <LegendItem color="#6B7280" label="Empty Slot" />
        <LegendItem color="#3B82F6" label="Described" />
        <LegendItem color="#F59E0B" label="Generating" />
        <LegendItem color="#10B981" label="Generated" />
      </div>
    </div>
  );
};

// =============================================================================
// SUB-COMPONENTS
// =============================================================================

const SceneSetup: React.FC = () => {
  return (
    <>
      <PerspectiveCamera makeDefault position={[0, 4, 8]} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[5, 10, 5]} intensity={1} castShadow />
      <pointLight position={[-5, 5, -5]} intensity={0.5} />

      {/* Grid */}
      <gridHelper args={[20, 20, theme.border, theme.border]} />

      {/* Floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[20, 20]} />
        <meshStandardMaterial color="#1a1a2e" transparent opacity={0.5} />
      </mesh>
    </>
  );
};

interface WidgetNode3DProps {
  node: WidgetNode;
  selected: boolean;
  debugMode: boolean;
  onClick: () => void;
}

const WidgetNode3D: React.FC<WidgetNode3DProps> = ({
  node,
  selected,
  debugMode,
  onClick,
}) => {
  const meshRef = useRef<THREE.Mesh>(null);

  // Gentle floating animation
  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.position.y =
        node.position.y + Math.sin(state.clock.elapsedTime + node.position.x) * 0.05;
    }
  });

  const isPlanned = node.type === 'planned';
  const boxSize: [number, number, number] = [1.2, 0.8, 0.1];

  return (
    <group position={node.position}>
      {/* Main box */}
      <mesh
        ref={meshRef}
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        castShadow
      >
        <boxGeometry args={boxSize} />
        <meshStandardMaterial
          color={node.color}
          transparent
          opacity={isPlanned ? 0.7 : 1}
          wireframe={node.status === 'empty'}
        />
      </mesh>

      {/* Selection outline */}
      {selected && (
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[boxSize[0] + 0.1, boxSize[1] + 0.1, boxSize[2] + 0.1]} />
          <meshBasicMaterial color="#FFFFFF" wireframe />
        </mesh>
      )}

      {/* Node label */}
      <Html
        position={[0, boxSize[1] / 2 + 0.3, 0]}
        center
        distanceFactor={4}
        style={{
          pointerEvents: 'none',
          userSelect: 'none',
          whiteSpace: 'nowrap',
        }}
      >
        <div
          style={{
            padding: '4px 8px',
            background: 'rgba(15, 23, 42, 0.9)',
            borderRadius: 4,
            fontSize: 11,
            color: 'white',
            border: selected ? `1px solid ${theme.accentPurple}` : 'none',
          }}
        >
          {node.name}
          {isPlanned && node.status && (
            <span style={{ marginLeft: 6, opacity: 0.7 }}>
              [{node.status}]
            </span>
          )}
        </div>
      </Html>

      {/* Status indicator for planned nodes */}
      {isPlanned && (
        <mesh position={[boxSize[0] / 2 - 0.1, boxSize[1] / 2 - 0.1, boxSize[2] / 2 + 0.01]}>
          <circleGeometry args={[0.08, 16]} />
          <meshBasicMaterial color={getStatusIndicatorColor(node.status)} />
        </mesh>
      )}
    </group>
  );
};

interface Connection3DProps {
  from: THREE.Vector3;
  to: THREE.Vector3;
  color: string;
}

const Connection3D: React.FC<Connection3DProps> = ({ from, to, color }) => {
  const curve = useMemo(() => {
    const midY = Math.min(from.y, to.y) - 0.5;
    return new THREE.CatmullRomCurve3([
      from,
      new THREE.Vector3((from.x + to.x) / 2, midY, (from.z + to.z) / 2),
      to,
    ]);
  }, [from, to]);

  const geometry = useMemo(() => {
    return new THREE.TubeGeometry(curve, 20, 0.02, 8, false);
  }, [curve]);

  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial color={color} transparent opacity={0.6} />
    </mesh>
  );
};

interface LegendItemProps {
  color: string;
  label: string;
}

const LegendItem: React.FC<LegendItemProps> = ({ color, label }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
    <div
      style={{
        width: 12,
        height: 12,
        borderRadius: 2,
        background: color,
      }}
    />
    <span style={{ color: theme.text.tertiary }}>{label}</span>
  </div>
);

// =============================================================================
// HELPERS
// =============================================================================

function addChildren(
  widgets: WidgetInstance[],
  parentId: string,
  result: WidgetNode[],
  parentPosition: THREE.Vector3,
  depth: number
): void {
  const children = widgets.filter(w => w.parentId === parentId);
  children.forEach((child, index) => {
    const position = new THREE.Vector3(
      parentPosition.x + (index - children.length / 2) * 1.5,
      parentPosition.y - depth * 1.5,
      parentPosition.z
    );
    result.push({
      id: child.id,
      name: child.name || child.widgetDefId?.split('/').pop() || 'Widget',
      type: 'widget',
      parentId: child.parentId,
      position,
      color: theme.accentPurple,
    });
    addChildren(widgets, child.id, result, position, depth + 1);
  });
}

function addPlannedChildren(
  plannedNodes: PlannedNode[],
  parentId: string,
  result: WidgetNode[],
  parentPosition: THREE.Vector3,
  depth: number
): void {
  const children = plannedNodes.filter(p => p.parentId === parentId);
  children.forEach((child, index) => {
    const position = new THREE.Vector3(
      parentPosition.x + (index - children.length / 2) * 1.5,
      parentPosition.y - depth * 1.5,
      parentPosition.z
    );
    result.push({
      id: child.id,
      name: child.name,
      type: 'planned',
      parentId: child.parentId,
      status: child.status,
      position,
      color: getPlannedColor(child.status),
    });
    addPlannedChildren(plannedNodes, child.id, result, position, depth + 1);
  });
}

function getPlannedColor(status?: string): string {
  switch (status) {
    case 'empty':
      return '#6B7280';
    case 'described':
      return '#3B82F6';
    case 'generating':
      return '#F59E0B';
    case 'generated':
      return '#10B981';
    case 'confirmed':
      return '#8B5CF6';
    case 'error':
      return '#EF4444';
    default:
      return '#6B7280';
  }
}

function getStatusIndicatorColor(status?: string): string {
  switch (status) {
    case 'generating':
      return '#FCD34D';
    case 'generated':
      return '#34D399';
    case 'error':
      return '#F87171';
    default:
      return 'transparent';
  }
}

export default Preview3D;
