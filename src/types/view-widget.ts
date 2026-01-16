/**
 * View Widget Type Definitions
 *
 * Types for data-bound view widgets that display schema data.
 */

import type { WidgetManifest } from './manifest';
import type { FieldType } from './schema';

// ============================================
// Data Features
// ============================================

export type DataFeature =
  | 'search' // Widget can filter data by text search
  | 'filter' // Widget can filter by field values
  | 'sort' // Widget can sort data
  | 'paginate' // Widget handles pagination
  | 'edit_inline' // Widget can edit data inline
  | 'create' // Widget can create new records
  | 'delete'; // Widget can delete records

// ============================================
// Field Requirements
// ============================================

export interface FieldRequirement {
  /** Widget's internal name for this field */
  role: string;
  /** Compatible field types */
  types: FieldType[];
  /** Shown in binding UI */
  description: string;
  /** Auto-map to field with this name if exists */
  defaultMapping?: string;
}

// ============================================
// Data Binding Declaration
// ============================================

export interface DataBindingDeclaration {
  /** Fields the widget REQUIRES to function */
  requiredFields: FieldRequirement[];
  /** Fields the widget CAN USE but doesn't require */
  optionalFields: FieldRequirement[];
  /** What the widget can do with data */
  features: DataFeature[];
  /** Does it display single record or list? */
  cardinality: 'single' | 'list';
}

// ============================================
// View Widget Manifest
// ============================================

export interface ViewWidgetManifest extends WidgetManifest {
  /** Widget kind identifier */
  kind: 'view';
  /** Data binding requirements */
  dataBinding: DataBindingDeclaration;
}

// ============================================
// Type Guards
// ============================================

export function isViewWidgetManifest(
  manifest: WidgetManifest
): manifest is ViewWidgetManifest {
  return (manifest as ViewWidgetManifest).kind === 'view';
}

export function isDataFeature(feature: string): feature is DataFeature {
  return [
    'search',
    'filter',
    'sort',
    'paginate',
    'edit_inline',
    'create',
    'delete',
  ].includes(feature);
}

// ============================================
// Auto-Mapping Types
// ============================================

export interface AutoMappingResult {
  /** Successful mappings: widget role → schema field */
  mappings: Record<string, string>;
  /** Unmapped required fields */
  unmappedRequired: string[];
  /** Unmapped optional fields */
  unmappedOptional: string[];
  /** Confidence score 0-1 */
  confidence: number;
}

// ============================================
// Fuzzy Mapping Configuration
// ============================================

export const FUZZY_FIELD_MAPPINGS: Record<string, string[]> = {
  // Title-like fields
  title: ['name', 'heading', 'label', 'title', 'header'],
  name: ['name', 'title', 'label', 'heading'],

  // Content fields
  content: ['description', 'body', 'text', 'content', 'details', 'summary'],
  description: ['description', 'content', 'body', 'text', 'summary'],
  body: ['body', 'content', 'description', 'text'],

  // Image fields
  image: ['image', 'photo', 'picture', 'thumbnail', 'avatar', 'portrait', 'cover'],
  thumbnail: ['thumbnail', 'image', 'avatar', 'picture'],
  avatar: ['avatar', 'image', 'photo', 'portrait'],

  // Metadata fields
  subtitle: ['subtitle', 'tagline', 'summary', 'excerpt'],
  tags: ['tags', 'labels', 'categories', 'keywords'],
  category: ['category', 'type', 'group', 'kind'],
  status: ['status', 'state', 'stage'],

  // Date fields
  date: ['date', 'created_at', 'published_at', 'timestamp'],
  created: ['created_at', 'created', 'date_created'],
  updated: ['updated_at', 'modified_at', 'last_modified'],

  // Author/User fields
  author: ['author', 'creator', 'owner', 'user'],
  user: ['user', 'author', 'owner', 'creator'],

  // Link fields
  url: ['url', 'link', 'href', 'website'],
  link: ['link', 'url', 'href'],
};

// ============================================
// Example View Widget Manifests
// ============================================

export const WIKI_VIEW_MANIFEST: ViewWidgetManifest = {
  id: 'stickernest.wiki-view',
  name: 'Wiki View',
  version: '1.0.0',
  kind: 'view',
  entry: 'index.html',
  author: 'stickernest',
  description: 'Displays records as wiki-style pages with navigation',
  dataBinding: {
    requiredFields: [
      {
        role: 'title',
        types: ['text'],
        description: 'The main title/heading',
        defaultMapping: 'name',
      },
    ],
    optionalFields: [
      {
        role: 'content',
        types: ['richtext', 'text'],
        description: 'Main content body',
        defaultMapping: 'description',
      },
      {
        role: 'image',
        types: ['asset_ref', 'url'],
        description: 'Header/thumbnail image',
        defaultMapping: 'image',
      },
      {
        role: 'subtitle',
        types: ['text'],
        description: 'Secondary text below title',
      },
      {
        role: 'tags',
        types: ['enum_multi'],
        description: 'Category tags for filtering',
      },
    ],
    features: ['search', 'filter', 'sort', 'paginate'],
    cardinality: 'list',
  },
  inputs: {
    'data.set': { type: 'array', description: 'Set display data directly' },
    'filter.apply': { type: 'object', description: 'Apply filter criteria' },
    'selection.set': { type: 'string', description: 'Select record by ID' },
  },
  outputs: {
    'item.selected': { type: 'object', description: 'User selected a record' },
    'item.action': { type: 'object', description: 'User triggered an action' },
  },
};

export const CARD_VIEW_MANIFEST: ViewWidgetManifest = {
  id: 'stickernest.card-view',
  name: 'Card View',
  version: '1.0.0',
  kind: 'view',
  entry: 'index.html',
  author: 'stickernest',
  description: 'Displays a single record as a card',
  dataBinding: {
    requiredFields: [
      {
        role: 'title',
        types: ['text'],
        description: 'Card title',
        defaultMapping: 'name',
      },
    ],
    optionalFields: [
      {
        role: 'image',
        types: ['asset_ref', 'url'],
        description: 'Card image',
      },
      {
        role: 'description',
        types: ['text', 'richtext'],
        description: 'Card description',
      },
    ],
    features: ['edit_inline'],
    cardinality: 'single',
  },
};
