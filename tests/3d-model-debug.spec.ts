/**
 * 3D Model Rendering Debug Test
 *
 * This test investigates why 3D models from Poly Haven are rendering white
 * and why they can't be moved/resized.
 */
import { test, expect, Page } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const screenshotDir = path.join(__dirname, 'screenshots');
if (!fs.existsSync(screenshotDir)) {
  fs.mkdirSync(screenshotDir, { recursive: true });
}

test.describe('3D Model Rendering Debug', () => {
  test('debug why 3D models render white and are not interactive', async ({ page }) => {
    const logs: string[] = [];
    const errors: string[] = [];
    const networkRequests: { url: string; status: number; type: string }[] = [];

    // Collect console logs
    page.on('console', msg => {
      const text = `[${msg.type()}] ${msg.text()}`;
      logs.push(text);
      if (msg.type() === 'error') {
        errors.push(text);
      }
    });

    page.on('pageerror', error => {
      errors.push(`[PAGE ERROR] ${error.message}`);
    });

    // Track network requests for model files
    page.on('response', async response => {
      const url = response.url();
      if (url.includes('.glb') || url.includes('.gltf') || url.includes('polyhaven') || url.includes('texture')) {
        networkRequests.push({
          url: url.substring(0, 150),
          status: response.status(),
          type: response.headers()['content-type'] || 'unknown',
        });
      }
    });

    // Navigate to app
    console.log('Step 1: Loading app...');
    await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(3000);

    // Screenshot 1: Initial state
    await page.screenshot({ path: path.join(screenshotDir, '3d-model-01-initial.png'), fullPage: true });

    // Enter 3D mode
    console.log('Step 2: Entering 3D mode...');
    const mode3DButton = page.locator('[data-testid="mode-3d"], button:has-text("3D")').first();
    if (await mode3DButton.isVisible()) {
      await mode3DButton.click();
      await page.waitForTimeout(2000);
    }

    await page.screenshot({ path: path.join(screenshotDir, '3d-model-02-3d-mode.png'), fullPage: true });

    // Look for the 3D Models panel/browser
    console.log('Step 3: Looking for 3D Models browser...');

    // Check for existing 3D models panel or try to open it
    const modelsPanel = page.locator('text="3D Models"').first();
    if (await modelsPanel.isVisible({ timeout: 2000 }).catch(() => false)) {
      console.log('Found 3D Models panel');
    } else {
      // Try to find and click a button to open the models browser
      const openModelsButton = page.locator('button:has-text("Models"), [aria-label*="model"], [title*="model"]').first();
      if (await openModelsButton.isVisible({ timeout: 2000 }).catch(() => false)) {
        await openModelsButton.click();
        await page.waitForTimeout(1000);
      }
    }

    await page.screenshot({ path: path.join(screenshotDir, '3d-model-03-models-panel.png'), fullPage: true });

    // Get store state
    console.log('Step 4: Checking store state...');
    const storeState = await page.evaluate(() => {
      const stores = (window as any).__STICKERNEST_STORES__;

      // Check for placed models store
      let placedModels = null;
      try {
        // Try to access the placed models store
        const placedModelsStore = (window as any).usePlacedModelsStore;
        if (placedModelsStore) {
          const state = placedModelsStore.getState();
          placedModels = {
            count: state.models?.size || 0,
            isPlacing: state.isPlacing,
            selectedModelId: state.selectedModelId,
            models: Array.from(state.modelsArray || []).map((m: any) => ({
              id: m.id,
              name: m.name,
              url: m.url?.substring(0, 100),
            })),
          };
        }
      } catch (e) {
        console.error('[Debug] Could not access placed models store:', e);
      }

      // Check spatial mode
      let spatialMode = null;
      if (stores?.spatialMode) {
        const state = stores.spatialMode.getState();
        spatialMode = {
          activeMode: state.activeMode,
          is3DMode: state.activeMode === '3d' || state.activeMode === 'vr' || state.activeMode === 'ar',
        };
      }

      return {
        placedModels,
        spatialMode,
        hasStores: !!stores,
      };
    });

    console.log('Store state:', JSON.stringify(storeState, null, 2));

    // Check Three.js scene
    console.log('Step 5: Checking Three.js scene...');
    const threeInfo = await page.evaluate(() => {
      // Find Three.js canvas
      const canvas = document.querySelector('canvas');
      if (!canvas) return { hasCanvas: false };

      // Try to access the renderer
      const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');

      return {
        hasCanvas: true,
        canvasWidth: canvas.width,
        canvasHeight: canvas.height,
        hasWebGL: !!gl,
        webglVersion: gl ? (canvas.getContext('webgl2') ? 'webgl2' : 'webgl') : 'none',
      };
    });

    console.log('Three.js info:', JSON.stringify(threeInfo, null, 2));

    // Check for GLTF/GLB loading errors in console
    const gltfLogs = logs.filter(l =>
      l.toLowerCase().includes('gltf') ||
      l.toLowerCase().includes('glb') ||
      l.toLowerCase().includes('texture') ||
      l.toLowerCase().includes('material') ||
      l.toLowerCase().includes('draco') ||
      l.includes('Model') ||
      l.includes('polyhaven')
    );

    console.log('=== GLTF/Material Related Logs ===');
    gltfLogs.forEach(l => console.log(l));

    // Check network requests for models
    console.log('=== Network Requests for Models ===');
    networkRequests.forEach(r => {
      console.log(`${r.status} ${r.type} - ${r.url}`);
    });

    // Check for errors
    console.log('=== Errors ===');
    errors.forEach(e => console.log(e));

    // Try to click on a model card if visible
    console.log('Step 6: Attempting to select a 3D model...');
    const modelCard = page.locator('[class*="ModelCard"], [data-testid*="model"]').first();
    if (await modelCard.isVisible({ timeout: 2000 }).catch(() => false)) {
      await modelCard.click();
      console.log('Clicked on model card');
      await page.waitForTimeout(3000);
    }

    await page.screenshot({ path: path.join(screenshotDir, '3d-model-04-after-select.png'), fullPage: true });

    // Check network again after selection
    console.log('=== Network Requests After Selection ===');
    networkRequests.slice(-10).forEach(r => {
      console.log(`${r.status} ${r.type} - ${r.url}`);
    });

    // Check for DRACO decoder setup
    console.log('Step 7: Checking DRACO setup...');
    const dracoInfo = await page.evaluate(() => {
      // Check if DRACO decoder is loaded
      const scripts = Array.from(document.scripts).map(s => s.src);
      const hasdraco = scripts.some(s => s.includes('draco'));

      // Check for drei's GLTF configuration
      const threeVersion = (window as any).THREE?.REVISION || 'unknown';

      return {
        hasdraco,
        threeVersion,
        scripts: scripts.filter(s => s.includes('drei') || s.includes('three') || s.includes('draco')),
      };
    });

    console.log('DRACO info:', JSON.stringify(dracoInfo, null, 2));

    // Final screenshot
    await page.screenshot({ path: path.join(screenshotDir, '3d-model-05-final.png'), fullPage: true });

    // Summary
    console.log('=== SUMMARY ===');
    console.log('- Canvas found:', threeInfo.hasCanvas);
    console.log('- WebGL version:', threeInfo.webglVersion);
    console.log('- Store accessible:', storeState.hasStores);
    console.log('- Spatial mode:', storeState.spatialMode?.activeMode);
    console.log('- Model requests:', networkRequests.length);
    console.log('- Errors:', errors.length);
    console.log('- GLTF logs:', gltfLogs.length);
  });

  test('analyze actual 3D model material state', async ({ page }) => {
    const logs: string[] = [];

    page.on('console', msg => {
      logs.push(`[${msg.type()}] ${msg.text()}`);
    });

    // Navigate to app
    await page.goto('/', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(3000);

    // Inject debug code to analyze Three.js scene
    const analysisResult = await page.evaluate(() => {
      return new Promise((resolve) => {
        // Wait a bit for Three.js to initialize
        setTimeout(() => {
          try {
            const THREE = (window as any).THREE;
            if (!THREE) {
              resolve({ error: 'THREE not found on window' });
              return;
            }

            // Find the canvas and try to access the scene
            const canvas = document.querySelector('canvas');
            if (!canvas) {
              resolve({ error: 'No canvas found' });
              return;
            }

            // Look for r3f store on canvas
            const r3fStore = (canvas as any).__r3f;
            if (!r3fStore) {
              resolve({ error: 'r3f store not found on canvas' });
              return;
            }

            const scene = r3fStore.root?.getState()?.scene;
            if (!scene) {
              resolve({ error: 'Scene not accessible' });
              return;
            }

            // Analyze all meshes in scene
            const meshAnalysis: any[] = [];
            scene.traverse((obj: any) => {
              if (obj.isMesh) {
                const material = obj.material;
                const analysis = {
                  name: obj.name,
                  type: obj.type,
                  visible: obj.visible,
                  materialType: material?.type || 'none',
                  hasMap: !!material?.map,
                  hasNormalMap: !!material?.normalMap,
                  hasMetalnessMap: !!material?.metalnessMap,
                  hasRoughnessMap: !!material?.roughnessMap,
                  color: material?.color ? `#${material.color.getHexString()}` : 'none',
                  metalness: material?.metalness,
                  roughness: material?.roughness,
                  transparent: material?.transparent,
                  opacity: material?.opacity,
                  // Check if textures are loaded
                  mapLoaded: material?.map?.image ? true : false,
                  mapImage: material?.map?.image?.src?.substring(0, 50) || 'none',
                };
                meshAnalysis.push(analysis);
              }
            });

            resolve({
              success: true,
              sceneChildren: scene.children.length,
              meshCount: meshAnalysis.length,
              meshes: meshAnalysis.slice(0, 20), // First 20 meshes
            });
          } catch (e) {
            resolve({ error: String(e) });
          }
        }, 2000);
      });
    });

    console.log('Scene Analysis:', JSON.stringify(analysisResult, null, 2));

    // Check specifically for white materials
    const whiteMatCheck = await page.evaluate(() => {
      return new Promise((resolve) => {
        setTimeout(() => {
          try {
            const canvas = document.querySelector('canvas');
            const r3fStore = (canvas as any)?.__r3f;
            const scene = r3fStore?.root?.getState()?.scene;

            if (!scene) {
              resolve({ error: 'Scene not found' });
              return;
            }

            const whiteMeshes: string[] = [];
            const texturedMeshes: string[] = [];

            scene.traverse((obj: any) => {
              if (obj.isMesh && obj.material) {
                const mat = obj.material;
                const isWhite = mat.color &&
                  mat.color.r > 0.9 &&
                  mat.color.g > 0.9 &&
                  mat.color.b > 0.9;

                if (isWhite && !mat.map) {
                  whiteMeshes.push(`${obj.name || 'unnamed'} (${mat.type})`);
                } else if (mat.map) {
                  texturedMeshes.push(`${obj.name || 'unnamed'} - map: ${mat.map.image ? 'loaded' : 'pending'}`);
                }
              }
            });

            resolve({
              whiteMeshCount: whiteMeshes.length,
              whiteMeshes: whiteMeshes.slice(0, 10),
              texturedMeshCount: texturedMeshes.length,
              texturedMeshes: texturedMeshes.slice(0, 10),
            });
          } catch (e) {
            resolve({ error: String(e) });
          }
        }, 2000);
      });
    });

    console.log('White Material Check:', JSON.stringify(whiteMatCheck, null, 2));

    await page.screenshot({ path: path.join(screenshotDir, '3d-model-material-analysis.png'), fullPage: true });
  });
});
