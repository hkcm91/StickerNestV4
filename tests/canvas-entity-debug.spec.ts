/**
 * Debug test for canvas entity creation issue
 * Traces the full flow from tool selection to entity appearing on canvas
 */

import { test, expect } from '@playwright/test';

test.describe('Canvas Entity Creation Debug', () => {
  test('trace text entity creation flow', async ({ page }) => {
    // Collect all console logs
    const consoleLogs: string[] = [];
    page.on('console', msg => {
      const text = msg.text();
      consoleLogs.push(`[${msg.type()}] ${text}`);

      // Log important events in real-time
      if (text.includes('DesignToolEvents') ||
          text.includes('ToolCanvasInteraction') ||
          text.includes('canvas:add') ||
          text.includes('addWidget') ||
          text.includes('removeWidget') ||
          text.includes('syncWidgets') ||
          text.includes('specificSubscribers')) {
        console.log(`[BROWSER] ${text}`);
      }
    });

    // Go to the landing page
    await page.goto('http://localhost:5173');
    await page.waitForLoadState('networkidle');

    // Wait for canvas to be ready
    await page.waitForTimeout(2000);

    // Take screenshot of initial state
    await page.screenshot({ path: 'test-results/01-initial-state.png', fullPage: true });

    // Look for text tool button - check various selectors
    const textToolSelectors = [
      '[data-tool="text"]',
      '[data-testid="text-tool"]',
      'button:has-text("Text")',
      '[aria-label*="text" i]',
      '[title*="text" i]',
    ];

    let textToolFound = false;
    for (const selector of textToolSelectors) {
      const element = page.locator(selector).first();
      if (await element.isVisible().catch(() => false)) {
        console.log(`Found text tool with selector: ${selector}`);
        await element.click();
        textToolFound = true;
        break;
      }
    }

    if (!textToolFound) {
      // Log available buttons for debugging
      const buttons = await page.locator('button').all();
      console.log(`Found ${buttons.length} buttons on page`);
      for (let i = 0; i < Math.min(buttons.length, 20); i++) {
        const text = await buttons[i].textContent().catch(() => '');
        const ariaLabel = await buttons[i].getAttribute('aria-label').catch(() => '');
        const title = await buttons[i].getAttribute('title').catch(() => '');
        console.log(`Button ${i}: text="${text}", aria-label="${ariaLabel}", title="${title}"`);
      }

      // Try to find toolbar
      const toolbar = page.locator('[class*="toolbar" i], [class*="tools" i], [role="toolbar"]').first();
      if (await toolbar.isVisible().catch(() => false)) {
        await toolbar.screenshot({ path: 'test-results/02-toolbar.png' });
      }
    }

    await page.waitForTimeout(500);
    await page.screenshot({ path: 'test-results/03-after-tool-select.png', fullPage: true });

    // Find the canvas area
    const canvasSelectors = [
      '[data-testid="canvas"]',
      '[class*="canvas-surface"]',
      '[class*="CanvasSurface"]',
      '.canvas-container',
      '[data-canvas]',
    ];

    let canvas = null;
    for (const selector of canvasSelectors) {
      const element = page.locator(selector).first();
      if (await element.isVisible().catch(() => false)) {
        console.log(`Found canvas with selector: ${selector}`);
        canvas = element;
        break;
      }
    }

    if (!canvas) {
      // Try to find any large div that could be the canvas
      console.log('Canvas not found by selector, looking for large container...');
      const containers = await page.locator('div').all();
      for (const container of containers) {
        const box = await container.boundingBox().catch(() => null);
        if (box && box.width > 500 && box.height > 400) {
          const className = await container.getAttribute('class').catch(() => '');
          if (className?.toLowerCase().includes('canvas') || className?.toLowerCase().includes('surface')) {
            console.log(`Potential canvas found: ${className} (${box.width}x${box.height})`);
            canvas = container;
            break;
          }
        }
      }
    }

    // Click on the canvas
    if (canvas) {
      const box = await canvas.boundingBox();
      if (box) {
        const clickX = box.x + box.width / 2;
        const clickY = box.y + box.height / 2;
        console.log(`Clicking canvas at (${clickX}, ${clickY})`);

        await page.mouse.click(clickX, clickY);
        await page.waitForTimeout(500);

        // Click again to ensure
        await page.mouse.click(clickX + 50, clickY + 50);
        await page.waitForTimeout(500);
      }
    } else {
      // Just click in the center of the page
      console.log('No canvas found, clicking center of viewport');
      await page.mouse.click(600, 400);
      await page.waitForTimeout(500);
    }

    await page.screenshot({ path: 'test-results/04-after-click.png', fullPage: true });

    // Wait and check for widgets
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'test-results/05-after-wait.png', fullPage: true });

    // Check for any text widgets or entities created
    const widgetSelectors = [
      '[data-widget-type="text"]',
      '[data-entity-type="text"]',
      '[class*="text-widget"]',
      '[class*="TextEntity"]',
      '[class*="text-entity"]',
    ];

    let widgetFound = false;
    for (const selector of widgetSelectors) {
      const count = await page.locator(selector).count();
      if (count > 0) {
        console.log(`Found ${count} widgets with selector: ${selector}`);
        widgetFound = true;
      }
    }

    // Log all console messages related to our issue
    console.log('\n=== Relevant Console Logs ===');
    const relevantLogs = consoleLogs.filter(log =>
      log.includes('DesignToolEvents') ||
      log.includes('ToolCanvasInteraction') ||
      log.includes('canvas:add') ||
      log.includes('Widget') ||
      log.includes('widget') ||
      log.includes('syncWidgets') ||
      log.includes('Subscribers')
    );
    relevantLogs.forEach(log => console.log(log));

    console.log('\n=== All Console Errors ===');
    const errorLogs = consoleLogs.filter(log => log.startsWith('[error]'));
    errorLogs.forEach(log => console.log(log));

    // Final assertion
    if (!widgetFound) {
      console.log('\n=== FAILURE: No widgets found on canvas ===');
      console.log('Full console log count:', consoleLogs.length);
    }
  });

  test('check EventBus subscriptions', async ({ page }) => {
    const consoleLogs: string[] = [];
    page.on('console', msg => {
      consoleLogs.push(msg.text());
    });

    await page.goto('http://localhost:5173');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(3000);

    // Inject code to check EventBus subscriptions
    const subscriptionInfo = await page.evaluate(() => {
      // Try to access EventBus from window or React context
      const win = window as any;

      // Check various places where EventBus might be exposed
      const results: any = {
        found: false,
        sources: [],
      };

      // Check for runtime context
      if (win.__STICKERNEST_RUNTIME__) {
        results.sources.push('__STICKERNEST_RUNTIME__');
        const eventBus = win.__STICKERNEST_RUNTIME__.eventBus;
        if (eventBus) {
          results.found = true;
          results.eventBusId = eventBus.id;
          results.listeners = {};
          if (eventBus.listeners) {
            eventBus.listeners.forEach((handlers: Set<any>, type: string) => {
              results.listeners[type] = handlers.size;
            });
          }
        }
      }

      return results;
    });

    console.log('EventBus subscription info:', JSON.stringify(subscriptionInfo, null, 2));

    // Log messages about subscriptions
    const subLogs = consoleLogs.filter(log =>
      log.includes('Listening') ||
      log.includes('subscribe') ||
      log.includes('EventBus')
    );
    console.log('\n=== Subscription-related logs ===');
    subLogs.forEach(log => console.log(log));
  });
});
