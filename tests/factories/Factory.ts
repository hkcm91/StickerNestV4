/**
 * StickerNest v2 - Test Data Factory
 * Typed test data generators for all application entities
 */

import { faker } from './faker';
import type {
  FactoryUser,
  FactoryUserPreferences,
  FactoryCanvas,
  FactoryWidget,
  FactorySticker,
  FactoryStickerFilters,
  FactoryNoteWidget,
  FactoryImageWidget,
  FactoryClockWidget,
  FactoryWeatherWidget,
  FactoryTodoWidget,
  FactoryTodoItem,
  FactoryTestSession,
  FactoryTestAction,
  FactoryTestAssertion,
  FactoryTestReport,
  FactoryTestSuite,
  FactoryTestResult,
  FactoryTestAttachment,
  FactoryApiResponse,
  FactoryApiError,
  GeneratorOptions,
} from './types';

// ============================================
// Sequence Counter
// ============================================

let sequence = 0;
const getSequence = () => ++sequence;
const resetSequence = () => { sequence = 0; };

// ============================================
// Base Entity Generators
// ============================================

function generateUserPreferences(
  overrides?: Partial<FactoryUserPreferences>
): FactoryUserPreferences {
  return {
    theme: faker.helpers.oneOf('light', 'dark', 'system'),
    language: faker.helpers.oneOf('en', 'es', 'fr', 'de', 'ja'),
    notifications: faker.boolean(0.7),
    reducedMotion: faker.boolean(0.1),
    ...overrides,
  };
}

function generateUser(overrides?: Partial<FactoryUser>): FactoryUser {
  const firstName = faker.person.firstName();
  const lastName = faker.person.lastName();
  const createdAt = faker.date.past();

  return {
    id: faker.string.uuid(),
    email: faker.internet.email(firstName, lastName),
    username: faker.person.username(),
    displayName: `${firstName} ${lastName}`,
    avatarUrl: faker.helpers.maybe(faker.internet.avatar(), 0.8),
    role: faker.helpers.oneOf('user', 'user', 'user', 'admin', 'moderator'), // Weighted
    createdAt,
    updatedAt: faker.date.between(new Date(createdAt), new Date()),
    preferences: generateUserPreferences(overrides?.preferences),
    ...overrides,
  };
}

function generateStickerFilters(
  overrides?: Partial<FactoryStickerFilters>
): FactoryStickerFilters {
  return {
    brightness: faker.number.float(0.5, 1.5),
    contrast: faker.number.float(0.5, 1.5),
    saturation: faker.number.float(0, 2),
    blur: faker.number.float(0, 5),
    hueRotate: faker.number.int(0, 360),
    ...overrides,
  };
}

function generateSticker(
  canvasId: string,
  overrides?: Partial<FactorySticker>
): FactorySticker {
  return {
    id: faker.string.uuid(),
    canvasId,
    imageUrl: faker.internet.imageUrl(200, 200),
    position: {
      x: faker.number.int(0, 1000),
      y: faker.number.int(0, 800),
    },
    size: {
      width: faker.number.int(50, 300),
      height: faker.number.int(50, 300),
    },
    rotation: faker.number.int(0, 359),
    zIndex: faker.number.int(1, 100),
    opacity: faker.number.float(0.5, 1),
    flipX: faker.boolean(0.1),
    flipY: faker.boolean(0.1),
    filters: generateStickerFilters(overrides?.filters),
    createdAt: faker.date.recent(30),
    ...overrides,
  };
}

function generateWidget(
  canvasId: string,
  overrides?: Partial<FactoryWidget>
): FactoryWidget {
  return {
    id: faker.string.uuid(),
    type: faker.helpers.oneOf('note', 'image', 'clock', 'weather', 'todo'),
    canvasId,
    position: {
      x: faker.number.int(0, 1000),
      y: faker.number.int(0, 800),
    },
    size: {
      width: faker.number.int(100, 400),
      height: faker.number.int(100, 300),
    },
    rotation: 0,
    zIndex: faker.number.int(1, 100),
    locked: faker.boolean(0.1),
    visible: faker.boolean(0.95),
    config: {},
    createdAt: faker.date.recent(30),
    updatedAt: faker.date.recent(7),
    ...overrides,
  };
}

function generateNoteWidget(
  canvasId: string,
  overrides?: Partial<FactoryNoteWidget>
): FactoryNoteWidget {
  const base = generateWidget(canvasId, { type: 'note', ...overrides });
  return {
    ...base,
    type: 'note',
    config: {
      content: faker.lorem.paragraph(),
      backgroundColor: faker.color.hex(),
      textColor: faker.helpers.oneOf('#000000', '#FFFFFF', '#333333'),
      fontSize: faker.helpers.oneOf(12, 14, 16, 18, 20),
      ...overrides?.config,
    },
  };
}

