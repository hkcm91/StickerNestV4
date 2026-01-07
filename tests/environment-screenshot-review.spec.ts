/**
 * Environment Screenshot Review Test
 *
 * Captures screenshots of Forest and Interior environments for visual review.
 * Used to critically evaluate the cozy 3D environment implementations.
 */
import { test, expect, Page } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SCREENSHOT_DIR = path.join(__dirname, 'screenshots', 'environment-review');

// Ensure screenshot directory exists
test.beforeAll(() => {
  if (!fs.existsSync(SCREENSHOT_DIR)) {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  }
});

/**
 * Wait for the Three.js scene to render
 */
async function waitForSceneRender(page: Page, timeout = 5000) {
  await page.waitForTimeout(timeout);
}

/**
 * Enter VR preview mode (shows 3D scene without VR hardware)
 */
async function enterVRPreviewMode(page: Page) {
  console.log('Entering VR preview mode (3D scene without VR hardware)...');

  // Use enterPreviewMode to show the 3D scene in browser
  await page.evaluate(() => {
    const stores = (window as any).__STICKERNEST_STORES__;
    if (stores?.spatialMode) {
      stores.spatialMode.getState().enterPreviewMode('vr');
    }
  });
  await page.waitForTimeout(4000);

  // Verify we're in VR mode
  const activeMode = await page.evaluate(() => {
    const stores = (window as any).__STICKERNEST_STORES__;
    if (stores?.spatialMode) {
      return stores.spatialMode.getState().activeMode;
    }
    return null;
  });
  console.log('Active spatial mode:', activeMode);
}

/**
 * Hide debug panels and overlays
 */
async function hideDebugPanels(page: Page) {
  // Try to close any performance/stats panels
  await page.evaluate(() => {
    // Hide Stats.js panel if present
    const statsPanel = document.querySelector('.stats') as HTMLElement;
    if (statsPanel) statsPanel.style.display = 'none';

    // Hide any debug text overlays
    const debugOverlays = document.querySelectorAll('[class*="debug"], [class*="stats"], [class*="perf"]');
    debugOverlays.forEach((el) => {
      (el as HTMLElement).style.display = 'none';
    });

    // Try to hide the Performance panel by clicking its close button
    const perfClose = document.querySelector('[aria-label*="close"], [aria-label*="Close"]');
    if (perfClose) (perfClose as HTMLElement).click();
  });

  // Try clicking X on performance panel
  const closeButtons = page.locator('button:has-text("×"), [aria-label="Close"]');
  const count = await closeButtons.count();
  for (let i = 0; i < count; i++) {
    try {
      await closeButtons.nth(i).click({ timeout: 1000 });
    } catch {
      // Ignore if button not clickable
    }
  }

  await page.waitForTimeout(500);
}

/**
 * Set the ambient scene type and options
 */
async function setEnvironment(
  page: Page,
  sceneType: 'cosmos' | 'forest' | 'galaxy' | 'interior',
  options?: Record<string, any>
) {
  await page.evaluate(
    ({ sceneType, options }) => {
      const stores = (window as any).__STICKERNEST_STORES__;
      if (stores?.spatialEnvironment) {
        const store = stores.spatialEnvironment.getState();
        // Set the scene type
        store.setAmbientScene(sceneType, true);
        // Set additional options if provided
        if (options) {
          store.setSceneOptions(options);
        }
      }
    },
    { sceneType, options }
  );
  // Wait for environment to load and render
  await waitForSceneRender(page, 4000);
}

/**
 * Get canvas screenshot in full viewport
 */
async function captureEnvironmentScreenshot(page: Page, name: string) {
  const filePath = path.join(SCREENSHOT_DIR, `${name}.png`);
  await page.screenshot({
    path: filePath,
    fullPage: false, // Just the viewport for 3D canvas
  });
  console.log(`Captured: ${name}`);
  return filePath;
}

test.describe('Environment Screenshot Review', () => {
  test.setTimeout(120000); // 2 minute timeout for all screenshots

  test('capture all environment screenshots for review', async ({ page }) => {
    // Navigate to app
    console.log('Loading application...');
    await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(5000);

    // Enter VR preview mode (3D scene without VR hardware)
    console.log('Entering VR preview mode...');
    await enterVRPreviewMode(page);

    // Hide debug panels
    console.log('Hiding debug panels...');
    await hideDebugPanels(page);

    // Wait for initial render
    await waitForSceneRender(page, 3000);

    // ============================================
    // FOREST ENVIRONMENT SCREENSHOTS
    // ============================================
    console.log('\n=== FOREST ENVIRONMENT ===\n');

    // Forest - Day
    console.log('Setting Forest environment - Day...');
    await setEnvironment(page, 'forest', { timeOfDay: 'day' });
    await hideDebugPanels(page);
    await captureEnvironmentScreenshot(page, '01-forest-day');

    // Forest - Sunset
    console.log('Setting Forest environment - Sunset...');
    await setEnvironment(page, 'forest', { timeOfDay: 'sunset' });
    await hideDebugPanels(page);
    await captureEnvironmentScreenshot(page, '02-forest-sunset');

    // Forest - Night
    console.log('Setting Forest environment - Night...');
    await setEnvironment(page, 'forest', { timeOfDay: 'night' });
    await hideDebugPanels(page);
    await captureEnvironmentScreenshot(page, '03-forest-night');

    // ============================================
    // INTERIOR ENVIRONMENT SCREENSHOTS
    // ============================================
    console.log('\n=== INTERIOR ENVIRONMENT ===\n');

    // Interior - Cozy style
    console.log('Setting Interior environment - Cozy...');
    await setEnvironment(page, 'interior', { roomStyle: 'cozy' });
    await hideDebugPanels(page);
    await captureEnvironmentScreenshot(page, '04-interior-cozy');

    // ============================================
    // ALSO CAPTURE COSMOS AND GALAXY FOR COMPARISON
    // ============================================
    console.log('\n=== OTHER ENVIRONMENTS (for comparison) ===\n');

    // Cosmos
    console.log('Setting Cosmos environment...');
    await setEnvironment(page, 'cosmos');
    await hideDebugPanels(page);
    await captureEnvironmentScreenshot(page, '05-cosmos');

    // Galaxy
    console.log('Setting Galaxy environment...');
    await setEnvironment(page, 'galaxy');
    await hideDebugPanels(page);
    await captureEnvironmentScreenshot(page, '06-galaxy');

    console.log('\n=== ALL SCREENSHOTS CAPTURED ===');
    console.log(`Screenshots saved to: ${SCREENSHOT_DIR}`);
  });
});
