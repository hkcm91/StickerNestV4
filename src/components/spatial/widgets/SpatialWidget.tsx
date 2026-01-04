/**
 * StickerNest - SpatialWidget
 *
 * Renders a single widget as a 3D panel in VR/AR space.
 * Uses Html component from drei for content rendering.
 *
 * IMPORTANT: This component must ALWAYS render something visible
 * so users can see where widgets are, even if content fails to load.
 */

import React, { useState, useCallback, useRef, useMemo, useEffect } from 'react';
import { useFrame, ThreeEvent } from '@react-three/fiber';
import { Text, Html, useCursor } from '@react-three/drei';
import { useXR } from '@react-three/xr';
import { Vector3, Mesh, Group } from 'three';
import type { WidgetInstance } from '../../../types/domain';
import {
  toSpatialSize,
  toSpatialRotation,
  PIXELS_PER_METER,
  DEFAULT_WIDGET_Z,
  DEFAULT_EYE_HEIGHT,
} from '../../../utils/spatialCoordinates';
import { useActiveSpatialMode } from '../../../state/useSpatialModeStore';
import { Widget3DHandles, type HandleType } from '../xr/Widget3DHandles';
import { canRenderWidget, getWidgetTypeEmoji, formatWidgetType } from './spatialWidgetUtils';
import { vrLog } from '../xr/VRDebugPanel';
import { getBuiltinWidget } from '../../../widgets/builtin';
import { getWidgetHtml, createSpatial3DAPI, getWidgetResolutionScale } from './spatialWidgetUtils';
import { getCachedWidgetHtml, getWidgetFetchStatus, fetchAndCacheWidgetHtml } from './vrWidgetHtmlCache';

// ============================================================================
// Types
// ============================================================================

export interface SpatialWidgetProps {
  widget: WidgetInstance;
  selected?: boolean;
  onClick?: (widget: WidgetInstance) => void;
  onPositionChange?: (widgetId: string, position: [number, number, number]) => void;
  onRotationChange?: (widgetId: string, rotation: [number, number, number]) => void;
  onScaleChange?: (widgetId: string, scale: number) => void;
  onSizeChange?: (widgetId: string, width: number, height: number) => void;
  zOffset?: number;
  interactive?: boolean;
  debug?: boolean;
  accentColor?: string;
}

// ============================================================================
// Panel Colors
// ============================================================================

const PANEL_COLORS = {
  default: '#1a1625',
  hovered: '#2d2640',
  selected: '#3d2d5a',
  border: '#8b5cf6',
};

// ============================================================================
// Main Component
// ============================================================================

