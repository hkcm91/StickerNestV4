/**
 * StickerNest Wiki System - Theme Tokens
 * Extends StickerNest base tokens with wiki-specific variables.
 */

import { useEffect, useRef } from 'react';
import { getWikiEventBus, WIKI_EVENTS } from './wikiEvents';

export interface WikiThemePayload {
  preset: string;
  presetName: string;
  accentColor: string;
  darkMode: boolean;
  highContrast: boolean;
  tokens: Record<string, string>;
  timestamp: number;
}

export const WIKI_THEME_DEFAULTS: Record<string, string> = {
  '--wiki-color-bg-primary': 'var(--sn-bg-primary, #0a0a1a)',
  '--wiki-color-bg-secondary': 'var(--sn-bg-secondary, #12122a)',
  '--wiki-color-panel': 'var(--sn-bg-tertiary, #1a1a3a)',
  '--wiki-color-text-primary': 'var(--sn-text-primary, #f0f4f8)',
  '--wiki-color-text-secondary': 'var(--sn-text-secondary, #94a3b8)',
  '--wiki-color-accent': 'var(--sn-accent-primary, #8b5cf6)',
  '--wiki-radius-sm': 'var(--sn-radius-sm, 4px)',
  '--wiki-radius-md': 'var(--sn-radius-md, 6px)',
  '--wiki-radius-lg': 'var(--sn-radius-lg, 8px)',
  '--wiki-shadow-sm': 'var(--sn-elevation-1, 0 1px 2px rgba(0,0,0,0.3))',
  '--wiki-shadow-md': 'var(--sn-elevation-2, 0 2px 4px rgba(0,0,0,0.4))',
  '--wiki-spacing-xs': '4px',
  '--wiki-spacing-sm': '8px',
  '--wiki-spacing-md': '12px',
  '--wiki-spacing-lg': '16px',
};

export const wikiThemeVars = {
  color: {
    bgPrimary: 'var(--wiki-color-bg-primary)',
    bgSecondary: 'var(--wiki-color-bg-secondary)',
    panel: 'var(--wiki-color-panel)',
    textPrimary: 'var(--wiki-color-text-primary)',
    textSecondary: 'var(--wiki-color-text-secondary)',
    accent: 'var(--wiki-color-accent)',
  },
  radius: {
    sm: 'var(--wiki-radius-sm)',
    md: 'var(--wiki-radius-md)',
    lg: 'var(--wiki-radius-lg)',
  },
  shadow: {
    sm: 'var(--wiki-shadow-sm)',
    md: 'var(--wiki-shadow-md)',
  },
  spacing: {
    xs: 'var(--wiki-spacing-xs)',
    sm: 'var(--wiki-spacing-sm)',
    md: 'var(--wiki-spacing-md)',
    lg: 'var(--wiki-spacing-lg)',
  },
};

export function getWikiThemeCssVariables(): string {
  return Object.entries(WIKI_THEME_DEFAULTS)
    .map(([key, value]) => `${key}: ${value};`)
    .join('\n');
}

export function applyWikiThemeTokens(target?: HTMLElement): void {
  if (typeof document === 'undefined') return;
  const element = target ?? document.documentElement;
  Object.entries(WIKI_THEME_DEFAULTS).forEach(([key, value]) => {
    element.style.setProperty(key, value);
  });
}

/**
 * Apply custom theme tokens to an element
 */
export function applyWikiTheme(tokens: Record<string, string>, target?: HTMLElement): void {
  if (typeof document === 'undefined') return;
  const element = target ?? document.documentElement;
  Object.entries(tokens).forEach(([key, value]) => {
    element.style.setProperty(key, value);
  });
}

/**
 * Hook that listens for wiki theme changes and applies them to the component's container.
 * Use this in wiki widget components to make them respond to theme controller changes.
 *
 * @param containerRef - React ref to the container element where theme tokens should be applied
 */
export function useWikiTheme(containerRef: React.RefObject<HTMLElement | null>): void {
  // Store containerRef in a ref to avoid dependency issues
  const containerRefRef = useRef(containerRef);
  containerRefRef.current = containerRef;

  // Apply default tokens on mount only
  useEffect(() => {
    if (containerRefRef.current?.current) {
      applyWikiThemeTokens(containerRefRef.current.current);
    }
  }, []);

  // Subscribe to theme changes - stable effect with no dependencies
  useEffect(() => {
    const eventBus = getWikiEventBus();

    const handleThemeChange = (event: { payload?: WikiThemePayload }) => {
      const payload = event.payload;
      if (!payload?.tokens) return;

      // Apply tokens to the container element
      if (containerRefRef.current?.current) {
        applyWikiTheme(payload.tokens, containerRefRef.current.current);
      }
    };

    const unsubscribe = eventBus.on(WIKI_EVENTS.themeChanged, handleThemeChange);
    return unsubscribe;
  }, []);
}
