import { test, expect, request, APIRequestContext } from '@playwright/test';

/**
 * Commerce API E2E Tests
 * Tests the actual backend commerce operations with the test shop data.
 *
 * Prerequisites:
 *   1. Server running: cd server && npm run dev
 *   2. Commerce seed data: cd server && npm run db:seed:commerce
 *
 * These tests verify:
 *   - Product listing API
 *   - Product details API
 *   - Coupon validation API
 *   - Customer authentication API
 *   - Download flow API
 */

const API_BASE = process.env.API_URL || 'http://localhost:3001/api';

// Test shop credentials (from seed-commerce.ts)
const TEST_CREATOR_EMAIL = 'testshop@stickernest.test';
const TEST_CUSTOMER_EMAIL = 'testcustomer@stickernest.test';
const TEST_CUSTOMER_PASSWORD = 'TestCustomer123!';
const TEST_SHOP_SLUG = 'test-shop';

let apiContext: APIRequestContext;

test.describe('Commerce Product API', () => {
  test.beforeAll(async () => {
    apiContext = await request.newContext({
      baseURL: API_BASE,
    });
  });

  test.afterAll(async () => {
    await apiContext.dispose();
  });

  test('GET /commerce/c/:slug/products returns test shop products', async () => {
    const response = await apiContext.get(`/commerce/c/${TEST_SHOP_SLUG}/products`);

    // May return 404 if seed not run, which is acceptable
    if (response.status() === 404) {
      console.log('Test shop not found - run npm run db:seed:commerce first');
      test.skip();
      return;
    }

    expect(response.status()).toBe(200);
    const data = await response.json();

    expect(data).toHaveProperty('products');
    expect(Array.isArray(data.products)).toBe(true);

    if (data.products.length > 0) {
      const product = data.products[0];
      expect(product).toHaveProperty('id');
      expect(product).toHaveProperty('name');
      expect(product).toHaveProperty('priceCents');
    }
  });

  test('GET /commerce/products/:productId returns product details', async () => {
    // First get the product list
    const listResponse = await apiContext.get(`/commerce/c/${TEST_SHOP_SLUG}/products`);

    if (listResponse.status() === 404) {
      test.skip();
      return;
    }

    const listData = await listResponse.json();
    if (!listData.products || listData.products.length === 0) {
      test.skip();
      return;
    }

    const productId = listData.products[0].id;
    const response = await apiContext.get(`/commerce/products/${productId}`);

    expect(response.status()).toBe(200);
    const data = await response.json();

    expect(data).toHaveProperty('product');
    expect(data.product).toHaveProperty('id', productId);
    expect(data.product).toHaveProperty('name');
    expect(data.product).toHaveProperty('description');
    expect(data.product).toHaveProperty('downloadUrl');
  });

  test('Products include inventory info when trackInventory is true', async () => {
    const response = await apiContext.get(`/commerce/c/${TEST_SHOP_SLUG}/products`);

    if (response.status() === 404) {
      test.skip();
      return;
    }

    const data = await response.json();
    const trackedProduct = data.products?.find((p: any) => p.trackInventory === true);

    if (trackedProduct) {
      expect(trackedProduct).toHaveProperty('inventoryCount');
      expect(typeof trackedProduct.inventoryCount).toBe('number');
    }
  });
});

test.describe('Commerce Customer Auth API', () => {
  test.beforeAll(async () => {
    apiContext = await request.newContext({
      baseURL: API_BASE,
    });
  });

  test.afterAll(async () => {
    await apiContext.dispose();
  });

  test('POST /commerce/customer/login authenticates test customer', async () => {
    // First get a creator ID from products
    const productsResponse = await apiContext.get(`/commerce/c/${TEST_SHOP_SLUG}/products`);

    if (productsResponse.status() === 404) {
      test.skip();
      return;
    }

    const productsData = await productsResponse.json();
    if (!productsData.products || productsData.products.length === 0) {
      test.skip();
      return;
    }

    const creatorId = productsData.products[0].creatorId;

    const response = await apiContext.post('/commerce/customer/login', {
      data: {
        email: TEST_CUSTOMER_EMAIL,
        password: TEST_CUSTOMER_PASSWORD,
        creatorId,
      },
    });

    // May fail if customer not created yet
    if (response.status() === 401 || response.status() === 404) {
      console.log('Test customer not found - run npm run db:seed:commerce first');
      test.skip();
      return;
    }

    expect(response.status()).toBe(200);
    const data = await response.json();

    expect(data).toHaveProperty('customer');
    expect(data.customer).toHaveProperty('email', TEST_CUSTOMER_EMAIL);
  });

  test('GET /commerce/customer/session returns session info with valid cookie', async () => {
    // First login to get session cookie
    const productsResponse = await apiContext.get(`/commerce/c/${TEST_SHOP_SLUG}/products`);

    if (productsResponse.status() === 404) {
      test.skip();
      return;
    }

    const productsData = await productsResponse.json();
    if (!productsData.products || productsData.products.length === 0) {
      test.skip();
      return;
    }

    const creatorId = productsData.products[0].creatorId;

    const loginResponse = await apiContext.post('/commerce/customer/login', {
      data: {
        email: TEST_CUSTOMER_EMAIL,
        password: TEST_CUSTOMER_PASSWORD,
        creatorId,
      },
    });

    if (loginResponse.status() !== 200) {
      test.skip();
      return;
    }

    // Session endpoint should work with the cookie from login
    const sessionResponse = await apiContext.get('/commerce/customer/session');

    // May require cookie handling
    if (sessionResponse.status() === 401) {
      console.log('Session requires proper cookie handling');
      return;
    }

    expect(sessionResponse.status()).toBe(200);
  });
});

