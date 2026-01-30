/**
 * StickerNest v2 - AI Generator Constants
 * Centralized constants for the AI Widget Generator
 */

import type { FeatureRequirements } from '../../../services/widget-generator-v2';

// ============================================
// Icons (avoiding emoji literals in components)
// ============================================

export const ICONS = {
  robot: '\u{1F916}',         // Robot face
  celebration: '\u{1F389}',   // Party popper
  error: '\u{274C}',          // Cross mark
  sparkles: '\u{2728}',       // Sparkles
  pointUp: '\u{1F446}',       // Point up
  disk: '\u{1F4BE}',          // Floppy disk
  phone: '\u{1F4F1}',         // Mobile phone
  warning: '\u{26A0}\u{FE0F}', // Warning
  keyboard: '\u{2328}\u{FE0F}', // Keyboard
} as const;

// ============================================
// Feature Options
// ============================================

export interface FeatureOption {
  key: keyof FeatureRequirements;
  label: string;
  icon: string;
  default: boolean;
}

export const FEATURE_OPTIONS: FeatureOption[] = [
  { key: 'animations', label: 'Animations', icon: ICONS.sparkles, default: true },
  { key: 'microInteractions', label: 'Hover Effects', icon: ICONS.pointUp, default: true },
  { key: 'persistence', label: 'Save State', icon: ICONS.disk, default: true },
  { key: 'responsive', label: 'Responsive', icon: ICONS.phone, default: true },
  { key: 'errorHandling', label: 'Error States', icon: ICONS.warning, default: false },
  { key: 'keyboardShortcuts', label: 'Keyboard', icon: ICONS.keyboard, default: false },
];

// ============================================
// Style Constants
// ============================================

export const GRADIENTS = {
  primary: 'linear-gradient(135deg, #8b5cf6, #3b82f6)',
} as const;

export const COLORS = {
  successText: '#4ade80',
  successBg: 'rgba(34, 197, 94, 0.15)',
  successBorder: 'rgba(34, 197, 94, 0.4)',
  errorText: '#f87171',
  errorBg: 'rgba(239, 68, 68, 0.15)',
  errorBorder: 'rgba(239, 68, 68, 0.4)',
  feedbackBg: 'rgba(139, 92, 246, 0.08)',
  suggestionBg: 'rgba(255,255,255,0.05)',
} as const;