function generateImageWidget(
  canvasId: string,
  overrides?: Partial<FactoryImageWidget>
): FactoryImageWidget {
  const base = generateWidget(canvasId, { type: 'image', ...overrides });
  return {
    ...base,
    type: 'image',
    config: {
      src: faker.internet.imageUrl(400, 300),
      alt: faker.lorem.words(3),
      objectFit: faker.helpers.oneOf('cover', 'contain', 'fill'),
      ...overrides?.config,
    },
  };
}

function generateClockWidget(
  canvasId: string,
  overrides?: Partial<FactoryClockWidget>
): FactoryClockWidget {
  const base = generateWidget(canvasId, { type: 'clock', ...overrides });
  return {
    ...base,
    type: 'clock',
    config: {
      timezone: faker.location.timezone(),
      format: faker.helpers.oneOf('12h', '24h'),
      showSeconds: faker.boolean(0.5),
      ...overrides?.config,
    },
  };
}

function generateWeatherWidget(
  canvasId: string,
  overrides?: Partial<FactoryWeatherWidget>
): FactoryWeatherWidget {
  const base = generateWidget(canvasId, { type: 'weather', ...overrides });
  return {
    ...base,
    type: 'weather',
    config: {
      location: faker.location.city(),
      units: faker.helpers.oneOf('metric', 'imperial'),
      ...overrides?.config,
    },
  };
}

function generateTodoItem(overrides?: Partial<FactoryTodoItem>): FactoryTodoItem {
  return {
    id: faker.string.uuid(),
    text: faker.lorem.sentence(4),
    completed: faker.boolean(0.3),
    createdAt: faker.date.recent(14),
    ...overrides,
  };
}

function generateTodoWidget(
  canvasId: string,
  overrides?: Partial<FactoryTodoWidget>
): FactoryTodoWidget {
  const base = generateWidget(canvasId, { type: 'todo', ...overrides });
  const itemCount = faker.number.int(2, 8);

  return {
    ...base,
    type: 'todo',
    config: {
      title: faker.lorem.words(2),
      items: Array.from({ length: itemCount }, () => generateTodoItem()),
      ...overrides?.config,
    },
  };
}

function generateCanvas(overrides?: Partial<FactoryCanvas>): FactoryCanvas {
  const canvasId = overrides?.id || faker.string.uuid();
  const widgetCount = overrides?.widgets?.length ?? faker.number.int(2, 8);
  const stickerCount = overrides?.stickers?.length ?? faker.number.int(0, 5);
  const createdAt = faker.date.past();

  return {
    id: canvasId,
    name: `${faker.helpers.oneOf(...['My', 'Our', 'The'])} ${faker.helpers.oneOf(
      'Creative',
      'Awesome',
      'Cozy'
    )} ${faker.helpers.oneOf('Canvas', 'Space', 'Board')}`,
    slug: faker.string.slug(),
    ownerId: faker.string.uuid(),
    isPublic: faker.boolean(0.3),
    width: faker.helpers.oneOf(1920, 2560, 3840),
    height: faker.helpers.oneOf(1080, 1440, 2160),
    backgroundColor: faker.helpers.oneOf('#FFFFFF', '#F5F5F5', '#1A1A1A', '#2D2D2D'),
    createdAt,
    updatedAt: faker.date.between(new Date(createdAt), new Date()),
    widgets:
      overrides?.widgets ||
      Array.from({ length: widgetCount }, () => generateWidget(canvasId)),
    stickers:
      overrides?.stickers ||
      Array.from({ length: stickerCount }, () => generateSticker(canvasId)),
    ...overrides,
  };
}

// ============================================
// Test Entity Generators
// ============================================

function generateTestAction(overrides?: Partial<FactoryTestAction>): FactoryTestAction {
  const type = overrides?.type || faker.helpers.oneOf(
    'click', 'fill', 'select', 'hover', 'navigate', 'scroll', 'keyboard'
  );

  const action: FactoryTestAction = {
    id: faker.string.uuid(),
    type,
    timestamp: faker.number.int(0, 60000),
    ...overrides,
  };

  // Add type-specific fields
  if (type === 'click' || type === 'hover' || type === 'select') {
    action.selector = action.selector || faker.test.selector();
  }
  if (type === 'fill' || type === 'keyboard') {
    action.selector = action.selector || faker.test.selector();
    action.value = action.value || faker.lorem.words(2);
  }
  if (type === 'navigate') {
    action.value = action.value || faker.internet.url();
  }

  return action;
}

