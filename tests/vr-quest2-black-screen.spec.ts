/**
 * Quest 2 VR Black Screen Diagnostic Test
 *
 * This test diagnoses why VR mode shows only a black screen on Quest 2.
 * 
 * Common causes of VR black screen:
 * 1. WebGL renderer XR not enabled (gl.xr.enabled = false)
 * 2. Reference space issues (head-locked vs local-floor)
 * 3. Camera position issues (inside geometry or wrong position)
 * 4. Background not rendering (clear color with no geometry)
 * 5. XR session not properly connected to renderer
 * 6. Frame loop not running (frameloop='never' or paused)
 * 7. Scene position/scale issues (content too far or too small)
 * 8. Layer issues (XRWebGLLayer not properly configured)
 */
import { test, expect, Page } from '@playwright/test';

/**
 * Comprehensive WebXR polyfill that simulates Quest 2 behavior
 */
async function injectQuest2WebXREmulator(page: Page) {
  await page.addInitScript(() => {
    // Quest 2 specific debug tracking
    (window as any).__QUEST2_DEBUG__ = {
      sessionCreated: false,
      sessionMode: null,
      referenceSpaceRequested: null,
      renderStateUpdated: false,
      framesPainted: 0,
      layerCreated: false,
      xrEnabled: false,
      errors: [] as string[],
      warnings: [] as string[],
      timeline: [] as { time: number; event: string }[],
    };

    const q2Debug = (window as any).__QUEST2_DEBUG__;
    const logEvent = (event: string) => {
      const timestamp = performance.now();
      q2Debug.timeline.push({ time: timestamp, event });
      console.log(`[Quest2 XR] ${event}`);
    };

    // Mock XRWebGLLayer
    class MockXRWebGLLayer {
      framebuffer: WebGLFramebuffer | null = null;
      framebufferWidth: number = 1832; // Quest 2 resolution per eye
      framebufferHeight: number = 1920;
      
      constructor(session: MockXRSession, gl: WebGLRenderingContext | WebGL2RenderingContext) {
        logEvent(`XRWebGLLayer created with context ${gl ? 'valid' : 'null'}`);
        q2Debug.layerCreated = true;
        
        // Create a real framebuffer if possible
        if (gl) {
          try {
            this.framebuffer = gl.createFramebuffer();
            logEvent(`Framebuffer created: ${this.framebuffer ? 'success' : 'null'}`);
          } catch (e) {
            q2Debug.errors.push(`Framebuffer creation failed: ${e}`);
          }
        }
      }
      
      getViewport(view: any): { x: number; y: number; width: number; height: number } {
        return {
          x: 0,
          y: 0,
          width: this.framebufferWidth,
          height: this.framebufferHeight,
        };
      }
    }

    // Expose mock layer constructor globally
    (window as any).XRWebGLLayer = MockXRWebGLLayer;

    class MockXRReferenceSpace extends EventTarget {
      type: string;
      
      constructor(type: string) {
        super();
        this.type = type;
        logEvent(`ReferenceSpace created: ${type}`);
      }
      
      getOffsetReferenceSpace(originOffset: any): MockXRReferenceSpace {
        return new MockXRReferenceSpace(this.type);
      }
    }

    class MockXRViewerPose {
      transform = {
        position: { x: 0, y: 1.6, z: 0, w: 1 },
        orientation: { x: 0, y: 0, z: 0, w: 1 },
        matrix: new Float32Array([
          1, 0, 0, 0,
          0, 1, 0, 0,
          0, 0, 1, 0,
          0, 1.6, 0, 1
        ]),
        inverse: {
          matrix: new Float32Array([
            1, 0, 0, 0,
            0, 1, 0, 0,
            0, 0, 1, 0,
            0, -1.6, 0, 1
          ])
        }
      };
      
      views = [
        {
          eye: 'left' as const,
          projectionMatrix: new Float32Array([
            // Quest 2 left eye projection matrix approximation
            1.0472, 0, 0, 0,
            0, 1.0472, 0, 0,
            -0.0359, 0, -1.0002, -1,
            0, 0, -0.2, 0
          ]),
          transform: {
            position: { x: -0.032, y: 1.6, z: 0, w: 1 },
            orientation: { x: 0, y: 0, z: 0, w: 1 },
            matrix: new Float32Array([
              1, 0, 0, 0,
              0, 1, 0, 0,
              0, 0, 1, 0,
              -0.032, 1.6, 0, 1
            ]),
            inverse: {
              matrix: new Float32Array([
                1, 0, 0, 0,
                0, 1, 0, 0,
                0, 0, 1, 0,
                0.032, -1.6, 0, 1
              ])
            }
          }
        },
        {
          eye: 'right' as const,
          projectionMatrix: new Float32Array([
            1.0472, 0, 0, 0,
            0, 1.0472, 0, 0,
            0.0359, 0, -1.0002, -1,
            0, 0, -0.2, 0
          ]),
          transform: {
            position: { x: 0.032, y: 1.6, z: 0, w: 1 },
            orientation: { x: 0, y: 0, z: 0, w: 1 },
            matrix: new Float32Array([
              1, 0, 0, 0,
              0, 1, 0, 0,
              0, 0, 1, 0,
              0.032, 1.6, 0, 1
            ]),
            inverse: {
              matrix: new Float32Array([
                1, 0, 0, 0,
                0, 1, 0, 0,
                0, 0, 1, 0,
                -0.032, -1.6, 0, 1
              ])
            }
          }
        }
      ];
    }

    class MockXRFrame {
      session: MockXRSession;
      predictedDisplayTime: number;

      constructor(session: MockXRSession) {
        this.session = session;
        this.predictedDisplayTime = performance.now();
      }

      getViewerPose(referenceSpace: MockXRReferenceSpace): MockXRViewerPose | null {
        if (this.session.ended) return null;
        return new MockXRViewerPose();
      }

      getPose(space: any, baseSpace: any): any {
        return {
          transform: {
            position: { x: 0, y: 0, z: 0, w: 1 },
            orientation: { x: 0, y: 0, z: 0, w: 1 },
            matrix: new Float32Array(16).fill(0).map((_, i) => i % 5 === 0 ? 1 : 0),
          }
        };
      }
    }

    class MockXRInputSource {
      handedness: 'left' | 'right';
      targetRayMode: 'tracked-pointer' = 'tracked-pointer';
      targetRaySpace: any = {};
      gripSpace: any = {};
      hand: null = null;
      profiles = ['oculus-touch-v2'];
      
      constructor(handedness: 'left' | 'right') {
        this.handedness = handedness;
        logEvent(`InputSource created: ${handedness}`);
      }
    }

    class MockXRSession extends EventTarget {
      mode: string;
      ended = false;
      renderState: { baseLayer: MockXRWebGLLayer | null } = { baseLayer: null };
      visibilityState: 'visible' = 'visible';
      environmentBlendMode: 'opaque' = 'opaque';
      inputSources: MockXRInputSource[] = [];
      frameRate: number | null = 72; // Quest 2 default
      supportedFrameRates: Float32Array = new Float32Array([72, 80, 90, 120]);
      
      private referenceSpace: MockXRReferenceSpace | null = null;
      private animationFrameId: number = 0;
      private animationCallbacks: Map<number, FrameRequestCallback> = new Map();
      private frameLoopId: number | null = null;

      constructor(mode: string) {
        super();
        this.mode = mode;
        q2Debug.sessionCreated = true;
        q2Debug.sessionMode = mode;
        logEvent(`Session created: ${mode}`);
        
        // Add Quest 2 controllers
        this.inputSources = [
          new MockXRInputSource('left'),
          new MockXRInputSource('right'),
        ];
        
        // Start frame loop after a small delay to let renderer initialize
        setTimeout(() => this.startFrameLoop(), 50);
      }

      private startFrameLoop() {
        logEvent('Starting XR frame loop');
        const loop = () => {
          if (this.ended) {
            logEvent('Frame loop stopped - session ended');
            return;
          }

          q2Debug.framesPainted++;
          if (q2Debug.framesPainted <= 5 || q2Debug.framesPainted % 100 === 0) {
            logEvent(`Frame ${q2Debug.framesPainted} painted`);
          }

          const frame = new MockXRFrame(this);
          this.animationCallbacks.forEach((callback) => {
            try {
              callback(performance.now(), frame as any);
            } catch (e) {
              q2Debug.errors.push(`Frame callback error: ${e}`);
              console.error('[Quest2 XR] Frame callback error:', e);
            }
          });
          
          this.frameLoopId = requestAnimationFrame(loop);
        };
        this.frameLoopId = requestAnimationFrame(loop);
      }

      async end() {
        logEvent('Session.end() called');
        if (this.ended) {
          q2Debug.warnings.push('Session already ended, duplicate end call');
          return;
        }
        
        this.ended = true;
        if (this.frameLoopId !== null) {
          cancelAnimationFrame(this.frameLoopId);
        }
        this.animationCallbacks.clear();
        this.dispatchEvent(new Event('end'));
        logEvent('Session ended successfully');
      }

      async requestReferenceSpace(type: string): Promise<MockXRReferenceSpace> {
        q2Debug.referenceSpaceRequested = type;
        logEvent(`Reference space requested: ${type}`);
        
        // Quest 2 supports local-floor and bounded-floor
        if (type === 'local-floor' || type === 'bounded-floor' || type === 'local') {
          this.referenceSpace = new MockXRReferenceSpace(type);
          return this.referenceSpace;
        }
        
        // Fallback for unsupported types
        q2Debug.warnings.push(`Reference space type '${type}' not ideal for Quest 2`);
        this.referenceSpace = new MockXRReferenceSpace('local');
        return this.referenceSpace;
      }

      requestAnimationFrame(callback: FrameRequestCallback): number {
        const id = ++this.animationFrameId;
        this.animationCallbacks.set(id, callback);
        return id;
      }

      cancelAnimationFrame(id: number) {
        this.animationCallbacks.delete(id);
      }

      updateRenderState(state: { baseLayer?: any }) {
        logEvent(`Render state updated: ${state.baseLayer ? 'with layer' : 'no layer'}`);
        q2Debug.renderStateUpdated = true;
        if (state.baseLayer) {
          this.renderState.baseLayer = state.baseLayer;
        }
      }

      async updateTargetFrameRate(rate: number) {
        this.frameRate = rate;
        logEvent(`Frame rate updated to ${rate}`);
      }
    }

    let currentSession: MockXRSession | null = null;

    const mockXR = {
      isSessionSupported: async (mode: string): Promise<boolean> => {
        // Quest 2 supports immersive-vr, and reports immersive-ar support too
        const supported = mode === 'immersive-vr' || mode === 'immersive-ar';
        logEvent(`isSessionSupported(${mode}) = ${supported}`);
        return supported;
      },
      
      requestSession: async (mode: string, options?: any): Promise<MockXRSession> => {
        logEvent(`requestSession(${mode}) with options: ${JSON.stringify(options)}`);
        
        if (currentSession && !currentSession.ended) {
          logEvent('WARNING: Previous session still active, ending it first');
          await currentSession.end();
        }
        
        currentSession = new MockXRSession(mode);
        return currentSession;
      },
      
      addEventListener: (type: string, listener: any) => {
        logEvent(`XR addEventListener: ${type}`);
      },
      
      removeEventListener: (type: string, listener: any) => {
        logEvent(`XR removeEventListener: ${type}`);
      },
    };

    Object.defineProperty(navigator, 'xr', {
      value: mockXR,
      writable: true,
      configurable: true,
    });

    logEvent('Quest 2 WebXR emulator installed');
  });
}

