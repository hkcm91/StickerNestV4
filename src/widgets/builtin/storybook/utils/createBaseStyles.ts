/**
 * StickerNest v2 - Storybook Base Styles Generator
 *
 * Generates common CSS styles shared across storybook widgets.
 * Reduces duplication in widget HTML templates.
 */

import { COLORS, SIZES, TIMING, CSS, SCROLLBAR_CSS } from '../constants';

/**
 * CSS reset and base body styles.
 */
export const BASE_RESET_CSS = `
* { margin: 0; padding: 0; box-sizing: border-box; }
html, body {
  width: 100%;
  height: 100%;
  overflow: hidden;
  font-family: ${CSS.fontFamily};
  background: ${COLORS.background.dark};
  color: ${COLORS.white.primary};
}
`.trim();

/**
 * Transparent background variant for storybook container.
 */
export const BASE_RESET_TRANSPARENT_CSS = `
* { margin: 0; padding: 0; box-sizing: border-box; }
html, body {
  width: 100%;
  height: 100%;
  overflow: hidden;
  font-family: ${CSS.fontFamily};
  background: transparent;
}
`.trim();

/**
 * Common button base styles.
 */
export const BUTTON_BASE_CSS = `
.btn-base {
  border: none;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: ${CSS.transitionNormal};
}

.btn-base:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}
`.trim();

/**
 * Navigation button styles (prev/next/add).
 */
export const NAV_BUTTON_CSS = `
.nav-btn {
  width: ${SIZES.button.large}px;
  height: ${SIZES.button.large}px;
  border: none;
  background: ${COLORS.white.ghostLight};
  color: ${COLORS.white.secondary};
  font-size: ${SIZES.fontSize.xl}px;
  border-radius: ${SIZES.borderRadius.lg}px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: ${CSS.transitionNormal};
}

.nav-btn:hover:not(:disabled) {
  background: ${COLORS.accent.medium};
  color: white;
}

.nav-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.nav-btn.active {
  background: ${COLORS.accent.subtle};
  color: ${COLORS.accent.base};
}
`.trim();

/**
 * Accent-colored button styles.
 */
export const ACCENT_BUTTON_CSS = `
.accent-btn {
  background: ${COLORS.accent.subtle};
  color: ${COLORS.accent.base};
}

.accent-btn:hover:not(:disabled) {
  background: ${COLORS.accent.medium};
  color: white;
}
`.trim();

/**
 * Small toolbar button styles.
 */
export const TOOLBAR_BUTTON_CSS = `
.toolbar-btn {
  width: ${SIZES.button.small}px;
  height: ${SIZES.button.small}px;
  border: none;
  background: ${COLORS.black.heavy};
  color: ${COLORS.white.secondary};
  font-size: ${SIZES.fontSize.sm}px;
  border-radius: ${SIZES.borderRadius.sm}px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}

.toolbar-btn:hover {
  background: ${COLORS.accent.light};
  color: white;
}
`.trim();

/**
 * Category tab styles (for templates widget).
 */
export const CATEGORY_TAB_CSS = `
.category-tab {
  padding: ${SIZES.padding.sm}px ${SIZES.padding.lg}px;
  font-size: ${SIZES.fontSize.sm}px;
  background: ${COLORS.white.panel};
  border: none;
  color: ${COLORS.white.muted};
  border-radius: ${SIZES.borderRadius.md}px;
  cursor: pointer;
  transition: ${CSS.transitionNormal};
}

.category-tab:hover {
  background: ${COLORS.white.ghost};
  color: ${COLORS.white.secondary};
}

.category-tab.active {
  background: ${COLORS.accent.subtle};
  color: ${COLORS.accent.base};
}
`.trim();

/**
 * Control button styles (circular, for auto-turner).
 */
