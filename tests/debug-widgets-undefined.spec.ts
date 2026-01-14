/**
 * Debug Test: widgets undefined error
 *
 * This test investigates the "Cannot read properties of undefined (reading 'widgets')"
 * error that occurs during initial page load.
 */
import { test, expect } from '@playwright/test';

test.describe('Debug widgets undefined error', () => {
  test('capture page errors on initial load with cleared localStorage', async ({ page }) => {
    console.log('\n=== DEBUG: Widgets undefined error (fresh load) ===\n');

    const errors: string[] = [];
    const consoleMessages: string[] = [];

    // Capture all page errors
    page.on('pageerror', (err) => {
      console.error('PAGE ERROR:', err.message);
      console.error('Stack:', err.stack);
      errors.push(`${err.message}\n${err.stack}`);
    });

    // Capture console errors
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        console.error('CONSOLE ERROR:', msg.text());
        consoleMessages.push(msg.text());
      }
    });

    // Navigate to a fresh page (localStorage will be empty)
    await page.goto('/');

    // Wait for potential hydration issues
    await page.waitForTimeout(3000);

    // Take screenshot
    await page.screenshot({ path: 'tests/screenshots/debug-widgets-undefined-fresh.png', fullPage: true });

    console.log(`\nTotal page errors: ${errors.length}`);
    console.log(`Total console errors: ${consoleMessages.length}`);

    if (errors.length > 0) {
      console.log('\n=== PAGE ERRORS ===');
      errors.forEach((err, i) => console.log(`\nError ${i + 1}:\n${err}`));
    }
  });

  test('capture page errors with corrupted localStorage', async ({ page }) => {
    console.log('\n=== DEBUG: Widgets undefined error (corrupted localStorage) ===\n');

    const errors: string[] = [];

    page.on('pageerror', (err) => {
      console.error('PAGE ERROR:', err.message);
      console.error('Stack:', err.stack);
      errors.push(`${err.message}\n${err.stack}`);
    });

    // Set up corrupted localStorage before navigating
    await page.goto('about:blank');
    await page.evaluate(() => {
      // Simulate corrupted canvas store data (missing __type markers for Maps)
      localStorage.setItem('stickernest-canvas-store', JSON.stringify({
        state: {
          canvasId: 'test',
          userId: 'test',
          widgets: {}, // Plain object instead of Map serialization
          entities: {},
          pipelines: {},
          grid: {
            snapToGrid: false,
            gridSize: 10,
            showGrid: false,
            snapToCenter: true,
            showCenterGuides: true,
          },
        },
        version: 0,
      }));
    });

    // Now navigate to the actual page
    await page.goto('/');
    await page.waitForTimeout(3000);

    await page.screenshot({ path: 'tests/screenshots/debug-widgets-undefined-corrupted.png', fullPage: true });

    console.log(`\nErrors with corrupted localStorage: ${errors.length}`);
    if (errors.length > 0) {
      console.log('\n=== PAGE ERRORS ===');
      errors.forEach((err, i) => console.log(`\nError ${i + 1}:\n${err}`));
    }
  });

  test('check Zustand store state during hydration', async ({ page }) => {
    console.log('\n=== DEBUG: Store state during hydration ===\n');

    const errors: string[] = [];

    page.on('pageerror', (err) => {
      errors.push(`${err.message}\n${err.stack}`);
    });

    // Clear any existing data first
    await page.goto('about:blank');
    await page.evaluate(() => {
      localStorage.clear();
    });

    // Navigate and check state immediately
    await page.goto('/');

    // Check store state multiple times during hydration
    for (let i = 0; i < 5; i++) {
      await page.waitForTimeout(500);

      const storeState = await page.evaluate(() => {
        // Try to access the Zustand store if it's exposed
        const win = window as any;

        // Check if store is accessible
        if (win.__ZUSTAND_STORES__) {
          return {
            hasStores: true,
            stores: Object.keys(win.__ZUSTAND_STORES__),
          };
        }

        // Check for React DevTools
        const reactRoot = document.getElementById('root');
        const fiber = (reactRoot as any)?._reactRootContainer?._internalRoot?.current;

        return {
          hasStores: false,
          hasReactRoot: !!reactRoot,
          hasFiber: !!fiber,
        };
      });

      console.log(`Check ${i + 1}:`, JSON.stringify(storeState, null, 2));
    }

    console.log(`\nErrors during hydration check: ${errors.length}`);
  });

  test('test with proper Map serialization in localStorage', async ({ page }) => {
    console.log('\n=== DEBUG: Proper Map serialization ===\n');

    const errors: string[] = [];

    page.on('pageerror', (err) => {
      console.error('PAGE ERROR:', err.message);
      errors.push(`${err.message}`);
    });

    // Set up properly serialized localStorage
    await page.goto('about:blank');
    await page.evaluate(() => {
      // Properly serialized Map format
      localStorage.setItem('stickernest-canvas-store', JSON.stringify({
        state: {
          canvasId: 'test-canvas',
          userId: 'test-user',
          widgets: { __type: 'Map', entries: [] },
          entities: { __type: 'Map', entries: [] },
          pipelines: { __type: 'Map', entries: [] },
          grid: {
            snapToGrid: false,
            gridSize: 10,
            showGrid: false,
            snapToCenter: true,
            showCenterGuides: true,
          },
        },
        version: 0,
      }));
    });

    await page.goto('/');
    await page.waitForTimeout(3000);

    await page.screenshot({ path: 'tests/screenshots/debug-widgets-proper-serialization.png', fullPage: true });

    console.log(`\nErrors with proper serialization: ${errors.length}`);
    if (errors.length > 0) {
      errors.forEach(err => console.log('Error:', err));
    }
  });

  test('trace exact error location in unminified dev build', async ({ page }) => {
    console.log('\n=== DEBUG: Trace error in dev build ===\n');

    const errors: Array<{ message: string; stack?: string }> = [];

    // Enable verbose console logging
    page.on('console', (msg) => {
      const text = msg.text();
      if (text.includes('widgets') || text.includes('undefined') || msg.type() === 'error') {
        console.log(`[${msg.type()}] ${text}`);
      }
    });

    page.on('pageerror', async (err) => {
      console.error('\n=== CAUGHT ERROR ===');
      console.error('Message:', err.message);
      console.error('Stack:', err.stack);
      errors.push({ message: err.message, stack: err.stack });
    });

    // Navigate and wait for potential errors
    await page.goto('/');
    await page.waitForTimeout(5000);

    // Try interacting with the page to trigger any lazy-loaded component errors
    const canvasArea = page.locator('[data-canvas-transform], .canvas-surface, [class*="canvas"]').first();
    if (await canvasArea.count() > 0) {
      await canvasArea.hover();
      await page.waitForTimeout(1000);
    }

    // Check if there's a toolbar to interact with
    const toolbar = page.locator('button').filter({ hasText: /edit|view/i }).first();
    if (await toolbar.count() > 0) {
      await toolbar.click();
      await page.waitForTimeout(1000);
    }

    await page.screenshot({ path: 'tests/screenshots/debug-widgets-trace.png', fullPage: true });

    console.log(`\n=== SUMMARY ===`);
    console.log(`Total errors captured: ${errors.length}`);

    if (errors.length === 0) {
      console.log('No errors captured - the issue may be intermittent or already fixed');
    }
  });

  test('check all Zustand selectors that access widgets', async ({ page }) => {
    console.log('\n=== DEBUG: Check selector access patterns ===\n');

    // This test injects code to monitor Zustand selector access
    await page.goto('about:blank');

    // Clear localStorage for fresh state
    await page.evaluate(() => {
      localStorage.clear();
    });

    // Add script to track selector access before navigating
    await page.addInitScript(() => {
      // Patch Object.defineProperty to track state access
      const originalDefineProperty = Object.defineProperty;
      (window as any).__STATE_ACCESS_LOG__ = [];

      // This will help track when 'widgets' is accessed
      const handler = {
        get(target: any, prop: string) {
          if (prop === 'widgets' || prop === 'selection') {
            (window as any).__STATE_ACCESS_LOG__.push({
              prop,
              value: target[prop],
              isUndefined: target[prop] === undefined,
              stack: new Error().stack,
              timestamp: Date.now(),
            });
          }
          return target[prop];
        }
      };
    });

    await page.goto('/');
    await page.waitForTimeout(5000);

    // Get the access log
    const accessLog = await page.evaluate(() => {
      return (window as any).__STATE_ACCESS_LOG__ || [];
    });

    console.log(`State access log entries: ${accessLog.length}`);

    // Look for undefined accesses
    const undefinedAccesses = accessLog.filter((log: any) => log.isUndefined);
    if (undefinedAccesses.length > 0) {
      console.log(`\n=== UNDEFINED ACCESSES FOUND ===`);
      undefinedAccesses.forEach((log: any, i: number) => {
        console.log(`\n${i + 1}. Property: ${log.prop}`);
        console.log('Stack:', log.stack?.split('\n').slice(0, 5).join('\n'));
      });
    }
  });
});
