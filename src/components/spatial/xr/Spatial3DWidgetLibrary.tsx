/**
 * Spatial 3D Widget Library
 *
 * A simple, native Three.js widget library for 3D/VR/AR modes.
 * Only contains spatial-native widgets (games, 3D tools, etc.)
 *
 * This is separate from the main widget library - it only shows
 * widgets that have native 3D implementations.
 */

import React, { useState, useCallback, useEffect } from 'react';
import { Text, RoundedBox } from '@react-three/drei';
import { ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useCanvasStore } from '../../../state/useCanvasStore';
import type { WidgetInstance } from '../../../types/domain';

// ============================================================================
// Types
// ============================================================================

interface Spatial3DWidgetLibraryProps {
  visible: boolean;
  onClose: () => void;
  position?: [number, number, number];
}

interface SpatialWidgetDef {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: 'games' | 'tools' | 'effects' | 'building' | 'media';
}

// ============================================================================
// Available Spatial Widgets (native 3D implementations only)
// ============================================================================

// Only widgets with native 3D implementations (registered in Native3DWidgetManager)
const SPATIAL_WIDGETS: SpatialWidgetDef[] = [
  // Building
  {
    id: 'stickernest.home-builder',
    name: 'Home Builder',
    description: 'Build walls & floors with physics',
    icon: '🏠',
    category: 'building',
  },
  // Games
  {
    id: 'stickernest.target-practice-game',
    name: 'Target Practice',
    description: 'Shoot targets in VR/AR!',
    icon: '🎯',
    category: 'games',
  },
  {
    id: 'stickernest.frisbee-golf-game',
    name: 'Frisbee Golf',
    description: 'Throw discs into baskets!',
    icon: '🥏',
    category: 'games',
  },
  {
    id: 'stickernest.snare-drum',
    name: 'Snare Drum',
    description: 'Play a drum in 3D space!',
    icon: '🥁',
    category: 'games',
  },
  // Tools
  {
    id: 'stickernest.environment-theme-selector',
    name: 'Environment Themes',
    description: 'Switch 3D environment scenes',
    icon: '🌌',
    category: 'effects',
  },
  {
    id: 'stickernest.real-world-portal',
    name: 'Real World Portal',
    description: 'Window to reality via passthrough',
    icon: '🌀',
    category: 'tools',
  },
  {
    id: 'stickernest.ar-portal',
    name: 'AR Portal',
    description: 'Basic passthrough portal',
    icon: '🚪',
    category: 'tools',
  },
  {
    id: 'stickernest.teleport-spots',
    name: 'Teleport Spots',
    description: 'Jump to locations in VR',
    icon: '📍',
    category: 'tools',
  },
  // Effects
  {
    id: 'stickernest.bubble-wand',
    name: 'Bubble Wand',
    description: 'Create floating bubbles',
    icon: '🫧',
    category: 'effects',
  },
  {
    id: 'stickernest.scene-lighting',
    name: 'Scene Lighting',
    description: 'Custom ambiance & lights',
    icon: '💡',
    category: 'effects',
  },
  // Media/Content
  {
    id: 'stickernest.model-browser-3d',
    name: '3D Model Browser',
    description: 'Browse & place free 3D models',
    icon: '🎨',
    category: 'media',
  },
  {
    id: 'stickernest.retro-tv-3d',
    name: 'Retro TV',
    description: 'Interactive vintage television',
    icon: '📺',
    category: 'media',
  },
  {
    id: 'stickernest.aquarium',
    name: 'Aquarium',
    description: 'Stylized tank with animated fish',
    icon: '><>',
    category: 'media',
  },
  // More Games
  {
    id: 'stickernest.dart-board-game',
    name: 'Dart Board',
    description: 'Throw darts at the board!',
    icon: '🎯',
    category: 'games',
  },
  // Companion
  {
    id: 'stickernest.companion',
    name: 'Robo Companion',
    description: 'A friendly robot that explores!',
    icon: '🤖',
    category: 'effects',
  },
];

// ============================================================================
// Widget Card Component (native 3D)
// ============================================================================

