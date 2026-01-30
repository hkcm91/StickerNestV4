/**
 * StickerNest v5 - Mock Content Data Fixtures
 *
 * Pre-defined content items for testing purposes.
 *
 * @module platform/testing/fixtures/content
 * @version 5.0.0
 */

import type { ContentItem, ContentType, ContentMetadata } from '../../types';
import { TEST_USER, CREATOR_USER } from './users';

// ============================================================================
// Mock Content Items
// ============================================================================

/**
 * Sample sticker content item
 */
export const STICKER_CONTENT: ContentItem = {
  id: 'content-sticker-001',
  ownerId: TEST_USER.id,
  type: 'sticker',
  name: 'Happy Cat Sticker',
  description: 'A cute happy cat sticker',
  mimeType: 'image/svg+xml',
  size: 4567,
  url: 'https://storage.test/stickers/happy-cat.svg',
  thumbnailUrl: 'https://storage.test/stickers/happy-cat-thumb.png',
  tags: ['cat', 'happy', 'animal'],
  metadata: {
    width: 256,
    height: 256,
    version: '1.0.0',
  },
  createdAt: '2024-01-10T10:00:00.000Z',
  updatedAt: '2024-01-10T10:00:00.000Z',
};

/**
 * Sample image content item
 */
export const IMAGE_CONTENT: ContentItem = {
  id: 'content-image-001',
  ownerId: TEST_USER.id,
  type: 'image',
  name: 'Background Gradient',
  description: 'A beautiful gradient background',
  mimeType: 'image/png',
  size: 125000,
  url: 'https://storage.test/images/gradient-bg.png',
  thumbnailUrl: 'https://storage.test/images/gradient-bg-thumb.png',
  tags: ['background', 'gradient', 'abstract'],
  metadata: {
    width: 1920,
    height: 1080,
  },
  createdAt: '2024-01-11T11:00:00.000Z',
  updatedAt: '2024-01-11T11:00:00.000Z',
};

/**
 * Sample Lottie animation content item
 */
export const LOTTIE_CONTENT: ContentItem = {
  id: 'content-lottie-001',
  ownerId: CREATOR_USER.id,
  type: 'lottie',
  name: 'Loading Spinner',
  description: 'Animated loading spinner',
  mimeType: 'application/json',
  size: 8900,
  url: 'https://storage.test/lottie/spinner.json',
  thumbnailUrl: 'https://storage.test/lottie/spinner-thumb.gif',
  tags: ['animation', 'loading', 'ui'],
  metadata: {
    width: 200,
    height: 200,
    frameCount: 60,
    duration: 2000,
  },
  createdAt: '2024-01-12T12:00:00.000Z',
  updatedAt: '2024-01-12T12:00:00.000Z',
};

/**
 * Sample widget bundle content item
 */
export const WIDGET_CONTENT: ContentItem = {
  id: 'content-widget-001',
  ownerId: CREATOR_USER.id,
  type: 'widget',
  name: 'Weather Widget',
  description: 'Display current weather information',
  mimeType: 'application/zip',
  size: 45000,
  url: 'https://storage.test/widgets/weather-widget.zip',
  tags: ['widget', 'weather', 'utility'],
  metadata: {
    version: '1.2.0',
    permissions: ['api:weather'],
    minPlatformVersion: '5.0.0',
  },
  createdAt: '2024-01-13T13:00:00.000Z',
  updatedAt: '2024-01-15T09:00:00.000Z',
};

/**
 * Sample canvas content item
 */
export const CANVAS_CONTENT: ContentItem = {
  id: 'content-canvas-001',
  ownerId: TEST_USER.id,
  type: 'canvas',
  name: 'My Dashboard',
  description: 'Personal productivity dashboard',
  mimeType: 'application/json',
  size: 12500,
  url: 'https://storage.test/canvases/dashboard.json',
  thumbnailUrl: 'https://storage.test/canvases/dashboard-thumb.png',
  tags: ['dashboard', 'productivity'],
  metadata: {
    widgetCount: 8,
    lastEditedBy: TEST_USER.id,
  },
  createdAt: '2024-01-05T09:00:00.000Z',
  updatedAt: '2024-01-18T14:30:00.000Z',
};

