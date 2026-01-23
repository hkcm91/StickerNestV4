/**
 * StickerNest v2 - Test Factory Types
 * Type definitions for test data generation
 */

// ============================================
// User Types
// ============================================

export interface FactoryUser {
  id: string;
  email: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  role: 'user' | 'admin' | 'moderator';
  createdAt: string;
  updatedAt: string;
  preferences: FactoryUserPreferences;
}

export interface FactoryUserPreferences {
  theme: 'light' | 'dark' | 'system';
  language: string;
  notifications: boolean;
  reducedMotion: boolean;
}

// ============================================
// Canvas Types
// ============================================

export interface FactoryCanvas {
  id: string;
  name: string;
  slug: string;
  ownerId: string;
  isPublic: boolean;
  width: number;
  height: number;
  backgroundColor: string;
  createdAt: string;
  updatedAt: string;
  widgets: FactoryWidget[];
  stickers: FactorySticker[];
}

export interface FactoryWidget {
  id: string;
  type: string;
  canvasId: string;
  position: { x: number; y: number };
  size: { width: number; height: number };
  rotation: number;
  zIndex: number;
  locked: boolean;
  visible: boolean;
  config: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface FactorySticker {
  id: string;
  canvasId: string;
  imageUrl: string;
  position: { x: number; y: number };
  size: { width: number; height: number };
  rotation: number;
  zIndex: number;
  opacity: number;
  flipX: boolean;
  flipY: boolean;
  filters: FactoryStickerFilters;
  createdAt: string;
}

export interface FactoryStickerFilters {
  brightness: number;
  contrast: number;
  saturation: number;
  blur: number;
  hueRotate: number;
}

// ============================================
// Widget Configuration Types
// ============================================

export interface FactoryNoteWidget extends FactoryWidget {
  type: 'note';
  config: {
    content: string;
    backgroundColor: string;
    textColor: string;
    fontSize: number;
  };
}

export interface FactoryImageWidget extends FactoryWidget {
  type: 'image';
  config: {
    src: string;
    alt: string;
    objectFit: 'cover' | 'contain' | 'fill';
  };
}

export interface FactoryClockWidget extends FactoryWidget {
  type: 'clock';
  config: {
    timezone: string;
    format: '12h' | '24h';
    showSeconds: boolean;
  };
}

export interface FactoryWeatherWidget extends FactoryWidget {
  type: 'weather';
  config: {
    location: string;
    units: 'metric' | 'imperial';
  };
}

export interface FactoryTodoWidget extends FactoryWidget {
  type: 'todo';
  config: {
    title: string;
    items: FactoryTodoItem[];
  };
}

export interface FactoryTodoItem {
  id: string;
  text: string;
  completed: boolean;
  createdAt: string;
}

// ============================================
// Test Session Types
// ============================================

export interface FactoryTestSession {
  id: string;
  name: string;
  browser: 'chromium' | 'firefox' | 'webkit';
  viewport: { width: number; height: number };
  actions: FactoryTestAction[];
  assertions: FactoryTestAssertion[];
  duration: number;
  startedAt: string;
  endedAt: string;
}

export interface FactoryTestAction {
  id: string;
  type: 'click' | 'fill' | 'select' | 'hover' | 'navigate' | 'scroll' | 'keyboard';
  selector?: string;
  value?: string;
  timestamp: number;
  metadata?: Record<string, unknown>;
}

export interface FactoryTestAssertion {
  id: string;
  type: 'visible' | 'hidden' | 'text' | 'value' | 'count' | 'attribute';
  selector: string;
  expected: unknown;
  actual?: unknown;
  passed?: boolean;
}

// ============================================
// Test Report Types
// ============================================

export interface FactoryTestReport {
  id: string;
  timestamp: string;
  duration: number;
  stats: {
    total: number;
    passed: number;
    failed: number;
    skipped: number;
    flaky: number;
  };
  suites: FactoryTestSuite[];
}

export interface FactoryTestSuite {
  id: string;
  title: string;
  file: string;
  tests: FactoryTestResult[];
  suites: FactoryTestSuite[];
}

export interface FactoryTestResult {
  id: string;
  title: string;
  file: string;
  status: 'passed' | 'failed' | 'skipped';
  duration: number;
  retries: number;
  error?: {
    message: string;
    stack: string;
    snippet?: string;
  };
  attachments: FactoryTestAttachment[];
}

export interface FactoryTestAttachment {
  name: string;
  contentType: string;
  path: string;
}

// ============================================
// API Response Types
// ============================================

export interface FactoryApiResponse<T> {
  data: T;
  status: number;
  headers: Record<string, string>;
  delay?: number;
}

export interface FactoryApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
  status: number;
}

// ============================================
// Factory Options
// ============================================

export interface FactoryOptions {
  seed?: number;
  locale?: string;
}

export interface GeneratorOptions<T> {
  count?: number;
  overrides?: Partial<T>;
  sequence?: number;
}
