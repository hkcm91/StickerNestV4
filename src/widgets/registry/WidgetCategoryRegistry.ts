/**
 * StickerNest v2 - Widget Category Registry
 * Central registry for managing widget categories and assignments.
 * VERSION: 1.0.0
 */

import type { WidgetManifest } from '../../types/manifest';
import type { WidgetDomain, WidgetBadge, WidgetTechnology } from '../../types/library';
import {
  type WidgetCategory, type WidgetCategoryId, type WidgetCategoryAssignment, type CategoryValidationResult,
  DEFAULT_CATEGORIES, FORBIDDEN_CATEGORY_PATTERNS, DOMAIN_TO_CATEGORY, BADGE_CATEGORY_HINTS,
} from './WidgetCategory';

/** Widget Category Registry - manages categories and widget assignments */
export class WidgetCategoryRegistry {
  private categories = new Map<WidgetCategoryId, WidgetCategory>();
  private assignments = new Map<string, WidgetCategoryAssignment>();
  private categoryWidgets = new Map<WidgetCategoryId, Set<string>>();

  constructor() { this.initializeDefaultCategories(); }

  private initializeDefaultCategories(): void {
    for (const cat of DEFAULT_CATEGORIES) {
      this.categories.set(cat.id, { ...cat });
      this.categoryWidgets.set(cat.id, new Set());
    }
  }

  /** Get category by ID */
  getCategory(id: WidgetCategoryId): WidgetCategory | undefined { return this.categories.get(id); }

  /** Get all categories sorted by sortOrder */
  getAllCategories(): WidgetCategory[] {
    return Array.from(this.categories.values()).sort((a, b) => a.sortOrder - b.sortOrder);
  }

  /** Get only visible categories */
  getVisibleCategories(): WidgetCategory[] { return this.getAllCategories().filter(c => c.visible); }

  /** Register a new category (validates against forbidden patterns) */
  registerCategory(category: WidgetCategory): void {
    const validation = this.validateCategory(category);
    if (!validation.valid) throw new Error(`Invalid category: ${validation.errors.join(', ')}`);
    if (this.categories.has(category.id)) throw new Error(`Category exists: ${category.id}`);
    this.categories.set(category.id, { ...category });
    this.categoryWidgets.set(category.id, new Set());
  }

  /** Assign widget to category */
  assignWidget(widgetId: string, categoryId: WidgetCategoryId, opts?: Partial<Omit<WidgetCategoryAssignment, 'widgetId' | 'categoryId' | 'assignedAt'>>): WidgetCategoryAssignment {
    if (!this.categories.has(categoryId)) throw new Error(`Category not found: ${categoryId}`);
    const existing = this.assignments.get(widgetId);
    if (existing) this.categoryWidgets.get(existing.categoryId)?.delete(widgetId);

    const assignment: WidgetCategoryAssignment = {
      widgetId, categoryId, tags: opts?.tags || [], qualityScore: opts?.qualityScore ?? 50,
      featured: opts?.featured ?? false, secondaryCategories: opts?.secondaryCategories, assignedAt: Date.now(),
    };
    this.assignments.set(widgetId, assignment);
    this.categoryWidgets.get(categoryId)?.add(widgetId);
    return assignment;
  }

  /** Auto-assign widget based on manifest domain/badge/technology */
  autoAssignWidget(widgetId: string, manifest: WidgetManifest, classification?: { domain?: WidgetDomain; badge?: WidgetBadge; technology?: WidgetTechnology }): WidgetCategoryAssignment {
    const domain = classification?.domain || this.inferDomain(manifest);
    let categoryId = DOMAIN_TO_CATEGORY[domain];
    if (classification?.badge === 'system') categoryId = 'system';
    if (classification?.technology === '3d' || classification?.technology === 'hybrid') categoryId = 'spatial';
    const tags = [...(manifest.tags || []), manifest.category].filter(Boolean) as string[];
    return this.assignWidget(widgetId, categoryId, { tags: [...new Set(tags)], qualityScore: this.calcQuality(manifest) });
  }

  /** Remove widget assignment */
  unassignWidget(widgetId: string): void {
    const a = this.assignments.get(widgetId);
    if (a) { this.categoryWidgets.get(a.categoryId)?.delete(widgetId); this.assignments.delete(widgetId); }
  }

  /** Get assignment for widget */
  getAssignment(widgetId: string): WidgetCategoryAssignment | undefined { return this.assignments.get(widgetId); }

