/**
 * StickerNest v2 - Search Routes
 *
 * API routes for searching users, canvases, etc.
 */

import { Router } from 'express';
import * as searchController from '../controllers/search.controller.js';
import { optionalAuth } from '../middleware/auth.middleware.js';

const router = Router();

/**
 * @route GET /api/search/users
 * @desc Search users by username or display name
 * @access Public
 */
router.get('/users', optionalAuth, searchController.searchUsers);

export default router;
