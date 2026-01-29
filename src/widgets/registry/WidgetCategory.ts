/**
 * StickerNest v2 - Widget Category Types
 * Defines categories and metadata for widget organization.
 * VERSION: 1.0.0
 */

import type { WidgetDomain, WidgetBadge, WidgetTechnology } from '../../types/library';

/** Widget category identifier */
export type WidgetCategoryId =
  | 'creative' | 'data-visualization' | 'interactive' | 'media'
  | 'productivity' | 'social' | 'spatial' | 'ai-powered' | 'games' | 'system';

/** Widget category metadata interface */
export interface WidgetCategory {
  id: WidgetCategoryId;
  name: string;
  icon: string;
  description: string;
  sortOrder: number;
  color: string;
  bgColor: string;
  shortLabel: string;
  domains: WidgetDomain[];
  visible: boolean;
  keywords: string[];
}

/** Widget-to-category assignment */
export interface WidgetCategoryAssignment {
  widgetId: string;
  categoryId: WidgetCategoryId;
  secondaryCategories?: WidgetCategoryId[];
  tags: string[];
  qualityScore: number;
  featured: boolean;
  assignedAt: number;
}

/** Category validation result */
export interface CategoryValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

/** Forbidden category patterns - prevents organizational debt */
export const FORBIDDEN_CATEGORY_PATTERNS: readonly string[] = [
  'misc', 'miscellaneous', 'other', 'general', 'default',
  'uncategorized', 'unsorted', 'various', 'assorted', 'mixed', 'stuff', 'things', 'etc'
] as const;

/** Default widget categories */
export const DEFAULT_CATEGORIES: readonly WidgetCategory[] = [
  { id: 'creative', name: 'Creative', icon: 'palette', description: 'Design tools, text editing, formatting, and artistic widgets.',
    sortOrder: 0, color: '#a78bfa', bgColor: 'rgba(167,139,250,0.15)', shortLabel: 'CRE', domains: ['text', 'canvas'], visible: true, keywords: ['design', 'art', 'text', 'format', 'style'] },
  { id: 'data-visualization', name: 'Data & Visualization', icon: 'bar-chart-2', description: 'Charts, tables, dashboards, and data display widgets.',
    sortOrder: 1, color: '#22d3ee', bgColor: 'rgba(34,211,238,0.15)', shortLabel: 'DAT', domains: ['data'], visible: true, keywords: ['chart', 'graph', 'table', 'dashboard', 'analytics'] },
  { id: 'interactive', name: 'Interactive', icon: 'mouse-pointer-click', description: 'Controls, forms, inputs, and user interaction widgets.',
    sortOrder: 2, color: '#34d399', bgColor: 'rgba(52,211,153,0.15)', shortLabel: 'INT', domains: ['layout'], visible: true, keywords: ['button', 'form', 'input', 'slider', 'control'] },
  { id: 'media', name: 'Media', icon: 'play-circle', description: 'Audio, video, image players, and streaming widgets.',
    sortOrder: 3, color: '#fbbf24', bgColor: 'rgba(251,191,36,0.15)', shortLabel: 'MED', domains: ['media'], visible: true, keywords: ['video', 'audio', 'image', 'player', 'stream'] },
  { id: 'productivity', name: 'Productivity', icon: 'clock', description: 'Time management, task lists, notes, and organizational widgets.',
    sortOrder: 4, color: '#f97316', bgColor: 'rgba(249,115,22,0.15)', shortLabel: 'PRD', domains: ['time', 'layout'], visible: true, keywords: ['timer', 'clock', 'todo', 'task', 'note'] },
  { id: 'social', name: 'Social', icon: 'users', description: 'Communication, collaboration, and social interaction widgets.',
    sortOrder: 5, color: '#fb7185', bgColor: 'rgba(251,113,133,0.15)', shortLabel: 'SOC', domains: ['social'], visible: true, keywords: ['chat', 'comment', 'share', 'collaborate', 'feed'] },
  { id: 'spatial', name: 'Spatial', icon: 'box', description: 'VR, AR, 3D environments, and spatial computing widgets.',
    sortOrder: 6, color: '#10b981', bgColor: 'rgba(16,185,129,0.15)', shortLabel: 'SPA', domains: ['spatial'], visible: true, keywords: ['vr', 'ar', '3d', 'spatial', 'immersive'] },
  { id: 'ai-powered', name: 'AI Powered', icon: 'sparkles', description: 'AI generation, machine learning pipelines, and automation widgets.',
    sortOrder: 7, color: '#f472b6', bgColor: 'rgba(244,114,182,0.15)', shortLabel: 'AI', domains: ['ai'], visible: true, keywords: ['ai', 'generate', 'automate', 'pipeline', 'assistant'] },
  { id: 'games', name: 'Games', icon: 'gamepad-2', description: 'Gaming widgets, interactive entertainment, and playful experiences.',
    sortOrder: 8, color: '#8b5cf6', bgColor: 'rgba(139,92,246,0.15)', shortLabel: 'GAM', domains: ['games'], visible: true, keywords: ['game', 'play', 'fun', 'interactive', 'entertainment'] },
  { id: 'system', name: 'System', icon: 'settings', description: 'Infrastructure, debugging, internal tools, and system-level widgets.',
    sortOrder: 9, color: '#6b7280', bgColor: 'rgba(107,114,128,0.15)', shortLabel: 'SYS', domains: ['data', 'layout'], visible: true, keywords: ['debug', 'system', 'internal', 'tool', 'utility'] },
] as const;

/** Domain to category mapping */
export const DOMAIN_TO_CATEGORY: Record<WidgetDomain, WidgetCategoryId> = {
  text: 'creative', media: 'media', time: 'productivity', data: 'data-visualization',
  layout: 'interactive', ai: 'ai-powered', canvas: 'creative', social: 'social', spatial: 'spatial', games: 'games',
};

/** Badge category hints */
export const BADGE_CATEGORY_HINTS: Record<WidgetBadge, WidgetCategoryId[]> = {
  input: ['interactive', 'data-visualization'], output: ['data-visualization', 'media'],
  control: ['interactive', 'productivity'], display: ['data-visualization', 'media', 'creative'],
  generator: ['ai-powered', 'creative'], system: ['system'],
};

/** Technology category hints */
export const TECHNOLOGY_CATEGORY_HINTS: Record<WidgetTechnology, WidgetCategoryId[]> = {
  '2d': [], '3d': ['spatial', 'games'], audio: ['media'], video: ['media'], hybrid: ['spatial', 'games'],
};
