/**
 * StickerNest - Comprehensive Storefront Test Database Seed
 *
 * Creates a complete test storefront ecosystem with:
 * - Multiple creator storefronts (digital products, subscriptions, services)
 * - Test customers with varied purchase histories
 * - Marketplace items with pricing tiers
 * - Content gates and access controls
 * - Sample orders, subscriptions, and coupons
 *
 * Run with: npx tsx server/db/seed-storefront.ts
 */

import 'dotenv/config';
import { PrismaClient, MarketplaceItemType, CanvasVisibility } from '@prisma/client';
import { hashPassword } from '../utils/crypto.js';

const prisma = new PrismaClient();

// ============================================
// Test Creators (Storefront Owners)
// ============================================

const TEST_CREATORS = [
  {
    id: 'creator_artisan_001',
    username: 'artisan_stickers',
    email: 'artisan@stickernest.test',
    displayName: 'Artisan Sticker Co.',
    bio: 'Handcrafted digital stickers for creative souls',
    stripeAccountId: 'acct_test_artisan_001', // Test Stripe Connect account
  },
  {
    id: 'creator_widget_wizard_002',
    username: 'widget_wizard',
    email: 'wizard@stickernest.test',
    displayName: 'Widget Wizard',
    bio: 'Premium interactive widgets for power users',
    stripeAccountId: 'acct_test_wizard_002',
  },
  {
    id: 'creator_template_studio_003',
    username: 'template_studio',
    email: 'studio@stickernest.test',
    displayName: 'Template Studio Pro',
    bio: 'Professional canvas templates for every occasion',
    stripeAccountId: 'acct_test_studio_003',
  },
  {
    id: 'creator_saas_builder_004',
    username: 'saas_builder',
    email: 'saas@stickernest.test',
    displayName: 'SaaS Builder Tools',
    bio: 'Build your own SaaS on StickerNest',
    stripeAccountId: 'acct_test_saas_004',
  },
];

// ============================================
// Test Customers
// ============================================

const TEST_CUSTOMERS = [
  {
    id: 'customer_free_001',
    email: 'freeuser@test.com',
    name: 'Free User',
    hasSubscription: false,
    totalSpent: 0,
  },
  {
    id: 'customer_casual_002',
    email: 'casual@test.com',
    name: 'Casual Buyer',
    hasSubscription: false,
    totalSpent: 2499, // $24.99
  },
  {
    id: 'customer_subscriber_003',
    email: 'subscriber@test.com',
    name: 'Active Subscriber',
    hasSubscription: true,
    subscriptionTier: 'pro',
    totalSpent: 9999, // $99.99
  },
  {
    id: 'customer_whale_004',
    email: 'whale@test.com',
    name: 'Power User',
    hasSubscription: true,
    subscriptionTier: 'enterprise',
    totalSpent: 49999, // $499.99
  },
  {
    id: 'customer_churned_005',
    email: 'churned@test.com',
    name: 'Churned Subscriber',
    hasSubscription: false,
    previousSubscriptionTier: 'pro',
    totalSpent: 5999,
  },
];

// ============================================
// Storefront Canvases
// ============================================