export function SpatialWidget({
  widget,
  selected = false,
  onClick,
  onPositionChange,
  onRotationChange,
  onScaleChange,
  onSizeChange,
  zOffset = 0,
  interactive = true,
  debug = false,
  accentColor = '#8b5cf6',
}: SpatialWidgetProps) {
  const groupRef = useRef<Group>(null);
  const meshRef = useRef<Mesh>(null);
  const spatialMode = useActiveSpatialMode();
  const session = useXR((state) => state.session);
  const isPresenting = !!session;

  // Interaction state
  const [hovered, setHovered] = useState(false);
  const [grabbed, setGrabbed] = useState(false);
  const [grabOffset, setGrabOffset] = useState<Vector3 | null>(null);

  // Resize state
  const [liveSize, setLiveSize] = useState<{ width: number; height: number } | null>(null);
  const [isResizing, setIsResizing] = useState(false);

  // Rotation state
  const [additionalRotation, setAdditionalRotation] = useState(0);
  const [isRotating, setIsRotating] = useState(false);

  // HTML loading state for local widgets
  const [htmlLoadState, setHtmlLoadState] = useState<'idle' | 'loading' | 'loaded' | 'error'>('idle');

  // Cursor state
  useCursor(hovered && interactive);

  // Debug logging on mount
  useEffect(() => {
    const builtin = getBuiltinWidget(widget.widgetDefId);
    const canRender = canRenderWidget(widget);
    console.log('[SpatialWidget] Mounted:', {
      id: widget.id,
      name: widget.name,
      widgetDefId: widget.widgetDefId,
      hasBuiltin: !!builtin,
      hasComponent: !!builtin?.component,
      hasHtml: !!builtin?.html,
      source: widget.metadata?.source,
      canRender,
      position: widget.position,
      size: { width: widget.width, height: widget.height },
    });
  }, [widget.id]);

  // Fetch HTML for local widgets
  useEffect(() => {
    if (widget.metadata?.source === 'local') {
      const currentStatus = getWidgetFetchStatus(widget.widgetDefId);
      if (currentStatus === 'idle' || currentStatus === 'error') {
        setHtmlLoadState('loading');
        fetchAndCacheWidgetHtml(widget.widgetDefId)
          .then(html => {
            setHtmlLoadState(html ? 'loaded' : 'error');
          })
          .catch(() => setHtmlLoadState('error'));
      } else if (currentStatus === 'loading') {
        setHtmlLoadState('loading');
      } else {
        setHtmlLoadState('loaded');
      }
    }
  }, [widget.widgetDefId, widget.metadata?.source]);

  // Calculate 3D position from 2D canvas position
  const position3D = useMemo((): [number, number, number] => {
    const size3D = toSpatialSize({ width: widget.width, height: widget.height });

    // Assume standard canvas dimensions for normalization
    const canvasWidth = 1920;
    const canvasHeight = 1080;

    // Normalize position to 0-1 range
    const normalizedX = widget.position.x / canvasWidth;
    const normalizedY = widget.position.y / canvasHeight;

    // Define VR viewing area dimensions
    const viewingWidth = 4; // 4 meters wide (-2 to +2)
    const viewingHeight = 1.5; // 1.5 meters tall

    // X: Center at 0, spread across viewing width
    const x = (normalizedX - 0.5) * viewingWidth + size3D.width / 2;

    // Y: Center at eye height, spread vertically
    const y = DEFAULT_EYE_HEIGHT - (normalizedY - 0.5) * viewingHeight - size3D.height / 2;

    // Z: Fixed comfortable reading distance
    const z = DEFAULT_WIDGET_Z + zOffset;

    return [x, y, z];
  }, [widget.position, widget.width, widget.height, zOffset]);

  // Calculate 3D rotation (face towards user)
  const rotation3D = useMemo((): [number, number, number] => {
    const widgetX = position3D[0];
    const widgetZ = position3D[2];

    // Calculate angle to face the origin (user position)
    const facingAngleY = Math.atan2(-widgetX, -widgetZ);

    // Add any existing widget rotation plus additional rotation from handles
    const existingRotation = toSpatialRotation(widget.rotation || 0);

    return [existingRotation[0], facingAngleY, existingRotation[2] + additionalRotation];
  }, [widget.rotation, position3D, additionalRotation]);

  // Calculate 3D size (live during resize, or from widget)
  const size3D = useMemo(() => {
    if (isResizing && liveSize) {
      return { width: liveSize.width, height: liveSize.height };
    }
    return toSpatialSize({ width: widget.width, height: widget.height });
  }, [widget.width, widget.height, isResizing, liveSize]);

  // Panel color based on state
  const panelColor = selected ? PANEL_COLORS.selected : hovered ? PANEL_COLORS.hovered : PANEL_COLORS.default;

  // Check if widget can render content
  const canRender = canRenderWidget(widget);

  // Handle click
  const handleClick = useCallback((e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    vrLog(`[SpatialWidget] Click on: ${widget.id}`);
    if (interactive && onClick) {
      onClick(widget);
    }
  }, [interactive, onClick, widget]);

  // Handle pointer down for grab
  const handlePointerDown = useCallback((e: ThreeEvent<PointerEvent>) => {
    if (!interactive) return;
    e.stopPropagation();

    const point = e.point;
    if (groupRef.current) {
      const worldPos = new Vector3();
      groupRef.current.getWorldPosition(worldPos);
      setGrabOffset(point.clone().sub(worldPos));
      setGrabbed(true);
    }
  }, [interactive]);

  // Handle pointer up to release grab
  const handlePointerUp = useCallback(() => {
    setGrabbed(false);
    setGrabOffset(null);
  }, []);

  // Update position during grab
  useFrame(({ raycaster }) => {
    if (!grabbed || !grabOffset || !groupRef.current || !isPresenting) return;

    // For VR grab - project forward from controller
    const origin = raycaster.ray.origin.clone();
    const direction = raycaster.ray.direction.clone();
    const grabDistance = 2; // meters

    const newPosition = origin.add(direction.multiplyScalar(grabDistance)).sub(grabOffset);

    groupRef.current.position.set(newPosition.x, newPosition.y, newPosition.z);

    onPositionChange?.(widget.id, [newPosition.x, newPosition.y, newPosition.z]);
  });

  // Handle resize
  const handleResize = useCallback((handle: HandleType, deltaX: number, deltaY: number) => {
    const currentWidth = liveSize?.width ?? size3D.width;
    const currentHeight = liveSize?.height ?? size3D.height;

    let newWidth = currentWidth;
    let newHeight = currentHeight;

    const resizeSpeed = 0.5;

    if (handle.includes('right')) newWidth += deltaX * resizeSpeed;
    if (handle.includes('left')) newWidth -= deltaX * resizeSpeed;
    if (handle.includes('top')) newHeight += deltaY * resizeSpeed;
    if (handle.includes('bottom')) newHeight -= deltaY * resizeSpeed;

    newWidth = Math.max(0.1, newWidth);
    newHeight = Math.max(0.1, newHeight);

    setLiveSize({ width: newWidth, height: newHeight });
  }, [liveSize, size3D]);

  const handleResizeStart = useCallback(() => {
    setIsResizing(true);
    setLiveSize(size3D);
  }, [size3D]);

  const handleResizeEnd = useCallback(() => {
    setIsResizing(false);
    if (liveSize && onSizeChange) {
      onSizeChange(widget.id, liveSize.width, liveSize.height);
    }
    setLiveSize(null);
  }, [liveSize, onSizeChange, widget.id]);

  // Handle rotation
  const handleRotate = useCallback((delta: number) => {
    setAdditionalRotation((prev) => prev + delta);
  }, []);

  const handleRotateStart = useCallback(() => {
    setIsRotating(true);
  }, []);

  const handleRotateEnd = useCallback(() => {
    setIsRotating(false);
    if (onRotationChange) {
      onRotationChange(widget.id, rotation3D);
    }
  }, [onRotationChange, widget.id, rotation3D]);

  // Title bar height in 3D space
  const titleBarHeight = 0.08;
  const contentHeight = size3D.height - titleBarHeight;

  return (
    <group ref={groupRef} position={position3D} rotation={rotation3D}>
      {/* TITLE BAR - Interactive grab area for selection/dragging */}
      <mesh
        ref={meshRef}
        name={`widget-titlebar-${widget.id}`}
        position={[0, size3D.height / 2 - titleBarHeight / 2, 0.001]}
        onClick={handleClick}
        onPointerEnter={() => {
          setHovered(true);
          console.log('[SpatialWidget] Title bar ENTER:', widget.id);
        }}
        onPointerLeave={() => {
          setHovered(false);
          console.log('[SpatialWidget] Title bar LEAVE:', widget.id);
        }}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        pointerEventsType="all"
      >
        <planeGeometry args={[size3D.width, titleBarHeight]} />
        <meshBasicMaterial
          color={selected ? accentColor : hovered ? '#4c1d95' : '#2d2640'}
          transparent
          opacity={0.98}
        />
      </mesh>

      {/* Title bar text */}
      <Text
        position={[0, size3D.height / 2 - titleBarHeight / 2, 0.002]}
        fontSize={titleBarHeight * 0.5}
        color="white"
        anchorX="center"
        anchorY="middle"
        maxWidth={size3D.width * 0.9}
      >
        {widget.name || formatWidgetType(widget.widgetDefId)}
      </Text>

      {/* CONTENT AREA - Background panel */}
      <mesh
        name={`widget-content-bg-${widget.id}`}
        position={[0, -titleBarHeight / 2, 0]}
      >
        <planeGeometry args={[size3D.width, contentHeight]} />
        <meshBasicMaterial
          color={panelColor}
          transparent
          opacity={0.95}
        />
      </mesh>

      {/* Selection/hover border */}
      {(selected || hovered) && (
        <mesh position={[0, 0, -0.002]}>
          <planeGeometry args={[size3D.width + 0.02, size3D.height + 0.02]} />
          <meshBasicMaterial
            color={selected ? accentColor : '#6366f1'}
            transparent
            opacity={selected ? 0.8 : 0.4}
          />
        </mesh>
      )}

      {/* Resize/rotate handles when selected */}
      {selected && interactive && (
        <Widget3DHandles
          width={size3D.width}
          height={size3D.height}
          onResizeStart={handleResizeStart}
          onResize={handleResize}
          onResizeEnd={handleResizeEnd}
          onRotateStart={handleRotateStart}
          onRotate={handleRotate}
          onRotateEnd={handleRotateEnd}
        />
      )}

      {/* Widget content - texture in VR, Html on desktop */}
      {canRender ? (
        <WidgetContent
          widget={widget}
          size3D={size3D}
          contentHeight={contentHeight}
          titleBarHeight={titleBarHeight}
          htmlLoadState={htmlLoadState}
          isPresenting={isPresenting}
        />
      ) : (
        /* Fallback: Show widget info when content can't render */
        <WidgetFallback
          widget={widget}
          size3D={size3D}
          reason="No renderable content"
        />
      )}

      {/* Debug label */}
      {debug && (
        <Text
          position={[0, size3D.height / 2 + 0.05, 0.01]}
          fontSize={0.03}
          color="#9ca3af"
          anchorX="center"
        >
          {widget.widgetDefId} | {canRender ? 'CAN RENDER' : 'NO CONTENT'}
        </Text>
      )}
    </group>
  );
}

