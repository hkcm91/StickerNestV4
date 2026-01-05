/**
 * StickerNest v2 - Admin Routes
 *
 * API routes for admin operations:
 * - Dashboard stats
 * - Content review queue
 * - Approval/rejection workflow
 * - User verification
 */

import { Router, Request, Response } from 'express';
import * as adminController from '../controllers/admin.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { createLimiter } from '../middleware/rateLimit.middleware.js';
import { db } from '../db/index.js';
import { hashPassword } from '../utils/crypto.js';
import { logger } from '../utils/logger.js';

const router = Router();

/**
 * @route POST /api/admin/seed-demo
 * @desc Seed demo shop data (no auth required, uses secret)
 */
router.post('/seed-demo', async (req: Request, res: Response) => {
  const { secret } = req.body;
  if (secret !== 'seed-demo-2024') {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    logger.info('Starting demo shop seed...');

    // 1. Create test creator
    const passwordHash = await hashPassword('TestShop123!');
    const creator = await db.user.upsert({
      where: { email: 'testshop@stickernest.test' },
      update: {},
      create: {
        email: 'testshop@stickernest.test',
        username: 'testshop',
        password: passwordHash,
      },
    });

    // 2. Create demo canvas
    const demoCanvas = await db.canvas.upsert({
      where: { slug: 'demo-shop' },
      update: {},
      create: {
        userId: creator.id,
        name: 'Demo Digital Store',
        slug: 'demo-shop',
        description: 'Interactive demo of the StickerNest commerce system',
        visibility: 'public',
      },
    });

    // 3. Create products
    await db.canvasProduct.upsert({
      where: { id: 'demo-product-1' },
      update: {},
      create: {
        id: 'demo-product-1',
        canvasId: demoCanvas.id,
        creatorId: creator.id,
        name: 'Starter Sticker Pack',
        description: 'Get started with 10 hand-crafted stickers!',
        priceCents: 299,
        downloadUrl: '/api/test-assets/sample-sticker-pack.txt',
        imageUrl: 'https://picsum.photos/seed/demo-starter/400/300',
        productType: 'digital_download',
        active: true,
        downloadLimit: 5,
        sortOrder: 0,
      },
    });
    await db.canvasProduct.upsert({
      where: { id: 'demo-product-2' },
      update: {},
      create: {
        id: 'demo-product-2',
        canvasId: demoCanvas.id,
        creatorId: creator.id,
        name: 'Pro Designer Bundle',
        description: 'Everything you need: 50 stickers, 5 templates!',
        priceCents: 1999,
        downloadUrl: '/api/test-assets/widget-bundle.txt',
        imageUrl: 'https://picsum.photos/seed/demo-pro/400/300',
        productType: 'digital_download',
        active: true,
        downloadLimit: 5,
        sortOrder: 1,
      },
    });

    // 4. Create widgets
    const widgets = [
      { id: 'demo-product-gallery', widgetDefId: 'stickernest.product-gallery', positionX: 20, positionY: 20, width: 600, height: 500 },
      { id: 'demo-checkout-flow', widgetDefId: 'stickernest.checkout-flow', positionX: 640, positionY: 20, width: 380, height: 500 },
      { id: 'demo-customer-login', widgetDefId: 'stickernest.customer-login', positionX: 20, positionY: 540, width: 400, height: 350 },
      { id: 'demo-customer-dashboard', widgetDefId: 'stickernest.customer-dashboard', positionX: 440, positionY: 540, width: 580, height: 350 },
    ];
    for (const w of widgets) {
      await db.widgetInstance.upsert({
        where: { id: w.id },
        update: {},
        create: { ...w, canvasId: demoCanvas.id, zIndex: 1, state: { creatorId: creator.id } },
      });
    }

    // 5. Create test customer
    const customerHash = await hashPassword('TestCustomer123!');
    await db.canvasCustomer.upsert({
      where: { creatorId_email: { creatorId: creator.id, email: 'testcustomer@stickernest.test' } },
      update: {},
      create: {
        creatorId: creator.id,
        email: 'testcustomer@stickernest.test',
        passwordHash: customerHash,
        name: 'Test Customer',
        emailVerified: true,
        authProvider: 'email_password',
      },
    });

    logger.info('Demo shop seeded successfully');
    res.json({ success: true, shopUrl: '/c/demo-shop' });
  } catch (error) {
    logger.error('Seed error:', error);
    res.status(500).json({ error: String(error) });
  }
});

// Admin rate limiter - 60 requests per minute
// Stricter than browse but allows reasonable admin workflow
const adminLimiter = createLimiter(60 * 1000, 60, 'Too many admin requests');

// All admin routes require authentication and rate limiting
router.use(authenticate);
router.use(adminLimiter);

/**
 * @route GET /api/admin/stats
 * @desc Get admin dashboard stats
 * @access Admin
 */
router.get('/stats', adminController.getStats);

/**
 * @route GET /api/admin/review/queue
 * @desc Get review queue
 * @access Admin
 */
router.get('/review/queue', adminController.getReviewQueue);

/**
 * @route POST /api/admin/review/:id/approve
 * @desc Approve an item
 * @access Admin
 */
router.post('/review/:id/approve', adminController.approveItem);

/**
 * @route POST /api/admin/review/:id/reject
 * @desc Reject an item
 * @access Admin
 */
router.post('/review/:id/reject', adminController.rejectItem);

/**
 * @route POST /api/admin/review/:id/request-changes
 * @desc Request changes on an item
 * @access Admin
 */
router.post('/review/:id/request-changes', adminController.requestChanges);

/**
 * @route GET /api/admin/review/:id/history
 * @desc Get review history for an item
 * @access Admin
 */
router.get('/review/:id/history', adminController.getReviewHistory);

/**
 * @route POST /api/admin/items/:id/featured
 * @desc Toggle featured status
 * @access Admin
 */
router.post('/items/:id/featured', adminController.toggleFeatured);

/**
 * @route POST /api/admin/users/:id/verify
 * @desc Verify a creator
 * @access Admin
 */
router.post('/users/:id/verify', adminController.verifyCreator);

/**
 * @route GET /api/admin/flagged
 * @desc Get flagged items
 * @access Admin
 */
router.get('/flagged', adminController.getFlaggedItems);

export default router;
