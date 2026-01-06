/**
 * XRSessionManager - Session state tracking and management components
 *
 * Handles XR session lifecycle, background color, and device orientation controls.
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import { useXR } from '@react-three/xr';
import * as THREE from 'three';
import { useSpatialModeStore, useActiveSpatialMode } from '../../../state/useSpatialModeStore';
import type { SpatialMode } from '../../../state/useSpatialModeStore';
import { xrStore } from '../xrStore';

// ============================================================================
// XR Background Controller
// ============================================================================

/**
 * Controls the WebGL clear color based on spatial mode and passthrough state:
 * - VR mode: Fully OPAQUE background (dark space environment)
 * - AR mode: Fully TRANSPARENT (real-world passthrough)
 * - Passthrough enabled: TRANSPARENT (AR simulation in VR/desktop mode)
 */
export function XRBackgroundController() {
  const { gl } = useThree();
  const spatialMode = useActiveSpatialMode();
  const sessionState = useSpatialModeStore((s) => s.sessionState);
  const targetMode = useSpatialModeStore((s) => s.targetMode);
  const passthroughEnabled = useSpatialModeStore((s) => s.passthroughEnabled);

  useEffect(() => {
    const isARMode =
      spatialMode === 'ar' ||
      (sessionState === 'requesting' && targetMode === 'ar') ||
      (sessionState === 'active' && targetMode === 'ar');

    // Use transparent background for AR mode OR when passthrough is enabled
    if (isARMode || passthroughEnabled) {
      gl.setClearColor(0x000000, 0);
    } else {
      gl.setClearColor(0x0a0a0f, 1);
    }
  }, [gl, spatialMode, sessionState, targetMode, passthroughEnabled]);

  return null;
}

// ============================================================================
// XR Session State Tracker
// ============================================================================

/**
 * Tracks XR session state and syncs to our store.
 * Must be inside the <XR> provider to access useXR hooks.
 *
 * IMPORTANT: This effect should ONLY react to actual session changes, not to
 * activeMode/sessionState changes (which it modifies). Using refs to track
 * the previous session avoids race conditions from dependency loops.
 */
export function XRSessionStateTracker() {
  const session = useXR((state) => state.session);
  const setActiveMode = useSpatialModeStore((s) => s.setActiveMode);
  const setSessionState = useSpatialModeStore((s) => s.setSessionState);
  const activateSession = useSpatialModeStore((s) => s.activateSession);

  // Track previous session to detect actual session changes (not React re-renders)
  const prevSessionRef = useRef<typeof session>(null);
  // Track if we've ever had an active session (to avoid false positives on initial mount)
  const hadSessionRef = useRef(false);
  // Track mount count for debugging
  const mountCountRef = useRef(0);

  // Log every render to detect unexpected re-renders
  useEffect(() => {
    mountCountRef.current++;
    console.log(`[XRSessionStateTracker] MOUNTED (count: ${mountCountRef.current})`);
    return () => {
      console.log(`[XRSessionStateTracker] UNMOUNTED (count: ${mountCountRef.current})`);
    };
  }, []);

  useEffect(() => {
    const prevSession = prevSessionRef.current;
    const storeSession = xrStore.getState().session;
    const storeState = useSpatialModeStore.getState();

    console.log('[XRSessionStateTracker] Effect run:', {
      hasSession: !!session,
      hasPrevSession: !!prevSession,
      hasStoreSession: !!storeSession,
      hadSession: hadSessionRef.current,
      storeActiveMode: storeState.activeMode,
      storeSessionState: storeState.sessionState,
    });

    // Session started
    if (session && !prevSession) {
      console.log('[XRSessionStateTracker] Session STARTED');
      hadSessionRef.current = true;

      // Detect session mode - use environmentBlendMode as it's more reliable
      // 'opaque' = VR mode, 'additive' or 'alpha-blend' = AR mode
      const xrSession = session as unknown as XRSession;
      const blendMode = xrSession.environmentBlendMode;
      const sessionMode = (session as unknown as { mode?: string }).mode;

      console.log('[XRSessionStateTracker] Session mode detection:', {
        sessionMode,
        environmentBlendMode: blendMode,
      });

      // Use environmentBlendMode as primary detection, fall back to session.mode
      const isARSession = blendMode === 'additive' || blendMode === 'alpha-blend' || sessionMode === 'immersive-ar';
      const targetMode: SpatialMode = isARSession ? 'ar' : 'vr';

      // Use atomic activateSession to prevent race conditions where environment
      // doesn't render because sessionState is 'active' but activeMode is still 'desktop'
      console.log(`[XRSessionStateTracker] Activating ${targetMode} session atomically`);
      activateSession(targetMode);
    }
    // Session ended (only if we previously had a session)
    else if (!session && prevSession && hadSessionRef.current) {
      // Double-check with xrStore to make sure session is truly ended
      if (!storeSession) {
        console.log('[XRSessionStateTracker] Session ENDED - switching to desktop');

        // Check if we're in preview mode (activeMode is vr/ar but no XR session)
        const isInPreviewMode =
          (storeState.activeMode === 'vr' || storeState.activeMode === 'ar') && storeState.sessionState === 'none';

        if (!isInPreviewMode) {
          setSessionState('none');
          setActiveMode('desktop');
        }
      } else {
        console.log('[XRSessionStateTracker] useXR says ended but xrStore has session - SKIPPING');
      }
    }

    prevSessionRef.current = session;
  }, [session, setActiveMode, setSessionState, activateSession]);

  return null;
}