/**
 * Sample template content item
 */
export const TEMPLATE_CONTENT: ContentItem = {
  id: 'content-template-001',
  ownerId: CREATOR_USER.id,
  type: 'template',
  name: 'Project Tracker Template',
  description: 'A template for tracking project progress',
  mimeType: 'application/json',
  size: 8500,
  url: 'https://storage.test/templates/project-tracker.json',
  thumbnailUrl: 'https://storage.test/templates/project-tracker-thumb.png',
  tags: ['template', 'project', 'tracker'],
  metadata: {
    category: 'productivity',
    difficulty: 'beginner',
    estimatedSetupTime: 5,
  },
  createdAt: '2024-01-08T08:00:00.000Z',
  updatedAt: '2024-01-08T08:00:00.000Z',
};

/**
 * Sample document content item
 */
export const DOCUMENT_CONTENT: ContentItem = {
  id: 'content-document-001',
  ownerId: TEST_USER.id,
  type: 'document',
  name: 'Project Notes',
  description: 'Notes for ongoing project',
  mimeType: 'text/markdown',
  size: 3200,
  url: 'https://storage.test/documents/project-notes.md',
  tags: ['notes', 'project'],
  metadata: {
    wordCount: 450,
    lastEditedAt: '2024-01-17T16:45:00.000Z',
  },
  createdAt: '2024-01-02T10:00:00.000Z',
  updatedAt: '2024-01-17T16:45:00.000Z',
};

/**
 * Sample blob content item
 */
export const BLOB_CONTENT: ContentItem = {
  id: 'content-blob-001',
  ownerId: TEST_USER.id,
  type: 'blob',
  name: 'data-export.csv',
  description: 'Exported data file',
  mimeType: 'text/csv',
  size: 75000,
  url: 'https://storage.test/blobs/data-export.csv',
  tags: ['export', 'data'],
  metadata: {
    rowCount: 1500,
    columnCount: 12,
  },
  createdAt: '2024-01-16T11:00:00.000Z',
  updatedAt: '2024-01-16T11:00:00.000Z',
};

// ============================================================================
// Content Collections
// ============================================================================

/**
 * All mock content items
 */
export const ALL_CONTENT_ITEMS: ContentItem[] = [
  STICKER_CONTENT,
  IMAGE_CONTENT,
  LOTTIE_CONTENT,
  WIDGET_CONTENT,
  CANVAS_CONTENT,
  TEMPLATE_CONTENT,
  DOCUMENT_CONTENT,
  BLOB_CONTENT,
];

/**
 * Content items by user
 */
export const TEST_USER_CONTENT: ContentItem[] = ALL_CONTENT_ITEMS.filter(
  item => item.ownerId === TEST_USER.id
);

export const CREATOR_USER_CONTENT: ContentItem[] = ALL_CONTENT_ITEMS.filter(
  item => item.ownerId === CREATOR_USER.id
);

/**
 * Get content items by type
 */
export function getContentByType(type: ContentType): ContentItem[] {
  return ALL_CONTENT_ITEMS.filter(item => item.type === type);
}

/**
 * Get content items by tag
 */
export function getContentByTag(tag: string): ContentItem[] {
  return ALL_CONTENT_ITEMS.filter(item => item.tags.includes(tag));
}

// ============================================================================
// Content Generators
// ============================================================================

/**
 * Generate a random content item
 */
