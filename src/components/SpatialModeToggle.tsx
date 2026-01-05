/**
 * StickerNest v2 - Spatial Mode Toggle
 *
 * Segmented control for switching between Desktop, VR, and AR spatial modes.
 * Shows device capability status and handles WebXR session requests.
 */

import React, { memo, useCallback, useEffect } from 'react';
import { useSpatialModeStore, type SpatialMode } from '../state/useSpatialModeStore';
import { haptic } from '../utils/haptics';
import { Monitor, Glasses, Smartphone } from 'lucide-react';

// Import XR store functions to actually start sessions
let xrStore: { enterVR: () => Promise<void>; enterAR: () => Promise<void>; getState: () => { session: XRSession | null } } | null = null;

// Lazy load the xrStore to avoid import issues
async function getXRStore() {
  if (!xrStore) {
    try {
      const module = await import('./spatial/SpatialCanvas');
      xrStore = module.xrStore;
    } catch (e) {
      console.warn('[SpatialModeToggle] Could not load xrStore:', e);
    }
  }
  return xrStore;
}

/**
 * Wait for the SpatialCanvas to be ready before attempting XR entry.
 * The canvas must be mounted and have initialized the XR context.
 */
async function waitForCanvasReady(maxWaitMs = 3000): Promise<boolean> {
  const startTime = Date.now();
  const checkInterval = 100;

  while (Date.now() - startTime < maxWaitMs) {
    // Check if the spatial canvas element exists and reports ready
    const canvas = document.querySelector('[data-spatial-canvas="true"]');
    if (canvas && canvas.getAttribute('data-xr-ready') === 'true') {
      return true;
    }

    // Also check if there's a WebGL canvas inside the spatial container
    if (canvas && canvas.querySelector('canvas')) {
      // Small additional delay to ensure XR context is initialized
      await new Promise(resolve => setTimeout(resolve, 100));
      return true;
    }

    await new Promise(resolve => setTimeout(resolve, checkInterval));
  }

  console.warn('[SpatialModeToggle] Timed out waiting for canvas to be ready');
  return false;
}

/**
 * Attempt to enter XR mode with retry logic.
 * Sometimes the first attempt fails if the XR context isn't fully ready.
 */
async function enterXRWithRetry(
  store: { enterVR: () => Promise<void>; enterAR: () => Promise<void> },
  mode: 'vr' | 'ar',
  maxRetries = 2
): Promise<void> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      if (mode === 'vr') {
        await store.enterVR();
      } else {
        await store.enterAR();
      }
      console.log(`[SpatialModeToggle] Successfully entered ${mode.toUpperCase()} mode`);
      return;
    } catch (e) {
      lastError = e instanceof Error ? e : new Error(String(e));
      console.warn(`[SpatialModeToggle] Attempt ${attempt + 1} to enter ${mode} failed:`, e);

      if (attempt < maxRetries) {
        // Wait before retrying, with exponential backoff
        const delay = 200 * Math.pow(2, attempt);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError || new Error(`Failed to enter ${mode} after ${maxRetries + 1} attempts`);
}

// ============================================================================
// TYPES
// ============================================================================

interface SpatialModeToggleProps {
  /** Accent color for active state */
  accentColor?: string;
  /** Compact mode (icons only, no labels) */
  compact?: boolean;
  /** Whether the toggle is disabled */
  disabled?: boolean;
  /** Optional className for container */
  className?: string;
}

// ============================================================================
// STYLES
// ============================================================================

const styles = {
  container: {
    display: 'inline-flex',
    alignItems: 'center',
    background: 'rgba(0, 0, 0, 0.4)',
    borderRadius: 8,
    padding: 3,
    gap: 2,
  },
  button: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    padding: '6px 12px',
    border: 'none',
    borderRadius: 6,
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
    whiteSpace: 'nowrap' as const,
    position: 'relative' as const,
  },
  buttonInactive: {
    background: 'transparent',
    color: 'rgba(255, 255, 255, 0.6)',
  },
  buttonCompact: {
    padding: '6px 10px',
  },
  icon: {
    flexShrink: 0,
  },
  badge: {
    position: 'absolute' as const,
    top: -2,
    right: -2,
    width: 8,
    height: 8,
    borderRadius: '50%',
    fontSize: 8,
  },
};

// ============================================================================
// COMPONENT
// ============================================================================

