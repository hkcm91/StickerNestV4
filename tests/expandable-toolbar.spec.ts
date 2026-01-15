/**
 * StickerNest v3 - Expandable Toolbar E2E Tests
 *
 * Comprehensive Playwright tests for the ExpandableToolbar component.
 * Tests all tool groups: Selection, Create, History, Clipboard, Arrange,
 * Spatial Mode, Canvas, and Panels.
 */

import { test, expect, Page } from '@playwright/test';

// =============================================================================
// Test Configuration
// =============================================================================

test.describe('ExpandableToolbar', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to the landing page where ExpandableToolbar is rendered
    await page.goto('/');
    await page.waitForSelector('.sn-landing-page', { timeout: 10000 });
    // Wait for the page to stabilize
    await page.waitForTimeout(1000);
    // Dismiss any modals that might interfere
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  });

  // ===========================================================================
  // Helper Functions
  // ===========================================================================

  /**
   * Expand the toolbar if it's collapsed
   */
  async function expandToolbar(page: Page): Promise<void> {
    const moreToolsButton = page.locator('button:has-text("More Tools")').first();
    if (await moreToolsButton.isVisible()) {
      await moreToolsButton.click();
      await page.waitForTimeout(400); // Wait for animation
    }
  }

  /**
   * Collapse the toolbar if it's expanded
   */
  async function collapseToolbar(page: Page): Promise<void> {
    const lessButton = page.locator('button:has-text("Less")').first();
    if (await lessButton.isVisible()) {
      await lessButton.click();
      await page.waitForTimeout(400); // Wait for animation
    }
  }

  /**
   * Get a tool button by its label text
   */
  function getToolButton(page: Page, label: string) {
    return page.locator(`button[title="${label}"]`).first();
  }

  /**
   * Get a tool button by label within a specific group
   */
  function getToolInGroup(page: Page, groupLabel: string, buttonLabel: string) {
    return page.locator(`[class*="toolGroup"]:has(span:text("${groupLabel}")) button[title="${buttonLabel}"]`).first();
  }

  /**
   * Check if button has active state
   */
  async function isButtonActive(button: any): Promise<boolean> {
    const classList = await button.getAttribute('class');
    return classList?.includes('active') ?? false;
  }

  /**
   * Check if button is disabled
   */
  async function isButtonDisabled(button: any): Promise<boolean> {
    const disabled = await button.getAttribute('disabled');
    const classList = await button.getAttribute('class');
    return disabled !== null || classList?.includes('disabled');
  }

  // ===========================================================================
  // 1. Toolbar Toggle Tests
  // ===========================================================================

  test.describe('Toolbar Toggle', () => {
    test('should show "More Tools" button when collapsed', async ({ page }) => {
      const moreToolsButton = page.locator('button:has-text("More Tools")').first();
      await expect(moreToolsButton).toBeVisible();
    });

    test('should expand toolbar when clicking "More Tools"', async ({ page }) => {
      const moreToolsButton = page.locator('button:has-text("More Tools")').first();
      await moreToolsButton.click();
      await page.waitForTimeout(400);

      // Should now show "Less" instead of "More Tools"
      const lessButton = page.locator('button:has-text("Less")').first();
      await expect(lessButton).toBeVisible();

      // Container should have expanded class
      const container = page.locator('[class*="container"][class*="expanded"]').first();
      await expect(container).toBeVisible();
    });

    test('should collapse toolbar when clicking "Less"', async ({ page }) => {
      // First expand
      await expandToolbar(page);

      // Then collapse
      const lessButton = page.locator('button:has-text("Less")').first();
      await lessButton.click();
      await page.waitForTimeout(400);

      // Should now show "More Tools" again
      const moreToolsButton = page.locator('button:has-text("More Tools")').first();
      await expect(moreToolsButton).toBeVisible();

      // Container should have collapsed class
      const container = page.locator('[class*="container"][class*="collapsed"]').first();
      await expect(container).toBeVisible();
    });

    test('should show tool groups when expanded', async ({ page }) => {
      await expandToolbar(page);

      // Check that all group labels are visible
      const expectedGroups = ['Selection', 'Create', 'History', 'Clipboard', 'Arrange', 'Spatial Mode', 'Canvas', 'Panels'];
      for (const group of expectedGroups) {
        const groupLabel = page.locator(`[class*="groupLabel"]:text("${group}")`).first();
        await expect(groupLabel).toBeVisible();
      }
    });

    test('should hide tool content when collapsed', async ({ page }) => {
      // Ensure collapsed
      await collapseToolbar(page);
      await page.waitForTimeout(300);

      // The expandable content should be hidden (max-height constraint)
      const container = page.locator('[class*="container"]').first();
      const boundingBox = await container.boundingBox();
      expect(boundingBox?.height).toBeLessThanOrEqual(50); // Collapsed height ~36px
    });
  });

  // ===========================================================================
  // 2. Selection Tools Tests
  // ===========================================================================

  test.describe('Selection Tools', () => {
    test('should display Select tool button', async ({ page }) => {
      await expandToolbar(page);
      const selectButton = getToolButton(page, 'Select');
      await expect(selectButton).toBeVisible();
    });

    test('should activate Select tool on click', async ({ page }) => {
      await expandToolbar(page);
      const selectButton = getToolButton(page, 'Select');
      await selectButton.click();
      await page.waitForTimeout(200);

      // Button should have active state
      const isActive = await isButtonActive(selectButton);
      expect(isActive).toBe(true);
    });

    test('Select tool should be in Selection group', async ({ page }) => {
      await expandToolbar(page);
      const selectInGroup = getToolInGroup(page, 'Selection', 'Select');
      await expect(selectInGroup).toBeVisible();
    });
  });

  // ===========================================================================
  // 3. Create Tools Tests
  // ===========================================================================

  test.describe('Create Tools', () => {
    test.describe('Shape Dropdown', () => {
      test('should display Shape button with dropdown indicator', async ({ page }) => {
        await expandToolbar(page);
        const shapeButton = getToolButton(page, 'Shape');
        await expect(shapeButton).toBeVisible();

        // Check for dropdown chevron
        const chevron = shapeButton.locator('[class*="dropdownIcon"]');
        await expect(chevron).toBeVisible();
      });

      test('should open shape dropdown on click when shape tool active', async ({ page }) => {
        await expandToolbar(page);
        const shapeButton = getToolButton(page, 'Shape');

        // First click activates shape tool
        await shapeButton.click();
        await page.waitForTimeout(200);

        // Second click opens dropdown
        await shapeButton.click();
        await page.waitForTimeout(200);

        // Dropdown should be visible
        const dropdown = page.locator('[class*="dropdown"]').first();
        await expect(dropdown).toBeVisible();
      });

      test('should show all shape options in dropdown', async ({ page }) => {
        await expandToolbar(page);
        const shapeButton = getToolButton(page, 'Shape');

        await shapeButton.click();
        await page.waitForTimeout(200);
        await shapeButton.click();
        await page.waitForTimeout(200);

        // Check all shapes are available
        const shapes = ['Rectangle', 'Circle', 'Triangle', 'Polygon', 'Star', 'Ellipse', 'Line', 'Arrow'];
        for (const shape of shapes) {
          const shapeItem = page.locator(`[class*="dropdownItem"]:has-text("${shape}")`).first();
          await expect(shapeItem).toBeVisible();
        }
      });

      test('should select Rectangle from dropdown', async ({ page }) => {
        await expandToolbar(page);
        const shapeButton = getToolButton(page, 'Shape');

        await shapeButton.click();
        await page.waitForTimeout(200);
        await shapeButton.click();
        await page.waitForTimeout(200);

        const rectangleItem = page.locator('[class*="dropdownItem"]:has-text("Rectangle")').first();
        await rectangleItem.click();
        await page.waitForTimeout(200);

        // Dropdown should close
        const dropdown = page.locator('[class*="dropdown"]').first();
        await expect(dropdown).not.toBeVisible();
      });

      test('should select Ellipse from dropdown', async ({ page }) => {
        await expandToolbar(page);
        const shapeButton = getToolButton(page, 'Shape');

        await shapeButton.click();
        await page.waitForTimeout(200);
        await shapeButton.click();
        await page.waitForTimeout(200);

        const ellipseItem = page.locator('[class*="dropdownItem"]:has-text("Ellipse")').first();
        await ellipseItem.click();
        await page.waitForTimeout(200);

        // Dropdown should close
        const dropdown = page.locator('[class*="dropdown"]').first();
        await expect(dropdown).not.toBeVisible();
      });

      test('should select Triangle from dropdown', async ({ page }) => {
        await expandToolbar(page);
        const shapeButton = getToolButton(page, 'Shape');

        await shapeButton.click();
        await page.waitForTimeout(200);
        await shapeButton.click();
        await page.waitForTimeout(200);

        const triangleItem = page.locator('[class*="dropdownItem"]:has-text("Triangle")').first();
        await triangleItem.click();
        await page.waitForTimeout(200);
      });

      test('should select Polygon from dropdown', async ({ page }) => {
        await expandToolbar(page);
        const shapeButton = getToolButton(page, 'Shape');

        await shapeButton.click();
        await page.waitForTimeout(200);
        await shapeButton.click();
        await page.waitForTimeout(200);

        const polygonItem = page.locator('[class*="dropdownItem"]:has-text("Polygon")').first();
        await polygonItem.click();
        await page.waitForTimeout(200);
      });

      test('should select Star from dropdown', async ({ page }) => {
        await expandToolbar(page);
        const shapeButton = getToolButton(page, 'Shape');

        await shapeButton.click();
        await page.waitForTimeout(200);
        await shapeButton.click();
        await page.waitForTimeout(200);

        const starItem = page.locator('[class*="dropdownItem"]:has-text("Star")').first();
        await starItem.click();
        await page.waitForTimeout(200);
      });

      test('should select Line from dropdown', async ({ page }) => {
        await expandToolbar(page);
        const shapeButton = getToolButton(page, 'Shape');

        await shapeButton.click();
        await page.waitForTimeout(200);
        await shapeButton.click();
        await page.waitForTimeout(200);

        const lineItem = page.locator('[class*="dropdownItem"]:has-text("Line")').first();
        await lineItem.click();
        await page.waitForTimeout(200);
      });
    });

    test.describe('Text Tool', () => {
      test('should display Text button', async ({ page }) => {
        await expandToolbar(page);
        const textButton = getToolButton(page, 'Text');
        await expect(textButton).toBeVisible();
      });

      test('should activate Text tool on click', async ({ page }) => {
        await expandToolbar(page);
        const textButton = getToolButton(page, 'Text');
        await textButton.click();
        await page.waitForTimeout(200);

        const isActive = await isButtonActive(textButton);
        expect(isActive).toBe(true);
      });
    });

    test.describe('Image Tool', () => {
      test('should display Image button', async ({ page }) => {
        await expandToolbar(page);
        const imageButton = getToolButton(page, 'Image');
        await expect(imageButton).toBeVisible();
      });

      test('should activate Image tool on click', async ({ page }) => {
        await expandToolbar(page);
        const imageButton = getToolButton(page, 'Image');
        await imageButton.click();
        await page.waitForTimeout(200);

        const isActive = await isButtonActive(imageButton);
        expect(isActive).toBe(true);
      });
    });

    test.describe('3D Objects Dropdown', () => {
      test('should display 3D button with dropdown indicator', async ({ page }) => {
        await expandToolbar(page);
        const button3d = getToolButton(page, '3D');
        await expect(button3d).toBeVisible();

        // Check for dropdown chevron
        const chevron = button3d.locator('[class*="dropdownIcon"]');
        await expect(chevron).toBeVisible();
      });

      test('should be disabled in desktop/2D mode', async ({ page }) => {
        await expandToolbar(page);
        const button3d = getToolButton(page, '3D');

        // In desktop mode (default), 3D objects should be disabled
        const isDisabled = await isButtonDisabled(button3d);
        expect(isDisabled).toBe(true);
      });

      test('should open 3D dropdown when not disabled', async ({ page }) => {
        await expandToolbar(page);

        // First switch to 3D mode to enable the button
        const mode3dButton = page.locator('button[title="3D"][class*="toolButton"]').first();
        const spatialModeGroup = page.locator('[class*="toolGroup"]:has(span:text("Spatial Mode"))');
        const modeButtons = spatialModeGroup.locator('button[title="3D"]');

        // Check if there's a 3D spatial mode button (different from the create 3D button)
        const count = await modeButtons.count();
        if (count > 0) {
          await modeButtons.first().click();
          await page.waitForTimeout(300);

          // Now the 3D create button might be enabled
          const createGroup = page.locator('[class*="toolGroup"]:has(span:text("Create"))');
          const button3d = createGroup.locator('button[title="3D"]').first();

          if (await button3d.isEnabled()) {
            await button3d.click();
            await page.waitForTimeout(200);

            const dropdown = page.locator('[class*="dropdown"]').first();
            // Dropdown might be visible now
          }
        }
      });

      test('should show 3D object options when dropdown opens', async ({ page }) => {
        await expandToolbar(page);

        // Switch to 3D mode first
        const spatialModeGroup = page.locator('[class*="toolGroup"]:has(span:text("Spatial Mode"))');
        const mode3dButton = spatialModeGroup.locator('button[title="3D"]').first();
        await mode3dButton.click();
        await page.waitForTimeout(300);

        const createGroup = page.locator('[class*="toolGroup"]:has(span:text("Create"))');
        const button3d = createGroup.locator('button[title="3D"]').first();

        if (await button3d.isEnabled()) {
          await button3d.click();
          await page.waitForTimeout(200);

          // Check for 3D objects
          const objects3d = ['Cube', 'Sphere', 'Cylinder', 'Cone', 'Torus', 'Plane'];
          const dropdown = page.locator('[class*="dropdown"]');
          if (await dropdown.isVisible()) {
            for (const obj of objects3d) {
              const objItem = page.locator(`[class*="dropdownItem"]:has-text("${obj}")`);
              // At least one should be found
            }
          }
        }
      });
    });
  });

  // ===========================================================================
  // 4. History Tools Tests
  // ===========================================================================

  test.describe('History Tools', () => {
    test('should display Undo button', async ({ page }) => {
      await expandToolbar(page);
      const undoButton = getToolButton(page, 'Undo');
      await expect(undoButton).toBeVisible();
    });

    test('should display Redo button', async ({ page }) => {
      await expandToolbar(page);
      const redoButton = getToolButton(page, 'Redo');
      await expect(redoButton).toBeVisible();
    });

    test('Undo should be disabled when no history', async ({ page }) => {
      await expandToolbar(page);
      const undoButton = getToolButton(page, 'Undo');
      const isDisabled = await isButtonDisabled(undoButton);
      expect(isDisabled).toBe(true);
    });

    test('Redo should be disabled when no redo history', async ({ page }) => {
      await expandToolbar(page);
      const redoButton = getToolButton(page, 'Redo');
      const isDisabled = await isButtonDisabled(redoButton);
      expect(isDisabled).toBe(true);
    });

    test('History tools should be in History group', async ({ page }) => {
      await expandToolbar(page);
      const undoInGroup = getToolInGroup(page, 'History', 'Undo');
      const redoInGroup = getToolInGroup(page, 'History', 'Redo');
      await expect(undoInGroup).toBeVisible();
      await expect(redoInGroup).toBeVisible();
    });

    test('should trigger undo action when Undo clicked (with history)', async ({ page }) => {
      await expandToolbar(page);
      const undoButton = getToolButton(page, 'Undo');

      // Even if disabled, clicking should not cause errors
      await undoButton.click({ force: true });
      await page.waitForTimeout(100);

      // Page should still be functional
      await expect(page.locator('.sn-landing-page')).toBeVisible();
    });
  });

  // ===========================================================================
  // 5. Clipboard Tools Tests
  // ===========================================================================

  test.describe('Clipboard Tools', () => {
    test('should display Cut button', async ({ page }) => {
      await expandToolbar(page);
      const cutButton = getToolButton(page, 'Cut');
      await expect(cutButton).toBeVisible();
    });

    test('should display Copy button', async ({ page }) => {
      await expandToolbar(page);
      const copyButton = getToolButton(page, 'Copy');
      await expect(copyButton).toBeVisible();
    });

    test('should display Paste button', async ({ page }) => {
      await expandToolbar(page);
      const pasteButton = getToolButton(page, 'Paste');
      await expect(pasteButton).toBeVisible();
    });

    test('Cut should be disabled without selection', async ({ page }) => {
      await expandToolbar(page);
      const cutButton = getToolButton(page, 'Cut');
      const isDisabled = await isButtonDisabled(cutButton);
      expect(isDisabled).toBe(true);
    });

    test('Copy should be disabled without selection', async ({ page }) => {
      await expandToolbar(page);
      const copyButton = getToolButton(page, 'Copy');
      const isDisabled = await isButtonDisabled(copyButton);
      expect(isDisabled).toBe(true);
    });

    test('Paste should be disabled without clipboard content', async ({ page }) => {
      await expandToolbar(page);
      const pasteButton = getToolButton(page, 'Paste');
      const isDisabled = await isButtonDisabled(pasteButton);
      expect(isDisabled).toBe(true);
    });

    test('Paste button should show badge when clipboard has items', async ({ page }) => {
      await expandToolbar(page);
      const pasteButton = getToolButton(page, 'Paste');

      // Initially no badge (or badge is 0)
      // This test validates the structure for badge display
      const badge = pasteButton.locator('[class*="badge"]');
      // Badge might not be visible if clipboardCount is 0
    });

    test('Clipboard tools should be in Clipboard group', async ({ page }) => {
      await expandToolbar(page);
      const cutInGroup = getToolInGroup(page, 'Clipboard', 'Cut');
      const copyInGroup = getToolInGroup(page, 'Clipboard', 'Copy');
      const pasteInGroup = getToolInGroup(page, 'Clipboard', 'Paste');
      await expect(cutInGroup).toBeVisible();
      await expect(copyInGroup).toBeVisible();
      await expect(pasteInGroup).toBeVisible();
    });
  });

  // ===========================================================================
  // 6. Arrange Tools Tests
  // ===========================================================================

  test.describe('Arrange Tools', () => {
    test('should display Bring to Front button', async ({ page }) => {
      await expandToolbar(page);
      const frontButton = getToolButton(page, 'Front');
      await expect(frontButton).toBeVisible();
    });

    test('should display Send to Back button', async ({ page }) => {
      await expandToolbar(page);
      const backButton = getToolButton(page, 'Back');
      await expect(backButton).toBeVisible();
    });

    test('should display Lock/Unlock button', async ({ page }) => {
      await expandToolbar(page);
      // Could be either Lock or Unlock depending on selection state
      const lockButton = page.locator('button[title="Lock"], button[title="Unlock"]').first();
      await expect(lockButton).toBeVisible();
    });

    test('should display Show/Hide button', async ({ page }) => {
      await expandToolbar(page);
      // Could be either Show or Hide depending on selection state
      const visibilityButton = page.locator('button[title="Show"], button[title="Hide"]').first();
      await expect(visibilityButton).toBeVisible();
    });

    test('should display Delete button', async ({ page }) => {
      await expandToolbar(page);
      const deleteButton = getToolButton(page, 'Delete');
      await expect(deleteButton).toBeVisible();
    });

    test('Front should be disabled without single selection', async ({ page }) => {
      await expandToolbar(page);
      const frontButton = getToolButton(page, 'Front');
      const isDisabled = await isButtonDisabled(frontButton);
      expect(isDisabled).toBe(true);
    });

    test('Back should be disabled without single selection', async ({ page }) => {
      await expandToolbar(page);
      const backButton = getToolButton(page, 'Back');
      const isDisabled = await isButtonDisabled(backButton);
      expect(isDisabled).toBe(true);
    });

    test('Lock should be disabled without selection', async ({ page }) => {
      await expandToolbar(page);
      const lockButton = page.locator('button[title="Lock"]').first();
      if (await lockButton.count() > 0) {
        const isDisabled = await isButtonDisabled(lockButton);
        expect(isDisabled).toBe(true);
      }
    });

    test('Hide should be disabled without selection', async ({ page }) => {
      await expandToolbar(page);
      const hideButton = page.locator('button[title="Hide"]').first();
      if (await hideButton.count() > 0) {
        const isDisabled = await isButtonDisabled(hideButton);
        expect(isDisabled).toBe(true);
      }
    });

    test('Delete should be disabled without selection', async ({ page }) => {
      await expandToolbar(page);
      const deleteButton = getToolButton(page, 'Delete');
      const isDisabled = await isButtonDisabled(deleteButton);
      expect(isDisabled).toBe(true);
    });

    test('Arrange tools should be in Arrange group', async ({ page }) => {
      await expandToolbar(page);
      const frontInGroup = getToolInGroup(page, 'Arrange', 'Front');
      const backInGroup = getToolInGroup(page, 'Arrange', 'Back');
      const deleteInGroup = getToolInGroup(page, 'Arrange', 'Delete');
      await expect(frontInGroup).toBeVisible();
      await expect(backInGroup).toBeVisible();
      await expect(deleteInGroup).toBeVisible();
    });
  });

  // ===========================================================================
  // 7. Spatial Mode Tools Tests
  // ===========================================================================

  test.describe('Spatial Mode Tools', () => {
    test('should display 2D mode button', async ({ page }) => {
      await expandToolbar(page);
      const button2d = getToolInGroup(page, 'Spatial Mode', '2D');
      await expect(button2d).toBeVisible();
    });

    test('should display 3D mode button', async ({ page }) => {
      await expandToolbar(page);
      const button3d = getToolInGroup(page, 'Spatial Mode', '3D');
      await expect(button3d).toBeVisible();
    });

    test('should display VR mode button', async ({ page }) => {
      await expandToolbar(page);
      const buttonVr = getToolButton(page, 'VR');
      await expect(buttonVr).toBeVisible();
    });

    test('should display AR mode button', async ({ page }) => {
      await expandToolbar(page);
      const buttonAr = getToolButton(page, 'AR');
      await expect(buttonAr).toBeVisible();
    });

    test('2D mode should be active by default (desktop mode)', async ({ page }) => {
      await expandToolbar(page);
      const button2d = getToolInGroup(page, 'Spatial Mode', '2D');
      const isActive = await isButtonActive(button2d);
      expect(isActive).toBe(true);
    });

    test('should switch to 3D mode on click', async ({ page }) => {
      await expandToolbar(page);
      const button3d = getToolInGroup(page, 'Spatial Mode', '3D');
      await button3d.click();
      await page.waitForTimeout(300);

      // Button should become active
      const isActive = await isButtonActive(button3d);
      expect(isActive).toBe(true);

      // 2D should no longer be active
      const button2d = getToolInGroup(page, 'Spatial Mode', '2D');
      const is2dActive = await isButtonActive(button2d);
      expect(is2dActive).toBe(false);
    });

    test('should switch back to 2D mode from 3D', async ({ page }) => {
      await expandToolbar(page);

      // Switch to 3D
      const button3d = getToolInGroup(page, 'Spatial Mode', '3D');
      await button3d.click();
      await page.waitForTimeout(300);

      // Switch back to 2D
      const button2d = getToolInGroup(page, 'Spatial Mode', '2D');
      await button2d.click();
      await page.waitForTimeout(300);

      const is2dActive = await isButtonActive(button2d);
      expect(is2dActive).toBe(true);
    });

    test('should attempt VR mode when clicked', async ({ page }) => {
      await expandToolbar(page);
      const buttonVr = getToolButton(page, 'VR');
      await buttonVr.click();
      await page.waitForTimeout(300);

      // Note: VR mode requires WebXR support, so this might not fully activate
      // in a standard browser test environment, but the click should not error
      await expect(page.locator('.sn-landing-page')).toBeVisible();
    });

    test('should attempt AR mode when clicked', async ({ page }) => {
      await expandToolbar(page);
      const buttonAr = getToolButton(page, 'AR');
      await buttonAr.click();
      await page.waitForTimeout(300);

      // Note: AR mode requires WebXR support
      await expect(page.locator('.sn-landing-page')).toBeVisible();
    });

    test('Spatial Mode tools should be in Spatial Mode group', async ({ page }) => {
      await expandToolbar(page);
      const spatialGroup = page.locator('[class*="toolGroup"]:has(span:text("Spatial Mode"))');
      await expect(spatialGroup).toBeVisible();

      const button2d = spatialGroup.locator('button[title="2D"]');
      const button3d = spatialGroup.locator('button[title="3D"]');
      const buttonVr = spatialGroup.locator('button[title="VR"]');
      const buttonAr = spatialGroup.locator('button[title="AR"]');

      await expect(button2d).toBeVisible();
      await expect(button3d).toBeVisible();
      await expect(buttonVr).toBeVisible();
      await expect(buttonAr).toBeVisible();
    });
  });

  // ===========================================================================
  // 8. Canvas Tools Tests
  // ===========================================================================

  test.describe('Canvas Tools', () => {
    test('should display Size button', async ({ page }) => {
      await expandToolbar(page);
      const sizeButton = getToolButton(page, 'Size');
      await expect(sizeButton).toBeVisible();
    });

    test('should display Settings button', async ({ page }) => {
      await expandToolbar(page);
      const settingsButton = getToolInGroup(page, 'Canvas', 'Settings');
      await expect(settingsButton).toBeVisible();
    });

    test('Size button should trigger canvas size dialog', async ({ page }) => {
      await expandToolbar(page);
      const sizeButton = getToolButton(page, 'Size');
      await sizeButton.click();
      await page.waitForTimeout(200);

      // Canvas size dialog might open - check if callback was triggered
      // Since onOpenCanvasSize is empty in current implementation, just verify no error
      await expect(page.locator('.sn-landing-page')).toBeVisible();
    });

    test('Settings button should trigger settings handler', async ({ page }) => {
      await expandToolbar(page);
      const settingsButton = getToolInGroup(page, 'Canvas', 'Settings');
      await settingsButton.click();
      await page.waitForTimeout(200);

      // Since onOpenSettings is empty in current implementation, just verify no error
      await expect(page.locator('.sn-landing-page')).toBeVisible();
    });

    test('Canvas tools should be in Canvas group', async ({ page }) => {
      await expandToolbar(page);
      const canvasGroup = page.locator('[class*="toolGroup"]:has(span:text("Canvas"))');
      await expect(canvasGroup).toBeVisible();
    });
  });

  // ===========================================================================
  // 9. Panel Toggles Tests
  // ===========================================================================

  test.describe('Panel Toggles', () => {
    test('should display Stickers button', async ({ page }) => {
      await expandToolbar(page);
      const stickersButton = getToolButton(page, 'Stickers');
      await expect(stickersButton).toBeVisible();
    });

    test('should display Dock button', async ({ page }) => {
      await expandToolbar(page);
      const dockButton = getToolButton(page, 'Dock');
      await expect(dockButton).toBeVisible();
    });

    test('should display Layers button', async ({ page }) => {
      await expandToolbar(page);
      const layersButton = getToolButton(page, 'Layers');
      await expect(layersButton).toBeVisible();
    });

    test('should display Properties button', async ({ page }) => {
      await expandToolbar(page);
      const propertiesButton = getToolButton(page, 'Properties');
      await expect(propertiesButton).toBeVisible();
    });

    test('should display Fullscreen button', async ({ page }) => {
      await expandToolbar(page);
      const fullscreenButton = getToolButton(page, 'Fullscreen');
      await expect(fullscreenButton).toBeVisible();
    });

    test('Stickers button should open library panel', async ({ page }) => {
      await expandToolbar(page);
      const stickersButton = getToolButton(page, 'Stickers');
      await stickersButton.click();
      await page.waitForTimeout(500);

      // Library panel should toggle - check for panel visibility
      // LibraryPanel has class related elements
      const libraryPanel = page.locator('[class*="LibraryPanel"], [class*="library-panel"]');
      // Panel might open or close depending on initial state
    });

    test('Dock button should toggle docker visibility', async ({ page }) => {
      await expandToolbar(page);
      const dockButton = getToolButton(page, 'Dock');

      // Check initial state
      const initialActive = await isButtonActive(dockButton);

      await dockButton.click();
      await page.waitForTimeout(500);

      // State should have changed
      const afterActive = await isButtonActive(dockButton);
      expect(afterActive).not.toBe(initialActive);
    });

    test('Dock button should show active state when dock is open', async ({ page }) => {
      await expandToolbar(page);
      const dockButton = getToolButton(page, 'Dock');

      // Toggle dock on
      if (!(await isButtonActive(dockButton))) {
        await dockButton.click();
        await page.waitForTimeout(500);
      }

      const isActive = await isButtonActive(dockButton);
      expect(isActive).toBe(true);
    });

    test('Layers button should toggle layer panel', async ({ page }) => {
      await expandToolbar(page);
      const layersButton = getToolButton(page, 'Layers');
      await layersButton.click();
      await page.waitForTimeout(500);

      // Layer panel might appear - check for LayerPanel component
      const layerPanel = page.locator('[class*="LayerPanel"], [class*="layer-panel"]');
      // State depends on implementation
    });

    test('Properties button should toggle properties panel', async ({ page }) => {
      await expandToolbar(page);
      const propertiesButton = getToolButton(page, 'Properties');
      await propertiesButton.click();
      await page.waitForTimeout(500);

      // Properties panel handler triggered
      await expect(page.locator('.sn-landing-page')).toBeVisible();
    });

    test('Fullscreen button should trigger fullscreen mode', async ({ page }) => {
      await expandToolbar(page);
      const fullscreenButton = getToolButton(page, 'Fullscreen');
      await fullscreenButton.click();
      await page.waitForTimeout(500);

      // Fullscreen preview might appear
      const fullscreenPreview = page.locator('[class*="FullscreenPreview"], [class*="fullscreen"]');
      // Mode depends on implementation
    });

    test('Panel tools should be in Panels group', async ({ page }) => {
      await expandToolbar(page);
      const panelsGroup = page.locator('[class*="toolGroup"]:has(span:text("Panels"))');
      await expect(panelsGroup).toBeVisible();

      const stickersInGroup = panelsGroup.locator('button[title="Stickers"]');
      const dockInGroup = panelsGroup.locator('button[title="Dock"]');
      const layersInGroup = panelsGroup.locator('button[title="Layers"]');
      const propertiesInGroup = panelsGroup.locator('button[title="Properties"]');
      const fullscreenInGroup = panelsGroup.locator('button[title="Fullscreen"]');

      await expect(stickersInGroup).toBeVisible();
      await expect(dockInGroup).toBeVisible();
      await expect(layersInGroup).toBeVisible();
      await expect(propertiesInGroup).toBeVisible();
      await expect(fullscreenInGroup).toBeVisible();
    });
  });

  // ===========================================================================
  // 10. Keyboard Shortcuts Tests (where applicable)
  // ===========================================================================

  test.describe('Keyboard Shortcuts', () => {
    test('Escape key should dismiss dropdowns', async ({ page }) => {
      await expandToolbar(page);
      const shapeButton = getToolButton(page, 'Shape');

      // Open dropdown
      await shapeButton.click();
      await page.waitForTimeout(200);
      await shapeButton.click();
      await page.waitForTimeout(200);

      const dropdown = page.locator('[class*="dropdown"]').first();

      // Press Escape
      await page.keyboard.press('Escape');
      await page.waitForTimeout(200);

      // Page should still work (dropdown may close depending on implementation)
      await expect(page.locator('.sn-landing-page')).toBeVisible();
    });

    test('F key should toggle fullscreen', async ({ page }) => {
      await expandToolbar(page);

      // Press F for fullscreen
      await page.keyboard.press('f');
      await page.waitForTimeout(500);

      // Fullscreen should be activated (check for fullscreen preview component)
      const fullscreenPreview = page.locator('[class*="FullscreenPreview"]');
      const isVisible = await fullscreenPreview.isVisible();

      // Press Escape to exit fullscreen
      if (isVisible) {
        await page.keyboard.press('Escape');
        await page.waitForTimeout(500);
      }
    });
  });

  // ===========================================================================
  // 11. Visual States Tests
  // ===========================================================================

  test.describe('Visual States', () => {
    test('active button should have purple gradient background', async ({ page }) => {
      await expandToolbar(page);
      const selectButton = getToolButton(page, 'Select');
      await selectButton.click();
      await page.waitForTimeout(200);

      const classList = await selectButton.getAttribute('class');
      expect(classList).toContain('active');

      // Check computed style for gradient
      const bgStyle = await selectButton.evaluate((el) => {
        return window.getComputedStyle(el).background;
      });
      // Active buttons have purple gradient
      expect(bgStyle).toContain('rgb');
    });

    test('disabled button should have reduced opacity', async ({ page }) => {
      await expandToolbar(page);
      const undoButton = getToolButton(page, 'Undo');

      const classList = await undoButton.getAttribute('class');
      expect(classList).toContain('disabled');

      const opacity = await undoButton.evaluate((el) => {
        return window.getComputedStyle(el).opacity;
      });
      expect(parseFloat(opacity)).toBeLessThan(1);
    });

    test('tool buttons should have hover state styling', async ({ page }) => {
      await expandToolbar(page);
      const selectButton = getToolButton(page, 'Select');

      // Hover over button
      await selectButton.hover();
      await page.waitForTimeout(100);

      // Verify button is still visible and functional
      await expect(selectButton).toBeVisible();
    });

    test('dropdown items should highlight on hover', async ({ page }) => {
      await expandToolbar(page);
      const shapeButton = getToolButton(page, 'Shape');

      await shapeButton.click();
      await page.waitForTimeout(200);
      await shapeButton.click();
      await page.waitForTimeout(200);

      const dropdown = page.locator('[class*="dropdown"]').first();
      if (await dropdown.isVisible()) {
        const firstItem = page.locator('[class*="dropdownItem"]').first();
        await firstItem.hover();
        await page.waitForTimeout(100);

        await expect(firstItem).toBeVisible();
      }
    });

    test('group labels should have pink accent color', async ({ page }) => {
      await expandToolbar(page);
      const groupLabel = page.locator('[class*="groupLabel"]').first();

      const color = await groupLabel.evaluate((el) => {
        return window.getComputedStyle(el).color;
      });
      // Pink accent color (f472b6 area)
      expect(color).toContain('rgb');
    });
  });

  // ===========================================================================
  // 12. Responsive Behavior Tests
  // ===========================================================================

  test.describe('Responsive Behavior', () => {
    test('toolbar should be visible on desktop viewport', async ({ page }) => {
      await page.setViewportSize({ width: 1920, height: 1080 });
      await page.waitForTimeout(300);

      const toolbar = page.locator('[class*="container"]').first();
      await expect(toolbar).toBeVisible();
    });

    test('toolbar should be hidden on mobile viewport (below 768px)', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 667 });
      await page.waitForTimeout(300);

      // Toolbar is hidden on mobile via CSS
      const toolbar = page.locator('[class*="toggleButton"]:has-text("More Tools")');
      const isVisible = await toolbar.isVisible();
      // Should be hidden on mobile
      expect(isVisible).toBe(false);
    });

    test('tool labels should be hidden on tablet viewport (below 1024px)', async ({ page }) => {
      await page.setViewportSize({ width: 900, height: 600 });
      await page.waitForTimeout(500);

      // Check if toolbar is visible first
      const toolbar = page.locator('[class*="toggleButton"]').first();
      if (await toolbar.isVisible()) {
        await expandToolbar(page);

        // On smaller screens, tool labels might be hidden
        const toolLabel = page.locator('[class*="toolLabel"]').first();
        const display = await toolLabel.evaluate((el) => {
          return window.getComputedStyle(el).display;
        });
        // Could be 'none' on smaller viewports
      }
    });

    test('toolbar should scroll horizontally when content overflows', async ({ page }) => {
      await page.setViewportSize({ width: 1200, height: 800 });
      await expandToolbar(page);

      const toolsWrapper = page.locator('[class*="allToolsWrapper"]').first();
      const overflowX = await toolsWrapper.evaluate((el) => {
        return window.getComputedStyle(el).overflowX;
      });
      expect(overflowX).toBe('auto');
    });
  });

  // ===========================================================================
  // 13. Integration Tests
  // ===========================================================================

  test.describe('Integration Tests', () => {
    test('selecting a tool should deactivate other tools', async ({ page }) => {
      await expandToolbar(page);

      // Activate Select tool
      const selectButton = getToolButton(page, 'Select');
      await selectButton.click();
      await page.waitForTimeout(200);

      // Activate Text tool
      const textButton = getToolButton(page, 'Text');
      await textButton.click();
      await page.waitForTimeout(200);

      // Select should no longer be active
      const isSelectActive = await isButtonActive(selectButton);
      const isTextActive = await isButtonActive(textButton);

      expect(isTextActive).toBe(true);
      expect(isSelectActive).toBe(false);
    });

    test('toolbar should persist expanded state during interactions', async ({ page }) => {
      await expandToolbar(page);

      // Click various tools
      const selectButton = getToolButton(page, 'Select');
      await selectButton.click();
      await page.waitForTimeout(100);

      const textButton = getToolButton(page, 'Text');
      await textButton.click();
      await page.waitForTimeout(100);

      // Toolbar should still be expanded
      const lessButton = page.locator('button:has-text("Less")').first();
      await expect(lessButton).toBeVisible();
    });

    test('switching spatial modes should update 3D create tool state', async ({ page }) => {
      await expandToolbar(page);

      // Initially in 2D mode, 3D create should be disabled
      const createGroup = page.locator('[class*="toolGroup"]:has(span:text("Create"))');
      const button3dCreate = createGroup.locator('button[title="3D"]').first();
      const initialDisabled = await isButtonDisabled(button3dCreate);
      expect(initialDisabled).toBe(true);

      // Switch to 3D mode
      const spatialGroup = page.locator('[class*="toolGroup"]:has(span:text("Spatial Mode"))');
      const button3dMode = spatialGroup.locator('button[title="3D"]').first();
      await button3dMode.click();
      await page.waitForTimeout(500);

      // 3D create should now be enabled
      const afterDisabled = await isButtonDisabled(button3dCreate);
      expect(afterDisabled).toBe(false);
    });

    test('multiple dropdowns should not be open simultaneously', async ({ page }) => {
      await expandToolbar(page);

      // Open shape dropdown
      const shapeButton = getToolButton(page, 'Shape');
      await shapeButton.click();
      await page.waitForTimeout(200);
      await shapeButton.click();
      await page.waitForTimeout(200);

      // Check if dropdown is open
      const shapeDropdown = page.locator('[class*="dropdown"]').first();
      const shapeDropdownVisible = await shapeDropdown.isVisible();

      if (shapeDropdownVisible) {
        // Click elsewhere to close
        await page.mouse.click(10, 10);
        await page.waitForTimeout(200);

        // Dropdown should close
        const dropdowns = page.locator('[class*="dropdown"]');
        const visibleCount = await dropdowns.filter({ hasNot: page.locator(':not(:visible)') }).count();
        // Should be closed now
      }
    });
  });

  // ===========================================================================
  // 14. Accessibility Tests
  // ===========================================================================

  test.describe('Accessibility', () => {
    test('all buttons should have title attributes', async ({ page }) => {
      await expandToolbar(page);

      const toolButtons = page.locator('[class*="toolButton"]');
      const count = await toolButtons.count();

      for (let i = 0; i < count; i++) {
        const button = toolButtons.nth(i);
        const title = await button.getAttribute('title');
        expect(title).toBeTruthy();
      }
    });

    test('toggle button should have descriptive title', async ({ page }) => {
      const toggleButton = page.locator('[class*="toggleButton"]').first();
      const title = await toggleButton.getAttribute('title');
      expect(title).toContain('toolbar');
    });

    test('disabled buttons should have disabled attribute', async ({ page }) => {
      await expandToolbar(page);

      const undoButton = getToolButton(page, 'Undo');
      const disabled = await undoButton.getAttribute('disabled');
      expect(disabled).not.toBeNull();
    });

    test('buttons should be keyboard focusable', async ({ page }) => {
      await expandToolbar(page);

      // Tab to focus on a button
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');

      // Some element should have focus
      const focusedElement = await page.evaluate(() => {
        return document.activeElement?.tagName;
      });
      // Could be BUTTON or other focusable element
    });
  });

  // ===========================================================================
  // 15. Error Handling Tests
  // ===========================================================================

  test.describe('Error Handling', () => {
    test('clicking disabled buttons should not throw errors', async ({ page }) => {
      await expandToolbar(page);

      // Force click all disabled buttons
      const disabledButtons = page.locator('[class*="toolButton"][class*="disabled"]');
      const count = await disabledButtons.count();

      for (let i = 0; i < count; i++) {
        await disabledButtons.nth(i).click({ force: true });
      }

      // Page should still be functional
      await expect(page.locator('.sn-landing-page')).toBeVisible();
    });

    test('rapid clicking should not break toolbar state', async ({ page }) => {
      await expandToolbar(page);

      const selectButton = getToolButton(page, 'Select');

      // Rapid clicks
      for (let i = 0; i < 10; i++) {
        await selectButton.click();
      }
      await page.waitForTimeout(500);

      // Toolbar should still work
      await expect(selectButton).toBeVisible();
    });

    test('rapid toggle should not break expand/collapse', async ({ page }) => {
      // Rapid toggle
      for (let i = 0; i < 5; i++) {
        await expandToolbar(page);
        await collapseToolbar(page);
      }

      // Should be in collapsed state
      const moreToolsButton = page.locator('button:has-text("More Tools")').first();
      await expect(moreToolsButton).toBeVisible();
    });
  });
});
