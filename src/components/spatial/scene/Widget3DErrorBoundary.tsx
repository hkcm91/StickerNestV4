/**
 * Widget 3D Error Boundary
 *
 * Wraps individual 3D widgets to catch rendering errors.
 * Reports crashes to the VR crash recovery store for quarantine.
 * Renders a placeholder when a widget crashes.
 */

import React, { Component, ReactNode } from 'react';
import * as THREE from 'three';
import { Text } from '@react-three/drei';
import { recordWidgetCrash } from '../../../state/useVRCrashRecoveryStore';

// ============================================================================
// Types
// ============================================================================

interface Widget3DErrorBoundaryProps {
  /** Widget instance ID */
  widgetId: string;
  /** Widget definition ID (type) */
  widgetDefId: string;
  /** Widget display name */
  widgetName?: string;
  /** Position for error placeholder */
  position?: [number, number, number];
  /** Children to render */
  children: ReactNode;
  /** Custom fallback to render on error */
  fallback?: ReactNode;
  /** Called when an error is caught */
  onError?: (error: Error, widgetId: string) => void;
}

interface Widget3DErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

// ============================================================================
// Error Placeholder Component
// ============================================================================

interface ErrorPlaceholderProps {
  widgetId: string;
  widgetDefId: string;
  widgetName?: string;
  errorMessage: string;
  position?: [number, number, number];
}

function ErrorPlaceholder({
  widgetId,
  widgetDefId,
  widgetName,
  errorMessage,
  position = [0, 0, 0],
}: ErrorPlaceholderProps) {
  const displayName = widgetName || widgetDefId.split('.').pop() || 'Widget';

  return (
    <group position={position}>
      {/* Warning box */}
      <mesh>
        <boxGeometry args={[0.4, 0.3, 0.05]} />
        <meshStandardMaterial
          color="#ff4444"
          transparent
          opacity={0.8}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Warning icon (!) */}
      <Text
        position={[0, 0.05, 0.03]}
        fontSize={0.1}
        color="#ffffff"
        anchorX="center"
        anchorY="middle"
        font="/fonts/Inter-Bold.woff"
      >
        !
      </Text>

      {/* Widget name */}
      <Text
        position={[0, -0.05, 0.03]}
        fontSize={0.03}
        color="#ffffff"
        anchorX="center"
        anchorY="middle"
        maxWidth={0.35}
        font="/fonts/Inter-Medium.woff"
      >
        {displayName}
      </Text>

      {/* Error label */}
      <Text
        position={[0, -0.1, 0.03]}
        fontSize={0.02}
        color="#ffaaaa"
        anchorX="center"
        anchorY="middle"
        maxWidth={0.35}
        font="/fonts/Inter-Regular.woff"
      >
        Crashed - Quarantined
      </Text>
    </group>
  );
}

// ============================================================================
// Error Boundary Class Component
// ============================================================================

export class Widget3DErrorBoundary extends Component<
  Widget3DErrorBoundaryProps,
  Widget3DErrorBoundaryState
> {
  constructor(props: Widget3DErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): Widget3DErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    const { widgetId, widgetDefId, widgetName, onError } = this.props;

    // Log the error
    console.error(
      `[Widget3DErrorBoundary] Widget crashed: ${widgetId} (${widgetDefId})`,
      error,
      errorInfo
    );

    // Record the crash in the recovery store
    recordWidgetCrash(widgetId, widgetDefId, error, widgetName);

    // Call optional error handler
    onError?.(error, widgetId);
  }

  render() {
    const { hasError, error } = this.state;
    const { widgetId, widgetDefId, widgetName, position, children, fallback } = this.props;

    if (hasError) {
      // Use custom fallback if provided
      if (fallback) {
        return <>{fallback}</>;
      }

      // Default error placeholder
      return (
        <ErrorPlaceholder
          widgetId={widgetId}
          widgetDefId={widgetDefId}
          widgetName={widgetName}
          errorMessage={error?.message || 'Unknown error'}
          position={position}
        />
      );
    }

    return <>{children}</>;
  }
}

// ============================================================================
// Hook for functional component error handling
// ============================================================================

/**
 * Higher-order component to wrap 3D widgets with error boundary
 */
export function withWidget3DErrorBoundary<P extends object>(
  WrappedComponent: React.ComponentType<P>,
  getWidgetInfo: (props: P) => {
    widgetId: string;
    widgetDefId: string;
    widgetName?: string;
    position?: [number, number, number];
  }
) {
  const displayName = WrappedComponent.displayName || WrappedComponent.name || 'Component';

  const WithErrorBoundary = (props: P) => {
    const { widgetId, widgetDefId, widgetName, position } = getWidgetInfo(props);

    return (
      <Widget3DErrorBoundary
        widgetId={widgetId}
        widgetDefId={widgetDefId}
        widgetName={widgetName}
        position={position}
      >
        <WrappedComponent {...props} />
      </Widget3DErrorBoundary>
    );
  };

  WithErrorBoundary.displayName = `withWidget3DErrorBoundary(${displayName})`;
  return WithErrorBoundary;
}

export default Widget3DErrorBoundary;
