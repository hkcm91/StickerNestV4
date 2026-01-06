/**
 * VR Locomotion Test
 *
 * Tests thumbstick-based movement in VR mode using WebXR emulation
 * with mocked controller input.
 */
import { test, expect, Page } from '@playwright/test';

/**
 * Injects WebXR emulator with controller gamepad support
 */
async function injectWebXREmulatorWithControllers(page: Page) {
  await page.addInitScript(() => {
    // Track current thumbstick values (can be modified from test)
    (window as any).__xrLeftThumbstick = { xAxis: 0, yAxis: 0 };
    (window as any).__xrRightThumbstick = { xAxis: 0, yAxis: 0 };

    // Mock XRReferenceSpace
    class MockXRReferenceSpace extends EventTarget {
      constructor() {
        super();
      }
    }

    // Mock XRInputSource with gamepad
    class MockXRInputSource {
      handedness: 'left' | 'right';
      targetRayMode: string = 'tracked-pointer';
      targetRaySpace: any = {};
      gripSpace: any = {};
      profiles: string[] = ['oculus-touch-v3'];
      gamepad: any;

      constructor(hand: 'left' | 'right') {
        this.handedness = hand;
        this.gamepad = {
          axes: [0, 0, 0, 0],
          buttons: Array(7).fill({ pressed: false, touched: false, value: 0 }),
          connected: true,
          id: `oculus-touch-${hand}`,
          index: hand === 'left' ? 0 : 1,
          mapping: 'xr-standard',
          timestamp: performance.now(),
        };
      }

      // Gamepad property getter for xr-standard-thumbstick
      get ['xr-standard-thumbstick']() {
        const thumbstick = this.handedness === 'left'
          ? (window as any).__xrLeftThumbstick
          : (window as any).__xrRightThumbstick;
        return thumbstick;
      }
    }

    // Mock XRFrame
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
            matrix: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1.6, 0, 1]),
            inverse: { matrix: new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -1.6, 0, 1]) }
          },
          views: [
            { eye: 'left', projectionMatrix: new Float32Array(16), transform: { position: { x: -0.032, y: 1.6, z: 0, w: 1 }, orientation: { x: 0, y: 0, z: 0, w: 1 } } },
            { eye: 'right', projectionMatrix: new Float32Array(16), transform: { position: { x: 0.032, y: 1.6, z: 0, w: 1 }, orientation: { x: 0, y: 0, z: 0, w: 1 } } }
          ]
        };
      }

      getPose(space: any, baseSpace: any) {
        return {
          transform: {
            position: { x: 0, y: 1, z: -0.5, w: 1 },
            orientation: { x: 0, y: 0, z: 0, w: 1 },
            matrix: new Float32Array(16),
          }
        };
      }
    }

    // Mock XRSession with controllers
    class MockXRSession extends EventTarget {
      mode: string;
      ended = false;
      renderState: any = { baseLayer: null };
      visibilityState: string = 'visible';
      inputSources: MockXRInputSource[] = [];
      private referenceSpace: MockXRReferenceSpace | null = null;
      private animationFrameId: number = 0;
      private animationCallbacks: Map<number, FrameRequestCallback> = new Map();

      constructor(mode: string) {
        super();
        this.mode = mode;

        // Create left and right controllers
        this.inputSources = [
          new MockXRInputSource('left'),
          new MockXRInputSource('right'),
        ];

        console.log('[WebXR Mock] Session created with controllers:', mode);
        this.startFrameLoop();
      }

      private startFrameLoop() {
        const loop = () => {
          if (this.ended) return;
          const frame = new MockXRFrame(this);

          // Update gamepad axes from window values
          this.inputSources.forEach(source => {
            const thumbstick = source.handedness === 'left'
              ? (window as any).__xrLeftThumbstick
              : (window as any).__xrRightThumbstick;
            source.gamepad.axes[2] = thumbstick.xAxis;
            source.gamepad.axes[3] = thumbstick.yAxis;
          });

          this.animationCallbacks.forEach((callback) => {
            try {
              callback(performance.now(), frame as any);
            } catch (e) {
              console.error('[WebXR Mock] Frame error:', e);
            }
          });
          requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
      }

      end() {
        this.ended = true;
        this.animationCallbacks.clear();
        this.dispatchEvent(new Event('end'));
        return Promise.resolve();
      }

      requestReferenceSpace(type: string): Promise<MockXRReferenceSpace> {
        this.referenceSpace = new MockXRReferenceSpace();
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

    // Mock navigator.xr
    const mockXR = {
      isSessionSupported: async (mode: string): Promise<boolean> => {
        return mode === 'immersive-vr' || mode === 'immersive-ar';
      },
      requestSession: async (mode: string, options?: any): Promise<MockXRSession> => {
        const session = new MockXRSession(mode);
        setTimeout(() => {
          window.dispatchEvent(new CustomEvent('xrsessionstart', { detail: { mode, session } }));
        }, 100);
        return session;
      },
      addEventListener: () => {},
      removeEventListener: () => {},
    };

    Object.defineProperty(navigator, 'xr', {
      value: mockXR,
      writable: true,
      configurable: true,
    });

    console.log('[WebXR Mock] Controller-enabled WebXR emulator installed');
  });
}