  /** Get category for widget */
  getWidgetCategory(widgetId: string): WidgetCategory | undefined {
    const a = this.assignments.get(widgetId);
    return a ? this.categories.get(a.categoryId) : undefined;
  }

  /** Get all widget IDs in category */
  getWidgetsByCategory(categoryId: WidgetCategoryId): string[] {
    return Array.from(this.categoryWidgets.get(categoryId) || []);
  }

  /** Get assignments in category, sorted by featured then quality */
  getAssignmentsByCategory(categoryId: WidgetCategoryId): WidgetCategoryAssignment[] {
    return Array.from(this.categoryWidgets.get(categoryId) || [])
      .map(id => this.assignments.get(id)).filter((a): a is WidgetCategoryAssignment => !!a)
      .sort((a, b) => a.featured !== b.featured ? (a.featured ? -1 : 1) : b.qualityScore - a.qualityScore);
  }

  /** Search by tag */
  searchByTag(tag: string): WidgetCategoryAssignment[] {
    const t = tag.toLowerCase();
    return Array.from(this.assignments.values()).filter(a => a.tags.some(x => x.toLowerCase().includes(t)));
  }

  /** Validate category (checks forbidden patterns) */
  validateCategory(cat: WidgetCategory): CategoryValidationResult {
    const errors: string[] = [], warnings: string[] = [];
    if (!cat.id) errors.push('ID required');
    if (!cat.name) errors.push('Name required');
    if (!cat.description) errors.push('Description required');
    if (!cat.domains?.length) errors.push('At least one domain required');
    const forbidden = this.checkForbidden(cat.name);
    if (forbidden) errors.push(forbidden);
    return { valid: errors.length === 0, errors, warnings };
  }

  /** Validate category name */
  validateCategoryName(name: string): CategoryValidationResult {
    const err = this.checkForbidden(name);
    return { valid: !err, errors: err ? [err] : [], warnings: [] };
  }

  private checkForbidden(text: string): string | null {
    const norm = text.toLowerCase().trim();
    for (const p of FORBIDDEN_CATEGORY_PATTERNS) {
      if (norm === p || norm.includes(p)) return `Forbidden pattern "${p}" creates organizational debt`;
    }
    return null;
  }

  private inferDomain(m: WidgetManifest): WidgetDomain {
    const hint = (m.category || '').toLowerCase();
    if (hint.includes('text') || hint.includes('editor')) return 'text';
    if (hint.includes('media') || hint.includes('video') || hint.includes('audio')) return 'media';
    if (hint.includes('time') || hint.includes('timer')) return 'time';
    if (hint.includes('data') || hint.includes('chart')) return 'data';
    if (hint.includes('ai') || hint.includes('generat')) return 'ai';
    if (hint.includes('social') || hint.includes('chat')) return 'social';
    if (hint.includes('spatial') || hint.includes('vr') || hint.includes('3d')) return 'spatial';
    if (hint.includes('game')) return 'games';
    if (m.kind === '3d') return 'spatial';
    if (m.kind === 'audio' || m.kind === 'video') return 'media';
    return 'data';
  }

  private calcQuality(m: WidgetManifest): number {
    let s = 50;
    if (m.description?.length > 20) s += 10;
    if (m.tags?.length) s += 5;
    if (m.tags && m.tags.length > 3) s += 5;
    if (m.author) s += 5;
    if (m.inputs && Object.keys(m.inputs).length) s += 5;
    if (m.outputs && Object.keys(m.outputs).length) s += 5;
    return Math.min(100, s);
  }

  /** Export state */
  export(): { categories: WidgetCategory[]; assignments: WidgetCategoryAssignment[] } {
    return { categories: Array.from(this.categories.values()), assignments: Array.from(this.assignments.values()) };
  }

  /** Import state */
  import(data: { categories?: WidgetCategory[]; assignments?: WidgetCategoryAssignment[] }): void {
    data.categories?.forEach(c => { if (!this.categories.has(c.id) && this.validateCategory(c).valid) { this.categories.set(c.id, c); this.categoryWidgets.set(c.id, new Set()); }});
    data.assignments?.forEach(a => { if (this.categories.has(a.categoryId)) { this.assignments.set(a.widgetId, a); this.categoryWidgets.get(a.categoryId)?.add(a.widgetId); }});
  }

  /** Reset to defaults */
  reset(): void { this.categories.clear(); this.assignments.clear(); this.categoryWidgets.clear(); this.initializeDefaultCategories(); }
}

/** Global registry instance */
export const widgetCategoryRegistry = new WidgetCategoryRegistry();