// ============================================================================
// Widget Content Component
// ============================================================================

interface WidgetContentProps {
  widget: WidgetInstance;
  size3D: { width: number; height: number };
  contentHeight: number;
  titleBarHeight: number;
  htmlLoadState: 'idle' | 'loading' | 'loaded' | 'error';
  isPresenting: boolean;
}

function WidgetContent({ widget, size3D, contentHeight, titleBarHeight, htmlLoadState, isPresenting }: WidgetContentProps) {
  const builtin = getBuiltinWidget(widget.widgetDefId);
  const source = widget.metadata?.source;

  // Calculate pixel dimensions for Html content
  // Use a fixed pixels-per-meter ratio for consistency
  const pixelsPerMeter = 200; // Higher = sharper text
  const pixelWidth = Math.round(size3D.width * pixelsPerMeter);
  const pixelHeight = Math.round(contentHeight * pixelsPerMeter);

  // Scale factor to map pixel content back to 3D meters
  const contentScale = 1 / pixelsPerMeter;

  // Position content below the title bar
  const contentYOffset = -titleBarHeight / 2;

  // ========================================================================
  // VR MODE: Use lightweight 3D text placeholder (html2canvas is too heavy)
  // ========================================================================
  if (isPresenting) {
    return (
      <VRWidgetPlaceholder
        widget={widget}
        width={size3D.width}
        height={contentHeight}
        yOffset={contentYOffset}
      />
    );
  }

  // ========================================================================
  // DESKTOP MODE: Use Html component for direct DOM rendering
  // ========================================================================
  return (
    <Html
      transform
      position={[0, contentYOffset, 0.005]}
      scale={contentScale}
      style={{
        width: `${pixelWidth}px`,
        height: `${pixelHeight}px`,
        overflow: 'hidden',
        borderRadius: '0 0 12px 12px',
        pointerEvents: 'auto',
      }}
    >
      <div
        style={{
          width: '100%',
          height: '100%',
          background: 'transparent', // Panel provides background
          color: 'white',
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: '16px',
          overflow: 'hidden',
        }}
      >
        <WidgetInnerContent
          widget={widget}
          builtin={builtin}
          source={source}
          htmlLoadState={htmlLoadState}
          pixelWidth={pixelWidth}
          pixelHeight={pixelHeight}
        />
      </div>
    </Html>
  );
}

