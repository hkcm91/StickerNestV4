/**
 * XR Session Diagnostics Component
 *
 * This component logs detailed XR session information to help debug
 * Quest 2 black screen issues. It uses useXR hook from @react-three/xr
 * to access the actual session state.
 */

import { useEffect, useRef } from 'react';
import { useThree, useFrame } from '@react-three/fiber';
import { useXR } from '@react-three/xr';
import { Text } from '@react-three/drei';
import * as THREE from 'three';

/**
 * Comprehensive XR session diagnostics.
 * Place this inside the <XR> component to get accurate session data.
 */
export function XRDiagnostics() {
    const { gl, camera, scene } = useThree();
    const xrState = useXR();
    const session = xrState.session;
    const isPresenting = (xrState as { isPresenting?: boolean }).isPresenting ?? !!session;
    const referenceSpace = (xrState as { originReferenceSpace?: XRReferenceSpace }).originReferenceSpace;
    const domOverlayRoot = xrState.domOverlayRoot; // Keep domOverlayRoot from xrState
    const mode = xrState.mode; // Keep mode from xrState
    const frameCountRef = useRef(0);
    const lastLogRef = useRef(0);

    // Log session state changes
    useEffect(() => {
        console.log('[XRDiagnostics] Session state changed:', {
            hasSession: !!session,
            isPresenting,
            mode,
            hasReferenceSpace: !!referenceSpace,
            hasDomOverlay: !!domOverlayRoot,
        });

        if (session) {
            console.log('[XRDiagnostics] Session details:', {
                visibilityState: session.visibilityState,
                environmentBlendMode: session.environmentBlendMode,
                frameRate: session.frameRate,
                supportedFrameRates: session.supportedFrameRates,
                hasRenderState: !!session.renderState,
                hasBaseLayer: !!session.renderState?.baseLayer,
            });

            // Check render state
            const renderState = session.renderState;
            if (renderState) {
                console.log('[XRDiagnostics] Render state:', {
                    baseLayer: renderState.baseLayer ? 'PRESENT' : 'MISSING',
                    depthFar: renderState.depthFar,
                    depthNear: renderState.depthNear,
                    inlineVerticalFieldOfView: renderState.inlineVerticalFieldOfView,
                });

                if (renderState.baseLayer) {
                    const layer = renderState.baseLayer as XRWebGLLayer;
                    console.log('[XRDiagnostics] XRWebGLLayer:', {
                        framebufferWidth: layer.framebufferWidth,
                        framebufferHeight: layer.framebufferHeight,
                        ignoreDepthValues: layer.ignoreDepthValues,
                        fixedFoveation: layer.fixedFoveation,
                    });
                }
            }
        }
    }, [session, isPresenting, referenceSpace, domOverlayRoot, mode]);

    // Monitor rendering every frame
    useFrame(() => {
        frameCountRef.current++;

        // Log every 5 seconds (assuming 72fps = ~360 frames)
        const now = Date.now();
        if (now - lastLogRef.current > 5000) {
            lastLogRef.current = now;

            console.log('[XRDiagnostics] Frame check:', {
                frameCount: frameCountRef.current,
                isPresenting,
                xrEnabled: gl.xr?.enabled,
                xrIsPresenting: gl.xr?.isPresenting,
                cameraPosition: camera.position.toArray(),
                sceneChildCount: scene.children.length,
            });

            // Check if we're actually rendering to XR
            if (gl.xr?.isPresenting) {
                const xrReferenceSpace = gl.xr.getReferenceSpace();
                console.log('[XRDiagnostics] XR Reference Space:', {
                    hasRefSpace: !!xrReferenceSpace,
                    refSpaceType: xrReferenceSpace ? 'VALID' : 'NULL',
                });
            }
        }
    });

    return null;
}

/**
 * Visual debug marker that should ALWAYS be visible in XR.
 * This renders a bright, emissive sphere right at the XR origin.
 */
export function XRVisibilityMarker() {
    const xrState = useXR();
    const isPresenting = (xrState as { isPresenting?: boolean }).isPresenting ?? !!xrState.session;
    const meshRef = useRef<THREE.Mesh>(null);

    // Animate the marker to make it obvious if rendering is working
    useFrame((_, delta) => {
        if (meshRef.current) {
            meshRef.current.rotation.y += delta;
        }
    });

    return (
        <group position={[0, 0.5, -0.5]}>
            {/* Bright pulsing sphere - should ALWAYS be visible */}
            <mesh ref={meshRef}>
                <octahedronGeometry args={[0.1]} />
                <meshBasicMaterial color="#00ff00" />
            </mesh>

            {/* Text showing XR status */}
            <Text
                position={[0, 0.2, 0]}
                fontSize={0.05}
                color={isPresenting ? '#00ff00' : '#ff0000'}
                anchorX="center"
                anchorY="middle"
            >
                {isPresenting ? 'XR PRESENTING' : 'NOT XR'}
            </Text>
        </group>
    );
}

/**
 * Head-locked debug HUD that follows the camera.
 * This is a last resort - if nothing else is visible, this should be.
 */
export function HeadLockedDebugHUD() {
    const { camera } = useThree();
    const xrState = useXR();
    const session = xrState.session;
    const isPresenting = (xrState as { isPresenting?: boolean }).isPresenting ?? !!session;
    const groupRef = useRef<THREE.Group>(null);

    // Reusable Vector3 to avoid GC pressure in useFrame
    const forwardRef = useRef(new THREE.Vector3());

    // Make the HUD follow the camera (head-locked)
    // Uses reusable Vector3 to avoid creating new objects every frame
    useFrame(() => {
        if (groupRef.current && isPresenting) {
            // Position in front of camera - reuse forwardRef
            forwardRef.current.set(0, 0, -0.5);
            forwardRef.current.applyQuaternion(camera.quaternion);
            groupRef.current.position.copy(camera.position).add(forwardRef.current);
            groupRef.current.quaternion.copy(camera.quaternion);
        }
    });

    if (!isPresenting) return null;

    return (
        <group ref={groupRef}>
            {/* Background panel */}
            <mesh position={[0, 0, -0.01]}>
                <planeGeometry args={[0.3, 0.1]} />
                <meshBasicMaterial color="#000000" transparent opacity={0.7} />
            </mesh>

            {/* Status text */}
            <Text
                position={[0, 0, 0]}
                fontSize={0.02}
                color="#00ff00"
                anchorX="center"
                anchorY="middle"
            >
                {session ? `XR: ${session.environmentBlendMode}` : 'NO SESSION'}
            </Text>
        </group>
    );
}

export default XRDiagnostics;
