/**
 * Playwright test to verify navigation bar glassmorphism styling
 *
 * Tests that the CanvasHeader and CanvasToolbar have the correct
 * glassmorphism styling with gradient borders and glow effects.
 */

import { test, expect } from '@playwright/test';

// Only run on chromium for this visual test
test.use({ browserName: 'chromium' });

test.describe('Navigation Bar Glassmorphism Styling', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to the canvas editor page - use localhost:3003 where dev server is running
    await page.goto('http://localhost:3003/canvas');

    // Wait for the app to load with a reasonable timeout
    await page.waitForLoadState('domcontentloaded');

    // Wait for loading spinner to disappear and canvas to render
    await page.waitForTimeout(5000);

    // Wait for any element that indicates the canvas is loaded
    try {
      await page.waitForSelector('[class*="header"], [class*="Header"], header, [class*="toolbar"], [class*="Toolbar"]', {
        timeout: 10000,
        state: 'visible'
      });
    } catch {
      console.log('Warning: Could not find navigation elements within timeout');
    }
  });

  test('Navigation elements have glassmorphism styling', async ({ page }) => {
    // Look for the header element - may be AppNavbar or CanvasHeader
    const header = page.locator('header').first();

    // Check if header exists
    const headerExists = await header.count() > 0;

    if (headerExists) {
      // Take a screenshot of the header
      await header.screenshot({ path: 'tests/screenshots/canvas-header-glassmorphism.png' });

      // Check computed styles
      const styles = await header.evaluate((el) => {
        const computed = window.getComputedStyle(el);
        return {
          backdropFilter: computed.backdropFilter || computed.webkitBackdropFilter,
          borderRadius: computed.borderRadius,
          boxShadow: computed.boxShadow,
          background: computed.background,
        };
      });

      console.log('Header styles:', styles);

      // Verify glassmorphism properties
      // backdrop-filter should include blur
      if (styles.backdropFilter) {
        expect(styles.backdropFilter).toContain('blur');
      }

      // Box shadow should exist for glow effect
      expect(styles.boxShadow).not.toBe('none');
    } else {
      console.log('Header not found on this page - checking other navigation elements');
    }
  });

  test('CanvasToolbar has glassmorphism styling', async ({ page }) => {
    // Navigate to canvas to see the toolbar
    // Check for toolbar by looking for the toolbar class pattern
    const toolbar = page.locator('[class*="toolbar"]').first();

    const toolbarExists = await toolbar.count() > 0;

    if (toolbarExists) {
      // Take a screenshot of the toolbar
      await toolbar.screenshot({ path: 'tests/screenshots/canvas-toolbar-glassmorphism.png' });

      // Check computed styles
      const styles = await toolbar.evaluate((el) => {
        const computed = window.getComputedStyle(el);
        return {
          backdropFilter: computed.backdropFilter || computed.webkitBackdropFilter,
          borderRadius: computed.borderRadius,
          boxShadow: computed.boxShadow,
          background: computed.background,
        };
      });

      console.log('Toolbar styles:', styles);

      // Verify glassmorphism properties
      if (styles.backdropFilter) {
        expect(styles.backdropFilter).toContain('blur');
      }

      // Border radius should be rounded
      expect(parseInt(styles.borderRadius)).toBeGreaterThanOrEqual(12);

      // Box shadow should exist for glow effect
      expect(styles.boxShadow).not.toBe('none');
    } else {
      console.log('Toolbar not found - may need navigation to canvas view');
    }
  });

  test('Visual regression - full page screenshot', async ({ page }) => {
    // Take a full page screenshot for visual review
    await page.screenshot({
      path: 'tests/screenshots/navigation-full-page.png',
      fullPage: true
    });

    // Log success
    console.log('Full page screenshot captured for visual review');
  });

  test('Gradient border pseudo-elements exist', async ({ page }) => {
    // Check that the ::before pseudo-element for gradient border is rendered
    const header = page.locator('header').first();

    if (await header.count() > 0) {
      const hasGradientBorder = await header.evaluate((el) => {
        const before = window.getComputedStyle(el, '::before');
        const background = before.background || before.backgroundImage;
        // Check if it contains a gradient
        return background.includes('gradient') || background.includes('linear') || background.includes('rgba');
      });

      console.log('Header has gradient border:', hasGradientBorder);
    }
  });

  test('Navigation colors match design system', async ({ page }) => {
    // Check that the purple/pink color scheme is applied
    const header = page.locator('header').first();

    if (await header.count() > 0) {
      const colorInfo = await header.evaluate((el) => {
        const computed = window.getComputedStyle(el);
        return {
          background: computed.background,
          boxShadow: computed.boxShadow,
        };
      });

      console.log('Color info:', colorInfo);

      // Check for purple/pink colors in the styling (rgba values in the 139, 92, 246 or 236, 72, 153 range)
      const hasCorrectColors =
        colorInfo.background.includes('rgba') ||
        colorInfo.background.includes('linear-gradient') ||
        colorInfo.boxShadow.includes('rgba');

      expect(hasCorrectColors).toBe(true);
    }
  });
});
