/**
 * VR Widget Rendering Issues Diagnostic Test
 *
 * Reproduces two specific issues:
 * 1. Why 2D native widgets render in VR mode (Html components should not render in XR)
 * 2. Why 3D native widgets (VRNativeCounter, VRShooterGame) vanish after appearing
 *
 * This test uses detailed state monitoring to identify the root cause.
 */
import { test, expect, Page } from '@playwright/test';

/**
 * Comprehensive WebXR polyfill that properly simulates session state
 */
async function injectWebXREmulator(page: Page) {
  await page.addInitScript(() => {
    // Track session state for debugging
    (window as any).__XR_DEBUG__ = {
      sessionCreated: false,
      sessionEnded: false,
      sessionEndCallCount: 0,
      frameCallbackCount: 0,
      logs: [] as string[],
    };

    const xrDebug = (msg: string) => {
      const timestamp = Date.now();
      const logMsg = `[${timestamp}] [WebXR Mock] ${msg}`;
      console.log(logMsg);
      (window as any).__XR_DEBUG__.logs.push(logMsg);
    };

    class MockXRReferenceSpace extends EventTarget {}

    class MockXRRenderState {
      baseLayer: any = null;
    }

    class MockXRFrame {
      session: MockXRSession;
      predictedDisplayTime: number = performance.now();

      constructor(session: MockXRSession) {
        this.session = session;
      }

      getViewerPose(_referenceSpace: MockXRReferenceSpace) {
        return {
          transform: {
            position: { x: 0, y: 1.6, z: 0, w: 1 },
            orientation: { x: 0, y: 0, z: 0, w: 1 },
            matrix: new Float32Array([
              1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1.6, 0, 1
            ]),
            inverse: {
              matrix: new Float32Array([
                1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -1.6, 0, 1
              ])
            }
          },
          views: [{
            eye: 'left',
            projectionMatrix: new Float32Array(16),
            transform: {
              position: { x: -0.032, y: 1.6, z: 0, w: 1 },
              orientation: { x: 0, y: 0, z: 0, w: 1 },
            }
          }]
        };
      }
    }

    class MockXRSession extends EventTarget {
      mode: string;
      ended = false;
      renderState: MockXRRenderState;
      visibilityState: string = 'visible';
      inputSources: any[] = [];
      private referenceSpace: MockXRReferenceSpace | null = null;
      private animationFrameId: number = 0;
      private animationCallbacks: Map<number, FrameRequestCallback> = new Map();
      private frameLoopId: number | null = null;

      constructor(mode: string) {
        super();
        this.mode = mode;
        this.renderState = new MockXRRenderState();
        (window as any).__XR_DEBUG__.sessionCreated = true;
        xrDebug(`Session created: ${mode}`);
        this.startFrameLoop();
      }

      private startFrameLoop() {
        const loop = () => {
          if (this.ended) {
            xrDebug('Frame loop stopped - session ended');
            return;
          }

          (window as any).__XR_DEBUG__.frameCallbackCount++;

          const frame = new MockXRFrame(this);
          this.animationCallbacks.forEach((callback, id) => {
            try {
              callback(performance.now(), frame as any);
            } catch (e) {
              console.error('[WebXR Mock] Frame callback error:', e);
            }
          });
          this.frameLoopId = requestAnimationFrame(loop);
        };
        this.frameLoopId = requestAnimationFrame(loop);
      }

      async end() {
        (window as any).__XR_DEBUG__.sessionEndCallCount++;
        xrDebug(`Session.end() called (call #${(window as any).__XR_DEBUG__.sessionEndCallCount})`);

        if (this.ended) {
          xrDebug('WARNING: Session already ended, ignoring duplicate end call');
          return;
        }

        this.ended = true;
        (window as any).__XR_DEBUG__.sessionEnded = true;

        if (this.frameLoopId !== null) {
          cancelAnimationFrame(this.frameLoopId);
        }

        this.animationCallbacks.clear();

        xrDebug('Dispatching session end event');
        this.dispatchEvent(new Event('end'));
      }

      requestReferenceSpace(type: string): Promise<MockXRReferenceSpace> {
        this.referenceSpace = new MockXRReferenceSpace();
        xrDebug(`Reference space requested: ${type}`);
        return Promise.resolve(this.referenceSpace);
      }

      requestAnimationFrame(callback: FrameRequestCallback): number {
        const id = ++this.animationFrameId;
        this.animationCallbacks.set(id, callback);
        return id;
      }

      cancelAnimationFrame(id: number) {
        this.animationCallbacks.delete(id);
      }

      updateRenderState(_state: any) {}
    }

    let currentSession: MockXRSession | null = null;

    const mockXR = {
      isSessionSupported: async (mode: string): Promise<boolean> => {
        return mode === 'immersive-vr' || mode === 'immersive-ar';
      },
      requestSession: async (mode: string, options?: any): Promise<MockXRSession> => {
        xrDebug(`requestSession called: ${mode}`);

        if (currentSession && !currentSession.ended) {
          xrDebug('WARNING: Previous session still active!');
        }

        currentSession = new MockXRSession(mode);
        return currentSession;
      },
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    Object.defineProperty(navigator, 'xr', {
      value: mockXR,
      writable: true,
      configurable: true,
    });

    xrDebug('WebXR polyfill installed');
  });
}

/**
 * Get comprehensive state about VR widget rendering
 */
async function getVRWidgetState(page: Page) {
  return await page.evaluate(() => {
    // Check stores
    const stores = (window as any).__STICKERNEST_STORES__;
    let spatialModeState = null;
    let canvasWidgetCount = 0;

    try {
      if (stores?.spatialMode) {
        const state = stores.spatialMode.getState();
        spatialModeState = {
          activeMode: state.activeMode,
          sessionState: state.sessionState,
          targetMode: state.targetMode,
          interactionMode: state.interactionMode,
        };
      }
    } catch (e) {
      console.error('Error reading spatial mode store:', e);
    }

    try {
      if (stores?.canvas) {
        const state = stores.canvas.getState();
        canvasWidgetCount = state.widgets?.size || 0;
      }
    } catch (e) {
      console.error('Error reading canvas store:', e);
    }

    // Check XR debug state
    const xrDebug = (window as any).__XR_DEBUG__ || {
      sessionCreated: false,
      sessionEnded: false,
      sessionEndCallCount: 0,
      frameCallbackCount: 0,
      logs: [],
    };

    // Check DOM elements
    const spatialCanvas = document.querySelector('[data-spatial-canvas="true"]');
    const threeCanvas = spatialCanvas?.querySelector('canvas');
    const htmlWidgetContainers = document.querySelectorAll('div[style*="translate3d"]');
    const iframes = document.querySelectorAll('iframe');

    // Look for VRNativeCounter and VRShooterGame indicators
    // These are Three.js groups, so we can't find them directly in DOM
    // But we can check for their debug logs

    return {
      spatialModeState,
      canvasWidgetCount,
      xrDebug: {
        sessionCreated: xrDebug.sessionCreated,
        sessionEnded: xrDebug.sessionEnded,
        sessionEndCallCount: xrDebug.sessionEndCallCount,
        frameCallbackCount: xrDebug.frameCallbackCount,
        recentLogs: xrDebug.logs.slice(-10),
      },
      dom: {
        spatialCanvasExists: !!spatialCanvas,
        threeCanvasExists: !!threeCanvas,
        htmlWidgetContainerCount: htmlWidgetContainers.length,
        iframeCount: iframes.length,
        spatialCanvasStyle: spatialCanvas ? {
          zIndex: window.getComputedStyle(spatialCanvas).zIndex,
          opacity: window.getComputedStyle(spatialCanvas).opacity,
          pointerEvents: window.getComputedStyle(spatialCanvas).pointerEvents,
        } : null,
      },
    };
  });
}

test.describe('VR Widget Rendering Issues', () => {
  test.beforeEach(async ({ page }) => {
    await injectWebXREmulator(page);
  });

  test('Issue 1: Track 2D Html widgets in VR mode', async ({ page }) => {
    console.log('\n=== ISSUE 1: 2D Html Widgets in VR ===\n');

    const logs: string[] = [];
    page.on('console', msg => {
      const text = msg.text();
      logs.push(`[${msg.type()}] ${text}`);
    });

    await page.goto('/canvas', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForSelector('[data-spatial-canvas="true"]', { timeout: 15000 });
    await page.waitForTimeout(2000);

    // State before VR
    console.log('--- State BEFORE VR ---');
    const stateBefore = await getVRWidgetState(page);
    console.log(JSON.stringify(stateBefore, null, 2));

    // Screenshot before
    await page.screenshot({ path: 'tests/screenshots/issue1-01-before-vr.png' });

    // Click VR button
    const vrButton = page.locator('button:has-text("VR"), [role="radio"][aria-label*="VR"]').first();
    if (await vrButton.count() > 0) {
      await vrButton.click();
      console.log('\nClicked VR button');
    }

    // Wait for VR mode transition
    await page.waitForTimeout(3000);

    // Screenshot after
    await page.screenshot({ path: 'tests/screenshots/issue1-02-after-vr.png' });

    // State after VR
    console.log('\n--- State AFTER VR ---');
    const stateAfter = await getVRWidgetState(page);
    console.log(JSON.stringify(stateAfter, null, 2));

    // Analyze results
    console.log('\n=== ANALYSIS ===');

    // The key question: is there an active XR session?
    const hasXRSession = stateAfter.xrDebug.sessionCreated && !stateAfter.xrDebug.sessionEnded;
    console.log(`XR Session active: ${hasXRSession}`);

    if (!hasXRSession) {
      console.log('EXPLANATION: No active XR session means isPresenting=false');
      console.log('             Html components WILL render because we\'re in "preview mode"');
      console.log('             This is EXPECTED behavior for desktop VR preview');
    }

    // Check if Html containers are present
    if (stateAfter.dom.htmlWidgetContainerCount > 0 || stateAfter.dom.iframeCount > 0) {
      console.log(`\nHtml widget content present: ${stateAfter.dom.htmlWidgetContainerCount} containers, ${stateAfter.dom.iframeCount} iframes`);

      if (hasXRSession) {
        console.log('WARNING: Html content present with active XR session - this should not happen!');
      } else {
        console.log('OK: Html content present in preview mode (no actual XR session)');
      }
    }

    // Check relevant logs for isPresenting state
    const presentingLogs = logs.filter(l =>
      l.includes('isPresenting') ||
      l.includes('SpatialWidget') ||
      l.includes('VRNativeContent')
    );
    console.log('\n--- Relevant Logs ---');
    presentingLogs.slice(-15).forEach(l => console.log(l));
  });

  test('Issue 2: Track 3D native widget visibility over time', async ({ page }) => {
    console.log('\n=== ISSUE 2: 3D Native Widgets Vanishing ===\n');

    const logs: string[] = [];
    const stateChanges: Array<{ timestamp: number; state: any }> = [];

    page.on('console', msg => {
      const text = msg.text();
      logs.push(`[${msg.type()}] ${text}`);

      // Track specific state changes
      if (text.includes('VRNativeCounter') || text.includes('VRShooterGame') || text.includes('enabled changed')) {
        console.log(`[LOG] ${text}`);
      }

      if (text.includes('SpatialModeStore') || text.includes('setActiveMode') || text.includes('setSessionState')) {
        console.log(`[STATE] ${text}`);
      }
    });

    await page.goto('/canvas', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForSelector('[data-spatial-canvas="true"]', { timeout: 15000 });
    await page.waitForTimeout(2000);

    // Capture state before VR
    const state0 = await getVRWidgetState(page);
    stateChanges.push({ timestamp: Date.now(), state: state0 });
    console.log('State 0 (before VR):', JSON.stringify(state0.spatialModeState, null, 2));

    // Click VR button
    const vrButton = page.locator('button:has-text("VR"), [role="radio"][aria-label*="VR"]').first();
    if (await vrButton.count() > 0) {
      await vrButton.click();
      console.log('\nClicked VR button - monitoring state changes...\n');
    }

    // Monitor state changes over 10 seconds
    for (let i = 1; i <= 10; i++) {
      await page.waitForTimeout(1000);
      const state = await getVRWidgetState(page);
      stateChanges.push({ timestamp: Date.now(), state });

      console.log(`\n--- State at t+${i}s ---`);
      console.log('activeMode:', state.spatialModeState?.activeMode);
      console.log('sessionState:', state.spatialModeState?.sessionState);
      console.log('XR session created:', state.xrDebug.sessionCreated);
      console.log('XR session ended:', state.xrDebug.sessionEnded);
      console.log('XR end call count:', state.xrDebug.sessionEndCallCount);

      // Take screenshots at key intervals
      if (i === 1 || i === 3 || i === 5 || i === 10) {
        await page.screenshot({ path: `tests/screenshots/issue2-t${i}s.png` });
      }

      // Check for the vanishing bug
      // effectiveMode controls enabled prop for VRNativeCounter/VRShooterGame
      // If activeMode flips back to 'desktop', widgets vanish
      if (state.spatialModeState?.activeMode === 'desktop' && i > 1) {
        console.log(`\n!!! DETECTED: activeMode reverted to 'desktop' at t+${i}s !!!`);
        console.log('This would cause VRNativeCounter and VRShooterGame to vanish!');

        // Check XR debug to see what happened
        console.log('XR Debug at this point:', state.xrDebug);
      }
    }

    // Analyze the state change history
    console.log('\n=== STATE CHANGE ANALYSIS ===');

    let modeChangeCount = 0;
    for (let i = 1; i < stateChanges.length; i++) {
      const prev = stateChanges[i - 1].state.spatialModeState?.activeMode;
      const curr = stateChanges[i].state.spatialModeState?.activeMode;
      if (prev !== curr) {
        modeChangeCount++;
        console.log(`Mode changed: ${prev} -> ${curr} at t+${i}s`);
      }
    }

    if (modeChangeCount > 1) {
      console.log(`\nWARNING: Mode changed ${modeChangeCount} times - possible state thrashing`);
    }

    // Check final state
    const finalState = stateChanges[stateChanges.length - 1].state;
    console.log('\n--- Final State ---');
    console.log(JSON.stringify(finalState, null, 2));

    // Collect relevant logs
    const relevantLogs = logs.filter(l =>
      l.includes('enabled') ||
      l.includes('effectiveMode') ||
      l.includes('activeMode') ||
      l.includes('setActiveMode') ||
      l.includes('BLOCKED') ||
      l.includes('MISMATCH')
    );
    console.log('\n--- Relevant State Logs ---');
    relevantLogs.forEach(l => console.log(l));
  });

  test('Trace exact moment 3D widgets vanish', async ({ page }) => {
    console.log('\n=== TRACING EXACT VANISH MOMENT ===\n');

    // Add enhanced logging to track the exact moment widgets disappear
    await page.addInitScript(() => {
      // Patch console.log to add timestamps
      const originalLog = console.log;
      console.log = (...args) => {
        const timestamp = performance.now().toFixed(2);
        originalLog(`[${timestamp}ms]`, ...args);
      };
    });

    const criticalEvents: string[] = [];
    page.on('console', msg => {
      const text = msg.text();

      // Capture critical events
      if (
        text.includes('VRNativeCounter') ||
        text.includes('VRShooterGame') ||
        text.includes('enabled changed') ||
        text.includes('setActiveMode') ||
        text.includes('setSessionState') ||
        text.includes('BLOCKED') ||
        text.includes('MISMATCH') ||
        text.includes('effectiveMode')
      ) {
        criticalEvents.push(text);
      }
    });

    await page.goto('/canvas', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForSelector('[data-spatial-canvas="true"]', { timeout: 15000 });
    await page.waitForTimeout(2000);

    // Click VR
    const vrButton = page.locator('button:has-text("VR"), [role="radio"][aria-label*="VR"]').first();
    if (await vrButton.count() > 0) {
      await vrButton.click();
    }

    // Wait longer to catch the issue
    await page.waitForTimeout(8000);

    console.log('=== CRITICAL EVENTS (in order) ===');
    criticalEvents.forEach(e => console.log(e));

    // Look for the pattern: enabled=true followed by enabled=false
    const enabledEvents = criticalEvents.filter(e => e.includes('enabled'));
    console.log('\n=== ENABLED STATE CHANGES ===');
    enabledEvents.forEach(e => console.log(e));

    // Check if we saw the vanish pattern
    let sawEnabled = false;
    let sawDisabled = false;
    for (const event of enabledEvents) {
      if (event.includes('enabled: true') || event.includes('enabled changed: true')) {
        sawEnabled = true;
      }
      if (event.includes('enabled: false') || event.includes('enabled changed: false')) {
        if (sawEnabled) {
          sawDisabled = true;
          console.log('\n!!! CONFIRMED VANISH PATTERN !!!');
          console.log('Widgets were enabled, then became disabled');
        }
      }
    }

    if (!sawDisabled && sawEnabled) {
      console.log('\nWidgets remained enabled throughout - no vanishing detected in this run');
    }
  });

  test('Check XR store vs SpatialModeStore sync', async ({ page }) => {
    console.log('\n=== XR STORE SYNC CHECK ===\n');

    const logs: string[] = [];
    page.on('console', msg => {
      logs.push(msg.text());
    });

    await page.goto('/canvas', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForSelector('[data-spatial-canvas="true"]', { timeout: 15000 });
    await page.waitForTimeout(2000);

    // Check sync before VR
    const syncBefore = await page.evaluate(() => {
      // Access both stores
      let xrStoreSession = null;
      let spatialModeState = null;

      try {
        // xrStore is from @react-three/xr
        // It may be accessible via window or we need to check React fiber
        const stores = (window as any).__STICKERNEST_STORES__;
        if (stores?.spatialMode) {
          spatialModeState = stores.spatialMode.getState();
        }
      } catch (e) {
        console.error('Error checking stores:', e);
      }

      return {
        spatialModeState: spatialModeState ? {
          activeMode: spatialModeState.activeMode,
          sessionState: spatialModeState.sessionState,
        } : null,
        xrDebug: (window as any).__XR_DEBUG__,
      };
    });

    console.log('Before VR:', JSON.stringify(syncBefore, null, 2));

    // Click VR button
    const vrButton = page.locator('button:has-text("VR"), [role="radio"][aria-label*="VR"]').first();
    if (await vrButton.count() > 0) {
      await vrButton.click();
    }

    // Check sync at various points
    for (let i = 1; i <= 5; i++) {
      await page.waitForTimeout(1000);

      const sync = await page.evaluate(() => {
        const stores = (window as any).__STICKERNEST_STORES__;
        let spatialModeState = null;
        if (stores?.spatialMode) {
          spatialModeState = stores.spatialMode.getState();
        }

        return {
          spatialModeState: spatialModeState ? {
            activeMode: spatialModeState.activeMode,
            sessionState: spatialModeState.sessionState,
          } : null,
          xrDebug: (window as any).__XR_DEBUG__,
        };
      });

      console.log(`\nAt t+${i}s:`);
      console.log('  spatialMode.activeMode:', sync.spatialModeState?.activeMode);
      console.log('  spatialMode.sessionState:', sync.spatialModeState?.sessionState);
      console.log('  xrDebug.sessionCreated:', sync.xrDebug?.sessionCreated);
      console.log('  xrDebug.sessionEnded:', sync.xrDebug?.sessionEnded);

      // Check for mismatch
      const xrSessionActive = sync.xrDebug?.sessionCreated && !sync.xrDebug?.sessionEnded;
      const spatialModeIndicatesXR = sync.spatialModeState?.activeMode !== 'desktop';

      if (xrSessionActive !== spatialModeIndicatesXR) {
        console.log('  !!! MISMATCH DETECTED !!!');
        console.log(`  XR session active: ${xrSessionActive}`);
        console.log(`  SpatialMode indicates XR: ${spatialModeIndicatesXR}`);
      }
    }

    // Check for MISMATCH logs
    const mismatchLogs = logs.filter(l => l.includes('MISMATCH') || l.includes('BLOCKED'));
    if (mismatchLogs.length > 0) {
      console.log('\n=== MISMATCH/BLOCKED LOGS ===');
      mismatchLogs.forEach(l => console.log(l));
    }
  });
});
