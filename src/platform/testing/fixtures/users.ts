/**
 * StickerNest v5 - Mock User Data Fixtures
 *
 * Pre-defined user data for testing purposes.
 *
 * @module platform/testing/fixtures/users
 * @version 5.0.0
 */

import type { PlatformUser, UserRole } from '../../types';
import type { MockUser } from '../types';

// ============================================================================
// Mock User Profiles
// ============================================================================

/**
 * Standard test user profile
 */
export const TEST_USER: PlatformUser = {
  id: 'test-user-001',
  email: 'test@stickernest.test',
  username: 'testuser',
  displayName: 'Test User',
  avatarUrl: 'https://api.dicebear.com/7.x/avataaars/svg?seed=testuser',
  role: 'user',
  createdAt: '2024-01-01T00:00:00.000Z',
  updatedAt: '2024-01-15T00:00:00.000Z',
  metadata: {
    onboardingComplete: true,
    theme: 'light',
  },
};

/**
 * Creator user profile (has more permissions)
 */
export const CREATOR_USER: PlatformUser = {
  id: 'creator-user-001',
  email: 'creator@stickernest.test',
  username: 'creatoruser',
  displayName: 'Creative Creator',
  avatarUrl: 'https://api.dicebear.com/7.x/avataaars/svg?seed=creatoruser',
  role: 'creator',
  createdAt: '2023-06-15T00:00:00.000Z',
  updatedAt: '2024-01-10T00:00:00.000Z',
  metadata: {
    onboardingComplete: true,
    theme: 'dark',
    creatorVerified: true,
    totalWidgets: 5,
  },
};

/**
 * Admin user profile
 */
export const ADMIN_USER: PlatformUser = {
  id: 'admin-user-001',
  email: 'admin@stickernest.test',
  username: 'adminuser',
  displayName: 'Admin User',
  avatarUrl: 'https://api.dicebear.com/7.x/avataaars/svg?seed=adminuser',
  role: 'admin',
  createdAt: '2023-01-01T00:00:00.000Z',
  updatedAt: '2024-01-20T00:00:00.000Z',
  metadata: {
    onboardingComplete: true,
    theme: 'system',
    adminLevel: 'super',
  },
};

/**
 * Dev mode user profile
 */
export const DEV_USER: PlatformUser = {
  id: 'dev-user-local',
  email: 'dev@localhost',
  username: 'DevUser',
  displayName: 'Local Developer',
  avatarUrl: 'https://api.dicebear.com/7.x/avataaars/svg?seed=devuser',
  role: 'creator',
  createdAt: new Date().toISOString(),
  metadata: {
    isDevMode: true,
    theme: 'dark',
  },
};

/**
 * New user profile (just signed up)
 */
export const NEW_USER: PlatformUser = {
  id: 'new-user-001',
  email: 'newuser@example.com',
  username: 'newuser',
  role: 'user',
  createdAt: new Date().toISOString(),
  metadata: {
    onboardingComplete: false,
  },
};

// ============================================================================
// Mock Users with Credentials
// ============================================================================

/**
 * Test user with credentials for authentication testing
 */
export const TEST_USER_CREDENTIALS: MockUser = {
  email: 'test@stickernest.test',
  password: 'TestPassword123!',
  profile: TEST_USER,
};

/**
 * Creator user with credentials
 */
export const CREATOR_USER_CREDENTIALS: MockUser = {
  email: 'creator@stickernest.test',
  password: 'CreatorPass456!',
  profile: CREATOR_USER,
};

/**
 * Admin user with credentials
 */
export const ADMIN_USER_CREDENTIALS: MockUser = {
  email: 'admin@stickernest.test',
  password: 'AdminSecure789!',
  profile: ADMIN_USER,
};

// ============================================================================
// User Collections
// ============================================================================

/**
 * All mock user profiles
 */
export const ALL_USER_PROFILES: PlatformUser[] = [
  TEST_USER,
  CREATOR_USER,
  ADMIN_USER,
  DEV_USER,
  NEW_USER,
];

/**
 * All mock users with credentials
 */
export const ALL_MOCK_USERS: MockUser[] = [
  TEST_USER_CREDENTIALS,
  CREATOR_USER_CREDENTIALS,
  ADMIN_USER_CREDENTIALS,
];

/**
 * Get users by role
 */
export function getUsersByRole(role: UserRole): PlatformUser[] {
  return ALL_USER_PROFILES.filter(user => user.role === role);
}

// ============================================================================
// User Generators
// ============================================================================

/**
 * Generate a random user profile
 */
export function generateRandomUser(overrides?: Partial<PlatformUser>): PlatformUser {
  const id = `random-user-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const username = `user_${Math.random().toString(36).substring(2, 8)}`;

  return {
    id,
    email: `${username}@test.stickernest.com`,
    username,
    displayName: `Random User ${id.slice(-4)}`,
    avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${username}`,
    role: 'user',
    createdAt: new Date().toISOString(),
    metadata: {},
    ...overrides,
  };
}

/**
 * Generate multiple random users
 */
export function generateRandomUsers(count: number, overrides?: Partial<PlatformUser>): PlatformUser[] {
  return Array.from({ length: count }, () => generateRandomUser(overrides));
}

/**
 * Generate a mock user with credentials
 */
export function generateMockUser(overrides?: Partial<PlatformUser>): MockUser {
  const profile = generateRandomUser(overrides);
  return {
    email: profile.email,
    password: `Password${Math.random().toString(36).substring(2, 8)}!`,
    profile,
  };
}

// ============================================================================
// OAuth User Templates
// ============================================================================

/**
 * Google OAuth user template
 */
export const GOOGLE_OAUTH_USER: PlatformUser = {
  id: 'google-user-001',
  email: 'googleuser@gmail.com',
  username: 'googleuser',
  displayName: 'Google User',
  avatarUrl: 'https://lh3.googleusercontent.com/a/default-user',
  role: 'user',
  createdAt: '2024-01-01T00:00:00.000Z',
  metadata: {
    provider: 'google',
    googleId: 'google-123456789',
  },
};

/**
 * GitHub OAuth user template
 */
export const GITHUB_OAUTH_USER: PlatformUser = {
  id: 'github-user-001',
  email: 'githubuser@github.com',
  username: 'githubuser',
  displayName: 'GitHub User',
  avatarUrl: 'https://avatars.githubusercontent.com/u/12345',
  role: 'user',
  createdAt: '2024-01-01T00:00:00.000Z',
  metadata: {
    provider: 'github',
    githubId: 12345,
    githubLogin: 'githubuser',
  },
};

/**
 * Discord OAuth user template
 */
export const DISCORD_OAUTH_USER: PlatformUser = {
  id: 'discord-user-001',
  email: 'discorduser@discord.com',
  username: 'discorduser',
  displayName: 'Discord User#1234',
  avatarUrl: 'https://cdn.discordapp.com/avatars/123456789/avatar.png',
  role: 'user',
  createdAt: '2024-01-01T00:00:00.000Z',
  metadata: {
    provider: 'discord',
    discordId: '123456789012345678',
    discriminator: '1234',
  },
};
