/**
 * StickerNest v2 - Test Scenario Presets
 * Pre-configured scenarios for common testing situations
 */

import { Factory } from './Factory';
import { faker } from './faker';
import type {
  FactoryUser,
  FactoryCanvas,
  FactoryWidget,
  FactorySticker,
  FactoryTestReport,
  FactoryTestSession,
} from './types';

// ============================================
// Types
// ============================================

export interface CanvasPreset {
  user: FactoryUser;
  canvas: FactoryCanvas;
}

export interface CollaborationPreset {
  owner: FactoryUser;
  collaborators: FactoryUser[];
  canvas: FactoryCanvas;
}

export interface TestResultsPreset {
  reports: FactoryTestReport[];
  sessions: FactoryTestSession[];
}

// ============================================
// User Presets
// ============================================

export const userPresets = {
  /** New user with minimal data */
  newUser: (): FactoryUser =>
    Factory.user({
      createdAt: faker.date.recent(1),
      preferences: {
        theme: 'system',
        language: 'en',
        notifications: true,
        reducedMotion: false,
      },
    }),

  /** Admin user with full permissions */
  adminUser: (): FactoryUser =>
    Factory.user({
      role: 'admin',
      displayName: 'Admin User',
    }),

  /** Moderator user */
  moderatorUser: (): FactoryUser =>
    Factory.user({
      role: 'moderator',
      displayName: 'Mod User',
    }),

  /** User with accessibility preferences */
  accessibilityUser: (): FactoryUser =>
    Factory.user({
      preferences: {
        theme: 'dark',
        language: 'en',
        notifications: false,
        reducedMotion: true,
      },
    }),

  /** Power user with lots of activity */
  powerUser: (): FactoryUser =>
    Factory.user({
      createdAt: faker.date.past(2),
    }),
};

// ============================================
// Canvas Presets
// ============================================

export const canvasPresets = {
  /** Empty canvas with no widgets or stickers */
  emptyCanvas: (): CanvasPreset => {
    const user = Factory.user();
    const canvas = Factory.canvas({
      ownerId: user.id,
      widgets: [],
      stickers: [],
    });
    return { user, canvas };
  },

  /** Canvas with basic widget layout */
  simpleCanvas: (): CanvasPreset => {
    const user = Factory.user();
    const canvasId = faker.string.uuid();
    const canvas = Factory.canvas({
      id: canvasId,
      ownerId: user.id,
      widgets: [
        Factory.noteWidget(canvasId, {
          position: { x: 100, y: 100 },
          size: { width: 200, height: 150 },
        }),
        Factory.clockWidget(canvasId, {
          position: { x: 350, y: 100 },
          size: { width: 150, height: 150 },
        }),
      ],
      stickers: [],
    });
    return { user, canvas };
  },

  /** Canvas with many widgets for stress testing */
  heavyCanvas: (): CanvasPreset => {
    const user = Factory.user();
    const canvasId = faker.string.uuid();
    const widgets: FactoryWidget[] = [];

    // Grid of 50 widgets
    for (let row = 0; row < 10; row++) {
      for (let col = 0; col < 5; col++) {
        widgets.push(
          Factory.widget(canvasId, {
            position: { x: col * 250, y: row * 200 },
            size: { width: 200, height: 150 },
          })
        );
      }
    }

    const canvas = Factory.canvas({
      id: canvasId,
      ownerId: user.id,
      name: 'Heavy Canvas',
      width: 3840,
      height: 2160,
      widgets,
      stickers: Factory.stickers(canvasId, 20),
    });

    return { user, canvas };
  },

  /** Canvas with all widget types */
  showcaseCanvas: (): CanvasPreset => {
    const user = Factory.user();
    const canvasId = faker.string.uuid();
    const canvas = Factory.canvas({
      id: canvasId,
      ownerId: user.id,
      name: 'Widget Showcase',
      widgets: [
        Factory.noteWidget(canvasId, {
          position: { x: 50, y: 50 },
          size: { width: 250, height: 200 },
          config: {
            content: 'Welcome to StickerNest!',
            backgroundColor: '#FFEAA7',
            textColor: '#2D3436',
            fontSize: 16,
          },
        }),
        Factory.imageWidget(canvasId, {
          position: { x: 350, y: 50 },
          size: { width: 300, height: 200 },
        }),
        Factory.clockWidget(canvasId, {
          position: { x: 50, y: 300 },
          size: { width: 180, height: 180 },
        }),
        Factory.weatherWidget(canvasId, {
          position: { x: 280, y: 300 },
          size: { width: 200, height: 180 },
        }),
        Factory.todoWidget(canvasId, {
          position: { x: 530, y: 300 },
          size: { width: 220, height: 250 },
        }),
      ],
      stickers: Factory.stickers(canvasId, 5),
    });

    return { user, canvas };
  },

  /** Public canvas for sharing tests */
  publicCanvas: (): CanvasPreset => {
    const user = Factory.user();
    const canvasId = faker.string.uuid();
    const canvas = Factory.canvas({
      id: canvasId,
      ownerId: user.id,
      isPublic: true,
      slug: 'public-showcase',
      widgets: [
        Factory.noteWidget(canvasId, {
          position: { x: 100, y: 100 },
          config: {
            content: 'This is a public canvas!',
            backgroundColor: '#74B9FF',
            textColor: '#FFFFFF',
            fontSize: 18,
          },
        }),
      ],
      stickers: [],
    });

    return { user, canvas };
  },

  /** Canvas with locked widgets */
  lockedCanvas: (): CanvasPreset => {
    const user = Factory.user();
    const canvasId = faker.string.uuid();
    const canvas = Factory.canvas({
      id: canvasId,
      ownerId: user.id,
      widgets: [
        Factory.noteWidget(canvasId, {
          position: { x: 100, y: 100 },
          locked: true,
        }),
        Factory.clockWidget(canvasId, {
          position: { x: 350, y: 100 },
          locked: false,
        }),
      ],
      stickers: [],
    });

    return { user, canvas };
  },
};

