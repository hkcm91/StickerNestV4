/**
 * StickerNest v2 - State Seeding Utilities
 * Utilities for seeding application state in tests
 */

import { Factory } from './Factory';
import { presets } from './presets';
import type {
  FactoryUser,
  FactoryCanvas,
  FactoryWidget,
  FactorySticker,
  FactoryTestReport,
} from './types';

// ============================================
// Types
// ============================================

export interface SeedCanvasOptions {
  widgets?: number;
  stickers?: number;
  isPublic?: boolean;
  ownerId?: string;
}

export interface SeedUserOptions {
  role?: 'user' | 'admin' | 'moderator';
  withCanvas?: boolean;
  canvasCount?: number;
}

export interface SeedTestReportsOptions {
  count?: number;
  daysBack?: number;
  failureRate?: number;
}

export interface SeededState {
  users: FactoryUser[];
  canvases: FactoryCanvas[];
  widgets: FactoryWidget[];
  stickers: FactorySticker[];
  reports: FactoryTestReport[];
}

// ============================================
// State Container
// ============================================

let seededState: SeededState = {
  users: [],
  canvases: [],
  widgets: [],
  stickers: [],
  reports: [],
};

// ============================================
// Seed Functions
// ============================================

/**
 * Seed a canvas with optional configuration
 */
async function seedCanvas(options: SeedCanvasOptions = {}): Promise<FactoryCanvas> {
  const { widgets = 5, stickers = 3, isPublic = false, ownerId } = options;

  // Create or use existing owner
  let owner: FactoryUser;
  if (ownerId) {
    owner = seededState.users.find((u) => u.id === ownerId) || Factory.user({ id: ownerId });
  } else {
    owner = Factory.user();
  }

  if (!seededState.users.find((u) => u.id === owner.id)) {
    seededState.users.push(owner);
  }

  const canvasId = Factory.canvas().id;
  const canvas = Factory.canvas({
    id: canvasId,
    ownerId: owner.id,
    isPublic,
    widgets: Factory.widgets(canvasId, widgets),
    stickers: Factory.stickers(canvasId, stickers),
  });

  seededState.canvases.push(canvas);
  seededState.widgets.push(...canvas.widgets);
  seededState.stickers.push(...canvas.stickers);

  return canvas;
}

/**
 * Seed a user with optional configuration
 */
async function seedUser(options: SeedUserOptions = {}): Promise<FactoryUser> {
  const { role = 'user', withCanvas = false, canvasCount = 1 } = options;

  const user = Factory.user({ role });
  seededState.users.push(user);

  if (withCanvas) {
    for (let i = 0; i < canvasCount; i++) {
      await seedCanvas({ ownerId: user.id });
    }
  }

  return user;
}

/**
 * Seed multiple users
 */
async function seedUsers(
  count: number,
  options: SeedUserOptions = {}
): Promise<FactoryUser[]> {
  const users: FactoryUser[] = [];
  for (let i = 0; i < count; i++) {
    users.push(await seedUser(options));
  }
  return users;
}

/**
 * Seed test reports with historical data
 */
async function seedTestReports(
  options: SeedTestReportsOptions = {}
): Promise<FactoryTestReport[]> {
  const { count = 7, daysBack = 7, failureRate = 0.1 } = options;

  const reports: FactoryTestReport[] = [];

  for (let i = 0; i < count; i++) {
    const date = new Date(Date.now() - i * (daysBack / count) * 24 * 60 * 60 * 1000);
    const total = 40 + Math.floor(Math.random() * 20);
    const failed = Math.floor(total * failureRate * (0.5 + Math.random()));
    const skipped = Math.floor(Math.random() * 3);
    const flaky = Math.floor(Math.random() * 3);
    const passed = total - failed - skipped;

    const report = Factory.testReport({
      timestamp: date.toISOString(),
      stats: { total, passed, failed, skipped, flaky },
    });

    reports.push(report);
    seededState.reports.push(report);
  }

  return reports;
}

/**
 * Seed a complete scenario (user with canvas and widgets)
 */
async function seedScenario(
  scenarioName: keyof typeof presets
): Promise<ReturnType<(typeof presets)[typeof scenarioName]>> {
  const preset = presets[scenarioName];
  if (!preset) {
    throw new Error(`Unknown scenario: ${scenarioName}`);
  }

  const result = preset();

  // Track seeded entities
  if ('user' in result) {
    seededState.users.push(result.user);
  }
  if ('owner' in result) {
    seededState.users.push(result.owner);
  }
  if ('collaborators' in result) {
    seededState.users.push(...result.collaborators);
  }
  if ('canvas' in result) {
    seededState.canvases.push(result.canvas);
    seededState.widgets.push(...result.canvas.widgets);
    seededState.stickers.push(...result.canvas.stickers);
  }
  if ('reports' in result) {
    seededState.reports.push(...result.reports);
  }

  return result;
}

/**
 * Seed the local storage mock with canvas data
 */
function seedLocalStorage(data: Record<string, unknown>): void {
  Object.entries(data).forEach(([key, value]) => {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, JSON.stringify(value));
    }
  });
}

/**
 * Create mock Supabase data
 */
function createSupabaseMock(state: Partial<SeededState> = seededState) {
  return {
    from: (table: string) => {
      const data: Record<string, unknown[]> = {
        profiles: state.users || [],
        canvases: state.canvases || [],
        widgets: state.widgets || [],
        stickers: state.stickers || [],
      };

      return {
        select: () => ({
          data: data[table] || [],
          error: null,
        }),
        insert: (row: unknown) => ({
          data: row,
          error: null,
        }),
        update: (updates: unknown) => ({
          data: updates,
          error: null,
        }),
        delete: () => ({
          data: null,
          error: null,
        }),
        eq: () => ({
          data: data[table]?.[0] || null,
          error: null,
          single: () => ({
            data: data[table]?.[0] || null,
            error: null,
          }),
        }),
      };
    },
    auth: {
      getUser: () => ({
        data: { user: state.users?.[0] || null },
        error: null,
      }),
      getSession: () => ({
        data: { session: state.users?.[0] ? { user: state.users[0] } : null },
        error: null,
      }),
      signInWithPassword: () => ({
        data: { user: state.users?.[0] || null },
        error: null,
      }),
      signOut: () => ({
        data: null,
        error: null,
      }),
    },
  };
}

/**
 * Get current seeded state
 */
function getState(): SeededState {
  return { ...seededState };
}

/**
 * Reset all seeded state
 */
function reset(): void {
  seededState = {
    users: [],
    canvases: [],
    widgets: [],
    stickers: [],
    reports: [],
  };
  Factory.reset();
}

/**
 * Clear specific entity type
 */
function clear(entityType: keyof SeededState): void {
  seededState[entityType] = [];
}

// ============================================
// Export
// ============================================

export const seed = {
  // Core seeders
  canvas: seedCanvas,
  user: seedUser,
  users: seedUsers,
  testReports: seedTestReports,
  scenario: seedScenario,

  // Storage helpers
  localStorage: seedLocalStorage,
  supabaseMock: createSupabaseMock,

  // State management
  getState,
  reset,
  clear,
};

export default seed;
