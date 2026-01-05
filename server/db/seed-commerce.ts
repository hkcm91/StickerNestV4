/**
 * StickerNest - Commerce Test Data Seed
 *
 * Creates a test shop with digital products for testing the commerce flow.
 * Run with: npx tsx server/db/seed-commerce.ts
 */

import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../utils/crypto.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const prisma = new PrismaClient();

// Test data configuration
const TEST_CREATOR_EMAIL = 'testshop@stickernest.test';
const TEST_CREATOR_PASSWORD = 'TestShop123!';
const TEST_CUSTOMER_EMAIL = 'testcustomer@stickernest.test';
const TEST_CUSTOMER_PASSWORD = 'TestCustomer123!';

async function seedCommerceData() {
  console.log('🛒 Seeding commerce test data...\n');

  // 1. Create or find test creator user
  console.log('👤 Creating test creator account...');
  const passwordHash = await hashPassword(TEST_CREATOR_PASSWORD);

  const creator = await prisma.user.upsert({
    where: { email: TEST_CREATOR_EMAIL },
    update: {},
    create: {
      email: TEST_CREATOR_EMAIL,
      passwordHash,
      displayName: 'Test Shop Owner',
      avatarUrl: null,
      emailVerified: true,
    },
  });
  console.log(`   ✓ Creator: ${creator.email} (ID: ${creator.id})`);

  // 2. Create test storefront canvas
  console.log('\n🎨 Creating test storefront canvas...');
  const storefront = await prisma.canvas.upsert({
    where: {
      ownerId_slug: {
        ownerId: creator.id,
        slug: 'test-shop',
      },
    },
    update: {},
    create: {
      ownerId: creator.id,
      title: 'Test Digital Shop',
      slug: 'test-shop',
      description: 'A test storefront for digital products',
      isPublic: true,
      metadata: {
        commerce: {
          enabled: true,
          stripeConnected: false, // Will use test mode
          shopType: 'digital',
        },
      },
    },
  });
  console.log(`   ✓ Storefront canvas: "${storefront.title}" (slug: ${storefront.slug})`);

  // 3. Create test products
  console.log('\n📦 Creating test products...');

  // Local file paths for test downloads (these would be served via a static route or uploaded to storage in production)
  const testAssetsPath = '/api/test-assets'; // We'll set up a route to serve these

  const products = [
    {
      name: 'Premium Sticker Pack',
      description: 'A collection of 5 high-quality stickers in PNG format. Perfect for decorating your digital canvases!',
      priceCents: 499, // $4.99
      compareAtPriceCents: 999, // Was $9.99
      downloadUrl: `${testAssetsPath}/sample-sticker-pack.txt`,
      imageUrl: 'https://picsum.photos/seed/stickers/400/300',
      productType: 'digital_download' as const,
      trackInventory: false,
    },
    {
      name: 'Canvas Template Bundle',
      description: 'Professional canvas templates for creating stunning presentations. Includes 12 layered templates.',
      priceCents: 1499, // $14.99
      downloadUrl: `${testAssetsPath}/premium-template.txt`,
      imageUrl: 'https://picsum.photos/seed/templates/400/300',
      productType: 'digital_download' as const,
      trackInventory: true,
      inventoryCount: 100,
    },
    {
      name: 'Widget Pro Bundle',
      description: 'Advanced widgets for power users. Includes Counter Pro, Social Feed, Analytics Dashboard, and Custom Form Builder.',
      priceCents: 2999, // $29.99
      compareAtPriceCents: 4999, // Was $49.99
      downloadUrl: `${testAssetsPath}/widget-bundle.txt`,
      imageUrl: 'https://picsum.photos/seed/widgets/400/300',
      productType: 'digital_download' as const,
      trackInventory: true,
      inventoryCount: 50,
    },
    {
      name: 'Free Sample Pack',
      description: 'Try before you buy! A free sample of our sticker collection.',
      priceCents: 0, // Free
      downloadUrl: `${testAssetsPath}/sample-sticker-pack.txt`,
      imageUrl: 'https://picsum.photos/seed/free/400/300',
      productType: 'digital_download' as const,
      trackInventory: false,
    },
  ];

  for (let i = 0; i < products.length; i++) {
    const productData = products[i];
    const product = await prisma.canvasProduct.upsert({
      where: {
        id: `test-product-${i + 1}`,
      },
      update: {
        ...productData,
        sortOrder: i,
      },
      create: {
        id: `test-product-${i + 1}`,
        canvasId: storefront.id,
        creatorId: creator.id,
        ...productData,
        sortOrder: i,
        active: true,
        downloadLimit: 5,
      },
    });
    console.log(`   ✓ Product: "${product.name}" ($${(product.priceCents / 100).toFixed(2)})`);
  }

  // 4. Create test customer
  console.log('\n👥 Creating test customer account...');
  const customerPasswordHash = await hashPassword(TEST_CUSTOMER_PASSWORD);

  const customer = await prisma.canvasCustomer.upsert({
    where: {
      creatorId_email: {
        creatorId: creator.id,
        email: TEST_CUSTOMER_EMAIL,
      },
    },
    update: {},
    create: {
      creatorId: creator.id,
      email: TEST_CUSTOMER_EMAIL,
      passwordHash: customerPasswordHash,
      name: 'Test Customer',
      emailVerified: true,
    },
  });
  console.log(`   ✓ Customer: ${customer.email} (ID: ${customer.id})`);

  // 5. Create a sample completed order (for testing download flow)
  console.log('\n🧾 Creating sample completed order...');

  const existingOrder = await prisma.canvasOrder.findFirst({
    where: {
      orderNumber: 'TEST-ORDER-001',
    },
  });

  if (!existingOrder) {
    const order = await prisma.canvasOrder.create({
      data: {
        orderNumber: 'TEST-ORDER-001',
        canvasId: storefront.id,
        productId: 'test-product-1',
        creatorId: creator.id,
        customerId: customer.id,
        customerEmail: TEST_CUSTOMER_EMAIL,
        customerName: 'Test Customer',
        amountCents: 499,
        currency: 'usd',
        status: 'paid',
        fulfilledAt: new Date(),
        downloadCount: 0,
        metadata: {
          testOrder: true,
          bypassStripe: true,
        },
      },
    });
    console.log(`   ✓ Order: ${order.orderNumber} (Status: ${order.status})`);
  } else {
    console.log(`   ✓ Order already exists: ${existingOrder.orderNumber}`);
  }

  // 6. Add commerce widgets to the storefront canvas
  console.log('\n🧩 Adding commerce widgets to storefront...');

  const widgets = [
    {
      id: 'test-product-gallery',
      widgetTypeId: 'stickernest.product-gallery',
      x: 50,
      y: 50,
      width: 800,
      height: 600,
      config: {
        creatorId: creator.id,
        canvasSlug: 'test-shop',
        showPrices: true,
        showInventory: true,
        layout: 'grid',
        columns: 2,
      },
    },
    {
      id: 'test-checkout-flow',
      widgetTypeId: 'stickernest.checkout-flow',
      x: 900,
      y: 50,
      width: 400,
      height: 500,
      config: {
        creatorId: creator.id,
        testMode: true,
      },
    },
    {
      id: 'test-customer-login',
      widgetTypeId: 'stickernest.customer-login',
      x: 50,
      y: 700,
      width: 350,
      height: 400,
      config: {
        creatorId: creator.id,
      },
    },
    {
      id: 'test-customer-dashboard',
      widgetTypeId: 'stickernest.customer-dashboard',
      x: 450,
      y: 700,
      width: 500,
      height: 400,
      config: {
        creatorId: creator.id,
      },
    },
  ];

  for (const widgetData of widgets) {
    await prisma.canvasWidget.upsert({
      where: { id: widgetData.id },
      update: {
        x: widgetData.x,
        y: widgetData.y,
        width: widgetData.width,
        height: widgetData.height,
        config: widgetData.config,
      },
      create: {
        id: widgetData.id,
        canvasId: storefront.id,
        widgetTypeId: widgetData.widgetTypeId,
        x: widgetData.x,
        y: widgetData.y,
        width: widgetData.width,
        height: widgetData.height,
        zIndex: 1,
        config: widgetData.config,
      },
    });
    console.log(`   ✓ Widget: ${widgetData.widgetTypeId}`);
  }

  // 7. Create a DEMO canvas - optimized for testing the full flow
  console.log('\n🎪 Creating DEMO storefront canvas...');
  const demoCanvas = await prisma.canvas.upsert({
    where: {
      ownerId_slug: {
        ownerId: creator.id,
        slug: 'demo-shop',
      },
    },
    update: {},
    create: {
      ownerId: creator.id,
      title: 'Demo Digital Store',
      slug: 'demo-shop',
      description: 'Interactive demo of the StickerNest commerce system - browse products, sign up, and checkout!',
      isPublic: true,
      metadata: {
        commerce: {
          enabled: true,
          stripeConnected: false,
          shopType: 'digital',
          demoMode: true,
        },
      },
    },
  });
  console.log(`   ✓ Demo canvas: "${demoCanvas.title}" (slug: ${demoCanvas.slug})`);

  // Add demo products (same as test products but linked to demo canvas)
  console.log('\n📦 Adding products to demo canvas...');
  const demoProducts = [
    {
      name: 'Starter Sticker Pack',
      description: 'Get started with 10 hand-crafted stickers. Perfect for beginners!',
      priceCents: 299, // $2.99
      downloadUrl: `${testAssetsPath}/sample-sticker-pack.txt`,
      imageUrl: 'https://picsum.photos/seed/demo-starter/400/300',
      productType: 'digital_download' as const,
      trackInventory: false,
    },
    {
      name: 'Pro Designer Bundle',
      description: 'Everything you need: 50 stickers, 5 templates, and exclusive widgets. Best value!',
      priceCents: 1999, // $19.99
      compareAtPriceCents: 3999, // Was $39.99
      downloadUrl: `${testAssetsPath}/widget-bundle.txt`,
      imageUrl: 'https://picsum.photos/seed/demo-pro/400/300',
      productType: 'digital_download' as const,
      trackInventory: true,
      inventoryCount: 25,
    },
  ];

  for (let i = 0; i < demoProducts.length; i++) {
    const productData = demoProducts[i];
    const product = await prisma.canvasProduct.upsert({
      where: {
        id: `demo-product-${i + 1}`,
      },
      update: {
        ...productData,
        sortOrder: i,
      },
      create: {
        id: `demo-product-${i + 1}`,
        canvasId: demoCanvas.id,
        creatorId: creator.id,
        ...productData,
        sortOrder: i,
        active: true,
        downloadLimit: 5,
      },
    });
    console.log(`   ✓ Demo Product: "${product.name}" ($${(product.priceCents / 100).toFixed(2)})`);
  }

  // Add widgets to demo canvas - optimized layout for demo flow
  console.log('\n🧩 Adding widgets to demo canvas...');
  const demoWidgets = [
    // Left side: Product Gallery (main focus)
    {
      id: 'demo-product-gallery',
      widgetTypeId: 'stickernest.product-gallery',
      x: 20,
      y: 20,
      width: 600,
      height: 500,
      zIndex: 1,
      config: {
        creatorId: creator.id,
        canvasSlug: 'demo-shop',
        showPrices: true,
        showInventory: true,
        layout: 'grid',
        columns: 2,
      },
    },
    // Right side: Checkout Flow
    {
      id: 'demo-checkout-flow',
      widgetTypeId: 'stickernest.checkout-flow',
      x: 640,
      y: 20,
      width: 380,
      height: 500,
      zIndex: 1,
      config: {
        creatorId: creator.id,
        testMode: true,
        showTestCard: true,
      },
    },
    // Bottom left: Customer Login / Sign Up
    {
      id: 'demo-customer-login',
      widgetTypeId: 'stickernest.customer-login',
      x: 20,
      y: 540,
      width: 400,
      height: 350,
      zIndex: 1,
      config: {
        creatorId: creator.id,
        showRegister: true,
        title: 'Sign In or Create Account',
      },
    },
    // Bottom right: Customer Dashboard
    {
      id: 'demo-customer-dashboard',
      widgetTypeId: 'stickernest.customer-dashboard',
      x: 440,
      y: 540,
      width: 580,
      height: 350,
      zIndex: 1,
      config: {
        creatorId: creator.id,
        showDownloads: true,
        showOrders: true,
      },
    },
  ];

  for (const widgetData of demoWidgets) {
    await prisma.canvasWidget.upsert({
      where: { id: widgetData.id },
      update: {
        x: widgetData.x,
        y: widgetData.y,
        width: widgetData.width,
        height: widgetData.height,
        config: widgetData.config,
      },
      create: {
        id: widgetData.id,
        canvasId: demoCanvas.id,
        widgetTypeId: widgetData.widgetTypeId,
        x: widgetData.x,
        y: widgetData.y,
        width: widgetData.width,
        height: widgetData.height,
        zIndex: widgetData.zIndex,
        config: widgetData.config,
      },
    });
    console.log(`   ✓ Demo Widget: ${widgetData.widgetTypeId}`);
  }

  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('✅ Commerce test data seeded successfully!\n');
  console.log('Test Credentials:');
  console.log('─'.repeat(40));
  console.log(`Creator Login:`);
  console.log(`  Email:    ${TEST_CREATOR_EMAIL}`);
  console.log(`  Password: ${TEST_CREATOR_PASSWORD}`);
  console.log('');
  console.log(`Customer Login (existing account):`);
  console.log(`  Email:    ${TEST_CUSTOMER_EMAIL}`);
  console.log(`  Password: ${TEST_CUSTOMER_PASSWORD}`);
  console.log('');
  console.log('Shop URLs:');
  console.log('─'.repeat(40));
  console.log(`  Test Shop: /c/test-shop`);
  console.log(`  Demo Shop: /c/demo-shop  ← Use this for testing!`);
  console.log('');
  console.log('Demo Flow:');
  console.log('─'.repeat(40));
  console.log('  1. Visit /c/demo-shop');
  console.log('  2. Browse products in the gallery');
  console.log('  3. Click "Buy" on a product');
  console.log('  4. Sign up as a new customer OR use existing test account');
  console.log('  5. Complete checkout (Stripe test mode)');
  console.log('  6. View purchases in dashboard');
  console.log('='.repeat(60));
}

async function main() {
  try {
    await seedCommerceData();
  } catch (error) {
    console.error('❌ Error seeding commerce data:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

main();
