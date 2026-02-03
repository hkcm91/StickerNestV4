import { test, expect } from '@playwright/test';

test('Debug /api/canvas 405 errors', async ({ page, request }) => {
  // First, test the backend directly
  console.log('\n========== BACKEND HEALTH CHECK ==========');

  try {
    const healthCheck = await request.get('http://localhost:3010/api/health');
    console.log(`Backend health: ${healthCheck.status()}`);
  } catch (e) {
    console.log('❌ Backend server NOT RUNNING on port 3010');
  }

  // Test the canvas endpoint directly with different methods
  console.log('\n========== DIRECT API TESTS ==========');

  const methods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'];
  for (const method of methods) {
    try {
      const response = await request.fetch('http://localhost:3000/api/canvas', {
        method,
        headers: { 'Content-Type': 'application/json' },
      });
      console.log(`${method} /api/canvas -> ${response.status()}`);
    } catch (e) {
      console.log(`${method} /api/canvas -> ERROR: ${e}`);
    }
  }

  const canvasRequests: Array<{
    method: string;
    url: string;
    status: number;
    headers: Record<string, string>;
    postData?: string;
  }> = [];

  // Intercept all network requests to /api/canvas
  page.on('request', (request) => {
    if (request.url().includes('/api/canvas') && !request.url().includes('.ts')) {
      console.log(`\n🔵 REQUEST: ${request.method()} ${request.url()}`);
      if (request.postData()) {
        console.log(`   Body: ${request.postData()}`);
      }
    }
  });

  page.on('response', async (response) => {
    if (response.url().includes('/api/canvas') && !response.url().includes('.ts')) {
      const status = response.status();
      const statusIcon = status === 405 ? '🔴' : status >= 400 ? '🟠' : '🟢';
      console.log(`\n${statusIcon} RESPONSE: ${response.status()} ${response.url()}`);

      canvasRequests.push({
        method: response.request().method(),
        url: response.url(),
        status: response.status(),
        headers: response.request().headers(),
        postData: response.request().postData() || undefined,
      });

      if (status === 405) {
        console.log(`   ❌ 405 METHOD NOT ALLOWED`);
        console.log(`   Method used: ${response.request().method()}`);
        try {
          const body = await response.text();
          console.log(`   Response body: ${body.substring(0, 500)}`);
        } catch (e) {
          console.log(`   Could not read response body`);
        }
      }
    }
  });

  // Navigate to the app
  console.log('\n========== NAVIGATING TO APP ==========');
  await page.goto('/');
  await page.waitForTimeout(2000);

  // Try profile page (where canvas API is called)
  console.log('\n========== NAVIGATING TO PROFILE ==========');
  await page.goto('/profile');
  await page.waitForTimeout(3000);

  // Try gallery page
  console.log('\n========== NAVIGATING TO GALLERY ==========');
  await page.goto('/gallery');
  await page.waitForTimeout(3000);

  // Log summary
  console.log('\n\n========== SUMMARY ==========');
  console.log(`Total /api/canvas requests: ${canvasRequests.length}`);

  const errors = canvasRequests.filter(r => r.status === 405);
  console.log(`405 errors: ${errors.length}`);

  if (errors.length > 0) {
    console.log('\n405 Error Details:');
    errors.forEach((err, i) => {
      console.log(`\n[${i + 1}] ${err.method} ${err.url}`);
      if (err.postData) {
        console.log(`    Body: ${err.postData}`);
      }
    });
  }

  expect(true).toBe(true);
});
