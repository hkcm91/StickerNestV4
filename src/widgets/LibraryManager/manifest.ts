/**
 * Library Manager Widget - Manifest
 */

import type { WidgetManifest } from '../../types/manifest';

export const LibraryManagerManifest: WidgetManifest = {
  id: 'stickernest.library-manager',
  name: 'Library Manager',
  version: '1.0.0',
  kind: 'data',
  category: 'productivity',
  entry: 'index.tsx',
  description: 'Manage your personal book collection with full CRUD operations, collections, tags, and reading progress tracking.',
  author: 'StickerNest',
  tags: ['library', 'books', 'reading', 'collection', 'database', 'crud', 'productivity', 'organization'],
  inputs: {
    initialView: { type: 'string', description: 'Initial view mode (grid, list, collections)' },
    initialCollection: { type: 'string', description: 'Initial collection ID to display' },
  },
  outputs: {
    selectedBook: { type: 'object', description: 'Currently selected book' },
    bookCount: { type: 'number', description: 'Total number of books' },
  },
  capabilities: {
    draggable: true,
    resizable: true,
    rotatable: false,
    supportsDataBinding: true,
    requiresDatabase: true,
  },
  io: {
    inputs: [
      { name: 'initialView', type: 'string', description: 'Initial view mode' },
      { name: 'initialCollection', type: 'string', description: 'Initial collection ID' },
    ],
    outputs: [
      { name: 'selectedBook', type: 'object', description: 'Selected book data' },
      { name: 'bookCount', type: 'number', description: 'Total books' },
    ],
  },
  size: {
    width: 800,
    height: 600,
    minWidth: 400,
    minHeight: 300,
  },
  database: {
    tables: ['user_books', 'book_collections', 'book_collection_items', 'book_tags', 'book_tag_assignments'],
    migrations: ['032_user_book_collections.sql'],
  },
};

export default LibraryManagerManifest;