export const CONTROL_BUTTON_CSS = `
.control-btn {
  width: ${SIZES.button.xlarge}px;
  height: ${SIZES.button.xlarge}px;
  border: none;
  border-radius: 50%;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: ${CSS.transitionNormal};
}

.play-btn {
  background: ${COLORS.accent.subtle};
  color: ${COLORS.accent.base};
}

.play-btn:hover {
  background: ${COLORS.accent.medium};
  color: white;
}

.play-btn.playing {
  background: ${COLORS.danger.subtle};
  color: ${COLORS.danger.base};
}

.play-btn.playing:hover {
  background: ${COLORS.danger.medium};
  color: white;
}

.skip-btn {
  background: ${COLORS.white.ghostLight};
  color: ${COLORS.white.tertiary};
  display: flex;
  align-items: center;
}

.skip-btn:hover {
  background: ${COLORS.white.border};
  color: white;
}
`.trim();

/**
 * Small interval button styles.
 */
export const INTERVAL_BUTTON_CSS = `
.interval-btn {
  width: ${SIZES.button.small}px;
  height: ${SIZES.button.small}px;
  border: none;
  background: ${COLORS.white.ghostLight};
  color: ${COLORS.white.tertiary};
  border-radius: ${SIZES.borderRadius.sm}px;
  cursor: pointer;
  font-size: ${SIZES.fontSize.lg}px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.interval-btn:hover {
  background: ${COLORS.white.border};
  color: white;
}
`.trim();

/**
 * Header section styles.
 */
export const HEADER_CSS = `
.widget-header {
  padding: ${SIZES.padding.lg}px ${SIZES.padding.xl}px;
  background: ${COLORS.background.darker};
  border-bottom: 1px solid ${COLORS.white.ghost};
}

.widget-header h3 {
  font-size: ${SIZES.fontSize.lg}px;
  font-weight: 600;
  margin-bottom: ${SIZES.gap.sm}px;
}
`.trim();

/**
 * Footer section styles.
 */
export const FOOTER_CSS = `
.widget-footer {
  padding: ${SIZES.padding.lg}px;
  background: ${COLORS.background.darker};
  border-top: 1px solid ${COLORS.white.ghost};
  display: flex;
  gap: ${SIZES.gap.sm}px;
}
`.trim();

/**
 * Card styles (for templates).
 */
export const CARD_CSS = `
.card {
  aspect-ratio: 2/3;
  background: ${COLORS.white.panel};
  border: 2px solid ${COLORS.white.ghost};
  border-radius: ${SIZES.borderRadius.lg}px;
  cursor: grab;
  position: relative;
  overflow: hidden;
  transition: ${CSS.transitionNormal};
}

.card:hover {
  border-color: ${COLORS.accent.medium};
  background: ${COLORS.accent.ghost};
  transform: translateY(-2px);
}

.card.selected {
  border-color: ${COLORS.accent.light};
  box-shadow: 0 0 0 2px ${COLORS.accent.subtle};
}

.card:active {
  cursor: grabbing;
}
`.trim();

/**
 * Panel styles (for storybook pages).
 */
export const PANEL_CSS = `
.panel {
  position: absolute;
  background: ${COLORS.white.panelLight};
  border: 2px solid ${COLORS.white.border};
  border-radius: ${SIZES.borderRadius.sm}px;
  cursor: move;
  transition: box-shadow ${TIMING.transition.normal}s;
}

.panel:hover { box-shadow: 0 0 0 2px ${COLORS.accent.subtle}; }
.panel.selected { box-shadow: 0 0 0 2px ${COLORS.accent.medium}; }
.panel.locked { cursor: default; }

.panel-content {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
}

.panel-resize-handle {
  position: absolute;
  width: ${SIZES.panel.resizeHandleSize}px;
  height: ${SIZES.panel.resizeHandleSize}px;
  background: ${COLORS.accent.medium};
  border-radius: 2px;
  cursor: nwse-resize;
  bottom: -6px;
  right: -6px;
  opacity: 0;
  transition: opacity ${TIMING.transition.normal}s;
}

.panel:hover .panel-resize-handle,
.panel.selected .panel-resize-handle {
  opacity: 1;
}
`.trim();