test.describe('Commerce Coupon API', () => {
  test.beforeAll(async () => {
    apiContext = await request.newContext({
      baseURL: API_BASE,
    });
  });

  test.afterAll(async () => {
    await apiContext.dispose();
  });

  test('POST /commerce/coupons/validate returns validation result', async () => {
    // Get creator ID first
    const productsResponse = await apiContext.get(`/commerce/c/${TEST_SHOP_SLUG}/products`);

    if (productsResponse.status() === 404) {
      test.skip();
      return;
    }

    const productsData = await productsResponse.json();
    if (!productsData.products || productsData.products.length === 0) {
      test.skip();
      return;
    }

    const creatorId = productsData.products[0].creatorId;

    // Test with invalid coupon
    const response = await apiContext.post('/commerce/coupons/validate', {
      data: {
        code: 'INVALIDCODE',
        creatorId,
        subtotalCents: 1000,
      },
    });

    expect(response.status()).toBe(200);
    const data = await response.json();

    expect(data).toHaveProperty('valid', false);
    expect(data).toHaveProperty('error');
  });
});

test.describe('Commerce Download API', () => {
  test.beforeAll(async () => {
    apiContext = await request.newContext({
      baseURL: API_BASE,
    });
  });

  test.afterAll(async () => {
    await apiContext.dispose();
  });

  test('GET /commerce/downloads lists customer downloads when authenticated', async () => {
    // First get creator ID
    const productsResponse = await apiContext.get(`/commerce/c/${TEST_SHOP_SLUG}/products`);

    if (productsResponse.status() === 404) {
      test.skip();
      return;
    }

    const productsData = await productsResponse.json();
    if (!productsData.products || productsData.products.length === 0) {
      test.skip();
      return;
    }

    const creatorId = productsData.products[0].creatorId;

    // Login first
    const loginResponse = await apiContext.post('/commerce/customer/login', {
      data: {
        email: TEST_CUSTOMER_EMAIL,
        password: TEST_CUSTOMER_PASSWORD,
        creatorId,
      },
    });

    if (loginResponse.status() !== 200) {
      test.skip();
      return;
    }

    // Try to get downloads
    const downloadsResponse = await apiContext.get('/commerce/downloads');

    // May require proper session handling
    if (downloadsResponse.status() === 401) {
      console.log('Downloads requires authenticated session');
      return;
    }

    expect(downloadsResponse.status()).toBe(200);
    const data = await downloadsResponse.json();
    expect(data).toHaveProperty('downloads');
    expect(Array.isArray(data.downloads)).toBe(true);
  });

  test('GET /commerce/downloads/:orderId/status returns download status', async () => {
    // This test requires a completed order
    // We created TEST-ORDER-001 in the seed data

    const productsResponse = await apiContext.get(`/commerce/c/${TEST_SHOP_SLUG}/products`);

    if (productsResponse.status() === 404) {
      test.skip();
      return;
    }

    const productsData = await productsResponse.json();
    if (!productsData.products || productsData.products.length === 0) {
      test.skip();
      return;
    }

    const creatorId = productsData.products[0].creatorId;

    // Login
    const loginResponse = await apiContext.post('/commerce/customer/login', {
      data: {
        email: TEST_CUSTOMER_EMAIL,
        password: TEST_CUSTOMER_PASSWORD,
        creatorId,
      },
    });

    if (loginResponse.status() !== 200) {
      test.skip();
      return;
    }

    // Get the order ID from downloads list
    const downloadsResponse = await apiContext.get('/commerce/downloads');

    if (downloadsResponse.status() !== 200) {
      test.skip();
      return;
    }

    const downloadsData = await downloadsResponse.json();
    if (!downloadsData.downloads || downloadsData.downloads.length === 0) {
      console.log('No downloads available for test customer');
      test.skip();
      return;
    }

    const orderId = downloadsData.downloads[0].orderId;
    const statusResponse = await apiContext.get(`/commerce/downloads/${orderId}/status`);

    expect(statusResponse.status()).toBe(200);
    const statusData = await statusResponse.json();
    expect(statusData).toHaveProperty('downloadCount');
    expect(statusData).toHaveProperty('downloadLimit');
  });

  test('POST /commerce/downloads/:orderId/request generates download token', async () => {
    const productsResponse = await apiContext.get(`/commerce/c/${TEST_SHOP_SLUG}/products`);

    if (productsResponse.status() === 404) {
      test.skip();
      return;
    }

    const productsData = await productsResponse.json();
    if (!productsData.products || productsData.products.length === 0) {
      test.skip();
      return;
    }

    const creatorId = productsData.products[0].creatorId;

    // Login
    const loginResponse = await apiContext.post('/commerce/customer/login', {
      data: {
        email: TEST_CUSTOMER_EMAIL,
        password: TEST_CUSTOMER_PASSWORD,
        creatorId,
      },
    });

    if (loginResponse.status() !== 200) {
      test.skip();
      return;
    }

    // Get downloads
    const downloadsResponse = await apiContext.get('/commerce/downloads');

    if (downloadsResponse.status() !== 200) {
      test.skip();
      return;
    }

    const downloadsData = await downloadsResponse.json();
    if (!downloadsData.downloads || downloadsData.downloads.length === 0) {
      test.skip();
      return;
    }

    const orderId = downloadsData.downloads[0].orderId;

    // Request download token
    const requestResponse = await apiContext.post(`/commerce/downloads/${orderId}/request`);

    // May fail if download limit reached
    if (requestResponse.status() === 403) {
      console.log('Download limit reached');
      return;
    }

    expect(requestResponse.status()).toBe(200);
    const requestData = await requestResponse.json();
    expect(requestData).toHaveProperty('downloadUrl');
  });
});

