/**
 * E2E Test: Debug Widget Addition to 3D Canvas
 *
 * This test reproduces the issue where target practice widgets
 * flicker and vanish after being added from the Spatial3DWidgetLibrary.
 */

import { test, expect } from '@playwright/test';

test.describe('Widget Addition Debug', () => {
  test('should persist target practice widget after adding from library', async ({ page }) => {
    // Collect all console logs
    const consoleLogs: string[] = [];
    page.on('console', msg => {
      const text = `[${msg.type()}] ${msg.text()}`;
      consoleLogs.push(text);
      console.log(text);
    });

    // Navigate to the spatial/canvas page
    await page.goto('/canvas/spatial');

    // Wait for the page to fully load
    await page.waitForTimeout(2000);

    // Check initial state
    const initialLogs = consoleLogs.filter(l => l.includes('Native3DWidgetManager'));
    console.log('=== Initial Native3DWidgetManager logs ===');
    initialLogs.forEach(l => console.log(l));

    // Find and click the widget library button (floating button in 3D space)
    // The button should be in the DOM even if it's a 3D element
    // We may need to interact via the canvas

    // Wait for the canvas to be ready
    await page.waitForSelector('[data-spatial-canvas="true"]', { timeout: 10000 });
    console.log('Spatial canvas found');

    // Get the canvas element
    const canvas = await page.locator('canvas').first();
    await expect(canvas).toBeVisible();

    // Log widget counts before interaction
    const preClickWidgetCount = await page.evaluate(() => {
      const stores = (window as any).__STICKERNEST_STORES__;
      if (stores?.canvas) {
        const state = stores.canvas.getState();
        return state.widgets.size;
      }
      return -1;
    });
    console.log(`Widget count before clicking library button: ${preClickWidgetCount}`);

    // We need to somehow trigger the widget library
    // Let's try finding a UI trigger or using keyboard shortcuts

    // First, let's check if there's a way to open the library via the page
    // The VRToolHubSleek has an "Add Widget" button

    // Since the UI is in 3D, we might need to use store methods directly
    // Let's add a widget programmatically to test the flow

    console.log('=== Adding widget programmatically ===');

    const widgetId = await page.evaluate(() => {
      const stores = (window as any).__STICKERNEST_STORES__;
      if (!stores?.canvas) {
        console.error('Canvas store not found');
        return null;
      }

      const store = stores.canvas.getState();
      const widgetInstance = {
        id: `test-widget-${Date.now()}`,
        widgetDefId: 'stickernest.target-practice-game',
        name: 'Test Target Practice',
        canvasId: 'spatial',
        position: { x: 400, y: 300 },
        width: 400,
        height: 300,
        rotation: 0,
        zIndex: 100,
        visible: true,
        locked: false,
        config: {},
        sizePreset: 'default',
      };

      console.log('[TEST] About to add widget:', widgetInstance.id);
      store.addWidget(widgetInstance);
      console.log('[TEST] Widget added, checking store...');

      // Immediate check
      const immediateState = stores.canvas.getState();
      console.log('[TEST] Immediate widget count:', immediateState.widgets.size);
      console.log('[TEST] Widget exists:', immediateState.widgets.has(widgetInstance.id));

      return widgetInstance.id;
    });

    console.log(`Created widget ID: ${widgetId}`);

    // Wait a moment for React to process
    await page.waitForTimeout(100);

    // Check widget count after a short delay
    const postAddWidgetCount = await page.evaluate(() => {
      const stores = (window as any).__STICKERNEST_STORES__;
      if (stores?.canvas) {
        const state = stores.canvas.getState();
        return state.widgets.size;
      }
      return -1;
    });
    console.log(`Widget count after 100ms: ${postAddWidgetCount}`);

    // Wait longer to see if widget disappears
    await page.waitForTimeout(500);

    const afterDelayCount = await page.evaluate((wid) => {
      const stores = (window as any).__STICKERNEST_STORES__;
      if (stores?.canvas) {
        const state = stores.canvas.getState();
        return {
          total: state.widgets.size,
          hasWidget: state.widgets.has(wid),
          allIds: Array.from(state.widgets.keys()),
        };
      }
      return { total: -1, hasWidget: false, allIds: [] };
    }, widgetId);

    console.log(`Widget status after 500ms:`, afterDelayCount);

    // Wait even longer
    await page.waitForTimeout(2000);

    const finalStatus = await page.evaluate((wid) => {
      const stores = (window as any).__STICKERNEST_STORES__;
      if (stores?.canvas) {
        const state = stores.canvas.getState();
        return {
          total: state.widgets.size,
          hasWidget: state.widgets.has(wid),
          allIds: Array.from(state.widgets.keys()),
        };
      }
      return { total: -1, hasWidget: false, allIds: [] };
    }, widgetId);

    console.log(`Final widget status after 2.5s:`, finalStatus);

    // Print all relevant console logs
    console.log('\n=== All Native3DWidgetManager logs ===');
    consoleLogs
      .filter(l => l.includes('Native3DWidgetManager') || l.includes('[TEST]') || l.includes('STORE CHANGE') || l.includes('Widget'))
      .forEach(l => console.log(l));

    // Print any logs about widget removal
    console.log('\n=== Widget Removal Logs ===');
    consoleLogs
      .filter(l => l.toLowerCase().includes('remove') || l.toLowerCase().includes('delete'))
      .forEach(l => console.log(l));

    // Assert the widget persisted
    expect(finalStatus.hasWidget).toBe(true);
    expect(finalStatus.total).toBeGreaterThan(0);
  });
});