// ============================================================================
// Device Orientation Controls (for Mobile VR Preview)
// ============================================================================

interface DeviceOrientationControlsProps {
  enabled?: boolean;
}

/**
 * Device orientation controls for mobile VR/AR preview mode.
 * Uses the phone's gyroscope to allow users to look around.
 */
export function DeviceOrientationControls({ enabled = true }: DeviceOrientationControlsProps) {
  const { camera } = useThree();
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [isSupported, setIsSupported] = useState(true);

  const deviceQuaternion = useRef(new THREE.Quaternion());
  const screenOrientation = useRef(0);
  const zee = useRef(new THREE.Vector3(0, 0, 1));
  const euler = useRef(new THREE.Euler());
  const q0 = useRef(new THREE.Quaternion());
  const q1 = useRef(new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)));

  const requestPermission = useCallback(async () => {
    const DOE = window.DeviceOrientationEvent as typeof DeviceOrientationEvent & {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };

    if (typeof DOE?.requestPermission === 'function') {
      try {
        const permission = await DOE.requestPermission();
        setHasPermission(permission === 'granted');
      } catch {
        setHasPermission(false);
      }
    } else {
      setHasPermission(true);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;

    if (!('DeviceOrientationEvent' in window)) {
      setIsSupported(false);
      return;
    }

    requestPermission();
  }, [enabled, requestPermission]);

  useEffect(() => {
    if (!enabled || !hasPermission || !isSupported) return;

    const handleOrientation = (event: DeviceOrientationEvent) => {
      const alpha = event.alpha ?? 0;
      const beta = event.beta ?? 0;
      const gamma = event.gamma ?? 0;

      const alphaRad = THREE.MathUtils.degToRad(alpha);
      const betaRad = THREE.MathUtils.degToRad(beta);
      const gammaRad = THREE.MathUtils.degToRad(gamma);

      euler.current.set(betaRad, alphaRad, -gammaRad, 'YXZ');
      deviceQuaternion.current.setFromEuler(euler.current);
      deviceQuaternion.current.multiply(q1.current);
      q0.current.setFromAxisAngle(zee.current, -screenOrientation.current);
      deviceQuaternion.current.multiply(q0.current);
    };

    const handleOrientationChange = () => {
      screenOrientation.current = THREE.MathUtils.degToRad(
        (window.orientation as number) || 0
      );
    };

    handleOrientationChange();
    window.addEventListener('deviceorientation', handleOrientation, true);
    window.addEventListener('orientationchange', handleOrientationChange, false);

    return () => {
      window.removeEventListener('deviceorientation', handleOrientation, true);
      window.removeEventListener('orientationchange', handleOrientationChange, false);
    };
  }, [enabled, hasPermission, isSupported]);

  useFrame(() => {
    if (!enabled || !hasPermission || !isSupported) return;
    camera.quaternion.copy(deviceQuaternion.current);
  });

  return null;
}

// ============================================================================
// Loading Fallback
// ============================================================================

export function LoadingFallback() {
  return (
    <mesh>
      <boxGeometry args={[0.5, 0.5, 0.5]} />
      <meshStandardMaterial color="#8b5cf6" wireframe />
    </mesh>
  );
}
