/**
 * VR Recovery Panel
 *
 * 3D UI panel shown in VR when there are crashed/quarantined widgets.
 * Allows users to clear quarantined widgets and exit safe mode.
 */

import { useState, useCallback } from 'react';
import { Text, RoundedBox } from '@react-three/drei';
import { ThreeEvent } from '@react-three/fiber';
import {
  useVRCrashRecoveryStore,
  useVRSafeMode,
  useCrashedWidgets,
  useQuarantinedWidgetIds,
} from '../../../state/useVRCrashRecoveryStore';
import { useCanvasStore } from '../../../state/useCanvasStore';
import { vrLog } from '../xr/VRDebugPanel';

// ============================================================================
// Types
// ============================================================================

interface VRRecoveryPanelProps {
  /** Position in 3D space */
  position?: [number, number, number];
  /** Whether the panel is visible */
  visible?: boolean;
}

interface RecoveryButtonProps {
  position: [number, number, number];
  label: string;
  onClick: () => void;
  color?: string;
  hoverColor?: string;
  width?: number;
}

// ============================================================================
// Recovery Button Component
// ============================================================================

function RecoveryButton({
  position,
  label,
  onClick,
  color = '#4a4a6a',
  hoverColor = '#6a6a8a',
  width = 0.25,
}: RecoveryButtonProps) {
  const [hovered, setHovered] = useState(false);

  const handleClick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      onClick();
    },
    [onClick]
  );

  return (
    <group position={position}>
      <RoundedBox
        args={[width, 0.06, 0.02]}
        radius={0.01}
        smoothness={4}
        onClick={handleClick}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
      >
        <meshStandardMaterial
          color={hovered ? hoverColor : color}
          transparent
          opacity={0.9}
        />
      </RoundedBox>
      <Text
        position={[0, 0, 0.015]}
        fontSize={0.025}
        color="#ffffff"
        anchorX="center"
        anchorY="middle"
        font="/fonts/Inter-Medium.woff"
      >
        {label}
      </Text>
    </group>
  );
}

// ============================================================================
// Main Component
// ============================================================================

export function VRRecoveryPanel({
  position = [0, 1.6, -0.8],
  visible = true,
}: VRRecoveryPanelProps) {
  const safeModeActive = useVRSafeMode();
  const crashedWidgets = useCrashedWidgets();
  const quarantinedIds = useQuarantinedWidgetIds();
  const removeWidget = useCanvasStore((s) => s.removeWidget);

  const {
    clearCrashRecords,
    disableSafeMode,
    unquarantineWidget,
  } = useVRCrashRecoveryStore();

  // Don't render if nothing to show
  const hasQuarantinedWidgets = quarantinedIds.length > 0;
  const hasCrashedWidgets = crashedWidgets.length > 0;

  if (!visible || (!safeModeActive && !hasQuarantinedWidgets && !hasCrashedWidgets)) {
    return null;
  }

  const handleClearQuarantine = () => {
    vrLog('[Recovery] Clearing all quarantined widgets');
    clearCrashRecords();
  };

  const handleRemoveQuarantined = () => {
    vrLog('[Recovery] Removing quarantined widgets from canvas');
    quarantinedIds.forEach((id) => {
      removeWidget(id);
    });
    clearCrashRecords();
  };

  const handleExitSafeMode = () => {
    vrLog('[Recovery] Exiting safe mode');
    disableSafeMode();
  };

  const handleRetryAll = () => {
    vrLog('[Recovery] Retrying all quarantined widgets');
    quarantinedIds.forEach((id) => {
      unquarantineWidget(id);
    });
  };

  return (
    <group position={position}>
      {/* Panel background */}
      <RoundedBox
        args={[0.5, 0.4, 0.02]}
        radius={0.02}
        smoothness={4}
      >
        <meshStandardMaterial
          color="#1a1a2e"
          transparent
          opacity={0.95}
        />
      </RoundedBox>

      {/* Header */}
      <group position={[0, 0.15, 0.015]}>
        {/* Warning icon */}
        <Text
          position={[-0.18, 0, 0]}
          fontSize={0.04}
          color="#ff8844"
          anchorX="center"
          anchorY="middle"
        >
          {'!'}
        </Text>

        <Text
          position={[0.02, 0, 0]}
          fontSize={0.035}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
          font="/fonts/Inter-Bold.woff"
        >
          VR Recovery
        </Text>
      </group>

      {/* Status info */}
      <Text
        position={[0, 0.08, 0.015]}
        fontSize={0.022}
        color="#aaaacc"
        anchorX="center"
        anchorY="middle"
        font="/fonts/Inter-Regular.woff"
      >
        {safeModeActive
          ? 'Safe Mode Active'
          : `${quarantinedIds.length} widget${quarantinedIds.length !== 1 ? 's' : ''} quarantined`}
      </Text>

      {/* Crashed widget list (show first 3) */}
      {crashedWidgets.slice(0, 3).map((record, index) => (
        <Text
          key={record.widgetId}
          position={[0, 0.04 - index * 0.03, 0.015]}
          fontSize={0.018}
          color={record.quarantined ? '#ff6666' : '#ffaa66'}
          anchorX="center"
          anchorY="middle"
          maxWidth={0.45}
          font="/fonts/Inter-Regular.woff"
        >
          {`${record.widgetName || record.widgetDefId.split('.').pop()} (${record.crashCount}x)`}
        </Text>
      ))}

      {/* More indicator */}
      {crashedWidgets.length > 3 && (
        <Text
          position={[0, 0.04 - 3 * 0.03, 0.015]}
          fontSize={0.016}
          color="#888888"
          anchorX="center"
          anchorY="middle"
          font="/fonts/Inter-Regular.woff"
        >
          {`+${crashedWidgets.length - 3} more`}
        </Text>
      )}

      {/* Action buttons */}
      <group position={[0, -0.08, 0]}>
        {/* Remove quarantined widgets */}
        <RecoveryButton
          position={[-0.12, 0, 0]}
          label="Remove"
          onClick={handleRemoveQuarantined}
          color="#aa4444"
          hoverColor="#cc5555"
          width={0.2}
        />

        {/* Retry (unquarantine) */}
        <RecoveryButton
          position={[0.12, 0, 0]}
          label="Retry"
          onClick={handleRetryAll}
          color="#44aa44"
          hoverColor="#55cc55"
          width={0.2}
        />
      </group>

      {/* Safe mode button */}
      {safeModeActive && (
        <RecoveryButton
          position={[0, -0.15, 0]}
          label="Exit Safe Mode"
          onClick={handleExitSafeMode}
          color="#4444aa"
          hoverColor="#5555cc"
          width={0.3}
        />
      )}

      {/* Clear all button */}
      <RecoveryButton
        position={[0, safeModeActive ? -0.22 : -0.15, 0]}
        label="Clear History"
        onClick={handleClearQuarantine}
        color="#666666"
        hoverColor="#888888"
        width={0.25}
      />
    </group>
  );
}

export default VRRecoveryPanel;
