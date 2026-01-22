/**
 * StickerNest v2 - Storybook Widget Types
 *
 * Type definitions for the Storybook Widget - a page-based
 * graphic novel container that supports panels and entities.
 */

/** Panel position within a page */
export interface PanelPosition {
  x: number;
  y: number;
}

/** Panel size */
export interface PanelSize {
  width: number;
  height: number;
}

/** Entity position (relative to panel or page) */
export interface EntityPosition {
  x: number;
  y: number;
}

/**
 * Storybook Panel - A draggable, resizable container within a page
 * that can hold entities. Represents a "frame" in graphic novel terms.
 */
export interface StorybookPanel {
  id: string;
  /** Panel position within the page */
  position: PanelPosition;
  /** Panel dimensions */
  size: PanelSize;
  /** Internal padding in pixels */
  padding: number;
  /** Border radius in pixels */
  borderRadius: number;
  /** Background color/style */
  backgroundColor: string;
  /** Border color */
  borderColor: string;
  /** Border width in pixels */
  borderWidth: number;
  /** Z-index for layering panels */
  zIndex: number;
  /** Whether panel is locked (cannot be moved/resized) */
  locked: boolean;
  /** Whether panel is visible */
  visible: boolean;
  /** Optional panel label/name */
  label?: string;
}

/**
 * Storybook Entity - An item placed within the storybook
 * (e.g., characters, props, text bubbles, images)
 */
export interface StorybookEntity {
  id: string;
  /** Panel ID if entity is inside a panel, null if on page root */
  panelId: string | null;
  /** Position relative to panel (if in panel) or page (if on root) */
  position: EntityPosition;
  /** Scale factor (1 = 100%) */
  scale: number;
  /** Rotation in degrees */
  rotation: number;
  /** Z-index within the panel or page */
  zIndex: number;
  /** Entity type for rendering */
  type: 'image' | 'text' | 'sticker' | 'widget' | 'shape' | 'lottie';
  /** Entity content based on type */
  content: EntityContent;
  /** Whether entity is locked */
  locked: boolean;
  /** Whether entity is visible */
  visible: boolean;
  /** Optional entity name */
  name?: string;
  /** Whether entity spans both pages in spread mode */
  isFullSpread?: boolean;
  /** Which page pair this entity belongs to (for full-spread entities) */
  spreadPageIndices?: [number, number];
}

/** Entity content based on type */
export type EntityContent =
  | ImageEntityContent
  | TextEntityContent
  | StickerEntityContent
  | WidgetEntityContent
  | ShapeEntityContent
  | LottieEntityContent;

export interface ImageEntityContent {
  type: 'image';
  src: string;
  alt?: string;
  width: number;
  height: number;
}

export interface TextEntityContent {
  type: 'text';
  text: string;
  fontSize: number;
  fontFamily: string;
  color: string;
  backgroundColor?: string;
  padding?: number;
  borderRadius?: number;
}

export interface StickerEntityContent {
  type: 'sticker';
  stickerId: string;
  src: string;
  width: number;
  height: number;
}

export interface WidgetEntityContent {
  type: 'widget';
  widgetDefId: string;
  widgetHtml?: string;
  width: number;
  height: number;
  state?: Record<string, unknown>;
}

export interface ShapeEntityContent {
  type: 'shape';
  shapeType: 'rectangle' | 'ellipse' | 'triangle' | 'line';
  fill: string;
  stroke: string;
  strokeWidth: number;
  width: number;
  height: number;
}

export interface LottieEntityContent {
  type: 'lottie';
  src: string;
  width: number;
  height: number;
  loop?: boolean;
  autoplay?: boolean;
}

/**
 * Storybook Page - A single page in the storybook
 * containing panels and entities
 */
export interface StorybookPage {
  id: string;
  /** Page number (1-indexed for display) */
  pageNumber: number;
  /** Optional page title */
  title?: string;
  /** Background color/image for the page */
  backgroundColor: string;
  /** Background image URL (optional) */
  backgroundImage?: string;
  /** Panels on this page */
  panels: StorybookPanel[];
  /** Entities on this page (may be in panels or on page root) */
  entities: StorybookEntity[];
  /** Whether panels are enabled for this page */
  panelsEnabled: boolean;
}

/**
 * Default page dimensions (comic-book style)
 */
export const DEFAULT_PAGE_WIDTH = 800;
export const DEFAULT_PAGE_HEIGHT = 1200;

/** Display mode for the storybook */
export type DisplayMode = 'single' | 'spread';

/**
 * Full Storybook Widget State
 */
export interface StorybookWidgetState {
  /** Current page index (0-indexed) */
  currentPageIndex: number;
  /** All pages in the storybook */
  pages: StorybookPage[];
  /** Page dimensions */
  pageWidth: number;
  pageHeight: number;
  /** Storybook title */
  title: string;
  /** Show page numbers */
  showPageNumbers: boolean;
  /** Last saved timestamp */
  lastSaved?: number;
  /** Display mode: single page or two-page spread */
  displayMode: DisplayMode;
  /** Whether page turn animations are enabled */
  animationsEnabled: boolean;
}

/**
 * Create a default panel
 */
export function createDefaultPanel(id: string, x: number, y: number): StorybookPanel {
  return {
    id,
    position: { x, y },
    size: { width: 300, height: 250 },
    padding: 12,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderColor: 'rgba(255, 255, 255, 0.2)',
    borderWidth: 2,
    zIndex: 1,
    locked: false,
    visible: true,
  };
}

/**
 * Create a default page
 */
export function createDefaultPage(id: string, pageNumber: number): StorybookPage {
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
 * Create default widget state
 */
export function createDefaultStorybookState(): StorybookWidgetState {
  const firstPage = createDefaultPage('page-1', 1);
  return {
    currentPageIndex: 0,
    pages: [firstPage],
    pageWidth: DEFAULT_PAGE_WIDTH,
    pageHeight: DEFAULT_PAGE_HEIGHT,
    title: 'My Storybook',
    showPageNumbers: true,
    displayMode: 'single',
    animationsEnabled: true,
  };
}