export const SpatialModeToggle = memo(function SpatialModeToggle({
  accentColor = '#8b5cf6',
  compact = false,
  disabled = false,
  className,
}: SpatialModeToggleProps) {
  const {
    activeMode,
    capabilities,
    sessionState,
    requestMode,
    setCapabilities,
  } = useSpatialModeStore();

  // Check XR capabilities on mount
  useEffect(() => {
    async function checkXRSupport() {
      if (typeof navigator === 'undefined' || !('xr' in navigator)) {
        setCapabilities({
          webXRAvailable: false,
          vrSupported: false,
          arSupported: false,
        });
        return;
      }

      try {
        const xr = navigator.xr;
        if (!xr) return;

        const [vrSupported, arSupported] = await Promise.all([
          xr.isSessionSupported('immersive-vr').catch(() => false),
          xr.isSessionSupported('immersive-ar').catch(() => false),
        ]);

        setCapabilities({
          webXRAvailable: true,
          vrSupported,
          arSupported,
        });
      } catch (e) {
        console.warn('[SpatialModeToggle] Error checking XR support:', e);
      }
    }

    checkXRSupport();
  }, [setCapabilities]);

  const handleModeChange = useCallback(
    async (mode: SpatialMode) => {
      if (disabled) return;
      if (mode === activeMode) return;

      haptic('medium');

      // For VR/AR modes, start a real WebXR session
      // These buttons only appear on devices that support XR (headsets)
      if (mode === 'vr' || mode === 'ar') {
        requestMode(mode);

        // Wait for the SpatialCanvas to be ready
        const canvasReady = await waitForCanvasReady(3000);
        if (!canvasReady) {
          console.error('[SpatialModeToggle] Canvas not ready, entering preview mode');
          // Still enter preview mode so 3D widgets are visible
          useSpatialModeStore.getState().enterPreviewMode(mode);
          return;
        }

        const store = await getXRStore();
        if (store) {
          try {
            // Use retry logic in case XR context needs more time
            const timeoutPromise = new Promise((_, reject) => {
              setTimeout(() => reject(new Error('XR entry timed out')), 10000);
            });
            await Promise.race([
              enterXRWithRetry(store, mode, 2),
              timeoutPromise,
            ]);
          } catch (e) {
            console.error(`[SpatialModeToggle] Failed to enter ${mode}:`, e);
            // Instead of reverting to desktop, enter preview mode
            // This keeps widgets visible in 3D preview while XR isn't available
            console.log(`[SpatialModeToggle] Entering ${mode} preview mode (no XR session)`);
            useSpatialModeStore.getState().enterPreviewMode(mode);
          }
        } else {
          console.warn('[SpatialModeToggle] XR store not available, entering preview mode');
          // Still enter preview mode so 3D widgets are visible
          useSpatialModeStore.getState().enterPreviewMode(mode);
        }
      } else {
        // Desktop mode - exit any active session
        const store = await getXRStore();
        if (store) {
          const session = store.getState().session;
          if (session) {
            try {
              session.end();
            } catch (e) {
              console.warn('[SpatialModeToggle] Error ending session:', e);
            }
          }
        }
        useSpatialModeStore.getState().setSessionState('none');
        requestMode(mode);
      }
    },
    [activeMode, requestMode, disabled]
  );

  const getButtonStyle = (mode: SpatialMode) => {
    const isActive = activeMode === mode;
    const isRequesting = sessionState === 'requesting';

    const baseStyle = {
      ...styles.button,
      ...(compact ? styles.buttonCompact : {}),
    };

    if (isActive) {
      return {
        ...baseStyle,
        background: `${accentColor}33`,
        color: '#fff',
        boxShadow: `0 0 0 1px ${accentColor}66`,
        ...(isRequesting ? { animation: 'pulse 1s infinite' } : {}),
      };
    }

    return {
      ...baseStyle,
      ...styles.buttonInactive,
    };
  };

  // Only show XR modes on devices that actually support them (headsets)
  // Non-headset devices (phones, tablets, desktops without VR) won't see VR/AR buttons
  const hasAnyXRSupport = capabilities.vrSupported || capabilities.arSupported;

  const modes: { mode: SpatialMode; icon: typeof Monitor; label: string; title: string }[] = [
    {
      mode: 'desktop',
      icon: Monitor,
      label: '2D',
      title: 'Desktop view - traditional 2D canvas editing',
    },
    // Only include VR if device supports it (is a headset)
    ...(capabilities.vrSupported ? [{
      mode: 'vr' as SpatialMode,
      icon: Glasses,
      label: 'VR',
      title: 'VR mode - immersive virtual reality editing',
    }] : []),
    // Only include AR if device supports it
    ...(capabilities.arSupported ? [{
      mode: 'ar' as SpatialMode,
      icon: Smartphone,
      label: 'AR',
      title: 'AR mode - augmented reality with camera passthrough',
    }] : []),
  ];

  // Don't render the toggle at all if only desktop is available
  // (no point showing a single-option toggle)
  if (!hasAnyXRSupport && capabilities.lastChecked > 0) {
    return null;
  }

  return (
    <div
      style={{
        ...styles.container,
        opacity: disabled ? 0.5 : 1,
        pointerEvents: disabled ? 'none' : 'auto',
      }}
      className={className}
      role="radiogroup"
      aria-label="Spatial mode"
    >
      {modes.map(({ mode, icon: Icon, label, title }) => (
        <button
          key={mode}
          onClick={() => handleModeChange(mode)}
          style={getButtonStyle(mode)}
          role="radio"
          aria-checked={activeMode === mode}
          title={title}
        >
          <Icon size={14} style={styles.icon} />
          {!compact && <span>{label}</span>}
          {/* Show indicator for active XR session */}
          {activeMode === mode && mode !== 'desktop' && sessionState === 'active' && (
            <span
              style={{
                ...styles.badge,
                background: '#22c55e',
              }}
              title="XR session active"
            />
          )}
        </button>
      ))}
    </div>
  );
});

export default SpatialModeToggle;