/**
 * Get comprehensive diagnostic state
 */
async function getDiagnosticState(page: Page) {
  return await page.evaluate(() => {
    const q2Debug = (window as any).__QUEST2_DEBUG__ || {};
    const stores = (window as any).__STICKERNEST_STORES__ || {};
    
    // Get spatial mode state
    let spatialState = null;
    try {
      if (stores.spatialMode) {
        const state = stores.spatialMode.getState();
        spatialState = {
          activeMode: state.activeMode,
          sessionState: state.sessionState,
          targetMode: state.targetMode,
        };
      }
    } catch (e) {}
    
    // Check Three.js canvas
    const spatialCanvas = document.querySelector('[data-spatial-canvas="true"]');
    const threeCanvas = spatialCanvas?.querySelector('canvas') as HTMLCanvasElement | null;
    
    let canvasState = null;
    if (threeCanvas) {
      const gl = threeCanvas.getContext('webgl2') || threeCanvas.getContext('webgl');
      canvasState = {
        width: threeCanvas.width,
        height: threeCanvas.height,
        clientWidth: threeCanvas.clientWidth,
        clientHeight: threeCanvas.clientHeight,
        hasWebGL: !!gl,
        isContextLost: gl?.isContextLost?.() ?? null,
      };
    }
    
    // Get computed styles
    let containerStyle = null;
    if (spatialCanvas) {
      const style = window.getComputedStyle(spatialCanvas);
      containerStyle = {
        display: style.display,
        visibility: style.visibility,
        opacity: style.opacity,
        zIndex: style.zIndex,
        pointerEvents: style.pointerEvents,
        position: style.position,
        width: style.width,
        height: style.height,
      };
    }
    
    return {
      q2Debug: {
        sessionCreated: q2Debug.sessionCreated,
        sessionMode: q2Debug.sessionMode,
        referenceSpaceRequested: q2Debug.referenceSpaceRequested,
        renderStateUpdated: q2Debug.renderStateUpdated,
        framesPainted: q2Debug.framesPainted,
        layerCreated: q2Debug.layerCreated,
        errors: q2Debug.errors,
        warnings: q2Debug.warnings,
        recentTimeline: (q2Debug.timeline || []).slice(-10),
      },
      spatialState,
      canvasState,
      containerStyle,
      dom: {
        spatialCanvasExists: !!spatialCanvas,
        threeCanvasExists: !!threeCanvas,
        canvasVisible: spatialCanvas?.getAttribute('data-canvas-visible'),
        xrReady: spatialCanvas?.getAttribute('data-xr-ready'),
      },
    };
  });
}