// ============================================
// Collaboration Presets
// ============================================

export const collaborationPresets = {
  /** Canvas with multiple collaborators */
  sharedCanvas: (): CollaborationPreset => {
    const owner = Factory.user();
    const collaborators = Factory.users(3);
    const canvasId = faker.string.uuid();

    const canvas = Factory.canvas({
      id: canvasId,
      ownerId: owner.id,
      name: 'Team Canvas',
      isPublic: false,
      widgets: Factory.widgets(canvasId, 6),
      stickers: Factory.stickers(canvasId, 4),
    });

    return { owner, collaborators, canvas };
  },

  /** Large team collaboration */
  teamCanvas: (): CollaborationPreset => {
    const owner = userPresets.adminUser();
    const collaborators = [
      ...Factory.users(2, { role: 'moderator' }),
      ...Factory.users(8, { role: 'user' }),
    ];
    const canvasId = faker.string.uuid();

    const canvas = Factory.canvas({
      id: canvasId,
      ownerId: owner.id,
      name: 'Team Workspace',
      widgets: Factory.widgets(canvasId, 15),
      stickers: Factory.stickers(canvasId, 10),
    });

    return { owner, collaborators, canvas };
  },
};

// ============================================
// Test Results Presets
// ============================================

export const testResultsPresets = {
  /** All tests passing */
  allPassing: (): TestResultsPreset => {
    const reports = [
      Factory.testReport({
        stats: { total: 50, passed: 50, failed: 0, skipped: 0, flaky: 0 },
      }),
    ];
    const sessions = Factory.testSessions(3);

    return { reports, sessions };
  },

  /** Some tests failing */
  withFailures: (): TestResultsPreset => {
    const reports = [
      Factory.testReport({
        stats: { total: 50, passed: 42, failed: 5, skipped: 3, flaky: 2 },
      }),
    ];
    const sessions = Factory.testSessions(5);

    return { reports, sessions };
  },

  /** Flaky test history */
  flakyTests: (): TestResultsPreset => {
    const reports = Array.from({ length: 10 }, (_, i) =>
      Factory.testReport({
        timestamp: new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString(),
        stats: {
          total: 30,
          passed: faker.number.int(25, 30),
          failed: faker.number.int(0, 3),
          skipped: 0,
          flaky: faker.number.int(1, 4),
        },
      })
    );
    const sessions = Factory.testSessions(8);

    return { reports, sessions };
  },

  /** Regression history */
  regression: (): TestResultsPreset => {
    // Simulate a regression over time
    const reports = [
      Factory.testReport({
        timestamp: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString(),
        stats: { total: 40, passed: 40, failed: 0, skipped: 0, flaky: 0 },
      }),
      Factory.testReport({
        timestamp: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
        stats: { total: 40, passed: 38, failed: 2, skipped: 0, flaky: 0 },
      }),
      Factory.testReport({
        timestamp: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(),
        stats: { total: 40, passed: 35, failed: 5, skipped: 0, flaky: 1 },
      }),
      Factory.testReport({
        timestamp: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
        stats: { total: 40, passed: 32, failed: 8, skipped: 0, flaky: 2 },
      }),
      Factory.testReport({
        timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
        stats: { total: 40, passed: 36, failed: 4, skipped: 0, flaky: 1 },
      }),
      Factory.testReport({
        timestamp: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
        stats: { total: 40, passed: 39, failed: 1, skipped: 0, flaky: 0 },
      }),
    ];
    const sessions = Factory.testSessions(4);

    return { reports, sessions };
  },
};

// ============================================
// Export All Presets
// ============================================

export const presets = {
  user: userPresets,
  canvas: canvasPresets,
  collaboration: collaborationPresets,
  testResults: testResultsPresets,

  // Convenience shortcuts
  emptyCanvas: canvasPresets.emptyCanvas,
  simpleCanvas: canvasPresets.simpleCanvas,
  heavyCanvas: canvasPresets.heavyCanvas,
  showcaseCanvas: canvasPresets.showcaseCanvas,
  publicCanvas: canvasPresets.publicCanvas,
  sharedCanvas: collaborationPresets.sharedCanvas,
  allPassing: testResultsPresets.allPassing,
  withFailures: testResultsPresets.withFailures,
};

export default presets;
