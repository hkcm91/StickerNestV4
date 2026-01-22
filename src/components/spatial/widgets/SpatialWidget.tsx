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
import { useActiveSpatialMode } from '../../../state/useSpatialModeStore';
import type { WidgetInstance } from '../../../types/domain';
import {
  toSpatialSize,
  toSpatialRotation,
  DEFAULT_WIDGET_Z,
  DEFAULT_EYE_HEIGHT,
} from '../../../utils/spatialCoordinates';
import { Widget3DHandles, type HandleType } from '../xr/widget-handles';
import { canRenderWidget, getWidgetTypeEmoji, formatWidgetType } from './spatialWidgetUtils';
import { vrLog } from '../xr/VRDebugPanel';
import { getBuiltinWidget } from '../../../widgets/builtin';
import { getWidgetHtml, createSpatial3DAPI } from './spatialWidgetUtils';
import { getWidgetFetchStatus, fetchAndCacheWidgetHtml } from './vrWidgetHtmlCache';
import { useTransformRegistration } from '../../../hooks/useTransformRegistration';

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

  // Use refs for useFrame to avoid stale closure issues
  const grabbedRef = useRef(grabbed);
  const grabOffsetRef = useRef(grabOffset);
  const isPresentingRef = useRef(isPresenting);
  grabbedRef.current = grabbed;
  grabOffsetRef.current = grabOffset;
  isPresentingRef.current = isPresenting;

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

  // === UNIFIED TRANSFORM REGISTRATION ===
  // Register with TransformService for consistent hierarchy across 2D and 3D
  const parentId = widget.parentId ?? null;
  const {
    worldTransform,
    position3D: hierarchyPosition3D,
    rotation3D: hierarchyRotation3D,
    children: childWidgetIds,
    isRegistered,
  } = useTransformRegistration(widget.id, {
    localTransform: {
      position: widget.position,
      rotation: widget.rotation || 0,
      scale: { x: 1, y: 1 },
    },
    parentId,
    spatial3D: {
      enabled: true,
      width: widget.width,
      height: widget.height,
      zOffset: DEFAULT_WIDGET_Z + zOffset,
    },
  });

  // Use hierarchy-computed 3D position, falling back to manual calculation
  const position3D = useMemo((): [number, number, number] => {
    if (hierarchyPosition3D) {
      return hierarchyPosition3D;
    }
    // Fallback: manual calculation (for backward compatibility)
    const size3D = toSpatialSize({ width: widget.width, height: widget.height });
    const canvasWidth = 1920;
    const canvasHeight = 1080;
    const normalizedX = widget.position.x / canvasWidth;
    const normalizedY = widget.position.y / canvasHeight;
    const viewingWidth = 4;
    const viewingHeight = 1.5;
    const x = (normalizedX - 0.5) * viewingWidth + size3D.width / 2;
    const y = DEFAULT_EYE_HEIGHT - (normalizedY - 0.5) * viewingHeight - size3D.height / 2;
    const z = DEFAULT_WIDGET_Z + zOffset;
    return [x, y, z];
  }, [hierarchyPosition3D, widget.position, widget.width, widget.height, zOffset]);

  // Use hierarchy-computed 3D rotation with facing adjustment
  const rotation3D = useMemo((): [number, number, number] => {
    const widgetX = position3D[0];
    const widgetZ = position3D[2];
    // Calculate angle to face the origin (user position)
    const facingAngleY = Math.atan2(-widgetX, -widgetZ);

    // Start with hierarchy rotation if available
    const baseRotation = hierarchyRotation3D ?? toSpatialRotation(widget.rotation || 0);

    return [baseRotation[0], facingAngleY, baseRotation[2] + additionalRotation];
  }, [hierarchyRotation3D, widget.rotation, position3D, additionalRotation]);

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

  // Update position during grab - reads from refs to avoid stale closures
  useFrame(({ raycaster }) => {
    if (!grabbedRef.current || !grabOffsetRef.current || !groupRef.current || !isPresentingRef.current) return;

    // For VR grab - project forward from controller
    const origin = raycaster.ray.origin.clone();
    const direction = raycaster.ray.direction.clone();
    const grabDistance = 2; // meters

    const newPosition = origin.add(direction.multiplyScalar(grabDistance)).sub(grabOffsetRef.current);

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

      {/* Widget content - Html on desktop, native Three.js in VR */}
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

      {/* View mode indicator - subtle eye icon in corner */}
      {!interactive && (
        <group position={[size3D.width / 2 - 0.03, size3D.height / 2 - 0.03, 0.01]}>
          <mesh>
            <circleGeometry args={[0.018, 16]} />
            <meshBasicMaterial color="#1e293b" transparent opacity={0.9} />
          </mesh>
          <Text
            fontSize={0.016}
            color="#60a5fa"
            anchorX="center"
            anchorY="middle"
          >
            👁
          </Text>
        </group>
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

  // Position content below the title bar
  const contentYOffset = -titleBarHeight / 2;

  // ========================================================================
  // VR/AR MODE: Use native Three.js rendering (Html doesn't work in immersive XR)
  // ========================================================================
  if (isPresenting) {
    return (
      <VRNativeContent
        widget={widget}
        width={size3D.width}
        height={contentHeight}
        yOffset={contentYOffset}
      />
    );
  }

  // ========================================================================
  // DESKTOP MODE: Use Html component for full DOM rendering
  // ========================================================================
  const pixelsPerMeter = 200;
  const pixelWidth = Math.round(size3D.width * pixelsPerMeter);
  const pixelHeight = Math.round(contentHeight * pixelsPerMeter);
  const contentScale = 1 / pixelsPerMeter;

  return (
    <Html
      transform
      position={[0, contentYOffset, 0.005]}
      scale={contentScale}
      occlude={false}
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
          background: 'transparent',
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
// VR Native Content - Renders widget content using Three.js primitives
// ============================================================================

interface VRNativeContentProps {
  widget: WidgetInstance;
  width: number;
  height: number;
  yOffset: number;
}

function VRNativeContent({ widget, width, height, yOffset }: VRNativeContentProps) {
  const state = widget.state as Record<string, any> || {};

  // For basic-text widgets, render the actual text content
  if (widget.widgetDefId === 'stickernest.basic-text') {
    const textContent = state.content || state.text || 'Text';
    const fontSize = Math.min(height * 0.15, 0.08);

    return (
      <group position={[0, yOffset, 0.005]}>
        <Text
          position={[0, 0, 0]}
          fontSize={fontSize}
          color={state.color || '#ffffff'}
          anchorX="center"
          anchorY="middle"
          maxWidth={width * 0.9}
          textAlign={(state.textAlign as any) || 'center'}
        >
          {textContent}
        </Text>
      </group>
    );
  }

  // For other widgets, show key state data if available
  const stateKeys = Object.keys(state);
  const hasState = stateKeys.length > 0;
  const baseScale = Math.min(width, height, 0.5);

  // Try to extract meaningful content from state
  let displayContent = '';
  if (state.title) displayContent = state.title;
  else if (state.name) displayContent = state.name;
  else if (state.label) displayContent = state.label;
  else if (state.value !== undefined) displayContent = String(state.value);
  else if (state.text) displayContent = state.text;
  else if (state.content) displayContent = String(state.content).slice(0, 100);

  return (
    <group position={[0, yOffset, 0.005]}>
      {/* Widget icon */}
      <Text
        position={[0, height * 0.15, 0]}
        fontSize={baseScale * 0.3}
        color="white"
        anchorX="center"
        anchorY="middle"
      >
        {getWidgetTypeEmoji(widget.widgetDefId)}
      </Text>

      {/* Display extracted content or widget type */}
      <Text
        position={[0, -height * 0.05, 0]}
        fontSize={baseScale * 0.1}
        color="#e2e8f0"
        anchorX="center"
        anchorY="middle"
        maxWidth={width * 0.85}
        textAlign="center"
      >
        {displayContent || formatWidgetType(widget.widgetDefId)}
      </Text>

      {/* Show state summary if available */}
      {hasState && !displayContent && (
        <Text
          position={[0, -height * 0.25, 0]}
          fontSize={baseScale * 0.06}
          color="#94a3b8"
          anchorX="center"
          anchorY="middle"
          maxWidth={width * 0.85}
        >
          {`${stateKeys.length} properties`}
        </Text>
      )}
    </group>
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
    const widgetState = widget.state as any || {};
    const mockAPI = createWidgetAPIScript(widget, widgetState, source);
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
// Widget API Script Generator
// ============================================================================

function createWidgetAPIScript(widget: WidgetInstance, state: any, source: string | undefined): string {
  return `<script>
    window.WidgetAPI = {
      widgetId: '${widget.id}',
      widgetDefId: '${widget.widgetDefId}',
      emit: function(type, data) { console.log('[VR Widget] emit:', type, data); },
      emitEvent: function(e) { console.log('[VR Widget] emitEvent:', e); },
      emitOutput: function(port, data) { console.log('[VR Widget] emitOutput:', port, data); },
      onEvent: function(type, handler) { return function() {}; },
      on: function(type, handler) { return function() {}; },
      onInput: function(port, handler) { return function() {}; },
      onDestroy: function(handler) { return function() {}; },
      onResize: function(handler) { return function() {}; },
      getState: function() { return ${JSON.stringify(state || {})}; },
      setState: function(patch) { Object.assign(window.WidgetAPI._state, patch); },
      _state: ${JSON.stringify(state || {})},
      _source: '${source || ''}',
      getAssetUrl: function(path) {
        if (this._source === 'local') {
          if (path.startsWith('/') || path.startsWith('http')) return path;
          return '/test-widgets/${widget.widgetDefId}/' + path;
        }
        return path;
      },
      log: function() { console.log.apply(console, ['[${widget.widgetDefId}]'].concat(Array.from(arguments))); },
      onMount: function(callback) { setTimeout(function() { callback({ state: ${JSON.stringify(state || {})} }); }, 0); },
    };
  </script>`;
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

export default SpatialWidget;