const STOREFRONT_CANVASES = [
  // Artisan Sticker Shop - Digital Downloads
  {
    id: 'canvas_artisan_shop_001',
    creatorId: 'creator_artisan_001',
    title: 'Artisan Sticker Shop',
    slug: 'artisan-stickers',
    description: 'Beautiful handcrafted digital stickers for your creative projects',
    shopType: 'digital_downloads',
    backgroundConfig: {
      type: 'gradient',
      gradient: {
        type: 'linear',
        angle: 135,
        stops: [
          { offset: 0, color: '#667eea' },
          { offset: 1, color: '#764ba2' },
        ],
      },
    },
  },
  // Widget Wizard - Subscription SaaS
  {
    id: 'canvas_wizard_saas_001',
    creatorId: 'creator_widget_wizard_002',
    title: 'Widget Wizard Pro',
    slug: 'widget-wizard-pro',
    description: 'Premium interactive widgets with monthly updates',
    shopType: 'subscription_saas',
    backgroundConfig: {
      type: 'gradient',
      gradient: {
        type: 'radial',
        stops: [
          { offset: 0, color: '#0f0c29' },
          { offset: 0.5, color: '#302b63' },
          { offset: 1, color: '#24243e' },
        ],
      },
    },
  },
  // Template Studio - Mixed (One-time + Subscription)
  {
    id: 'canvas_template_shop_001',
    creatorId: 'creator_template_studio_003',
    title: 'Template Studio',
    slug: 'template-studio',
    description: 'Professional canvas templates - buy individually or subscribe for all access',
    shopType: 'mixed',
    backgroundConfig: {
      type: 'solid',
      color: '#1a1a2e',
    },
  },
  // SaaS Builder - Tiered Subscriptions
  {
    id: 'canvas_saas_platform_001',
    creatorId: 'creator_saas_builder_004',
    title: 'Canvas App Builder',
    slug: 'canvas-app-builder',
    description: 'Build and deploy your own canvas-based applications',
    shopType: 'tiered_subscription',
    backgroundConfig: {
      type: 'gradient',
      gradient: {
        type: 'linear',
        angle: 180,
        stops: [
          { offset: 0, color: '#11998e' },
          { offset: 1, color: '#38ef7d' },
        ],
      },
    },
  },
];

// ============================================
// Products (Canvas Storefronts)
// ============================================