/**
 * Drop zone styles.
 */
export const DROP_ZONE_CSS = `
.drop-zone {
  position: absolute;
  top: 0; left: 0; right: 0; bottom: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  opacity: 0;
  transition: opacity ${TIMING.transition.normal}s;
  z-index: 50;
}

.drop-zone.active {
  opacity: 1;
  pointer-events: auto;
  background: ${COLORS.accent.ghost};
  border: 2px dashed ${COLORS.accent.medium};
}

.drop-zone-text {
  color: ${COLORS.accent.light};
  font-size: ${SIZES.fontSize.lg}px;
  font-weight: 500;
}
`.trim();

/**
 * Entity styles.
 */
export const ENTITY_CSS = `
.entity {
  position: absolute;
  cursor: move;
  user-select: none;
}

.entity.selected {
  outline: 2px solid ${COLORS.accent.light};
  outline-offset: 2px;
}

.entity.locked { cursor: default; }
`.trim();

/**
 * Play/Pause icon styles (CSS-only).
 */
export const PLAY_PAUSE_ICONS_CSS = `
.icon-play::before {
  content: '';
  display: block;
  width: 0;
  height: 0;
  border-left: 12px solid currentColor;
  border-top: 8px solid transparent;
  border-bottom: 8px solid transparent;
  margin-left: 3px;
}

.icon-pause::before {
  content: '';
  display: block;
  width: 12px;
  height: 14px;
  border-left: 4px solid currentColor;
  border-right: 4px solid currentColor;
}

.icon-skip::before {
  content: '';
  display: block;
  width: 0;
  height: 0;
  border-left: 8px solid currentColor;
  border-top: 6px solid transparent;
  border-bottom: 6px solid transparent;
}

.icon-skip::after {
  content: '';
  display: block;
  width: 3px;
  height: 12px;
  background: currentColor;
  margin-left: 2px;
}
`.trim();

/**
 * Scrollbar styles.
 */
export const SCROLLBAR_STYLES = SCROLLBAR_CSS;

/**
 * Create complete base styles for a widget.
 * @param options Configuration options
 */
export function createBaseStyles(options: {
  includeScrollbar?: boolean;
  transparentBackground?: boolean;
  includeButtons?: boolean;
  includeCards?: boolean;
  includePanels?: boolean;
  includeDropZone?: boolean;
  includeEntities?: boolean;
  includePlayIcons?: boolean;
  customStyles?: string;
} = {}): string {
  const styles: string[] = [];

  // Base reset
  styles.push(
    options.transparentBackground ? BASE_RESET_TRANSPARENT_CSS : BASE_RESET_CSS
  );

  // Optional components
  if (options.includeButtons) {
    styles.push(NAV_BUTTON_CSS);
    styles.push(ACCENT_BUTTON_CSS);
    styles.push(TOOLBAR_BUTTON_CSS);
  }

  if (options.includeCards) {
    styles.push(CARD_CSS);
    styles.push(CATEGORY_TAB_CSS);
  }

  if (options.includePanels) {
    styles.push(PANEL_CSS);
  }

  if (options.includeDropZone) {
    styles.push(DROP_ZONE_CSS);
  }

  if (options.includeEntities) {
    styles.push(ENTITY_CSS);
  }

  if (options.includePlayIcons) {
    styles.push(CONTROL_BUTTON_CSS);
    styles.push(INTERVAL_BUTTON_CSS);
    styles.push(PLAY_PAUSE_ICONS_CSS);
  }

  if (options.includeScrollbar) {
    styles.push(SCROLLBAR_STYLES);
  }

  if (options.customStyles) {
    styles.push(options.customStyles);
  }

  return styles.join('\n\n');
}