function generateTestAssertion(
  overrides?: Partial<FactoryTestAssertion>
): FactoryTestAssertion {
  const type = overrides?.type || faker.helpers.oneOf(
    'visible', 'hidden', 'text', 'value', 'count', 'attribute'
  );

  return {
    id: faker.string.uuid(),
    type,
    selector: faker.test.selector(),
    expected: type === 'count' ? faker.number.int(1, 10) : faker.lorem.word(),
    passed: faker.boolean(0.85),
    ...overrides,
  };
}

function generateTestSession(
  overrides?: Partial<FactoryTestSession>
): FactoryTestSession {
  const actionCount = faker.number.int(5, 20);
  const assertionCount = faker.number.int(2, 8);
  const duration = faker.test.duration(5000, 60000);
  const startedAt = faker.date.recent(7);
  const endedAt = new Date(new Date(startedAt).getTime() + duration).toISOString();

  return {
    id: faker.string.uuid(),
    name: `Test Session ${getSequence()}`,
    browser: faker.test.browser(),
    viewport: faker.test.viewport(),
    actions: Array.from({ length: actionCount }, () => generateTestAction()),
    assertions: Array.from({ length: assertionCount }, () => generateTestAssertion()),
    duration,
    startedAt,
    endedAt,
    ...overrides,
  };
}

function generateTestAttachment(
  overrides?: Partial<FactoryTestAttachment>
): FactoryTestAttachment {
  const type = faker.helpers.oneOf('screenshot', 'video', 'trace');
  const extensions = { screenshot: 'png', video: 'webm', trace: 'zip' };
  const mimeTypes = {
    screenshot: 'image/png',
    video: 'video/webm',
    trace: 'application/zip',
  };

  return {
    name: `${type}-${faker.string.alphanumeric(8)}.${extensions[type]}`,
    contentType: mimeTypes[type],
    path: `test-results/${type}s/${faker.string.alphanumeric(16)}.${extensions[type]}`,
    ...overrides,
  };
}

function generateTestResult(overrides?: Partial<FactoryTestResult>): FactoryTestResult {
  const status = overrides?.status || faker.helpers.oneOf(
    'passed', 'passed', 'passed', 'passed', 'failed', 'skipped' // Weighted toward passed
  );

  const result: FactoryTestResult = {
    id: faker.string.uuid(),
    title: `should ${faker.lorem.words(4)}`,
    file: `tests/${faker.string.slug()}.spec.ts`,
    status,
    duration: faker.test.duration(),
    retries: status === 'passed' ? faker.helpers.oneOf(0, 0, 0, 1, 2) : 0,
    attachments:
      status === 'failed'
        ? [generateTestAttachment({ name: 'failure-screenshot.png' })]
        : [],
    ...overrides,
  };

  if (status === 'failed') {
    result.error = result.error || {
      message: faker.test.errorMessage(),
      stack: `Error: ${faker.test.errorMessage()}\n    at Object.<anonymous> (${result.file}:${faker.number.int(10, 200)}:${faker.number.int(1, 50)})`,
      snippet: `expect(element).toBeVisible();`,
    };
  }

  return result;
}

function generateTestSuite(
  depth: number = 0,
  overrides?: Partial<FactoryTestSuite>
): FactoryTestSuite {
  const testCount = faker.number.int(2, 6);
  const hasNestedSuites = depth < 2 && faker.boolean(0.3);
  const nestedCount = hasNestedSuites ? faker.number.int(1, 2) : 0;

  return {
    id: faker.string.uuid(),
    title: depth === 0 ? faker.lorem.words(2) : `describe ${faker.lorem.word()}`,
    file: `tests/${faker.string.slug()}.spec.ts`,
    tests: Array.from({ length: testCount }, () => generateTestResult()),
    suites: Array.from({ length: nestedCount }, () =>
      generateTestSuite(depth + 1)
    ),
    ...overrides,
  };
}

function generateTestReport(overrides?: Partial<FactoryTestReport>): FactoryTestReport {
  const suiteCount = faker.number.int(3, 8);
  const suites =
    overrides?.suites ||
    Array.from({ length: suiteCount }, () => generateTestSuite());

  // Calculate stats from suites
  const flattenTests = (s: FactoryTestSuite[]): FactoryTestResult[] =>
    s.flatMap((suite) => [...suite.tests, ...flattenTests(suite.suites)]);

  const allTests = flattenTests(suites);
  const stats = {
    total: allTests.length,
    passed: allTests.filter((t) => t.status === 'passed').length,
    failed: allTests.filter((t) => t.status === 'failed').length,
    skipped: allTests.filter((t) => t.status === 'skipped').length,
    flaky: allTests.filter((t) => t.retries > 0 && t.status === 'passed').length,
  };

  return {
    id: faker.string.uuid(),
    timestamp: faker.date.recent(30),
    duration: allTests.reduce((sum, t) => sum + t.duration, 0),
    stats: overrides?.stats || stats,
    suites,
    ...overrides,
  };
}