const STOREFRONT_PRODUCTS = [
  // Artisan Sticker Shop Products (Digital Downloads)
  {
    id: 'product_artisan_001',
    canvasId: 'canvas_artisan_shop_001',
    creatorId: 'creator_artisan_001',
    name: 'Kawaii Animals Pack',
    description: 'Adorable animal stickers in kawaii style. Includes 25 unique designs in PNG and SVG formats.',
    priceCents: 499,
    compareAtPriceCents: 999,
    productType: 'digital_download',
    downloadUrl: '/api/downloads/kawaii-animals.zip',
    imageUrl: 'https://picsum.photos/seed/kawaii/400/300',
    category: 'stickers',
    tags: ['kawaii', 'animals', 'cute', 'png', 'svg'],
    trackInventory: false,
    active: true,
  },
  {
    id: 'product_artisan_002',
    canvasId: 'canvas_artisan_shop_001',
    creatorId: 'creator_artisan_001',
    name: 'Retro Vibes Collection',
    description: '80s and 90s inspired sticker pack with neon colors and vintage aesthetics.',
    priceCents: 699,
    productType: 'digital_download',
    downloadUrl: '/api/downloads/retro-vibes.zip',
    imageUrl: 'https://picsum.photos/seed/retro/400/300',
    category: 'stickers',
    tags: ['retro', '80s', '90s', 'neon', 'vintage'],
    trackInventory: false,
    active: true,
  },
  {
    id: 'product_artisan_003',
    canvasId: 'canvas_artisan_shop_001',
    creatorId: 'creator_artisan_001',
    name: 'Complete Sticker Bundle',
    description: 'Get all current and future sticker packs! Over 200 stickers included.',
    priceCents: 2499,
    compareAtPriceCents: 4999,
    productType: 'digital_download',
    downloadUrl: '/api/downloads/complete-bundle.zip',
    imageUrl: 'https://picsum.photos/seed/bundle/400/300',
    category: 'bundles',
    tags: ['bundle', 'complete', 'all-access'],
    trackInventory: true,
    inventoryCount: 100,
    active: true,
  },
  {
    id: 'product_artisan_free_001',
    canvasId: 'canvas_artisan_shop_001',
    creatorId: 'creator_artisan_001',
    name: 'Free Sample Pack',
    description: 'Try before you buy! 5 free stickers from our collection.',
    priceCents: 0,
    productType: 'digital_download',
    downloadUrl: '/api/downloads/free-sample.zip',
    imageUrl: 'https://picsum.photos/seed/free/400/300',
    category: 'free',
    tags: ['free', 'sample', 'try'],
    trackInventory: false,
    active: true,
  },

  // Widget Wizard Products (Subscriptions)
  {
    id: 'product_wizard_basic_001',
    canvasId: 'canvas_wizard_saas_001',
    creatorId: 'creator_widget_wizard_002',
    name: 'Widget Wizard Basic',
    description: 'Access to 10 premium widgets with monthly updates. Perfect for hobbyists.',
    priceCents: 999,
    productType: 'subscription',
    billingInterval: 'month',
    imageUrl: 'https://picsum.photos/seed/wizard-basic/400/300',
    category: 'subscription',
    tags: ['subscription', 'widgets', 'basic'],
    features: ['10 premium widgets', 'Monthly updates', 'Community support'],
    active: true,
  },
  {
    id: 'product_wizard_pro_001',
    canvasId: 'canvas_wizard_saas_001',
    creatorId: 'creator_widget_wizard_002',
    name: 'Widget Wizard Pro',
    description: 'Unlimited access to all widgets + priority support + custom requests.',
    priceCents: 2499,
    productType: 'subscription',
    billingInterval: 'month',
    imageUrl: 'https://picsum.photos/seed/wizard-pro/400/300',
    category: 'subscription',
    tags: ['subscription', 'widgets', 'pro', 'unlimited'],
    features: ['Unlimited widgets', 'Priority support', 'Custom widget requests', 'Early access'],
    active: true,
  },
  {
    id: 'product_wizard_lifetime_001',
    canvasId: 'canvas_wizard_saas_001',
    creatorId: 'creator_widget_wizard_002',
    name: 'Widget Wizard Lifetime',
    description: 'One-time purchase for lifetime access to all current and future widgets.',
    priceCents: 19999,
    compareAtPriceCents: 29999,
    productType: 'one_time',
    imageUrl: 'https://picsum.photos/seed/wizard-lifetime/400/300',
    category: 'lifetime',
    tags: ['lifetime', 'widgets', 'one-time'],
    features: ['Lifetime access', 'All current widgets', 'All future widgets', 'Priority support'],
    trackInventory: true,
    inventoryCount: 50,
    active: true,
  },

  // Template Studio Products (Mixed)
  {
    id: 'product_template_single_001',
    canvasId: 'canvas_template_shop_001',
    creatorId: 'creator_template_studio_003',
    name: 'Business Dashboard Template',
    description: 'Professional dashboard template with charts, metrics, and KPI widgets.',
    priceCents: 1499,
    productType: 'digital_download',
    downloadUrl: '/api/downloads/business-dashboard.json',
    imageUrl: 'https://picsum.photos/seed/dashboard/400/300',
    category: 'templates',
    tags: ['template', 'dashboard', 'business', 'professional'],
    active: true,
  },
  {
    id: 'product_template_single_002',
    canvasId: 'canvas_template_shop_001',
    creatorId: 'creator_template_studio_003',
    name: 'Creative Portfolio Template',
    description: 'Showcase your work with this stunning portfolio template.',
    priceCents: 999,
    productType: 'digital_download',
    downloadUrl: '/api/downloads/portfolio-template.json',
    imageUrl: 'https://picsum.photos/seed/portfolio/400/300',
    category: 'templates',
    tags: ['template', 'portfolio', 'creative', 'showcase'],
    active: true,
  },
  {
    id: 'product_template_allaccess_001',
    canvasId: 'canvas_template_shop_001',
    creatorId: 'creator_template_studio_003',
    name: 'All-Access Pass',
    description: 'Unlimited access to all templates - current and future!',
    priceCents: 1999,
    productType: 'subscription',
    billingInterval: 'month',
    imageUrl: 'https://picsum.photos/seed/allaccess/400/300',
    category: 'subscription',
    tags: ['subscription', 'templates', 'all-access'],
    features: ['All current templates', 'New templates monthly', 'Cancel anytime'],
    active: true,
  },

  // SaaS Builder Products (Tiered Subscriptions)
  {
    id: 'product_saas_starter_001',
    canvasId: 'canvas_saas_platform_001',
    creatorId: 'creator_saas_builder_004',
    name: 'Starter Plan',
    description: 'Perfect for small projects. 1 published app, 100 monthly users.',
    priceCents: 0,
    productType: 'subscription',
    billingInterval: 'month',
    imageUrl: 'https://picsum.photos/seed/starter/400/300',
    category: 'subscription',
    tier: 'starter',
    tags: ['free', 'starter', 'saas'],
    features: ['1 published app', '100 monthly users', 'Community support', 'Basic analytics'],
    limits: { apps: 1, monthlyUsers: 100, storage: '100MB' },
    active: true,
  },
  {
    id: 'product_saas_pro_001',
    canvasId: 'canvas_saas_platform_001',
    creatorId: 'creator_saas_builder_004',
    name: 'Pro Plan',
    description: 'For growing businesses. 5 apps, 1000 monthly users, priority support.',
    priceCents: 4999,
    productType: 'subscription',
    billingInterval: 'month',
    imageUrl: 'https://picsum.photos/seed/pro-saas/400/300',
    category: 'subscription',
    tier: 'pro',
    tags: ['pro', 'saas', 'business'],
    features: ['5 published apps', '1000 monthly users', 'Priority support', 'Advanced analytics', 'Custom domain'],
    limits: { apps: 5, monthlyUsers: 1000, storage: '1GB' },
    active: true,
  },
  {
    id: 'product_saas_enterprise_001',
    canvasId: 'canvas_saas_platform_001',
    creatorId: 'creator_saas_builder_004',
    name: 'Enterprise Plan',
    description: 'Unlimited everything. White-label, dedicated support, SLA.',
    priceCents: 19999,
    productType: 'subscription',
    billingInterval: 'month',
    imageUrl: 'https://picsum.photos/seed/enterprise/400/300',
    category: 'subscription',
    tier: 'enterprise',
    tags: ['enterprise', 'saas', 'unlimited'],
    features: ['Unlimited apps', 'Unlimited users', 'Dedicated support', 'White-label', '99.9% SLA', 'Custom integrations'],
    limits: { apps: -1, monthlyUsers: -1, storage: 'unlimited' },
    active: true,
  },
];

