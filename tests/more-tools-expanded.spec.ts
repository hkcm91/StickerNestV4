/**
 * Test for expanded More Tools styling
 */

import { test, expect } from '@playwright/test';

test.use({ browserName: 'chromium' });

test('Capture expanded More Tools', async ({ page }) => {
  await page.goto('http://localhost:3003/canvas');
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(4000);

  // Dismiss any modals first
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);

  // Click on "More Tools" to expand
  const moreTools = page.locator('text=More Tools').first();
  if (await moreTools.count() > 0) {
    console.log('Found More Tools button, clicking...');
    await moreTools.click();
    await page.waitForTimeout(1500);

    // Check if it's expanded (should now show "Less")
    const lessButton = page.locator('text=Less').first();
    const isExpanded = await lessButton.count() > 0;
    console.log('Is expanded:', isExpanded);

    // Debug: Get tab navigation info
    const tabInfo = await page.evaluate(() => {
      // Find the expandableContent and then tabNav
      const expandableContent = document.querySelector('[class*="expandableContent"]');
      if (!expandableContent) return { error: 'No expandable content' };

      const tabNav = expandableContent.querySelector('[class*="tabNav"]');
      if (!tabNav) return { error: 'No tabNav found', expandableHTML: expandableContent.innerHTML.substring(0, 500) };

      const navRect = tabNav.getBoundingClientRect();
      const navStyle = window.getComputedStyle(tabNav);

      const tabButtons = Array.from(tabNav.querySelectorAll('button'));
      const tabsInfo = tabButtons.map((btn, i) => {
        const rect = btn.getBoundingClientRect();
        const style = window.getComputedStyle(btn);
        return {
          index: i,
          text: btn.textContent,
          rect: { x: rect.x, y: rect.y, w: rect.width, h: rect.height },
          color: style.color,
          background: style.backgroundColor,
          zIndex: style.zIndex,
        };
      });

      return {
        navRect: { x: navRect.x, y: navRect.y, w: navRect.width, h: navRect.height },
        navBackground: navStyle.backgroundColor,
        navZIndex: navStyle.zIndex,
        tabsInfo
      };
    });
    console.log('Tab info:', JSON.stringify(tabInfo, null, 2));
  }

  await page.screenshot({ path: 'tests/screenshots/more-tools-expanded.png', fullPage: true });
  console.log('Screenshot saved');
});
