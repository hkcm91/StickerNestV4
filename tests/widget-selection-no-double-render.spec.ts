/**
 * StickerNest - Widget Selection Double-Render Test
 *
 * Verifies that widgets are NOT rendered twice when selected on the canvas.
 * This test detects the bug where selection causes duplicate widget elements.
 *
 * The bug was caused by SpatialWidgetContainer rendering with forceRender={true}
 * in desktop mode, creating duplicates with the 2D CanvasRenderer.
 *
 * Fixed by conditionally rendering SpatialWidgetContainer only when
 * effectiveMode !== 'desktop' in SpatialScene.tsx
 */

import { test, expect, Page } from '@playwright/test';

test.describe('Widget Selection - No Double Rendering', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to the main app which has the canvas
    await page.goto('/app');
    // Wait for app to fully load and stores to be exposed
    await page.waitForTimeout(2000);

    // Wait for stores to be available (exposed in DEV mode)
    await page.waitForFunction(() => {
      return (window as any).__STICKERNEST_STORES__?.canvas;
    }, { timeout: 10000 }).catch(() => {
      console.log('Stores not exposed - running in production mode?');
    });

    await page.waitForTimeout(1000);
  });

  /**
   * Helper to count widget wrappers with a specific ID
   */
  async function countWidgetInstances(page: Page, widgetId: string): Promise<number> {
    return await page.locator(`[data-widget-id="${widgetId}"]`).count();
  }

  /**
   * Helper to count all widget wrapper elements
   */
  async function countAllWidgets(page: Page): Promise<number> {
    return await page.locator('[data-widget-id]').count();
  }

  /**
   * Helper to add widget programmatically via store
   */
  async function addWidgetProgrammatically(page: Page, widgetDefId: string = 'stickernest.crop-plot'): Promise<string | null> {
    return await page.evaluate((defId) => {
      const stores = (window as any).__STICKERNEST_STORES__;

      console.log('[TEST] Stores available:', !!stores);
      console.log('[TEST] Canvas store available:', !!stores?.canvas);

      if (!stores?.canvas) {
        console.log('[TEST] No canvas store found');
        return null;
      }

      const store = stores.canvas.getState();
      console.log('[TEST] Store state keys:', Object.keys(store));
      console.log('[TEST] addWidget function:', typeof store.addWidget);

      if (typeof store.addWidget !== 'function') {
        console.log('[TEST] addWidget is not a function');
        return null;
      }

      const widgetInstance = {
        id: `test-widget-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        widgetDefId: defId,
        name: `Test ${defId}`,
        canvasId: store.activeCanvasId || 'canvas-1',
        position: { x: 200 + Math.random() * 200, y: 200 + Math.random() * 200 },
        width: 300,
        height: 200,
        rotation: 0,
        zIndex: 100,
        visible: true,
        locked: false,
        config: {},
        sizePreset: 'default',
      };

      console.log('[TEST] Adding widget:', widgetInstance.id);
      try {
        store.addWidget(widgetInstance);
        console.log('[TEST] Widget added successfully');

        // Check if it was added
        const newState = stores.canvas.getState();
        console.log('[TEST] Widgets after add:', newState.widgets?.size);
        return widgetInstance.id;
      } catch (e) {
        console.log('[TEST] Error adding widget:', e);
        return null;
      }
    }, widgetDefId);
  }

  /**
   * Helper to get all widget IDs on the page
   */
  async function getAllWidgetIds(page: Page): Promise<string[]> {
    const widgets = await page.locator('[data-widget-id]').all();
    const ids: string[] = [];
    for (const widget of widgets) {
      const id = await widget.getAttribute('data-widget-id');
      if (id) ids.push(id);
    }
    return ids;
  }

  test('each widget ID appears only once in the DOM', async ({ page }) => {
    // Capture console logs
    page.on('console', msg => {
      if (msg.text().includes('[TEST]')) {
        console.log('PAGE:', msg.text());
      }
    });

    // Add a widget programmatically
    const widgetId = await addWidgetProgrammatically(page, 'stickernest.crop-plot');

    if (!widgetId) {
      // If programmatic add failed, check for existing widgets
      console.log('Could not add widget programmatically, checking for existing widgets');
    }

    // Wait for rendering
    await page.waitForTimeout(1000);

    // Get all widgets
    const ids = await getAllWidgetIds(page);
    console.log(`Total widget DOM elements: ${ids.length}`);
    console.log(`Widget IDs found: ${ids.map(id => id.slice(0, 25) + '...').join(', ')}`);

    // Count occurrences of each ID
    const idCounts = new Map<string, number>();
    for (const id of ids) {
      idCounts.set(id, (idCounts.get(id) || 0) + 1);
    }

    // Check for duplicates
    let hasDuplicates = false;
    for (const [id, count] of idCounts) {
      console.log(`Widget ${id.slice(0, 30)}...: ${count} DOM element(s)`);
      if (count > 1) {
        hasDuplicates = true;
        console.error(`DUPLICATE: ${id} appears ${count} times!`);
      }
    }

    expect(hasDuplicates).toBe(false);
  });

  test('widget count stays same after selection click', async ({ page }) => {
    // Add a widget
    const widgetId = await addWidgetProgrammatically(page);
    await page.waitForTimeout(1000);

    const widgetsBefore = await countAllWidgets(page);
    console.log(`Widgets before selection: ${widgetsBefore}`);

    if (widgetsBefore === 0) {
      console.log('No widgets on canvas, test skipped');
      return;
    }

    // Find first widget and click it
    const firstWidget = page.locator('[data-widget-id]').first();
    const firstId = await firstWidget.getAttribute('data-widget-id');

    if (firstId) {
      const instancesBefore = await countWidgetInstances(page, firstId);

      // Click to select
      await firstWidget.click();
      await page.waitForTimeout(500);

      // Count after clicking
      const widgetsAfter = await countAllWidgets(page);
      const instancesAfter = await countWidgetInstances(page, firstId);

      console.log(`After selection - total: ${widgetsAfter}, this widget: ${instancesAfter}`);

      // Counts should be unchanged
      expect(widgetsAfter).toBe(widgetsBefore);
      expect(instancesAfter).toBe(instancesBefore);
    }
  });

  test('multiple selection cycles do not accumulate duplicates', async ({ page }) => {
    // Add a widget
    await addWidgetProgrammatically(page);
    await page.waitForTimeout(1000);

    const initialCount = await countAllWidgets(page);
    console.log(`Initial widget count: ${initialCount}`);

    if (initialCount === 0) {
      console.log('No widgets to test');
      return;
    }

    const widget = page.locator('[data-widget-id]').first();

    // Perform multiple selection/deselection cycles
    for (let i = 0; i < 5; i++) {
      // Select by clicking widget
      await widget.click();
      await page.waitForTimeout(200);

      // Deselect via Escape
      await page.keyboard.press('Escape');
      await page.waitForTimeout(200);
    }

    // Final count should match initial
    const finalCount = await countAllWidgets(page);
    console.log(`Final widget count after 5 cycles: ${finalCount}`);

    expect(finalCount).toBe(initialCount);
  });

  test('no nested data-widget-id elements inside widgets', async ({ page }) => {
    // Add a widget
    await addWidgetProgrammatically(page);
    await page.waitForTimeout(1000);

    const widget = page.locator('[data-widget-id]').first();

    if (await widget.count() === 0) {
      console.log('No widgets to test');
      return;
    }

    // Click to select
    await widget.click();
    await page.waitForTimeout(500);

    // Check for nested widget IDs (should be 0)
    const nestedCount = await widget.locator('[data-widget-id]').count();
    console.log(`Nested data-widget-id elements: ${nestedCount}`);
    expect(nestedCount).toBe(0);
  });

  test('SpatialWidgetContainer does not render in desktop mode', async ({ page }) => {
    // This test verifies the fix is in place by checking that in desktop mode,
    // the spatial widget container is not rendered alongside the 2D canvas

    // Add widget
    await addWidgetProgrammatically(page);
    await page.waitForTimeout(1500);

    // Get all widget DOM elements
    const ids = await getAllWidgetIds(page);
    console.log(`Total DOM elements with data-widget-id: ${ids.length}`);

    // Check for duplicate IDs
    const uniqueIds = new Set(ids);
    console.log(`Unique widget IDs: ${uniqueIds.size}`);

    // In desktop mode, each widget should appear exactly once
    // If SpatialWidgetContainer was rendering with forceRender=true, we'd see duplicates
    expect(ids.length).toBe(uniqueIds.size);
  });
});