// ============================================
// Marketplace Items (Platform-wide)
// ============================================

const MARKETPLACE_ITEMS = [
  // Free Official Widgets
  {
    id: 'mkt_official_timer',
    authorId: 'user_official_stickernest',
    slug: 'timer-widget',
    name: 'Timer Widget',
    description: 'Beautiful countdown/stopwatch with circular progress display.',
    shortDescription: 'Countdown & stopwatch timer',
    itemType: 'canvas_widget' as const,
    category: 'productivity',
    tags: ['timer', 'countdown', 'free', 'official'],
    isFree: true,
    isOfficial: true,
    isFeatured: true,
    isVerified: true,
  },
  // Paid Community Widgets
  {
    id: 'mkt_community_analytics',
    authorId: 'creator_widget_wizard_002',
    slug: 'analytics-dashboard-widget',
    name: 'Analytics Dashboard',
    description: 'Track visitors, engagement, and conversions on your canvas.',
    shortDescription: 'Canvas analytics & metrics',
    itemType: 'canvas_widget' as const,
    category: 'analytics',
    tags: ['analytics', 'dashboard', 'metrics', 'premium'],
    isFree: false,
    priceCents: 1999,
    isOfficial: false,
    isFeatured: true,
    isVerified: true,
  },
  {
    id: 'mkt_community_checkout',
    authorId: 'creator_saas_builder_004',
    slug: 'checkout-flow-widget',
    name: 'Checkout Flow Widget',
    description: 'Complete checkout experience with Stripe integration.',
    shortDescription: 'Stripe-powered checkout',
    itemType: 'canvas_widget' as const,
    category: 'commerce',
    tags: ['checkout', 'stripe', 'commerce', 'premium'],
    isFree: false,
    priceCents: 2999,
    isOfficial: false,
    isFeatured: true,
    isVerified: true,
  },
  // Subscription Widget
  {
    id: 'mkt_subscription_social',
    authorId: 'creator_widget_wizard_002',
    slug: 'social-feed-pro',
    name: 'Social Feed Pro',
    description: 'Display social media feeds with auto-refresh and filtering.',
    shortDescription: 'Social media integration',
    itemType: 'canvas_widget' as const,
    category: 'social',
    tags: ['social', 'feed', 'twitter', 'instagram'],
    isFree: false,
    priceCents: 499,
    priceType: 'monthly' as const,
    isOfficial: false,
    isFeatured: false,
    isVerified: true,
  },
  // Sticker Packs
  {
    id: 'mkt_sticker_pack_kawaii',
    authorId: 'creator_artisan_001',
    slug: 'kawaii-sticker-pack',
    name: 'Kawaii Sticker Pack',
    description: '50 adorable kawaii stickers in multiple formats.',
    shortDescription: 'Cute kawaii stickers',
    itemType: 'sticker_pack' as const,
    category: 'stickers',
    tags: ['kawaii', 'cute', 'stickers', 'png', 'svg'],
    isFree: false,
    priceCents: 799,
    isOfficial: false,
    isFeatured: true,
    isVerified: false,
  },
  // Templates
  {
    id: 'mkt_template_portfolio',
    authorId: 'creator_template_studio_003',
    slug: 'portfolio-canvas-template',
    name: 'Portfolio Canvas Template',
    description: 'Professional portfolio template with customizable sections.',
    shortDescription: 'Portfolio showcase template',
    itemType: 'template' as const,
    category: 'templates',
    tags: ['portfolio', 'template', 'professional'],
    isFree: false,
    priceCents: 1499,
    isOfficial: false,
    isFeatured: true,
    isVerified: true,
  },
  // Pipelines
  {
    id: 'mkt_pipeline_email',
    authorId: 'creator_saas_builder_004',
    slug: 'email-automation-pipeline',
    name: 'Email Automation Pipeline',
    description: 'Connect form submissions to email notifications.',
    shortDescription: 'Form to email automation',
    itemType: 'pipeline' as const,
    category: 'automation',
    tags: ['email', 'automation', 'pipeline', 'forms'],
    isFree: false,
    priceCents: 999,
    isOfficial: false,
    isFeatured: false,
    isVerified: true,
  },
];

