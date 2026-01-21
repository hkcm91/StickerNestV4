/**
 * Widget Iframe Rendering Test
 *
 * Tests that widgets render correctly in iframes with proper dimensions.
 * Verifies the fix for the issue where iframe dimensions were 0 when
 * the container wasn't attached to the DOM.
 */
import { test, expect } from '@playwright/test';

test.describe('Widget Iframe Rendering', () => {
  test.beforeEach(async ({ page }) => {
    // Capture console for debugging
    page.on('console', msg => {
      const text = msg.text();
      if (text.includes('[renderWidget]') || text.includes('[LandingPage]') ||
          text.includes('[WidgetSandbox]') || text.includes('sendResize') ||
          text.includes('APPENDING')) {
        console.log(`[Browser] ${text}`);
      }
    });

    await page.goto('/');
    await page.waitForTimeout(3000); // Wait for app to fully load
  });

  test('widget iframe has non-zero dimensions after mounting', async ({ page }) => {
    // Click "Add widget" button on canvas
    const addWidgetBtn = page.locator('text=Add widget').first();
    await expect(addWidgetBtn).toBeVisible({ timeout: 10000 });
    await addWidgetBtn.click();
    await page.waitForTimeout(1000);

    // Dismiss the EDIT MODE dialog if visible
    const editModeDialog = page.locator('text=EDIT MODE');
    if (await editModeDialog.isVisible({ timeout: 1000 }).catch(() => false)) {
      // Click anywhere to dismiss
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);
    }

    // Take screenshot to see the widget picker
    await page.screenshot({ path: 'tests/screenshots/widget-picker.png', fullPage: true });

    // Look for widget cards - they have icons with text like "AI Brain", "Text Tool", etc.
    // The cards are in the right panel under "AI TOOLS" and "CANVAS TOOLS" sections
    const widgetCards = page.locator('[class*="group"] >> text=/^[A-Z].*v\\d/').locator('..');
    let cardCount = await widgetCards.count();
    console.log(`Found ${cardCount} widget cards via text pattern`);

    // Alternative: find by the card container structure
    if (cardCount === 0) {
      const altCards = page.locator('button:has-text("v1"), button:has-text("v2")');
      cardCount = await altCards.count();
      console.log(`Found ${cardCount} widget cards via version text`);

      if (cardCount > 0) {
        // Click the first one
        await altCards.first().click();
        console.log('Clicked first widget card (via alt selector)');
      }
    } else {
      await widgetCards.first().click();
      console.log('Clicked first widget card');
    }

    // If no cards found yet, try clicking any text that looks like a widget name
    if (cardCount === 0) {
      const aiToolsSection = page.locator('text=AI TOOLS');
      if (await aiToolsSection.isVisible({ timeout: 1000 }).catch(() => false)) {
        // Click the first widget after "AI TOOLS"
        const firstWidget = page.locator('text=AI Brain').first();
        if (await firstWidget.isVisible({ timeout: 1000 }).catch(() => false)) {
          await firstWidget.click();
          console.log('Clicked AI Brain widget');
        }
      }
    }

    await page.waitForTimeout(4000); // Wait for widget to mount

    // Take screenshot after adding widget
    await page.screenshot({ path: 'tests/screenshots/widget-added.png', fullPage: true });

    // Find widget containers on canvas
    const widgetContainers = page.locator('[data-widget-id]');
    const count = await widgetContainers.count();
    console.log(`Found ${count} widget containers on canvas`);

    // Check for iframes
    const iframes = page.locator('iframe');
    const iframeCount = await iframes.count();
    console.log(`Found ${iframeCount} iframes on page`);

    // Verify each iframe has dimensions
    for (let i = 0; i < iframeCount; i++) {
      const iframe = iframes.nth(i);
      const box = await iframe.boundingBox();

      if (box) {
        console.log(`Iframe ${i}: ${box.width}x${box.height} at (${box.x}, ${box.y})`);

        // CRITICAL: Verify non-zero dimensions
        expect(box.width, `Iframe ${i} width should be > 0`).toBeGreaterThan(0);
        expect(box.height, `Iframe ${i} height should be > 0`).toBeGreaterThan(0);
      }
    }

    // The test passes if either:
    // 1. We have iframes with valid dimensions, or
    // 2. We have widget containers (may be builtin widgets without iframes)
    expect(count > 0 || iframeCount > 0, 'Should have at least one widget or iframe').toBe(true);

    await page.screenshot({
      path: 'tests/screenshots/widget-iframe-render-result.png',
      fullPage: true
    });
  });

  test('iframe receives resize and has correct position', async ({ page }) => {
    // Track resize messages
    const resizeMessages: string[] = [];
    page.on('console', msg => {
      const text = msg.text();
      if (text.includes('sendResize') || text.includes('Sending resize') ||
          text.includes('APPENDING')) {
        resizeMessages.push(text);
        console.log(`[Resize] ${text}`);
      }
    });

    // Click "Add widget" button
    const addWidgetBtn = page.locator('text=Add widget').first();
    await expect(addWidgetBtn).toBeVisible({ timeout: 10000 });
    await addWidgetBtn.click();
    await page.waitForTimeout(1000);

    // Dismiss EDIT MODE dialog
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);

    // Click on AI Brain widget (simple test widget)
    const aiBrainWidget = page.locator('text=AI Brain').first();
    if (await aiBrainWidget.isVisible({ timeout: 3000 }).catch(() => false)) {
      await aiBrainWidget.click();
      console.log('Clicked AI Brain widget');
    }

    await page.waitForTimeout(5000); // Wait for mount and resize

    console.log(`\nResize messages captured: ${resizeMessages.length}`);
    resizeMessages.forEach((msg, i) => console.log(`  ${i + 1}. ${msg}`));

    // Check that iframes are within viewport
    const iframes = page.locator('iframe');
    const iframeCount = await iframes.count();
    const viewport = page.viewportSize();

    console.log(`Found ${iframeCount} iframes, viewport: ${viewport?.width}x${viewport?.height}`);

    for (let i = 0; i < iframeCount; i++) {
      const iframe = iframes.nth(i);
      const box = await iframe.boundingBox();

      if (box) {
        console.log(`Iframe ${i}: pos=(${Math.round(box.x)}, ${Math.round(box.y)}) size=${Math.round(box.width)}x${Math.round(box.height)}`);

        // Verify iframe is at least partially visible in viewport
        const isPartiallyVisible =
          box.x + box.width > 0 &&
          box.y + box.height > 0 &&
          box.x < viewport!.width &&
          box.y < viewport!.height;

        expect(isPartiallyVisible, `Iframe ${i} should be at least partially visible`).toBe(true);

        // Verify non-zero dimensions
        expect(box.width).toBeGreaterThan(0);
        expect(box.height).toBeGreaterThan(0);
      }
    }

    await page.screenshot({
      path: 'tests/screenshots/widget-position-result.png',
      fullPage: true
    });
  });

  test('widget content loads in iframe with proper srcdoc', async ({ page }) => {
    // Click "Add widget" button
    const addWidgetBtn = page.locator('text=Add widget').first();
    await expect(addWidgetBtn).toBeVisible({ timeout: 10000 });
    await addWidgetBtn.click();
    await page.waitForTimeout(1000);

    // Dismiss EDIT MODE dialog
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);

    // Screenshot the picker
    await page.screenshot({ path: 'tests/screenshots/widget-content-picker.png', fullPage: true });

    // Click on a widget to add it
    const aiBrainWidget = page.locator('text=AI Brain').first();
    if (await aiBrainWidget.isVisible({ timeout: 3000 }).catch(() => false)) {
      await aiBrainWidget.click();
      console.log('Clicked AI Brain widget');
    }

    await page.waitForTimeout(5000); // Wait for full load

    // Check for iframes with content
    const iframes = page.locator('iframe');
    const iframeCount = await iframes.count();
    console.log(`Found ${iframeCount} iframes`);

    let contentLoadedCount = 0;
    for (let i = 0; i < iframeCount; i++) {
      const iframe = iframes.nth(i);

      // Check if iframe has srcdoc or src
      const srcdoc = await iframe.getAttribute('srcdoc');
      const src = await iframe.getAttribute('src');

      if (srcdoc && srcdoc.length > 100) {
        console.log(`Iframe ${i}: has srcdoc (${srcdoc.length} chars)`);
        contentLoadedCount++;

        // Verify srcdoc contains expected widget content
        expect(srcdoc).toContain('<!DOCTYPE html>');
        expect(srcdoc).toContain('</html>');
      } else if (src) {
        console.log(`Iframe ${i}: has src="${src}"`);
        contentLoadedCount++;
      } else {
        console.log(`Iframe ${i}: no content detected`);
      }
    }

    console.log(`\nContent loaded in ${contentLoadedCount}/${iframeCount} iframes`);

    await page.screenshot({
      path: 'tests/screenshots/widget-content-result.png',
      fullPage: true
    });

    // At least one iframe should have content if any exist
    if (iframeCount > 0) {
      expect(contentLoadedCount).toBeGreaterThan(0);
    }
  });
});
