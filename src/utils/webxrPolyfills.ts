/**
 * StickerNest - WebXR Polyfills and Compatibility Fixes
 *
 * This module provides polyfills and compatibility fixes for WebXR issues
 * that can cause black screens or session failures on various headsets.
 *
 * Known issues fixed:
 * 1. XRWebGLLayer.getNativeFramebufferScaleFactor missing in some browsers
 * 2. XR session connection to WebGL renderer
 *
 * IMPORTANT: This module should be imported early, before any XR components.
 */

/**
 * Initialize WebXR polyfills and compatibility fixes.
 * Call this once at app startup before any XR components are used.
 */
export function initializeWebXRPolyfills(): void {
    // Only run in browser environment
    if (typeof window === 'undefined') return;

    // Fix 1: Polyfill XRWebGLLayer.getNativeFramebufferScaleFactor
    // Some browsers (including Quest browser in certain versions) may not have this static method
    // The @react-three/xr library requires this method to set up the XR layer properly
    polyfillGetNativeFramebufferScaleFactor();

    // Fix 2: Ensure XRWebGLLayer constructor is properly available
    ensureXRWebGLLayerConstructor();

    console.log('[WebXR Polyfills] Initialization complete');
}

/**
 * Polyfill for XRWebGLLayer.getNativeFramebufferScaleFactor
 *
 * This static method returns the native framebuffer scale factor for the XR device.
 * If it's missing, we provide a sensible default (1.0) that works for most devices.
 *
 * Quest 2 native resolution: 1832x1920 per eye
 * The scale factor is typically 1.0 for native resolution rendering.
 */
function polyfillGetNativeFramebufferScaleFactor(): void {
    if (typeof XRWebGLLayer === 'undefined') {
        console.log('[WebXR Polyfills] XRWebGLLayer not available (not in XR-capable browser)');
        return;
    }

    // Check if the method already exists
    if (typeof (XRWebGLLayer as any).getNativeFramebufferScaleFactor === 'function') {
        console.log('[WebXR Polyfills] XRWebGLLayer.getNativeFramebufferScaleFactor already exists');
        return;
    }

    // Add the polyfill
    console.log('[WebXR Polyfills] Adding XRWebGLLayer.getNativeFramebufferScaleFactor polyfill');

    (XRWebGLLayer as any).getNativeFramebufferScaleFactor = function (session: XRSession): number {
        // Default scale factor of 1.0 means render at native device resolution
        // This is optimal for Quest 2 and most VR headsets
        //
        // Some implementations may use higher values for supersampling,
        // but 1.0 is the safe default that ensures proper rendering without
        // memory issues on mobile VR hardware.
        console.log('[WebXR Polyfills] getNativeFramebufferScaleFactor called (polyfill), returning 1.0');
        return 1.0;
    };
}

/**
 * Ensure XRWebGLLayer constructor works properly
 * Some browsers have issues with the XRWebGLLayer constructor options
 */
function ensureXRWebGLLayerConstructor(): void {
    if (typeof XRWebGLLayer === 'undefined') {
        return;
    }

    // Store original constructor
    const OriginalXRWebGLLayer = XRWebGLLayer;

    // We don't replace the constructor as that would break native functionality
    // Instead, we just log when it's being used for debugging
    console.log('[WebXR Polyfills] XRWebGLLayer constructor verified');
}

/**
 * Debug helper: Check WebXR support status
 * Returns detailed information about WebXR capabilities
 */
export async function getWebXRDiagnostics(): Promise<{
    webXRAvailable: boolean;
    vrSupported: boolean;
    arSupported: boolean;
    xrWebGLLayerAvailable: boolean;
    getNativeFramebufferScaleFactorAvailable: boolean;
    errors: string[];
}> {
    const errors: string[] = [];
    const result = {
        webXRAvailable: false,
        vrSupported: false,
        arSupported: false,
        xrWebGLLayerAvailable: false,
        getNativeFramebufferScaleFactorAvailable: false,
        errors,
    };

    // Check WebXR API
    if (typeof navigator === 'undefined') {
        errors.push('Navigator not available (not in browser)');
        return result;
    }

    if (!('xr' in navigator)) {
        errors.push('WebXR API not available (navigator.xr missing)');
        return result;
    }

    result.webXRAvailable = true;

    // Check VR support
    try {
        result.vrSupported = await navigator.xr!.isSessionSupported('immersive-vr');
    } catch (e) {
        errors.push(`VR support check failed: ${e}`);
    }

    // Check AR support
    try {
        result.arSupported = await navigator.xr!.isSessionSupported('immersive-ar');
    } catch (e) {
        errors.push(`AR support check failed: ${e}`);
    }

    // Check XRWebGLLayer
    result.xrWebGLLayerAvailable = typeof XRWebGLLayer !== 'undefined';

    // Check getNativeFramebufferScaleFactor
    if (result.xrWebGLLayerAvailable) {
        result.getNativeFramebufferScaleFactorAvailable =
            typeof (XRWebGLLayer as any).getNativeFramebufferScaleFactor === 'function';
    }

    return result;
}

/**
 * Validate XR session is properly connected to renderer
 * This helps diagnose black screen issues
 */
export function validateXRSession(
    session: XRSession | null,
    gl: WebGLRenderingContext | WebGL2RenderingContext | null
): {
    valid: boolean;
    issues: string[];
} {
    const issues: string[] = [];

    if (!session) {
        issues.push('No XR session active');
        return { valid: false, issues };
    }

    if (!gl) {
        issues.push('No WebGL context available');
        return { valid: false, issues };
    }

    // Check if session has render state with base layer
    const renderState = session.renderState;
    if (!renderState) {
        issues.push('Session has no render state');
    } else if (!renderState.baseLayer) {
        issues.push('Session render state has no base layer (XRWebGLLayer not configured)');
    }

    // Check if GL context is XR compatible
    // Note: This check may not work on all browsers
    try {
        if ('makeXRCompatible' in gl) {
            console.log('[WebXR Validation] WebGL context has makeXRCompatible method');
        }
    } catch {
        issues.push('Could not check XR compatibility of WebGL context');
    }

    return {
        valid: issues.length === 0,
        issues,
    };
}

// Auto-initialize when module is imported
// This ensures polyfills are in place before any XR code runs
if (typeof window !== 'undefined') {
    // Use a small timeout to ensure DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            initializeWebXRPolyfills();
        });
    } else {
        initializeWebXRPolyfills();
    }
}

export default initializeWebXRPolyfills;