// ============================================
// Coupons
// ============================================

const COUPONS = [
  {
    id: 'coupon_welcome_10',
    creatorId: 'creator_artisan_001',
    code: 'WELCOME10',
    discountType: 'percentage' as const,
    discountValue: 10,
    maxUses: 1000,
    usedCount: 47,
    minPurchaseCents: 0,
    expiresAt: new Date('2026-12-31'),
    active: true,
  },
  {
    id: 'coupon_summer_sale',
    creatorId: 'creator_artisan_001',
    code: 'SUMMER25',
    discountType: 'percentage' as const,
    discountValue: 25,
    maxUses: 500,
    usedCount: 123,
    minPurchaseCents: 1000,
    expiresAt: new Date('2026-08-31'),
    active: true,
  },
  {
    id: 'coupon_flat_5',
    creatorId: 'creator_widget_wizard_002',
    code: 'FLAT5',
    discountType: 'fixed' as const,
    discountValue: 500, // $5 off
    maxUses: 200,
    usedCount: 88,
    minPurchaseCents: 1500,
    expiresAt: new Date('2026-06-30'),
    active: true,
  },
  {
    id: 'coupon_first_month_free',
    creatorId: 'creator_saas_builder_004',
    code: 'FIRSTMONTHFREE',
    discountType: 'percentage' as const,
    discountValue: 100,
    maxUses: 100,
    usedCount: 34,
    minPurchaseCents: 0,
    appliesTo: 'first_subscription_period',
    expiresAt: new Date('2026-12-31'),
    active: true,
  },
];