test.describe('Quest 2 VR Black Screen Diagnostics', () => {
  test.beforeEach(async ({ page }) => {
    await injectQuest2WebXREmulator(page);
  });

  test('DIAGNOSTIC: Full VR session lifecycle on Quest 2', async ({ page }) => {
    console.log('\n' + '='.repeat(60));
    console.log('QUEST 2 VR BLACK SCREEN DIAGNOSTIC');
    console.log('='.repeat(60) + '\n');

    // Collect console logs
    const logs: string[] = [];
    page.on('console', msg => {
      logs.push(`[${msg.type()}] ${msg.text()}`);
    });

    // Navigate and wait for app
    await page.goto('/canvas', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForSelector('[data-spatial-canvas="true"]', { timeout: 15000 });
    await page.waitForTimeout(2000);

    // Initial state
    console.log('\n--- PHASE 1: Initial State ---');
    const initialState = await getDiagnosticState(page);
    console.log('Spatial State:', JSON.stringify(initialState.spatialState, null, 2));
    console.log('Canvas State:', JSON.stringify(initialState.canvasState, null, 2));
    console.log('Container Style:', JSON.stringify(initialState.containerStyle, null, 2));
    console.log('DOM State:', JSON.stringify(initialState.dom, null, 2));
    
    await page.screenshot({ path: 'tests/screenshots/q2-01-initial.png' });

    // Find and click VR button
    console.log('\n--- PHASE 2: Entering VR ---');
    const vrButton = page.locator('button:has-text("Enter VR"), button:has-text("VR")').first();
    const vrButtonExists = await vrButton.count() > 0;
    console.log('VR button exists:', vrButtonExists);

    if (vrButtonExists) {
      const isDisabled = await vrButton.isDisabled();
      console.log('VR button disabled:', isDisabled);
      
      if (!isDisabled) {
        await vrButton.click();
        console.log('VR button clicked!');
      }
    }

    // Wait for session to start
    await page.waitForTimeout(3000);

    // VR session state
    console.log('\n--- PHASE 3: VR Session Active ---');
    const vrState = await getDiagnosticState(page);
    console.log('Quest 2 Debug:', JSON.stringify(vrState.q2Debug, null, 2));
    console.log('Spatial State:', JSON.stringify(vrState.spatialState, null, 2));
    console.log('Canvas State:', JSON.stringify(vrState.canvasState, null, 2));
    console.log('Container Style:', JSON.stringify(vrState.containerStyle, null, 2));
    
    await page.screenshot({ path: 'tests/screenshots/q2-02-vr-session.png' });

    // Check frame rendering
    if (vrState.q2Debug.framesPainted === 0) {
      console.log('\n⚠️ WARNING: No frames painted! This would cause black screen.');
      console.log('Possible causes:');
      console.log('  - XR animation frame not being requested');
      console.log('  - Session not properly connected to renderer');
      console.log('  - Frame loop not started');
    }

    // Wait longer and check again
    await page.waitForTimeout(5000);
    
    console.log('\n--- PHASE 4: After 5 seconds ---');
    const laterState = await getDiagnosticState(page);
    console.log('Frames painted:', laterState.q2Debug.framesPainted);
    console.log('Errors:', laterState.q2Debug.errors);
    console.log('Warnings:', laterState.q2Debug.warnings);
    
    await page.screenshot({ path: 'tests/screenshots/q2-03-after-5s.png' });

    // Analyze results
    console.log('\n' + '='.repeat(60));
    console.log('DIAGNOSTIC ANALYSIS');
    console.log('='.repeat(60));
    
    const issues: string[] = [];
    
    if (!vrState.q2Debug.sessionCreated) {
      issues.push('❌ XR Session not created - VR entry failed');
    }
    
    if (vrState.q2Debug.referenceSpaceRequested !== 'local-floor') {
      issues.push(`⚠️ Reference space is '${vrState.q2Debug.referenceSpaceRequested}' - should be 'local-floor' for Quest 2`);
    }
    
    if (!vrState.q2Debug.renderStateUpdated) {
      issues.push('❌ Render state never updated - XRWebGLLayer may not be configured');
    }
    
    if (!vrState.q2Debug.layerCreated) {
      issues.push('❌ XRWebGLLayer not created - this will cause black screen');
    }
    
    if (laterState.q2Debug.framesPainted < 10) {
      issues.push(`❌ Only ${laterState.q2Debug.framesPainted} frames painted in 8 seconds - rendering not working`);
    }
    
    if (vrState.spatialState?.activeMode !== 'vr') {
      issues.push(`⚠️ Active mode is '${vrState.spatialState?.activeMode}' - should be 'vr'`);
    }
    
    if (vrState.containerStyle?.opacity === '0') {
      issues.push('❌ Spatial canvas opacity is 0 - content invisible');
    }
    
    if (vrState.containerStyle?.zIndex === '-1') {
      issues.push('❌ Spatial canvas z-index is -1 - may be hidden behind other elements');
    }
    
    if (vrState.q2Debug.errors.length > 0) {
      issues.push('❌ Errors detected: ' + vrState.q2Debug.errors.join(', '));
    }
    
    if (issues.length === 0) {
      console.log('✅ No obvious issues detected in session setup');
      console.log('   The black screen may be caused by:');
      console.log('   - Scene content not visible from camera position');
      console.log('   - All objects using transparent materials');
      console.log('   - Lighting issues (no light sources)');
      console.log('   - Objects too far from camera');
    } else {
      console.log('Issues found:');
      issues.forEach(issue => console.log('  ' + issue));
    }

    // Log relevant console messages
    console.log('\n--- Relevant Console Logs ---');
    const relevantLogs = logs.filter(l => 
      l.includes('[Quest2') ||
      l.includes('[SpatialCanvas]') ||
      l.includes('[XR') ||
      l.includes('VR') ||
      l.includes('error') ||
      l.includes('Error')
    );
    relevantLogs.slice(-30).forEach(l => console.log(l));
  });

  test('DIAGNOSTIC: Check renderer XR configuration', async ({ page }) => {
    console.log('\n=== RENDERER XR CONFIGURATION CHECK ===\n');

    await page.goto('/canvas', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForSelector('[data-spatial-canvas="true"]', { timeout: 15000 });
    await page.waitForTimeout(2000);

    // Check renderer state before VR
    const rendererBefore = await page.evaluate(() => {
      // Try to access Three.js renderer through React fiber
      const canvas = document.querySelector('[data-spatial-canvas="true"] canvas') as HTMLCanvasElement;
      if (!canvas) return { error: 'No canvas found' };

      const fiber = Object.keys(canvas).find(k => k.startsWith('__reactFiber'));
      if (!fiber) return { error: 'No React fiber found' };

      // Check WebGL context
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
      
      return {
        canvasSize: { width: canvas.width, height: canvas.height },
        hasWebGL: !!gl,
        glContextLost: gl?.isContextLost?.() ?? null,
        // Check if gl.xr exists (WebXR spec)
        hasXRContext: 'xr' in (gl as any) || false,
      };
    });

    console.log('Renderer state before VR:', JSON.stringify(rendererBefore, null, 2));

    // Enter VR
    const vrButton = page.locator('button:has-text("Enter VR")').first();
    if (await vrButton.count() > 0 && !(await vrButton.isDisabled())) {
      await vrButton.click();
      await page.waitForTimeout(3000);
    }

    // Check renderer state during VR
    const rendererDuring = await page.evaluate(() => {
      const q2Debug = (window as any).__QUEST2_DEBUG__ || {};
      
      return {
        sessionActive: q2Debug.sessionCreated && !q2Debug.sessionEnded,
        framesPainted: q2Debug.framesPainted,
        renderStateUpdated: q2Debug.renderStateUpdated,
        layerCreated: q2Debug.layerCreated,
      };
    });

    console.log('Renderer state during VR:', JSON.stringify(rendererDuring, null, 2));

    // The most critical check - is the renderer XR-enabled?
    console.log('\nCRITICAL CHECK: For Quest 2 VR to work:');
    console.log('1. gl.xr.enabled must be true');
    console.log('2. XRWebGLLayer must be created and set');
    console.log('3. Reference space must be "local-floor"');
    console.log('4. Frame loop must be running');
  });

  test('DIAGNOSTIC: Camera and scene positioning', async ({ page }) => {
    console.log('\n=== CAMERA AND SCENE POSITIONING CHECK ===\n');

    // This diagnoses if content is positioned correctly for VR viewing
    await page.goto('/canvas', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForSelector('[data-spatial-canvas="true"]', { timeout: 15000 });
    await page.waitForTimeout(2000);

    // Enter VR mode
    const vrButton = page.locator('button:has-text("Enter VR")').first();
    if (await vrButton.count() > 0 && !(await vrButton.isDisabled())) {
      await vrButton.click();
      await page.waitForTimeout(3000);
    }

    // Check for debug objects (from SpatialCanvas.tsx)
    const sceneInfo = await page.evaluate(() => {
      // Look for console logs about debug objects
      const stores = (window as any).__STICKERNEST_STORES__ || {};
      
      let spatialState = null;
      try {
        if (stores.spatialMode) {
          spatialState = stores.spatialMode.getState();
        }
      } catch (e) {}

      return {
        activeMode: spatialState?.activeMode,
        sessionState: spatialState?.sessionState,
        // The debug cube should be at position [0, 1.5, -2]
        // Quest 2 user height is typically 1.6m
        // So the cube should be visible at eye level, 2 meters in front
        cameraExpectedPosition: { x: 0, y: 1.6, z: 0 },
        debugCubePosition: { x: 0, y: 1.5, z: -2 },
        debugFloorPosition: { x: 0, y: 0.01, z: 0 },
      };
    });

    console.log('Scene Info:', JSON.stringify(sceneInfo, null, 2));
    
    console.log('\nExpected visibility in VR:');
    console.log('- Red debug cube at [0, 1.5, -2] should be visible at eye level');
    console.log('- Green debug floor at [0, 0.01, 0] should be visible below');
    console.log('- VR Background sphere should render space environment');
    console.log('- Space environment (stars/nebulae) should be visible');

    console.log('\nIf you see BLACK SCREEN on Quest 2:');
    console.log('1. Check if debug cube is visible - if not, rendering is broken');
    console.log('2. Check if any content flashes briefly - may be unmounting issue');
    console.log('3. Check Quest 2 console (chrome://inspect) for errors');

    await page.screenshot({ path: 'tests/screenshots/q2-scene-check.png' });
  });

  test('DIAGNOSTIC: Monitor state changes during VR entry', async ({ page }) => {
    console.log('\n=== STATE CHANGE MONITORING ===\n');

    const stateHistory: any[] = [];

    // Collect all state changes
    page.on('console', msg => {
      const text = msg.text();
      if (text.includes('[SpatialCanvas]') || text.includes('[Quest2') || text.includes('Mode state')) {
        stateHistory.push({
          time: Date.now(),
          text: text,
        });
      }
    });

    await page.goto('/canvas', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForSelector('[data-spatial-canvas="true"]', { timeout: 15000 });
    await page.waitForTimeout(2000);

    const captureState = async (label: string) => {
      const state = await getDiagnosticState(page);
      return { label, time: Date.now(), state };
    };

    const states: any[] = [];
    states.push(await captureState('Initial'));

    // Click VR
    const vrButton = page.locator('button:has-text("Enter VR")').first();
    if (await vrButton.count() > 0 && !(await vrButton.isDisabled())) {
      await vrButton.click();
      
      // Rapid state capture
      for (let i = 0; i < 10; i++) {
        await page.waitForTimeout(200);
        states.push(await captureState(`T+${(i + 1) * 200}ms`));
      }
    }

    // Analyze state changes
    console.log('State progression:');
    states.forEach((s, i) => {
      console.log(`\n${s.label}:`);
      console.log(`  activeMode: ${s.state.spatialState?.activeMode}`);
      console.log(`  sessionState: ${s.state.spatialState?.sessionState}`);
      console.log(`  framesPainted: ${s.state.q2Debug?.framesPainted}`);
      console.log(`  opacity: ${s.state.containerStyle?.opacity}`);
      console.log(`  zIndex: ${s.state.containerStyle?.zIndex}`);
    });

    // Check for problematic patterns
    console.log('\n--- State Change Analysis ---');
    
    const activeModesChanged = states.map(s => s.state.spatialState?.activeMode);
    const uniqueModes = [...new Set(activeModesChanged)];
    if (uniqueModes.length > 2) {
      console.log('⚠️ Mode changed multiple times:', uniqueModes.join(' -> '));
      console.log('   This could cause content to unmount and remount');
    }

    const sessionStates = states.map(s => s.state.spatialState?.sessionState);
    const uniqueSessionStates = [...new Set(sessionStates)];
    console.log('Session state progression:', uniqueSessionStates.join(' -> '));

    // Look for the "stuck in requesting" issue
    const lastState = states[states.length - 1];
    if (lastState.state.spatialState?.sessionState === 'requesting') {
      console.log('⚠️ Session stuck in "requesting" state - session may have failed to start');
    }

    console.log('\n--- Console Log Timeline ---');
    stateHistory.slice(-20).forEach(h => console.log(h.text));
  });
});