export function generateRandomContent(
  ownerId: string,
  type: ContentType = 'image',
  overrides?: Partial<ContentItem>
): ContentItem {
  const id = `content-${type}-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const now = new Date().toISOString();

  const typeDefaults: Record<ContentType, Partial<ContentItem>> = {
    image: {
      mimeType: 'image/png',
      size: Math.floor(Math.random() * 500000) + 10000,
      metadata: { width: 1024, height: 768 },
    },
    sticker: {
      mimeType: 'image/svg+xml',
      size: Math.floor(Math.random() * 10000) + 1000,
      metadata: { width: 256, height: 256 },
    },
    lottie: {
      mimeType: 'application/json',
      size: Math.floor(Math.random() * 50000) + 5000,
      metadata: { frameCount: 60, duration: 2000 },
    },
    widget: {
      mimeType: 'application/zip',
      size: Math.floor(Math.random() * 100000) + 20000,
      metadata: { version: '1.0.0' },
    },
    canvas: {
      mimeType: 'application/json',
      size: Math.floor(Math.random() * 50000) + 5000,
      metadata: { widgetCount: Math.floor(Math.random() * 20) },
    },
    template: {
      mimeType: 'application/json',
      size: Math.floor(Math.random() * 20000) + 3000,
      metadata: { category: 'general' },
    },
    document: {
      mimeType: 'text/markdown',
      size: Math.floor(Math.random() * 10000) + 500,
      metadata: { wordCount: Math.floor(Math.random() * 1000) },
    },
    blob: {
      mimeType: 'application/octet-stream',
      size: Math.floor(Math.random() * 1000000) + 10000,
      metadata: {},
    },
  };

  const defaults = typeDefaults[type];

  return {
    id,
    ownerId,
    type,
    name: `${type}-${id.slice(-6)}`,
    mimeType: defaults.mimeType || 'application/octet-stream',
    size: defaults.size || 10000,
    url: `https://storage.test/${type}s/${id}`,
    tags: [],
    metadata: defaults.metadata || {},
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

/**
 * Generate multiple random content items
 */
export function generateRandomContentList(
  ownerId: string,
  count: number,
  type?: ContentType
): ContentItem[] {
  const types: ContentType[] = type
    ? [type]
    : ['image', 'sticker', 'lottie', 'widget', 'canvas', 'template', 'document', 'blob'];

  return Array.from({ length: count }, () => {
    const randomType = types[Math.floor(Math.random() * types.length)];
    return generateRandomContent(ownerId, randomType);
  });
}

// ============================================================================
// Mock File Generators
// ============================================================================

/**
 * Create a mock File object for upload testing
 */
export function createMockFile(
  name: string,
  content: string | ArrayBuffer = 'mock file content',
  type = 'text/plain'
): File {
  const blob = new Blob([content], { type });
  return new File([blob], name, { type });
}

/**
 * Create a mock image file
 */
export function createMockImageFile(name = 'test-image.png', width = 100, height = 100): File {
  // Create a simple PNG-like blob (not a real image, but works for testing)
  const content = `PNG mock image ${width}x${height}`;
  return createMockFile(name, content, 'image/png');
}

/**
 * Create a mock SVG sticker file
 */
export function createMockStickerFile(name = 'test-sticker.svg'): File {
  const svgContent = `
    <svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="40" fill="#ff6b6b" />
    </svg>
  `.trim();
  return createMockFile(name, svgContent, 'image/svg+xml');
}

/**
 * Create a mock Lottie animation file
 */
export function createMockLottieFile(name = 'test-animation.json'): File {
  const lottieContent = JSON.stringify({
    v: '5.7.4',
    fr: 60,
    ip: 0,
    op: 60,
    w: 100,
    h: 100,
    nm: 'Mock Animation',
    layers: [],
  });
  return createMockFile(name, lottieContent, 'application/json');
}

/**
 * Create a mock widget bundle file
 */
export function createMockWidgetFile(name = 'test-widget.zip'): File {
  // Mock ZIP content (not a real ZIP, but works for testing)
  const content = 'PK mock zip content for widget bundle';
  return createMockFile(name, content, 'application/zip');
}

/**
 * Create a mock file of specific size
 */
export function createMockFileOfSize(name: string, sizeBytes: number, type = 'application/octet-stream'): File {
  const content = new ArrayBuffer(sizeBytes);
  return createMockFile(name, content, type);
}