// ============================================================================
// Widget Inner Content
// ============================================================================

interface WidgetInnerContentProps {
  widget: WidgetInstance;
  builtin: any;
  source: string | undefined;
  htmlLoadState: 'idle' | 'loading' | 'loaded' | 'error';
  pixelWidth: number;
  pixelHeight: number;
}

function WidgetInnerContent({
  widget,
  builtin,
  source,
  htmlLoadState,
  pixelWidth,
  pixelHeight,
}: WidgetInnerContentProps) {
  // 1. React component widget
  if (builtin?.component) {
    try {
      const Component = builtin.component as React.ComponentType<{ api: any }>;
      const api = createSpatial3DAPI(widget);
      return <Component api={api} />;
    } catch (err) {
      console.error('[SpatialWidget] React component error:', err);
      return (
        <div style={{ padding: 16, color: '#f87171', textAlign: 'center' }}>
          <div style={{ fontSize: 24, marginBottom: 8 }}>⚠️</div>
          <div>Component Error</div>
        </div>
      );
    }
  }

  // 2. Loading state for local widgets
  if (source === 'local' && (htmlLoadState === 'loading' || htmlLoadState === 'idle')) {
    return (
      <div style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#a5b4fc',
      }}>
        <div style={{ fontSize: 32, marginBottom: 8, animation: 'spin 1s linear infinite' }}>⟳</div>
        <div style={{ fontSize: 14 }}>Loading...</div>
        <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  // 3. Error state for local widgets
  if (source === 'local' && htmlLoadState === 'error') {
    return (
      <div style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        color: '#f87171',
      }}>
        <div style={{ fontSize: 32, marginBottom: 8 }}>⚠️</div>
        <div style={{ fontSize: 14 }}>Failed to load</div>
      </div>
    );
  }

  // 4. HTML content widget
  const htmlContent = getWidgetHtml(widget);
  if (htmlContent) {
    // Special case: basic-text widget - render directly
    if (widget.widgetDefId === 'stickernest.basic-text') {
      const state = widget.state as any || {};
      return (
        <div style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: state.textAlign === 'left' ? 'flex-start' : state.textAlign === 'right' ? 'flex-end' : 'center',
          padding: state.padding || 16,
          color: state.color || '#ffffff',
          fontSize: state.fontSize || 16,
          textAlign: state.textAlign || 'center',
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
        }}>
          {state.content || state.text || 'Text'}
        </div>
      );
    }

    // Other HTML widgets: use iframe
    const mockAPI = createWidgetAPIScript(widget);
    let html = htmlContent;
    const baseTag = source === 'local' ? `<base href="/test-widgets/${widget.widgetDefId}/">` : '';

    if (html.includes('<head>')) {
      html = html.replace('<head>', `<head>${baseTag}${mockAPI}`);
    } else if (html.includes('<html>')) {
      html = html.replace('<html>', `<html><head>${baseTag}${mockAPI}</head>`);
    } else {
      html = `<!DOCTYPE html><html><head>${baseTag}${mockAPI}<style>body{margin:0;background:#1a1625;color:white;}</style></head><body>${html}</body></html>`;
    }

    return (
      <iframe
        srcDoc={html}
        style={{
          width: '100%',
          height: '100%',
          border: 'none',
          background: 'transparent',
        }}
        sandbox="allow-scripts allow-same-origin"
        title={widget.name || widget.widgetDefId}
      />
    );
  }

  // 5. No content fallback
  return (
    <div style={{
      width: '100%',
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      color: '#a5b4fc',
      textAlign: 'center',
      padding: 16,
    }}>
      <div style={{ fontSize: 48, marginBottom: 12 }}>
        {getWidgetTypeEmoji(widget.widgetDefId)}
      </div>
      <div style={{ fontSize: 16, fontWeight: 'bold', marginBottom: 4 }}>
        {widget.name || formatWidgetType(widget.widgetDefId)}
      </div>
      <div style={{ fontSize: 12, color: '#9ca3af' }}>
        {widget.widgetDefId}
      </div>
    </div>
  );
}

