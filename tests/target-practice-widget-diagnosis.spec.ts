/**
 * Target Practice Widget Diagnosis Test
 *
 * Diagnoses why target practice widgets added from the 3D library
 * "flicker and vanish" instead of rendering properly.
 */

import { test, expect } from '@playwright/test';

test.describe('Target Practice Widget Diagnosis', () => {
  test('trace widget lifecycle from add to render', async ({ page }) => {
    console.log('\n=== TARGET PRACTICE WIDGET LIFECYCLE DIAGNOSIS ===\n');

    // Collect all relevant console logs
    const logs: { type: string; text: string; time: number }[] = [];
    const startTime = Date.now();

    page.on('console', (msg) => {
      const text = msg.text();
      if (
        text.includes('[CanvasStore]') ||
        text.includes('[Native3DWidgetManager]') ||
        text.includes('[VRShooterGame]') ||
        text.includes('[Spatial3DWidgetLibrary]') ||
        text.includes('[SpatialScene]') ||
        text.includes('target-practice') ||
        text.includes('Widget') ||
        text.includes('RENDER') ||
        text.includes('MOUNT') ||
        text.includes('UNMOUNT')
      ) {
        logs.push({
          type: msg.type(),
          text: text,
          time: Date.now() - startTime,
        });
      }
    });

    // Also capture errors
    page.on('pageerror', (error) => {
      logs.push({
        type: 'error',
        text: `PAGE ERROR: ${error.message}`,
        time: Date.now() - startTime,
      });
    });

    // Navigate to app
    await page.goto('/');
    await page.waitForSelector('canvas', { timeout: 15000 });
    console.log('✓ App loaded');

    // Wait for initial render
    await page.waitForTimeout(2000);

    // Check initial state
    const initialState = await page.evaluate(() => {
      // @ts-ignore - accessing global store for debugging
      const canvasStore = window.__ZUSTAND_STORES__?.canvasStore?.getState?.();
      return {
        hasCanvasStore: !!canvasStore,
        widgetCount: canvasStore?.widgets?.size ?? 'unknown',
        canvasId: canvasStore?.canvasId ?? 'unknown',
      };
    });
    console.log('Initial state:', initialState);

    // Try to enter 3D mode
    console.log('\n--- Attempting to enter 3D mode ---');

    // Look for 3D/VR mode button
    const vrButton = page.locator('button').filter({ hasText: /VR|3D|spatial/i }).first();
    const vrButtonExists = await vrButton.count() > 0;

    if (vrButtonExists) {
      await vrButton.click();
      console.log('✓ Clicked VR/3D mode button');
      await page.waitForTimeout(1500);
    } else {
      console.log('⚠ No VR/3D button found, may already be in 3D mode');
    }

    // Wait for 3D scene to be ready
    await page.waitForTimeout(1000);

    // Check spatial mode
    const spatialState = await page.evaluate(() => {
      // @ts-ignore
      const spatialStore = window.__ZUSTAND_STORES__?.spatialModeStore?.getState?.();
      return {
        activeMode: spatialStore?.activeMode ?? 'unknown',
        sessionState: spatialStore?.sessionState ?? 'unknown',
        targetMode: spatialStore?.targetMode ?? 'unknown',
      };
    });
    console.log('Spatial mode state:', spatialState);

    // Now try to add a target practice widget via JavaScript
    console.log('\n--- Adding target practice widget programmatically ---');

    const addResult = await page.evaluate(() => {
      // @ts-ignore
      const canvasStore = window.__ZUSTAND_STORES__?.canvasStore;
      if (!canvasStore) {
        return { success: false, error: 'Canvas store not found' };
      }

      const state = canvasStore.getState();
      const addWidget = state.addWidget;

      if (!addWidget) {
        return { success: false, error: 'addWidget function not found' };
      }

      const widgetId = `widget-test-${Date.now()}`;
      const widget = {
        id: widgetId,
        canvasId: state.canvasId || 'canvas-1',
        widgetDefId: 'stickernest.target-practice-game',
        version: '1.0.0',
        name: 'Target Practice (Test)',
        position: { x: 200, y: 200 },
        sizePreset: 'md',
        width: 320,
        height: 240,
        rotation: 0,
        zIndex: Date.now(),
        visible: true,
        locked: false,
        state: {},
        metadata: {
          source: 'user',
          spatial: true,
        },
      };

      try {
        addWidget(widget);
        return {
          success: true,
          widgetId,
          widgetCount: canvasStore.getState().widgets.size,
        };
      } catch (e: any) {
        return { success: false, error: e.message };
      }
    });

    console.log('Add widget result:', addResult);

    // Wait and observe
    await page.waitForTimeout(2000);

    // Check widget state after add
    const afterAddState = await page.evaluate(() => {
      // @ts-ignore
      const canvasStore = window.__ZUSTAND_STORES__?.canvasStore?.getState?.();
      const widgets = canvasStore?.widgets;

      if (!widgets) return { error: 'No widgets map' };

      const widgetList = Array.from(widgets.values()).map((w: any) => ({
        id: w.id,
        widgetDefId: w.widgetDefId,
        visible: w.visible,
        position: w.position,
      }));

      return {
        widgetCount: widgets.size,
        targetPracticeWidgets: widgetList.filter(
          (w: any) => w.widgetDefId === 'stickernest.target-practice-game'
        ),
        allWidgets: widgetList,
      };
    });

    console.log('\nWidget state after add:');
    console.log('  Total widgets:', afterAddState.widgetCount);
    console.log('  Target practice widgets:', afterAddState.targetPracticeWidgets?.length);
    console.log('  All widgets:', JSON.stringify(afterAddState.allWidgets, null, 2));

    // Wait more to see if widget gets removed
    await page.waitForTimeout(3000);

    // Check state again
    const laterState = await page.evaluate(() => {
      // @ts-ignore
      const canvasStore = window.__ZUSTAND_STORES__?.canvasStore?.getState?.();
      const widgets = canvasStore?.widgets;
      return {
        widgetCount: widgets?.size ?? 0,
        targetPracticeCount: Array.from(widgets?.values() ?? []).filter(
          (w: any) => w.widgetDefId === 'stickernest.target-practice-game'
        ).length,
      };
    });

    console.log('\nWidget state after 3 more seconds:');
    console.log('  Total widgets:', laterState.widgetCount);
    console.log('  Target practice widgets:', laterState.targetPracticeCount);

    // Print all collected logs
    console.log('\n=== COLLECTED LOGS (chronological) ===\n');
    logs.sort((a, b) => a.time - b.time);
    logs.forEach((log) => {
      const timeStr = `+${log.time}ms`.padEnd(10);
      console.log(`${timeStr} [${log.type}] ${log.text}`);
    });

    // Analysis
    console.log('\n=== ANALYSIS ===\n');

    const addWidgetLogs = logs.filter((l) => l.text.includes('addWidget'));
    const removeWidgetLogs = logs.filter((l) => l.text.includes('removeWidget'));
    const managerRenderLogs = logs.filter((l) => l.text.includes('[Native3DWidgetManager] RENDER'));
    const gameMountLogs = logs.filter((l) => l.text.includes('[VRShooterGame] MOUNTED'));
    const gameUnmountLogs = logs.filter((l) => l.text.includes('[VRShooterGame] UNMOUNTED'));

    console.log('addWidget calls:', addWidgetLogs.length);
    console.log('removeWidget calls:', removeWidgetLogs.length);
    console.log('Native3DWidgetManager renders:', managerRenderLogs.length);
    console.log('VRShooterGame mounts:', gameMountLogs.length);
    console.log('VRShooterGame unmounts:', gameUnmountLogs.length);

    if (removeWidgetLogs.length > 0) {
      console.log('\n⚠️  WIDGETS BEING REMOVED!');
      removeWidgetLogs.forEach((log) => {
        console.log(`  ${log.time}ms: ${log.text}`);
      });
    }

    if (gameUnmountLogs.length > gameMountLogs.length) {
      console.log('\n⚠️  VRShooterGame unmounting more than mounting!');
    }

    // Check for zero target practice widgets in renders
    const zeroWidgetRenders = managerRenderLogs.filter((l) =>
      l.text.includes('targetPracticeCount: 0')
    );
    if (zeroWidgetRenders.length > 0) {
      console.log('\n⚠️  Native3DWidgetManager receiving 0 target practice widgets!');
    }
  });

  test('check zustand store exposure', async ({ page }) => {
    console.log('\n=== CHECKING ZUSTAND STORE ACCESS ===\n');

    await page.goto('/');
    await page.waitForSelector('canvas', { timeout: 15000 });
    await page.waitForTimeout(2000);

    // Check if stores are exposed globally
    const storeAccess = await page.evaluate(() => {
      return {
        // @ts-ignore
        hasZustandStores: typeof window.__ZUSTAND_STORES__ !== 'undefined',
        // @ts-ignore
        storeNames: window.__ZUSTAND_STORES__
          // @ts-ignore
          ? Object.keys(window.__ZUSTAND_STORES__)
          : [],
        // Try alternate access methods
        // @ts-ignore
        hasUseCanvasStore: typeof window.useCanvasStore !== 'undefined',
      };
    });

    console.log('Store access:', storeAccess);

    if (!storeAccess.hasZustandStores) {
      console.log('\n⚠️  Zustand stores not exposed on window');
      console.log('Add this to your main App.tsx for debugging:');
      console.log(`
        // Expose stores for debugging
        if (typeof window !== 'undefined') {
          (window as any).__ZUSTAND_STORES__ = {
            canvasStore: useCanvasStore,
            spatialModeStore: useSpatialModeStore,
          };
        }
      `);
    }
  });

  test('monitor widget count changes over time', async ({ page }) => {
    console.log('\n=== MONITORING WIDGET COUNT CHANGES ===\n');

    const widgetCounts: { time: number; count: number }[] = [];
    const startTime = Date.now();

    page.on('console', (msg) => {
      const text = msg.text();
      // Look for our debug logs that include widget count
      if (text.includes('[Native3DWidgetManager] RENDER:')) {
        const match = text.match(/targetPracticeCount:\s*(\d+)/);
        if (match) {
          widgetCounts.push({
            time: Date.now() - startTime,
            count: parseInt(match[1], 10),
          });
        }
      }
    });

    await page.goto('/');
    await page.waitForSelector('canvas', { timeout: 15000 });
    await page.waitForTimeout(5000);

    console.log('Widget count timeline:');
    widgetCounts.forEach((wc) => {
      console.log(`  +${wc.time}ms: ${wc.count} widgets`);
    });

    // Look for drops in count
    for (let i = 1; i < widgetCounts.length; i++) {
      if (widgetCounts[i].count < widgetCounts[i - 1].count) {
        console.log(
          `\n⚠️  COUNT DROP at +${widgetCounts[i].time}ms: ${widgetCounts[i - 1].count} → ${widgetCounts[i].count}`
        );
      }
    }
  });
});
