/**
 * User Profile & Follow Flow E2E Test
 *
 * Tests the complete flow of:
 * 1. Opening user search
 * 2. Searching for a user
 * 3. Following a user
 * 4. Navigating to their profile
 * 5. Viewing their public canvases
 *
 * This test helps identify where the flow breaks down in practice.
 */

import { test, expect, Page } from '@playwright/test';

// Test configuration
const TEST_CONFIG = {
  // Set to true to run against a real backend, false for mocked/local mode
  useRealBackend: false,
  // Timeouts
  navigationTimeout: 10000,
  actionTimeout: 5000,
};

test.describe('User Profile & Follow Flow', () => {

  test.beforeEach(async ({ page }) => {
    // Set longer timeout for navigation
    page.setDefaultTimeout(TEST_CONFIG.navigationTimeout);
  });

  test('Step 1: Can access own profile page', async ({ page }) => {
    // Navigate to profile page
    await page.goto('/profile');

    // Should either show profile or redirect to login
    const url = page.url();

    // Check what happened
    if (url.includes('/login')) {
      console.log('FINDING: /profile redirects to /login when not authenticated');
      // This is expected behavior - need to be logged in
      await expect(page.locator('text=Sign in')).toBeVisible({ timeout: 5000 });
    } else if (url.includes('/u/')) {
      console.log('FINDING: /profile redirects to /u/:username when authenticated');
      // This is the expected behavior when logged in
      await expect(page.locator('[data-testid="profile-header"], .profile-header, h1')).toBeVisible({ timeout: 5000 });
    } else {
      console.log(`FINDING: /profile lands on unexpected URL: ${url}`);
      // Take screenshot for debugging
      await page.screenshot({ path: 'test-results/profile-unexpected-url.png' });
    }
  });

  test('Step 2: Can access another user profile directly', async ({ page }) => {
    // Try to access a user profile directly
    await page.goto('/u/testuser');

    // Wait for page to load
    await page.waitForLoadState('networkidle');

    const url = page.url();

    // Check for profile content or error state
    const hasProfileHeader = await page.locator('h1').first().isVisible().catch(() => false);
    const hasError = await page.locator('text=Profile Not Found, text=not found, text=error').first().isVisible().catch(() => false);
    const hasLoading = await page.locator('text=Loading').first().isVisible().catch(() => false);

    console.log('FINDING: /u/testuser page state:', {
      url,
      hasProfileHeader,
      hasError,
      hasLoading,
    });

    await page.screenshot({ path: 'test-results/user-profile-direct-access.png' });
  });

  test('Step 3: Find People button exists on profile page', async ({ page }) => {
    // Go to a profile page (own or other)
    await page.goto('/profile');
    await page.waitForLoadState('networkidle');

    // Look for the "Find People" button
    const findPeopleButton = page.locator('button:has-text("Find People"), button:has-text("Find"), [aria-label*="search"], [aria-label*="Find"]');
    const searchIcon = page.locator('button svg[class*="search"], button:has(svg) >> text=search');

    const hasFindPeople = await findPeopleButton.first().isVisible().catch(() => false);
    const hasSearchIcon = await searchIcon.first().isVisible().catch(() => false);

    console.log('FINDING: Search UI elements:', {
      hasFindPeopleButton: hasFindPeople,
      hasSearchIcon: hasSearchIcon,
    });

    await page.screenshot({ path: 'test-results/find-people-button.png' });

    // Try to find any clickable element that might open search
    const allButtons = await page.locator('button').all();
    console.log(`FINDING: Total buttons on page: ${allButtons.length}`);
  });

  test('Step 4: User Search Modal opens and functions', async ({ page }) => {
    await page.goto('/profile');
    await page.waitForLoadState('networkidle');

    // Try multiple selectors for the search button
    const searchTriggers = [
      'button:has-text("Find People")',
      'button:has-text("Find")',
      '[data-testid="user-search-button"]',
      'button[aria-label*="search" i]',
      'button[aria-label*="find" i]',
    ];

    let searchOpened = false;

    for (const selector of searchTriggers) {
      const button = page.locator(selector).first();
      if (await button.isVisible().catch(() => false)) {
        console.log(`FINDING: Found search trigger with selector: ${selector}`);
        await button.click();

        // Wait for modal to appear
        await page.waitForTimeout(500);

        // Check if modal opened
        const modal = page.locator('[role="dialog"], .modal, [data-testid="user-search-modal"]');
        const searchInput = page.locator('input[type="search"], input[placeholder*="search" i], input[placeholder*="find" i]');

        if (await modal.isVisible().catch(() => false) || await searchInput.isVisible().catch(() => false)) {
          searchOpened = true;
          console.log('FINDING: Search modal opened successfully');
          break;
        }
      }
    }

    if (!searchOpened) {
      console.log('FINDING: Could not open search modal with any known selector');
    }

    await page.screenshot({ path: 'test-results/search-modal-state.png' });
  });

  test('Step 5: Can search for users', async ({ page }) => {
    await page.goto('/profile');
    await page.waitForLoadState('networkidle');

    // Open search (try Find People button first)
    const findPeopleBtn = page.locator('button:has-text("Find People")').first();
    if (await findPeopleBtn.isVisible().catch(() => false)) {
      await findPeopleBtn.click();
      await page.waitForTimeout(500);
    }

    // Find search input
    const searchInput = page.locator('input[type="search"], input[placeholder*="search" i], input[placeholder*="user" i]').first();

    if (await searchInput.isVisible().catch(() => false)) {
      // Type a search query
      await searchInput.fill('test');
      await page.waitForTimeout(1000); // Wait for debounced search

      // Check for results
      const results = page.locator('[data-testid="search-result"], .search-result, [role="listitem"]');
      const noResults = page.locator('text=No results, text=No users found');
      const loading = page.locator('text=Loading, text=Searching');

      const resultCount = await results.count();
      const hasNoResults = await noResults.first().isVisible().catch(() => false);
      const isLoading = await loading.first().isVisible().catch(() => false);

      console.log('FINDING: Search results state:', {
        resultCount,
        hasNoResults,
        isLoading,
      });
    } else {
      console.log('FINDING: Search input not found');
    }

    await page.screenshot({ path: 'test-results/search-results.png' });
  });

  test('Step 6: Follow button exists and is clickable', async ({ page }) => {
    // Go directly to another user's profile
    await page.goto('/u/testuser');
    await page.waitForLoadState('networkidle');

    // Look for follow button
    const followButton = page.locator('button:has-text("Follow"):not(:has-text("Following")):not(:has-text("Unfollow"))');
    const followingButton = page.locator('button:has-text("Following")');
    const unfollowButton = page.locator('button:has-text("Unfollow")');

    const hasFollow = await followButton.first().isVisible().catch(() => false);
    const hasFollowing = await followingButton.first().isVisible().catch(() => false);
    const hasUnfollow = await unfollowButton.first().isVisible().catch(() => false);

    console.log('FINDING: Follow button state:', {
      hasFollowButton: hasFollow,
      hasFollowingButton: hasFollowing,
      hasUnfollowButton: hasUnfollow,
    });

    // If follow button exists, try clicking it
    if (hasFollow) {
      await followButton.first().click();
      await page.waitForTimeout(1000);

      // Check if state changed
      const nowFollowing = await followingButton.first().isVisible().catch(() => false);
      console.log(`FINDING: After clicking Follow, now showing Following: ${nowFollowing}`);
    }

    await page.screenshot({ path: 'test-results/follow-button-state.png' });
  });

  test('Step 7: Profile shows public canvases tab', async ({ page }) => {
    await page.goto('/u/testuser');
    await page.waitForLoadState('networkidle');

    // Look for tabs
    const publicTab = page.locator('button:has-text("Public"), [role="tab"]:has-text("Public")');
    const privateTab = page.locator('button:has-text("Private"), [role="tab"]:has-text("Private")');
    const favoritesTab = page.locator('button:has-text("Favorites"), [role="tab"]:has-text("Favorites")');

    const hasPublicTab = await publicTab.first().isVisible().catch(() => false);
    const hasPrivateTab = await privateTab.first().isVisible().catch(() => false);
    const hasFavoritesTab = await favoritesTab.first().isVisible().catch(() => false);

    console.log('FINDING: Profile tabs visibility:', {
      hasPublicTab,
      hasPrivateTab,  // Should be false when viewing another user
      hasFavoritesTab, // Should be false when viewing another user
    });

    // Check for canvas grid/list
    const canvasGrid = page.locator('[data-testid="canvas-grid"], .canvas-grid, [class*="canvasGrid"]');
    const canvasCards = page.locator('[data-testid="canvas-card"], .canvas-card, a[href*="/create/"]');
    const emptyState = page.locator('text=No public canvases, text=hasn\'t published');

    const hasGrid = await canvasGrid.first().isVisible().catch(() => false);
    const cardCount = await canvasCards.count();
    const hasEmptyState = await emptyState.first().isVisible().catch(() => false);

    console.log('FINDING: Canvas display state:', {
      hasCanvasGrid: hasGrid,
      canvasCardCount: cardCount,
      hasEmptyState,
    });

    await page.screenshot({ path: 'test-results/profile-canvases.png' });
  });

  test('Step 8: Can click on a canvas to view it', async ({ page }) => {
    await page.goto('/u/testuser');
    await page.waitForLoadState('networkidle');

    // Find canvas cards
    const canvasLink = page.locator('a[href*="/create/"], a[href*="/c/"]').first();

    if (await canvasLink.isVisible().catch(() => false)) {
      const href = await canvasLink.getAttribute('href');
      console.log(`FINDING: Found canvas link: ${href}`);

      await canvasLink.click();
      await page.waitForLoadState('networkidle');

      const newUrl = page.url();
      console.log(`FINDING: After clicking canvas, navigated to: ${newUrl}`);

      // Check if canvas loaded
      const hasCanvas = await page.locator('canvas, [data-testid="canvas"], .canvas-container').first().isVisible().catch(() => false);
      console.log(`FINDING: Canvas element visible: ${hasCanvas}`);
    } else {
      console.log('FINDING: No canvas links found on profile');
    }

    await page.screenshot({ path: 'test-results/canvas-view.png' });
  });

  test('Step 9: Followers/Following modal works', async ({ page }) => {
    await page.goto('/u/testuser');
    await page.waitForLoadState('networkidle');

    // Look for follower/following counts (clickable)
    const followerCount = page.locator('text=/\\d+\\s*Followers?/i, button:has-text("Followers")');
    const followingCount = page.locator('text=/\\d+\\s*Following/i, button:has-text("Following")');

    const hasFollowerCount = await followerCount.first().isVisible().catch(() => false);
    const hasFollowingCount = await followingCount.first().isVisible().catch(() => false);

    console.log('FINDING: Stats clickability:', {
      hasFollowerCount,
      hasFollowingCount,
    });

    // Try clicking followers
    if (hasFollowerCount) {
      await followerCount.first().click();
      await page.waitForTimeout(500);

      // Check for modal
      const modal = page.locator('[role="dialog"], .modal');
      const userList = page.locator('[data-testid="user-list"], .user-list, [role="list"]');

      const hasModal = await modal.first().isVisible().catch(() => false);
      const hasList = await userList.first().isVisible().catch(() => false);

      console.log('FINDING: Followers modal state:', {
        hasModal,
        hasUserList: hasList,
      });
    }

    await page.screenshot({ path: 'test-results/followers-modal.png' });
  });

  test('Full Flow Integration Test', async ({ page }) => {
    const findings: string[] = [];

    // Step 1: Start at landing page
    await page.goto('/');
    await page.waitForLoadState('networkidle');
    findings.push(`1. Landing page loaded: ${page.url()}`);

    // Step 2: Try to access profile
    await page.goto('/profile');
    await page.waitForLoadState('networkidle');
    const profileUrl = page.url();
    findings.push(`2. /profile redirects to: ${profileUrl}`);

    // Step 3: Check if we need to log in
    if (profileUrl.includes('/login')) {
      findings.push('3. BLOCKER: Need authentication to access profile features');

      // Check if there's a demo/guest mode
      const demoButton = page.locator('button:has-text("Demo"), button:has-text("Guest"), button:has-text("Try")');
      if (await demoButton.first().isVisible().catch(() => false)) {
        findings.push('3a. Demo/Guest mode available');
      } else {
        findings.push('3a. No demo mode - full auth required');
      }
    } else {
      // Step 4: Look for search functionality
      const findPeople = page.locator('button:has-text("Find People")');
      if (await findPeople.isVisible().catch(() => false)) {
        findings.push('4. Find People button found');
        await findPeople.click();
        await page.waitForTimeout(500);

        const searchInput = page.locator('input[type="search"], input[placeholder*="search" i]');
        if (await searchInput.isVisible().catch(() => false)) {
          findings.push('5. Search modal with input opened');
        } else {
          findings.push('5. ISSUE: Search modal did not open or has no input');
        }
      } else {
        findings.push('4. ISSUE: Find People button not found');
      }
    }

    // Print all findings
    console.log('\n========== FLOW TEST FINDINGS ==========');
    findings.forEach(f => console.log(f));
    console.log('=========================================\n');

    await page.screenshot({ path: 'test-results/full-flow-final-state.png', fullPage: true });
  });
});

test.describe('API Response Tests', () => {

  test('Check profile API response structure', async ({ page }) => {
    // Intercept API calls
    const apiCalls: { url: string; status: number; body: any }[] = [];

    page.on('response', async (response) => {
      const url = response.url();
      if (url.includes('/api/') || url.includes('/user/') || url.includes('/social/')) {
        try {
          const body = await response.json().catch(() => null);
          apiCalls.push({
            url,
            status: response.status(),
            body: body ? JSON.stringify(body).substring(0, 200) : null,
          });
        } catch {
          apiCalls.push({
            url,
            status: response.status(),
            body: 'Could not parse',
          });
        }
      }
    });

    await page.goto('/u/testuser');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(2000);

    console.log('\n========== API CALLS ==========');
    apiCalls.forEach(call => {
      console.log(`${call.status} ${call.url}`);
      if (call.body) console.log(`  Response: ${call.body}`);
    });
    console.log('================================\n');

    // Check for failed API calls
    const failedCalls = apiCalls.filter(c => c.status >= 400);
    if (failedCalls.length > 0) {
      console.log('FINDING: Failed API calls detected:', failedCalls);
    }
  });
});