// ============================================
// Content Gates
// ============================================

const CONTENT_GATES = [
  {
    id: 'gate_wizard_premium',
    canvasId: 'canvas_wizard_saas_001',
    name: 'Premium Widget Access',
    gateType: 'subscription' as const,
    requiredProductId: 'product_wizard_pro_001',
    message: 'Subscribe to Widget Wizard Pro to access premium widgets.',
  },
  {
    id: 'gate_template_allaccess',
    canvasId: 'canvas_template_shop_001',
    name: 'All-Access Template Gate',
    gateType: 'subscription' as const,
    requiredProductId: 'product_template_allaccess_001',
    message: 'Subscribe to All-Access Pass for unlimited templates.',
  },
  {
    id: 'gate_saas_pro',
    canvasId: 'canvas_saas_platform_001',
    name: 'Pro Features Gate',
    gateType: 'tier' as const,
    requiredTier: 'pro',
    message: 'Upgrade to Pro plan to unlock this feature.',
  },
  {
    id: 'gate_download_purchase',
    canvasId: 'canvas_artisan_shop_001',
    name: 'Download Gate',
    gateType: 'purchase' as const,
    requiredProductId: 'product_artisan_001',
    message: 'Purchase this sticker pack to download.',
  },
];

// ============================================
// Sample Orders (Historical Data)
// ============================================