// ============================================================================
// Widget Fallback Component
// ============================================================================

interface WidgetFallbackProps {
  widget: WidgetInstance;
  size3D: { width: number; height: number };
  reason: string;
}

function WidgetFallback({ widget, size3D, reason }: WidgetFallbackProps) {
  const baseScale = Math.min(size3D.width, size3D.height, 0.5);

  return (
    <group position={[0, 0, 0.01]}>
      {/* Widget emoji icon */}
      <Text
        position={[0, 0.03, 0]}
        fontSize={baseScale * 0.25}
        color="white"
        anchorX="center"
        anchorY="middle"
      >
        {getWidgetTypeEmoji(widget.widgetDefId)}
      </Text>

      {/* Widget name */}
      <Text
        position={[0, -0.05, 0]}
        fontSize={baseScale * 0.1}
        color="white"
        anchorX="center"
        anchorY="middle"
        maxWidth={size3D.width * 0.9}
      >
        {widget.name || formatWidgetType(widget.widgetDefId)}
      </Text>

      {/* Reason text */}
      <Text
        position={[0, -0.12, 0]}
        fontSize={baseScale * 0.06}
        color="#9ca3af"
        anchorX="center"
        anchorY="middle"
      >
        {reason}
      </Text>
    </group>
  );
}

