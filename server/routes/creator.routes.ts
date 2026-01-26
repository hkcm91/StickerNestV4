/**
 * StickerNest v2 - Creator Routes
 *
 * API routes for creator monetization:
 * - Stripe Connect onboarding
 * - Earnings and analytics
 * - Payout requests
 */

import { Router } from 'express';
import * as creatorController from '../controllers/creator.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { royaltyDistributionService } from '../services/royalty-distribution.service.js';
import { log } from '../utils/logger.js';

const router = Router();

// All creator routes require authentication
router.use(authenticate);

/**
 * @route GET /api/creator/account
 * @desc Get creator account status
 * @access Private
 */
router.get('/account', creatorController.getCreatorAccount);

/**
 * @route POST /api/creator/connect/onboard
 * @desc Start Stripe Connect onboarding
 * @access Private
 */
router.post('/connect/onboard', creatorController.startOnboarding);

/**
 * @route GET /api/creator/earnings
 * @desc Get earnings summary
 * @access Private
 */
router.get('/earnings', creatorController.getEarnings);

/**
 * @route GET /api/creator/analytics
 * @desc Get sales analytics
 * @access Private
 */
router.get('/analytics', creatorController.getAnalytics);

/**
 * @route POST /api/creator/payout/request
 * @desc Request a payout
 * @access Private
 */
router.post('/payout/request', creatorController.requestPayout);

/**
 * @route GET /api/creator/dashboard-link
 * @desc Get Stripe Express Dashboard link
 * @access Private
 */
router.get('/dashboard-link', creatorController.getDashboardLink);

/**
 * @route GET /api/creator/items
 * @desc Get creator's items with stats
 * @access Private
 */
router.get('/items', creatorController.getCreatorItems);

// ============================================================================
// ROYALTY ENDPOINTS
// ============================================================================

/**
 * @route GET /api/creator/royalties/received
 * @desc Get royalties received from others using your assets
 * @access Private
 */
router.get('/royalties/received', async (req, res) => {
  try {
    const userId = req.user!.userId;
    const { limit = '20', offset = '0' } = req.query;

    const data = await royaltyDistributionService.getReceivedRoyalties(
      userId,
      { limit: parseInt(limit as string), offset: parseInt(offset as string) }
    );

    res.json({ success: true, ...data });
  } catch (error) {
    log.error('[Creator] Failed to get received royalties:', error as Error);
    res.status(500).json({
      success: false,
      error: 'Failed to get received royalties',
    });
  }
});

/**
 * @route GET /api/creator/royalties/paid
 * @desc Get royalties paid to parent asset creators
 * @access Private
 */
router.get('/royalties/paid', async (req, res) => {
  try {
    const userId = req.user!.userId;
    const { limit = '20', offset = '0' } = req.query;

    const data = await royaltyDistributionService.getPaidRoyalties(
      userId,
      { limit: parseInt(limit as string), offset: parseInt(offset as string) }
    );

    res.json({ success: true, ...data });
  } catch (error) {
    log.error('[Creator] Failed to get paid royalties:', error as Error);
    res.status(500).json({
      success: false,
      error: 'Failed to get paid royalties',
    });
  }
});

/**
 * @route GET /api/creator/royalties/pending
 * @desc Get pending royalties awaiting payout
 * @access Private
 */
router.get('/royalties/pending', async (req, res) => {
  try {
    const userId = req.user!.userId;

    const data = await royaltyDistributionService.getPendingRoyalties(userId);

    res.json({
      success: true,
      data: data || { totalPendingCents: 0, purchases: [] },
    });
  } catch (error) {
    log.error('[Creator] Failed to get pending royalties:', error as Error);
    res.status(500).json({
      success: false,
      error: 'Failed to get pending royalties',
    });
  }
});

export default router;
