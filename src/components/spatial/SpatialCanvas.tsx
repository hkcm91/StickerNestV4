/**
 * StickerNest - SpatialCanvas
 *
 * The WebGL/Three.js renderer for VR and AR modes.
 * Runs in parallel with the DOM renderer (CanvasRenderer).
 *
 * IMPORTANT: The Canvas and XR components must ALWAYS be mounted for XR sessions
 * to work. The `active` prop controls visibility, NOT mounting.
 */

// CRITICAL: Import WebXR polyfills FIRST, before any XR-related code
// This fixes missing XRWebGLLayer.getNativeFramebufferScaleFactor which causes
// black screen on Quest 2 and other headsets
import '../../utils/webxrPolyfills';

import React, { useEffect, useState, Component, ReactNode } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { XR } from '@react-three/xr';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';

// NOTE: Do NOT manually set THREE.ColorManagement.enabled
// GLTFLoader handles colorSpace automatically - manual setting can cause double-conversion

import { useSpatialModeStore, useActiveSpatialMode } from '../../state/useSpatialModeStore';
import { xrStore } from './xrStore';
import { initializeBVH, isBVHInitialized } from '../../utils/bvhSetup';
import { AmbientEnvironment } from './AmbientEnvironment';
import { XRControllerDebug } from './xr/XRControllerDebug';
import { WebGLPerformanceMonitor } from '../dev/WebGLPerformanceMonitor';

// Environment components (locomotion is handled by VRTeleport in SpatialScene)
import { SpaceEnvironment, VRFloor } from './xr/XREnvironment';
import {
  XRBackgroundController,
  DeviceOrientationControls,
} from './xr/XRSessionManager';

// Scene content with widgets, stickers, and tools
import { SpatialScene } from './SpatialScene';

// ============================================================================
// XR Error Boundary
// ============================================================================

interface XRErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class XRErrorBoundary extends Component<
  { children: ReactNode; fallback?: ReactNode },
  XRErrorBoundaryState
> {
  constructor(props: { children: ReactNode; fallback?: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): XRErrorBoundaryState {
    console.error('[XRErrorBoundary] Caught XR error:', error.message);
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback ?? null;
    }
    return this.props.children;
  }
}

/**
 * Outer error boundary that catches Canvas/WebGL creation failures.
 * This is separate from XRErrorBoundary because Canvas errors happen OUTSIDE
 * the React Three Fiber context and need to be caught at a higher level.
 *
 * Critical for headset browsers where WebGL context creation may fail.
 */
interface CanvasErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class CanvasErrorBoundary extends Component<
  { children: ReactNode },
  CanvasErrorBoundaryState
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): CanvasErrorBoundaryState {
    console.error('[CanvasErrorBoundary] Canvas/WebGL error:', error.message);
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('[CanvasErrorBoundary] Error details:', {
      error: error.message,
      stack: error.stack,
      componentStack: errorInfo.componentStack,
    });
  }

  render() {
    if (this.state.hasError) {
      // Return null - this allows the 2D DOM canvas to render without interference
      // The SpatialCanvas will simply be absent, but the app won't crash
      console.warn('[CanvasErrorBoundary] WebGL failed, falling back to 2D-only mode');
      return null;
    }
    return this.props.children;
  }
}

/**
 * Check if WebGL is available before trying to create a Canvas.
 * Returns false on browsers where WebGL context creation would fail.
 */
function isWebGLAvailable(): boolean {
  if (typeof window === 'undefined') return false;

  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      console.warn('[SpatialCanvas] WebGL not available');
      return false;
    }
    // Clean up test canvas
    const loseContext = gl.getExtension('WEBGL_lose_context');
    if (loseContext) loseContext.loseContext();
    return true;
  } catch (e) {
    console.warn('[SpatialCanvas] WebGL check failed:', e);
    return false;
  }
}

/**
 * Detect if we're on a VR headset browser viewing the 2D site.
 * On headset browsers, we should NOT auto-mount the WebGL canvas
 * as it can cause performance issues and crashes.
 * The user can still manually enter VR/AR mode if they want.
 */
function isHeadsetBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent.toLowerCase();
  return (
    ua.includes('quest') ||
    ua.includes('oculus') ||
    ua.includes('pico') ||
    ua.includes('vive focus') ||
    // Meta Quest browser specifically
    (ua.includes('oculusbrowser') || ua.includes('meta'))
  );
}

// ============================================================================
// XR Renderer Setup - Ensures WebGL renderer is configured for XR
// ============================================================================

/**
 * Ensures the WebGL renderer has XR enabled.
 * This runs inside the R3F context and verifies XR is ready.
 * Must be placed inside the <XR> component to have proper context.
 */
function XRRendererSetup() {
  const { gl, camera } = useThree();
  const sessionState = useSpatialModeStore((s) => s.sessionState);

  useEffect(() => {
    // Ensure XR is enabled on the renderer
    if (gl.xr && !gl.xr.enabled) {
      gl.xr.enabled = true;
      console.log('[XRRendererSetup] Enabled XR on renderer');
    }

    // Log renderer XR state for debugging
    console.log('[XRRendererSetup] Renderer XR state:', {
      xrEnabled: gl.xr?.enabled,
      xrIsPresenting: gl.xr?.isPresenting,
      sessionState,
      cameraPosition: camera.position.toArray(),
    });
  }, [gl, camera, sessionState]);

  // Also check when sessionState changes to 'requesting' or 'active'
  useEffect(() => {
    if (sessionState === 'requesting' || sessionState === 'active') {
      if (gl.xr && !gl.xr.enabled) {
        console.warn('[XRRendererSetup] XR not enabled during session! Enabling now...');
        gl.xr.enabled = true;
      }
    }
  }, [gl, sessionState]);

  return null;
}

/**
 * XR Session Monitor - Tracks XR session lifecycle for Quest 2 debugging
 * This component uses the useXR hook to monitor the actual XR session state
 * and logs critical events that could cause black screen issues.
 */
function XRSessionMonitor() {
  const { gl } = useThree();

  useEffect(() => {
    // Monitor gl.xr for session changes
    const checkXRState = () => {
      const xr = gl.xr;
      console.log('[XRSessionMonitor] XR State Check:', {
        enabled: xr?.enabled,
        isPresenting: xr?.isPresenting,
        referenceSpace: xr?.getReferenceSpace?.() ? 'VALID' : 'null',
      });

      // If we're presenting but no reference space, that's a problem
      if (xr?.isPresenting && !xr?.getReferenceSpace?.()) {
        console.error('[XRSessionMonitor] CRITICAL: Presenting but no reference space!');
      }
    };

    // Check immediately and then periodically
    checkXRState();
    const interval = setInterval(checkXRState, 5000);

    // Listen for XR session events on the renderer
    const handleSessionStart = () => {
      console.log('[XRSessionMonitor] 🟢 XR SESSION STARTED');
      console.log('[XRSessionMonitor] isPresenting:', gl.xr?.isPresenting);

      // Check render state
      setTimeout(() => {
        console.log('[XRSessionMonitor] Post-start check - isPresenting:', gl.xr?.isPresenting);
      }, 1000);
    };

    const handleSessionEnd = () => {
      console.log('[XRSessionMonitor] 🔴 XR SESSION ENDED');
    };

    // Try to attach listeners if XR session exists
    if (gl.xr) {
      gl.xr.addEventListener?.('sessionstart', handleSessionStart);
      gl.xr.addEventListener?.('sessionend', handleSessionEnd);
    }

    return () => {
      clearInterval(interval);
      if (gl.xr) {
        gl.xr.removeEventListener?.('sessionstart', handleSessionStart);
        gl.xr.removeEventListener?.('sessionend', handleSessionEnd);
      }
    };
  }, [gl]);

  return null;
}

// ============================================================================
// Main SpatialCanvas Component
// ============================================================================

interface SpatialCanvasProps {
  active: boolean;
  className?: string;
  style?: React.CSSProperties;
}