// ============================================================================
// VR Widget Placeholder (lightweight, no html2canvas)
// ============================================================================

interface VRWidgetPlaceholderProps {
  widget: WidgetInstance;
  width: number;
  height: number;
  yOffset: number;
}

function VRWidgetPlaceholder({ widget, width, height, yOffset }: VRWidgetPlaceholderProps) {
  const baseScale = Math.min(width, height, 0.5);

  return (
    <group position={[0, yOffset, 0.005]}>
      {/* Content background */}
      <mesh>
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial color="#1a1625" transparent opacity={0.95} />
      </mesh>

      {/* Decorative inner border */}
      <mesh position={[0, 0, 0.001]}>
        <planeGeometry args={[width * 0.95, height * 0.9]} />
        <meshBasicMaterial color="#2d2640" transparent opacity={0.8} />
      </mesh>

      {/* Widget icon/emoji */}
      <Text
        position={[0, height * 0.15, 0.002]}
        fontSize={baseScale * 0.3}
        color="white"
        anchorX="center"
        anchorY="middle"
      >
        {getWidgetTypeEmoji(widget.widgetDefId)}
      </Text>

      {/* Widget name */}
      <Text
        position={[0, -height * 0.1, 0.002]}
        fontSize={baseScale * 0.12}
        color="white"
        anchorX="center"
        anchorY="middle"
        maxWidth={width * 0.85}
      >
        {widget.name || formatWidgetType(widget.widgetDefId)}
      </Text>

      {/* Widget type */}
      <Text
        position={[0, -height * 0.25, 0.002]}
        fontSize={baseScale * 0.08}
        color="#a5b4fc"
        anchorX="center"
        anchorY="middle"
        maxWidth={width * 0.8}
      >
        {widget.widgetDefId}
      </Text>

      {/* VR badge */}
      <group position={[width * 0.4, height * 0.4, 0.002]}>
        <mesh>
          <planeGeometry args={[0.06, 0.025]} />
          <meshBasicMaterial color="#8b5cf6" />
        </mesh>
        <Text
          position={[0, 0, 0.001]}
          fontSize={0.012}
          color="white"
          anchorX="center"
          anchorY="middle"
        >
          VR
        </Text>
      </group>
    </group>
  );
}

// ============================================================================
// Helper: Create Widget API Script
// ============================================================================

function createWidgetAPIScript(widget: WidgetInstance): string {
  const state = widget.state || {};
  return `<script>
    window.WidgetAPI = {
      widgetId: '${widget.id}',
      widgetDefId: '${widget.widgetDefId}',
      emit: function(type, data) { console.log('[VR Widget] emit:', type, data); },
      emitEvent: function(e) { console.log('[VR Widget] emitEvent:', e); },
      emitOutput: function(port, data) { console.log('[VR Widget] emitOutput:', port, data); },
      onEvent: function(type, handler) { return function() {}; },
      onInput: function(port, handler) { return function() {}; },
      getState: function() { return ${JSON.stringify(state)}; },
      setState: function(patch) { Object.assign(window.WidgetAPI._state, patch); },
      _state: ${JSON.stringify(state)},
      getAssetUrl: function(path) { return path; },
      log: function() { console.log.apply(console, ['[${widget.widgetDefId}]'].concat(Array.from(arguments))); },
      onMount: function(callback) { setTimeout(function() { callback({ state: ${JSON.stringify(state)} }); }, 0); },
    };
  </script>`;
}

export default SpatialWidget;
