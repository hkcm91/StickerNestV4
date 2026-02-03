/**
 * StickerNest v2 - Search Routes
 *
 * API routes for searching users, canvases, widgets, and unified search
 * Phase 3 of the Social Features Roadmap
 */

import { Router } from 'express';
import * as searchController from '../controllers/search.controller.js';
import { optionalAuth } from '../middleware/auth.middleware.js';
import { createLimiter } from '../middleware/rateLimit.middleware.js';

const router = Router();

// Rate limiter for search (more lenient than other endpoints)
const searchLimiter = createLimiter(60 * 1000, 60, 'Too many search requests');

/**
 * @route GET /api/search
 * @desc Unified search across all types (canvases, users, widgets)
 * @query q - Search query string (required)
 * @query type - Filter by type: 'all' | 'canvases' | 'users' | 'widgets' (default: 'all')
 * @query page - Page number (default: 1)
 * @query limit - Results per page (default: 20, max: 100)
 * @access Public
 */
router.get('/', optionalAuth, searchLimiter, searchController.searchAll);

/**
 * @route GET /api/search/canvases
 * @desc Search canvases by name or description
 * @query q - Search query string (required)
 * @query page - Page number (default: 1)
 * @query limit - Results per page (default: 20, max: 100)
 * @access Public (only searches public canvases)
 */
router.get('/canvases', optionalAuth, searchLimiter, searchController.searchCanvases);

/**
 * @route GET /api/search/users
 * @desc Search users by username or display name
 * @query q - Search query string (required)
 * @query page - Page number (default: 1)
 * @query limit - Results per page (default: 20, max: 100)
 * @access Public (respects privacy settings)
 */
router.get('/users', optionalAuth, searchLimiter, searchController.searchUsers);

/**
 * @route GET /api/search/widgets
 * @desc Search widgets by name, type, category, or tags
 * @query q - Search query string (required)
 * @query type - Widget type filter: 'canvas_widget' | 'system_widget' (optional)
 * @query page - Page number (default: 1)
 * @query limit - Results per page (default: 20, max: 100)
 * @access Public (only searches published widgets)
 */
router.get('/widgets', optionalAuth, searchLimiter, searchController.searchWidgets);

/**
 * @route GET /api/search/suggestions
 * @desc Get search suggestions for autocomplete
 * @query q - Search query string (min 2 characters)
 * @access Public
 */
router.get('/suggestions', searchLimiter, searchController.getSuggestions);

export default router;