interface WidgetCard3DProps {
  widget: SpatialWidgetDef;
  position: [number, number, number];
  onAdd: () => void;
  onRemove?: () => void;
  isOnCanvas?: boolean;
}

function WidgetCard3D({ widget, position, onAdd, onRemove, isOnCanvas }: WidgetCard3DProps) {
  const [hovered, setHovered] = useState(false);
  const [removeHovered, setRemoveHovered] = useState(false);

  const handleAddClick = useCallback((e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    console.log('[WidgetCard3D] Add clicked for widget:', widget.name);
    onAdd();
  }, [onAdd, widget.name]);

  const handleRemoveClick = useCallback((e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    console.log('[WidgetCard3D] Remove clicked for widget:', widget.name);
    onRemove?.();
  }, [onRemove, widget.name]);

  return (
    <group position={position}>
      {/* Card background - RoundedBox receives events directly */}
      <RoundedBox
        args={[0.32, 0.09, 0.01]}
        radius={0.012}
        smoothness={4}
        onClick={handleAddClick}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      >
        <meshStandardMaterial
          color={hovered ? '#3b3b5c' : '#2a2a45'}
          metalness={0.1}
          roughness={0.6}
          emissive={hovered ? '#8b5cf6' : '#000000'}
          emissiveIntensity={hovered ? 0.15 : 0}
        />
      </RoundedBox>

      {/* On canvas indicator - green dot */}
      {isOnCanvas && (
        <mesh position={[-0.14, 0.03, 0.01]}>
          <circleGeometry args={[0.006, 16]} />
          <meshBasicMaterial color="#22c55e" />
        </mesh>
      )}

      {/* Border glow when hovered */}
      {hovered && (
        <RoundedBox
          args={[0.33, 0.10, 0.005]}
          radius={0.015}
          smoothness={4}
          position={[0, 0, -0.005]}
        >
          <meshBasicMaterial color="#8b5cf6" transparent opacity={0.3} />
        </RoundedBox>
      )}

      {/* Icon */}
      <Text
        position={[-0.12, 0, 0.01]}
        fontSize={0.035}
        color="white"
        anchorX="center"
        anchorY="middle"
      >
        {widget.icon}
      </Text>

      {/* Name */}
      <Text
        position={[-0.03, 0.012, 0.01]}
        fontSize={0.018}
        color="white"
        anchorX="left"
        anchorY="middle"
        fontWeight="bold"
      >
        {widget.name}
      </Text>

      {/* Description */}
      <Text
        position={[-0.03, -0.015, 0.01]}
        fontSize={0.011}
        color="#9ca3af"
        anchorX="left"
        anchorY="middle"
        maxWidth={0.18}
      >
        {widget.description}
      </Text>

      {/* Add button - RoundedBox receives events directly */}
      <RoundedBox
        args={[0.03, 0.03, 0.008]}
        radius={0.005}
        smoothness={4}
        position={[isOnCanvas ? 0.11 : 0.13, 0, 0.01]}
        onClick={handleAddClick}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      >
        <meshStandardMaterial
          color={hovered ? '#22c55e' : '#8b5cf6'}
          emissive={hovered ? '#22c55e' : '#8b5cf6'}
          emissiveIntensity={0.3}
        />
      </RoundedBox>
      <Text
        position={[isOnCanvas ? 0.11 : 0.13, 0, 0.02]}
        fontSize={0.018}
        color="white"
        anchorX="center"
        anchorY="middle"
        fontWeight="bold"
      >
        +
      </Text>

      {/* Remove button - only shown when widget is on canvas */}
      {isOnCanvas && (
        <>
          <RoundedBox
            args={[0.03, 0.03, 0.008]}
            radius={0.005}
            smoothness={4}
            position={[0.145, 0, 0.01]}
            onClick={handleRemoveClick}
            onPointerEnter={() => setRemoveHovered(true)}
            onPointerLeave={() => setRemoveHovered(false)}
          >
            <meshStandardMaterial
              color={removeHovered ? '#ef4444' : '#6b7280'}
              emissive={removeHovered ? '#ef4444' : '#6b7280'}
              emissiveIntensity={removeHovered ? 0.5 : 0.2}
            />
          </RoundedBox>
          <Text
            position={[0.145, 0, 0.02]}
            fontSize={0.015}
            color="white"
            anchorX="center"
            anchorY="middle"
            fontWeight="bold"
          >
            ✕
          </Text>
        </>
      )}
    </group>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function Spatial3DWidgetLibrary({
  visible,
  onClose,
  position = [0, 1.5, -1.2],
}: Spatial3DWidgetLibraryProps) {
  const groupRef = React.useRef<THREE.Group>(null);
  const { camera } = useThree();
  const addWidget = useCanvasStore((s) => s.addWidget);
  const removeWidget = useCanvasStore((s) => s.removeWidget);
  const canvasId = useCanvasStore((s) => s?.canvasId ?? '');
  const widgetsMap = useCanvasStore((s) => s?.widgets ?? new Map());

  // Track which widget types are currently on canvas
  const widgetsOnCanvas = React.useMemo(() => {
    const onCanvas = new Map<string, string[]>(); // widgetDefId -> [instanceIds]
    widgetsMap.forEach((widget) => {
      const existing = onCanvas.get(widget.widgetDefId) || [];
      existing.push(widget.id);
      onCanvas.set(widget.widgetDefId, existing);
    });
    return onCanvas;
  }, [widgetsMap]);

  // Debug: Log when library becomes visible
  useEffect(() => {
    if (visible) {
      console.log('[Spatial3DWidgetLibrary] Library opened, available widgets:', SPATIAL_WIDGETS.map(w => w.name));
      console.log('[Spatial3DWidgetLibrary] Widgets on canvas:', Object.fromEntries(widgetsOnCanvas));
    }
  }, [visible, widgetsOnCanvas]);

  // Billboard - face camera
  useFrame(() => {
    if (!groupRef.current || !visible) return;

    const toCamera = camera.position.clone().sub(groupRef.current.position).normalize();
    const angle = Math.atan2(toCamera.x, toCamera.z);
    groupRef.current.rotation.y = angle;
  });

  // Handle adding a widget
  const handleAddWidget = useCallback((widgetDef: SpatialWidgetDef) => {
    console.log('[Spatial3DWidgetLibrary] handleAddWidget called for:', widgetDef.name);

    // Use the actual canvasId from the store, fallback to 'canvas-1'
    const activeCanvasId = canvasId || 'canvas-1';

    const widgetInstance: WidgetInstance = {
      id: `widget-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      canvasId: activeCanvasId,
      widgetDefId: widgetDef.id,
      version: '1.0.0',
      name: widgetDef.name,
      position: {
        x: 100 + Math.random() * 200,
        y: 100 + Math.random() * 200,
      },
      sizePreset: 'md',
      width: 320,
      height: 240,
      rotation: 0,
      zIndex: Date.now(),
      visible: true,
      locked: false,
      state: {},
      metadata: {
        source: 'user',
        spatial: true,
      },
    };

    console.log('[Spatial3DWidgetLibrary] Creating widget instance:', {
      id: widgetInstance.id,
      widgetDefId: widgetInstance.widgetDefId,
    });

    addWidget(widgetInstance);

    console.log('[Spatial3DWidgetLibrary] Widget added successfully:', widgetDef.name, widgetInstance.id);

    // Verify the widget was added and delay close to ensure React processes the widget add first
    // Using requestAnimationFrame + setTimeout ensures we wait for:
    // 1. The next frame (requestAnimationFrame)
    // 2. A small delay for React to flush updates (setTimeout)
    requestAnimationFrame(() => {
      setTimeout(() => {
        const storeWidgets = useCanvasStore.getState().widgets ?? new Map();
        const widgetExists = storeWidgets.has(widgetInstance.id);
        console.log('[Spatial3DWidgetLibrary] Verification check:', {
          widgetId: widgetInstance.id,
          widgetExists,
          totalWidgets: storeWidgets.size,
          allIds: Array.from(storeWidgets.keys()),
        });

        if (widgetExists) {
          console.log('[Spatial3DWidgetLibrary] Widget confirmed in store, closing library');
          onClose();
        } else {
          console.error('[Spatial3DWidgetLibrary] Widget NOT found in store after add! Not closing.');
        }
      }, 50);
    });
  }, [addWidget, onClose, canvasId]);

  // Handle removing a widget from canvas
  const handleRemoveWidget = useCallback((widgetDef: SpatialWidgetDef) => {
    const instanceIds = widgetsOnCanvas.get(widgetDef.id);
    if (!instanceIds || instanceIds.length === 0) {
      console.log('[Spatial3DWidgetLibrary] No instances to remove for:', widgetDef.name);
      return;
    }

    // Remove the most recent instance (last in array)
    const widgetIdToRemove = instanceIds[instanceIds.length - 1];
    console.log('[Spatial3DWidgetLibrary] Removing widget:', widgetDef.name, widgetIdToRemove);
    removeWidget(widgetIdToRemove);
  }, [widgetsOnCanvas, removeWidget]);

  if (!visible) return null;

  const panelWidth = 0.38;
  const panelHeight = 1.77; // Height for 15 native widgets

  return (
    <group ref={groupRef} position={position}>
      {/* Panel background */}
      <mesh position={[0, 0, -0.01]}>
        <RoundedBox args={[panelWidth, panelHeight, 0.02]} radius={0.02} smoothness={4}>
          <meshStandardMaterial
            color="#14142a"
            metalness={0}
            roughness={0.8}
            transparent
            opacity={0.95}
          />
        </RoundedBox>
      </mesh>

      {/* Glow border */}
      <mesh position={[0, 0, -0.015]}>
        <RoundedBox args={[panelWidth + 0.01, panelHeight + 0.01, 0.01]} radius={0.025} smoothness={4}>
          <meshBasicMaterial color="#8b5cf6" transparent opacity={0.25} />
        </RoundedBox>
      </mesh>

      {/* Header */}
      <Text
        position={[-panelWidth / 2 + 0.02, panelHeight / 2 - 0.035, 0.01]}
        fontSize={0.025}
        color="#8b5cf6"
        anchorX="left"
        anchorY="middle"
        fontWeight="bold"
      >
        🎮 3D Widgets
      </Text>

      {/* Close button - RoundedBox receives events directly */}
      <RoundedBox
        args={[0.04, 0.04, 0.008]}
        radius={0.008}
        smoothness={4}
        position={[panelWidth / 2 - 0.03, panelHeight / 2 - 0.035, 0.01]}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          console.log('[Spatial3DWidgetLibrary] Close button clicked');
          onClose();
        }}
      >
        <meshStandardMaterial color="#374151" />
      </RoundedBox>
      <Text
        position={[panelWidth / 2 - 0.03, panelHeight / 2 - 0.035, 0.02]}
        fontSize={0.025}
        color="white"
        anchorX="center"
        anchorY="middle"
      >
        ✕
      </Text>

      {/* Divider */}
      <mesh position={[0, panelHeight / 2 - 0.065, 0.01]}>
        <planeGeometry args={[panelWidth - 0.04, 0.002]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.1} />
      </mesh>

      {/* Widget cards - scrollable area */}
      {SPATIAL_WIDGETS.map((widget, index) => (
        <WidgetCard3D
          key={widget.id}
          widget={widget}
          position={[0, panelHeight / 2 - 0.10 - index * 0.11, 0.01]}
          onAdd={() => handleAddWidget(widget)}
          onRemove={() => handleRemoveWidget(widget)}
          isOnCanvas={widgetsOnCanvas.has(widget.id)}
        />
      ))}

      {/* Footer hint */}
      <Text
        position={[0, -panelHeight / 2 + 0.025, 0.01]}
        fontSize={0.012}
        color="#6b7280"
        anchorX="center"
        anchorY="middle"
      >
        + add | ✕ remove
      </Text>
    </group>
  );
}

export default Spatial3DWidgetLibrary;
