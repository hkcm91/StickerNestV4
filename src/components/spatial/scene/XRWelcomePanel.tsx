/**
 * XR Welcome Panel
 *
 * Welcome panel that appears when entering XR mode.
 * Confirms the system is working and provides basic guidance.
 * Fades out after a few seconds to avoid being intrusive.
 */

import { useState, useEffect } from 'react';
import { Text } from '@react-three/drei';

// ============================================================================
// Types
// ============================================================================

export interface XRWelcomePanelProps {
  mode: 'vr' | 'ar' | 'desktop';
  widgetCount: number;
}

// ============================================================================
// Component
// ============================================================================

export function XRWelcomePanel({ mode, widgetCount }: XRWelcomePanelProps) {
  const [visible, setVisible] = useState(true);
  const [opacity, setOpacity] = useState(1);

  // Fade out after 8 seconds
  useEffect(() => {
    const fadeTimer = setTimeout(() => {
      setOpacity(0.3);
    }, 6000);

    const hideTimer = setTimeout(() => {
      setVisible(false);
    }, 15000);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  const isVR = mode === 'vr';
  const title = isVR ? '🥽 VR Mode Active' : '📱 AR Mode Active';
  const color = isVR ? '#8b5cf6' : '#22c55e';

  return (
    <group position={[0, 1.6, -1.5]}>
      {/* Background panel */}
      <mesh position={[0, 0, -0.01]}>
        <planeGeometry args={[1.4, 0.6]} />
        <meshBasicMaterial
          color="#0a0a15"
          transparent
          opacity={0.9 * opacity}
        />
      </mesh>

      {/* Border glow */}
      <mesh position={[0, 0, -0.02]}>
        <planeGeometry args={[1.44, 0.64]} />
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.4 * opacity}
        />
      </mesh>

      {/* Title */}
      <Text
        position={[0, 0.18, 0]}
        fontSize={0.1}
        color={color}
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.003}
        outlineColor="#000000"
      >
        {title}
      </Text>

      {/* Status info */}
      <Text
        position={[0, 0, 0]}
        fontSize={0.06}
        color="white"
        anchorX="center"
        anchorY="middle"
      >
        {widgetCount > 0
          ? `${widgetCount} widget${widgetCount > 1 ? 's' : ''} loaded`
          : 'Ready to add widgets'}
      </Text>

      {/* Instructions */}
      <Text
        position={[0, -0.15, 0]}
        fontSize={0.04}
        color="#9ca3af"
        anchorX="center"
        anchorY="middle"
        maxWidth={1.2}
        textAlign="center"
      >
        {isVR
          ? 'Look for the toolbar • Point to interact • Thumbstick to teleport'
          : 'Look around to see boundaries • Tap surfaces to place content'}
      </Text>
    </group>
  );
}

export default XRWelcomePanel;