const generateOrders = (customerId: string, creatorId: string, canvasId: string, productId: string, count: number) => {
  const orders = [];
  const statuses = ['paid', 'paid', 'paid', 'refunded', 'paid'] as const;

  for (let i = 0; i < count; i++) {
    const daysAgo = Math.floor(Math.random() * 90);
    const orderDate = new Date();
    orderDate.setDate(orderDate.getDate() - daysAgo);

    orders.push({
      id: `order_${customerId}_${productId}_${i}`,
      orderNumber: `ORD-${Date.now()}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
      canvasId,
      productId,
      creatorId,
      customerId,
      customerEmail: `${customerId}@test.com`,
      customerName: `Customer ${customerId}`,
      amountCents: STOREFRONT_PRODUCTS.find(p => p.id === productId)?.priceCents || 999,
      currency: 'usd',
      status: statuses[i % statuses.length],
      createdAt: orderDate,
      fulfilledAt: orderDate,
      downloadCount: Math.floor(Math.random() * 3),
    });
  }
  return orders;
};

// ============================================
// Main Seed Function
// ============================================

async function seedStorefrontData() {
  console.log('🏪 Seeding comprehensive storefront test data...\n');

  // 1. Create test password hash
  const passwordHash = await hashPassword('TestStore123!');

  // 2. Create Creators
  console.log('👤 Creating test creators...');
  for (const creator of TEST_CREATORS) {
    await prisma.user.upsert({
      where: { email: creator.email },
      update: { displayName: creator.displayName },
      create: {
        id: creator.id,
        username: creator.username,
        email: creator.email,
        password: passwordHash,
        displayName: creator.displayName,
      },
    });

    // Create creator account for Stripe Connect
    await prisma.creatorAccount.upsert({
      where: { userId: creator.id },
      update: {},
      create: {
        userId: creator.id,
        stripeAccountId: creator.stripeAccountId,
        stripeAccountStatus: 'active',
        payoutsEnabled: true,
        chargesEnabled: true,
        platformFeePercent: 15,
      },
    });

    console.log(`   ✓ Creator: ${creator.displayName} (${creator.email})`);
  }

  // Create official StickerNest user if not exists
  await prisma.user.upsert({
    where: { email: 'official@stickernest.dev' },
    update: {},
    create: {
      id: 'user_official_stickernest',
      username: 'StickerNest',
      email: 'official@stickernest.dev',
      password: null,
      displayName: 'StickerNest Official',
    },
  });

  // 3. Create Storefront Canvases
  console.log('\n🎨 Creating storefront canvases...');
  for (const canvas of STOREFRONT_CANVASES) {
    await prisma.canvas.upsert({
      where: { id: canvas.id },
      update: {},
      create: {
        id: canvas.id,
        userId: canvas.creatorId,
        name: canvas.title,
        slug: canvas.slug,
        description: canvas.description,
        visibility: 'public' as CanvasVisibility,
        width: 1920,
        height: 1080,
        backgroundConfig: canvas.backgroundConfig,
        settings: { gridEnabled: true, snapToGrid: true, gridSize: 20 },
        metadata: {
          commerce: {
            enabled: true,
            shopType: canvas.shopType,
            stripeConnected: true,
          },
        },
      },
    });
    console.log(`   ✓ Canvas: "${canvas.title}" (/c/${canvas.slug})`);
  }

  // 4. Create Products
  console.log('\n📦 Creating storefront products...');
  for (const product of STOREFRONT_PRODUCTS) {
    await prisma.canvasProduct.upsert({
      where: { id: product.id },
      update: {},
      create: {
        id: product.id,
        canvasId: product.canvasId,
        creatorId: product.creatorId,
        name: product.name,
        description: product.description,
        priceCents: product.priceCents,
        compareAtPriceCents: product.compareAtPriceCents || null,
        productType: product.productType as any,
        billingInterval: product.billingInterval as any || null,
        downloadUrl: product.downloadUrl || null,
        imageUrl: product.imageUrl,
        trackInventory: product.trackInventory || false,
        inventoryCount: product.inventoryCount || null,
        active: product.active,
        sortOrder: STOREFRONT_PRODUCTS.indexOf(product),
        downloadLimit: 5,
        metadata: {
          category: product.category,
          tags: product.tags,
          features: (product as any).features || null,
          tier: (product as any).tier || null,
          limits: (product as any).limits || null,
        },
      },
    });
    console.log(`   ✓ Product: "${product.name}" ($${(product.priceCents / 100).toFixed(2)})`);
  }

  // 5. Create Customers
  console.log('\n👥 Creating test customers...');
  for (const customer of TEST_CUSTOMERS) {
    const customerPasswordHash = await hashPassword('Customer123!');

    // Create customer for each creator
    for (const creator of TEST_CREATORS) {
      await prisma.canvasCustomer.upsert({
        where: {
          creatorId_email: {
            creatorId: creator.id,
            email: customer.email,
          },
        },
        update: {},
        create: {
          id: `${customer.id}_${creator.id}`,
          creatorId: creator.id,
          email: customer.email,
          passwordHash: customerPasswordHash,
          name: customer.name,
          emailVerified: true,
          metadata: {
            hasSubscription: customer.hasSubscription,
            subscriptionTier: (customer as any).subscriptionTier || null,
            totalSpent: customer.totalSpent,
          },
        },
      });
    }
    console.log(`   ✓ Customer: ${customer.name} (${customer.email})`);
  }

  // 6. Create Marketplace Items
  console.log('\n🛍️ Creating marketplace items...');
  for (const item of MARKETPLACE_ITEMS) {
    await prisma.marketplaceItem.upsert({
      where: { slug: item.slug },
      update: {},
      create: {
        id: item.id,
        authorId: item.authorId,
        slug: item.slug,
        name: item.name,
        description: item.description,
        shortDescription: item.shortDescription,
        itemType: item.itemType as MarketplaceItemType,
        category: item.category,
        tags: item.tags,
        isFree: item.isFree,
        priceCents: item.priceCents || null,
        priceType: (item as any).priceType || 'one_time',
        isOfficial: item.isOfficial,
        isFeatured: item.isFeatured,
        isVerified: item.isVerified,
        isPublished: true,
        license: 'standard',
      },
    });
    console.log(`   ✓ Marketplace: "${item.name}" (${item.isFree ? 'Free' : '$' + ((item.priceCents || 0) / 100).toFixed(2)})`);
  }

  // 7. Create Coupons
  console.log('\n🎟️ Creating coupons...');
  for (const coupon of COUPONS) {
    await prisma.coupon.upsert({
      where: { id: coupon.id },
      update: {},
      create: {
        id: coupon.id,
        creatorId: coupon.creatorId,
        code: coupon.code,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue,
        maxUses: coupon.maxUses,
        usedCount: coupon.usedCount,
        minPurchaseCents: coupon.minPurchaseCents,
        expiresAt: coupon.expiresAt,
        active: coupon.active,
        metadata: {
          appliesTo: (coupon as any).appliesTo || null,
        },
      },
    });
    console.log(`   ✓ Coupon: ${coupon.code} (${coupon.discountType === 'percentage' ? coupon.discountValue + '%' : '$' + (coupon.discountValue / 100).toFixed(2)} off)`);
  }

  // 8. Create Content Gates
  console.log('\n🚪 Creating content gates...');
  for (const gate of CONTENT_GATES) {
    await prisma.contentGate.upsert({
      where: { id: gate.id },
      update: {},
      create: {
        id: gate.id,
        canvasId: gate.canvasId,
        name: gate.name,
        gateType: gate.gateType,
        config: {
          requiredProductId: (gate as any).requiredProductId || null,
          requiredTier: (gate as any).requiredTier || null,
          message: gate.message,
        },
        active: true,
      },
    });
    console.log(`   ✓ Gate: "${gate.name}" (${gate.gateType})`);
  }

  // 9. Create Sample Orders
  console.log('\n🧾 Creating sample orders...');
  const sampleOrders = [
    ...generateOrders('customer_casual_002', 'creator_artisan_001', 'canvas_artisan_shop_001', 'product_artisan_001', 3),
    ...generateOrders('customer_subscriber_003', 'creator_widget_wizard_002', 'canvas_wizard_saas_001', 'product_wizard_pro_001', 5),
    ...generateOrders('customer_whale_004', 'creator_saas_builder_004', 'canvas_saas_platform_001', 'product_saas_enterprise_001', 8),
  ];

  for (const order of sampleOrders) {
    try {
      await prisma.canvasOrder.upsert({
        where: { id: order.id },
        update: {},
        create: order as any,
      });
    } catch (e) {
      // Skip if order already exists
    }
  }
  console.log(`   ✓ Created ${sampleOrders.length} sample orders`);

  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('✅ Storefront test data seeded successfully!\n');
  console.log('Test Credentials:');
  console.log('─'.repeat(40));
  console.log('Creators (login at /login):');
  for (const creator of TEST_CREATORS) {
    console.log(`  ${creator.displayName}`);
    console.log(`    Email:    ${creator.email}`);
    console.log(`    Password: TestStore123!`);
  }
  console.log('');
  console.log('Customers (login at storefront):');
  for (const customer of TEST_CUSTOMERS) {
    console.log(`  ${customer.name}`);
    console.log(`    Email:    ${customer.email}`);
    console.log(`    Password: Customer123!`);
  }
  console.log('');
  console.log('Storefront URLs:');
  console.log('─'.repeat(40));
  for (const canvas of STOREFRONT_CANVASES) {
    console.log(`  ${canvas.title}: /c/${canvas.slug}`);
  }
  console.log('');
  console.log('Test Coupons:');
  console.log('─'.repeat(40));
  for (const coupon of COUPONS) {
    console.log(`  ${coupon.code} - ${coupon.discountType === 'percentage' ? coupon.discountValue + '% off' : '$' + (coupon.discountValue / 100).toFixed(2) + ' off'}`);
  }
  console.log('='.repeat(60));
}

async function main() {
  try {
    await seedStorefrontData();
  } catch (error) {
    console.error('❌ Error seeding storefront data:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

main();