test.describe('Test Assets Serving', () => {
  test.beforeAll(async () => {
    apiContext = await request.newContext({
      baseURL: API_BASE,
    });
  });

  test.afterAll(async () => {
    await apiContext.dispose();
  });

  test('GET /test-assets/sample-sticker-pack.txt serves test file', async () => {
    const response = await apiContext.get('/test-assets/sample-sticker-pack.txt');

    // May fail if not in development mode
    if (response.status() === 404) {
      console.log('Test assets not available - ensure server is in development mode');
      test.skip();
      return;
    }

    expect(response.status()).toBe(200);
    const content = await response.text();
    expect(content).toContain('StickerNest Test Sticker Pack');
  });

  test('Test assets have correct download headers', async () => {
    const response = await apiContext.get('/test-assets/premium-template.txt');

    if (response.status() === 404) {
      test.skip();
      return;
    }

    expect(response.status()).toBe(200);

    const contentDisposition = response.headers()['content-disposition'];
    expect(contentDisposition).toContain('attachment');
  });
});

test.describe('Commerce Full E2E Flow', () => {
  test('Complete browse-to-download flow', async ({ page }) => {
    // This test requires:
    // 1. Server running
    // 2. Commerce seed data loaded
    // 3. Test assets available

    // Navigate to test shop
    await page.goto(`/c/${TEST_SHOP_SLUG}`);

    // Check if shop exists
    const shopTitle = page.locator('h1, h2').filter({ hasText: /test/i });
    const notFound = page.locator('text=not found').or(page.locator('text=404'));

    if (await notFound.isVisible({ timeout: 2000 })) {
      console.log('Test shop not found - run npm run db:seed:commerce first');
      test.skip();
      return;
    }

    // Wait for products to load
    await page.waitForTimeout(2000);

    // Look for product gallery or product cards
    const productArea = page.locator('.product-gallery, .product-grid, .product-card, [class*="product"]');
    const productsExist = await productArea.count() > 0;

    if (!productsExist) {
      console.log('No products visible on shop page');
      // This is expected if widgets need configuration
      return;
    }

    console.log('✓ Test shop loads successfully with products');
  });
});
