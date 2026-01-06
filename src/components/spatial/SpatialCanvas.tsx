/**
 * StickerNest - SpatialCanvas
 *
 * The WebGL/Three.js renderer for VR and AR modes.
 * Runs in parallel with the DOM renderer (CanvasRenderer).
 *
 * IMPORTANT: The Canvas and XR components must ALWAYS be mounted for XR sessions
 * to work. The `active` prop controls visibility, NOT mounting.
 */

import React, { useEffect, useState, useRef, Component, ReactNode } from 'react';
import { Canvas, useThree, useFrame } from '@react-three/fiber';
import { XR, useXR } from '@react-three/xr';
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

// ============================================================================
// XR Renderer Setup - Ensures WebGL renderer is configured for XR
// ============================================================================

/**
 * Ensures the WebGL renderer has XR enabled.
 * This runs inside the R3F context and verifies XR is ready.
 * Must be placed inside the <XR> component to have proper context.
 */
function XRRendererSetup() {
  const { gl } = useThree();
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
    });
  }, [gl, sessionState]);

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

// ============================================================================
// XR Frame Debug - Logs frame rendering during XR sessions
// ============================================================================

/**
 * Debug component that verifies frames are being rendered in XR mode.
 * Logs frame count every second when XR is presenting.
 */
function XRFrameDebug() {
  const { gl } = useThree();
  const { isPresenting } = useXR();
  const frameCountRef = useRef(0);
  const lastLogRef = useRef(0);

  useFrame((state, delta) => {
    if (isPresenting) {
      frameCountRef.current++;
      const now = state.clock.elapsedTime;

      // Log every second
      if (now - lastLogRef.current >= 1) {
        console.log('[XRFrameDebug] XR FRAMES:', {
          framesThisSecond: frameCountRef.current,
          isPresenting: gl.xr?.isPresenting,
          xrEnabled: gl.xr?.enabled,
          clock: now.toFixed(2),
        });
        frameCountRef.current = 0;
        lastLogRef.current = now;
      }
    }
  });

  // Log when presenting state changes
  useEffect(() => {
    console.log('[XRFrameDebug] isPresenting changed:', isPresenting, {
      xrEnabled: gl.xr?.enabled,
      xrIsPresenting: gl.xr?.isPresenting,
    });
  }, [isPresenting, gl]);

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
  const setActiveMode = useSpatialModeStore((s) => s.setActiveMode);
  const setSessionState = useSpatialModeStore((s) => s.setSessionState);
  const setCapabilities = useSpatialModeStore((s) => s.setCapabilities);
  const activateSession = useSpatialModeStore((s) => s.activateSession);
  const sessionState = useSpatialModeStore((s) => s.sessionState);
  const targetMode = useSpatialModeStore((s) => s.targetMode);
  const spatialMode = useActiveSpatialMode();
  const passthroughEnabled = useSpatialModeStore((s) => s.passthroughEnabled);

  const [canvasReady, setCanvasReady] = useState(false);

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

  // Track actual XR session via native event listener for reliable session end detection
  // This is more reliable than relying on React state updates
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
  }, [setActiveMode, setSessionState]);

  return (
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
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: true,
          precision: 'highp',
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
            {/* Debug: Log frame rendering during XR */}
            <XRFrameDebug />

            {/* XROrigin is provided by VRTeleport in SpatialScene for locomotion support */}

            {/* Lighting */}
            <ambientLight intensity={1.2} />
            <directionalLight position={[5, 10, 5]} intensity={0.8} />
            <hemisphereLight args={['#87CEEB', '#362D59', 0.3]} />

            {/* Background controller */}
            <XRBackgroundController />

            {/* DEBUG: Always visible cube at eye level to diagnose VR black screen */}
            {/* Uses meshBasicMaterial - no lighting needed, should ALWAYS be visible */}
            <mesh position={[0, 1.5, -2]}>
              <boxGeometry args={[0.5, 0.5, 0.5]} />
              <meshBasicMaterial color="#ff0000" />
            </mesh>
            {/* DEBUG: Second cube closer - if black screen, nothing will show */}
            <mesh position={[0, 1.5, -1]}>
              <boxGeometry args={[0.3, 0.3, 0.3]} />
              <meshBasicMaterial color="#00ff00" />
            </mesh>
            {/* DEBUG: Cube behind user - tests if camera is working */}
            <mesh position={[0, 1.5, 2]}>
              <boxGeometry args={[0.3, 0.3, 0.3]} />
              <meshBasicMaterial color="#0000ff" />
            </mesh>
            {/* DEBUG: Ground reference plane */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
              <planeGeometry args={[10, 10]} />
              <meshBasicMaterial color="#333333" />
            </mesh>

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
  );
}

// Re-exports
export { xrStore, enterVR, enterAR, exitXR } from './xrStore';
export default SpatialCanvas;