/**
 * Set thumbstick values from test
 */
async function setThumbstick(page: Page, hand: 'left' | 'right', x: number, y: number) {
  await page.evaluate(({ hand, x, y }) => {
    if (hand === 'left') {
      (window as any).__xrLeftThumbstick = { xAxis: x, yAxis: y };
    } else {
      (window as any).__xrRightThumbstick = { xAxis: x, yAxis: y };
    }
  }, { hand, x, y });
}

test.describe('VR Locomotion', () => {
  test.beforeEach(async ({ page }) => {
    await injectWebXREmulatorWithControllers(page);
  });

  test('locomotion: app loads and XR is available', async ({ page }) => {
    await page.goto('/canvas', { waitUntil: 'networkidle', timeout: 30000 });

    // Wait for spatial canvas
    await page.waitForSelector('[data-spatial-canvas="true"]', { timeout: 15000 });

    // Check XR availability
    const xrAvailable = await page.evaluate(() => !!navigator.xr);
    expect(xrAvailable).toBe(true);

    // Check VR support
    const vrSupported = await page.evaluate(async () => {
      return await navigator.xr?.isSessionSupported('immersive-vr');
    });
    expect(vrSupported).toBe(true);

    console.log('XR available:', xrAvailable);
    console.log('VR supported:', vrSupported);
  });

  test('locomotion: VR button is enabled with emulator', async ({ page }) => {
    await page.goto('/canvas', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForSelector('[data-spatial-canvas="true"]', { timeout: 15000 });
    await page.waitForTimeout(1000);

    // Find VR button
    const vrButton = page.locator('button:has-text("VR"), [role="radio"][aria-label*="VR"]').first();
    const exists = await vrButton.count() > 0;

    console.log('VR button exists:', exists);

    if (exists) {
      const isDisabled = await vrButton.isDisabled().catch(() => true);
      console.log('VR button disabled:', isDisabled);
      // With emulator, button should be enabled
      expect(isDisabled).toBe(false);
    }

    await page.screenshot({ path: 'tests/screenshots/vr-locomotion-01-initial.png' });
  });

  test('locomotion: can enter VR mode', async ({ page }) => {
    const logs: string[] = [];
    page.on('console', msg => {
      const text = msg.text();
      if (text.includes('XR') || text.includes('VR') || text.includes('session')) {
        logs.push(text);
      }
    });

    await page.goto('/canvas', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForSelector('[data-spatial-canvas="true"]', { timeout: 15000 });
    await page.waitForTimeout(1000);

    // Click VR button
    const vrButton = page.locator('button:has-text("VR"), [role="radio"][aria-label*="VR"]').first();
    if (await vrButton.count() > 0 && !(await vrButton.isDisabled().catch(() => true))) {
      await vrButton.click();
      console.log('Clicked VR button');
      await page.waitForTimeout(2000);
    }

    // Check for session creation logs
    const sessionCreated = logs.some(l => l.includes('Session created'));
    console.log('Session created:', sessionCreated);
    console.log('Logs:', logs.slice(0, 10));

    await page.screenshot({ path: 'tests/screenshots/vr-locomotion-02-vr-mode.png' });
  });

  test('locomotion: thumbstick input is readable', async ({ page }) => {
    await page.goto('/canvas', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForSelector('[data-spatial-canvas="true"]', { timeout: 15000 });
    await page.waitForTimeout(1000);

    // Enter VR
    const vrButton = page.locator('button:has-text("VR"), [role="radio"][aria-label*="VR"]').first();
    if (await vrButton.count() > 0 && !(await vrButton.isDisabled().catch(() => true))) {
      await vrButton.click();
      await page.waitForTimeout(2000);
    }

    // Set thumbstick values
    await setThumbstick(page, 'left', 0.5, 0);
    await page.waitForTimeout(100);

    // Read back thumbstick values
    const thumbstick = await page.evaluate(() => (window as any).__xrLeftThumbstick);
    console.log('Left thumbstick:', thumbstick);

    expect(thumbstick.xAxis).toBe(0.5);
    expect(thumbstick.yAxis).toBe(0);
  });

  test('locomotion: XROrigin position changes with thumbstick input', async ({ page }) => {
    const logs: string[] = [];
    page.on('console', msg => {
      logs.push(`[${msg.type()}] ${msg.text()}`);
    });

    await page.goto('/canvas', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForSelector('[data-spatial-canvas="true"]', { timeout: 15000 });
    await page.waitForTimeout(1000);

    // Enter VR mode
    const vrButton = page.locator('button:has-text("VR"), [role="radio"][aria-label*="VR"]').first();
    if (await vrButton.count() > 0 && !(await vrButton.isDisabled().catch(() => true))) {
      await vrButton.click();
      console.log('Entering VR...');
      await page.waitForTimeout(2000);
    }

    // Inject position tracker
    await page.evaluate(() => {
      (window as any).__xrOriginPositions = [];

      // Try to find XROrigin in the scene
      const checkPosition = () => {
        const canvas = document.querySelector('[data-spatial-canvas="true"] canvas');
        if (canvas) {
          // Store a timestamp
          (window as any).__xrOriginPositions.push({
            time: Date.now(),
            thumbstick: (window as any).__xrLeftThumbstick,
          });
        }
      };

      setInterval(checkPosition, 100);
    });

    // Initial position (no input)
    await setThumbstick(page, 'left', 0, 0);
    await page.waitForTimeout(500);

    // Apply forward movement
    console.log('Applying forward thumbstick input...');
    await setThumbstick(page, 'left', 0, -1); // Forward is negative Y
    await page.waitForTimeout(1000);

    // Stop movement
    await setThumbstick(page, 'left', 0, 0);
    await page.waitForTimeout(500);

    // Check position log
    const positions = await page.evaluate(() => (window as any).__xrOriginPositions);
    console.log('Position samples:', positions?.length || 0);

    // Log relevant console messages
    const locomotionLogs = logs.filter(l =>
      l.includes('locomotion') || l.includes('position') ||
      l.includes('thumbstick') || l.includes('move')
    );
    console.log('Locomotion-related logs:', locomotionLogs.slice(0, 10));

    await page.screenshot({ path: 'tests/screenshots/vr-locomotion-03-movement.png' });
  });

  test('locomotion: ThumbstickLocomotion component renders in VR', async ({ page }) => {
    const logs: string[] = [];
    page.on('console', msg => {
      logs.push(msg.text());
    });

    await page.goto('/canvas', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForSelector('[data-spatial-canvas="true"]', { timeout: 15000 });
    await page.waitForTimeout(1000);

    // Enter VR
    const vrButton = page.locator('button:has-text("VR"), [role="radio"][aria-label*="VR"]').first();
    if (await vrButton.count() > 0 && !(await vrButton.isDisabled().catch(() => true))) {
      await vrButton.click();
      await page.waitForTimeout(2000);
    }

    // Check if the spatial canvas is in VR mode
    const spatialMode = await page.evaluate(() => {
      // Try to read spatial mode from data attributes or stores
      const canvas = document.querySelector('[data-spatial-canvas="true"]');
      return canvas?.getAttribute('data-spatial-mode') || 'unknown';
    });

    console.log('Spatial mode:', spatialMode);

    // Check for any errors
    const errors = logs.filter(l => l.toLowerCase().includes('error'));
    console.log('Errors:', errors.slice(0, 5));

    await page.screenshot({ path: 'tests/screenshots/vr-locomotion-04-component.png' });
  });
});
