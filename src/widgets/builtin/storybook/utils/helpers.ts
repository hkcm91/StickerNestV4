/**
 * StickerNest v2 - Storybook Widget Helpers
 *
 * Shared utility functions for all storybook-related widgets.
 */

/**
 * Generate a unique ID with a given prefix.
 * Uses timestamp + random string for uniqueness.
 */
export function generateId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Clamp a value between min and max bounds.
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Convert a value to pixels string.
 */
export function px(value: number): string {
  return `${value}px`;
}

/**
 * Convert a value to seconds string.
 */
export function seconds(value: number): string {
  return `${value}s`;
}

/**
 * Create CSS style string from an object.
 */
export function styleString(styles: Record<string, string | number>): string {
  return Object.entries(styles)
    .map(([key, value]) => {
      // Convert camelCase to kebab-case
      const cssKey = key.replace(/([A-Z])/g, '-$1').toLowerCase();
      return `${cssKey}:${value}`;
    })
    .join(';');
}

/**
 * Generate inline JavaScript code for generateId function.
 * Used in HTML templates.
 */
export const GENERATE_ID_JS = `
function generateId(prefix) {
  return prefix + '-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
}
`.trim();

/**
 * Generate inline JavaScript code for clamp function.
 * Used in HTML templates.
 */
export const CLAMP_JS = `
function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
`.trim();

/**
 * Type definition for panel position.
 */
export interface Position {
  x: number;
  y: number;
}

/**
 * Type definition for panel size.
 */
export interface Size {
  width: number;
  height: number;
}

/**
 * Type definition for a panel object.
 */
export interface Panel {
  id: string;
  position: Position;
  size: Size;
  padding?: number;
  borderRadius?: number;
  backgroundColor?: string;
  borderColor?: string;
  borderWidth?: number;
  zIndex?: number;
  locked?: boolean;
  visible?: boolean;
}

/**
 * Type definition for entity content.
 */
export interface EntityContent {
  type: 'image' | 'sticker' | 'text' | 'widget';
  src?: string;
  width?: number;
  height?: number;
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  color?: string;
  padding?: number;
  backgroundColor?: string;
  borderRadius?: number;
  stickerId?: string;
  widgetId?: string;
  name?: string;
}

/**
 * Type definition for an entity object.
 */
export interface Entity {
  id: string;
  panelId?: string | null;
  position: Position;
  scale?: number;
  rotation?: number;
  zIndex?: number;
  type?: string;
  content: EntityContent;
  locked?: boolean;
  visible?: boolean;
}

/**
 * Type definition for a page object.
 */
export interface Page {
  id: string;
  pageNumber: number;
  backgroundColor?: string;
  backgroundImage?: string;
  panels: Panel[];
  entities: Entity[];
  panelsEnabled?: boolean;
}

/**
 * Type definition for storybook state.
 */
export interface StorybookState {
  currentPageIndex: number;
  pages: Page[];
  pageWidth: number;
  pageHeight: number;
  displayMode: 'single' | 'spread';
  animationsEnabled: boolean;
  lastSaved?: number;
}

/**
 * Create a default panel configuration.
 */
export function createDefaultPanel(
  id: string,
  position: Position = { x: 50, y: 50 },
  size: Size = { width: 200, height: 150 },
  zIndex: number = 1
): Panel {
  return {
    id,
    position,
    size,
    padding: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderColor: 'rgba(255,255,255,0.15)',
    borderWidth: 2,
    zIndex,
    locked: false,
    visible: true,
  };
}

/**
 * Create a default page configuration.
 */
export function createDefaultPage(id: string, pageNumber: number): Page {
  return {
    id,
    pageNumber,
    backgroundColor: '#1a1a2e',
    panels: [],
    entities: [],
    panelsEnabled: true,
  };
}

/**
 * Create initial storybook state.
 */
export function createInitialState(): StorybookState {
  return {
    currentPageIndex: 0,
    pages: [createDefaultPage('page-1', 1)],
    pageWidth: 320,
    pageHeight: 450,
    displayMode: 'spread',
    animationsEnabled: true,
  };
}

/**
 * Calculate visible page indices based on current index and display mode.
 */
export function getVisiblePages(
  currentIndex: number,
  totalPages: number,
  displayMode: 'single' | 'spread'
): number[] {
  if (displayMode === 'single') return [currentIndex];

  const pageNum = currentIndex + 1;

  // Cover alone
  if (pageNum === 1) return [0];

  // Even page number - show with next page
  if (pageNum % 2 === 0) {
    return currentIndex + 1 < totalPages
      ? [currentIndex, currentIndex + 1]
      : [currentIndex];
  }

  // Odd page number - show with previous page
  return [currentIndex - 1, currentIndex];
}