export function SpatialCanvas({ active, className, style }: SpatialCanvasProps) {
  // IMMEDIATE DEBUG LOG - should appear on every render
  console.log('%c[SpatialCanvas] RENDER', 'background: #ff0; color: #000; font-size: 14px;', { active });

  const setActiveMode = useSpatialModeStore((s) => s.setActiveMode);
  const setSessionState = useSpatialModeStore((s) => s.setSessionState);
  const setCapabilities = useSpatialModeStore((s) => s.setCapabilities);
  const activateSession = useSpatialModeStore((s) => s.activateSession);
  const sessionState = useSpatialModeStore((s) => s.sessionState);
  const targetMode = useSpatialModeStore((s) => s.targetMode);
  const spatialMode = useActiveSpatialMode();
  const passthroughEnabled = useSpatialModeStore((s) => s.passthroughEnabled);

  const [canvasReady, setCanvasReady] = useState(false);
  const [webGLAvailable] = useState(() => isWebGLAvailable());

  // Note: Locomotion is handled by VRTeleport in SpatialScene to avoid duplicate XROrigin

  // Reset stuck session state on mount - but only if it's genuinely stuck from a previous session,
  // not a current in-flight request. This only runs ONCE on initial mount.
  useEffect(() => {
    // Small delay to allow any in-progress VR entry to start
    // This prevents false positives when component mounts during VR request
    const timeoutId = setTimeout(() => {
      const currentSessionState = useSpatialModeStore.getState().sessionState;

      // If we're in 'requesting' or 'ending' state, check if there's actually an XR session
      // in progress. If not, this is stale state from localStorage or a crashed session.
      if (currentSessionState === 'requesting' || currentSessionState === 'ending') {
        const hasXRSession = !!xrStore.getState().session;

        if (!hasXRSession) {
          // No actual XR session after delay - this is likely stale state, safe to reset
          console.log('[SpatialCanvas] Resetting stale session state on mount:', currentSessionState);
          setSessionState('none');
          setActiveMode('desktop');
        } else {
          // Real XR session in progress - don't reset
          console.log('[SpatialCanvas] Keeping active session state:', currentSessionState);
        }
      }
    }, 500); // Wait 500ms for VR entry to potentially start

    return () => clearTimeout(timeoutId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Only run once on mount - intentionally empty deps

  // Check XR capabilities
  useEffect(() => {
    async function checkCapabilities() {
      if (typeof navigator === 'undefined' || !navigator.xr) {
        setCapabilities({ webXRAvailable: false, vrSupported: false, arSupported: false });
        return;
      }

      try {
        const [vrSupported, arSupported] = await Promise.all([
          navigator.xr.isSessionSupported('immersive-vr').catch(() => false),
          navigator.xr.isSessionSupported('immersive-ar').catch(() => false),
        ]);
        setCapabilities({ webXRAvailable: true, vrSupported, arSupported });
      } catch {
        setCapabilities({ webXRAvailable: false, vrSupported: false, arSupported: false });
      }
    }
    checkCapabilities();
  }, [setCapabilities]);

  // Initialize BVH for raycasting
  useEffect(() => {
    if (!isBVHInitialized()) {
      initializeBVH();
    }
  }, []);

  // Visibility logic
  const isXRActive = sessionState === 'active';
  const isTransitioningToXR =
    sessionState === 'requesting' && (targetMode === 'vr' || targetMode === 'ar');
  const shouldShowCanvas = active || isXRActive || isTransitioningToXR;

  // Track actual XR session via native event listener for reliable session end detection
  // This is more reliable than relying on React state updates
  // NOTE: This useEffect MUST be before any early returns to follow React hooks rules
  useEffect(() => {
    console.log('[SpatialCanvas] Setting up xrStore subscription');

    // Track the session end handler so we can clean it up
    let currentSessionEndHandler: (() => void) | null = null;
    let currentSession: XRSession | null = null;

    const unsubscribe = xrStore.subscribe((state, prevState) => {
      const storeState = useSpatialModeStore.getState();
      console.log('[SpatialCanvas] xrStore changed:', {
        hasSession: !!state.session,
        hadSession: !!prevState.session,
        currentActiveMode: storeState.activeMode,
        currentSessionState: storeState.sessionState,
      });

      // Session started
      if (state.session && !prevState.session) {
        console.log('[SpatialCanvas] XR session STARTED via xrStore subscription');

        // DEBUG: Log comprehensive session info
        const debugSession = state.session as unknown as XRSession;
        console.log('[SpatialCanvas] Session details:', {
          visibilityState: debugSession?.visibilityState,
          environmentBlendMode: debugSession?.environmentBlendMode,
          renderState: debugSession?.renderState,
          frameRate: debugSession?.frameRate,
          supportedFrameRates: debugSession?.supportedFrameRates,
        });

        // Clean up previous session listener if any
        if (currentSession && currentSessionEndHandler) {
          currentSession.removeEventListener('end', currentSessionEndHandler);
        }

        // Set up native 'end' event listener on the actual XRSession
        // This is the most reliable way to detect session end
        currentSession = state.session as unknown as XRSession;
        currentSessionEndHandler = () => {
          console.log('[SpatialCanvas] XRSession native "end" event fired');
          setSessionState('none');
          setActiveMode('desktop');
        };
        currentSession.addEventListener('end', currentSessionEndHandler);

        // Detect session mode - use environmentBlendMode as it's more reliable
        const xrSession = state.session as unknown as XRSession;
        const blendMode = xrSession?.environmentBlendMode;
        const sessionMode = (state.session as unknown as { mode?: string })?.mode;

        console.log('[SpatialCanvas] Session mode detection:', { sessionMode, blendMode });

        // Use environmentBlendMode as primary detection ('opaque' = VR, 'additive'/'alpha-blend' = AR)
        const isARSession = blendMode === 'additive' || blendMode === 'alpha-blend' || sessionMode === 'immersive-ar';

        // Use atomic activateSession to prevent race condition where environment
        // doesn't render because sessionState is 'active' but activeMode is still 'desktop'
        activateSession(isARSession ? 'ar' : 'vr');
      }

      // Session ended (via xrStore) - only log, don't act since we have native listener
      if (!state.session && prevState.session) {
        console.log('[SpatialCanvas] xrStore reports session ended - using native handler instead');
        // The native 'end' event listener will handle the cleanup
        // This prevents race conditions with React re-renders
      }
    });

    return () => {
      console.log('[SpatialCanvas] Cleaning up xrStore subscription');
      // Clean up native event listener
      if (currentSession && currentSessionEndHandler) {
        currentSession.removeEventListener('end', currentSessionEndHandler);
      }
      unsubscribe();
    };
  }, [setActiveMode, setSessionState, activateSession]);

  // Early return if WebGL is not available - prevents crash on headset browsers
  // that may fail WebGL context creation
  if (!webGLAvailable) {
    console.warn('[SpatialCanvas] WebGL not available, skipping 3D canvas');
    return null;
  }

  // On headset browsers (Quest, Pico, etc.), don't auto-mount the WebGL canvas
  // when browsing the 2D site. This prevents crashes and performance issues.
  // The canvas will only mount if the user explicitly enters VR/AR mode.
  const onHeadset = isHeadsetBrowser();
  if (onHeadset && !active && sessionState !== 'active' && sessionState !== 'requesting') {
    console.log('[SpatialCanvas] Headset browser detected, skipping WebGL canvas for 2D browsing');
    return null;
  }

  // Debug logging for VR black screen issues
  console.log('[SpatialCanvas] Visibility state:', {
    active,
    spatialMode,
    sessionState,
    targetMode,
    isXRActive,
    isTransitioningToXR,
    shouldShowCanvas,
    frameloop: shouldShowCanvas ? 'always' : 'never',
  });

  return (
    <CanvasErrorBoundary>
      <div
        className={className}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          zIndex: shouldShowCanvas ? 10 : -1,
          opacity: shouldShowCanvas ? 1 : 0,
          pointerEvents: shouldShowCanvas ? 'auto' : 'none',
          transition: 'opacity 0.3s ease-in-out',
          // Prevent browser gestures from interfering with canvas touch
          touchAction: shouldShowCanvas ? 'none' : 'auto',
          ...style,
        }}
        data-spatial-canvas="true"
        data-canvas-visible={shouldShowCanvas}
        data-xr-ready={canvasReady}
      >
        <Canvas
          gl={{
            // More conservative settings for headset browser compatibility
            antialias: true,
            alpha: true,
            // Use 'default' instead of 'high-performance' for better headset compatibility
            powerPreference: 'default',
            // Only enable preserveDrawingBuffer if needed (can cause memory issues on mobile)
            preserveDrawingBuffer: false,
            // 'mediump' is safer for mobile/headset GPUs
            precision: 'mediump',
            // Fail gracefully if context creation fails
            failIfMajorPerformanceCaveat: false,
          }}
        dpr={Math.min(window.devicePixelRatio || 1, 2)}
        camera={{
          position: [0, 1.6, 3],
          fov: 75,
          near: 0.1,
          far: 1000,
        }}
        // CRITICAL: Always use 'always' frameloop - XR sessions need continuous rendering
        frameloop="always"
        onCreated={({ gl }) => {
          // CRITICAL: Enable XR on the WebGL renderer
          // This is required for WebXR to work on Quest browsers
          // @react-three/xr may also set this, but doing it explicitly ensures it's enabled
          if (gl.xr) {
            gl.xr.enabled = true;
            console.log('[SpatialCanvas] WebGL XR explicitly enabled');
          }

          console.log('[SpatialCanvas] WebGL renderer created:', {
            outputColorSpace: gl.outputColorSpace,
            toneMapping: gl.toneMapping,
            xrEnabled: gl.xr?.enabled,
            xrIsPresenting: gl.xr?.isPresenting,
          });
          setCanvasReady(true);
        }}
      >
        <XRErrorBoundary>
          <XR store={xrStore}>
            {/* Ensure XR is enabled on the renderer */}
            <XRRendererSetup />

            {/* Monitor XR session for Quest 2 debugging */}
            <XRSessionMonitor />

            {/* XROrigin is provided by VRTeleport in SpatialScene for locomotion support */}

            {/* DEBUG: Test cube to verify WebGL is working */}
            <mesh position={[0, 1.5, -2]}>
              <boxGeometry args={[0.5, 0.5, 0.5]} />
              <meshStandardMaterial color="hotpink" />
            </mesh>

            {/* Lighting */}
            <ambientLight intensity={1.2} />
            <directionalLight position={[5, 10, 5]} intensity={0.8} />
            <hemisphereLight args={['#87CEEB', '#362D59', 0.3]} />

            {/* Background controller */}
            <XRBackgroundController />

            {/* Controller rays */}
            <XRControllerDebug
              showFallbackRays={true}
              rayColor="#8b5cf6"
              rayLength={10}
            />

            {/* VR Environment (hidden when passthrough enabled or in AR mode) */}
            {/* When passthrough is ON, we simulate AR with transparent background */}
            {!passthroughEnabled && spatialMode !== 'ar' && (
              <>
                {/* Dark floor (teleportation floor is in VRTeleport via SpatialScene) */}
                <VRFloor />

                {/* Space environment - stars and nebulae */}
                <SpaceEnvironment radius={50} />

                {/* Ambient environment - particles and structures */}
                <AmbientEnvironment
                  particles={true}
                  particleCount={150}
                  nebulae={true}
                  structures={true}
                  aurora={true}
                  rings={true}
                  intensity={0.8}
                />
              </>
            )}

            {/* Desktop/Preview controls - OrbitControls for mouse and touch navigation
                Works in any mode when not in active XR session */}
            {shouldShowCanvas && sessionState !== 'active' && (
              <OrbitControls
                enablePan
                enableZoom
                enableRotate
                target={[0, 1.5, 0]}
                maxPolarAngle={Math.PI * 0.85}
                // Touch support - explicit for mobile
                touches={{
                  ONE: 1, // TOUCH.ROTATE
                  TWO: 2, // TOUCH.DOLLY_PAN
                }}
              />
            )}

            {/* Mobile gyroscope controls - for mobile devices in 3D preview (any mode) */}
            {shouldShowCanvas &&
              sessionState !== 'active' &&
              /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) && (
                <DeviceOrientationControls enabled={true} />
              )}

            {/* Scene content: widgets, stickers, toolbars, etc. */}
            <SpatialScene />

            {/* WebGL Performance Monitor - shows GPU stats in dev mode */}
            {import.meta.env.DEV && (
              <WebGLPerformanceMonitor
                position={[1.5, 1.8, -1.5]}
                overlayMode={sessionState !== 'active'}
                enableWarnings={true}
              />
            )}
          </XR>
        </XRErrorBoundary>
      </Canvas>
      </div>
    </CanvasErrorBoundary>
  );
}

// Re-exports
export { xrStore, enterVR, enterAR, exitXR } from './xrStore';
export default SpatialCanvas;