// ============================================
// API Response Generators
// ============================================

function generateApiResponse<T>(
  data: T,
  overrides?: Partial<FactoryApiResponse<T>>
): FactoryApiResponse<T> {
  return {
    data,
    status: 200,
    headers: {
      'content-type': 'application/json',
      'x-request-id': faker.string.uuid(),
    },
    ...overrides,
  };
}

function generateApiError(overrides?: Partial<FactoryApiError>): FactoryApiError {
  const errors = [
    { code: 'NOT_FOUND', message: 'Resource not found', status: 404 },
    { code: 'UNAUTHORIZED', message: 'Authentication required', status: 401 },
    { code: 'FORBIDDEN', message: 'Access denied', status: 403 },
    { code: 'VALIDATION_ERROR', message: 'Invalid input data', status: 400 },
    { code: 'INTERNAL_ERROR', message: 'Internal server error', status: 500 },
    { code: 'RATE_LIMITED', message: 'Too many requests', status: 429 },
  ];

  const error = faker.helpers.pick(errors);

  return {
    ...error,
    ...overrides,
  };
}

// ============================================
// Factory Export
// ============================================

export const Factory = {
  // Reset
  reset: resetSequence,

  // User
  user: (overrides?: Partial<FactoryUser>) => generateUser(overrides),
  users: (count: number, overrides?: Partial<FactoryUser>) =>
    Array.from({ length: count }, () => generateUser(overrides)),
  userPreferences: (overrides?: Partial<FactoryUserPreferences>) =>
    generateUserPreferences(overrides),

  // Canvas
  canvas: (overrides?: Partial<FactoryCanvas>) => generateCanvas(overrides),
  canvases: (count: number, overrides?: Partial<FactoryCanvas>) =>
    Array.from({ length: count }, () => generateCanvas(overrides)),

  // Widgets
  widget: (canvasId: string, overrides?: Partial<FactoryWidget>) =>
    generateWidget(canvasId, overrides),
  widgets: (canvasId: string, count: number, overrides?: Partial<FactoryWidget>) =>
    Array.from({ length: count }, () => generateWidget(canvasId, overrides)),
  noteWidget: (canvasId: string, overrides?: Partial<FactoryNoteWidget>) =>
    generateNoteWidget(canvasId, overrides),
  imageWidget: (canvasId: string, overrides?: Partial<FactoryImageWidget>) =>
    generateImageWidget(canvasId, overrides),
  clockWidget: (canvasId: string, overrides?: Partial<FactoryClockWidget>) =>
    generateClockWidget(canvasId, overrides),
  weatherWidget: (canvasId: string, overrides?: Partial<FactoryWeatherWidget>) =>
    generateWeatherWidget(canvasId, overrides),
  todoWidget: (canvasId: string, overrides?: Partial<FactoryTodoWidget>) =>
    generateTodoWidget(canvasId, overrides),

  // Stickers
  sticker: (canvasId: string, overrides?: Partial<FactorySticker>) =>
    generateSticker(canvasId, overrides),
  stickers: (canvasId: string, count: number, overrides?: Partial<FactorySticker>) =>
    Array.from({ length: count }, () => generateSticker(canvasId, overrides)),

  // Test entities
  testSession: (overrides?: Partial<FactoryTestSession>) =>
    generateTestSession(overrides),
  testSessions: (count: number, overrides?: Partial<FactoryTestSession>) =>
    Array.from({ length: count }, () => generateTestSession(overrides)),
  testAction: (overrides?: Partial<FactoryTestAction>) =>
    generateTestAction(overrides),
  testAssertion: (overrides?: Partial<FactoryTestAssertion>) =>
    generateTestAssertion(overrides),
  testReport: (overrides?: Partial<FactoryTestReport>) =>
    generateTestReport(overrides),
  testReports: (count: number, overrides?: Partial<FactoryTestReport>) =>
    Array.from({ length: count }, () => generateTestReport(overrides)),
  testSuite: (overrides?: Partial<FactoryTestSuite>) =>
    generateTestSuite(0, overrides),
  testResult: (overrides?: Partial<FactoryTestResult>) =>
    generateTestResult(overrides),

  // API responses
  apiResponse: <T>(data: T, overrides?: Partial<FactoryApiResponse<T>>) =>
    generateApiResponse(data, overrides),
  apiError: (overrides?: Partial<FactoryApiError>) =>
    generateApiError(overrides),
};

export default Factory;
